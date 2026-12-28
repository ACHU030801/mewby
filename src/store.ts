import { create } from 'zustand';
import { api, type NodeKind, type TabColor, type TreeNode } from './lib/api';
import { navigate, openNode, routeFor, type Route } from './lib/router';
import { DEFAULT_AVATAR, canonicalCompanion } from '../floating/avatars';
import { readNames, withName, type CompanionNames } from './lib/companionNames';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export interface Toast {
  id: number;
  message: string;
  tone?: 'default' | 'error';
  action?: { label: string; run: () => void };
}

const LS = {
  expanded: 'tabs.expanded',
  sidebar: 'tabs.sidebar',
  recent: 'tabs.recent',
  companion: 'tabs.companion',
  companionNames: 'tabs.companionNames',
  remindersPanel: 'tabs.remindersPanel',
};

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
const writeLS = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: non-essential */
  }
};

export const TAB_COLORS: { key: TabColor; label: string }[] = [
  { key: 'tomato', label: 'Tomato' },
  { key: 'marigold', label: 'Marigold' },
  { key: 'jade', label: 'Jade' },
  { key: 'cobalt', label: 'Cobalt' },
  { key: 'plum', label: 'Plum' },
  { key: 'slate', label: 'Slate' },
];

interface State {
  tree: TreeNode[];
  treeStatus: 'loading' | 'ready' | 'error';
  treeError: string | null;
  expanded: Record<string, boolean>;
  saveState: SaveState;
  saveError: string | null;
  renamingId: string | null;
  searchOpen: boolean;
  sidebar: { width: number; collapsed: boolean; mobileOpen: boolean };
  toasts: Toast[];
  recent: string[];
  typing: boolean;
  /** The companion in the sidebar and the quick-note bubble, shared through the server; kept here to show at once. */
  companion: string;
  /** The names given to companions (see lib/companionNames.ts), shared the same way. */
  companionNames: CompanionNames;
  /** The Reminders panel on the right of the binder, open or not; kept between visits. */
  remindersOpen: boolean;
  /** When the reminder composer was last asked to take the keyboard (0: never). */
  composerCall: number;
  /** Counts the companion's cheers: each one, a reminder coming due, is a hop. */
  cheers: number;

  loadTree: () => Promise<void>;
  loadCompanion: () => Promise<void>;
  setCompanion: (id: string) => Promise<void>;
  /** Names a companion, or gives it back its own name (Mewby) with null. */
  nameCompanion: (id: string, name: string | null) => Promise<void>;
  patchLocal: (id: string, patch: Partial<TreeNode>) => void;
  createNode: (kind: NodeKind, parentId: string | null, opts?: { title?: string; open?: boolean; rename?: boolean }) => Promise<TreeNode | null>;
  renameNode: (id: string, title: string) => Promise<void>;
  setColor: (id: string, color: TabColor) => Promise<void>;
  setIcon: (id: string, icon: string | null) => Promise<void>;
  toggleStar: (id: string) => Promise<void>;
  duplicate: (id: string) => Promise<void>;
  moveNode: (id: string, parentId: string | null, position: number) => Promise<void>;
  trashNode: (id: string) => Promise<void>;
  setExpanded: (id: string, open: boolean) => void;
  revealPath: (id: string) => void;
  setRenaming: (id: string | null) => void;
  setSearchOpen: (open: boolean) => void;
  setSidebar: (patch: Partial<State['sidebar']>) => void;
  setSaveState: (state: SaveState, error?: string | null) => void;
  pushRecent: (id: string) => void;
  toast: (t: Omit<Toast, 'id'>) => void;
  dismissToast: (id: number) => void;
  setTyping: (typing: boolean) => void;
  setRemindersOpen: (open: boolean) => void;
  callComposer: () => void;
  cheerCompanion: () => void;
}

let toastSeq = 1;

/** Names being saved just now (nameCompanion): a look at the server meanwhile leaves the names as they are. */
let namesSaving = 0;

