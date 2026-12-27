// A workbook is a node whose content is a set of sheets of cells instead of a TipTap document. This file holds the
// stored shape and the plain helpers the grid, the formulas and the server's search text share. A cell keeps what
// was typed (`v`); what it shows is worked out from that (see workbook/formula.ts).

export type NumberFormat = 'text' | 'number' | 'percent' | 'currency' | 'date' | 'time' | 'datetime';
export type Align = 'left' | 'center' | 'right';

export interface CellStyle {
  bold?: true;
  italic?: true;
  underline?: true;
  strike?: true;
  /** A text colour, one of the editor's TEXT_COLORS. */
  color?: string;
  /** A fill, one of the editor's TINTS keys (grey, blue, teal, green, yellow, red, purple). */
  fill?: string;
  align?: Align;
  format?: NumberFormat;
  /** Places after the point, for number, percent and currency. */
  decimals?: number;
  /** A currency code for the currency format (INR, USD, …). */
  currency?: string;
}

export interface Cell {
  /** What was typed: a number, words, a date, or a formula starting with `=`. */
  v: string;
  s?: CellStyle;
}

export interface Sheet {
  id: string;
  name: string;
  /** Keyed by address: A1, B7, AA10. */
  cells: Record<string, Cell>;
  rows: number;
  cols: number;
  /** Column widths in pixels, by column number from 0, where not the default. */
  widths?: Record<string, number>;
  /** Rows kept in view at the top while scrolling. */
  freeze?: number;
}

export interface Workbook {
  type: 'workbook';
  version: 1;
  sheets: Sheet[];
}

export const DEFAULT_ROWS = 100;
export const DEFAULT_COLS = 26;
export const MAX_ROWS = 20000;
export const MAX_COLS = 200;
export const DEFAULT_WIDTH = 104;
export const MIN_WIDTH = 32;
export const MAX_WIDTH = 800;

export const isWorkbook = (value: unknown): value is Workbook =>
  !!value && typeof value === 'object' && (value as { type?: unknown }).type === 'workbook' && Array.isArray((value as { sheets?: unknown }).sheets);

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10));

export function emptySheet(name: string): Sheet {
  return { id: newId(), name, cells: {}, rows: DEFAULT_ROWS, cols: DEFAULT_COLS };
}

export function emptyWorkbook(): Workbook {
  return { type: 'workbook', version: 1, sheets: [emptySheet('Sheet1')] };
}

/** A stored workbook made safe to open: anything that isn't one reads as an empty workbook. */
export function workbookOf(content: unknown): Workbook {
  if (!isWorkbook(content) || !content.sheets.length) return emptyWorkbook();
  const seen = new Set<string>();
  const sheets = content.sheets
    .filter((s): s is Sheet => !!s && typeof s === 'object' && typeof (s as Sheet).name === 'string')
    .map((s, i) => {
      let id = typeof s.id === 'string' && s.id ? s.id : newId();
      if (seen.has(id)) id = newId();
      seen.add(id);
      const cells: Record<string, Cell> = {};
      let rows = clampInt(s.rows, 1, MAX_ROWS, DEFAULT_ROWS);
      let cols = clampInt(s.cols, 1, MAX_COLS, DEFAULT_COLS);
      for (const [key, cell] of Object.entries(s.cells && typeof s.cells === 'object' ? s.cells : {})) {
        const at = parseAddress(key);
        if (!at || !cell || typeof cell !== 'object' || typeof (cell as Cell).v !== 'string') continue;
        if (at.r >= MAX_ROWS || at.c >= MAX_COLS) continue;
        rows = Math.max(rows, at.r + 1);
        cols = Math.max(cols, at.c + 1);
        cells[addressOf(at.r, at.c)] = cell as Cell;
      }
      return { ...s, id, name: s.name || `Sheet${i + 1}`, cells, rows, cols };
    });
  return { type: 'workbook', version: 1, sheets: sheets.length ? sheets : [emptySheet('Sheet1')] };
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
}

