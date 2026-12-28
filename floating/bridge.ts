// The contract between the floating window (renderer) and the desktop app (Electron main).
// The renderer never touches the network or the file system; everything goes through this bridge.

import type { JSONContent } from '@tiptap/react';
import type { Reminder, ReminderPatch } from '../src/lib/reminders';
import type { Chip, Correction } from '../src/lib/reminderDoc';
import type { Habit, HabitKind } from '../src/lib/habits';
import type { ChatHistory, ChatSummary, ChatTurn, SavedChat } from '../src/lib/chats';
import { DEFAULT_COMPANION_NAME, cleanName } from '../src/lib/companionNames';

export type TabColor = 'tomato' | 'marigold' | 'jade' | 'cobalt' | 'plum' | 'slate';

/**
 * What the card can hold: a new note for a folder (filed there as a new page when saved), or a page, canvas or
 * workbook itself, opened in the card and saved as you type or draw. Listed in binder order, Quick notes first; `depth` and
 * `path` (the titles above it, "Projects / Launch") place it in the binder.
 */
export interface FloatTarget {
  kind: 'folder' | 'page' | 'canvas' | 'workbook';
  id: string;
  title: string;
  /** The folder's colour; a page takes the colour of the folder it is in. */
  color: TabColor;
  depth: number;
  /** A page's emoji, if it has one. */
  icon: string | null;
  path: string;
  updatedAt: number;
  /** Quick notes before it exists in the binder; created on the first save. */
  isNew?: boolean;
}

/** A page in the binder, for @ links. */
export type FloatPage = Pick<FloatTarget, 'id' | 'title' | 'icon' | 'path' | 'updatedAt'>;

/** The folder a note was filed into, or will be. */
export type TargetRef = Pick<FloatTarget, 'kind' | 'id' | 'title'>;

export interface FloatStatus {
  online: boolean;
  pending: number;
  /** As last seen: kept while the binder isn't running. */
  targets: FloatTarget[];
  lastTargetId: string | null;
  /** Human label of the global shortcut, or null when it could not be registered. */
  shortcut: string | null;
  /** The binder's address, for links into it (a heading's link, say). */
  binder?: string;
}

export interface CardSize {
  width: number;
  height: number;
}

export interface FloatLayout {
  open: boolean;
  h: 'left' | 'right';
  v: 'up' | 'down';
  /** The note's size (divider tab included) where the bubble is now, and the largest that fits there. */
  card: CardSize;
  max: CardSize;
  /** The companion in the bubble (an id from floating/avatars.tsx), shared with the binder's sidebar. */
  companion?: string;
  /** What it's called: the name given to it (in the binder's picker, the bubble's menu or the chat), or Mewby. */
  companionName?: string;
  /** The bubble's size, and the see-through margin around the window's contents, which grows with it. */
  bubble?: number;
  margin?: number;
  /** Whether a lively companion may stroll away from its spot (the menu's Strolls About). */
  stroll?: boolean;
}

export const DEFAULT_CARD: CardSize = { width: 380, height: 460 };
export const MIN_CARD: CardSize = { width: 320, height: 300 };
/** The bubble's sizes, as desktop/main.mjs allows them. */
export const DEFAULT_BUBBLE = 56;
export const MIN_BUBBLE = 40;
export const MAX_BUBBLE = 128;

export interface NoteInput {
  /** What was typed as the title. */
  title: string;
  content: unknown;
  target: TargetRef;
  /**
   * When Mewby isn't running, answer `offline` rather than keeping the note to file later: the note in the card
   * stays where it is and tries again itself.
   */
  noQueue?: boolean;
}

/** A page open in the card. Its images are shown from the binder as tabs-image://binder/<name>. */
export interface PageData {
  id: string;
  title: string;
  icon: string | null;
  content: JSONContent | null;
  /** The version of the content this copy is; saves send it back, see savePage. */
  version: string;
}

/** Where a folder, page, canvas or workbook is moved to. */
export type MoveTo = { into: string | null } | { before: string } | { after: string };

/** Why a page couldn't be reached: `gone` when it was deleted or put in Trash, `offline` when Mewby isn't running. */
export type PageProblem = { error: string; gone?: boolean; offline?: boolean };

/** A canvas open in the card: an Excalidraw scene (null when never drawn on). Pictures show as tabs-image://binder/<name>. */
export interface CanvasData {
  id: string;
  title: string;
  content: unknown;
  version: string;
}

