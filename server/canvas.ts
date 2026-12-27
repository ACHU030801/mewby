// Canvases: nodes whose content is an Excalidraw scene rather than a TipTap document (src/lib/canvas.ts has its shape).
import { existsSync } from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';

export const isCanvasScene = (value: unknown): value is { type: 'excalidraw'; elements: unknown[] } =>
  !!value && typeof value === 'object' && (value as { type?: unknown }).type === 'excalidraw' && Array.isArray((value as { elements?: unknown }).elements);

/** The words on a canvas, for search: its text and shape labels, and its frames' names. */
export function canvasText(scene: { elements: unknown[] }): string {
  const parts: string[] = [];
  for (const el of scene.elements) {
    const e = el as { type?: string; isDeleted?: boolean; text?: unknown; originalText?: unknown; name?: unknown } | null;
    if (!e || e.isDeleted) continue;
    if (e.type === 'text') {
      const text = typeof e.originalText === 'string' ? e.originalText : e.text;
      if (typeof text === 'string') parts.push(text);
    } else if ((e.type === 'frame' || e.type === 'magicframe') && typeof e.name === 'string') {
      parts.push(e.name);
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/** Every kind of node the binder holds, in the order the nodes table lists them. */
export const KINDS = ['folder', 'page', 'canvas', 'workbook'] as const;
const KIND_CHECK = /CHECK\s*\(\s*kind\s+IN\s*\(\s*('[a-z]+'(?:\s*,\s*'[a-z]+')*)\s*\)\s*\)/i;

/**
 * Lets the nodes table hold every kind in KINDS. A binder made before canvases (or workbooks) existed allows fewer as
 * a kind, and SQLite can't change a CHECK in place, so the table is rebuilt once with exactly the same columns and
 * rows (SQLite's documented way to change a table's definition). The binder is copied to `backupPath` first.
 */
export function allowKinds(db: DatabaseSync, backupPath: string): void {
  const table = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'nodes'").get() as { sql: string } | undefined;
  if (!table) return;
  const m = KIND_CHECK.exec(table.sql);
  const has = m ? m[1].split(',').map((k) => k.trim().slice(1, -1)) : null;
  if (!has || has.some((k) => !(KINDS as readonly string[]).includes(k))) throw new Error('The binder’s nodes table has an unexpected definition, so new kinds of item could not be added to it.');
  if (KINDS.every((k) => has.includes(k))) return;

  // Another copy of the server (npm start beside the app) may hold the binder for a moment: wait for it, briefly.
  const wait = (db.prepare('PRAGMA busy_timeout').get() as { timeout?: number } | undefined)?.timeout ?? 0;
  db.exec('PRAGMA busy_timeout = 5000');
  try {
    rebuild(db, table.sql, backupPath, KINDS.filter((k) => !has.includes(k)));
  } finally {
    db.exec(`PRAGMA busy_timeout = ${wait}`);
  }
}

function rebuild(db: DatabaseSync, tableSql: string, backupPath: string, adding: string[]): void {
  if (!existsSync(backupPath)) db.exec(`VACUUM INTO '${backupPath.replaceAll("'", "''")}'`);

  const create = tableSql
    .replace(KIND_CHECK, `CHECK (kind IN (${KINDS.map((k) => `'${k}'`).join(',')}))`)
    .replace(/^CREATE TABLE\s+("?)nodes\1/i, 'CREATE TABLE nodes_widened');
  const extras = db
    .prepare("SELECT sql FROM sqlite_master WHERE tbl_name = 'nodes' AND type IN ('index', 'trigger') AND sql IS NOT NULL")
    .all() as { sql: string }[];
  const before = (db.prepare('SELECT COUNT(*) AS n FROM nodes').get() as { n: number }).n;
  const what = adding.map((k) => (k === 'canvas' ? 'canvases' : `${k}s`)).join(' and ');

  db.exec('PRAGMA foreign_keys = OFF');
  try {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(create);
      db.exec('INSERT INTO nodes_widened SELECT * FROM nodes');
      db.exec('DROP TABLE nodes');
      db.exec('ALTER TABLE nodes_widened RENAME TO nodes');
      for (const { sql } of extras) db.exec(sql);
      const after = (db.prepare('SELECT COUNT(*) AS n FROM nodes').get() as { n: number }).n;
      if (after !== before) throw new Error(`expected ${before} rows, found ${after}`);
      if (db.prepare('PRAGMA foreign_key_check(nodes)').all().length) throw new Error('a page lost its parent');
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw new Error(`${what[0].toUpperCase()}${what.slice(1)} could not be added to the binder, which is unchanged: ${(err as Error).message}`);
    }
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }
  console.log(`${what[0].toUpperCase()}${what.slice(1)} added to the binder. A copy from before is at ${backupPath}.`);
}
