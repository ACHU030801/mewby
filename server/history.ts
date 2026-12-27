// Page history: what a page said before, kept as it is edited, so it can be read again and brought back. Every save
// of a page's content passes here first (PATCH /api/nodes/:id), whoever makes it: the binder, the quick note or the
// import plugin. Deleting the page for good deletes its versions too (the foreign key cascades); a page in the trash
// keeps them, for when it comes back.
import { randomUUID } from 'node:crypto';
import { db, extractText, type FullNode } from './db.ts';

db.exec(`
  CREATE TABLE IF NOT EXISTS page_versions (
    id          TEXT PRIMARY KEY,
    page_id     TEXT NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
    -- When the page was last saved saying this.
    at          INTEGER NOT NULL,
    -- When this copy was kept: the moment the page moved on from it.
    kept_at     INTEGER NOT NULL,
    title       TEXT NOT NULL DEFAULT '',
    content     TEXT NOT NULL,
    -- The page's version (see contentVersion in db.ts) while it said this, to tell a copy already kept.
    version     TEXT NOT NULL,
    word_count  INTEGER NOT NULL DEFAULT 0,
    bytes       INTEGER NOT NULL DEFAULT 0,
    why         TEXT NOT NULL DEFAULT 'edit'
  );
  CREATE INDEX IF NOT EXISTS page_versions_page ON page_versions(page_id, at DESC);
`);

/**
 * Why a version was kept:
 * - `edit`: the page was being written; one is kept when writing starts again after a while, and every ten minutes of it.
 * - `cut`: the save after it took a lot of the page out.
 * - `restore`: an earlier version was brought back over it.
 * - `unseen`: the save after it came from a window that hadn't seen it (the import plugin, a page closing with edits
 *   while another window wrote to it, or two windows changing the same lines).
 */
export type VersionWhy = 'edit' | 'cut' | 'restore' | 'unseen';
const WHYS: readonly string[] = ['edit', 'cut', 'restore', 'unseen'];

export interface VersionSummary {
  id: string;
  /** When the page was last saved saying this. */
  at: number;
  title: string;
  wordCount: number;
  why: VersionWhy;
}

export interface PageVersion extends VersionSummary {
  content: unknown;
}