export type CanvasSaveResult =
  | { saved: { version: string; title: string; updatedAt: number } }
  /** Drawn on somewhere else (the binder) since `baseVersion`: here it is now. Nothing was saved. */
  | { conflict: CanvasData }
  | PageProblem;

/** A workbook open in the card: its sheets and cells (null when never typed in). */
export interface WorkbookData {
  id: string;
  title: string;
  content: unknown;
  version: string;
}

export type WorkbookSaveResult =
  | { saved: { version: string; title: string } }
  /** Changed somewhere else (the binder) since `baseVersion`: here it is now. Nothing was saved. */
  | { conflict: WorkbookData }
  | PageProblem;

export type PageSaveResult =
  | { saved: { version: string; title: string } }
  /** The page changed somewhere else (the binder) since `baseVersion`: here it is now. Nothing was saved. */
  | { conflict: PageData }
  | PageProblem;

/** An image for the note: its bytes go to the desktop app, which keeps them until the note is filed. */
export interface ImageInput {
  type: string;
  data: ArrayBuffer;
}

export type ImageResult = { src: string } | { error: string };

export type SpeechStatus = { ready: true } | { ready: false; reason: string };
export type SpeechResult = { text: string; language: string | null } | { error: string } | { skipped: true };
export type AiStatus = { ready: true } | { ready: false; reason: string };
export type AiResult = { text: string } | { error: string };
/** What Claude is asked; `task` as in src/editor/ai.ts (a tidy, a chat, a diagram), else Claude writes what is asked. */
export type RemindersPulse = { open: number; stamp: string };
/** A habit the companion is nudging about, waiting on Done, Later or Skip; `cross` once it has waited a while. */
export type HabitNudge = { id: string; kind: HabitKind; title: string; at: number; cross?: boolean };
/** Where a stroll left the companion: `away` while the window is off its spot. */
export type StrollResult = { ok: boolean; away: boolean };
/** The window moving with the companion walking: which way, and whether it's hurrying home. */
export type Walk = { dir: 'left' | 'right'; hurry: boolean };
export type ReminderNote = { id: string; title: string; chips: Chip[] };

export type AskRequest = { prompt: string; context?: string; task?: 'tidy' | 'chat' | 'diagram' | 'mewby' };
/** A habit as the companion knows it, for a chat with it: its schedule, and today so far. */
export type MewbyHabit = {
  title: string;
  cadence: 'every' | 'screen' | 'daily';
  minutes: number;
  at: number;
  start: number;
  end: number;
  days: number;
  due: boolean;
  done: number;
  of: number | null;
  lastDoneAt: number | null;
  nextAt: number | null;
  snoozedUntil: number | null;
};
/** What the companion knows about itself and your day, for a chat with it (desktop/main.mjs). Nothing from notes. */
export type MewbyFacts = {
  now: number;
  /** What it looks like: the companion's name in the menu. */
  companion: string;
  /** What it's called: the name given to it, or Mewby. */
  name: string;
  napping: boolean;
  /** The habit nudge waiting on you, and whether it has waited long enough to make it cross. */
  nudge: { title: string; at: number; cross: boolean } | null;
  /** Sulking after a nudge gave up: until when, and the nudge it was. */
  sulk: { until: number; title: string | null; at: number | null } | null;
  /** How long a nudge waits before it's cross, and before it gives up. */
  crossAfter: number;
  waits: number;
  /** Reminders overdue, a count. */
  overdue: number;
  /** Whether the binder is running (the habits come from it). */
  binder: boolean;
  habits: MewbyHabit[];
};
/** Why a saved chat couldn't be had: `gone` when it (or its page) was deleted. */
export type ChatProblem = { error: string; gone?: boolean };

export type SaveResult =
  | { status: 'saved'; pageId: string; target: TargetRef; fellBack: boolean }
  | { status: 'queued'; pending: number; target: TargetRef }
  | { status: 'offline' }
  | { status: 'error'; message: string };

