import { ChevronsRight, Menu, X } from 'lucide-react';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { navigate, routeFor, useRoute } from './lib/router';
import { useStore } from './store';
import { Sidebar } from './components/Sidebar';
import { PageView } from './components/PageView';
import { FolderView, HomeView, TrashView } from './components/Views';
import { RemindersView } from './components/RemindersView';
import { HabitsView } from './components/HabitsView';
import { ContextView } from './components/ContextView';
import { RemindersPanel } from './components/RemindersPanel';
import { isOverdue, provideReminders, refreshReminders, useNow, useReminders } from './lib/reminders';
import { SearchPalette } from './components/SearchPalette';
import { MOD } from './editor/Toolbar';
import { provideBinderDictation } from './editor/binderDictation';
import { provideAi } from './editor/ai';
import { api } from './lib/api';

// The drawing code is big, so it loads the first time a canvas opens; the grid and its formulas, a workbook.
const CanvasView = lazy(() => import('./components/CanvasView'));
const WorkbookView = lazy(() => import('./components/WorkbookView'));

const LAST_KEY = 'tabs.last';

export default function App() {
  const route = useRoute();
  const loadTree = useStore((s) => s.loadTree);
  const loadCompanion = useStore((s) => s.loadCompanion);
  const treeStatus = useStore((s) => s.treeStatus);
  const tree = useStore((s) => s.tree);
  const sidebar = useStore((s) => s.sidebar);
  const setSidebar = useStore((s) => s.setSidebar);
  const setSearchOpen = useStore((s) => s.setSearchOpen);
  const typing = useStore((s) => s.typing);
  const setTyping = useStore((s) => s.setTyping);
  const remindersOpen = useStore((s) => s.remindersOpen);
  const booted = useRef(false);
  // The Reminders page has everything the panel has, so the panel steps aside there. Closing, it stays a moment to
  // slide out.
  const panel = remindersOpen && route.name !== 'reminders';
  const [panelLeaving, setPanelLeaving] = useState(false);
  const panelWas = useRef(panel);
  useEffect(() => {
    if (panelWas.current === panel) return;
    panelWas.current = panel;
    if (panel) return setPanelLeaving(false);
    setPanelLeaving(true);
    const t = window.setTimeout(() => setPanelLeaving(false), 280);
    return () => clearTimeout(t);
  }, [panel]);

  useEffect(() => provideBinderDictation(), []);
  // Ask Claude: requests go to the notes server, which hands them to the Claude CLI on this Mac.
  useEffect(
    () =>
      provideAi({
        check: async () => {
          const status = await api.ai();
          return status.ready ? null : (status.reason ?? 'Ask Claude isn’t available.');
        },
        ask: async (request, signal) => (await api.ask(request, signal)).text,
        stream: async (request, onText, signal, onStep) => (await api.askStream(request, onText, signal, onStep)).text,
      }),
    [],
  );
  useEffect(() => {
    loadTree();
    loadCompanion();
  }, [loadTree, loadCompanion]);
  // Reminders: the chips in pages and the Reminders view read them from the server, and look again every so often,
  // as a time passes or the quick note or a notification changes one.
  useEffect(() => {
    const off = provideReminders({
      list: () => api.reminders(),
      update: (id, patch) => api.updateReminder(id, patch),
      remove: (id) => api.deleteReminder(id),
    });
    const look = () => document.visibilityState === 'visible' && void refreshReminders();
    const poll = window.setInterval(look, 20_000);
    window.addEventListener('focus', look);
    document.addEventListener('visibilitychange', look);
    return () => {
      off();
      window.clearInterval(poll);
      window.removeEventListener('focus', look);
      document.removeEventListener('visibilitychange', look);
    };
  }, []);

  // Notes filed from the floating window, and a companion chosen there, appear when you come back to the binder.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      loadTree();
      loadCompanion();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [loadTree, loadCompanion]);

  // First visit with no route: reopen the last page, or the first page in the binder.
  useEffect(() => {
    if (booted.current || treeStatus !== 'ready') return;
    booted.current = true;
    if (location.hash && location.hash !== '#/') return;
    const last = localStorage.getItem(LAST_KEY);
    const target = tree.find((n) => n.id === last) ?? tree.find((n) => n.kind === 'page' && n.parentId && tree.find((f) => f.id === n.parentId)?.kind === 'folder');
    if (target) navigate(routeFor(target), true);
  }, [treeStatus, tree]);

  useEffect(() => {
    if (route.name === 'page' || route.name === 'canvas' || route.name === 'workbook' || route.name === 'folder') localStorage.setItem(LAST_KEY, route.id);
    else if (route.name === 'home') localStorage.removeItem(LAST_KEY);
  }, [route]);

  // Global shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && (e.key.toLowerCase() === 'k' || e.key.toLowerCase() === 'p')) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (mod && e.key === '\\') {
        e.preventDefault();
        const s = useStore.getState().sidebar;
        if (window.matchMedia('(max-width: 900px)').matches) setSidebar({ mobileOpen: !s.mobileOpen });
        else setSidebar({ collapsed: !s.collapsed });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setSearchOpen, setSidebar]);

  // Chrome recedes while typing and returns as soon as the pointer moves.
  useEffect(() => setTyping(false), [route, setTyping]);
  useEffect(() => {
    if (!typing) return;
    let origin: [number, number] | null = null;
    const onMove = (e: MouseEvent) => {
      if (!origin) origin = [e.clientX, e.clientY];
      else if (Math.abs(e.clientX - origin[0]) + Math.abs(e.clientY - origin[1]) > 6) setTyping(false);
    };
    const wake = () => setTyping(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mousedown', wake);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', wake);
    };
  }, [typing, setTyping]);

  // A page link to a canvas or a workbook (or the other way round) opens the node as what it is.
  const kindOf = (id: string) => tree.find((n) => n.id === id)?.kind;
  const doc = route.name === 'page' || route.name === 'canvas' || route.name === 'workbook' ? (kindOf(route.id) ?? route.name) : null;
  const view =
    (route.name === 'page' || route.name === 'canvas' || route.name === 'workbook') && doc === 'canvas' ? (
      <Suspense fallback={<div className="canvas-shell is-loading" aria-busy="true" aria-label="Loading canvas" />}>
        <CanvasView key={route.id} id={route.id} />
      </Suspense>
    ) : (route.name === 'page' || route.name === 'canvas' || route.name === 'workbook') && doc === 'workbook' ? (
      <Suspense fallback={<div className="wb-shell is-loading" aria-busy="true" aria-label="Loading workbook" />}>
        <WorkbookView key={route.id} id={route.id} />
      </Suspense>
    ) : route.name === 'page' || route.name === 'canvas' || route.name === 'workbook' ? (
      <PageView key={route.id} id={route.id} heading={route.name === 'page' ? route.heading : undefined} />
    ) : route.name === 'folder' ? (
      <FolderView id={route.id} />
    ) : route.name === 'trash' ? (
      <TrashView />
    ) : route.name === 'reminders' ? (
      <RemindersView />
    ) : route.name === 'habits' ? (
      <HabitsView />
    ) : route.name === 'context' ? (
      <ContextView />
    ) : (
      <HomeView />
    );

  return (
    <div
      className={`app${sidebar.collapsed ? ' sb-collapsed' : ''}${sidebar.mobileOpen ? ' sb-mobile-open' : ''}${typing ? ' is-typing' : ''}${panel ? ' rp-open' : ''}`}
      style={{ ['--sb-width' as string]: `${sidebar.width}px` }}
    >
      <Sidebar />
      <button type="button" className="sb-scrim" aria-label="Close sidebar" tabIndex={-1} onClick={() => setSidebar({ mobileOpen: false })} />
      <main className="main">
        <button
          type="button"
          className="sb-reveal"
          aria-label="Open sidebar"
          data-tip={`Open sidebar  ${MOD}\\`}
          onClick={() => setSidebar(window.matchMedia('(max-width: 900px)').matches ? { mobileOpen: true } : { collapsed: false })}
        >
          <span className="sb-reveal-desktop">
            <ChevronsRight size={18} />
          </span>
          <span className="sb-reveal-mobile">
            <Menu size={19} />
          </span>
        </button>
        {view}
      </main>
      {(panel || panelLeaving) && <RemindersPanel closing={!panel} />}
      <SearchPalette />
      <Toasts />
      <DueWatcher />
    </div>
  );
}

/**
 * A reminder coming due while the binder is open: the companion hops and the bells ring (see store.cheers). Only one
 * whose time has just come, not an old one brought back with Undo.
 */
function DueWatcher() {
  const { reminders } = useReminders();
  const now = useNow();
  const before = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!reminders) return;
    const overdue = reminders.filter((r) => isOverdue(r, now));
    const seen = before.current;
    before.current = new Set(overdue.map((r) => r.id));
    if (!seen || document.visibilityState !== 'visible') return;
    if (overdue.some((r) => !seen.has(r.id) && r.alertAt >= now - 90_000)) useStore.getState().cheerCompanion();
  }, [reminders, now]);
  return null;
}

function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  return createPortal(
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast${t.tone === 'error' ? ' is-error' : ''}`} role={t.tone === 'error' ? 'alert' : 'status'}>
          <span>{t.message}</span>
          {t.action && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                t.action!.run();
                dismiss(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
          <button type="button" className="toast-close" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
            <X size={14} />
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}