/* ---------------- addresses ---------------- */

/** 0 → A, 25 → Z, 26 → AA. */
export function columnName(c: number): string {
  let s = '';
  let n = c + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** A → 0, Z → 25, AA → 26; null for anything else. */
export function columnIndex(name: string): number | null {
  if (!/^[A-Za-z]{1,3}$/.test(name)) return null;
  let n = 0;
  for (const ch of name.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

export const addressOf = (r: number, c: number) => `${columnName(c)}${r + 1}`;

export function parseAddress(text: string): { r: number; c: number } | null {
  const m = /^\$?([A-Za-z]{1,3})\$?(\d{1,6})$/.exec(text.trim());
  if (!m) return null;
  const c = columnIndex(m[1]);
  const r = Number(m[2]) - 1;
  return c === null || r < 0 ? null : { r, c };
}

export interface Range {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

/** The range with its corners in order. */
export const normal = (a: Range): Range => ({ r1: Math.min(a.r1, a.r2), c1: Math.min(a.c1, a.c2), r2: Math.max(a.r1, a.r2), c2: Math.max(a.c1, a.c2) });

export const rangeLabel = (a: Range) => {
  const n = normal(a);
  return n.r1 === n.r2 && n.c1 === n.c2 ? addressOf(n.r1, n.c1) : `${addressOf(n.r1, n.c1)}:${addressOf(n.r2, n.c2)}`;
};

/** A sheet name as a formula writes it: bare when it can be, otherwise in single quotes. */
export const sheetRef = (name: string) => (/^[A-Za-z_][\w.]*$/.test(name) && !parseAddress(name) && !/^(true|false)$/i.test(name) ? name : `'${name.replaceAll("'", "''")}'`);

/* ---------------- what a typed value means ---------------- */

/** How a typed value shows when the cell has no format of its own: as it was typed. */
export type AutoFormat =
  | { kind: 'grouped'; decimals: number }
  | { kind: 'percent'; decimals: number }
  | { kind: 'currency'; symbol: string; decimals: number }
  | { kind: 'date'; iso: boolean }
  | { kind: 'time'; seconds: boolean }
  | { kind: 'datetime' };

export type Literal = { value: number; auto?: AutoFormat } | { value: string } | { value: boolean } | { value: null };

// Thousands separators as in 1,234,567 or, in India, 12,34,567.
const NUMBER = /^[+-]?(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3}|\d+)?(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

const decimalsIn = (s: string) => {
  const m = /\.(\d+)/.exec(s);
  return m ? m[1].length : 0;
};

/** Reads a plain number as typed, with thousands separators: "1,234.5" → 1234.5. */
export function readNumber(text: string): number | null {
  const s = text.trim();
  if (!s || !NUMBER.test(s) || !/\d/.test(s)) return null;
  const n = Number(s.replaceAll(',', ''));
  return Number.isFinite(n) ? n : null;
}

/** Days since 30 December 1899, the day count spreadsheets use for dates. */
export const serialOf = (y: number, m: number, d: number) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000);
export const dateOf = (serial: number) => new Date(Date.UTC(1899, 11, 30) + Math.round(serial * 86400000));

function validDate(y: number, m: number, d: number) {
  if (y < 1900 || y > 9999 || m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Whether this browser writes dates day first (most of the world) or month first (the US). */
let dayFirst: boolean | null = null;
function localeDayFirst() {
  if (dayFirst === null) {
    try {
      const parts = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(new Date(2026, 10, 25));
      dayFirst = parts.findIndex((p) => p.type === 'day') < parts.findIndex((p) => p.type === 'month');
    } catch {
      dayFirst = false;
    }
  }
  return dayFirst;
}

function readTime(text: string): { fraction: number; seconds: boolean } | null {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m\.?)?$/i.exec(text.trim());
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2]);
  const sec = m[3] ? Number(m[3]) : 0;
  if (m[4]) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (/^p/i.test(m[4]) ? 12 : 0);
  }
  if (h > 23 || min > 59 || sec > 59) return null;
  return { fraction: (h * 3600 + min * 60 + sec) / 86400, seconds: !!m[3] };
}

/** What a typed value is: a number (with how it was written), words, TRUE/FALSE or nothing. Formulas aren't read here. */
export function readLiteral(raw: string): Literal {
  const s = raw.trim();
  if (!s) return { value: null };
  if (raw.startsWith("'")) return { value: raw.slice(1) };
  if (/^true$/i.test(s)) return { value: true };
  if (/^false$/i.test(s)) return { value: false };
  const n = readNumber(s);
  if (n !== null) return s.includes(',') ? { value: n, auto: { kind: 'grouped', decimals: decimalsIn(s) } } : { value: n };
  const pct = /^(.+?)\s*%$/.exec(s);
  if (pct) {
    const p = readNumber(pct[1]);
    if (p !== null) return { value: p / 100, auto: { kind: 'percent', decimals: decimalsIn(pct[1]) } };
  }
  const cur = /^([+-]?)\s*([$€£₹¥])\s*(.+)$/.exec(s);
  if (cur) {
    const c = readNumber(cur[3]);
    if (c !== null) return { value: cur[1] === '-' ? -c : c, auto: { kind: 'currency', symbol: cur[2], decimals: decimalsIn(cur[3]) } };
  }
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](.+))?$/.exec(s);
  if (iso) {
    const [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
    if (validDate(y, m, d)) {
      if (!iso[4]) return { value: serialOf(y, m, d), auto: { kind: 'date', iso: true } };
      const t = readTime(iso[4]);
      if (t) return { value: serialOf(y, m, d) + t.fraction, auto: { kind: 'datetime' } };
    }
  }
  const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (slash) {
    const [a, b, y] = [Number(slash[1]), Number(slash[2]), Number(slash[3])];
    const [d, m] = localeDayFirst() ? [a, b] : [b, a];
    if (validDate(y, m, d)) return { value: serialOf(y, m, d), auto: { kind: 'date', iso: false } };
  }
  const t = readTime(s);
  if (t) return { value: t.fraction, auto: { kind: 'time', seconds: t.seconds } };
  return { value: raw };
}

