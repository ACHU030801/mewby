import type { JSONContent } from '@tiptap/react';

/*
 * The quick note's tabs, as in a browser: each is a note being written (filed into its folder on Save), or a page,
 * canvas or workbook from the binder, open to carry on writing, drawing or adding up in. They are kept on this Mac, so they are all
 * still there next launch.
 */

export type NoteTab = { id: string; kind: 'note'; folderId: string | null; title: string; content: JSONContent | null };
export type PageTab = { id: string; kind: 'page'; pageId: string; title: string; icon: string | null };
export type CanvasTab = { id: string; kind: 'canvas'; canvasId: string; title: string };
export type WorkbookTab = { id: string; kind: 'workbook'; workbookId: string; title: string };
export type Tab = NoteTab | PageTab | CanvasTab | WorkbookTab;
/** A tab holding something in the binder, saved as it changes: a page, a canvas or a workbook. */
export const binderId = (t: Tab) => (t.kind === 'page' ? t.pageId : t.kind === 'canvas' ? t.canvasId : t.kind === 'workbook' ? t.workbookId : null);
/** `migrated`: made from the single note of an earlier version, before tabs. */
export type TabSet = { tabs: Tab[]; active: string; migrated?: boolean };

const KEY = 'tabs.float.tabs';
const OLD_DRAFT = 'tabs.float.draft';

export const tabId = () =>
  typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `t${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;

export const noteTab = (folderId: string | null, title = '', content: JSONContent | null = null): NoteTab => ({
  id: tabId(),
  kind: 'note',
  folderId,
  title,
  content,
});

const isDoc = (c: unknown): c is JSONContent => !!c && typeof c === 'object' && (c as JSONContent).type === 'doc';
const str = (v: unknown) => (typeof v === 'string' ? v : '');

function cleanTab(raw: unknown): Tab | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  const id = str(t.id) || tabId();
  if (t.kind === 'page') {
    const pageId = str(t.pageId);
    return pageId ? { id, kind: 'page', pageId, title: str(t.title), icon: str(t.icon) || null } : null;
  }
  if (t.kind === 'canvas') {
    const canvasId = str(t.canvasId);
    return canvasId ? { id, kind: 'canvas', canvasId, title: str(t.title) } : null;
  }
  if (t.kind === 'workbook') {
    const workbookId = str(t.workbookId);
    return workbookId ? { id, kind: 'workbook', workbookId, title: str(t.title) } : null;
  }
  if (t.kind === 'note') return { id, kind: 'note', folderId: str(t.folderId) || null, title: str(t.title), content: isDoc(t.content) ? t.content : null };
  return null;
}

export function readTabs(): TabSet {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved && Array.isArray(saved.tabs)) {
      const seen = new Set<string>();
      const tabs = (saved.tabs as unknown[]).map(cleanTab).filter((t): t is Tab => {
        const held = t && binderId(t);
        if (!t || seen.has(t.id) || (held && seen.has(`node:${held}`))) return false;
        seen.add(t.id);
        if (held) seen.add(`node:${held}`);
        return true;
      });
      if (tabs.length) return { tabs, active: tabs.some((t) => t.id === saved.active) ? saved.active : tabs[0].id };
    }
  } catch {
    /* unreadable: start again from the old draft, or a blank note */
  }
  let first = noteTab(null);
  try {
    const d = JSON.parse(localStorage.getItem(OLD_DRAFT) ?? 'null');
    if (d) first = noteTab(null, str(d.title), isDoc(d.content) ? d.content : null);
  } catch {
    /* no draft */
  }
  return { tabs: [first], active: first.id, migrated: true };
}

export function writeTabs(set: TabSet) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ tabs: set.tabs, active: set.active }));
    localStorage.removeItem(OLD_DRAFT);
  } catch {
    /* storage full: the tabs stay for as long as Mewby runs */
  }
}

/** The text of a note's first line, for a tab with no title. A task table reads as "Tasks", not its headings. */
export function firstLine(doc: JSONContent | null | undefined): string {
  const walk = (node: JSONContent): string => {
    if (node.type === 'table' && node.attrs?.kind === 'tasks') return 'Tasks';
    if (node.text) return node.text;
    for (const child of node.content ?? []) {
      const t = walk(child).trim();
      if (t) return t;
    }
    return '';
  };
  return doc ? walk(doc).replace(/\s+/g, ' ').trim() : '';
}

/** Whether a note has anything in it: a title, or any text, image or other block. */
export function noteHasContent(title: string, content: JSONContent | null): boolean {
  if (title.trim()) return true;
  const blocks = content?.content ?? [];
  return blocks.some((b) => b.type !== 'paragraph' || (b.content?.length ?? 0) > 0);
}
