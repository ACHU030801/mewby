import { DatabaseSync } from 'node:sqlite';
import { cpSync, existsSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { appFolder } from './appFolder.ts';
import { allowKinds, canvasText, isCanvasScene } from './canvas.ts';
import { isWorkbook, workbookText } from './workbook.ts';
import { dirname, join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { seedFolders } from './seed.ts';

export type NodeKind = 'folder' | 'page' | 'canvas' | 'workbook';

export interface TreeNode {
  id: string;
  parentId: string | null;
  kind: NodeKind;
  title: string;
  icon: string | null;
  color: string | null;
  position: number;
  starred: boolean;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface FullNode extends TreeNode {
  content: unknown;
  fullWidth: boolean;
  wordCount: number;
  /** Changes whenever the content does. Editors send back the one they started from with each save. */
  version: string;
}

interface Row {
  id: string;
  parent_id: string | null;
  kind: NodeKind;
  title: string;
  icon: string | null;
  color: string | null;
  position: number;
  starred: number;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
  content?: string | null;
  full_width?: number;
  word_count?: number;
}

/**
 * Where the binder lives. On a Mac it is ~/Library/Application Support/Mewby/Binder, shared by the Mewby app
 * and `npm start`, so there is only ever one binder. Elsewhere it is ./data. NOTES_DATA_DIR overrides both.
 */
function resolveDataDir(): string {
  if (process.env.NOTES_DATA_DIR) return process.env.NOTES_DATA_DIR;
  const legacy = join(process.cwd(), 'data');
  if (process.platform !== 'darwin') return legacy;
  const home = join(appFolder(), 'Binder');
  if (existsSync(join(home, 'notes.db')) || !existsSync(join(legacy, 'notes.db'))) return home;

  // First start after the move: copy the binder that used to live in ./data. The old copy is left as it was.
  const moving = join(home, 'notes.db.moving');
  try {
    mkdirSync(home, { recursive: true });
    rmSync(moving, { force: true });
    const old = new DatabaseSync(join(legacy, 'notes.db'));
    old.prepare('VACUUM INTO ?').run(moving);
    old.close();
    if (existsSync(join(legacy, 'uploads'))) cpSync(join(legacy, 'uploads'), join(home, 'uploads'), { recursive: true });
    renameSync(moving, join(home, 'notes.db'));
    console.log(`Moved the binder from ${legacy} to ${home}. The old copy is untouched.`);
    return home;
  } catch (err) {
    rmSync(moving, { force: true });
    console.error(`Could not move the binder to ${home}, so it stays in ${legacy} for now.`, err);
    return legacy;
  }
}

export const DATA_DIR = resolveDataDir();
export const UPLOAD_DIR = join(DATA_DIR, 'uploads');
mkdirSync(UPLOAD_DIR, { recursive: true });

const dbPath = join(DATA_DIR, 'notes.db');
mkdirSync(dirname(dbPath), { recursive: true });
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS nodes (
    id          TEXT PRIMARY KEY,
    parent_id   TEXT REFERENCES nodes(id) ON DELETE CASCADE,
    kind        TEXT NOT NULL CHECK (kind IN ('folder','page','canvas','workbook')),
    title       TEXT NOT NULL DEFAULT '',
    icon        TEXT,
    color       TEXT,
    content     TEXT,
    plain_text  TEXT NOT NULL DEFAULT '',
    word_count  INTEGER NOT NULL DEFAULT 0,
    full_width  INTEGER NOT NULL DEFAULT 0,
    position    REAL NOT NULL DEFAULT 0,
    starred     INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL,
    deleted_at  INTEGER
  );
  CREATE INDEX IF NOT EXISTS nodes_parent ON nodes(parent_id, position);
  -- Preferences every window shares, such as the companion in the sidebar and the bubble.
  CREATE TABLE IF NOT EXISTS settings (
    key         TEXT PRIMARY KEY,
    value       TEXT NOT NULL,
    updated_at  INTEGER NOT NULL
  );
  -- Kept for a short while by an earlier version, which added quick notes to the end of pages.
  DROP TABLE IF EXISTS appends;
`);
// Binders from before canvases or workbooks allow fewer kinds; this widens them once, after a backup copy.
try {
  allowKinds(db, join(DATA_DIR, 'notes-before-workbooks.db'));
} catch (err) {
  // The binder still opens; only the new kinds are refused until the next start manages it.
  console.warn((err as Error).message);
}

const TREE_COLUMNS =
  'id, parent_id, kind, title, icon, color, position, starred, created_at, updated_at, deleted_at';

function toTree(row: Row): TreeNode {
  return {
    id: row.id,
    parentId: row.parent_id,
    kind: row.kind,
    title: row.title,
    icon: row.icon,
    color: row.color,
    position: row.position,
    starred: !!row.starred,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function contentVersion(stored: string | null | undefined): string {
  return createHash('sha1')
    .update(stored ?? '')
    .digest('base64url')
    .slice(0, 16);
}

function toFull(row: Row): FullNode {
  return {
    ...toTree(row),
    content: row.content ? JSON.parse(row.content) : null,
    fullWidth: !!row.full_width,
    wordCount: row.word_count ?? 0,
    version: contentVersion(row.content),
  };
}

/**
 * Walks a TipTap JSON document and returns its readable text; for a canvas, the words drawn on it; for a workbook, its
 * cells. A page's canvas and workbook tabs count as the page's words.
 */
export function extractText(doc: unknown): string {
  if (isCanvasScene(doc)) return canvasText(doc);
  if (isWorkbook(doc)) return workbookText(doc);
  const parts: string[] = [];
  const walk = (n: any) => {
    if (!n || typeof n !== 'object') return;
    if (typeof n.text === 'string') parts.push(n.text);
    if (n.type === 'status' && n.attrs?.text) parts.push(n.attrs.text);
    if (n.type === 'tab' && n.attrs?.title) parts.push(`${n.attrs.title} `);
    if (n.type === 'canvasBoard' && isCanvasScene(n.attrs?.scene)) parts.push(` ${canvasText(n.attrs.scene)} `);
    if (n.type === 'workbookBoard' && isWorkbook(n.attrs?.book)) parts.push(` ${workbookText(n.attrs.book)} `);
    if (Array.isArray(n.content)) {
      n.content.forEach(walk);
      if (n.type !== 'text') parts.push(' ');
    }
  };
  walk(doc);
  return parts.join('').replace(/\s+/g, ' ').trim();
}

export function listTree(): TreeNode[] {
  const rows = db
    .prepare(`SELECT ${TREE_COLUMNS} FROM nodes WHERE deleted_at IS NULL ORDER BY position`)
    .all() as unknown as Row[];
  return rows.map(toTree);
}

export function getNode(id: string): FullNode | null {
  const row = db
    .prepare(`SELECT ${TREE_COLUMNS}, content, full_width, word_count FROM nodes WHERE id = ?`)
    .get(id) as unknown as Row | undefined;
  return row ? toFull(row) : null;
}

function nextPosition(parentId: string | null): number {
  const row = db
    .prepare(
      `SELECT MAX(position) AS m FROM nodes WHERE deleted_at IS NULL AND ${
        parentId ? 'parent_id = ?' : 'parent_id IS NULL'
      }`,
    )
    .get(...(parentId ? [parentId] : [])) as { m: number | null };
  return (row?.m ?? 0) + 1;
}

export interface CreateInput {
  kind: NodeKind;
  parentId?: string | null;
  title?: string;
  icon?: string | null;
  color?: string | null;
  content?: unknown;
  position?: number;
}

export function createNode(input: CreateInput): FullNode {
  const now = Date.now();
  const id = randomUUID();
  const parentId = input.parentId ?? null;
  const content = input.content ?? null;
  const text = content ? extractText(content) : '';
  db.prepare(
    `INSERT INTO nodes (id, parent_id, kind, title, icon, color, content, plain_text, word_count, position, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    parentId,
    input.kind,
    input.title ?? '',
    input.icon ?? null,
    input.color ?? null,
    content ? JSON.stringify(content) : null,
    text,
    text ? text.split(' ').length : 0,
    input.position ?? nextPosition(parentId),
    now,
    now,
  );
  return getNode(id)!;
}

export interface UpdateInput {
  title?: string;
  icon?: string | null;
  color?: string | null;
  content?: unknown;
  starred?: boolean;
  fullWidth?: boolean;
}

export function updateNode(id: string, input: UpdateInput): FullNode | null {
  const sets: string[] = [];
  const values: (string | number | null)[] = [];
  if (input.title !== undefined) {
    sets.push('title = ?');
    values.push(input.title);
  }
  if (input.icon !== undefined) {
    sets.push('icon = ?');
    values.push(input.icon);
  }
  if (input.color !== undefined) {
    sets.push('color = ?');
    values.push(input.color);
  }
  if (input.starred !== undefined) {
    sets.push('starred = ?');
    values.push(input.starred ? 1 : 0);
  }
  if (input.fullWidth !== undefined) {
    sets.push('full_width = ?');
    values.push(input.fullWidth ? 1 : 0);
  }
  if (input.content !== undefined) {
    const text = extractText(input.content);
    sets.push('content = ?', 'plain_text = ?', 'word_count = ?');
    values.push(JSON.stringify(input.content), text, text ? text.split(' ').length : 0);
  }
  if (!sets.length) return getNode(id);
  sets.push('updated_at = ?');
  values.push(Date.now());
  db.prepare(`UPDATE nodes SET ${sets.join(', ')} WHERE id = ?`).run(...values, id);
  return getNode(id);
}

function isDescendant(candidateId: string, ancestorId: string): boolean {
  let current: string | null = candidateId;
  const stmt = db.prepare('SELECT parent_id FROM nodes WHERE id = ?');
  while (current) {
    if (current === ancestorId) return true;
    const row = stmt.get(current) as { parent_id: string | null } | undefined;
    current = row?.parent_id ?? null;
  }
  return false;
}

export function moveNode(id: string, parentId: string | null, position: number): FullNode | null {
  if (parentId && isDescendant(parentId, id)) {
    throw new Error('A folder or page cannot be moved inside itself.');
  }
  db.prepare('UPDATE nodes SET parent_id = ?, position = ?, updated_at = ? WHERE id = ?').run(
    parentId,
    position,
    Date.now(),
    id,
  );
  return getNode(id);
}

function subtreeIds(id: string): string[] {
  const rows = db
    .prepare(
      `WITH RECURSIVE sub(id) AS (
         SELECT id FROM nodes WHERE id = ?
         UNION ALL SELECT n.id FROM nodes n JOIN sub ON n.parent_id = sub.id
       ) SELECT id FROM sub`,
    )
    .all(id) as { id: string }[];
  return rows.map((r) => r.id);
}

/** Soft-deletes a node and everything under it; they wait in the trash. */
export function trashNode(id: string): string[] {
  const ids = subtreeIds(id);
  const now = Date.now();
  const stmt = db.prepare('UPDATE nodes SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL');
  for (const nid of ids) stmt.run(now, nid);
  return ids;
}

export function listTrash(): TreeNode[] {
  // Only the roots of each deleted batch: nodes whose parent is not deleted at the same moment.
  const rows = db
    .prepare(
      `SELECT ${TREE_COLUMNS.split(', ')
        .map((c) => 'n.' + c)
        .join(', ')}
       FROM nodes n LEFT JOIN nodes p ON p.id = n.parent_id
       WHERE n.deleted_at IS NOT NULL AND (p.id IS NULL OR p.deleted_at IS NULL OR p.deleted_at != n.deleted_at)
       ORDER BY n.deleted_at DESC`,
    )
    .all() as unknown as Row[];
  return rows.map(toTree);
}

export function restoreNode(id: string): void {
  const node = getNode(id);
  if (!node || node.deletedAt == null) return;
  const stamp = node.deletedAt;
  const ids = subtreeIds(id);
  const stmt = db.prepare('UPDATE nodes SET deleted_at = NULL WHERE id = ? AND deleted_at = ?');
  for (const nid of ids) stmt.run(nid, stamp);
  // If the old parent is gone (deleted or in trash), restore to the top level.
  if (node.parentId) {
    const parent = getNode(node.parentId);
    if (!parent || parent.deletedAt != null) {
      db.prepare('UPDATE nodes SET parent_id = NULL, position = ? WHERE id = ?').run(nextPosition(null), id);
    }
  }
}

export function deleteForever(id: string): void {
  db.prepare('DELETE FROM nodes WHERE id = ?').run(id);
}

export function emptyTrash(): void {
  db.prepare('DELETE FROM nodes WHERE deleted_at IS NOT NULL').run();
}

export interface SearchHit {
  id: string;
  title: string;
  icon: string | null;
  parentId: string | null;
  kind: NodeKind;
  snippet: string;
  updatedAt: number;
}

export function search(q: string): SearchHit[] {
  const term = q.trim();
  if (!term) return [];
  const like = `%${term.replace(/[%_]/g, (m) => '\\' + m)}%`;
  const rows = db
    .prepare(
      `SELECT id, title, icon, parent_id, kind, plain_text, updated_at,
              (CASE WHEN title LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END) AS rank
       FROM nodes
       WHERE deleted_at IS NULL AND (title LIKE ? ESCAPE '\\' OR plain_text LIKE ? ESCAPE '\\')
       ORDER BY rank, updated_at DESC LIMIT 30`,
    )
    .all(like, like, like) as any[];
  const lower = term.toLowerCase();
  return rows.map((r) => {
    const text: string = r.plain_text ?? '';
    const at = text.toLowerCase().indexOf(lower);
    let snippet = '';
    if (at >= 0) {
      const start = Math.max(0, at - 50);
      snippet = (start > 0 ? '…' : '') + text.slice(start, at + term.length + 80).trim() + '…';
    } else {
      snippet = text.slice(0, 120);
    }
    return {
      id: r.id,
      title: r.title,
      icon: r.icon,
      parentId: r.parent_id,
      kind: r.kind,
      snippet,
      updatedAt: r.updated_at,
    };
  });
}

/** First run: lay out a small binder so the app never opens empty. */
/** Preferences every window shares (the binder and the quick note), such as the chosen companion. */
export function getSettings(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM settings').all() as unknown as { key: string; value: string }[];
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export function setSetting(key: string, value: string): void {
  db.prepare(
    'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
  ).run(key, value, Date.now());
}

export function seedIfEmpty(): void {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM nodes').get() as { n: number };
  if (n > 0) return;
  for (const folder of seedFolders) {
    createNode({ kind: 'folder', title: folder.title, color: folder.color });
  }
}