export const useStore = create<State>((set, get) => ({
  tree: [],
  treeStatus: 'loading',
  treeError: null,
  expanded: readLS(LS.expanded, {} as Record<string, boolean>),
  saveState: 'idle',
  saveError: null,
  renamingId: null,
  searchOpen: false,
  sidebar: { ...readLS(LS.sidebar, { width: 272, collapsed: false }), mobileOpen: false },
  toasts: [],
  recent: readLS(LS.recent, [] as string[]),
  typing: false,
  companion: readLS<string>(LS.companion, DEFAULT_AVATAR),
  companionNames: readNames(readLS<unknown>(LS.companionNames, {})),
  remindersOpen: readLS<boolean>(LS.remindersPanel, false) === true,
  composerCall: 0,
  cheers: 0,

  loadCompanion: async () => {
    try {
      const { companion, names } = await api.settings();
      if (companion && companion !== get().companion) {
        set({ companion });
        writeLS(LS.companion, companion);
      }
      const given = readNames(names ?? {});
      // A name being saved: what the server says when it's saved wins, not this, which may be from before.
      if (namesSaving === 0 && JSON.stringify(given) !== JSON.stringify(get().companionNames)) {
        set({ companionNames: given });
        writeLS(LS.companionNames, given);
      }
    } catch {
      /* the server isn't reachable: keep showing the last one */
    }
  },

  setCompanion: async (id) => {
    const before = get().companion;
    if (id === before) return;
    set({ companion: id });
    writeLS(LS.companion, id);
    try {
      await api.saveSettings({ companion: id });
    } catch (err) {
      set({ companion: before });
      writeLS(LS.companion, before);
      get().toast({ message: `Couldn’t change your companion. ${(err as Error).message}`, tone: 'error' });
    }
  },

  nameCompanion: async (id, name) => {
    const before = get().companionNames;
    const next = withName(before, id, name);
    if (JSON.stringify(next) === JSON.stringify(before)) return;
    set({ companionNames: next });
    writeLS(LS.companionNames, next);
    namesSaving++;
    try {
      // Laid over the server's latest, so a name given on the quick note's bubble meanwhile isn't lost.
      const latest = readNames((await api.settings()).names ?? {});
      const saved = readNames((await api.saveSettings({ names: JSON.stringify(withName(latest, id, name)) })).names ?? {});
      if (namesSaving === 1) {
        set({ companionNames: saved });
        writeLS(LS.companionNames, saved);
      }
    } catch (err) {
      // Back to what the server has, which is what it was here unless it changed meanwhile.
      const back = withName(get().companionNames, id, before[canonicalCompanion(id)] ?? null);
      set({ companionNames: back });
      writeLS(LS.companionNames, back);
      get().toast({ message: `Couldn’t rename your companion. ${(err as Error).message}`, tone: 'error' });
    } finally {
      namesSaving--;
    }
  },

  loadTree: async () => {
    try {
      const tree = await api.tree();
      set({ tree, treeStatus: 'ready', treeError: null });
    } catch (err) {
      set({ treeStatus: 'error', treeError: (err as Error).message });
    }
  },

  patchLocal: (id, patch) => set((s) => ({ tree: s.tree.map((n) => (n.id === id ? { ...n, ...patch } : n)) })),

  createNode: async (kind, parentId, opts = {}) => {
    try {
      const node = await api.create({ kind, parentId, title: opts.title ?? '', color: kind === 'folder' ? nextColor(get().tree) : null });
      const { content: _c, fullWidth: _f, wordCount: _w, ...treeNode } = node;
      set((s) => ({ tree: [...s.tree, treeNode] }));
      if (parentId) get().setExpanded(parentId, true);
      if (opts.rename) set({ renamingId: node.id });
      if (opts.open !== false) openNode(node);
      return treeNode;
    } catch (err) {
      get().toast({ message: (err as Error).message, tone: 'error' });
      return null;
    }
  },

  renameNode: async (id, title) => {
    get().patchLocal(id, { title, updatedAt: Date.now() });
    try {
      await api.update(id, { title });
    } catch (err) {
      get().toast({ message: `Couldn’t rename: ${(err as Error).message}`, tone: 'error' });
    }
  },

  setColor: async (id, color) => {
    get().patchLocal(id, { color });
    try {
      await api.update(id, { color });
    } catch (err) {
      get().toast({ message: (err as Error).message, tone: 'error' });
    }
  },

  setIcon: async (id, icon) => {
    get().patchLocal(id, { icon });
    try {
      await api.update(id, { icon });
    } catch (err) {
      get().toast({ message: (err as Error).message, tone: 'error' });
    }
  },

  toggleStar: async (id) => {
    const node = get().tree.find((n) => n.id === id);
    if (!node) return;
    const starred = !node.starred;
    get().patchLocal(id, { starred });
    try {
      await api.update(id, { starred });
    } catch (err) {
      get().patchLocal(id, { starred: !starred });
      get().toast({ message: (err as Error).message, tone: 'error' });
    }
  },

  duplicate: async (id) => {
    try {
      const copy = await api.duplicate(id);
      await get().loadTree();
      openNode(copy);
    } catch (err) {
      get().toast({ message: (err as Error).message, tone: 'error' });
    }
  },

  moveNode: async (id, parentId, position) => {
    const before = get().tree.find((n) => n.id === id);
    if (!before) return;
    get().patchLocal(id, { parentId, position });
    if (parentId) get().setExpanded(parentId, true);
    try {
      await api.move(id, parentId, position);
    } catch (err) {
      get().patchLocal(id, { parentId: before.parentId, position: before.position });
      get().toast({ message: (err as Error).message, tone: 'error' });
    }
  },

  trashNode: async (id) => {
    const node = get().tree.find((n) => n.id === id);
    if (!node) return;
    try {
      const { trashed } = await api.trash(id);
      const gone = new Set(trashed);
      set((s) => ({ tree: s.tree.filter((n) => !gone.has(n.id)), recent: s.recent.filter((r) => !gone.has(r)) }));
      const hash = location.hash;
      if (trashed.some((t) => hash.endsWith(t))) {
        navigate(node.parentId ? openTarget(get().tree, node.parentId) : { name: 'home' });
      }
      get().toast({
        message: `“${node.title || 'Untitled'}” moved to Trash`,
        action: {
          label: 'Undo',
          run: async () => {
            await api.restore(id);
            await get().loadTree();
            openNode(node);
          },
        },
      });
    } catch (err) {
      get().toast({ message: (err as Error).message, tone: 'error' });
    }
  },

  setExpanded: (id, open) => {
    const expanded = { ...get().expanded, [id]: open };
    if (!open) delete expanded[id];
    writeLS(LS.expanded, expanded);
    set({ expanded });
  },

  revealPath: (id) => {
    const chain = ancestors(get().tree, id);
    if (!chain.length) return;
    const expanded = { ...get().expanded };
    let changed = false;
    for (const a of chain) {
      if (!expanded[a.id]) {
        expanded[a.id] = true;
        changed = true;
      }
    }
    if (changed) {
      writeLS(LS.expanded, expanded);
      set({ expanded });
    }
  },

  setRenaming: (renamingId) => set({ renamingId }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  setSidebar: (patch) => {
    const sidebar = { ...get().sidebar, ...patch };
    writeLS(LS.sidebar, { width: sidebar.width, collapsed: sidebar.collapsed });
    set({ sidebar });
  },
  setSaveState: (saveState, saveError = null) => set({ saveState, saveError }),
  pushRecent: (id) => {
    const recent = [id, ...get().recent.filter((r) => r !== id)].slice(0, 12);
    writeLS(LS.recent, recent);
    set({ recent });
  },
  toast: (t) => {
    const id = toastSeq++;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { ...t, id }] }));
    setTimeout(() => get().dismissToast(id), t.action ? 7000 : 4500);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setTyping: (typing) => {
    if (get().typing !== typing) set({ typing });
  },
  setRemindersOpen: (open) => {
    set({ remindersOpen: open });
    writeLS(LS.remindersPanel, open);
  },
  callComposer: () => set({ composerCall: Date.now() }),
  cheerCompanion: () => set((s) => ({ cheers: s.cheers + 1 })),
}));

