// Reminders: a time to be reminded of a line in a page or quick note, or of something on its own. The chip in the
// document holds the reminder's id, time and repeat (see src/lib/reminderDoc.ts); this table holds the rest (done,
// snoozed, when it last alerted) and is what the Mewby app asks every few seconds for reminders that are due.
import { randomUUID } from 'node:crypto';
import { db, getNode, updateNode } from './db.ts';
import { applyCorrections, chipsIn, type Chip, type Correction } from '../src/lib/reminderDoc.ts';
import { nextOccurrence, toRepeat, type Repeat } from '../src/lib/repeat.ts';

db.exec(`
  CREATE TABLE IF NOT EXISTS reminders (
    id            TEXT PRIMARY KEY,
    text          TEXT NOT NULL DEFAULT '',
    due_at        INTEGER NOT NULL,
    repeat        TEXT NOT NULL DEFAULT 'none',
    -- Where its chip is: a page in the binder, or a note still being written in the quick note. Neither for one
    -- added in the Reminders view.
    page_id       TEXT,
    note_id       TEXT,
    note_title    TEXT NOT NULL DEFAULT '',
    -- The chip as last read, to tell a change made in the document from one made here.
    chip_at       INTEGER,
    chip_repeat   TEXT,
    chip_checked  INTEGER,
    done_at       INTEGER,
    snoozed_until INTEGER,
    -- The alert time it last alerted for, so it alerts once for each.
    notified_for  INTEGER,
    created_at    INTEGER NOT NULL,
    updated_at    INTEGER NOT NULL,
    deleted_at    INTEGER,
    -- 'chip' when its chip went from the document (it comes back with the chip), 'user' when deleted here.
    deleted_by    TEXT
  );
  CREATE INDEX IF NOT EXISTS reminders_page ON reminders(page_id);
  CREATE INDEX IF NOT EXISTS reminders_note ON reminders(note_id);
`);

interface Row {
  id: string;
  text: string;
  due_at: number;
  repeat: string;
  page_id: string | null;
  note_id: string | null;
  note_title: string;
  chip_at: number | null;
  chip_repeat: string | null;
  chip_checked: number | null;
  done_at: number | null;
  snoozed_until: number | null;
  notified_for: number | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
  deleted_by: string | null;
  page_title?: string | null;
  page_icon?: string | null;
}

export interface Reminder {
  id: string;
  text: string;
  dueAt: number;
  repeat: Repeat;
  pageId: string | null;
  noteId: string | null;
  /** The page's or note's title, '' for a reminder on its own. */
  sourceTitle: string;
  sourceIcon: string | null;
  doneAt: number | null;
  snoozedUntil: number | null;
  /** When it alerts: the snooze when there is one, else its time. */
  alertAt: number;
  createdAt: number;
  updatedAt: number;
}

export type Source = { pageId: string; noteId?: undefined } | { noteId: string; title: string; pageId?: undefined };

const DAY = 86_400_000;
/** Done reminders stay in the list this long. */
const KEEP_DONE = 30 * DAY;

/** Changes with every change to a reminder, so the app and the quick note can tell when to look again. */
const boot = Date.now().toString(36);
let changes = 0;
const touch = () => {
  changes++;
};
export const stamp = () => `${boot}.${changes}`;

const alertOf = (r: Row) => r.snoozed_until ?? r.due_at;