export interface FloatBridge {
  status(refresh?: boolean): Promise<FloatStatus>;
  layout(): Promise<FloatLayout>;
  save(note: NoteInput): Promise<SaveResult>;
  /**
   * Keeps an image on this Mac and returns the address the note shows it from. With `toBinder` (a page open in
   * the card) it goes straight to the binder instead.
   */
  addImage(image: ImageInput, options?: { toBinder?: boolean }): Promise<ImageResult>;
  openPage(id: string): Promise<{ page: PageData } | PageProblem>;
  /** Saves the open page. A content save carries the version it was edited from, and is refused if that is old. */
  savePage(id: string, patch: { content?: JSONContent; title?: string; baseVersion?: string }): Promise<PageSaveResult>;
  /** Whether the open page (or canvas) changed somewhere else: its version and title now. */
  pageVersion(id: string): Promise<{ version: string; title: string } | PageProblem>;
  /** A new, empty page in the folder or page, made in the binder now (Quick notes when none is given). */
  newPage(parentId: string | null): Promise<{ page: PageData } | PageProblem>;
  /** Renames a folder, page, canvas or workbook in the binder. */
  renameNode(id: string, title: string): Promise<{ ok: true } | PageProblem>;
  /** Moves one: into a folder or page (last in it; null is the top level), or beside another one. */
  moveNode(id: string, to: MoveTo): Promise<{ ok: true } | PageProblem>;
  /** Moves one to the binder's Trash, with all it holds; `ids` is everything that went. */
  trashNode(id: string): Promise<{ ids: string[] } | PageProblem>;
  /** Brings one back out of Trash. */
  restoreNode(id: string): Promise<{ ok: true } | PageProblem>;
  openCanvas(id: string): Promise<{ canvas: CanvasData } | PageProblem>;
  /** Saves the open canvas, as savePage does a page. */
  saveCanvas(id: string, patch: { content?: unknown; title?: string; baseVersion?: string }): Promise<CanvasSaveResult>;
  /** A new, empty canvas in the folder or page (Quick notes when none is given), named `title` when given. */
  newCanvas(folderId: string | null, title?: string): Promise<{ canvas: CanvasData } | PageProblem>;
  /** A picture on an open canvas, by the address the canvas keeps for it. */
  canvasImage(src: string): Promise<{ type: string; data: ArrayBuffer } | PageProblem>;
  openWorkbook(id: string): Promise<{ workbook: WorkbookData } | PageProblem>;
  /** Saves the open workbook, as saveCanvas does a canvas. */
  saveWorkbook(id: string, patch: { content?: unknown; title?: string; baseVersion?: string }): Promise<WorkbookSaveResult>;
  /** A new, empty workbook in the folder or page (Quick notes when none is given). */
  newWorkbook(folderId: string | null): Promise<{ workbook: WorkbookData } | PageProblem>;
  /** Tells the desktop app whether a canvas or a workbook is showing, which each have a card size of their own. */
  setMode(mode: 'note' | 'canvas' | 'workbook'): void;
  /** The card's sidebar opened (its width) or closed (0): the card grows or shrinks by that much. */
  sidebar(width: number): void;
  /** Remembers the folder or page picked on the tab, for the next time the card opens. */
  chooseTarget(id: string): void;
  /** Lets go of kept images that no note uses any more; `keep` lists the ones still in the card. */
  tidyImages(keep: string[]): void;
  /** Whether dictation can run: set up, server running, microphone allowed (asking for it if need be). */
  speech(): Promise<SpeechStatus>;
  /** Writes a recording (16 kHz mono WAV) down in English; a draft is the recording so far, while still listening. */
  transcribe(wav: ArrayBuffer, draft?: boolean): Promise<SpeechResult>;
  /** Whether Claude can be asked: the binder's server running and the Claude CLI on this Mac. */
  ai(): Promise<AiStatus>;
  /** Asks Claude (through the binder's server and the Claude CLI). `id` names the request, for `stopAsk`. */
  ask(id: string, request: AskRequest): Promise<AiResult>;
  /** The same, with each piece of the answer passed to `onText` as Claude writes it; the whole answer comes at the end. */
  askStream(id: string, request: AskRequest, onText: (text: string) => void): Promise<AiResult>;
  stopAsk(id: string): void;
  setOpen(open: boolean): void;
  drag(phase: 'start' | 'move' | 'end'): void;
  passthrough(ignore: boolean): void;
  /** A line for the focus log (see desktop/main.mjs): event names and places only, never what's written. */
  diag(line: string): void;
  /** Start a resize (the window makes room), then end it with the size the card was left at. */
  resize(phase: 'start' | 'end', size?: CardSize): void;
  /** A new size for the bubble, from a pinch over it; the window answers with a layout. */
  bubble(size: number): void;
  /** Opens the binder in the browser: at a page, canvas or workbook when given one. */
  openBinder(id?: string, kind?: 'page' | 'canvas' | 'workbook'): void;
  /** The app menu, under the More button; given the page, canvas or workbook open in this tab, it offers to open it in the binder. */
  menu(id?: string, kind?: 'page' | 'canvas' | 'workbook'): void;
  /** Bring the keyboard to the window, for a box that wants typing while another app is in front. */
  takeFocus(): void;
  /** Every reminder, for the chips in the card. */
  reminders(): Promise<{ reminders: Reminder[]; stamp: string } | { error: string }>;
  /** How many reminders are overdue, and a stamp that changes with any change to one. */
  remindersPulse(): Promise<RemindersPulse | null>;
  updateReminder(id: string, patch: ReminderPatch): Promise<Reminder | { error: string }>;
  deleteReminder(id: string): Promise<{ ok: true } | { error: string }>;
  /** The chips in every note being written; answers with what to change in each so they say what the list does. */
  syncReminderNotes(notes: ReminderNote[]): Promise<{ corrections: Record<string, Correction[]>; stamp: string } | { error: string }>;
  /** Opens the binder at its Reminders list. */
  openReminders(): void;
  /** How many are overdue, after each change; `nudge` when some have just come due. */
  onReminders(cb: (pulse: RemindersPulse & { nudge: boolean }) => void): () => void;
  /** A notification for a reminder in one of the card's notes was clicked: show it. */
  onRevealReminder(cb: (at: { noteId: string; id: string }) => void): () => void;
  /** The habit waiting on you now, if any. */
  habitCurrent(): Promise<HabitNudge | null>;
  answerHabit(id: string, answer: 'done' | 'later' | 'skip'): Promise<Habit | { error: string }>;
  /** Opens the binder at its Habits page. */
  openHabits(): void;
  /** A habit to nudge about, or null when it's been answered (here, on the Habits page or from a notification). */
  onHabit(cb: (habit: HabitNudge | null) => void): () => void;
  /** A nudge left until it gave up: the companion stays cross until this time (0 when a habit is done). */
  onSulk(cb: (until: number) => void): () => void;
  sulkCurrent(): Promise<number>;
  /**
   * A lively companion's stroll (floating/Cat.tsx): out a little way from its spot ('go' when asked for from the
   * menu, even with strolls turned off), back home (or hurrying back), or stopping where it is. The window moves; the
   * answer comes when it stops.
   */
  stroll(to: 'away' | 'go' | 'home' | 'hurry' | 'stop'): Promise<StrollResult>;
  /** The window starts moving with the companion walking, or stops (null). */
  onWalk(cb: (walk: Walk | null) => void): () => void;
  /** Something the menu's Actions asks a lively companion to do now: an act, 'nap' (or wake), 'jump' or 'cross'. */
  onAct(cb: (act: string) => void): () => void;
  /** Tells the desktop app whether the lively companion is napping, so the menu can offer to wake it. */
  napping(asleep: boolean): void;
  /** The menu's Chat with (its name): open the chat with the companion in the card. */
  onMewbyChat(cb: () => void): () => void;
  /** The menu's Rename (its name)…: open that chat with its name ready to change. */
  onNameCompanion(cb: () => void): () => void;
  /** Names the companion in the bubble, shared with the binder; an empty name gives it back its own (Mewby). */
  nameCompanion(name: string): Promise<{ name: string } | { error: string }>;
  /** What the companion knows about itself and your day, for that chat. */
  mewbyFacts(): Promise<MewbyFacts | null>;
  /** A binder page's saved chats with Claude, the latest first: a page tab's chat is the page's own. */
  chats(pageId: string): Promise<ChatSummary[] | ChatProblem>;
  chat(id: string): Promise<SavedChat | ChatProblem>;
  saveChat(id: string, pageId: string, turns: ChatTurn[]): Promise<ChatSummary | ChatProblem>;
  deleteChat(id: string): Promise<{ ok: true } | ChatProblem>;
  onLayout(cb: (layout: FloatLayout) => void): () => void;
  onStatus(cb: (status: FloatStatus) => void): () => void;
  onFocus(cb: () => void): () => void;
  /** Mewby is about to quit: save what is waiting, then call readyToQuit (it quits after 3s regardless). */
  onQuitting(cb: () => void): () => void;
  readyToQuit(): void;
}

