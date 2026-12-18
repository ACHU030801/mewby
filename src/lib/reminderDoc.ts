/*
 * Reminders as they sit in a document: a `reminder` chip on a line, with the reminder's id, time and repeat. The
 * server reads a page's chips each time it is saved, and the quick note sends its notes' chips the same way; the
 * reminders table then holds what the chip can't: done, snoozed, and when it last alerted. When the table changes
 * from elsewhere (Done in a notification, a new time in the Reminders view), the document is brought in line with
 * a few corrections, made here on its JSON. Plain TypeScript the server runs as it is.
 */
import { toRepeat, type Repeat } from './repeat.ts';

export interface DocNode {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: DocNode[];
  text?: string;
  marks?: unknown[];
}

/** A reminder chip in a document, and the line it is on. */
export interface Chip {
  id: string;
  at: number;
  repeat: Repeat;
  /** The line's text without the chip, for the notification and the Reminders view. */
  text: string;
  /** Whether the task the chip is in is ticked; null when it isn't in a task. */
  checked: boolean | null;
}

/** A change to make to a chip, or to the task it is in, so the document says what the reminders table does. */
export interface Correction {
  id: string;
  remove?: boolean;
  at?: number;
  repeat?: Repeat;
  checked?: boolean;
}

export const REMINDER = 'reminder';

const isNode = (n: unknown): n is DocNode => !!n && typeof n === 'object';

/** The words of a line, leaving out the reminder chip itself. */
export function lineText(block: DocNode): string {
  const parts: string[] = [];
  const walk = (n: DocNode) => {
    if (n.type === REMINDER) return;
    if (typeof n.text === 'string') parts.push(n.text);
    else if (n.type === 'status' && typeof n.attrs?.text === 'string') parts.push(n.attrs.text);
    else if (typeof n.attrs?.label === 'string') parts.push(n.attrs.label);
    else if (n.type === 'hardBreak') parts.push(' ');
    n.content?.forEach((c) => isNode(c) && walk(c));
  };
  walk(block);
  return parts.join('').replace(/\s+/g, ' ').trim().slice(0, 300);
}

/** Every reminder chip in a document, in order; a second chip with the same id is left out. */
export function chipsIn(doc: unknown): Chip[] {
  const out: Chip[] = [];
  const seen = new Set<string>();
  const walk = (n: DocNode, parent: DocNode | null, task: DocNode | null) => {
    if (n.type === REMINDER) {
      const id = typeof n.attrs?.id === 'string' ? n.attrs.id : '';
      const at = Number(n.attrs?.at);
      if (!id || seen.has(id) || !Number.isFinite(at)) return;
      seen.add(id);
      out.push({ id, at, repeat: toRepeat(n.attrs?.repeat), text: parent ? lineText(parent) : '', checked: task ? Boolean(task.attrs?.checked) : null });
      return;
    }
    const nextTask = n.type === 'taskItem' ? n : task;
    n.content?.forEach((c) => isNode(c) && walk(c, n, nextTask));
  };
  if (isNode(doc)) walk(doc, null, null);
  return out;
}

/**
 * The document with the corrections made, and whether anything changed. A tick or untick goes on the task the
 * chip is in (the nearest one, not a task further out holding a list with it).
 */
export function applyCorrections<T>(doc: T, corrections: Correction[]): { doc: T; changed: boolean } {
  if (!isNode(doc) || !corrections.length) return { doc, changed: false };
  const byId = new Map(corrections.map((c) => [c.id, c]));
  let changed = false;
  type Task = { checked?: boolean };
  const walk = (n: DocNode, task: Task | null): DocNode | null => {
    if (n.type === REMINDER) {
      const c = byId.get(String(n.attrs?.id ?? ''));
      if (!c) return n;
      if (c.remove) {
        changed = true;
        return null;
      }
      if (c.checked !== undefined && task) task.checked = c.checked;
      const attrs = { ...n.attrs };
      if (c.at !== undefined && attrs.at !== c.at) attrs.at = c.at;
      if (c.repeat !== undefined && attrs.repeat !== c.repeat) attrs.repeat = c.repeat;
      if (attrs.at === n.attrs?.at && attrs.repeat === n.attrs?.repeat) return n;
      changed = true;
      return { ...n, attrs };
    }
    if (!n.content) return n;
    const own: Task | null = n.type === 'taskItem' ? {} : task;
    let kids = false;
    const content: DocNode[] = [];
    for (const child of n.content) {
      if (!isNode(child)) {
        content.push(child);
        continue;
      }
      const next = walk(child, own);
      if (next !== child) kids = true;
      if (next) content.push(next);
    }
    let out: DocNode = kids ? { ...n, content } : n;
    if (n.type === 'taskItem' && own?.checked !== undefined && Boolean(n.attrs?.checked) !== own.checked) {
      changed = true;
      out = { ...out, attrs: { ...out.attrs, checked: own.checked } };
    }
    return out;
  };
  const next = walk(doc, null);
  return { doc: (next ?? doc) as T, changed };
}

/** A copy of the document whose chips have new ids, for a copy of a page: its reminders are its own. */
export function renewChipIds<T>(doc: T, newId: () => string): T {
  if (!isNode(doc)) return doc;
  const walk = (n: DocNode): DocNode => {
    if (n.type === REMINDER) return { ...n, attrs: { ...n.attrs, id: newId() } };
    return n.content ? { ...n, content: n.content.map((c) => (isNode(c) ? walk(c) : c)) } : n;
  };
  return walk(doc) as T;
}
