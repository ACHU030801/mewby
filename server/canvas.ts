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

const OLD_KINDS = /CHECK\s*\(\s*kind\s+IN\s*\(\s*'folder'\s*,\s*'page'\s*\)\s*\)/i;

/**
 * Lets the nodes table hold canvases. A binder made before canvases existed allows only 'folder' and 'page' as a
 * kind, and SQLite can't change a CHECK in place, so the table is rebuilt once with exactly the same columns and
 * rows (SQLite's documented way to change a table's definition). The binder is copied to `backupPath` first.
 */
export function allowCanvases(db: DatabaseSync, backupPath: string): void {
  const table = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'nodes'").get() as { sql: string } | undefined;
  if (!table || table.sql.includes("'canvas'")) return;
  if (!OLD_KINDS.test(table.sql)) throw new Error('The binder’s nodes table has an unexpected definition, so canvases could not be added to it.');

  // Another copy of the server (npm start beside the app) may hold the binder for a moment: wait for it, briefly.
  const wait = (db.prepare('PRAGMA busy_timeout').get() as { timeout?: number } | undefined)?.timeout ?? 0;
  db.exec('PRAGMA busy_timeout = 5000');
  try {
    rebuild(db, table.sql, backupPath);
  } finally {
    db.exec(`PRAGMA busy_timeout = ${wait}`);
  }
}

function rebuild(db: DatabaseSync, tableSql: string, backupPath: string): void {
  if (!existsSync(backupPath)) db.exec(`VACUUM INTO '${backupPath.replaceAll("'", "''")}'`);

  const create = tableSql.replace(OLD_KINDS, "CHECK (kind IN ('folder','page','canvas'))").replace(/^CREATE TABLE\s+("?)nodes\1/i, 'CREATE TABLE nodes_with_canvases');
  const extras = db
    .prepare("SELECT sql FROM sqlite_master WHERE tbl_name = 'nodes' AND type IN ('index', 'trigger') AND sql IS NOT NULL")
    .all() as { sql: string }[];
  const before = (db.prepare('SELECT COUNT(*) AS n FROM nodes').get() as { n: number }).n;

  db.exec('PRAGMA foreign_keys = OFF');
  try {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(create);
      db.exec('INSERT INTO nodes_with_canvases SELECT * FROM nodes');
      db.exec('DROP TABLE nodes');
      db.exec('ALTER TABLE nodes_with_canvases RENAME TO nodes');
      for (const { sql } of extras) db.exec(sql);
      const after = (db.prepare('SELECT COUNT(*) AS n FROM nodes').get() as { n: number }).n;
      if (after !== before) throw new Error(`expected ${before} rows, found ${after}`);
      if (db.prepare('PRAGMA foreign_key_check(nodes)').all().length) throw new Error('a page lost its parent');
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw new Error(`Canvases could not be added to the binder, which is unchanged: ${(err as Error).message}`);
    }
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }
  console.log(`Canvases added to the binder. A copy from before is at ${backupPath}.`);
}