declare global {
  interface Window {
    tabsFloat?: FloatBridge;
  }
}

/** A stand-in bridge so the window can be previewed in a plain browser (vite dev). */
export function previewBridge(): FloatBridge {
  const params = new URLSearchParams(location.search);
  const listeners = { layout: new Set<(l: FloatLayout) => void>(), status: new Set<(s: FloatStatus) => void>() };
  // The bubble's size and margin as desktop/main.mjs works them out (?bubble=96 previews a big one).
  const sized = (n: number) => {
    const bubble = Number.isFinite(n) ? Math.round(Math.min(MAX_BUBBLE, Math.max(MIN_BUBBLE, n))) : DEFAULT_BUBBLE;
    return { bubble, margin: Math.max(24, Math.round((bubble * 24) / DEFAULT_BUBBLE)) };
  };
  const room = () => ({
    width: innerWidth - layout.margin! * 2,
    height: innerHeight - layout.margin! * 2 - 14 - layout.bubble!,
  });
  let layout: FloatLayout = {
    open: params.get('open') !== '0',
    h: params.get('h') === 'left' ? 'left' : 'right',
    v: params.get('v') === 'down' ? 'down' : 'up',
    card: DEFAULT_CARD,
    max: DEFAULT_CARD,
    companion: params.get('avatar') ?? undefined,
    ...sized(Number(params.get('bubble') ?? DEFAULT_BUBBLE)),
  };
  layout.max = room();
  // As in desktop/main.mjs, the card grows by the sidebar's width while it is open.
  let sideWidth = 0;
  const WORKBOOK_CARD = { width: 760, height: 640 };
  let modeCard = DEFAULT_CARD;
  const status: FloatStatus = {
    online: params.get('offline') !== '1',
    pending: Number(params.get('pending') ?? 0),
    targets: [
      { kind: 'folder', id: 'quick-notes', title: 'Quick notes', color: 'marigold', depth: 0, icon: null, path: '', updatedAt: 0, isNew: true },
      { kind: 'folder', id: 'f1', title: 'Getting started', color: 'cobalt', depth: 0, icon: null, path: '', updatedAt: 0 },
      { kind: 'folder', id: 'f2', title: 'Projects', color: 'tomato', depth: 0, icon: null, path: '', updatedAt: 0 },
      { kind: 'page', id: 'p1', title: 'Launch plan', color: 'tomato', depth: 1, icon: null, path: 'Projects', updatedAt: 3 },
      { kind: 'page', id: 'p5', title: 'Timeline', color: 'tomato', depth: 2, icon: null, path: 'Projects / Launch plan', updatedAt: 0 },
      { kind: 'workbook', id: 'w1', title: 'Budget', color: 'tomato', depth: 1, icon: null, path: 'Projects', updatedAt: 4 },
      { kind: 'folder', id: 'f3', title: 'Journal', color: 'jade', depth: 0, icon: null, path: '', updatedAt: 0 },
      { kind: 'page', id: 'p3', title: 'Weekly review', color: 'jade', depth: 1, icon: '🗓️', path: 'Journal', updatedAt: 1 },
      { kind: 'folder', id: 'f4', title: 'Ideas', color: 'plum', depth: 0, icon: null, path: '', updatedAt: 0 },
      { kind: 'page', id: 'p2', title: 'Reading list', color: 'plum', depth: 1, icon: null, path: 'Ideas', updatedAt: 2 },
    ],
    lastTargetId: null,
    shortcut: '⌃⌥N',
    binder: 'http://127.0.0.1:3001',
  };
  const pages = new Map<string, PageData>(
    status.targets
      .filter((t) => t.kind === 'page')
      .map((t, i) => [
        t.id,
        {
          id: t.id,
          title: t.title,
          icon: t.icon,
          version: `v${i}`,
          content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: `What was already written on ${t.title}.` }] }] },
        },
      ]),
  );
  let saves = 0;
  /**
   * As the desktop app's list catches up once the binder has it: what was just made shows under what holds it (Quick
   * notes when that isn't listed), and a new title shows on its row.
   */
  const listUnder = (parentId: string | null, kind: FloatTarget['kind'], id: string, title: string) => {
    const list = status.targets;
    const at = Math.max(0, list.findIndex((t) => t.id === parentId && (t.kind === 'folder' || t.kind === 'page')));
    const parent = list[at];
    let end = at + 1;
    while (end < list.length && list[end].depth > parent.depth) end++;
    const path = parent.path ? `${parent.path} / ${parent.title}` : parent.title;
    const name = title || (kind === 'canvas' ? 'Untitled canvas' : kind === 'workbook' ? 'Untitled workbook' : 'Untitled');
    const entry: FloatTarget = { kind, id, title: name, color: parent.color, depth: parent.depth + 1, icon: null, path, updatedAt: Date.now() };
    status.targets = [...list.slice(0, end), entry, ...list.slice(end)];
    listeners.status.forEach((cb) => cb({ ...status }));
  };
  const retitle = (id: string, title: string | undefined) => {
    const was = status.targets.find((t) => t.id === id);
    if (title === undefined || !was) return;
    const name = title.trim() || (was.kind === 'canvas' ? 'Untitled canvas' : was.kind === 'workbook' ? 'Untitled workbook' : 'Untitled');
    if (name === was.title) return;
    status.targets = status.targets.map((t) => (t.id === id ? { ...t, title: name } : t));
    listeners.status.forEach((cb) => cb({ ...status }));
  };
  /** What the preview has put in Trash, by the one moved there: where it was and everything that went with it. */
  const trashed = new Map<string, { at: number; items: FloatTarget[] }>();
  const canvases = new Map<string, CanvasData>();
  const workbooks = new Map<string, WorkbookData>([['w1', { id: 'w1', title: 'Budget', content: null, version: 'w0' }]]);
  return {
    status: async () => status,
    layout: async () => layout,
    openPage: async (id) => {
      const page = pages.get(id);
      return page ? { page } : { error: 'This page no longer exists.', gone: true };
    },
    savePage: async (id, patch) => {
      const page = pages.get(id);
      if (!page) return { error: 'This page no longer exists.', gone: true };
      if (patch.content && patch.baseVersion !== page.version) return { conflict: page };
      const next = { ...page, ...(patch.content ? { content: patch.content, version: `s${++saves}` } : {}), ...(patch.title !== undefined ? { title: patch.title } : {}) };
      pages.set(id, next);
      retitle(id, patch.title);
      return { saved: { version: next.version, title: next.title } };
    },
    pageVersion: async (id) => {
      const page = pages.get(id) ?? workbooks.get(id);
      return page ? { version: page.version, title: page.title } : { error: 'This page no longer exists.', gone: true };
    },
    newPage: async (parentId) => {
      const page: PageData = { id: `page-${pages.size + 1}`, title: '', icon: null, content: null, version: 'p0' };
      pages.set(page.id, page);
      listUnder(parentId, 'page', page.id, '');
      return { page };
    },
    renameNode: async (id, title) => {
      const page = pages.get(id);
      if (page) pages.set(id, { ...page, title });
      const wb = workbooks.get(id);
      if (wb) workbooks.set(id, { ...wb, title });
      const cv = canvases.get(id);
      if (cv) canvases.set(id, { ...cv, title });
      if (!status.targets.some((t) => t.id === id)) return { error: 'That’s no longer in the binder.', gone: true };
      retitle(id, title);
      return { ok: true };
    },
    moveNode: async (id, to) => {
      const list = status.targets;
      const at = list.findIndex((t) => t.id === id);
      if (at < 0) return { error: 'That’s no longer in the binder.', gone: true };
      let end = at + 1;
      while (end < list.length && list[end].depth > list[at].depth) end++;
      const block = list.slice(at, end);
      const rest = [...list.slice(0, at), ...list.slice(end)];
      const pathOf = (p: FloatTarget) => (p.path ? `${p.path} / ${p.title}` : p.title);
      let insertAt: number;
      let depth: number;
      let path: string;
      let color = block[0].color;
      if ('into' in to) {
        const p = to.into === null ? -1 : rest.findIndex((t) => t.id === to.into);
        if (to.into !== null && p < 0) return { error: 'That can’t be moved there.' };
        const parent = p < 0 ? null : rest[p];
        if (parent && (parent.kind === 'canvas' || parent.kind === 'workbook' || (parent.kind === 'page' && block[0].kind === 'folder'))) return { error: 'That can’t be moved there.' };
        insertAt = p + 1;
        if (parent) while (insertAt < rest.length && rest[insertAt].depth > parent.depth) insertAt++;
        else insertAt = rest.length;
        depth = parent ? parent.depth + 1 : 0;
        path = parent ? pathOf(parent) : '';
        if (parent) color = parent.color;
      } else {
        const besideId = 'before' in to ? to.before : to.after;
        const b = rest.findIndex((t) => t.id === besideId);
        if (b < 0) return { error: 'That can’t be moved there.' };
        insertAt = b;
        if ('after' in to) {
          insertAt = b + 1;
          while (insertAt < rest.length && rest[insertAt].depth > rest[b].depth) insertAt++;
        }
        depth = rest[b].depth;
        path = rest[b].path;
        if (depth > 0) color = rest[b].color;
      }
      const shift = depth - block[0].depth;
      const top = { ...block[0], depth, path, color };
      const from = pathOf(block[0]);
      const moved = [
        top,
        ...block.slice(1).map((t) => ({ ...t, depth: t.depth + shift, path: pathOf(top) + t.path.slice(from.length), color: top.kind === 'folder' ? t.color : color })),
      ];
      status.targets = [...rest.slice(0, insertAt), ...moved, ...rest.slice(insertAt)];
      listeners.status.forEach((cb) => cb({ ...status }));
      return { ok: true };
    },
    trashNode: async (id) => {
      const list = status.targets;
      const at = list.findIndex((t) => t.id === id);
      if (at < 0) return { error: 'That’s no longer in the binder.', gone: true };
      let end = at + 1;
      while (end < list.length && list[end].depth > list[at].depth) end++;
      trashed.set(id, { at, items: list.slice(at, end) });
      status.targets = [...list.slice(0, at), ...list.slice(end)];
      listeners.status.forEach((cb) => cb({ ...status }));
      return { ids: trashed.get(id)!.items.map((t) => t.id) };
    },
    restoreNode: async (id) => {
      const was = trashed.get(id);
      if (!was) return { error: 'That isn’t in Trash.' };
      trashed.delete(id);
      const list = status.targets;
      status.targets = [...list.slice(0, was.at), ...was.items, ...list.slice(was.at)];
      listeners.status.forEach((cb) => cb({ ...status }));
      return { ok: true };
    },
    openCanvas: async (id) => {
      const canvas = canvases.get(id);
      return canvas ? { canvas } : { error: 'This canvas no longer exists.', gone: true };
    },
    saveCanvas: async (id, patch) => {
      const canvas = canvases.get(id);
      if (!canvas) return { error: 'This canvas no longer exists.', gone: true };
      if (patch.content && patch.baseVersion !== canvas.version) return { conflict: canvas };
      const next = { ...canvas, ...(patch.content ? { content: patch.content, version: `c${++saves}` } : {}), ...(patch.title !== undefined ? { title: patch.title } : {}) };
      canvases.set(id, next);
      retitle(id, patch.title);
      return { saved: { version: next.version, title: next.title, updatedAt: Date.now() } };
    },
    newCanvas: async (folderId, title) => {
      const canvas = { id: `canvas-${canvases.size + 1}`, title: title ?? '', content: null, version: 'c0' };
      canvases.set(canvas.id, canvas);
      listUnder(folderId, 'canvas', canvas.id, canvas.title);
      return { canvas };
    },
    canvasImage: async () => ({ error: 'Pictures on canvases show in the Mewby app, not in this preview.' }),
    openWorkbook: async (id) => {
      const workbook = workbooks.get(id);
      return workbook ? { workbook } : { error: 'This workbook no longer exists.', gone: true };
    },
    saveWorkbook: async (id, patch) => {
      const workbook = workbooks.get(id);
      if (!workbook) return { error: 'This workbook no longer exists.', gone: true };
      if (patch.content && patch.baseVersion !== workbook.version) return { conflict: workbook };
      const next = { ...workbook, ...(patch.content ? { content: patch.content, version: `w${++saves}` } : {}), ...(patch.title !== undefined ? { title: patch.title } : {}) };
      workbooks.set(id, next);
      retitle(id, patch.title);
      return { saved: { version: next.version, title: next.title } };
    },
    newWorkbook: async (folderId) => {
      const workbook = { id: `workbook-${workbooks.size + 1}`, title: '', content: null, version: 'w0' };
      workbooks.set(workbook.id, workbook);
      listUnder(folderId, 'workbook', workbook.id, '');
      return { workbook };
    },
    setMode: (mode) => {
      // As in desktop/main.mjs, a workbook tab's card is bigger than a note's. (A canvas's keeps the note's size here.)
      const next = mode === 'workbook' ? WORKBOOK_CARD : DEFAULT_CARD;
      if (next === modeCard) return;
      modeCard = next;
      const max = room();
      layout = { ...layout, card: { width: Math.min(max.width, next.width + sideWidth), height: Math.min(max.height, next.height) } };
      listeners.layout.forEach((cb) => cb(layout));
    },
    sidebar: (width) => {
      const card = { ...layout.card, width: Math.min(room().width, layout.card.width - sideWidth + width) };
      sideWidth = width;
      layout = { ...layout, card };
      listeners.layout.forEach((cb) => cb(layout));
    },
    chooseTarget: () => {},
    save: async (note) =>
      status.online
        ? { status: 'saved', pageId: 'preview', target: note.target, fellBack: false }
        : note.noQueue
          ? { status: 'offline' }
          : { status: 'queued', pending: ++status.pending, target: note.target },
    // In a browser preview the image stays in the page as a data: URL.
    addImage: ({ type, data }) =>
      new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ src: String(reader.result) });
        reader.onerror = () => resolve({ error: 'The image could not be read.' });
        reader.readAsDataURL(new Blob([data], { type }));
      }),
    tidyImages: () => {},
    speech: async () => ({ ready: false, reason: 'Dictation works in the Mewby app, not in this preview.' }),
    transcribe: async () => ({ error: 'Dictation works in the Mewby app, not in this preview.' }),
    ai: async () => ({ ready: false, reason: 'Ask Claude works in the Mewby app, not in this preview.' }),
    ask: async () => ({ error: 'Ask Claude works in the Mewby app, not in this preview.' }),
    askStream: async () => ({ error: 'Ask Claude works in the Mewby app, not in this preview.' }),
    stopAsk: () => {},
    setOpen: (open) => {
      layout = { ...layout, open };
      listeners.layout.forEach((cb) => cb(layout));
    },
    drag: () => {},
    passthrough: () => {},
    diag: () => {},
    resize: (phase, size) => {
      if (phase !== 'end' || !size) return;
      layout = { ...layout, card: size, max: room() };
      listeners.layout.forEach((cb) => cb(layout));
    },
    bubble: (size) => {
      layout = { ...layout, ...sized(size) };
      layout = { ...layout, max: room() };
      listeners.layout.forEach((cb) => cb(layout));
    },
    openBinder: () => {},
    menu: () => {},
    reminders: async () => ({ reminders: [], stamp: '' }),
    remindersPulse: async () => ({ open: 0, stamp: '' }),
    updateReminder: async () => ({ error: 'Reminders work in the Mewby app, not in this preview.' }),
    deleteReminder: async () => ({ error: 'Reminders work in the Mewby app, not in this preview.' }),
    syncReminderNotes: async () => ({ corrections: {}, stamp: '' }),
    openReminders: () => {},
    onReminders: () => () => {},
    onRevealReminder: () => () => {},
    habitCurrent: async () => null,
    answerHabit: async () => ({ error: 'Habits work in the Mewby app, not in this preview.' }),
    openHabits: () => {},
    onHabit: () => () => {},
    onSulk: () => () => {},
    sulkCurrent: async () => 0,
    stroll: async () => ({ ok: false, away: false }),
    onWalk: () => () => {},
    onAct: () => () => {},
    napping: () => {},
    onMewbyChat: () => () => {},
    onNameCompanion: () => () => {},
    nameCompanion: async (name) => ({ name: cleanName(name) ?? DEFAULT_COMPANION_NAME }),
    mewbyFacts: async () => null,
    chats: async () => [],
    chat: async () => ({ error: 'Saved chats work in the Mewby app, not in this preview.', gone: true }),
    saveChat: async () => ({ error: 'Saved chats work in the Mewby app, not in this preview.' }),
    deleteChat: async () => ({ ok: true }),
    takeFocus: () => {},
    onLayout: (cb) => {
      listeners.layout.add(cb);
      return () => listeners.layout.delete(cb);
    },
    onStatus: (cb) => {
      listeners.status.add(cb);
      return () => listeners.status.delete(cb);
    },
    onFocus: () => () => {},
    onQuitting: () => () => {},
    readyToQuit: () => {},
  };
}

/** The desktop app's bridge, or the stand-in when previewed in a browser. */
export const bridge: FloatBridge = window.tabsFloat ?? previewBridge();

/** A bridge answer, or its problem thrown as the chat panel expects one (a status of 404 when it's gone). */
function chatAnswer<T>(res: T | ChatProblem): T {
  if (res && typeof res === 'object' && !Array.isArray(res) && 'error' in res) throw Object.assign(new Error(res.error), { status: res.gone ? 404 : 0 });
  return res as T;
}

/** A page tab's saved chats: the page's own, kept with it in the binder (see src/lib/chats.ts and ChatPanel). */
export const cardChats: ChatHistory = {
  list: async (pageId) => chatAnswer(await bridge.chats(pageId)),
  load: async (id) => chatAnswer(await bridge.chat(id)),
  save: async (id, pageId, turns) => chatAnswer(await bridge.saveChat(id, pageId, turns)),
  remove: async (id) => void chatAnswer(await bridge.deleteChat(id)),
};
