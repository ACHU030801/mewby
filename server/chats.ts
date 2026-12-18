// Saved chats: each conversation with Claude about a page, kept with the page. Deleting the page for good deletes
// its chats too (the foreign key cascades); a page in the trash keeps them, for when it comes back.
import { db } from './db.ts';

db.exec(`
  CREATE TABLE IF NOT EXISTS chats (
    id          TEXT PRIMARY KEY,
    page_id     TEXT NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
    title       TEXT NOT NULL DEFAULT '',
    turns       TEXT NOT NULL,
    questions   INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS chats_page ON chats(page_id, updated_at DESC);
`);
// The context sources attached to a chat (see context.ts), added after chats were first kept.
if (!(db.prepare('PRAGMA table_info(chats)').all() as { name: string }[]).some((c) => c.name === 'sources')) db.exec('ALTER TABLE chats ADD COLUMN sources TEXT');

/** One thing said in a chat, as the chat panel keeps it (see ChatTurn in src/lib/chats.ts). */
export interface SavedTurn {
  id: string;
  who: 'you' | 'claude';
  text: string;
  nodes?: unknown[];
  stopped?: boolean;
  /** What Claude looked at in the chat's sources while answering. */
  steps?: { kind: string; label: string }[];
}

export interface ChatSummary {
  id: string;
  pageId: string;
  title: string;
  /** How many questions were asked in it. */
  questions: number;
  /** The context sources attached to it (ids). */
  sources: string[];
  createdAt: number;
  updatedAt: number;
}

export interface SavedChat extends ChatSummary {
  turns: SavedTurn[];
}

interface ChatRow {
  id: string;
  page_id: string;
  title: string;
  questions: number;
  sources: string | null;
  created_at: number;
  updated_at: number;
  turns?: string;
}

export const CHAT_ID = /^[\w-]{1,64}$/;
const MAX_TURNS = 600;
const MAX_TEXT = 200_000;
const MAX_SOURCES = 12;
/** Past this a chat is too long to keep; a new one can be started. */
export const MAX_CHAT_BYTES = 8 * 1024 * 1024;

const toSummary = (r: ChatRow): ChatSummary => ({
  id: r.id,
  pageId: r.page_id,
  title: r.title,
  questions: r.questions,
  sources: readSources(JSON.parse(r.sources ?? '[]')) ?? [],
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** The turns of a chat as sent, or null when they aren't a conversation. Only what the panel needs is kept. */
export function readTurns(value: unknown): SavedTurn[] | null {
  if (!Array.isArray(value) || !value.length || value.length > MAX_TURNS) return null;
  const out: SavedTurn[] = [];
  for (const t of value) {
    if (!t || typeof t !== 'object') return null;
    const { id, who, text, nodes, stopped, steps } = t as Record<string, unknown>;
    if (typeof id !== 'string' || !CHAT_ID.test(id)) return null;
    if (who !== 'you' && who !== 'claude') return null;
    if (typeof text !== 'string' || text.length > MAX_TEXT) return null;
    if (nodes !== undefined && !Array.isArray(nodes)) return null;
    const kept = Array.isArray(steps)
      ? steps
          .filter((s): s is { kind: string; label: string } => !!s && typeof s.kind === 'string' && typeof s.label === 'string')
          .slice(0, 200)
          .map((s) => ({ kind: s.kind.slice(0, 20), label: s.label.slice(0, 300) }))
      : [];
    out.push({ id, who, text, ...(nodes ? { nodes } : {}), ...(stopped === true ? { stopped: true } : {}), ...(kept.length ? { steps: kept } : {}) });
  }
  return out;
}

/** A chat's attached sources as sent: ids, or null when they aren't. Left out, they are none. */
export function readSources(value: unknown): string[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_SOURCES || value.some((v) => typeof v !== 'string' || !CHAT_ID.test(v))) return null;
  return [...new Set(value as string[])];
}

/** A chat's name: its first question, on one line and cut to a readable length. */
export function chatTitle(turns: SavedTurn[]): string {
  const first = turns.find((t) => t.who === 'you')?.text.replace(/\s+/g, ' ').trim() ?? '';
  return first.length > 80 ? `${first.slice(0, 79).trimEnd()}…` : first;
}

/** A page's chats, the latest first. */
export function listChats(pageId: string): ChatSummary[] {
  const rows = db
    .prepare('SELECT id, page_id, title, questions, sources, created_at, updated_at FROM chats WHERE page_id = ? ORDER BY updated_at DESC LIMIT 200')
    .all(pageId) as unknown as ChatRow[];
  return rows.map(toSummary);
}

export function getChat(id: string): SavedChat | null {
  const row = db.prepare('SELECT * FROM chats WHERE id = ?').get(id) as unknown as ChatRow | undefined;
  if (!row) return null;
  return { ...toSummary(row), turns: JSON.parse(row.turns ?? '[]') as SavedTurn[] };
}

/** The page a chat already belongs to, if it was saved before. */
export function chatPage(id: string): string | null {
  const row = db.prepare('SELECT page_id FROM chats WHERE id = ?').get(id) as { page_id: string } | undefined;
  return row?.page_id ?? null;
}

/** Saves a chat as it now stands, new or carried on. `json` is its turns, already turned to text. */
/** `sources` null keeps those it had (a window that doesn't attach sources, such as the quick note, carrying on a chat). */
export function saveChat(id: string, pageId: string, turns: SavedTurn[], json: string, sources: string[] | null = null): ChatSummary {
  const now = Date.now();
  const questions = turns.filter((t) => t.who === 'you').length;
  db.prepare(
    `INSERT INTO chats (id, page_id, title, turns, questions, sources, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET title = excluded.title, turns = excluded.turns, questions = excluded.questions, sources = COALESCE(excluded.sources, chats.sources), updated_at = excluded.updated_at`,
  ).run(id, pageId, chatTitle(turns), json, questions, sources ? JSON.stringify(sources) : null, now, now);
  return toSummary(db.prepare('SELECT id, page_id, title, questions, sources, created_at, updated_at FROM chats WHERE id = ?').get(id) as unknown as ChatRow);
}

export function deleteChat(id: string): boolean {
  return db.prepare('DELETE FROM chats WHERE id = ?').run(id).changes > 0;
}
