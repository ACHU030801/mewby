import { EditorContent, Extension, useEditor, type Editor, type JSONContent } from '@tiptap/react';
import { EditorState, Selection } from '@tiptap/pm/state';
import { AlertCircle, BellRing, BookOpen, Check, ChevronDown, CloudOff, FileText, Loader2, MessageCircle, Mic, MoreHorizontal, PanelLeft, Plus, Search, Shapes, Sheet, X } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent } from 'react';
import { flushSync } from 'react-dom';
import { ChatPanel } from '../src/components/ChatPanel';
import { DiagramMenu, type DiagramPlace } from '../src/components/DiagramMenu';
import { HabitArt } from '../src/components/HabitArt';
import { TabGlyph } from '../src/components/Icons';
import { CardSidebar, SIDEBAR_WIDTH } from './CardSidebar';
import { setPopoverBoundary } from '../src/components/Popover';
import { editorBus } from '../src/editor/bus';
import { dictationPhase, finishDictation, languageName, provideDictation, useDictation } from '../src/editor/dictation';
import { coreExtensions } from '../src/editor/extensions/core';
import { copyLinkToClipboard, headingLinksKey, revealHeading } from '../src/editor/extensions/HeadingLinks';
import { applyReminderCorrections, findReminder, reminderCorrections } from '../src/editor/extensions/Reminder';
import { provideReminders, refreshReminders } from '../src/lib/reminders';
import { applyCorrections, chipsIn } from '../src/lib/reminderDoc';
import { pageMention } from '../src/editor/extensions/PageMention';
import { imageBlock, imageFiles, insertImages, pickImages } from '../src/editor/images';
import { ImageMenu, LinkMenu, PanelMenu, TableMenu } from '../src/editor/menus';
import { provideAi, useAiAvailable } from '../src/editor/ai';
import { AskAiMenu } from '../src/editor/AskAi';
import { CommentsMenu } from '../src/editor/Comments';
import { TidyDictation } from '../src/editor/TidyDictation';
import { mergeIntoEditor, mergeIntoState } from '../src/editor/merge';
import { Toolbar } from '../src/editor/Toolbar';
import {
  bridge,
  cardChats,
  DEFAULT_BUBBLE,
  DEFAULT_CARD,
  MAX_BUBBLE,
  MIN_BUBBLE,
  MIN_CARD,
  type CardSize,
  type FloatLayout,
  type FloatStatus,
  type FloatTarget,
  type HabitNudge,
  type MoveTo,
  type TargetRef,
} from './bridge';
import { Cat, type CatMood } from './Cat';
import { CHAT_DOCK_WIDTH, ChatLayoutMenu, loadChatLayout, saveChatLayout, type ChatLayout } from './ChatLayout';
import { MewbyChat } from './MewbyChat';
import { quickPages, setPages } from './pages';
import { PageSession, type PageHooks, type PageSync } from './pageSession';
import { binderId, firstLine, noteHasContent, noteTab, readTabs, tabId, writeTabs, type CanvasTab, type NoteTab, type PageTab, type Tab, type TabSet, type WorkbookTab } from './tabs';
import { canvasTookKey, type CanvasPaneHandle, type CanvasSync } from './canvasHost';
import type { WorkbookPaneHandle } from './WorkbookPane';

// The drawing code is big, so it loads the first time a canvas tab shows.
const CanvasPane = lazy(() => import('./CanvasPane'));
// So does the grid and its formulas, the first time a workbook tab shows.
const WorkbookPane = lazy(() => import('./WorkbookPane'));

const MOD = /Mac/.test(navigator.userAgent) ? '⌘' : 'Ctrl ';
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

type Flash = { kind: 'saved' | 'queued' | 'error' | 'info' | 'closed' | 'notice'; text: string; pageId?: string; undo?: () => void };

/** What a tab keeps while another is showing: its place in the editor and, for a page, its saving. */
type TabRuntime = {
  /** The editor as the tab was left: text, cursor and undo. */
  state?: EditorState;
  scroll?: number;
  session?: PageSession;
  sync?: PageSync;
  /** The page has come in from the binder. */
  ready?: boolean;
  opening?: boolean;
  /** The page couldn't be fetched because Mewby isn't running; it opens once it is. */
  offline?: boolean;
  /** A note already made into this page, which couldn't be opened here yet: the next try opens it, not a new one. */
  filedAs?: string;
};
/** A resize in progress: where the pointer started, which way each axis grows (-1, 0 or 1), and the size so far. */
type Sizing = { x: number; y: number; dx: number; dy: number; from: CardSize; max: CardSize; size: CardSize; frame: number };

const clamp = (n: number, min: number, max: number) => Math.round(Math.min(Math.max(n, min), Math.max(min, max)));
const RESIZE_CURSOR = { x: 'ew-resize', y: 'ns-resize', '-1-1': 'nwse-resize', '11': 'nwse-resize', '-11': 'nesw-resize', '1-1': 'nesw-resize' };

/** Every image address in a note, so the desktop app knows which kept images are still in use. */
function imageSrcs(node: JSONContent | null | undefined, out: string[] = []): string[] {
  if (node?.type === 'image' && typeof node.attrs?.src === 'string') out.push(node.attrs.src);
  node?.content?.forEach((child) => imageSrcs(child, out));
  return out;
}

/**
 * Hands an image to the desktop app, which keeps it on this Mac until the note is filed. For a page open in the
 * card (`toBinder`) it goes straight to the binder, since the page saves as you type.
 */
async function keepImage(file: File, toBinder: boolean) {
  const res = await bridge.addImage({ type: file.type, data: await file.arrayBuffer() }, { toBinder });
  if ('error' in res) throw new Error(res.error);
  return res.src;
}

const BLANK: JSONContent = { type: 'doc', content: [{ type: 'paragraph' }] };

/** A tab's document as a fresh editor state of its own, its undo starting empty. */
function freshState(editor: Editor, content: JSONContent | null, atEnd: boolean) {
  let doc;
  try {
    doc = editor.schema.nodeFromJSON(content ?? BLANK);
  } catch {
    doc = editor.schema.nodeFromJSON(BLANK);
  }
  return EditorState.create({ doc, plugins: editor.state.plugins, selection: atEnd ? Selection.atEnd(doc) : undefined });
}

/**
 * Puts a whole document in the card as a fresh start, so undo can't reach back into what was there before (another
 * tab's note or page). With `atEnd` the cursor waits at the end, ready to carry on writing.
 */
function resetDoc(editor: Editor, content: JSONContent | null, atEnd: boolean) {
  editor.view.updateState(freshState(editor, content, atEnd));
  // Lets the toolbar and menus, which follow transactions, catch up with the new document.
  editor.view.dispatch(editor.state.tr.setMeta('addToHistory', false).scrollIntoView());
}

/* ---------------- motion ---------------- */