/* ---------- tree helpers ---------- */

export function childrenOf(tree: TreeNode[], parentId: string | null): TreeNode[] {
  return tree
    .filter((n) => n.parentId === parentId)
    .sort((a, b) => (a.kind === b.kind || parentId !== null ? 0 : a.kind === 'folder' ? -1 : 1) || a.position - b.position);
}

/** Ancestors of a node, from the top of the binder down to its parent. */
export function ancestors(tree: TreeNode[], id: string): TreeNode[] {
  const byId = new Map(tree.map((n) => [n.id, n]));
  const chain: TreeNode[] = [];
  let current = byId.get(id)?.parentId ?? null;
  let guard = 0;
  while (current && guard++ < 100) {
    const node = byId.get(current);
    if (!node) break;
    chain.unshift(node);
    current = node.parentId;
  }
  return chain;
}

/** The divider a node files under: its nearest coloured folder, itself included. */
export function tabFor(tree: TreeNode[], id: string): TreeNode | null {
  const self = tree.find((n) => n.id === id);
  const chain = [...ancestors(tree, id)].reverse();
  if (self?.kind === 'folder') chain.unshift(self);
  return chain.find((n) => n.kind === 'folder') ?? null;
}

export function colorOf(tree: TreeNode[], id: string): TabColor {
  return tabFor(tree, id)?.color ?? 'slate';
}

function openTarget(tree: TreeNode[], id: string): Route {
  const n = tree.find((x) => x.id === id);
  return n ? routeFor(n) : { name: 'home' };
}

function nextColor(tree: TreeNode[]): TabColor {
  const order: TabColor[] = ['cobalt', 'tomato', 'jade', 'plum', 'marigold', 'slate'];
  const used = tree.filter((n) => n.kind === 'folder' && !n.parentId).map((n) => n.color);
  return order.find((c) => !used.includes(c)) ?? order[used.length % order.length];
}

export function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const min = Math.round(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  const day = Math.round(hr / 24);
  if (day === 1) return 'yesterday';
  if (day < 7) return `${day} days ago`;
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: day > 300 ? 'numeric' : undefined });
}