/** The currency of this browser's region, for the currency button. */
export function localCurrency(): string {
  try {
    const region = new Intl.Locale(navigator.language).maximize().region ?? '';
    const byRegion: Record<string, string> = {
      IN: 'INR', US: 'USD', GB: 'GBP', JP: 'JPY', CN: 'CNY', CA: 'CAD', AU: 'AUD', NZ: 'NZD', SG: 'SGD', AE: 'AED', CH: 'CHF',
      SE: 'SEK', NO: 'NOK', DK: 'DKK', BR: 'BRL', MX: 'MXN', ZA: 'ZAR', KR: 'KRW', HK: 'HKD', SA: 'SAR', PL: 'PLN',
    };
    const euro = ['DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'AT', 'IE', 'PT', 'FI', 'GR', 'LU', 'SK', 'SI', 'EE', 'LV', 'LT', 'MT', 'CY', 'HR'];
    return byRegion[region] ?? (euro.includes(region) ? 'EUR' : 'USD');
  } catch {
    return 'USD';
  }
}

/* ---------------- CSV and tab-separated text ---------------- */

/** Splits CSV or tab-separated text into rows of fields, with quoted fields that may hold the separator or new lines. */
export function parseDelimited(text: string, sep?: ',' | '\t' | ';'): string[][] {
  const body = text.replace(/\r\n?/g, '\n').replace(/\n$/, '');
  if (!body) return [];
  const d = sep ?? guessSeparator(body);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let i = 0;
  while (i < body.length) {
    const ch = body[i];
    if (quoted) {
      if (ch === '"') {
        if (body[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i++;
        continue;
      }
      field += ch;
      i++;
      continue;
    }
    if (ch === '"' && field === '') {
      quoted = true;
      i++;
    } else if (ch === d) {
      row.push(field);
      field = '';
      i++;
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else {
      field += ch;
      i++;
    }
  }
  row.push(field);
  rows.push(row);
  return rows;
}

function guessSeparator(text: string): ',' | '\t' | ';' {
  const first = text.slice(0, 2000).split('\n')[0];
  if (first.includes('\t')) return '\t';
  const commas = first.split(',').length;
  const semis = first.split(';').length;
  return semis > commas ? ';' : ',';
}

/** Rows of fields as CSV (or, with a tab, as the text spreadsheets put on the clipboard). */
export function toDelimited(rows: string[][], sep: ',' | '\t' = ','): string {
  const quote = (f: string) => (f.includes(sep) || f.includes('"') || f.includes('\n') || f.includes('\r') ? `"${f.replaceAll('"', '""')}"` : f);
  return rows.map((r) => r.map(quote).join(sep)).join(sep === '\t' ? '\n' : '\r\n');
}

/* ---------------- merging two copies ---------------- */

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Brings edits made somewhere else (`theirs`) into this copy (`ours`), both changed from `base`. Cell by cell: what
 * changed here stays, everything else takes their side. Sheets added on either side are kept; a sheet deleted on one
 * side and untouched on the other goes.
 */
export function mergeWorkbooks(base: Workbook, ours: Workbook, theirs: Workbook): Workbook {
  const baseById = new Map(base.sheets.map((s) => [s.id, s]));
  const theirsById = new Map(theirs.sheets.map((s) => [s.id, s]));
  const oursById = new Map(ours.sheets.map((s) => [s.id, s]));
  const out: Sheet[] = [];
  for (const mine of ours.sheets) {
    const was = baseById.get(mine.id);
    const other = theirsById.get(mine.id);
    if (!was) {
      out.push(mine);
      continue;
    }
    if (!other) {
      // Deleted there: keep it only if it was changed here.
      if (!same(was, mine)) out.push(mine);
      continue;
    }
    out.push(mergeSheet(was, mine, other));
  }
  // Sheets added there, placed after the sheet they followed.
  theirs.sheets.forEach((s, i) => {
    if (oursById.has(s.id) || baseById.has(s.id)) return;
    const before = theirs.sheets[i - 1];
    const at = before ? out.findIndex((o) => o.id === before.id) : -1;
    out.splice(at + 1, 0, s);
  });
  return { type: 'workbook', version: 1, sheets: out.length ? out : theirs.sheets };
}

function mergeSheet(base: Sheet, ours: Sheet, theirs: Sheet): Sheet {
  const pick = <T,>(b: T, o: T, t: T) => (same(b, o) ? t : o);
  const cells: Record<string, Cell> = {};
  const keys = new Set([...Object.keys(base.cells), ...Object.keys(ours.cells), ...Object.keys(theirs.cells)]);
  for (const k of keys) {
    const v = pick(base.cells[k], ours.cells[k], theirs.cells[k]);
    if (v) cells[k] = v;
  }
  const widths = { ...(theirs.widths ?? {}) };
  for (const k of new Set([...Object.keys(base.widths ?? {}), ...Object.keys(ours.widths ?? {})])) {
    if (base.widths?.[k] !== ours.widths?.[k]) {
      if (ours.widths?.[k] === undefined) delete widths[k];
      else widths[k] = ours.widths[k];
    }
  }
  return {
    ...theirs,
    name: pick(base.name, ours.name, theirs.name),
    rows: pick(base.rows, ours.rows, theirs.rows),
    cols: pick(base.cols, ours.cols, theirs.cols),
    freeze: pick(base.freeze, ours.freeze, theirs.freeze),
    widths,
    cells,
  };
}