function toReminder(r: Row): Reminder {
  return {
    id: r.id,
    text: r.text,
    dueAt: r.due_at,
    repeat: toRepeat(r.repeat),
    pageId: r.page_id,
    noteId: r.note_id,
    sourceTitle: r.page_id ? r.page_title || 'Untitled' : r.note_id ? r.note_title || 'Quick note' : '',
    sourceIcon: r.page_icon ?? null,
    doneAt: r.done_at,
    snoozedUntil: r.snoozed_until,
    alertAt: alertOf(r),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// A reminder shows while it isn't deleted and its page isn't in the trash or gone.
const VISIBLE = `r.deleted_at IS NULL AND (r.page_id IS NULL OR (n.id IS NOT NULL AND n.deleted_at IS NULL))`;
const SELECT = `SELECT r.*, n.title AS page_title, n.icon AS page_icon FROM reminders r LEFT JOIN nodes n ON n.id = r.page_id`;

const getRow = (id: string) => db.prepare('SELECT * FROM reminders WHERE id = ?').get(id) as unknown as Row | undefined;

export function getReminder(id: string): Reminder | null {
  const row = db.prepare(`${SELECT} WHERE r.id = ? AND ${VISIBLE}`).get(id) as unknown as Row | undefined;
  return row ? toReminder(row) : null;
}

/** Every reminder still to come or overdue, and those done in the last month. */
export function listReminders(now = Date.now()): Reminder[] {
  const rows = db
    .prepare(`${SELECT} WHERE ${VISIBLE} AND (r.done_at IS NULL OR r.done_at > ?) ORDER BY COALESCE(r.snoozed_until, r.due_at), r.created_at`)
    .all(now - KEEP_DONE) as unknown as Row[];
  return rows.map(toReminder);
}

/** Reminders whose time has come and that haven't alerted for it yet. */
export function dueReminders(now = Date.now()): Reminder[] {
  const rows = db
    .prepare(
      `${SELECT} WHERE ${VISIBLE} AND r.done_at IS NULL AND COALESCE(r.snoozed_until, r.due_at) <= ?
       AND (r.notified_for IS NULL OR r.notified_for != COALESCE(r.snoozed_until, r.due_at))
       ORDER BY COALESCE(r.snoozed_until, r.due_at)`,
    )
    .all(now) as unknown as Row[];
  return rows.map(toReminder);
}

/** How many are overdue and not done: the count on the companion and in the sidebar. */
export function openCount(now = Date.now()): number {
  const row = db.prepare(`SELECT COUNT(*) AS c FROM reminders r LEFT JOIN nodes n ON n.id = r.page_id WHERE ${VISIBLE} AND r.done_at IS NULL AND COALESCE(r.snoozed_until, r.due_at) <= ?`).get(now) as {
    c: number;
  };
  return row.c;
}

export function markNotified(id: string, alertAt: number) {
  db.prepare('UPDATE reminders SET notified_for = ? WHERE id = ?').run(alertAt, id);
}

/* ---------------- reading chips from documents ---------------- */

const sameSource = (row: Row, source: Source) => (source.pageId ? row.page_id === source.pageId : row.note_id === source.noteId);
const pageAlive = (id: string) => {
  const n = getNode(id);
  return !!n && n.deletedAt == null;
};

/** Moves a reminder on: one that repeats to its next time, one that doesn't to done. */
function completed(row: Row, now: number): Partial<Row> {
  const repeat = toRepeat(row.repeat);
  const next = nextOccurrence(row.due_at, repeat, now);
  if (next != null) return { due_at: next, snoozed_until: null, notified_for: null, done_at: null };
  return { done_at: row.done_at ?? now, snoozed_until: null };
}

function write(id: string, patch: Partial<Row>, now = Date.now()) {
  const keys = Object.keys(patch).filter((k) => k !== 'id');
  if (!keys.length) return;
  db.prepare(`UPDATE reminders SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ?`).run(
    ...keys.map((k) => (patch as Record<string, string | number | null>)[k] ?? null),
    now,
    id,
  );
  touch();
}

/**
 * Brings the reminders of a page or quick note in line with the chips in it: a new chip is a new reminder, a chip
 * given a new time or repeat moves its reminder (and opens it again), ticking the task it is in does it, and a chip
 * gone from the document takes its reminder with it, until it comes back (Undo, say).
 */
export function syncChips(source: Source, chips: Chip[], fallbackText = '', now = Date.now()) {
  const seen = new Set<string>();
  db.exec('BEGIN');
  try {
    for (const chip of chips) {
      let row = getRow(chip.id);
      if (row && !sameSource(row, source)) {
        // The same chip somewhere else. A quick note filed as a page takes its reminders along; otherwise the one
        // already in a live page keeps it.
        const held = row.deleted_at == null && (row.page_id ? pageAlive(row.page_id) : !!row.note_id);
        const filed = !!source.pageId && !!row.note_id;
        if (held && !filed) continue;
        write(row.id, { page_id: source.pageId ?? null, note_id: source.noteId ?? null, note_title: source.noteId ? source.title : '', deleted_at: null, deleted_by: null }, now);
        row = getRow(chip.id)!;
      }
      seen.add(chip.id);
      const text = chip.text || fallbackText || 'Reminder';
      if (!row) {
        const done = chip.checked && chip.repeat === 'none' ? now : null;
        db.prepare(
          `INSERT INTO reminders (id, text, due_at, repeat, page_id, note_id, note_title, chip_at, chip_repeat, chip_checked, done_at, notified_for, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          chip.id,
          text,
          chip.at,
          chip.repeat,
          source.pageId ?? null,
          source.noteId ?? null,
          source.noteId ? source.title : '',
          chip.at,
          chip.repeat,
          chip.checked == null ? null : chip.checked ? 1 : 0,
          done,
          // A reminder made for a time already gone shows as overdue without alerting.
          chip.at <= now - 60_000 ? chip.at : null,
          now,
          now,
        );
        touch();
        continue;
      }
      if (row.deleted_at != null && row.deleted_by === 'user') continue;
      const patch: Partial<Row> = {};
      if (row.deleted_at != null) Object.assign(patch, { deleted_at: null, deleted_by: null });
      if (row.text !== text) patch.text = text;
      if (source.noteId && row.note_title !== source.title) patch.note_title = source.title;
      let current: Row = row;
      if (chip.at !== row.chip_at || chip.repeat !== row.chip_repeat) {
        Object.assign(patch, { chip_at: chip.at, chip_repeat: chip.repeat });
        // Changed in the document, not just brought in line with a change made here: the chip's time wins.
        if (chip.at !== row.due_at || chip.repeat !== toRepeat(row.repeat)) {
          Object.assign(patch, { due_at: chip.at, repeat: chip.repeat, done_at: null, snoozed_until: null, notified_for: chip.at <= now - 60_000 ? chip.at : null });
        }
        current = { ...row, ...patch } as Row;
      }
      const was = row.chip_checked == null ? null : row.chip_checked === 1;
      if (chip.checked !== was) {
        patch.chip_checked = chip.checked == null ? null : chip.checked ? 1 : 0;
        if (chip.checked && was === false) Object.assign(patch, completed(current, now));
        // Unticked: open again, without alerting again for a time already gone.
        else if (chip.checked === false && was === true && toRepeat(current.repeat) === 'none' && current.done_at != null) {
          Object.assign(patch, { done_at: null, notified_for: alertOf(current) <= now ? alertOf(current) : null });
        }
      }
      write(row.id, patch, now);
    }
    const where = source.pageId ? 'page_id = ?' : 'note_id = ?';
    const gone = (db.prepare(`SELECT id FROM reminders WHERE ${where} AND deleted_at IS NULL`).all(source.pageId ?? source.noteId) as { id: string }[]).filter((r) => !seen.has(r.id));
    for (const { id } of gone) write(id, { deleted_at: now, deleted_by: 'chip' }, now);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

/** What to change in a document's chips so they say what the table does (see Correction). */
export function correctionsFor(source: Source, chips: Chip[]): Correction[] {
  const out: Correction[] = [];
  for (const chip of chips) {
    const row = getRow(chip.id);
    if (!row || !sameSource(row, source)) continue;
    if (row.deleted_at != null) {
      if (row.deleted_by === 'user') out.push({ id: chip.id, remove: true });
      continue;
    }
    const c: Correction = { id: chip.id };
    const repeat = toRepeat(row.repeat);
    if (row.due_at !== chip.at || repeat !== chip.repeat) Object.assign(c, { at: row.due_at, repeat });
    if (chip.checked != null) {
      const done = repeat === 'none' && row.done_at != null;
      if (chip.checked !== done) c.checked = done;
    }
    if (Object.keys(c).length > 1) out.push(c);
  }
  return out;
}

/** Reads a page's chips after a save. */
export function syncPage(pageId: string) {
  const node = getNode(pageId);
  if (!node || node.kind !== 'page') return;
  syncChips({ pageId }, chipsIn(node.content), node.title);
}

/** Makes a page's chips say what the table does, after a change made here, and saves the page if they didn't. */
function settlePage(pageId: string) {
  const node = getNode(pageId);
  if (!node || node.kind !== 'page' || !node.content) return;
  const source = { pageId };
  const fixes = correctionsFor(source, chipsIn(node.content));
  if (!fixes.length) return;
  const { doc, changed } = applyCorrections(node.content, fixes);
  if (!changed) return;
  updateNode(pageId, { content: doc });
  syncChips(source, chipsIn(doc), node.title);
}

/** The quick note's notes with chips, all of them: a note not among them has none (closed, or filed). */
export function syncNotes(notes: { id: string; title: string; chips: Chip[] }[]): Record<string, Correction[]> {
  const out: Record<string, Correction[]> = {};
  const listed = new Set<string>();
  for (const note of notes) {
    listed.add(note.id);
    const source: Source = { noteId: note.id, title: note.title };
    syncChips(source, note.chips, note.title || 'Quick note');
    const fixes = correctionsFor(source, note.chips);
    if (fixes.length) out[note.id] = fixes;
  }
  const others = (db.prepare('SELECT DISTINCT note_id FROM reminders WHERE note_id IS NOT NULL AND deleted_at IS NULL').all() as { note_id: string }[]).filter(
    (r) => !listed.has(r.note_id),
  );
  for (const { note_id } of others) syncChips({ noteId: note_id, title: '' }, []);
  return out;
}

/* ---------------- changes made in the Reminders view or a notification ---------------- */

export interface ReminderPatch {
  text?: string;
  dueAt?: number;
  repeat?: Repeat;
  done?: boolean;
  /** A time to alert again, or null to take a snooze off. */
  snoozeUntil?: number | null;
}

export function createReminder(input: { text: string; dueAt: number; repeat?: Repeat }): Reminder {
  const now = Date.now();
  const id = randomUUID();
  db.prepare(
    `INSERT INTO reminders (id, text, due_at, repeat, notified_for, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, input.text.slice(0, 300), input.dueAt, input.repeat ?? 'none', input.dueAt <= now - 60_000 ? input.dueAt : null, now, now);
  touch();
  return getReminder(id)!;
}

export function updateReminder(id: string, input: ReminderPatch, now = Date.now()): Reminder | null {
  const row = getRow(id);
  if (!row || row.deleted_at != null) return null;
  const patch: Partial<Row> = {};
  // Only a reminder on its own has its words here; one on a line takes the line's.
  if (input.text !== undefined && !row.page_id && !row.note_id) patch.text = input.text.slice(0, 300);
  // A new time opens it again and takes off any snooze; a new repeat alone leaves the rest as it is.
  if (input.dueAt !== undefined) {
    Object.assign(patch, { due_at: input.dueAt, done_at: null, snoozed_until: null, notified_for: input.dueAt <= now - 60_000 ? input.dueAt : null });
  }
  if (input.repeat !== undefined) patch.repeat = input.repeat;
  if (input.snoozeUntil !== undefined) Object.assign(patch, { snoozed_until: input.snoozeUntil, notified_for: null });
  if (input.done === true) Object.assign(patch, completed({ ...row, ...patch } as Row, now));
  if (input.done === false) Object.assign(patch, { done_at: null, notified_for: alertOf({ ...row, ...patch } as Row) <= now ? alertOf({ ...row, ...patch } as Row) : null });
  write(id, patch, now);
  if (row.page_id) settlePage(row.page_id);
  return getReminder(id);
}

export function deleteReminder(id: string): boolean {
  const row = getRow(id);
  if (!row) return false;
  write(id, { deleted_at: Date.now(), deleted_by: 'user' });
  if (row.page_id) settlePage(row.page_id);
  return true;
}

/* ---------------- opening a quick note's reminder from the binder ---------------- */

// The binder can't reach the quick note, so it leaves the reminder here and the app picks it up on its next look.
let reveal: { id: string; at: number } | null = null;
export function askReveal(id: string) {
  reveal = { id, at: Date.now() };
}
export function takeReveal(): string | null {
  const r = reveal;
  reveal = null;
  return r && Date.now() - r.at < 30_000 ? r.id : null;
}