interface VersionRow {
  id: string;
  at: number;
  kept_at: number;
  title: string;
  word_count: number;
  bytes: number;
  why: string;
  version: string;
  content?: string;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** While a page is being written, a version is kept this often. */
const EVERY = 10 * MINUTE;
/** A save that leaves this share of a page's words, or less, is a big cut: what was there is kept whatever the time. */
const CUT_LEFT = 0.6;
/** Pages shorter than this have no big cuts; taking a line out of a short note is ordinary editing. */
const CUT_FROM = 40;
/** The most versions a page keeps, and the most room they take; the oldest go first. */
const MAX_VERSIONS = 300;
const MAX_BYTES = 64 * 1024 * 1024;
/** However big they are, this many are always kept. */
const ALWAYS_KEPT = 5;

const toSummary = (r: VersionRow): VersionSummary => ({
  id: r.id,
  at: r.at,
  title: r.title,
  wordCount: r.word_count,
  why: (WHYS.includes(r.why) ? r.why : 'edit') as VersionWhy,
});

/** A page with nothing on it: no blocks, or one empty line. There is nothing in it to bring back. */
function isBlank(doc: unknown): boolean {
  const blocks = (doc as { content?: unknown } | null)?.content;
  if (!Array.isArray(blocks) || !blocks.length) return true;
  if (blocks.length > 1) return false;
  const only = blocks[0] as { type?: unknown; content?: unknown[] } | null;
  return only?.type === 'paragraph' && !only.content?.length;
}

const wordsIn = (doc: unknown): number => {
  const text = extractText(doc);
  return text ? text.split(' ').length : 0;
};

/**
 * Called with a page as it stands, just before `next` is saved over its content. Keeps the page as a version when
 * it is worth one (see VersionWhy), and thins out the page's older versions.
 *
 * `unseen`: the save comes from a window that hadn't seen the page as it stands. `asked`: the window asked for it
 * to be kept, and why.
 */
export function keepVersion(page: FullNode, next: unknown, opts: { unseen?: boolean; asked?: VersionWhy | null } = {}, now = Date.now()): VersionSummary | null {
  if (page.kind !== 'page' || page.content == null || isBlank(page.content)) return null;
  const stored = JSON.stringify(page.content);
  // Nothing is being replaced.
  if (stored === JSON.stringify(next)) return null;
  const last = db.prepare('SELECT version, kept_at FROM page_versions WHERE page_id = ? ORDER BY at DESC, kept_at DESC, rowid DESC LIMIT 1').get(page.id) as
    | { version: string; kept_at: number }
    | undefined;
  // The page as it stands is the latest version already (two saves asking for the same one, say).
  if (last?.version === page.version) return null;

  let why: VersionWhy | null = opts.asked ?? (opts.unseen ? 'unseen' : null);
  // A page just made counts from when it was made, so its first few letters aren't a version.
  if (!why && now - (last?.kept_at ?? page.createdAt) >= EVERY) why = 'edit';
  if (!why && page.wordCount >= CUT_FROM && wordsIn(next) <= page.wordCount * CUT_LEFT) why = 'cut';
  if (!why) return null;

  const id = randomUUID();
  db.prepare('INSERT INTO page_versions (id, page_id, at, kept_at, title, content, version, word_count, bytes, why) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    id,
    page.id,
    page.updatedAt,
    now,
    page.title,
    stored,
    page.version,
    page.wordCount,
    Buffer.byteLength(stored),
    why,
  );
  thin(page.id, now);
  return { id, at: page.updatedAt, title: page.title, wordCount: page.wordCount, why };
}

/**
 * The stretch of time a version shares with others as it gets older, of which only the last is kept: none within
 * a day (they all stay), its hour within a week, then its day.
 */
function stretchOf(at: number, now: number): string | null {
  const age = now - at;
  if (age <= DAY) return null;
  const d = new Date(at);
  const day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  return age <= 7 * DAY ? `${day} ${d.getHours()}` : day;
}

/**
 * Keeps a page's history from growing without end: every version from the last day stays; for a week, the last of
 * each hour; after that, the last of each day; and never more than MAX_VERSIONS or MAX_BYTES in all (the oldest go
 * first).
 */
function thin(pageId: string, now: number) {
  const rows = db.prepare('SELECT id, at, bytes FROM page_versions WHERE page_id = ? ORDER BY at DESC, kept_at DESC, rowid DESC').all(pageId) as unknown as {
    id: string;
    at: number;
    bytes: number;
  }[];
  const drop: string[] = [];
  const taken = new Set<string>();
  let kept = 0;
  let bytes = 0;
  // Newest first, so the first version met in a stretch is its last, the one that stays.
  for (const r of rows) {
    const stretch = stretchOf(r.at, now);
    const full = kept >= MAX_VERSIONS || (kept >= ALWAYS_KEPT && bytes + r.bytes > MAX_BYTES);
    if (full || (stretch && taken.has(stretch))) {
      drop.push(r.id);
      continue;
    }
    kept++;
    bytes += r.bytes;
    if (stretch) taken.add(stretch);
  }
  if (!drop.length) return;
  const remove = db.prepare('DELETE FROM page_versions WHERE id = ?');
  for (const id of drop) remove.run(id);
}

/** A page's versions, the latest first, without what they say. */
export function listVersions(pageId: string): VersionSummary[] {
  const rows = db
    .prepare('SELECT id, at, kept_at, title, word_count, bytes, why, version FROM page_versions WHERE page_id = ? ORDER BY at DESC, kept_at DESC, rowid DESC')
    .all(pageId) as unknown as VersionRow[];
  return rows.map(toSummary);
}

/** One version of a page, with what it says. */
export function getVersion(pageId: string, id: string): PageVersion | null {
  const row = db.prepare('SELECT * FROM page_versions WHERE id = ? AND page_id = ?').get(id, pageId) as unknown as VersionRow | undefined;
  if (!row) return null;
  return { ...toSummary(row), content: JSON.parse(row.content ?? 'null') };
}