/** A newly chosen folder slips in as a fresh divider: the binder's tab rise, from behind the card. */
function riseTab(el: HTMLElement | null) {
  if (!el || calm()) return;
  el.classList.add('is-rising');
  const a = el.animate([{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], {
    duration: 480,
    easing: EASE_OUT,
  });
  a.onfinish = a.oncancel = () => el.classList.remove('is-rising');
}

/** The window's transparent parts: around the card and bubble, and the gap between them. Everything else drawn
    in the window (the card, the bubble, and menus and pickers, which open in <body>) takes the click. */
const isGlass = (target: EventTarget | null) =>
  target === document.documentElement || target === document.body || (target instanceof Element && target.matches('#root, .stage, .note'));

/* ---------------- tab keys ---------------- */

type TabKeyActions = { open: boolean; newTab(): void; reopen(): void; close(): void; step(by: number): void; nth(n: number): void };
const IS_MAC = /Mac/.test(navigator.userAgent);

/**
 * The browser's tab keys, while the card is open: ⌘T a new note, ⌘⇧T the tab closed last, ⌘W close, ⌃Tab and
 * ⌘⇧] the next tab, ⌃⇧Tab and ⌘⇧[ the one before, ⌘1 to ⌘8 by place and ⌘9 the last. Returns whether it took the key.
 */
function tabKeys(e: KeyboardEvent, act: TabKeyActions): boolean {
  if (!act.open || e.defaultPrevented || e.altKey) return false;
  const mod = IS_MAC ? e.metaKey : e.ctrlKey;
  const key = e.key.toLowerCase();
  let run: (() => void) | null = null;
  if (mod && key === 't') run = e.shiftKey ? act.reopen : act.newTab;
  else if (mod && !e.shiftKey && key === 'w') run = act.close;
  else if (e.ctrlKey && e.key === 'Tab') run = () => act.step(e.shiftKey ? -1 : 1);
  else if (mod && e.shiftKey && (e.code === 'BracketRight' || e.code === 'BracketLeft')) run = () => act.step(e.code === 'BracketRight' ? 1 : -1);
  else if (mod && !e.shiftKey && /^[1-9]$/.test(e.key)) run = () => act.nth(Number(e.key));
  if (!run) return false;
  e.preventDefault();
  run();
  return true;
}

/**
 * The bubble's size and margin the window was opened with (desktop/main.mjs puts them in the page's address), so
 * its first frame shows them, before the layout arrives.
 */
function firstBubble(): Pick<FloatLayout, 'bubble' | 'margin'> {
  const query = new URLSearchParams(location.search);
  const read = (key: string) => {
    const n = Number(query.get(key) ?? NaN);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };
  return { bubble: read('bubble'), margin: read('margin') };
}

/* ---------------- app ---------------- */

export function App() {
  const [boot] = useState(readTabs);
  const bootNote = boot.tabs.find((t): t is NoteTab => t.id === boot.active && t.kind === 'note') ?? null;
  const [layout, setLayout] = useState<FloatLayout>(() => ({ open: false, h: 'right', v: 'up', card: DEFAULT_CARD, max: DEFAULT_CARD, ...firstBubble() }));
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const [status, setStatus] = useState<FloatStatus | null>(null);
  const statusRef = useRef(status);
  statusRef.current = status;

  // The tabs along the top, as in a browser: notes being written and pages open here. The lists live in refs as
  // well, so a change and a read straight after it agree.
  const [tabs, setTabsState] = useState<Tab[]>(boot.tabs);
  const [activeId, setActiveState] = useState(boot.active);
  const tabsRef = useRef(boot.tabs);
  const activeRef = useRef(boot.active);
  const setTabs = (next: Tab[]) => {
    tabsRef.current = next;
    setTabsState(next);
  };
  const setActive = (id: string) => {
    activeRef.current = id;
    setActiveState(id);
  };
  const updateTab = (id: string, patch: Partial<Omit<NoteTab, 'kind'>> | Partial<Omit<PageTab, 'kind'>>) => {
    if (tabsRef.current.some((t) => t.id === id)) setTabs(tabsRef.current.map((t) => (t.id === id ? ({ ...t, ...patch } as Tab) : t)));
  };
  const runtime = useRef(new Map<string, TabRuntime>()).current;
  const rt = (id: string) => {
    let r = runtime.get(id);
    if (!r) runtime.set(id, (r = {}));
    return r;
  };
  /** The tab whose text the editor holds. Set as soon as a switch starts. */
  const shownTab = useRef<string | null>(null);
  /** Tabs closed lately, newest last, to bring back with Undo or ⌘⇧T. */
  const closedTabs = useRef<{ tab: Tab; index: number }[]>([]);
  /** The first launch after tabs came in: the page the card last showed opens in a tab of its own. */
  const migrating = useRef(!!boot.migrated);
  /** Whether the tab about to show takes the keyboard (not when moving along the tabs with the arrow keys). */
  const focusOnShow = useRef(true);
  /** A tab just opened or given a new folder, to slip in as a fresh divider once drawn. */
  const rising = useRef<string | null>(null);
  const tabEls = useRef(new Map<string, HTMLElement>()).current;
  // Tabs squeezed narrow behind the one showing hide their close button, so a click on one always brings it forward.
  const [narrowWatch] = useState(() =>
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver((entries) => {
          for (const e of entries) (e.target as HTMLElement).toggleAttribute('data-narrow', e.contentRect.width < 64);
        }),
  );
  const tabRefs = useRef(new Map<string, (el: HTMLElement | null) => () => void>()).current;
  /** One ref per tab, kept for its life, so it is set up once rather than on every render. */
  const tabRefFor = (id: string) => {
    let ref = tabRefs.get(id);
    if (!ref) {
      ref = (el) => {
        if (el) {
          tabEls.set(id, el);
          narrowWatch?.observe(el);
        }
        return () => {
          if (el) narrowWatch?.unobserve(el);
          tabEls.delete(id);
          tabRefs.delete(id);
        };
      };
      tabRefs.set(id, ref);
    }
    return ref;
  };
  const tabListRef = useRef<HTMLDivElement>(null);

  // A page tab showing in the card: which one, once it is there, and how its saving is going.
  const [openPage, setOpenPage] = useState<{ id: string; icon: string | null; ready: boolean; offline?: boolean } | null>(null);
  const [pageSync, setPageSync] = useState<PageSync | null>(null);
  /** The showing page's saving, or null while a note shows. */
  const sessionRef = useRef<PageSession | null>(null);
  /** Set while the card's text is replaced or brought up to date from the binder: no save of its own. */
  const remote = useRef(false);
  const lastFolder = useRef<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  // The sidebar of folders and pages (CardSidebar.tsx): shut until asked for, and the card grows to hold it.
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuX, setMenuX] = useState(14);
  /** The + button's menu: a new note or a new canvas. */
  const [addOpen, setAddOpen] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);
  const [title, setTitle] = useState(bootNote?.title ?? '');
  const [empty, setEmpty] = useState(!bootNote?.content);
  const [docVersion, setDocVersion] = useState(0);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const [typing, setTyping] = useState(false);
  const tabRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  /** The tab of a page only just made (makeTab): once it opens, the keyboard goes to its title, not its text. */
  const titleFirst = useRef<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const saveRef = useRef<() => void>(() => {});
  /** Sends the keyboard to the title, with a little shake: a note takes its title first. */
  const askTitleRef = useRef<() => void>(() => {});
  /** The note showing has no title and nothing written yet, so its text is shut until it has one. */
  const lockedRef = useRef(false);
  const drag = useRef<{ x: number; y: number; moved: boolean; frame: number } | null>(null);
  const noteRef = useRef<HTMLElement>(null);
  const sizing = useRef<Sizing | null>(null);
  const bubbleRef = useRef<HTMLButtonElement>(null);

  // The binder's own editor: the same slash menu, toolbar, tables, code, panels, status and dates, so a quick
  // note files into the binder unchanged. Images wait on this Mac until the note is filed, and @ links come from
  // the page list the desktop app keeps.
  const extensions = useMemo(
    () => [
      ...coreExtensions({
        placeholder: ({ editor: e }) => (e.isEmpty ? 'Write, or type / for a table, code, an image and more' : 'Type / to insert a block, or @ to link a page'),
        // A page open here has links to its headings, which open in the binder; a note still being written doesn't.
        headingLinks: {
          context: () => {
            const tab = tabsRef.current.find((t) => t.id === (shownTab.current ?? activeRef.current));
            const binder = statusRef.current?.binder;
            return tab?.kind === 'page' && binder ? { href: (anchor) => `${binder}/#/p/${tab.pageId}/${encodeURIComponent(anchor)}` } : null;
          },
          onCopy: ({ url, text }) => {
            copyLinkToClipboard(url, text).then(
              () => setFlash({ kind: 'info', text: `Link to “${text}” copied. It opens the page at this heading.` }),
              () => setFlash({ kind: 'error', text: 'Couldn’t copy the link.' }),
            );
          },
        },
      }),
      imageBlock(),
      pageMention(quickPages),
      // Esc in the text closes the card, as anywhere else on it. The editor claims every Esc for itself, so this
      // comes last of all its keys: a menu in the text (/, @) that wants the Esc still takes it first.
      Extension.create({
        name: 'escapeCard',
        priority: 1,
        addKeyboardShortcuts: () => ({
          Escape: () => {
            escapeRef.current();
            return true;
          },
        }),
      }),
    ],
    [],
  );
  const addImagesRef = useRef<(files: File[], pos?: number) => void>(() => {});
  const editor = useEditor({
    extensions,
    content: bootNote?.content ?? '',
    autofocus: false,
    editorProps: {
      attributes: { class: 'doc note-doc', 'aria-label': 'Note' },
      handlePaste: (_view, event) => {
        const files = imageFiles(event.clipboardData?.files);
        if (!files.length) return false;
        addImagesRef.current(files);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = imageFiles(event.dataTransfer?.files);
        if (moved || !files.length) return false;
        addImagesRef.current(files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
        return true;
      },
      handleKeyDown: (_view, event) => {
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          saveRef.current();
          return true;
        }
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
          editorBus.emit('link');
          return true;
        }
        if (event.key.length === 1 && !event.metaKey && !event.ctrlKey) setTyping(true);
        return false;
      },
    },
    onUpdate: ({ editor: e }) => {
      setEmpty(e.isEmpty);
      setDocVersion((v) => v + 1);
      if (!remote.current && e.isEditable) sessionRef.current?.edit({ content: e.getJSON() });
    },
  });

  const addImages = (files: File[], pos?: number) => {
    if (!editor) return;
    if (lockedRef.current) return askTitleRef.current();
    const toBinder = !!sessionRef.current;
    insertImages(editor, files, (file) => keepImage(file, toBinder), (file, err) => setFlash({ kind: 'error', text: `Couldn’t add ${file.name}. ${err.message}` }), pos);
  };
  addImagesRef.current = addImages;
  // The heading link buttons follow the tab showing, and the binder's address, which can come after the text does.
  const shown = tabs.find((t) => t.id === activeId);
  const linkable = shown?.kind === 'page' && status?.binder ? `${status.binder} ${shown.pageId}` : '';
  useEffect(() => {
    if (editor && !editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(headingLinksKey, 'refresh'));
  }, [editor, linkable]);
  useEffect(() => (editor ? editorBus.on('image', () => pickImages((files) => addImagesRef.current(files))) : undefined), [editor]);
  useEffect(() => (editor ? editorBus.on('chat', () => openChatRef.current()) : undefined), [editor]);

  // Dictation goes through the desktop app to the binder's server, which runs Whisper on this Mac.
  useEffect(
    () =>
      provideDictation({
        check: async () => {
          const res = await bridge.speech();
          return res.ready ? null : res.reason;
        },
        transcribe: async (wav) => {
          const res = await bridge.transcribe(wav);
          if ('error' in res) throw new Error(res.error);
          if ('skipped' in res) throw new Error('Dictation was busy. Try again.');
          return res;
        },
        draft: async (wav) => {
          const res = await bridge.transcribe(wav, true);
          if ('error' in res) throw new Error(res.error);
          return 'skipped' in res ? null : res.text;
        },
        micBlocked: 'Mewby isn’t allowed to use the microphone. Turn it on in System Settings › Privacy & Security › Microphone.',
        report: (outcome) => {
          if (outcome.kind === 'error') return setFlash({ kind: 'error', text: outcome.message });
          if (outcome.kind === 'empty') return setFlash({ kind: 'info', text: 'Didn’t catch any speech. Try again a little closer to the microphone.' });
          const { language } = outcome.transcript;
          const name = language && language !== 'en' ? languageName(language) : null;
          setFlash(name ? { kind: 'info', text: `Heard ${name}, written in English.` } : null);
        },
      }),
    [],
  );
  // Ask Claude goes the same way: through the desktop app to the binder's server, which runs the Claude CLI.
  useEffect(
    () =>
      provideAi({
        check: async () => {
          const res = await bridge.ai();
          return res.ready ? null : res.reason;
        },
        ask: (request, signal) =>
          new Promise((resolve, reject) => {
            const id = crypto.randomUUID();
            signal.addEventListener('abort', () => bridge.stopAsk(id), { once: true });
            bridge.ask(id, request).then((res) => ('error' in res ? reject(new Error(res.error)) : resolve(res.text)), reject);
          }),
        stream: (request, onText, signal) =>
          new Promise((resolve, reject) => {
            const id = crypto.randomUUID();
            signal.addEventListener('abort', () => bridge.stopAsk(id), { once: true });
            bridge.askStream(id, request, onText).then((res) => ('error' in res ? reject(new Error(res.error)) : resolve(res.text)), reject);
          }),
      }),
    [],
  );
  // Closing the card while listening still writes down what was said, into the note waiting for next time.
  useEffect(() => {
    if (!layout.open && dictationPhase() === 'listening') finishDictation();
  }, [layout.open]);

  // Kept images that no note uses any more are cleared away, starting from what the tabs still hold.
  useEffect(() => bridge.tidyImages(keptImagesRef.current()), []);

  /* bridge subscriptions */
  useEffect(() => {
    bridge.layout().then(setLayout);
    bridge.status().then(setStatus);
    const offs = [
      bridge.onLayout((l) => {
        setLayout(l);
        if (!l.open) setMenuOpen(false);
      }),
      bridge.onStatus(setStatus),
      bridge.onFocus(() => setFocusTick((t) => t + 1)),
    ];
    return () => offs.forEach((off) => off());
  }, []);

  // Focus the body once the card is actually showing.
  useEffect(() => {
    if (!layout.open || !focusTick || !editor) return;
    const id = requestAnimationFrame(() => editor.commands.focus());
    return () => cancelAnimationFrame(id);
  }, [focusTick, layout.open, editor]);

  // Keep the tabs on disk while typing, notes and all, so they are all there next launch. A page saves itself.
  useEffect(() => {
    if (!editor) return;
    const t = setTimeout(() => writeTabs(snapshotRef.current()), 300);
    return () => clearTimeout(t);
  }, [tabs, activeId, title, docVersion, editor]);

  // The chips reach the reminders list a moment after the typing stops.
  useEffect(() => {
    if (!editor) return;
    const t = setTimeout(() => void syncRemindersRef.current(), 1200);
    return () => clearTimeout(t);
  }, [tabs, docVersion, editor]);

  // Reminders come through the desktop app, which asks the binder's server. It says how many are overdue (the bell
  // on the companion), and when any changed (Done from a notification, say) the notes are brought in line.
  const [overdue, setOverdue] = useState(0);
  const [nudging, setNudging] = useState(false);
  const reminderStamp = useRef('');
  useEffect(
    () =>
      provideReminders({
        list: async () => {
          const res = await bridge.reminders();
          if ('error' in res) throw new Error(res.error);
          return res;
        },
        update: async (id, patch) => {
          const res = await bridge.updateReminder(id, patch);
          if ('error' in res) throw new Error(res.error);
          return res;
        },
        remove: async (id) => {
          const res = await bridge.deleteReminder(id);
          if ('error' in res) throw new Error(res.error);
        },
      }),
    [],
  );
  useEffect(() => {
    if (!editor) return;
    const heard = (pulse: { open: number; stamp: string; nudge?: boolean }) => {
      setOverdue(pulse.open);
      if (pulse.stamp !== reminderStamp.current) {
        reminderStamp.current = pulse.stamp;
        void syncRemindersRef.current(true);
        void refreshReminders();
      }
      if (pulse.nudge) setNudging(true);
    };
    void bridge.remindersPulse().then((p) => p && heard(p));
    return bridge.onReminders(heard);
  }, [editor]);
  useEffect(() => {
    if (!nudging) return;
    const t = setTimeout(() => setNudging(false), calm() ? 600 : 1800);
    return () => clearTimeout(t);
  }, [nudging]);

  // A habit coming due (desktop/main.mjs): the companion hops and holds up its drawing, and the card shows it with
  // Done, Later and Skip. Answered anywhere (here, the Habits page, a notification), it's put down.
  const [habit, setHabit] = useState<HabitNudge | null>(null);
  const [habitError, setHabitError] = useState<string | null>(null);
  const [habitBusy, setHabitBusy] = useState(false);
  const shownHabit = useRef('');
  useEffect(() => {
    const heard = (h: HabitNudge | null) => {
      setHabit(h);
      setHabitError(null);
      // A new nudge gets the hop; the same one turning cross doesn't.
      const key = h ? `${h.id}-${h.at}` : '';
      if (h && key !== shownHabit.current) setNudging(true);
      shownHabit.current = key;
    };
    void bridge.habitCurrent().then((h) => h && heard(h));
    return bridge.onHabit(heard);
  }, []);
  // Cross (lively companions draw it): a nudge left waiting a while (the desktop app says when), one left until it gave
  // up (a sulk, for a while after), and a short huff at Skip. Done, or Later, puts it right.
  const [sulkUntil, setSulkUntil] = useState(0);
  const [sulking, setSulking] = useState(false);
  const [huff, setHuff] = useState(false);
  useEffect(() => {
    const heard = (until: number) => setSulkUntil(typeof until === 'number' ? until : 0);
    void bridge.sulkCurrent().then(heard);
    return bridge.onSulk(heard);
  }, []);
  useEffect(() => {
    const left = sulkUntil - Date.now();
    setSulking(left > 0);
    if (left <= 0) return;
    const t = setTimeout(() => setSulking(false), left);
    return () => clearTimeout(t);
  }, [sulkUntil]);
  useEffect(() => {
    if (!huff) return;
    const t = setTimeout(() => setHuff(false), 4500);
    return () => clearTimeout(t);
  }, [huff]);
  const cross = Boolean(habit?.cross) || sulking || huff;
  const answerHabit = async (answer: 'done' | 'later' | 'skip') => {
    if (!habit || habitBusy) return;
    setHabitBusy(true);
    const res = await bridge.answerHabit(habit.id, answer);
    setHabitBusy(false);
    if ('error' in res) return setHabitError(res.error);
    setHabit(null);
    if (answer === 'done') {
      setSulkUntil(0);
      setHuff(false);
      setNudging(true);
    } else if (answer === 'skip') setHuff(true);
  };

  // A chat with Mewby, the companion itself (the menu's Chat with Mewby): it fills the card over the note, as the
  // chat about a note does, and goes with the card.
  const [mewbyOpen, setMewbyOpen] = useState(false);
  useEffect(() => bridge.onMewbyChat(() => setMewbyOpen(true)), []);
  // The menu's Rename: the same chat, with its name open to change (each one counts, so asking again asks again).
  const [renameCall, setRenameCall] = useState(0);
  useEffect(
    () =>
      bridge.onNameCompanion(() => {
        setMewbyOpen(true);
        setRenameCall((n) => n + 1);
      }),
    [],
  );
  useEffect(() => {
    if (!layout.open) setMewbyOpen(false);
  }, [layout.open]);
  /** Back to the note, with the keyboard in it (or to the chat about the note, if that was showing: it takes the keyboard itself). */
  const closeMewby = () => {
    flushSync(() => setMewbyOpen(false));
    if (!chattingRef.current && editor && !editor.isDestroyed) editor.commands.focus(null, { scrollIntoView: false });
  };
  const mewbyRef = useRef(mewbyOpen);
  mewbyRef.current = mewbyOpen;
  const closeMewbyRef = useRef(closeMewby);
  closeMewbyRef.current = closeMewby;

  // A notification for a reminder in one of these notes was clicked: its tab comes forward, at the line.
  useEffect(() => {
    if (!editor) return;
    return bridge.onRevealReminder(({ noteId, id }) => {
      if (!tabsRef.current.some((t) => t.id === noteId)) return;
      activateRef.current(noteId);
      let tries = 0;
      const look = () => {
        if (editor.isDestroyed) return;
        const pos = shownTab.current === noteId ? findReminder(editor.state.doc, id) : null;
        if (pos == null) {
          if (++tries < 20) requestAnimationFrame(look);
          return;
        }
        const $chip = editor.state.doc.resolve(pos);
        revealHeading(editor.view, $chip.before($chip.depth), false);
      };
      requestAnimationFrame(look);
    });
  }, [editor]);

  // Saved and queued confirmations fade on their own; errors stay until the next try.
  useEffect(() => {
    if (!flash || flash.kind === 'error') return;
    const t = setTimeout(() => setFlash(null), 7000);
    return () => clearTimeout(t);
  }, [flash]);

  // Esc closes the folder menu first, then the chat (back to the note), then the card; an editor menu or the
  // menu's search box that took the Esc first keeps the card open. ⌘↵ saves from anywhere on the card (a toolbar
  // button, a page link just clicked); the title and the text handle it themselves first.
  /** A chat over the note takes Esc from anywhere; one docked beside the note, only while the keyboard is in it. */
  const chatTakesEsc = () => !dockedRef.current || !!document.activeElement?.closest('.chat-panel');
  const escape = () => {
    if (addOpen) {
      setAddOpen(false);
      addRef.current?.focus();
    } else if (menuOpen) {
      setMenuOpen(false);
      tabRef.current?.focus();
    } else if (mewbyRef.current && chatTakesEsc()) closeMewbyRef.current();
    else if (chattingRef.current && chatTakesEsc()) closeChatRef.current();
    else bridge.setOpen(false);
  };
  const escapeRef = useRef(escape);
  escapeRef.current = escape;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.defaultPrevented) {
        e.preventDefault();
        saveRef.current();
        return;
      }
      if (tabKeys(e, tabKeysRef.current)) return;
      // ⌘\ opens and shuts the sidebar, as in the binder.
      if (tabKeysRef.current.open && (IS_MAC ? e.metaKey : e.ctrlKey) && !e.altKey && e.key === '\\' && !e.defaultPrevented) {
        e.preventDefault();
        setSidebarOpen((was) => !was);
        return;
      }
      if (e.key !== 'Escape' || e.defaultPrevented || canvasTookKey.has(e)) return;
      escapeRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Chrome steps back while typing and returns as soon as the pointer moves or focus leaves the writing fields.
  useEffect(() => {
    if (!typing) return;
    if (!layout.open) return setTyping(false);
    let origin: [number, number] | null = null;
    const onMove = (e: MouseEvent) => {
      if (!origin) origin = [e.screenX, e.screenY];
      else if (Math.abs(e.screenX - origin[0]) + Math.abs(e.screenY - origin[1]) > 6) setTyping(false);
    };
    const wake = () => setTyping(false);
    const onFocus = (e: FocusEvent) => {
      if (!(e.target as Element | null)?.closest?.('.note-title, .ProseMirror')) setTyping(false);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mousedown', wake);
    window.addEventListener('focusin', onFocus);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', wake);
      window.removeEventListener('focusin', onFocus);
    };
  }, [typing, layout.open]);

  // Clicks on the transparent parts of the window fall through to whatever app is underneath.
  useEffect(() => {
    let ignoring: boolean | null = null;
    const set = (ignore: boolean) => {
      if (ignore === ignoring) return;
      ignoring = ignore;
      bridge.passthrough(ignore);
    };
    const onMove = (e: MouseEvent) => {
      if (drag.current || sizing.current) return;
      set(isGlass(e.target));
    };
    const onLeave = () => !drag.current && !sizing.current && set(true);
    // The desktop app changes it too (on a drop from another app, or as the card closes), so after a trip to
    // another app the next move says again what's under the pointer rather than trusting what was said last.
    const forget = () => {
      ignoring = null;
    };
    set(true);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('focus', forget);
    window.addEventListener('blur', forget);
    document.documentElement.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('focus', forget);
      window.removeEventListener('blur', forget);
      document.documentElement.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  // The focus log (desktop/main.mjs): where presses land on the card, whether the page has the keyboard, and
  // whether keys arrive. Places only, never what's written or typed.
  const editorForLog = useRef(editor);
  editorForLog.current = editor;
  useEffect(() => {
    const area = (el: Element | null): string => {
      if (!el || el === document.body || el === document.documentElement) return 'nothing';
      if (el.closest('.ProseMirror')) return 'the text';
      if (el.closest('.note-title')) return 'the title';
      if (el.closest('.note-head')) return el.closest('button') ? 'a header button' : 'the header';
      if (el.closest('.note-foot')) return el.closest('button') ? 'a footer button' : 'the footer';
      if (el.closest('.note-body')) return 'beside the text';
      if (el.closest('.note-tabs, .note-tab')) return 'the tabs';
      if (el.closest('.bubble')) return 'the bubble';
      if (el.closest('.chat-panel')) return 'the chat';
      if (el.closest('.note-canvas')) return 'the canvas';
      if (el.closest('.note-workbook')) return 'the workbook';
      if (el.closest('.popover, .menu, [role=menu], [role=dialog], [role=listbox]')) return 'a menu';
      return `<${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? ` ${el.className.split(' ')[0]}` : ''}>`;
    };
    const where = () => {
      const e = editorForLog.current;
      return `page ${document.hasFocus() ? 'has' : 'lacks'} focus, keys go to ${area(document.activeElement)}${e && !e.isDestroyed ? `, text ${e.isEditable ? 'editable' : 'NOT editable'}` : ''}`;
    };
    let lastKey = 0;
    const onDown = (e: PointerEvent) => {
      bridge.diag(`press on ${area(e.target as Element)} (${where()})`);
      window.setTimeout(() => bridge.diag(`after the press: ${where()}`), 350);
    };
    const onKey = (e: KeyboardEvent) => {
      if (Date.now() - lastKey < 3000) return;
      lastKey = Date.now();
      bridge.diag(`keys arriving in ${area(e.target as Element)}`);
    };
    const onFocus = () => bridge.diag(`page focus (${where()})`);
    const onBlur = () => bridge.diag('page blur');
    addEventListener('pointerdown', onDown, true);
    addEventListener('keydown', onKey, true);
    addEventListener('focus', onFocus);
    addEventListener('blur', onBlur);
    return () => {
      removeEventListener('pointerdown', onDown, true);
      removeEventListener('keydown', onKey, true);
      removeEventListener('focus', onFocus);
      removeEventListener('blur', onBlur);
    };
  }, []);

  // Back from another app, typing goes into the note. macOS can give the window the keyboard without the page
  // seeing a click (the shortcut, a press it keeps for itself), and when nothing on the card had the focus when
  // you left (you'd last pressed its header, say) there would be nowhere for the keys to go and no cursor.
  useEffect(() => {
    if (!editor) return;
    const onWindowFocus = () => {
      const held = document.activeElement;
      if (held && held !== document.body && held !== document.documentElement) return;
      if (!layoutRef.current.open || editor.isDestroyed || !editor.isEditable || chattingRef.current) return;
      editor.commands.focus(null, { scrollIntoView: false });
    };
    window.addEventListener('focus', onWindowFocus);
    return () => window.removeEventListener('focus', onWindowFocus);
  }, [editor]);

  useEffect(() => setPages(status?.targets), [status]);

  const targets = status?.targets ?? [];
  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0];
  const firstFolder = targets.find((t) => t.kind === 'folder') ?? null;
  const folderOf = (t: NoteTab) => targets.find((x) => x.kind === 'folder' && x.id === t.folderId) ?? firstFolder;
  const pageTarget = (t: PageTab) => targets.find((x) => x.kind === 'page' && x.id === t.pageId) ?? null;
  const canvasTarget = (t: CanvasTab) => targets.find((x) => x.kind === 'canvas' && x.id === t.canvasId) ?? null;
  const workbookTarget = (t: WorkbookTab) => targets.find((x) => x.kind === 'workbook' && x.id === t.workbookId) ?? null;
  const heldTarget = (t: PageTab | CanvasTab | WorkbookTab) => (t.kind === 'page' ? pageTarget(t) : t.kind === 'canvas' ? canvasTarget(t) : workbookTarget(t));
  const colorOf = (t: Tab) => (t.kind === 'note' ? folderOf(t)?.color : heldTarget(t)?.color) ?? 'marigold';
  const toPage = activeTab.kind === 'page';
  /** A canvas shows in the card instead of the text: no title field, toolbar or chat, and a bigger card. */
  const onCanvas = activeTab.kind === 'canvas';
  const canvasRef = useRef<CanvasPaneHandle>(null);
  const [canvasSync, setCanvasSync] = useState<CanvasSync | null>(null);
  useEffect(() => setCanvasSync(null), [activeTab.id]);
  /** A workbook shows in the card as a canvas does, with a card size of its own. */
  const onSheet = activeTab.kind === 'workbook';
  const workbookRef = useRef<WorkbookPaneHandle>(null);
  const [sheetSync, setSheetSync] = useState<CanvasSync | null>(null);
  useEffect(() => setSheetSync(null), [activeTab.id]);
  // The desktop app gives a canvas and a workbook each their own card size, bigger than a note's.
  useEffect(() => bridge.setMode(onCanvas ? 'canvas' : onSheet ? 'workbook' : 'note'), [onCanvas, onSheet]);
  /** What the binder button and the More menu open: the page, canvas or workbook showing, else the binder itself. */
  const heldId = activeTab.kind === 'canvas' ? activeTab.canvasId : activeTab.kind === 'workbook' ? activeTab.workbookId : (openPage?.id ?? undefined);
  const heldKind = activeTab.kind === 'canvas' || activeTab.kind === 'workbook' ? activeTab.kind : 'page';
  const binderLabel =
    activeTab.kind === 'canvas' || activeTab.kind === 'workbook' ? `Open this ${activeTab.kind} in the binder` : openPage ? 'Open this page in the binder' : 'Open the binder';
  /** Where the note showing is filed on Save. */
  const folder = activeTab.kind === 'note' ? folderOf(activeTab) : null;
  /** The folder or page the showing tab stands for, which the menu marks. */
  const target: FloatTarget | null = activeTab.kind === 'note' ? folder : heldTarget(activeTab);
  const pending = status?.pending ?? 0;
  // A new note takes its title first: until it has one, its text is shut. (A note written before this came in,
  // with text but no title, stays open, and saves once it is given a title.)
  const locked = activeTab.kind === 'note' && !title.trim() && empty;
  lockedRef.current = locked;
  const titleNow = useRef(title);
  titleNow.current = title;
  useEffect(() => {
    if (activeTab.kind === 'note' && activeTab.folderId) lastFolder.current = activeTab.folderId;
  }, [activeTab]);

  // Chat with Claude about what the tab holds. It takes the card's place over the note (each tab keeps its own
  // conversation, and whether it was showing it); going back to the note keeps the chat as it was, an answer still
  // being written included, until another tab comes forward.
  const canChat = useAiAvailable();
  const [chatShown, setChatShown] = useState<ReadonlySet<string>>(() => new Set());
  const [chatFor, setChatFor] = useState<string | null>(null);
  const chatting = canChat && !onCanvas && !onSheet && chatShown.has(activeTab.id);
  const chatNoun = activeTab.kind === 'page' ? 'page' : 'note';
  const showChat = (id: string, on: boolean) => {
    setChatFor(id);
    setChatShown((shown) => {
      if (shown.has(id) === on) return shown;
      const next = new Set(shown);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  };
  const openChat = () => {
    setMenuOpen(false);
    showChat(activeRef.current, true);
  };
  /** Back to the note, with the keyboard in it where it was left. */
  const closeChat = () => {
    flushSync(() => showChat(activeRef.current, false));
    if (editor && !editor.isDestroyed) editor.commands.focus(null, { scrollIntoView: false });
  };
  const chattingRef = useRef(chatting);
  chattingRef.current = chatting;
  const closeChatRef = useRef(closeChat);
  closeChatRef.current = closeChat;
  const openChatRef = useRef(openChat);
  openChatRef.current = openChat;

  // Where a chat sits (ChatLayout.tsx): over the note, or docked along the card's left or right edge with the note
  // in view beside it. Docked, the card grows by the chat's width, as it does by the sidebar's (the desktop app
  // takes the two as one extra width). Docking needs room for the smallest note beside the chat and the sidebar;
  // where there isn't any, and over a canvas or a workbook, a chat fills the card whatever was chosen.
  const [chatLayout, setChatLayout] = useState<ChatLayout>(loadChatLayout);
  const sideWidth = sidebarOpen ? SIDEBAR_WIDTH : 0;
  const canDock = layout.max.width - sideWidth - CHAT_DOCK_WIDTH >= MIN_CARD.width;
  /** The edge chats dock along, or null when they fill the card. */
  const dock = chatLayout !== 'full' && canDock && !onCanvas && !onSheet ? chatLayout : null;
  /** A chat is showing beside the note. */
  const docked = dock && (chatting || mewbyOpen) ? dock : null;
  /** A chat is showing over the note, which waits beneath it. */
  const covered = (chatting || mewbyOpen) && !dock;
  const extraWidth = sideWidth + (docked ? CHAT_DOCK_WIDTH : 0);
  useEffect(() => bridge.sidebar(extraWidth), [extraWidth]);
  const dockedRef = useRef(docked);
  dockedRef.current = docked;
  const chatLayoutMenu =
    onCanvas || onSheet ? undefined : (
      <ChatLayoutMenu
        value={chatLayout}
        shown={dock ?? 'full'}
        canDock={canDock}
        onChange={(next) => {
          setChatLayout(next);
          saveChatLayout(next);
        }}
      />
    );
  /** Where a new note goes: the folder used last, else Quick notes. */
  const noteFolder = () =>
    lastFolder.current ?? targets.find((t) => t.kind === 'folder' && t.id === status?.lastTargetId)?.id ?? firstFolder?.id ?? null;

  /** Whether a tab holds anything worth keeping; the showing note is read from the card itself. */
  const hasContent = (t: Tab) => {
    if (t.kind !== 'note') return true;
    if (t.id === shownTab.current && editor) return !!titleNow.current.trim() || !editor.isEmpty;
    return noteHasContent(t.title, t.content);
  };

  /** Every tab as it stands, the showing one read from the card: what is kept on disk. */
  const snapshot = (): TabSet => ({
    tabs: tabsRef.current.map((t) => {
      if (t.id !== shownTab.current || !editor) return t;
      if (t.kind === 'note') return { ...t, title: titleNow.current, content: editor.isEmpty ? null : editor.getJSON() };
      return runtime.get(t.id)?.ready ? { ...t, title: titleNow.current } : t;
    }),
    active: activeRef.current,
  });
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  /** Images the notes in tabs (and those just closed, for Undo) still use. */
  const keptImages = () => {
    const srcs: string[] = [];
    for (const t of snapshot().tabs) if (t.kind === 'note') imageSrcs(t.content, srcs);
    for (const { tab } of closedTabs.current) if (tab.kind === 'note') imageSrcs(tab.content, srcs);
    return srcs;
  };
  const keptImagesRef = useRef(keptImages);
  keptImagesRef.current = keptImages;

  /* reminders: the chips in the notes being written, kept in the binder's list through the desktop app */
  const remindersSent = useRef('');
  const syncingReminders = useRef<Promise<void> | null>(null);
  /** Sends the chips of every note to the list, and brings each note in line with what the list says now. */
  const syncReminders = async (force = false): Promise<void> => {
    if (!editor) return;
    if (syncingReminders.current) {
      await syncingReminders.current;
      return syncRemindersRef.current(force);
    }
    const notes = snapshot().tabs.flatMap((t) =>
      t.kind === 'note' ? [{ id: t.id, title: (t.title.trim() || firstLine(t.content)).slice(0, 200), chips: chipsIn(t.content) }] : [],
    );
    const withChips = notes.filter((n) => n.chips.length);
    const key = JSON.stringify(withChips);
    if (!force && key === remindersSent.current) return;
    remindersSent.current = key;
    const run = (async () => {
      const res = await bridge.syncReminderNotes(withChips);
      if ('error' in res) {
        remindersSent.current = '';
        return;
      }
      for (const [noteId, fixes] of Object.entries(res.corrections)) {
        if (noteId === shownTab.current) {
          applyReminderCorrections(editor, fixes);
          continue;
        }
        const tab = tabsRef.current.find((t) => t.id === noteId);
        if (tab?.kind !== 'note') continue;
        const r = runtime.get(noteId);
        if (r?.state) {
          const tr = reminderCorrections(r.state, fixes);
          if (!tr) continue;
          r.state = r.state.apply(tr);
          updateTab(noteId, { content: r.state.doc.toJSON() as JSONContent });
        } else if (tab.content) {
          const out = applyCorrections(tab.content, fixes);
          if (out.changed) updateTab(noteId, { content: out.doc });
        }
      }
      void refreshReminders();
    })();
    syncingReminders.current = run;
    try {
      await run;
    } finally {
      syncingReminders.current = null;
    }
  };
  const syncRemindersRef = useRef(syncReminders);
  syncRemindersRef.current = syncReminders;

  /** Puts a document and title in the card without saving either anywhere. */
  const replaceCard = (content: JSONContent | null, nextTitle: string, atEnd: boolean) => {
    if (!editor) return;
    remote.current = true;
    try {
      resetDoc(editor, content, atEnd);
    } finally {
      remote.current = false;
    }
    setTitle(nextTitle);
    setEmpty(editor.isEmpty);
    setDocVersion((v) => v + 1);
  };

  /** Shows a tab's editor again as it was left: its text, cursor and undo. */
  const restoreCard = (state: EditorState, nextTitle: string) => {
    if (!editor) return;
    remote.current = true;
    try {
      // The same plugins the editor runs now (menus register theirs once the editor is up).
      editor.view.updateState(state.plugins === editor.state.plugins ? state : state.reconfigure({ plugins: editor.state.plugins }));
      editor.view.dispatch(editor.state.tr.setMeta('addToHistory', false));
    } finally {
      remote.current = false;
    }
    setTitle(nextTitle);
    setEmpty(editor.isEmpty);
    setDocVersion((v) => v + 1);
  };

  /** How a page tab's saving reaches the card: straight in while it shows, into its kept state while it doesn't. */
  const pageHooks = (id: string, self: PageSession): PageHooks => {
    const mine = () => {
      const r = runtime.get(id);
      return r?.session === self ? r : null;
    };
    return {
      merge: (base, newer) => {
        const r = mine();
        if (!r || !editor || editor.isDestroyed) return null;
        if (shownTab.current === id && r.ready) {
          remote.current = true;
          try {
            mergeIntoEditor(editor, base, newer.content);
          } finally {
            remote.current = false;
          }
          setEmpty(editor.isEmpty);
          return editor.getJSON();
        }
        if (!r.state) return null;
        r.state = mergeIntoState(r.state, base, newer.content);
        return r.state.doc.toJSON();
      },
      retitle: (next) => {
        if (!mine()) return;
        updateTab(id, { title: next });
        if (shownTab.current === id && next !== titleNow.current) setTitle(next);
      },
      lost: (message) => {
        const r = mine();
        const tab = tabsRef.current.find((t) => t.id === id);
        if (!r || !tab || !editor) return;
        // What was on the page stays, as a note in the same place along the tabs.
        const here = shownTab.current === id;
        const kept = here ? editor.getJSON() : (r.state?.doc.toJSON() ?? null);
        const keptTitle = here ? titleNow.current : tab.title;
        const note = noteTab(noteFolder(), keptTitle, kept);
        runtime.delete(id);
        setTabs(tabsRef.current.map((t) => (t.id === id ? note : t)));
        if (activeRef.current === id) setActive(note.id);
        setFlash({
          kind: 'error',
          text: here ? `${message} What was on it is here as a new note.` : `${keptTitle || 'A page'}: ${message} What was on it is kept in a note tab.`,
        });
      },
      state: (sync) => {
        const r = mine();
        if (!r) return;
        r.sync = sync;
        if (shownTab.current === id) setPageSync(sync);
      },
    };
  };

  /** Fetches a page tab's page from the binder, the first time it shows (or once Mewby is running again). */
  const openTabPage = async (tab: PageTab) => {
    if (!editor) return;
    const r = rt(tab.id);
    if (r.opening) return;
    r.opening = true;
    const session = r.session ?? new PageSession(tab.pageId, (self) => pageHooks(tab.id, self));
    r.session = session;
    if (shownTab.current === tab.id) {
      sessionRef.current = session;
      setOpenPage({ id: tab.pageId, icon: tab.icon, ready: false, offline: r.offline });
    }
    const res = await session.open();
    r.opening = false;
    if (runtime.get(tab.id) !== r || editor.isDestroyed) return;
    const here = shownTab.current === tab.id;
    if ('error' in res) {
      r.sync = undefined;
      if (res.offline) {
        r.offline = true;
        if (here) {
          setPageSync(null);
          setOpenPage({ id: tab.pageId, icon: tab.icon, ready: false, offline: true });
        }
        return;
      }
      removeTab(tab.id);
      setFlash({ kind: 'error', text: res.error });
      return;
    }
    r.offline = false;
    r.ready = true;
    r.state = freshState(editor, res.page.content, true);
    updateTab(tab.id, { title: res.page.title, icon: res.page.icon });
    if (!here) return;
    setOpenPage({ id: tab.pageId, icon: res.page.icon, ready: true });
    restoreCard(r.state, res.page.title);
    editor.setEditable(true, false);
    const made = titleFirst.current === tab.id;
    if (made) titleFirst.current = null;
    if (!layoutRef.current.open) return;
    if (made) titleRef.current?.focus();
    else editor.commands.focus('end');
  };

  /** Keeps the tab being left as it is: its editor state, and for a note, its text on disk. */
  const leave = (id: string | null) => {
    const tab = tabsRef.current.find((t) => t.id === id);
    // A canvas or a workbook keeps itself: it saves as it goes, and once more as it leaves the card.
    if (!tab || !editor || tab.kind === 'canvas' || tab.kind === 'workbook') return;
    // A note with a title becomes its page now, rather than when it next shows. It reads the note before the switch.
    if (tab.kind === 'note' && titleNow.current.trim()) void promoteRef.current();
    const r = rt(tab.id);
    if (tab.kind === 'page' && !r.ready) return;
    r.state = editor.state;
    r.scroll = bodyRef.current?.scrollTop ?? 0;
    if (tab.kind === 'note') updateTab(tab.id, { title: titleNow.current, content: editor.isEmpty ? null : editor.getJSON() });
    else {
      updateTab(tab.id, { title: titleNow.current });
      // What was typed last goes to the binder now rather than after the usual pause.
      void r.session?.flush();
    }
  };

  /** Puts a tab in the card: as it was left, or fresh for a page showing the first time. */
  const show = (tab: Tab) => {
    if (!editor) return;
    const r = rt(tab.id);
    const focus = focusOnShow.current && layoutRef.current.open;
    focusOnShow.current = true;
    if (tab.kind === 'canvas' || tab.kind === 'workbook') {
      // The text steps aside (empty, and not editable) while the canvas or the workbook shows in its place.
      sessionRef.current = null;
      setOpenPage(null);
      setPageSync(null);
      replaceCard(null, '', false);
      editor.setEditable(false, false);
      return;
    }
    if (tab.kind === 'note') {
      sessionRef.current = null;
      setOpenPage(null);
      setPageSync(null);
      if (r.state) restoreCard(r.state, tab.title);
      else replaceCard(tab.content, tab.title, true);
    } else {
      sessionRef.current = r.session ?? null;
      setPageSync(r.sync ?? null);
      if (!r.ready || !r.state) {
        setOpenPage({ id: tab.pageId, icon: tab.icon, ready: false, offline: r.offline });
        replaceCard(null, tab.title, false);
        editor.setEditable(false, false);
        void openTabPage(tab);
        return;
      }
      setOpenPage({ id: tab.pageId, icon: tab.icon, ready: true });
      restoreCard(r.state, tab.title);
    }
    editor.setEditable(true, false);
    const scroll = r.scroll ?? 0;
    if (focus) editor.commands.focus(null, { scrollIntoView: false });
    requestAnimationFrame(() => {
      if (bodyRef.current && shownTab.current === tab.id) bodyRef.current.scrollTop = scroll;
    });
  };

  // The card follows the tab chosen: the one left is kept as it was, and the new one comes back as it was left.
  // It switches before the window is drawn again, so no frame shows one tab's name with another's text.
  useLayoutEffect(() => {
    if (!editor) return;
    const tab = tabsRef.current.find((t) => t.id === activeId);
    if (!tab || shownTab.current === tab.id) return;
    leave(shownTab.current);
    shownTab.current = tab.id;
    show(tab);
    // The switch reads the tabs as they are when the tab changes, not each time they change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, activeId]);

  // A note's text opens once it has a title. Until then it can't be written in, and the keyboard waits in the title.
  useLayoutEffect(() => {
    if (!editor || editor.isDestroyed || activeTab.kind !== 'note' || shownTab.current !== activeTab.id) return;
    if (editor.isEditable === !locked) return;
    const hadKeys = editor.view.dom.contains(document.activeElement);
    editor.setEditable(!locked, false);
    if (locked && hadKeys) titleRef.current?.focus();
  }, [editor, locked, activeTab]);

  // A page tab that couldn't open while Mewby wasn't running tries again every few seconds, and at once when the
  // desktop app finds Mewby running again.
  const retryPage = () => {
    const tab = tabsRef.current.find((t) => t.id === activeRef.current);
    const r = tab && runtime.get(tab.id);
    if (tab?.kind === 'page' && r?.offline && !r.opening && shownTab.current === tab.id) void openTabPage(tab);
  };
  const retryPageRef = useRef(retryPage);
  retryPageRef.current = retryPage;
  const waitingPage = !!openPage?.offline;
  useEffect(() => {
    if (!waitingPage) return;
    const t = window.setInterval(() => retryPageRef.current(), 3000);
    return () => window.clearInterval(t);
  }, [waitingPage, activeId]);
  useEffect(() => {
    if (status?.online) retryPageRef.current();
  }, [status?.online]);

  // A page tab not opened yet this run takes its name and icon from the binder's list as it changes. One that has
  // been opened keeps what it last saw, and catches up when it shows again.
  useEffect(() => {
    if (!status) return;
    const next = tabsRef.current.map((t) => {
      if (t.kind === 'canvas') {
        const c = t.id === activeRef.current ? null : status.targets.find((x) => x.kind === 'canvas' && x.id === t.canvasId);
        return c && c.title !== t.title ? { ...t, title: c.title } : t;
      }
      if (t.kind === 'workbook') {
        const w = t.id === activeRef.current ? null : status.targets.find((x) => x.kind === 'workbook' && x.id === t.workbookId);
        return w && w.title !== t.title ? { ...t, title: w.title } : t;
      }
      if (t.kind !== 'page' || runtime.get(t.id)?.ready) return t;
      const p = status.targets.find((x) => x.kind === 'page' && x.id === t.pageId);
      return p && (p.title !== t.title || p.icon !== t.icon) ? { ...t, title: p.title, icon: p.icon } : t;
    });
    if (next.some((t, i) => t !== tabsRef.current[i])) setTabs(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // The first launch with tabs: the page the card showed before opens in a tab next to the note.
  useEffect(() => {
    if (!status) return;
    if (!lastFolder.current) lastFolder.current = status.targets.find((t) => t.kind === 'folder' && t.id === status.lastTargetId)?.id ?? null;
    if (!migrating.current) return;
    migrating.current = false;
    const last = status.targets.find((t) => t.id === status.lastTargetId);
    if (last?.kind === 'page') pickTarget(last);
    else if (last?.kind === 'folder' && activeTab.kind === 'note' && !activeTab.folderId) updateTab(activeTab.id, { folderId: last.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  /** Brings a tab to the front. `focus: false` leaves the keyboard where it is (moving along the tabs). */
  const activate = (id: string, { focus = true } = {}) => {
    setMenuOpen(false);
    if (id === activeRef.current) {
      if (focus) editor?.commands.focus();
      return;
    }
    focusOnShow.current = focus;
    setFlash(null);
    setActive(id);
  };
  const activateRef = useRef(activate);
  activateRef.current = activate;

  /** Takes a tab away; the one beside it comes forward. The last tab gives way to a blank note. */
  const removeTab = (id: string) => {
    const list = tabsRef.current;
    const i = list.findIndex((t) => t.id === id);
    if (i < 0) return null;
    const r = runtime.get(id);
    runtime.delete(id);
    // A page finishes saving in the background.
    void r?.session?.close();
    let next = list.filter((t) => t.id !== id);
    if (!next.length) next = [noteTab(noteFolder())];
    setTabs(next);
    if (activeRef.current === id) setActive((next[i] ?? next[i - 1]).id);
    return { tab: list[i], index: i };
  };

  /** Closes a tab. A note with something in it can come back with Undo, or ⌘⇧T, for a while. */
  const closeTab = (id: string) => {
    const tab = tabsRef.current.find((t) => t.id === id);
    if (!tab || !editor) return;
    let closed: Tab = tab;
    if (shownTab.current === id) {
      closed =
        tab.kind === 'note'
          ? { ...tab, title: titleNow.current, content: editor.isEmpty ? null : editor.getJSON() }
          : runtime.get(id)?.ready
            ? { ...tab, title: titleNow.current }
            : tab;
    }
    const worth = hasContent(tab);
    setMenuOpen(false);
    const out = removeTab(id);
    if (!out || !worth) return;
    const entry = { tab: closed, index: out.index };
    closedTabs.current = [...closedTabs.current.slice(-9), entry];
    if (closed.kind === 'note') {
      const name = closed.title.trim() || firstLine(closed.content);
      setFlash({ kind: 'closed', text: name ? `Closed “${name}”` : 'Closed the note', undo: () => reopenTab(entry) });
    }
  };

  /** Brings back a closed tab where it was, the last one closed unless told which. */
  const reopenTab = (entry = closedTabs.current.at(-1)) => {
    if (!entry) return;
    closedTabs.current = closedTabs.current.filter((e) => e !== entry);
    const t = entry.tab;
    const held = binderId(t);
    const already = held && tabsRef.current.find((x) => x.kind === t.kind && binderId(x) === held);
    if (already) return activate(already.id);
    const back: Tab = { ...t, id: tabId() };
    let list = tabsRef.current;
    // The blank note that stood in for the last tab gives way to it.
    if (list.length === 1 && !hasContent(list[0])) {
      runtime.delete(list[0].id);
      list = [];
    }
    setTabs([...list.slice(0, entry.index), back, ...list.slice(entry.index)]);
    rising.current = back.id;
    activate(back.id);
  };

  /** A new note in a tab of its own, at the end; a blank note already open is used instead. */
  const newNoteTab = () => {
    const blank = tabsRef.current.find((t) => t.kind === 'note' && !hasContent(t));
    if (blank) return activate(blank.id);
    const tab = noteTab(noteFolder());
    setTabs([...tabsRef.current, tab]);
    rising.current = tab.id;
    activate(tab.id);
  };

  const making = useRef(false);
  /**
   * A new page, canvas or workbook, made in the binder straight away and opened in a tab at the end: inside `parent`
   * (a folder or page, from the sidebar's menu), else in the folder a new note would go to. A new page's title gets
   * the keyboard.
   */
  const makeTab = async (kind: 'page' | 'canvas' | 'workbook', parent: string | null = noteFolder()) => {
    setAddOpen(false);
    setMenuOpen(false);
    if (making.current) return;
    making.current = true;
    try {
      const res = kind === 'page' ? await bridge.newPage(parent) : kind === 'canvas' ? await bridge.newCanvas(parent) : await bridge.newWorkbook(parent);
      if ('error' in res) {
        setFlash({ kind: 'error', text: res.offline ? `A new ${kind} is made in the binder, so it needs Mewby running.` : res.error });
        return;
      }
      const tab: Tab =
        'page' in res
          ? { id: tabId(), kind: 'page', pageId: res.page.id, title: res.page.title, icon: res.page.icon }
          : 'canvas' in res
            ? { id: tabId(), kind: 'canvas', canvasId: res.canvas.id, title: res.canvas.title }
            : { id: tabId(), kind: 'workbook', workbookId: res.workbook.id, title: res.workbook.title };
      if (tab.kind === 'page') titleFirst.current = tab.id;
      setTabs([...tabsRef.current, tab]);
      rising.current = tab.id;
      setFlash(null);
      activate(tab.id);
    } finally {
      making.current = false;
    }
  };

  /* ---------------- the sidebar's row menu: rename, move, Trash ---------------- */

  /**
   * Renames a folder, page, canvas or workbook. What the tab showing holds is renamed through that tab, as if typed
   * in its title, so the open copy and the binder agree; anything else is renamed in the binder, and tabs behind
   * catch up when they show.
   */
  const renameTarget = async (t: FloatTarget, name: string) => {
    const tab = tabsRef.current.find((x) => x.id === activeRef.current);
    if (tab && tab.kind !== 'note' && binderId(tab) === t.id && tab.kind === t.kind) {
      updateTab(tab.id, { title: name });
      if (tab.kind === 'canvas') return canvasRef.current?.rename(name);
      if (tab.kind === 'workbook') return workbookRef.current?.rename(name);
      if (openPage?.ready && sessionRef.current) {
        setTitle(name);
        return sessionRef.current.edit({ title: name }, 0);
      }
    }
    const res = await bridge.renameNode(t.id, name);
    if ('error' in res) setFlash({ kind: 'error', text: res.offline ? 'Renaming happens in the binder, so it needs Mewby running.' : res.error });
  };

  const moveTarget = async (t: FloatTarget, to: MoveTo) => {
    const res = await bridge.moveNode(t.id, to);
    if ('error' in res) setFlash({ kind: 'error', text: res.offline ? 'Moving happens in the binder, so it needs Mewby running.' : res.error });
  };

  /**
   * Moves a folder, page, canvas or workbook to the binder's Trash, with all it holds. Its tabs close (a page's
   * waiting changes are saved first), and a note that was going into it goes to Quick notes instead. Undo brings it
   * back, and its tabs.
   */
  const trashTarget = async (t: FloatTarget) => {
    const at = targets.findIndex((x) => x.id === t.id);
    let end = at + 1;
    while (at >= 0 && end < targets.length && targets[end].depth > t.depth) end++;
    const going = new Set(at >= 0 ? targets.slice(at, end).map((x) => x.id) : [t.id]);
    const held = tabsRef.current.filter((x) => (x.kind === 'note' ? false : going.has(binderId(x) ?? '')));
    await Promise.all(held.map((x) => runtime.get(x.id)?.session?.settle()));
    if (held.some((x) => x.id === activeRef.current)) {
      if (activeTab.kind === 'canvas') await canvasRef.current?.flush();
      if (activeTab.kind === 'workbook') await workbookRef.current?.flush();
    }
    const res = await bridge.trashNode(t.id);
    if ('error' in res) {
      setFlash({ kind: 'error', text: res.offline ? 'Trash is in the binder, so it needs Mewby running.' : res.error });
      return;
    }
    const closed = held.map((x) => {
      const out = removeTab(x.id);
      return out ? { tab: x.kind === 'page' && x.id === shownTab.current ? { ...x, title: titleNow.current } : x, index: out.index } : null;
    });
    const quick = firstFolder && !going.has(firstFolder.id) ? firstFolder.id : null;
    for (const x of tabsRef.current) if (x.kind === 'note' && x.folderId && going.has(x.folderId)) updateTab(x.id, { folderId: quick });
    if (lastFolder.current && going.has(lastFolder.current)) lastFolder.current = null;
    const name = t.title.trim() || 'Untitled';
    setFlash({
      kind: 'closed',
      text: `Moved “${name}” to Trash`,
      undo: async () => {
        const back = await bridge.restoreNode(t.id);
        if ('error' in back) return setFlash({ kind: 'error', text: back.error });
        setFlash(null);
        for (const c of closed.reverse()) if (c) reopenTab(c);
      },
    });
  };

  /** Puts a new tab just after the showing one, or in place of it when it is a blank note. */
  const placeTab = (tab: Tab) => {
    const list = tabsRef.current;
    const cur = list.findIndex((t) => t.id === activeRef.current);
    const replace = cur >= 0 && list[cur].kind === 'note' && !hasContent(list[cur]);
    if (replace) runtime.delete(list[cur].id);
    setTabs([...list.slice(0, cur + (replace ? 0 : 1)), tab, ...list.slice(cur + 1)]);
    rising.current = tab.id;
    activate(tab.id);
  };

  /**
   * Picking on the tab menu. A page, canvas or workbook opens in a tab of its own, or comes forward if it already has
   * one. A folder is where the note showing goes; with a page, canvas or workbook showing, it starts a note in a new tab.
   */
  const pickTarget = (t: FloatTarget) => {
    setMenuOpen(false);
    if (t.kind === 'workbook') {
      const open = tabsRef.current.find((x) => x.kind === 'workbook' && x.workbookId === t.id);
      if (open) return activate(open.id);
      return placeTab({ id: tabId(), kind: 'workbook', workbookId: t.id, title: t.title });
    }
    if (t.kind === 'canvas') {
      const open = tabsRef.current.find((x) => x.kind === 'canvas' && x.canvasId === t.id);
      if (open) return activate(open.id);
      return placeTab({ id: tabId(), kind: 'canvas', canvasId: t.id, title: t.title });
    }
    if (t.kind === 'page') {
      const open = tabsRef.current.find((x) => x.kind === 'page' && x.pageId === t.id);
      if (open) return activate(open.id);
      return placeTab({ id: tabId(), kind: 'page', pageId: t.id, title: t.title, icon: t.icon });
    }
    lastFolder.current = t.id;
    bridge.chooseTarget(t.id);
    const cur = tabsRef.current.find((x) => x.id === activeRef.current);
    if (cur?.kind === 'note') {
      if (cur.folderId !== t.id) {
        updateTab(cur.id, { folderId: t.id });
        rising.current = cur.id;
      }
      setFlash(null);
      editor?.commands.focus();
      return;
    }
    const blank = tabsRef.current.find((x) => x.kind === 'note' && !hasContent(x));
    if (blank) {
      updateTab(blank.id, { folderId: t.id });
      rising.current = blank.id;
      return activate(blank.id);
    }
    placeTab(noteTab(t.id));
  };

  /** A page, canvas or workbook a link goes to, in a tab here: a canvas only just made, not listed yet, opens all the same. */
  const openLinked = (kind: 'page' | 'canvas' | 'workbook', id: string, title = '') => {
    const t = targets.find((x) => x.kind === kind && x.id === id);
    if (t) return pickTarget(t);
    if (kind === 'page' || kind === 'workbook') return bridge.openBinder(id, kind);
    const open = tabsRef.current.find((x) => x.kind === 'canvas' && x.canvasId === id);
    if (open) return activate(open.id);
    placeTab({ id: tabId(), kind: 'canvas', canvasId: id, title });
  };
  const openLinkedRef = useRef(openLinked);
  openLinkedRef.current = openLinked;
  // A link to a page, canvas or workbook in the binder (a diagram's, say) opens it here. The link's button sets the address,
  // as it does in the binder; the address is cleared again, so the same link can be followed twice.
  useEffect(() => {
    const onHash = () => {
      const m = location.hash.match(/^#\/([pcw])\/([\w-]{1,64})(?:\/|$)/);
      if (!m) return;
      location.hash = '';
      openLinkedRef.current(m[1] === 'c' ? 'canvas' : m[1] === 'w' ? 'workbook' : 'page', m[2]);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  /**
   * Where /diagram's drawing goes from the card: a new canvas beside what the tab holds (a note's folder, or what
   * holds the page: the nearest entry above it one level up), opened in a tab next to it.
   */
  const diagramFolder = (): string | null => {
    const tab = tabsRef.current.find((t) => t.id === activeRef.current);
    if (tab?.kind === 'note') return folderOf(tab)?.id ?? null;
    if (tab?.kind !== 'page') return null;
    const at = targets.findIndex((t) => t.kind === 'page' && t.id === tab.pageId);
    for (let i = at - 1; at > 0 && i >= 0; i--) if (targets[i].depth === targets[at].depth - 1) return targets[i].id;
    return null;
  };
  const diagramFolderRef = useRef(diagramFolder);
  diagramFolderRef.current = diagramFolder;
  const diagramPlace = useMemo<DiagramPlace>(
    () => ({
      make: async (name) => {
        const res = await bridge.newCanvas(diagramFolderRef.current(), name);
        if ('error' in res) throw new Error(res.offline ? 'The diagram goes on a canvas in the binder, so it needs Mewby running.' : res.error);
        return res.canvas.id;
      },
      open: (canvasId, name) => openLinkedRef.current('canvas', canvasId, name),
    }),
    [],
  );

  /** Moves `by` tabs along, round from the end; with `focusTab`, the keyboard goes along the tabs too. */
  const stepTab = (by: number, focusTab = false) => {
    const list = tabsRef.current;
    const i = list.findIndex((t) => t.id === activeRef.current);
    const next = list[(i + by + list.length) % list.length];
    activate(next.id, { focus: !focusTab });
    if (focusTab) requestAnimationFrame(() => tabEls.get(next.id)?.querySelector<HTMLElement>('.note-tab-main')?.focus());
  };
  const tabKeysRef = useRef<TabKeyActions>(null!);
  tabKeysRef.current = {
    open: layout.open,
    newTab: newNoteTab,
    reopen: () => reopenTab(),
    close: () => closeTab(activeRef.current),
    step: (by) => stepTab(by),
    nth: (n) => {
      const list = tabsRef.current;
      activate((n === 9 ? list[list.length - 1] : list[n - 1])?.id ?? activeRef.current);
    },
  };

  // A tab just opened slips in from behind the card.
  useEffect(() => {
    if (!rising.current) return;
    riseTab(tabEls.get(rising.current) ?? null);
    rising.current = null;
  });
  // When there are more tabs than fit, they scroll to keep the one showing in view.
  useEffect(() => {
    const el = tabEls.get(activeId);
    const list = tabListRef.current;
    if (!el || !list) return;
    if (el.offsetLeft < list.scrollLeft) list.scrollLeft = el.offsetLeft - 8;
    else if (el.offsetLeft + el.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollLeft = el.offsetLeft + el.offsetWidth - list.clientWidth + 8;
  }, [activeId, tabs.length, layout.card.width, tabEls]);

  const toggleMenu = () => {
    if (menuOpen) return setMenuOpen(false);
    // The menu drops from the tab showing, kept inside the card.
    const el = tabEls.get(activeRef.current);
    const note = noteRef.current;
    const x = el && note ? el.getBoundingClientRect().left - note.getBoundingClientRect().left - 8 : 14;
    const width = Math.min(288, layout.card.width - 28);
    setMenuX(Math.round(Math.max(14, Math.min(x, layout.card.width - width - 14))));
    setMenuOpen(true);
  };

  /** A tab's name: a page's title; a note's title or first line, else the folder it goes to. */
  const activeLine = useMemo(() => {
    if (!editor || activeTab.kind !== 'note') return '';
    return firstLine(editor.state.doc.toJSON());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, docVersion, activeTab.kind]);
  const labelOf = (t: Tab): string => {
    // The title field and the text are the tab's own only once the card has switched to it.
    const live = t.id === activeTab.id && t.id === shownTab.current;
    if (t.kind === 'page') return (live ? title : t.title || (pageTarget(t)?.title ?? '')).trim() || 'Untitled';
    if (t.kind === 'canvas') return t.title.trim() || 'Untitled canvas';
    if (t.kind === 'workbook') return t.title.trim() || 'Untitled workbook';
    return (live ? title : t.title).trim() || (live ? activeLine : firstLine(t.content)) || folderOf(t)?.title || 'Quick notes';
  };
  const iconOf = (t: Tab) => (t.kind === 'page' ? ((t.id === activeTab.id ? openPage?.icon : null) ?? pageTarget(t)?.icon ?? t.icon) : null);
  const tabTitle = labelOf(activeTab);

  // Mewby is quitting: keep the tabs and the notes in them, and save the pages open in them, before it goes.
  useEffect(
    () =>
      bridge.onQuitting(async () => {
        try {
          writeTabs(snapshotRef.current());
          await Promise.all([...runtime.values()].map((r) => r.session?.settle()).concat(canvasRef.current?.flush(), workbookRef.current?.flush()));
        } finally {
          bridge.readyToQuit();
        }
      }),
    [runtime],
  );

  // A page showing in the card catches up with the binder when the card opens or the window gets focus, and every
  // few seconds while you work elsewhere with the card open. Pages in tabs behind it catch up when they show.
  const pageReady = !!openPage?.ready;
  useEffect(() => {
    if (!layout.open || !pageReady) return;
    const pull = () => void sessionRef.current?.refresh();
    pull();
    const poll = window.setInterval(() => {
      if (!document.hasFocus()) pull();
    }, 4000);
    return () => window.clearInterval(poll);
  }, [layout.open, pageReady, openPage?.id, focusTick]);

  // The cat hops when a note is filed or kept, and dozes while the binder isn't running.
  const [happy, setHappy] = useState(false);
  // The menu's Actions (a lively companion's): a jump, as for a filed note, and a short huff, as at Skip.
  const [jumps, setJumps] = useState(0);
  useEffect(
    () =>
      bridge.onAct((act) => {
        if (act === 'jump') setJumps((n) => n + 1);
        else if (act === 'cross') setHuff(true);
      }),
    [],
  );
  useEffect(() => {
    if (flash?.kind !== 'saved' && flash?.kind !== 'queued') return;
    setHappy(true);
    const t = setTimeout(() => setHappy(false), 1600);
    return () => clearTimeout(t);
  }, [flash]);
  useEffect(() => {
    if (!jumps) return;
    setHappy(true);
    const t = setTimeout(() => setHappy(false), 1600);
    return () => clearTimeout(t);
  }, [jumps]);
  const catMood: CatMood = happy ? 'happy' : cross ? 'angry' : nudging ? 'happy' : status && !status.online ? 'sleepy' : 'idle';

  /* ---------------- a note saves itself once it has a title ---------------- */

  // A note becomes a page in its folder as soon as it has a title, and from then on its tab is that page's, saving
  // as you type like any page open in the card. The note showing does this a moment after its title is typed, at
  // once on Enter or when the title is left, and as its tab is left. Should Mewby not be running, the note waits
  // here, kept on this Mac like any note, and tries again once it is.
  const [noteSync, setNoteSync] = useState<{ id: string; kind: 'saving' | 'offline' } | null>(null);
  const promoting = useRef<string | null>(null);
  const promoteTimer = useRef<number | undefined>(undefined);
  const promote = async () => {
    window.clearTimeout(promoteTimer.current);
    const tab = tabsRef.current.find((t) => t.id === shownTab.current);
    if (!editor || editor.isDestroyed || tab?.kind !== 'note' || promoting.current) return;
    const name = titleNow.current.trim();
    const into = folderOf(tab);
    if (!name || !into) return;
    const id = tab.id;
    const r = rt(id);
    // What goes to the binder is the note as it is now; anything written while it goes is brought along after.
    const sent = editor.getJSON();
    promoting.current = id;
    setNoteSync({ id, kind: 'saving' });
    let pageId = r.filedAs;
    let filed: { target: TargetRef; fellBack: boolean } | null = null;
    if (!pageId) {
      const res = await bridge.save({ title: name, content: sent, target: { kind: 'folder', id: into.id, title: into.title }, noQueue: true });
      if (res.status !== 'saved') {
        promoting.current = null;
        if (res.status === 'error') {
          setNoteSync(null);
          setFlash({ kind: 'error', text: res.message });
        } else setNoteSync({ id, kind: 'offline' });
        return;
      }
      pageId = res.pageId;
      filed = { target: res.target, fellBack: res.fellBack };
    }
    // The page as the binder keeps it (its images the binder's own now), to carry on from.
    const session = new PageSession(pageId, (self) => pageHooks(id, self));
    r.session = session;
    let opened = await session.open();
    for (let i = 1; 'error' in opened && !opened.gone && i <= 3; i++) {
      await new Promise((done) => setTimeout(done, 400 * i));
      opened = await session.open();
    }
    promoting.current = null;
    setNoteSync(null);
    const saidWhere = () =>
      filed &&
      setFlash({
        kind: 'saved',
        text: filed.fellBack ? `${into.title} is gone, so it went to ${filed.target.title}` : `Saved to ${filed.target.title}`,
      });
    if ('error' in opened) {
      // Made, but it can't be opened here just now: the note stays as it is, and the next try opens that page.
      if (runtime.get(id) === r) {
        r.session = undefined;
        if (!opened.gone) r.filedAs = pageId;
      }
      if (opened.gone) setFlash({ kind: 'error', text: opened.error });
      else saidWhere();
      return;
    }
    const page = opened.page;
    const note = tabsRef.current.find((t) => t.id === id);
    const here = shownTab.current === id && note?.kind === 'note' && runtime.get(id) === r && !editor.isDestroyed;
    const typedTitle = (here ? titleNow.current : note?.kind === 'note' ? note.title : '').trim();
    const pageTab: PageTab = { id, kind: 'page', pageId, title: typedTitle || page.title, icon: page.icon };
    if (note?.kind !== 'note' || runtime.get(id) !== r) {
      // The tab was closed meanwhile: the note is in the binder all the same, and Undo brings back its page.
      closedTabs.current = closedTabs.current.map((c) => (c.tab.id === id ? { ...c, tab: pageTab } : c));
      void session.close();
      saidWhere();
      return;
    }
    r.filedAs = undefined;
    r.offline = false;
    r.ready = true;
    let doc: JSONContent;
    if (here) {
      remote.current = true;
      try {
        mergeIntoEditor(editor, sent, page.content);
      } finally {
        remote.current = false;
      }
      setEmpty(editor.isEmpty);
      doc = editor.getJSON();
      sessionRef.current = session;
      setOpenPage({ id: pageId, icon: page.icon, ready: true });
    } else {
      r.state = r.state ? mergeIntoState(r.state, sent, page.content) : freshState(editor, page.content, true);
      doc = r.state.doc.toJSON() as JSONContent;
    }
    setTabs(tabsRef.current.map((t) => (t.id === id ? pageTab : t)));
    const edits: { content?: JSONContent; title?: string } = {};
    if (JSON.stringify(doc) !== JSON.stringify(page.content)) edits.content = doc;
    if (typedTitle && typedTitle !== page.title) edits.title = typedTitle;
    if (edits.content || edits.title !== undefined) session.edit(edits, 0);
    bridge.tidyImages(keptImages());
    saidWhere();
  };
  const promoteRef = useRef(promote);
  promoteRef.current = promote;
  const promoteSoon = (ms: number) => {
    window.clearTimeout(promoteTimer.current);
    promoteTimer.current = window.setTimeout(() => void promoteRef.current(), ms);
  };
  useEffect(() => {
    if (activeTab.kind !== 'note' || !title.trim() || !folder) return;
    promoteSoon(1200);
    return () => window.clearTimeout(promoteTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab.id, activeTab.kind, title, folder?.id, status?.online]);
  // While Mewby isn't running, a titled note tries again every few seconds.
  const noteWaiting = noteSync?.kind === 'offline' && noteSync.id === activeTab.id;
  useEffect(() => {
    if (!noteWaiting) return;
    const t = window.setInterval(() => void promoteRef.current(), 4000);
    return () => window.clearInterval(t);
  }, [noteWaiting]);

  /** The title wanted first: the keyboard goes to it, and it gives a little shake. */
  const askTitle = () => {
    const el = titleRef.current;
    if (!el) return;
    el.focus();
    if (calm()) return;
    el.animate(
      [{ transform: 'none' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }],
      { duration: 320, easing: 'ease-in-out' },
    );
  };
  askTitleRef.current = askTitle;

  /** ⌘↵: a page, canvas or workbook saves what is waiting now; a note with a title becomes its page now, else asks for one. */
  const save = useCallback(() => {
    if (sessionRef.current) return void sessionRef.current.flush();
    if (activeTab.kind === 'canvas') return void canvasRef.current?.flush();
    if (activeTab.kind === 'workbook') return void workbookRef.current?.flush();
    if (activeTab.kind !== 'note') return;
    if (!titleNow.current.trim()) return askTitleRef.current();
    void promoteRef.current();
  }, [activeTab]);
  saveRef.current = save;

  /* dragging: the window follows the pointer; a press without movement is a click */
  const dragStart = (e: RPointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    drag.current = { x: e.screenX, y: e.screenY, moved: false, frame: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
    bridge.drag('start');
  };
  const dragMove = (e: RPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.screenX - d.x, e.screenY - d.y) < 4) return;
    d.moved = true;
    if (!d.frame) {
      d.frame = requestAnimationFrame(() => {
        if (drag.current) drag.current.frame = 0;
        bridge.drag('move');
      });
    }
  };
  const dragEnd = (onClick?: () => void) => () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    cancelAnimationFrame(d.frame);
    bridge.drag('end');
    if (!d.moved) onClick?.();
  };

  const toggle = () => bridge.setOpen(!layout.open);

  /* resizing: from the card's far edges and corner, so the bubble never moves */
  const applySize = (size: CardSize) => {
    noteRef.current?.style.setProperty('--note-w', `${size.width}px`);
    noteRef.current?.style.setProperty('--note-h', `${size.height}px`);
  };
  const resizeStart = (dx: number, dy: number) => (e: RPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || sizing.current) return;
    e.preventDefault();
    const s: Sizing = { x: e.screenX, y: e.screenY, dx, dy, from: layout.card, max: layout.max, size: layout.card, frame: 0 };
    sizing.current = s;
    const key = dx && dy ? `${dx}${dy}` : dx ? 'x' : 'y';
    const root = document.documentElement;
    root.style.setProperty('--resize-cursor', RESIZE_CURSOR[key as keyof typeof RESIZE_CURSOR]);
    root.classList.add('is-resizing');

    // The gesture is followed at the window level, not through pointer capture: the window grows under the
    // pointer as the resize starts, and that can drop a capture. Hover updates the system sends as the window
    // grows carry no button, so only moves with the button held count.
    const move = (ev: PointerEvent) => {
      if (!(ev.buttons & 1)) return;
      s.size = {
        width: clamp(s.from.width + s.dx * (ev.screenX - s.x), Math.min(MIN_CARD.width + extraWidth, s.max.width), s.max.width),
        height: clamp(s.from.height + s.dy * (ev.screenY - s.y), MIN_CARD.height, s.max.height),
      };
      if (!s.frame) {
        s.frame = requestAnimationFrame(() => {
          s.frame = 0;
          applySize(s.size);
        });
      }
    };
    // It ends on release, on cancel, if the window loses focus, or at the next press should a release go astray.
    const pressAgain = (ev: PointerEvent) => ev !== e.nativeEvent && finish();
    const finish = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', finish);
      removeEventListener('pointercancel', finish);
      removeEventListener('blur', finish);
      removeEventListener('pointerdown', pressAgain);
      if (sizing.current !== s) return;
      sizing.current = null;
      cancelAnimationFrame(s.frame);
      applySize(s.size);
      root.classList.remove('is-resizing');
      // The card keeps its new size while the window closes in around it.
      setLayout((l) => ({ ...l, card: s.size }));
      bridge.resize('end', s.size);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', finish);
    addEventListener('pointercancel', finish);
    addEventListener('blur', finish);
    addEventListener('pointerdown', pressAgain);
    bridge.resize('start');
  };
  const resizeHandle = (dx: number, dy: number, edge: string) => (
    <div className={`note-resize is-${edge}`} aria-hidden onPointerDown={resizeStart(dx, dy)} />
  );
  const growX = layout.h === 'right' ? -1 : 1;
  const growY = layout.v === 'up' ? -1 : 1;

  // Pinching over the companion resizes it (a pinch reaches the page as a wheel with ⌃ held, as does a mouse's
  // ⌃-scroll). The size goes to the window once a frame and comes back with the layout; after a pause, the next
  // pinch starts from the size the bubble has (which the menu may have changed). Not mid-move or mid-resize.
  useEffect(() => {
    const el = bubbleRef.current;
    if (!el) return;
    let want = 0;
    let last = -Infinity;
    let frame = 0;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      if (drag.current || sizing.current) return;
      if (e.timeStamp - last > 300) want = layoutRef.current.bubble ?? DEFAULT_BUBBLE;
      last = e.timeStamp;
      const step = Math.min(25, Math.max(-25, e.deltaY));
      want = Math.min(MAX_BUBBLE, Math.max(MIN_BUBBLE, want * Math.exp(-step / 100)));
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          bridge.bubble(Math.round(want));
        });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Menus that float over the text (portalled outside the card) keep within the card's width.
  useEffect(() => document.documentElement.style.setProperty('--card-w', `${layout.card.width}px`), [layout.card.width]);
  // Pop-ups (a link's editor, a status picker, Ask Claude) stay on the card, not in the see-through margin around it.
  useEffect(() => {
    setPopoverBoundary(noteRef.current);
    return () => setPopoverBoundary(null);
  }, []);

  // The card moves by its header, the note's or the chat's; its buttons stay buttons. A press on the header itself
  // leaves the cursor where it was in the text, rather than taking it out of the note (and typing with it).
  const headDrag = {
    // Not from a button or the canvas's name field, which take the press themselves.
    onPointerDown: (e: RPointerEvent<HTMLElement>) => !(e.target as Element).closest('button, input') && dragStart(e),
    onMouseDown: (e: React.MouseEvent<HTMLElement>) => !(e.target as Element).closest('button, input, textarea, [contenteditable="true"]') && e.preventDefault(),
    onPointerMove: dragMove,
    onPointerUp: dragEnd(),
    // A press the system takes back (focus going to another app mid-press) ends the move too.
    onPointerCancel: dragEnd(),
    onLostPointerCapture: dragEnd(),
  };

  const stageClass = `stage h-${layout.h} v-${layout.v}${layout.open ? ' is-open' : ''}${typing ? ' is-typing' : ''}`;

  return (
    <div
      className={stageClass}
      style={{ '--bubble': `${layout.bubble ?? DEFAULT_BUBBLE}px`, '--margin': `${layout.margin ?? 24}px` } as CSSProperties}
    >
      <section
        ref={noteRef}
        className="note"
        hidden={!layout.open}
        aria-label="Quick note"
        style={
          {
            '--tab': `var(--tab-${colorOf(activeTab)})`,
            '--note-w': `${layout.card.width}px`,
            '--note-h': `${layout.card.height}px`,
          } as CSSProperties
        }
      >
        {resizeHandle(growX, 0, 'side')}
        {resizeHandle(0, growY, 'end')}
        {resizeHandle(growX, growY, 'corner')}
        <div className="note-tabs">
          <div ref={tabListRef} className="note-tab-list" role="tablist" aria-label="Notes and pages open here">
            {tabs.map((t) => {
              const on = t.id === activeTab.id;
              const label = labelOf(t);
              const icon = iconOf(t);
              const where = t.kind === 'page' || t.kind === 'canvas' || t.kind === 'workbook' ? t.kind : `note for ${folderOf(t)?.title ?? 'Quick notes'}`;
              // A single blank note has nothing to close.
              const lone = tabs.length === 1 && on && t.kind === 'note' && empty && !title.trim();
              return (
                <div
                  key={t.id}
                  role="none"
                  ref={tabRefFor(t.id)}
                  className={`note-tab is-${t.kind}${on ? ' is-active' : ''}`}
                  style={{ '--tab': `var(--tab-${colorOf(t)})` } as CSSProperties}
                >
                  <button
                    ref={on ? tabRef : undefined}
                    type="button"
                    role="tab"
                    id={`tab-${t.id}`}
                    className="note-tab-main"
                    aria-selected={on}
                    aria-controls="note-panel"
                    tabIndex={on ? 0 : -1}
                    aria-label={on ? `${label}, ${where}. Choose another folder or page` : `${label}, ${where}`}
                    aria-haspopup={on ? 'listbox' : undefined}
                    aria-expanded={on ? menuOpen : undefined}
                    title={on ? undefined : label}
                    onClick={() => (on ? toggleMenu() : activate(t.id))}
                    onKeyDown={(e) => {
                      const list = tabsRef.current;
                      const i = list.findIndex((x) => x.id === t.id);
                      const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : null;
                      if (to === null) return;
                      e.preventDefault();
                      stepTab(((to + list.length) % list.length) - i, true);
                    }}
                  >
                    {t.kind === 'page' &&
                      (icon ? (
                        <span className="note-tab-emoji" aria-hidden>
                          {icon}
                        </span>
                      ) : (
                        <FileText size={13} strokeWidth={2.2} className="note-tab-page" aria-hidden />
                      ))}
                    {t.kind === 'canvas' && <Shapes size={13} strokeWidth={2.2} className="note-tab-page" aria-hidden />}
                    {t.kind === 'workbook' && <Sheet size={13} strokeWidth={2.2} className="note-tab-page" aria-hidden />}
                    <span className="note-tab-label">{label}</span>
                    {on && <ChevronDown size={14} strokeWidth={2.4} className="note-tab-chevron" aria-hidden />}
                  </button>
                  {!lone && (
                    <button
                      type="button"
                      className="note-tab-close"
                      tabIndex={-1}
                      aria-label={`Close ${label}`}
                      title={on ? `Close tab (${MOD}W)` : 'Close tab'}
                      onClick={() => closeTab(t.id)}
                    >
                      <X size={12} strokeWidth={2.4} aria-hidden />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <button
            ref={addRef}
            type="button"
            className="note-tab-add"
            aria-label="New note, canvas or workbook"
            aria-haspopup="menu"
            aria-expanded={addOpen}
            title={addOpen ? undefined : `New note (${MOD}T), canvas or workbook`}
            onClick={() => {
              setMenuOpen(false);
              setAddOpen((o) => !o);
            }}
          >
            <Plus size={15} strokeWidth={2.3} aria-hidden />
          </button>
        </div>
        {addOpen && (
          <AddMenu
            anchor={addRef.current}
            onNote={() => {
              setAddOpen(false);
              newNoteTab();
            }}
            onCanvas={() => void makeTab('canvas')}
            onWorkbook={() => void makeTab('workbook')}
            onClose={(refocus) => {
              setAddOpen(false);
              if (refocus) addRef.current?.focus();
            }}
          />
        )}
        {menuOpen && (
          <TargetMenu
            targets={targets}
            selectedId={target?.id ?? null}
            openPageIds={new Set(tabs.flatMap((t) => binderId(t) ?? []))}
            folderDoes={toPage || onCanvas || onSheet ? 'New note' : undefined}
            left={menuX}
            onPick={pickTarget}
            onClose={(refocus) => {
              setMenuOpen(false);
              if (refocus) tabRef.current?.focus();
            }}
          />
        )}

        <div
          id="note-panel"
          role="tabpanel"
          aria-labelledby={`tab-${activeTab.id}`}
          className={`note-card${sidebarOpen ? ' has-sidebar' : ''}${docked ? ` chat-${docked}` : ''}`}
          // The window is a floating panel: a click in it while another app is in front can place the cursor without
          // giving the window the keyboard, and then no cursor is drawn. A click anywhere on the card asks for it
          // (always: the page can believe it has focus while macOS hasn't given it; asking again costs nothing).
          onPointerDownCapture={() => bridge.takeFocus()}
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes('Files')) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }}
          onDrop={(e) => {
            // Inside the text the editor places the image where it was dropped; anywhere else on the card, it
            // goes at the end of the note.
            if (e.defaultPrevented || onCanvas || onSheet) return;
            const files = imageFiles(e.dataTransfer.files);
            if (!files.length) return;
            e.preventDefault();
            editor?.commands.focus('end');
            addImages(files);
          }}
        >
          {sidebarOpen && (
            <CardSidebar
              targets={targets}
              currentId={target?.id ?? null}
              onOpen={pickTarget}
              onNew={(kind, parent) => void makeTab(kind, parent.id)}
              onRename={(t, name) => void renameTarget(t, name)}
              onMove={(t, to) => void moveTarget(t, to)}
              onTrash={(t) => void trashTarget(t)}
            />
          )}
          <div className="note-head" inert={covered} {...headDrag}>
            <button
              type="button"
              className={`note-icon-btn note-sidebar-btn${sidebarOpen ? ' is-on' : ''}`}
              aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
              title={`${sidebarOpen ? 'Close' : 'Open'} sidebar (${MOD}\\)`}
              aria-expanded={sidebarOpen}
              aria-controls="card-sidebar"
              onClick={() => setSidebarOpen((was) => !was)}
            >
              <PanelLeft size={16} strokeWidth={1.9} />
            </button>
            {activeTab.kind === 'canvas' || activeTab.kind === 'workbook' ? (
              <input
                className="note-canvas-title"
                value={activeTab.title}
                placeholder={onSheet ? 'Untitled workbook' : 'Untitled canvas'}
                aria-label={onSheet ? 'Workbook title' : 'Canvas title'}
                maxLength={200}
                spellCheck={false}
                // Renamed once the canvas (or workbook) is open, so the name saved is never one from before it loaded.
                readOnly={!(onSheet ? sheetSync : canvasSync) || ['opening', 'waiting'].includes((onSheet ? sheetSync : canvasSync)!.kind)}
                onChange={(e) => {
                  updateTab(activeTab.id, { title: e.target.value });
                  (onSheet ? workbookRef : canvasRef).current?.rename(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault();
                  (onSheet ? workbookRef : canvasRef).current?.focus();
                }}
              />
            ) : (
              <div className="note-tools" inert={locked}>{editor && <Toolbar editor={editor} />}</div>
            )}
            {canChat && !onCanvas && !onSheet && (
              <button type="button" className="note-icon-btn note-chat-btn" aria-label={`Chat with Claude about this ${chatNoun}`} title={`Chat with Claude about this ${chatNoun}`} onClick={openChat}>
                <MessageCircle size={16} strokeWidth={1.9} />
              </button>
            )}
            {/* Folds away on a narrow card (floating.css); the More menu opens the binder, or this page in it, too. */}
            <button type="button" className="note-icon-btn note-binder-btn" aria-label={binderLabel} title={binderLabel} onClick={() => bridge.openBinder(heldId, heldKind)}>
              <BookOpen size={16} strokeWidth={1.9} />
            </button>
            <button type="button" className="note-icon-btn" aria-label="More" title="More" onClick={() => bridge.menu(heldId, heldKind)}>
              <MoreHorizontal size={17} />
            </button>
          </div>

          <input
            ref={titleRef}
            className="note-title"
            hidden={onCanvas || onSheet}
            inert={covered}
            value={title}
            placeholder="Title"
            aria-label="Title"
            maxLength={200}
            spellCheck
            onChange={(e) => {
              setTitle(e.target.value);
              if (openPage?.ready) sessionRef.current?.edit({ title: e.target.value }, 400);
            }}
            onKeyDown={(e) => {
              if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) setTyping(true);
              if (e.key !== 'Enter') return;
              e.preventDefault();
              if (activeTab.kind === 'note' && !title.trim()) return askTitle();
              if (e.metaKey || e.ctrlKey) save();
              else {
                if (activeTab.kind === 'note') promoteSoon(0);
                editor?.commands.focus('start');
              }
            }}
            onBlur={() => activeTab.kind === 'note' && title.trim() && promoteSoon(0)}
          />

          {activeTab.kind === 'canvas' && (
            <div className="note-canvas">
              <Suspense fallback={<div className="note-canvas-wait" aria-busy="true" aria-label="Loading canvas" />}>
                <CanvasPane
                  key={activeTab.id}
                  ref={canvasRef}
                  canvasId={activeTab.canvasId}
                  title={activeTab.title}
                  open={layout.open}
                  onTitle={(next) => updateTab(activeTab.id, { title: next })}
                  onSync={setCanvasSync}
                  onGone={(message) => {
                    removeTab(activeTab.id);
                    setFlash({ kind: 'error', text: message });
                  }}
                  onError={(message) => setFlash({ kind: 'error', text: message })}
                  onEscape={() => escapeRef.current()}
                />
              </Suspense>
            </div>
          )}

          {activeTab.kind === 'workbook' && (
            <div className="note-workbook">
              <Suspense fallback={<div className="note-workbook-wait" aria-busy="true" aria-label="Loading workbook" />}>
                <WorkbookPane
                  key={activeTab.id}
                  ref={workbookRef}
                  workbookId={activeTab.workbookId}
                  open={layout.open}
                  onTitle={(next) => updateTab(activeTab.id, { title: next })}
                  onSync={setSheetSync}
                  onGone={(message) => {
                    removeTab(activeTab.id);
                    setFlash({ kind: 'error', text: message });
                  }}
                  onError={(message) => setFlash({ kind: 'error', text: message })}
                  onNotice={(message) => setFlash({ kind: 'notice', text: message })}
                />
              </Suspense>
            </div>
          )}

          <div
            className="note-body"
            ref={bodyRef}
            hidden={onCanvas || onSheet}
            inert={covered}
            onMouseDown={(e) => {
              if (locked) {
                e.preventDefault();
                askTitle();
                return;
              }
              // On a wide card the text keeps its measure; a click in the space beside it still writes. Only that
              // space: the menus over the text (a table's tools, a link's, a status picker) are children here too,
              // and a press on one of them is its own.
              if (e.target !== e.currentTarget && e.target !== editor?.view.dom.parentElement) return;
              e.preventDefault();
              editor?.commands.focus('end');
            }}
          >
            {locked && (
              <p className="note-locked" aria-hidden>
                Give it a title first
              </p>
            )}
            <EditorContent editor={editor} />
            {editor && (
              <>
                <TableMenu editor={editor} />
                <PanelMenu editor={editor} />
                <LinkMenu editor={editor} />
                <ImageMenu editor={editor} />
                <AskAiMenu editor={editor} title={title} />
                <CommentsMenu editor={editor} />
                {/* One editor serves every tab: a drawing asked for in one tab is dropped when another comes forward. */}
                <DiagramMenu key={activeTab.id} editor={editor} title={title} place={diagramPlace} noun={chatNoun} />
                <TidyDictation editor={editor} />
              </>
            )}
          </div>

          {habit && (
            <div className="habit-strip ha-host" role="status" inert={covered}>
              <HabitArt key={`${habit.id}-${habit.at}`} kind={habit.kind} size={30} play />
              <p className="habit-strip-text">
                {habitError ?? (
                  <>
                    Time to <b>{habit.title.charAt(0).toLowerCase() + habit.title.slice(1)}</b>.
                  </>
                )}
              </p>
              <div className="habit-strip-actions">
                <button type="button" className="btn btn-primary btn-small" disabled={habitBusy} onClick={() => void answerHabit('done')}>
                  <Check size={14} strokeWidth={2.6} /> Done
                </button>
                <button type="button" className="btn btn-quiet btn-small" disabled={habitBusy} onClick={() => void answerHabit('later')}>
                  Later
                </button>
                <button type="button" className="note-icon-btn" aria-label="Skip this one" title="Skip this one" disabled={habitBusy} onClick={() => void answerHabit('skip')}>
                  <X size={15} />
                </button>
              </div>
            </div>
          )}

          <footer
            className="note-foot"
            inert={covered}
            // A press on the footer's words (not its buttons) leaves the cursor in the note.
            onMouseDown={(e) => !(e.target as Element).closest('button, input, a') && e.preventDefault()}
          >
            <StatusLine
              flash={flash}
              status={status}
              pending={pending}
              page={
                onCanvas
                  ? { title: tabTitle, sync: canvasSync, offline: canvasSync?.kind === 'waiting', drawing: true, keepOpen: 'canvas' }
                  : onSheet
                    ? { title: tabTitle, sync: sheetSync, offline: sheetSync?.kind === 'waiting', keepOpen: 'workbook' }
                  : openPage
                    ? { title: tabTitle, sync: pageSync, offline: !!openPage.offline }
                    : null
              }
              folder={folder?.title ?? null}
              note={activeTab.kind === 'note' ? { titled: !!title.trim(), sync: noteSync?.id === activeTab.id ? noteSync.kind : null } : null}
            />
            {(toPage || onCanvas || onSheet) && (
              <button type="button" className="new-note-btn" title={`New note in a new tab (${MOD}T)`} onClick={newNoteTab}>
                New note
              </button>
            )}
          </footer>

          {editor && canChat && (chatting || chatFor === activeTab.id) && (
            <ChatPanel
              key={activeTab.id}
              editor={editor}
              chatId={activeTab.kind === 'page' ? activeTab.pageId : activeTab.id}
              history={activeTab.kind === 'page' ? cardChats : undefined}
              title={title}
              noun={chatNoun}
              variant="card"
              hidden={!chatting || mewbyOpen}
              headProps={headDrag}
              dock={dock}
              headExtra={chatLayoutMenu}
              onClose={closeChat}
              // Over the note, the chat steps aside so the answer is seen going in; beside it, it stays.
              beforeInsert={() => {
                if (!dockedRef.current) flushSync(() => showChat(activeRef.current, false));
              }}
            />
          )}
          {mewbyOpen && (
            <MewbyChat
              avatar={layout.companion}
              name={layout.companionName}
              renameCall={renameCall}
              mood={catMood}
              huff={huff}
              nudge={habit}
              answering={habitBusy}
              onAnswer={(answer) => void answerHabit(answer)}
              onHabits={() => bridge.openHabits()}
              onClose={closeMewby}
              headProps={headDrag}
              dock={dock}
              headExtra={chatLayoutMenu}
            />
          )}
        </div>
      </section>

      <button
        ref={bubbleRef}
        type="button"
        className={`bubble${layout.open ? ' is-open' : ''}${nudging ? ' is-nudging' : ''}`}
        aria-label={`${layout.open ? 'Close quick note' : 'New quick note'}${overdue ? `. ${overdue} ${overdue === 1 ? 'reminder' : 'reminders'} overdue` : ''}${habit ? `. ${habit.cross ? 'Still waiting' : 'Time'} to ${habit.title}` : ''}`}
        aria-expanded={layout.open}
        onPointerDown={dragStart}
        onPointerMove={dragMove}
        onPointerUp={dragEnd(toggle)}
        onPointerCancel={dragEnd()}
        onLostPointerCapture={dragEnd()}
        onClick={(e) => e.detail === 0 && toggle()}
        onContextMenu={(e) => {
          e.preventDefault();
          bridge.menu();
        }}
      >
        <Cat mood={catMood} open={layout.open} look={layout} avatar={layout.companion} roam={layout.stroll !== false} />
        {pending > 0 && (
          <span className="bubble-badge" aria-label={`${pending} ${pending === 1 ? 'note' : 'notes'} waiting to be filed`}>
            {pending}
          </span>
        )}
        {habit && !layout.open && (
          <span key={`${habit.id}-${habit.at}`} className="bubble-prop" aria-hidden>
            <HabitArt kind={habit.kind} size={26} play />
          </span>
        )}
        {overdue > 0 && !layout.open && (
          <span className="bubble-bell" aria-hidden>
            <BellRing size={11} strokeWidth={2.5} />
            {overdue}
          </span>
        )}
      </button>
    </div>
  );
}

/* ---------------- status line ---------------- */

function StatusLine({
  flash: f,
  status: s,
  pending: n,
  page,
  folder,
  note,
}: {
  flash: Flash | null;
  status: FloatStatus | null;
  pending: number;
  /**
   * A page, canvas or workbook showing in the card, and how its saving is going (`offline`: it couldn't be fetched
   * yet). `keepOpen`: what keeps its changes only while the card is open, if Mewby stops.
   */
  page: { title: string; sync: PageSync | CanvasSync | null; offline: boolean; drawing?: boolean; keepOpen?: 'canvas' | 'workbook' } | null;
  /** Where the note showing is filed. */
  folder: string | null;
  /** The note showing: whether it has its title yet, and how its becoming a page is going. */
  note: { titled: boolean; sync: 'saving' | 'offline' | null } | null;
}) {
  const dictation = useDictation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (dictation.phase !== 'listening') return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [dictation.phase]);
  if (dictation.phase === 'listening') {
    const secs = Math.max(0, Math.floor((now - dictation.since) / 1000));
    return (
      <p className="status is-listening" role="status">
        <span className="dictate-dot" aria-hidden />
        <span>
          Listening {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')} · Esc to discard
        </span>
      </p>
    );
  }
  if (dictation.phase === 'working')
    return (
      <p className="status" role="status">
        <Loader2 size={14} className="spin" aria-hidden /> <span>Writing it down in English…</span>
      </p>
    );
  if (f?.kind === 'info')
    return (
      <p className="status is-info" role="status">
        <Mic size={14} aria-hidden /> <span>{f.text}</span>
      </p>
    );
  if (f?.kind === 'error')
    return (
      <p className="status is-error" role="alert">
        <AlertCircle size={14} aria-hidden /> <span>{f.text}</span>
      </p>
    );
  if (f?.kind === 'saved')
    return (
      <p className="status is-saved" role="status">
        <Check size={14} strokeWidth={2.4} aria-hidden /> <span>{f.text}</span>
        {f.pageId && (
          <button type="button" className="status-link" onClick={() => bridge.openBinder(f.pageId)}>
            Open
          </button>
        )}
      </p>
    );
  if (f?.kind === 'queued')
    return (
      <p className="status is-offline" role="status">
        <CloudOff size={14} aria-hidden /> <span>{f.text}</span>
      </p>
    );
  if (f?.kind === 'closed' || f?.kind === 'notice')
    return (
      <p className="status" role="status">
        <span>{f.text}</span>
        {f.undo && (
          <button type="button" className="status-link" onClick={f.undo}>
            Undo
          </button>
        )}
      </p>
    );
  if (page) {
    const sync = page.sync;
    if (page.offline)
      return (
        <p className="status is-offline" role="status">
          <CloudOff size={14} aria-hidden /> <span>{page.title} opens here when Mewby is running.</span>
        </p>
      );
    if (sync?.kind === 'opening' || sync?.kind === 'saving')
      return (
        <p className="status" role="status">
          <Loader2 size={14} className="spin" aria-hidden /> <span>{sync.kind === 'opening' ? `Opening ${page.title}…` : 'Saving…'}</span>
        </p>
      );
    if (sync?.kind === 'offline')
      return (
        <p className="status is-offline" role="status">
          <CloudOff size={14} aria-hidden />{' '}
          <span>{page.keepOpen ? `Mewby isn’t running. Keep this ${page.keepOpen} open and it saves when Mewby is back.` : 'Mewby isn’t running. Your changes wait here until it is.'}</span>
        </p>
      );
    if (sync?.kind === 'error')
      return (
        <p className="status is-error" role="alert">
          <AlertCircle size={14} aria-hidden /> <span>{sync.message} Trying again…</span>
        </p>
      );
    return (
      <p className="status is-hint">
        <span>{page.drawing ? 'Saves as you draw · Esc to close' : 'Saves as you type · Esc to close'}</span>
      </p>
    );
  }
  if (note?.sync === 'saving')
    return (
      <p className="status" role="status">
        <Loader2 size={14} className="spin" aria-hidden /> <span>Saving{folder ? ` into ${folder}` : ''}…</span>
      </p>
    );
  if (note?.titled && (note.sync === 'offline' || (s && !s.online)))
    return (
      <p className="status is-offline" role="status">
        <CloudOff size={14} aria-hidden /> <span>Mewby isn’t running. This note saves once it is.</span>
      </p>
    );
  if (s && !s.online)
    return (
      <p className="status is-offline">
        <CloudOff size={14} aria-hidden />
        <span>
          Mewby isn’t running. Notes wait on this Mac{n ? ` · ${n} waiting` : ''}
        </span>
      </p>
    );
  if (n)
    return (
      <p className="status">
        <Loader2 size={14} className="spin" aria-hidden /> <span>Filing {n} waiting {n === 1 ? 'note' : 'notes'}…</span>
      </p>
    );
  const where = folder ? `${note?.titled ? 'Saves' : 'Give it a title and it saves'} into ${folder}` : '';
  return (
    <p className="status is-hint">
      <span>{where ? `${where} · Esc to close` : `Esc to close${s?.shortcut ? ` · ${s.shortcut} from any app` : ''}`}</span>
    </p>
  );
}

/* ---------------- the + menu ---------------- */

/** Under the + button: a new note (as ⌘T makes), a new canvas or a new workbook. Arrow keys move, Esc or a click elsewhere closes. */
function AddMenu({
  anchor,
  onNote,
  onCanvas,
  onWorkbook,
  onClose,
}: {
  anchor: HTMLElement | null;
  onNote: () => void;
  onCanvas: () => void;
  onWorkbook: () => void;
  onClose: (refocus: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const card = anchor?.closest('.note');
    if (!anchor || !card) return;
    const a = anchor.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    const width = ref.current?.offsetWidth ?? 200;
    setPlace({ left: Math.max(8, Math.min(a.left - c.left, c.width - width - 8)), top: a.bottom - c.top + 4 });
  }, [anchor]);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    if (!document.hasFocus()) bridge.takeFocus();
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest('.add-menu, .note-tab-add')) onClose(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [onClose]);
  const move = (e: RKeyboardEvent) => {
    const items = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : null;
    if (e.key === 'Tab') return onClose(true);
    if (to === null) return;
    e.preventDefault();
    items[(to + items.length) % items.length]?.focus();
  };
  return (
    <div ref={ref} className="add-menu" role="menu" aria-label="New" style={place ?? { visibility: 'hidden' }} onKeyDown={move}>
      <button type="button" role="menuitem" className="add-menu-item" onClick={onNote}>
        <FileText size={16} strokeWidth={1.9} aria-hidden />
        <span>New note</span>
        <kbd>{MOD}T</kbd>
      </button>
      <button type="button" role="menuitem" className="add-menu-item" onClick={onCanvas}>
        <Shapes size={16} strokeWidth={1.9} aria-hidden />
        <span>New canvas</span>
      </button>
      <button type="button" role="menuitem" className="add-menu-item" onClick={onWorkbook}>
        <Sheet size={16} strokeWidth={1.9} aria-hidden />
        <span>New workbook</span>
      </button>
    </div>
  );
}

/* ---------------- folder and page menu ---------------- */

const RECENT_PAGES = 5;

/** `does` says what choosing from the section does with the note. */
type MenuSection = { label: string | null; does?: string; items: FloatTarget[]; nested: boolean };

/**
 * What the menu shows: folders and the pages changed last, or, while searching, every match. `folderDoes` says
 * what picking a folder does: nothing to add while a note shows (it is where the note goes).
 */
function menuSections(targets: FloatTarget[], query: string, selectedId: string | null, folderDoes?: string): MenuSection[] {
  const q = query.trim().toLowerCase();
  if (q) {
    const rank = (t: FloatTarget) => (t.title.toLowerCase().startsWith(q) ? 0 : 1) * 2 + (t.kind === 'folder' ? 0 : 1);
    const hits = targets
      .filter((t) => t.title.toLowerCase().includes(q))
      .sort((a, b) => rank(a) - rank(b) || b.updatedAt - a.updatedAt)
      .slice(0, 40);
    return [{ label: null, items: hits, nested: false }];
  }
  const folders = targets.filter((t) => t.kind === 'folder');
  let pages = targets
    .filter((t) => t.kind !== 'folder')
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, RECENT_PAGES);
  // The page, canvas or workbook chosen last stays in view even once others have changed since.
  const chosen = targets.find((t) => t.kind !== 'folder' && t.id === selectedId);
  if (chosen && !pages.includes(chosen)) pages = [chosen, ...pages.slice(0, RECENT_PAGES - 1)];
  return [
    { label: 'Folders', does: folderDoes, items: folders, nested: true },
    { label: pages.some((t) => t.kind === 'canvas' || t.kind === 'workbook') ? 'Recent' : 'Recent pages', does: 'Opens in a tab', items: pages, nested: false },
  ].filter((section) => section.items.length > 0);
}

function TargetMenu({
  targets,
  selectedId,
  openPageIds,
  folderDoes,
  left,
  onPick,
  onClose,
}: {
  targets: FloatTarget[];
  selectedId: string | null;
  /** Pages, canvases and workbooks open in a tab already: picking one brings its tab forward. */
  openPageIds: Set<string>;
  folderDoes?: string;
  left: number;
  onPick: (t: FloatTarget) => void;
  /** refocus: hand focus back to the tab button (keyboard close); a click elsewhere keeps its own focus. */
  onClose: (refocus: boolean) => void;
}) {
  const [query, setQuery] = useState('');
  const sections = useMemo(() => menuSections(targets, query, selectedId, folderDoes), [targets, query, selectedId, folderDoes]);
  const items = sections.flatMap((section) => section.items);
  const [active, setActive] = useState(() => Math.max(0, items.findIndex((t) => t.id === selectedId)));
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    if (!document.hasFocus()) bridge.takeFocus();
  }, []);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, sections]);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest('.folder-menu, .note-tab')) onClose(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [onClose]);

  if (!targets.length) {
    return (
      <div className="folder-menu" style={{ left }} tabIndex={-1} ref={(el) => el?.focus()}>
        <p className="folder-empty">Folders and pages appear once Mewby is running.</p>
      </div>
    );
  }

  let index = -1;
  return (
    <div className="folder-menu" style={{ left }}>
      <label className="target-search">
        <Search size={15} strokeWidth={2} aria-hidden />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="target-list"
          aria-autocomplete="list"
          aria-activedescendant={items.length ? `target-opt-${active}` : undefined}
          aria-label="Find a folder, page, canvas or workbook"
          placeholder="Find in the binder"
          spellCheck={false}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            const last = items.length - 1;
            if (e.key === 'ArrowDown') setActive((i) => (i >= last ? 0 : i + 1));
            else if (e.key === 'ArrowUp') setActive((i) => (i <= 0 ? last : i - 1));
            else if (e.key === 'Enter') {
              if (items[active]) onPick(items[active]);
            } else if (e.key === 'Escape' && query) {
              setQuery('');
              setActive(Math.max(0, menuSections(targets, '', selectedId, folderDoes).flatMap((sec) => sec.items).findIndex((t) => t.id === selectedId)));
            } else if (e.key === 'Tab') {
              // Back to the tab button first, so the browser's own Tab move carries on from there.
              onClose(true);
              return;
            } else return;
            e.preventDefault();
          }}
        />
      </label>
      <div ref={listRef} id="target-list" className="target-list" role="listbox" aria-label="File into">
        {!items.length && <p className="folder-empty">Nothing called “{query.trim()}”.</p>}
        {sections.map((section) => (
          <div
            key={section.label ?? 'matches'}
            role="group"
            aria-label={section.label ? `${section.label}: ${section.does?.toLowerCase()}` : 'Matches'}
          >
            {section.label && (
              <p className="target-group" aria-hidden>
                <span>{section.label}</span>
                {section.does && <span className="target-group-does">{section.does}</span>}
              </p>
            )}
            {section.items.map((t) => {
              const i = ++index;
              const showPath = !section.nested && !!t.path;
              return (
                <div
                  key={`${section.label}-${t.id}`}
                  id={`target-opt-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={t.id === selectedId}
                  className={`folder-item is-${t.kind}${showPath ? ' has-path' : ''}${i === active ? ' is-active' : ''}`}
                  style={{ ['--tab' as string]: `var(--tab-${t.color})`, ['--depth' as string]: section.nested ? t.depth : 0 } as CSSProperties}
                  onPointerMove={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onPick(t)}
                >
                  {t.kind === 'folder' ? (
                    <TabGlyph />
                  ) : t.kind === 'canvas' ? (
                    <Shapes size={16} strokeWidth={1.9} className="target-page" aria-hidden />
                  ) : t.kind === 'workbook' ? (
                    <Sheet size={16} strokeWidth={1.9} className="target-page" aria-hidden />
                  ) : t.icon ? (
                    <span className="target-emoji" aria-hidden>
                      {t.icon}
                    </span>
                  ) : (
                    <FileText size={16} strokeWidth={1.9} className="target-page" aria-hidden />
                  )}
                  <span className="target-text">
                    <span className="folder-item-title">{t.title}</span>
                    {showPath && <span className="target-path">{t.path}</span>}
                  </span>
                  {t.isNew && <span className="folder-item-meta">new</span>}
                  {t.kind !== 'folder' && t.id !== selectedId && openPageIds.has(t.id) && <span className="folder-item-meta">open</span>}
                  {t.id === selectedId && <Check size={15} strokeWidth={2.4} className="folder-item-check" aria-hidden />}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
