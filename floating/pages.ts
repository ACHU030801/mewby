import { useSyncExternalStore } from 'react';
import type { PageSource } from '../src/editor/extensions/PageMention';
import { bridge, type FloatPage, type FloatTarget } from './bridge';

// The binder's pages as the desktop app last saw them, newest first, for @ links in the quick note.
let pages: FloatPage[] = [];
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function setPages(targets: FloatTarget[] | undefined) {
  pages = (Array.isArray(targets) ? targets : []).filter((t) => t.kind === 'page').sort((a, b) => b.updatedAt - a.updatedAt);
  listeners.forEach((l) => l());
}

export const quickPages: PageSource = {
  usePage: (id) => useSyncExternalStore(subscribe, () => pages.find((p) => p.id === id)),
  search: (query) => {
    const q = query.toLowerCase();
    return pages.filter((p) => (p.title || 'untitled').toLowerCase().includes(q)).slice(0, 8);
  },
  // A link in a quick note opens the page in the binder.
  open: (id) => bridge.openBinder(id),
};
