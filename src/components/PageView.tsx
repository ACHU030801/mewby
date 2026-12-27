import { EditorContent, useEditor, useEditorState, type Editor, type JSONContent } from '@tiptap/react';
import {
  AlertCircle,
  Check,
  ChevronRight,
  Copy,
  FileText,
  History,
  Link as LinkIcon,
  ListChecks,
  Loader2,
  Maximize2,
  MessageCircle,
  Minimize2,
  MoreHorizontal,
  Shapes,
  Sheet,
  Smile,
  Star,
  TextQuote,
  Trash2,
  Workflow,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ApiError, api, type FullNode } from '../lib/api';
import { hrefOf, navigate, openNode } from '../lib/router';
import { ancestors, childrenOf, colorOf, relativeTime, useStore } from '../store';
import { buildExtensions } from '../editor/extensions';
import { findHeading, revealHeading } from '../editor/extensions/HeadingLinks';
import { findReminder } from '../editor/extensions/Reminder';
import { refreshReminders } from '../lib/reminders';
import { Toolbar, MOD } from '../editor/Toolbar';
import { ImageMenu, LinkMenu, PanelMenu, TableMenu } from '../editor/menus';
import { AskAiMenu } from '../editor/AskAi';
import { CommentsMenu } from '../editor/Comments';
import { aiAvailable, useAiAvailable } from '../editor/ai';
import { ChatPanel } from './ChatPanel';
import { HistoryPanel, VersionView } from './PageHistory';
import type { PageVersion } from '../lib/history';
import { sayWhen } from '../lib/when';
import { binderChats } from '../lib/chats';
import type { Source } from '../lib/context';
import { DiagramMenu, type DiagramPlace } from './DiagramMenu';
import { TidyDictation } from '../editor/TidyDictation';
import { editorBus } from '../editor/bus';
import { insertImages, pickImage } from '../editor/upload';
import { mergeIntoEditor } from '../editor/merge';
import { EmojiPicker, RANDOM_ICONS } from './EmojiPicker';
import { MenuItem, MenuSeparator, Popover, useAnchoredToggle } from './Popover';

export function PageView({ id, heading }: { id: string; heading?: string }) {
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'trashed' | 'error'; node?: FullNode; error?: string }>({
    status: 'loading',
  });
  const pushRecent = useStore((s) => s.pushRecent);
  const revealPath = useStore((s) => s.revealPath);
  const treeReady = useStore((s) => s.treeStatus === 'ready');

  const load = useCallback(() => {
    setState({ status: 'loading' });
    api
      .get(id)
      .then((node) => {
        setState({ status: 'ready', node });
        pushRecent(id);
      })
      .catch((err) =>
        setState(err instanceof ApiError && err.status === 410 ? { status: 'trashed' } : { status: 'error', error: (err as Error).message }),
      );
  }, [id, pushRecent]);

  useEffect(load, [load]);
  useEffect(() => {
    if (treeReady) revealPath(id);
  }, [id, treeReady, revealPath]);

  if (state.status === 'error') {
    return (
      <div className="view-message">
        <AlertCircle size={28} strokeWidth={1.5} />
        <h2>We couldn’t open this page</h2>
        <p>{state.error}</p>
        <div className="view-message-actions">
          <button className="btn btn-primary" onClick={load}>
            Try again
          </button>
          <button className="btn btn-quiet" onClick={() => navigate({ name: 'home' })}>
            Go home
          </button>
        </div>
      </div>
    );
  }
  if (state.status === 'trashed') {
    // Opened by a stale link or tab: offer the way back instead of a dead end.
    const restore = async () => {
      try {
        await api.restore(id);
        await useStore.getState().loadTree();
        load();
      } catch (err) {
        setState({ status: 'error', error: (err as Error).message });
      }
    };
    return (
      <div className="view-message">
        <Trash2 size={28} strokeWidth={1.5} />
        <h2>This page is in Trash</h2>
        <p>It was moved to Trash. Restore it to keep working on it.</p>
        <div className="view-message-actions">
          <button className="btn btn-primary" onClick={restore}>
            Restore page
          </button>
          <button className="btn btn-quiet" onClick={() => navigate({ name: 'trash' })}>
            Open Trash
          </button>
        </div>
      </div>
    );
  }
  if (state.status === 'loading' || !state.node) return <PageSkeleton />;
  return <PageEditor key={id} node={state.node} heading={heading} />;
}

function PageSkeleton() {
  return (
    <div className="page-shell is-loading" aria-busy="true" aria-label="Loading page">
      <div className="chrome">
        <div className="toolbar-row" />
      </div>
      <div className="desk">
        <div className="sheet-wrap">
          <article className="sheet">
            <div className="skeleton skeleton-title" />
            <div className="skeleton skeleton-line" />
            <div className="skeleton skeleton-line short" />
            <div className="skeleton skeleton-line" />
          </article>
        </div>
      </div>
    </div>
  );
}

/* ---------------- saving ---------------- */

const isPage = (value: unknown): value is FullNode =>
  !!value && typeof value === 'object' && typeof (value as FullNode).version === 'string' && 'content' in value;

/**
 * Saves edits a moment after they are made. The page can be open in the quick note too, so content saves carry the
 * version they were edited from. When the page changed there since, the server refuses the save with the newer
 * page; `onNewer` brings that into the editor and returns the combined content, which is saved instead. `clash`
 * says both changed the same lines, where the edits here win: that save asks the server to keep what the page said
 * there in its history (see server/history.ts), so the other window's words can be brought back.
 */
function useAutosave(start: FullNode, onNewer: (base: JSONContent | null, newer: FullNode) => { content: JSONContent; clash: boolean } | null) {
  const id = start.id;
  const setSaveState = useStore((s) => s.setSaveState);
  const patchLocal = useStore((s) => s.patchLocal);
  const pending = useRef<Record<string, unknown>>({});
  const timer = useRef<number | undefined>(undefined);
  const inflight = useRef(false);
  const attempts = useRef(0);
  // The server's copy this editor last matched: its version, and its content to tell their changes from ours.
  const version = useRef(start.version);
  /** Whether the last save had reminder chips, so taking the last one out refreshes the list too. */
  const hadReminders = useRef(JSON.stringify(start.content ?? null).includes('"reminder"'));
  const base = useRef<JSONContent | null>(start.content);
  const newer = useRef(onNewer);
  newer.current = onNewer;

  const flush = useCallback(
    async (keepalive = false) => {
      window.clearTimeout(timer.current);
      if (inflight.current && !keepalive) {
        timer.current = window.setTimeout(() => flush(), 300);
        return;
      }
      const body = pending.current;
      if (!Object.keys(body).length) return;
      pending.current = {};
      inflight.current = true;
      setSaveState('saving');
      const content = body.content as JSONContent | undefined;
      try {
        // A save as the page closes gets no chance to bring changes in, so it is forced and wins; the server keeps
        // what it replaced in the page's history when that was something this editor hadn't seen.
        const saved = await api.update(id, content ? { ...body, baseVersion: version.current, ...(keepalive ? { force: true } : {}) } : body, { keepalive });
        attempts.current = 0;
        if (content) {
          version.current = saved.version;
          base.current = content;
          // The server has read the page's reminder chips; the list (and the sidebar's count) follows.
          if (JSON.stringify(content).includes('"reminder"') || hadReminders.current) {
            hadReminders.current = JSON.stringify(content).includes('"reminder"');
            void refreshReminders();
          }
        }
        patchLocal(id, { updatedAt: saved.updatedAt });
        if (!Object.keys(pending.current).length) setSaveState('saved');
      } catch (err) {
        const theirs = err instanceof ApiError && err.status === 409 ? (err.body as { node?: unknown } | null)?.node : null;
        if (isPage(theirs)) {
          // Changed in the quick note since: bring that in, then save the two together straight away.
          const merged = newer.current(base.current, theirs);
          version.current = theirs.version;
          base.current = theirs.content;
          pending.current = { ...body, ...pending.current, ...(merged ? { content: merged.content } : {}) };
          if (merged?.clash && !pending.current.keepBefore) pending.current.keepBefore = true;
          timer.current = window.setTimeout(() => flush(), 0);
          return;
        }
        // Put the unsaved changes back (newer edits win) and retry with backoff.
        pending.current = { ...body, ...pending.current };
        attempts.current += 1;
        setSaveState('error', (err as Error).message);
        const delay = Math.min(30000, 1000 * 2 ** attempts.current);
        timer.current = window.setTimeout(() => flush(), delay);
      } finally {
        inflight.current = false;
      }
    },
    [id, setSaveState, patchLocal],
  );

  const schedule = useCallback(
    (patch: Record<string, unknown>, delay = 700) => {
      pending.current = { ...pending.current, ...patch };
      setSaveState('saving');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => flush(), delay);
    },
    [flush, setSaveState],
  );

  useEffect(() => {
    const onUnload = () => flush(true);
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('pagehide', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('pagehide', onUnload);
      flush(true);
    };
  }, [flush]);

  const busy = useCallback(() => inflight.current || Object.keys(pending.current).length > 0, []);
  /** Resolves once nothing here waits to be saved, or after a few seconds of trying (the server may be away). */
  const settle = useCallback(async () => {
    const until = Date.now() + 4000;
    while (busy() && Date.now() < until) {
      if (!inflight.current) void flush();
      await new Promise((done) => window.setTimeout(done, 60));
    }
  }, [busy, flush]);
  const contentPending = useCallback(() => pending.current.content !== undefined, []);

  /**
   * The page's title as the server has it now, with the whole page when its content changed since this editor
   * last matched it. Null while edits here are waiting to be saved: saving them brings any changes in.
   */
  const fetchNewer = useCallback(async (): Promise<{ title: string; node: FullNode | null } | null> => {
    if (busy()) return null;
    const from = version.current;
    try {
      const latest = await api.version(id);
      if (latest.version === from) return busy() ? null : { title: latest.title, node: null };
      const node = await api.get(id);
      return busy() || version.current !== from || node.version === from ? null : { title: node.title, node };
    } catch {
      return null;
    }
  }, [id, busy]);

  /** The editor now matches this copy of the page. */
  const adopt = useCallback((node: FullNode) => {
    version.current = node.version;
    base.current = node.content;
  }, []);
  const baseContent = useCallback(() => base.current, []);

  return { schedule, flush, settle, contentPending, fetchNewer, adopt, baseContent };
}

/* ---------------- editor ---------------- */

const CHAT_KEY = 'tabs.chat';
/** The sources a chat may attach (see ContextView). */
const contextSources = (): Promise<Source[]> => api.context().then((r) => r.sources);

function PageEditor({ node, heading }: { node: FullNode; heading?: string }) {
  const tree = useStore((s) => s.tree);
  const live = tree.find((n) => n.id === node.id);
  const patchLocal = useStore((s) => s.patchLocal);
  const setTyping = useStore((s) => s.setTyping);
  const setSearchOpen = useStore((s) => s.setSearchOpen);
  const setSaveState = useStore((s) => s.setSaveState);
  const toast = useStore((s) => s.toast);
  const editorRef = useRef<Editor | null>(null);
  // /diagram's drawing goes on a new canvas in the page's folder, which opens once the link to it is in.
  const diagramPlace = useMemo<DiagramPlace>(
    () => ({
      make: async (name) => {
        const { tree: now, createNode } = useStore.getState();
        const canvas = await createNode('canvas', now.find((n) => n.id === node.id)?.parentId ?? null, { title: name, open: false });
        if (!canvas) throw new Error('The canvas for it couldn’t be made. Try again.');
        return canvas.id;
      },
      open: (canvasId) => openNode({ id: canvasId, kind: 'canvas' }),
    }),
    [node.id],
  );
  // Set while changes made in the quick note are brought into the editor; they are saved already.
  const remote = useRef(false);
  const applyRemote = <T,>(change: () => T): T => {
    remote.current = true;
    try {
      return change();
    } finally {
      remote.current = false;
    }
  };
  const { schedule, settle, contentPending, fetchNewer, adopt, baseContent } = useAutosave(node, (base, newer) => {
    const e = editorRef.current;
    if (!e || e.isDestroyed) return null;
    const how = applyRemote(() => mergeIntoEditor(e, base, newer.content));
    return { content: e.getJSON(), clash: how === 'conflict' };
  });

  const [title, setTitle] = useState(node.title);
  const titleRef = useRef(title);
  titleRef.current = title;
  const [fullWidth, setFullWidth] = useState(node.fullWidth);
  const deskRef = useRef<HTMLDivElement>(null);
  // The chat with Claude beside the page stays open (or shut) from page to page.
  const [chatOpen, setChatOpen] = useState(() => localStorage.getItem(CHAT_KEY) === '1');
  const canChat = useAiAvailable();
  const toggleChat = (open: boolean) => {
    setChatOpen(open);
    localStorage.setItem(CHAT_KEY, open ? '1' : '0');
  };

  // Page history (PageHistory.tsx): its list takes the chat's place beside the page, and a version picked from it
  // shows in the page's place. The page being written stays underneath, hidden, just as it was.
  const [historyOpen, setHistoryOpen] = useState(false);
  const [viewing, setViewing] = useState<PageVersion | null>(null);
  const [restoring, setRestoring] = useState(false);
  // In a narrow window the list lies over the page, so it is put away while a version is read.
  const [listDown, setListDown] = useState(false);
  const chromeRef = useRef<HTMLDivElement>(null);
  const closeHistory = () => {
    setHistoryOpen(false);
    setViewing(null);
    setListDown(false);
    requestAnimationFrame(() => {
      const e = editorRef.current;
      if (document.activeElement === document.body && e && !e.isDestroyed) e.view.dom.focus({ preventScroll: true });
    });
  };
  // The toolbar works on the page being written, which isn't showing while a version is.
  useEffect(() => {
    chromeRef.current?.querySelector('.toolbar')?.toggleAttribute('inert', !!viewing);
  }, [viewing]);

  useEffect(() => setSaveState('idle'), [setSaveState]);

  const extensions = useMemo(() => buildExtensions({ pageId: node.id }), [node.id]);
  const editor = useEditor({
    extensions,
    content: node.content ?? '',
    autofocus: false,
    editorProps: {
      attributes: { class: 'doc', spellcheck: 'true', 'aria-label': 'Page content' },
      handleKeyDown: (view, event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
          const e = editorRef.current;
          if (e && (!view.state.selection.empty || e.isActive('link'))) editorBus.emit('link');
          else setSearchOpen(true);
          return true;
        }
        if (event.key.length === 1 && !event.metaKey && !event.ctrlKey) setTyping(true);
        return false;
      },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []);
        if (files.some((f) => f.type.startsWith('image/')) && editorRef.current) {
          insertImages(editorRef.current, files);
          return true;
        }
        return false;
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (moved || !files.some((f) => f.type.startsWith('image/')) || !editorRef.current) return false;
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        insertImages(editorRef.current, files, pos);
        return true;
      },
    },
    onUpdate: ({ editor: e }) => {
      // Changes from the quick note are saved already, unless they land among edits still waiting to be.
      if (remote.current && !contentPending()) return;
      schedule({ content: e.getJSON() });
    },
  });
  editorRef.current = editor;

  // Opened from a link to one of its headings, or from a reminder: scroll to the heading or the reminder's line and
  // light it up. The first time straight there, after that (another on the same page) with a glide.
  const revealed = useRef(false);
  useEffect(() => {
    if (!editor || !heading) return;
    const frame = requestAnimationFrame(() => {
      const found = findHeading(editor.state.doc, heading);
      const chip = found ? null : findReminder(editor.state.doc, heading);
      if (found) revealHeading(editor.view, found.pos, revealed.current);
      else if (chip != null) {
        const $chip = editor.state.doc.resolve(chip);
        revealHeading(editor.view, $chip.before($chip.depth), revealed.current);
      } else {
        toast({ message: 'That heading isn’t on this page any more, so the page opens at the top.' });
        navigate({ name: 'page', id: node.id }, true);
      }
      revealed.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [editor, heading, node.id, toast]);
  useEffect(() => (editor ? editorBus.on('image', () => pickImage(editor)) : undefined), [editor]);
  useEffect(() => editorBus.on('chat', () => toggleChat(true)), []);

  // The page may be open in the quick note too. What was written there shows up when you come back to the binder,
  // or within a few seconds while the binder is in view behind it. Only when nothing here waits to be saved;
  // saving brings those changes in otherwise.
  useEffect(() => {
    if (!editor) return;
    let alive = true;
    const pull = async () => {
      if (document.visibilityState !== 'visible') return;
      const fresh = await fetchNewer();
      if (!alive || !fresh || editor.isDestroyed) return;
      if (fresh.node) {
        const newer = fresh.node;
        applyRemote(() => mergeIntoEditor(editor, baseContent(), newer.content));
        adopt(newer);
      }
      if (fresh.title !== titleRef.current) {
        setTitle(fresh.title);
        patchLocal(node.id, { title: fresh.title });
      }
    };
    const onShow = () => void pull();
    const poll = window.setInterval(() => {
      if (!document.hasFocus()) void pull();
    }, 4000);
    window.addEventListener('focus', onShow);
    document.addEventListener('visibilitychange', onShow);
    return () => {
      alive = false;
      window.clearInterval(poll);
      window.removeEventListener('focus', onShow);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [editor, fetchNewer, adopt, baseContent, patchLocal, node.id]);

  const onTitle = (value: string) => {
    setTitle(value);
    patchLocal(node.id, { title: value });
    schedule({ title: value }, 400);
  };

  // Schedule the save outside the state updater: updaters run during render, and saving updates the store.
  const toggleWidth = () => {
    const next = !fullWidth;
    setFullWidth(next);
    schedule({ fullWidth: next }, 0);
  };

  /**
   * Brings a version back: its content takes the page's place as one edit (so ⌘Z undoes it too), and its title
   * comes with it. The save asks the server to keep the page as it was just now, so nothing is lost by restoring.
   */
  const restore = async (version: PageVersion) => {
    const e = editorRef.current;
    if (!e || e.isDestroyed || restoring) return;
    setRestoring(true);
    try {
      // What was still on its way to the server gets there first, so the copy kept is the page as it was just now.
      await settle();
      if (e.isDestroyed) return;
      const was = { content: e.getJSON(), title: titleRef.current };
      e.commands.setContent(version.content ?? '', { emitUpdate: true });
      schedule({ keepBefore: 'restore' }, 0);
      if (version.title !== was.title) onTitle(version.title);
      setViewing(null);
      setListDown(false);
      toast({
        message: `Restored the page as it was ${sayWhen(version.at)}.`,
        action: {
          label: 'Undo',
          run: () => {
            if (e.isDestroyed) return;
            e.commands.setContent(was.content, { emitUpdate: true });
            if (titleRef.current !== was.title) onTitle(was.title);
          },
        },
      });
    } finally {
      setRestoring(false);
    }
  };

  const color = colorOf(tree, node.id);
  const path = ancestors(tree, node.id);
  const children = childrenOf(tree, node.id);

  return (
    <div className={`page-shell tab-${color}${fullWidth ? ' is-full' : ''}${viewing ? ' is-past' : ''}`} style={{ ['--tab' as string]: `var(--tab-${color})` }}>
      <div className="chrome" ref={chromeRef}>
        <div className="toolbar-row">
          {editor && <Toolbar editor={editor} />}
          <PageActions
            nodeId={node.id}
            fullWidth={fullWidth}
            onToggleWidth={toggleWidth}
            chat={
              canChat
                ? {
                    open: chatOpen && !historyOpen,
                    // The chat and the history share the place beside the page: opening one puts the other away.
                    toggle: () => {
                      if (historyOpen) closeHistory();
                      toggleChat(historyOpen ? true : !chatOpen);
                    },
                  }
                : null
            }
            history={{ open: historyOpen, toggle: () => (historyOpen ? closeHistory() : setHistoryOpen(true)) }}
          />
        </div>
      </div>

      <div className="page-body">
      <div className="desk-frame">
      {viewing && (
        <VersionView
          pageId={node.id}
          version={viewing}
          restoring={restoring}
          onRestore={() => void restore(viewing)}
          onBack={() => {
            setViewing(null);
            setListDown(false);
          }}
          onList={() => setListDown(false)}
        />
      )}
      <div className="desk" ref={deskRef} hidden={!!viewing}>
        <div className="sheet-wrap">
          <article className="sheet">
            <header className="page-head">
              <Breadcrumbs path={path} title={title} />
              <PageIcon id={node.id} icon={live?.icon ?? node.icon} />
              <TitleField
                value={title}
                onChange={onTitle}
                onSubmit={() => {
                  if (!editor) return;
                  // Move focus synchronously so the very next keystroke lands in the page, not the title.
                  editor.view.dom.focus({ preventScroll: true });
                  editor.commands.focus('start');
                }}
              />
              <div className="byline">
                <span>Updated {relativeTime(live?.updatedAt ?? node.updatedAt)}</span>
                {editor && <WordCount editor={editor} />}
              </div>
            </header>
            <EditorContent editor={editor} className="doc-wrap" />
            {children.length > 0 && (
              <footer className="child-pages">
                <h2 className="child-pages-title">Pages inside</h2>
                <ul>
                  {children.map((c) => (
                    <li key={c.id}>
                      <a href={hrefOf(c)} onClick={(e) => (e.preventDefault(), openNode(c))}>
                        <span className="child-icon">{c.icon ?? (c.kind === 'canvas' ? <Shapes size={16} strokeWidth={1.75} /> : c.kind === 'workbook' ? <Sheet size={16} strokeWidth={1.75} /> : <FileText size={16} strokeWidth={1.75} />)}</span>
                        <span className="child-title">{c.title || 'Untitled'}</span>
                        <span className="child-meta">{relativeTime(c.updatedAt)}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </footer>
            )}
          </article>
        </div>
        {editor && <Outline editor={editor} desk={deskRef} />}
      </div>
      </div>
        {historyOpen && (
          <HistoryPanel
            pageId={node.id}
            title={title}
            viewing={viewing}
            onView={(version) => {
              setViewing(version);
              setListDown(!!version);
            }}
            onClose={closeHistory}
            down={listDown}
          />
        )}
        {editor && canChat && chatOpen && !historyOpen && (
          <ChatPanel
            key={node.id}
            editor={editor}
            chatId={node.id}
            history={binderChats}
            contextSources={contextSources}
            title={title}
            onClose={() => {
              toggleChat(false);
              // The panel had the keyboard; give it to the page.
              requestAnimationFrame(() => {
                if (document.activeElement === document.body && !editor.isDestroyed) editor.view.dom.focus({ preventScroll: true });
              });
            }}
          />
        )}
      </div>

      {editor && (
        <>
          <TableMenu editor={editor} />
          <PanelMenu editor={editor} />
          <LinkMenu editor={editor} />
          <ImageMenu editor={editor} />
          <AskAiMenu editor={editor} title={title} />
          <CommentsMenu editor={editor} />
          <DiagramMenu editor={editor} title={title} place={diagramPlace} />
          <TidyDictation editor={editor} />
        </>
      )}
    </div>
  );
}

function WordCount({ editor }: { editor: Editor }) {
  const words = useEditorState({ editor, selector: ({ editor: e }) => e.storage.characterCount.words() as number });
  const minutes = Math.max(1, Math.round(words / 230));
  return (
    <>
      <span aria-hidden>·</span>
      <span>
        {words.toLocaleString()} {words === 1 ? 'word' : 'words'}
      </span>
      {words > 0 && (
        <>
          <span aria-hidden>·</span>
          <span>{minutes} min read</span>
        </>
      )}
    </>
  );
}

function TitleField({ value, onChange, onSubmit }: { value: string; onChange: (v: string) => void; onSubmit: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const renamingId = useStore((s) => s.renamingId);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  useEffect(() => {
    if (!value && !renamingId) ref.current?.focus();
    // Only on mount: a brand-new page lands with the cursor in its title.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <textarea
      ref={ref}
      className="page-title"
      rows={1}
      value={value}
      placeholder="Give this page a title"
      aria-label="Page title"
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || (e.key === 'ArrowDown' && e.currentTarget.selectionStart === value.length)) {
          e.preventDefault();
          onSubmit();
        }
      }}
    />
  );
}

function PageIcon({ id, icon }: { id: string; icon: string | null }) {
  const setIcon = useStore((s) => s.setIcon);
  const picker = useAnchoredToggle();
  return (
    <div className={`page-icon-row${icon ? ' has-icon' : ''}`}>
      {icon ? (
        <button ref={picker.ref} type="button" className="page-icon" aria-label="Change page icon" onClick={picker.toggle}>
          {icon}
        </button>
      ) : (
        <button
          ref={picker.ref}
          type="button"
          className="add-icon"
          onClick={() => setIcon(id, RANDOM_ICONS[Math.floor(Math.random() * RANDOM_ICONS.length)])}
        >
          <Smile size={15} /> Add icon
        </button>
      )}
      <Popover anchor={picker.anchor} open={picker.open} onClose={picker.close} className="emoji-popover" label="Page icon">
        <EmojiPicker
          onPick={(e) => {
            setIcon(id, e);
            picker.close();
          }}
          onRemove={() => {
            setIcon(id, null);
            picker.close();
          }}
        />
      </Popover>
    </div>
  );
}

/* ---------------- breadcrumbs and actions ---------------- */

function Breadcrumbs({ path, title }: { path: ReturnType<typeof ancestors>; title: string }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      {path.map((a) => (
        <span key={a.id} className="crumb-wrap">
          <a
            href={a.kind === 'folder' ? `#/f/${a.id}` : `#/p/${a.id}`}
            className={`crumb${a.kind === 'folder' ? ' is-folder' : ''}`}
            style={a.kind === 'folder' ? { ['--crumb' as string]: `var(--tab-${a.color ?? 'slate'})` } : undefined}
          >
            {a.kind === 'folder' ? <span className="crumb-tab" aria-hidden /> : a.icon ? <span className="crumb-icon">{a.icon}</span> : null}
            {a.title || 'Untitled'}
          </a>
          <ChevronRight size={13} className="crumb-sep" aria-hidden />
        </span>
      ))}
      <span className="crumb is-current" aria-current="page">
        {title || 'Untitled'}
      </span>
    </nav>
  );
}

function PageActions({
  nodeId,
  fullWidth,
  onToggleWidth,
  chat,
  history,
}: {
  nodeId: string;
  fullWidth: boolean;
  onToggleWidth: () => void;
  chat: { open: boolean; toggle: () => void } | null;
  history: { open: boolean; toggle: () => void };
}) {
  const starred = useStore((s) => !!s.tree.find((n) => n.id === nodeId)?.starred);
  const toggleStar = useStore((s) => s.toggleStar);
  const trashNode = useStore((s) => s.trashNode);
  const duplicate = useStore((s) => s.duplicate);
  const toast = useStore((s) => s.toast);
  const more = useAnchoredToggle();

  return (
    <div className="page-actions">
      <SaveIndicator />
      {chat && (
        <button
          type="button"
          className={`icon-btn${chat.open ? ' is-on' : ''}`}
          aria-pressed={chat.open}
          aria-label="Chat with Claude about this page"
          data-tip={chat.open ? 'Close chat' : 'Chat with Claude'}
          onClick={chat.toggle}
        >
          <MessageCircle size={17} />
        </button>
      )}
      <button type="button" className={`icon-btn${starred ? ' is-starred' : ''}`} aria-pressed={starred} aria-label={starred ? 'Unstar page' : 'Star page'} data-tip={starred ? 'Unstar' : 'Star'} onClick={() => toggleStar(nodeId)}>
        <Star size={17} fill={starred ? 'currentColor' : 'none'} />
      </button>
      <button type="button" className="icon-btn width-toggle" aria-label={fullWidth ? 'Use fixed width' : 'Use full width'} data-tip={fullWidth ? 'Fixed width' : 'Full width'} onClick={onToggleWidth}>
        {fullWidth ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
      </button>
      <button ref={more.ref} type="button" className="icon-btn" aria-label="More actions" aria-haspopup="menu" aria-expanded={more.open} data-tip="More" onClick={more.toggle}>
        <MoreHorizontal size={18} />
      </button>
      <Popover anchor={more.anchor} open={more.open} onClose={more.close} menu className="menu" placement="bottom-end" label="Page actions">
        <MenuItem
          icon={<LinkIcon size={16} />}
          onSelect={() => {
            navigator.clipboard.writeText(location.href).then(() => toast({ message: 'Link copied' }));
            more.close();
          }}
        >
          Copy link
        </MenuItem>
        <MenuItem
          icon={<Copy size={16} />}
          onSelect={() => {
            more.close();
            duplicate(nodeId);
          }}
        >
          Duplicate
        </MenuItem>
        <MenuItem
          icon={<History size={16} />}
          onSelect={() => {
            more.close();
            history.toggle();
          }}
        >
          {history.open ? 'Close page history' : 'Page history'}
        </MenuItem>
        {aiAvailable() && (
          <MenuItem
            icon={<TextQuote size={16} />}
            onSelect={() => {
              more.close();
              editorBus.emit('summarize', 'page');
            }}
          >
            Summarize with Claude
          </MenuItem>
        )}
        {aiAvailable() && (
          <MenuItem
            icon={<ListChecks size={16} />}
            onSelect={() => {
              more.close();
              editorBus.emit('actions', 'page');
            }}
          >
            Find action items
          </MenuItem>
        )}
        {aiAvailable() && editorBus.listens('diagram') && (
          <MenuItem
            icon={<Workflow size={16} />}
            onSelect={() => {
              more.close();
              editorBus.emit('diagram');
            }}
          >
            Draw as a diagram
          </MenuItem>
        )}
        <MenuSeparator />
        <MenuItem
          icon={<Trash2 size={16} />}
          danger
          onSelect={() => {
            more.close();
            trashNode(nodeId);
          }}
        >
          Move to Trash
        </MenuItem>
      </Popover>
    </div>
  );
}

export function SaveIndicator() {
  const saveState = useStore((s) => s.saveState);
  const saveError = useStore((s) => s.saveError);
  if (saveState === 'idle') return <span className="save-state" />;
  return (
    <span className={`save-state is-${saveState}`} role="status" title={saveError ?? undefined}>
      {saveState === 'saving' && (
        <>
          <Loader2 size={14} className="spin" /> Saving…
        </>
      )}
      {saveState === 'saved' && (
        <>
          <Check size={14} /> Saved
        </>
      )}
      {saveState === 'error' && (
        <>
          <AlertCircle size={14} /> Not saved · retrying
        </>
      )}
    </span>
  );
}

/* ---------------- outline ---------------- */

function Outline({ editor, desk }: { editor: Editor; desk: React.RefObject<HTMLDivElement | null> }) {
  const headings = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const list: { level: number; text: string; pos: number }[] = [];
      e.state.doc.descendants((n, pos) => {
        if (n.type.name === 'heading' && n.attrs.level <= 3 && n.textContent.trim()) list.push({ level: n.attrs.level, text: n.textContent, pos });
        return n.type.name !== 'table';
      });
      return list;
    },
  });
  const [active, setActive] = useState(-1);

  useEffect(() => {
    const el = desk.current;
    if (!el) return;
    const onScroll = () => {
      let current = -1;
      headings.forEach((h, i) => {
        const dom = editor.view.nodeDOM(h.pos) as HTMLElement | null;
        if (dom && dom.getBoundingClientRect().top < 180) current = i;
      });
      setActive(current);
    };
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [headings, editor, desk]);

  if (headings.length < 2) return null;
  return (
    <nav className="outline" aria-label="On this page">
      <div className="outline-title">On this page</div>
      <ul>
        {headings.map((h, i) => (
          <li key={`${h.pos}-${i}`} className={`lvl-${h.level}${i === active ? ' is-active' : ''}`}>
            <button
              type="button"
              onClick={() => {
                const dom = editor.view.nodeDOM(h.pos) as HTMLElement | null;
                dom?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                editor.chain().setTextSelection(h.pos + 1).run();
              }}
            >
              {h.text}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export { MOD };
