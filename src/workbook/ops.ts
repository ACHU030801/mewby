// Changes to a workbook, each giving a new workbook and leaving the old one as it was (so Undo can keep it). Moving
// rows, columns or sheets rewrites the formulas that refer to them, as spreadsheets do.
import {
  MAX_COLS,
  MAX_ROWS,
  addressOf,
  emptySheet,
  normal,
  parseAddress,
  readLiteral,
  type Cell,
  type CellStyle,
  type Range,
  type Sheet,
  type Workbook,
} from '../lib/workbook';
import { Engine, FErr, isFormula, rewriteRefs, shiftFormula, type Target, type Value } from './formula';

export function updateSheet(wb: Workbook, id: string, fn: (s: Sheet) => Sheet): Workbook {
  return { ...wb, sheets: wb.sheets.map((s) => (s.id === id ? fn(s) : s)) };
}

const fitTo = (s: Sheet, r: number, c: number): Sheet =>
  r < s.rows && c < s.cols ? s : { ...s, rows: Math.min(MAX_ROWS, Math.max(s.rows, r + 1)), cols: Math.min(MAX_COLS, Math.max(s.cols, c + 1)) };

const emptyStyle = (s: CellStyle | undefined) => !s || Object.keys(s).length === 0;

/** Sets cells by address; null (or an empty cell with no style) takes a cell away. The sheet grows to hold them. */
export function setCells(wb: Workbook, id: string, changes: Record<string, Cell | null>): Workbook {
  return updateSheet(wb, id, (s) => {
    const cells = { ...s.cells };
    let out: Sheet = s;
    for (const [k, cell] of Object.entries(changes)) {
      const at = parseAddress(k);
      if (!at || at.r >= MAX_ROWS || at.c >= MAX_COLS) continue;
      if (!cell || (cell.v === '' && emptyStyle(cell.s))) delete cells[k];
      else cells[k] = emptyStyle(cell.s) ? { v: cell.v } : cell;
      out = fitTo(out, at.r, at.c);
    }
    return { ...out, cells };
  });
}

/** Every address in a range, row by row. */
export function* addresses(range: Range): Generator<[string, number, number]> {
  const n = normal(range);
  for (let r = n.r1; r <= n.r2; r++) for (let c = n.c1; c <= n.c2; c++) yield [addressOf(r, c), r, c];
}

/** Changes the style of every cell in a range. `patch` values of undefined take a setting away. */
export function styleRange(wb: Workbook, id: string, range: Range, patch: Partial<Record<keyof CellStyle, unknown>>): Workbook {
  const sheet = wb.sheets.find((s) => s.id === id);
  if (!sheet) return wb;
  const changes: Record<string, Cell | null> = {};
  for (const [k] of addresses(range)) {
    const cell = sheet.cells[k] ?? { v: '' };
    const s: Record<string, unknown> = { ...(cell.s ?? {}) };
    for (const [name, value] of Object.entries(patch)) {
      if (value === undefined || value === null || value === false) delete s[name];
      else s[name] = value;
    }
    changes[k] = { v: cell.v, s: s as CellStyle };
  }
  return setCells(wb, id, changes);
}

/** Empties a range: its values, or (with `all`) its formatting too. */
export function clearRange(wb: Workbook, id: string, range: Range, all = false): Workbook {
  const sheet = wb.sheets.find((s) => s.id === id);
  if (!sheet) return wb;
  const changes: Record<string, Cell | null> = {};
  for (const [k] of addresses(range)) {
    const cell = sheet.cells[k];
    if (cell) changes[k] = all || !cell.s ? null : { v: '', s: cell.s };
  }
  return setCells(wb, id, changes);
}

/* ---------------- rows and columns ---------------- */

type Axis = 'row' | 'col';

/** Rewrites, across every sheet, the formulas that refer to sheet `id`. */
function fixReferences(wb: Workbook, id: string, fix: (t: Target) => Target | null | undefined): Workbook {
  const target = wb.sheets.find((s) => s.id === id);
  if (!target) return wb;
  const name = target.name.toLowerCase();
  return {
    ...wb,
    sheets: wb.sheets.map((s) => {
      let cells: Record<string, Cell> | null = null;
      for (const [k, cell] of Object.entries(s.cells)) {
        if (!isFormula(cell.v)) continue;
        const v = rewriteRefs(cell.v, (sheet, t) => ((sheet === null ? s.id === id : sheet.toLowerCase() === name) ? fix(t) : undefined));
        if (v === cell.v) continue;
        cells ??= { ...s.cells };
        cells[k] = { ...cell, v };
      }
      return cells ? { ...s, cells } : s;
    }),
  };
}

/** Moves the numbers of one axis in a reference: up by `n` from `at` for an insert, or out of [at, at+n) for a delete. */
function moveTarget(t: Target, axis: Axis, at: number, n: number, deleting: boolean): Target | null | undefined {
  const one = (x: number): number | null => (deleting ? (x < at ? x : x >= at + n ? x - n : null) : x >= at ? x + n : x);
  const span = (lo: number, hi: number): [number, number] | null => {
    if (!deleting) return [lo >= at ? lo + n : lo, hi >= at ? hi + n : hi];
    const a = lo < at ? lo : lo >= at + n ? lo - n : at;
    const b = hi < at ? hi : hi >= at + n ? hi - n : at - 1;
    return b < a ? null : [a, b];
  };
  const key = axis === 'row' ? 'r' : 'c';
  switch (t.kind) {
    case 'cell': {
      const x = one(t.a[key]);
      if (x === null) return null;
      return x === t.a[key] ? undefined : { kind: 'cell', a: { ...t.a, [key]: x } };
    }
    case 'area': {
      const flip = t.a[key] > t.b[key];
      const [lo, hi] = flip ? [t.b[key], t.a[key]] : [t.a[key], t.b[key]];
      const s = span(lo, hi);
      if (!s) return null;
      if (s[0] === lo && s[1] === hi) return undefined;
      const [na, nb] = flip ? [s[1], s[0]] : s;
      return { kind: 'area', a: { ...t.a, [key]: na }, b: { ...t.b, [key]: nb } };
    }
    case 'rows':
    case 'cols': {
      if ((t.kind === 'rows') !== (axis === 'row')) return undefined;
      const [p1, p2] = t.kind === 'rows' ? [t.r1, t.r2] : [t.c1, t.c2];
      const s = span(Math.min(p1, p2), Math.max(p1, p2));
      if (!s) return null;
      if (s[0] === Math.min(p1, p2) && s[1] === Math.max(p1, p2)) return undefined;
      return t.kind === 'rows' ? { ...t, r1: s[0], r2: s[1] } : { ...t, c1: s[0], c2: s[1] };
    }
  }
}

function moveCells(s: Sheet, axis: Axis, at: number, n: number, deleting: boolean): Record<string, Cell> {
  const cells: Record<string, Cell> = {};
  for (const [k, cell] of Object.entries(s.cells)) {
    const p = parseAddress(k)!;
    const x = axis === 'row' ? p.r : p.c;
    let nx = x;
    if (deleting) {
      if (x >= at && x < at + n) continue;
      if (x >= at + n) nx = x - n;
    } else if (x >= at) nx = x + n;
    if (axis === 'row' ? nx >= MAX_ROWS : nx >= MAX_COLS) continue;
    cells[axis === 'row' ? addressOf(nx, p.c) : addressOf(p.r, nx)] = cell;
  }
  return cells;
}

/** Puts `n` empty rows or columns in at `at`, or takes out `n` from `at`. */
export function shiftAxis(wb: Workbook, id: string, axis: Axis, at: number, n: number, deleting: boolean): Workbook {
  const sheet = wb.sheets.find((s) => s.id === id);
  if (!sheet || n <= 0) return wb;
  const fixed = fixReferences(wb, id, (t) => moveTarget(t, axis, at, n, deleting));
  return updateSheet(fixed, id, (s) => {
    const cells = moveCells(s, axis, at, n, deleting);
    if (axis === 'row') {
      const rows = deleting ? Math.max(1, s.rows - n) : Math.min(MAX_ROWS, s.rows + n);
      const freeze = s.freeze ? (deleting ? s.freeze - Math.max(0, Math.min(s.freeze, at + n) - at) : at < s.freeze ? s.freeze + n : s.freeze) : s.freeze;
      return { ...s, cells, rows, freeze: freeze || undefined };
    }
    const widths: Record<string, number> = {};
    for (const [k, w] of Object.entries(s.widths ?? {})) {
      const c = Number(k);
      if (deleting) {
        if (c >= at && c < at + n) continue;
        widths[c >= at + n ? c - n : c] = w;
      } else widths[c >= at ? c + n : c] = w;
    }
    const cols = deleting ? Math.max(1, s.cols - n) : Math.min(MAX_COLS, s.cols + n);
    return { ...s, cells, cols, widths };
  });
}

/* ---------------- sheets ---------------- */

export function uniqueSheetName(wb: Workbook, base: string, except?: string): string {
  const taken = new Set(wb.sheets.filter((s) => s.id !== except).map((s) => s.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  // "Sheet3" counts on as Sheet4; "Budget copy" as "Budget copy 2".
  const stem = base.replace(/\s*\d+$/, '') || 'Sheet';
  const sep = /\d$/.test(base) && !/\s\d+$/.test(base) ? '' : ' ';
  for (let i = 2; ; i++) if (!taken.has(`${stem}${sep}${i}`.toLowerCase())) return `${stem}${sep}${i}`;
}

export function addSheet(wb: Workbook, afterId?: string): { wb: Workbook; id: string } {
  const sheet = emptySheet(uniqueSheetName(wb, `Sheet${wb.sheets.length + 1}`));
  const i = afterId ? wb.sheets.findIndex((s) => s.id === afterId) : wb.sheets.length - 1;
  const sheets = [...wb.sheets];
  sheets.splice(i + 1, 0, sheet);
  return { wb: { ...wb, sheets }, id: sheet.id };
}

export function duplicateSheet(wb: Workbook, id: string): { wb: Workbook; id: string } | null {
  const i = wb.sheets.findIndex((s) => s.id === id);
  if (i < 0) return null;
  const from = wb.sheets[i];
  const copy: Sheet = { ...from, id: emptySheet('x').id, name: uniqueSheetName(wb, `${from.name} copy`) };
  const sheets = [...wb.sheets];
  sheets.splice(i + 1, 0, copy);
  return { wb: { ...wb, sheets }, id: copy.id };
}

/** Renames a sheet, and the formulas that refer to it by name. */
export function renameSheet(wb: Workbook, id: string, name: string): Workbook {
  const sheet = wb.sheets.find((s) => s.id === id);
  const next = name.trim().slice(0, 64);
  if (!sheet || !next || next === sheet.name) return wb;
  const old = sheet.name.toLowerCase();
  const renamed = {
    ...wb,
    sheets: wb.sheets.map((s) => {
      let cells: Record<string, Cell> | null = null;
      for (const [k, cell] of Object.entries(s.cells)) {
        if (!isFormula(cell.v)) continue;
        const v = rewriteRefs(
          cell.v,
          () => undefined,
          (ref) => (ref.toLowerCase() === old ? next : undefined),
        );
        if (v === cell.v) continue;
        cells ??= { ...s.cells };
        cells[k] = { ...cell, v };
      }
      return cells ? { ...s, cells } : s;
    }),
  };
  return updateSheet(renamed, id, (s) => ({ ...s, name: next }));
}

/** Deletes a sheet; formulas elsewhere that referred to it show #REF!. */
export function deleteSheet(wb: Workbook, id: string): Workbook {
  if (wb.sheets.length <= 1) return wb;
  const fixed = fixReferences(wb, id, () => null);
  // Only references that named the sheet: a formula on the deleted sheet itself goes with it.
  return { ...fixed, sheets: fixed.sheets.filter((s) => s.id !== id) };
}

export function moveSheet(wb: Workbook, id: string, to: number): Workbook {
  const from = wb.sheets.findIndex((s) => s.id === id);
  if (from < 0 || to < 0 || to >= wb.sheets.length || to === from) return wb;
  const sheets = [...wb.sheets];
  const [s] = sheets.splice(from, 1);
  sheets.splice(to, 0, s);
  return { ...wb, sheets };
}

/* ---------------- sorting ---------------- */

/** Orders the rows of a range by the values in column `col`: numbers, then words, then TRUE/FALSE; blanks always last. */
export function sortRange(wb: Workbook, id: string, range: Range, col: number, ascending: boolean): Workbook {
  const sheet = wb.sheets.find((s) => s.id === id);
  if (!sheet) return wb;
  const n = normal(range);
  const eng = new Engine(wb);
  const rows: { r: number; v: Value }[] = [];
  for (let r = n.r1; r <= n.r2; r++) rows.push({ r, v: eng.value(sheet, r, col) });
  const rank = (v: Value) => (v === null || v === '' ? 4 : v instanceof FErr ? 3 : typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2);
  rows.sort((a, b) => {
    const [ra, rb] = [rank(a.v), rank(b.v)];
    if (ra === 4 || rb === 4) return ra - rb;
    if (ra !== rb) return ascending ? ra - rb : rb - ra;
    let d = 0;
    if (typeof a.v === 'number' && typeof b.v === 'number') d = a.v - b.v;
    else if (typeof a.v === 'string' && typeof b.v === 'string') d = a.v.localeCompare(b.v, undefined, { sensitivity: 'base', numeric: true });
    else if (typeof a.v === 'boolean' && typeof b.v === 'boolean') d = Number(a.v) - Number(b.v);
    return (ascending ? d : -d) || a.r - b.r;
  });
  const changes: Record<string, Cell | null> = {};
  rows.forEach(({ r: from }, i) => {
    const to = n.r1 + i;
    for (let c = n.c1; c <= n.c2; c++) {
      const cell = sheet.cells[addressOf(from, c)];
      changes[addressOf(to, c)] = cell ? { ...cell, v: shiftFormula(cell.v, to - from, 0) } : null;
    }
  });
  return setCells(wb, id, changes);
}

/* ---------------- copying and filling ---------------- */

/** A block of cells taken from a sheet, as copying keeps them. */
export interface Block {
  cells: (Cell | null)[][];
  /** Where it came from, for moving its formulas when it's pasted somewhere else. */
  from: { r: number; c: number };
}

export function takeBlock(sheet: Sheet, range: Range): Block {
  const n = normal(range);
  const cells: (Cell | null)[][] = [];
  for (let r = n.r1; r <= n.r2; r++) {
    const row: (Cell | null)[] = [];
    for (let c = n.c1; c <= n.c2; c++) row.push(sheet.cells[addressOf(r, c)] ?? null);
    cells.push(row);
  }
  return { cells, from: { r: n.r1, c: n.c1 } };
}

/**
 * Pastes a block with its top-left at the selection's. A single cell pasted onto a bigger selection fills it, and a
 * block that fits the selection a whole number of times is repeated across it, as in Excel. Formulas move with it.
 * Gives the new workbook and the range now filled.
 */
export function pasteBlock(wb: Workbook, id: string, block: Block, selection: Range, valuesOnly = false): { wb: Workbook; range: Range } {
  const sel = normal(selection);
  const bh = block.cells.length;
  const bw = Math.max(0, ...block.cells.map((r) => r.length));
  if (!bh || !bw) return { wb, range: sel };
  const sh = sel.r2 - sel.r1 + 1;
  const sw = sel.c2 - sel.c1 + 1;
  const reps = (sh % bh === 0 && sw % bw === 0) || (bh === 1 && bw === 1) ? [sh / bh, sw / bw] : [1, 1];
  const h = bh * reps[0];
  const w = bw * reps[1];
  const changes: Record<string, Cell | null> = {};
  for (let i = 0; i < h; i++)
    for (let j = 0; j < w; j++) {
      const r = sel.r1 + i;
      const c = sel.c1 + j;
      if (r >= MAX_ROWS || c >= MAX_COLS) continue;
      const src = block.cells[i % bh][j % bw];
      if (!src) {
        changes[addressOf(r, c)] = null;
        continue;
      }
      const dr = r - (block.from.r + (i % bh));
      const dc = c - (block.from.c + (j % bw));
      changes[addressOf(r, c)] = valuesOnly ? { v: src.v } : { ...src, v: shiftFormula(src.v, dr, dc) };
    }
  return { wb: setCells(wb, id, changes), range: { r1: sel.r1, c1: sel.c1, r2: Math.min(MAX_ROWS - 1, sel.r1 + h - 1), c2: Math.min(MAX_COLS - 1, sel.c1 + w - 1) } };
}

/** Text with a number at its end, such as "Week 3", for counting on when filling. */
const NUMBERED = /^(.*?)(\d+)$/;

/**
 * Fills `target` from the `source` cells inside it, as dragging the fill handle does: numbers that step evenly carry
 * on stepping, "Item 1" counts on, and anything else (formulas included, moved along) repeats.
 */
export function fillRange(wb: Workbook, id: string, source: Range, target: Range): Workbook {
  const sheet = wb.sheets.find((s) => s.id === id);
  if (!sheet) return wb;
  const src = normal(source);
  const dst = normal(target);
  const vertical = dst.c1 === src.c1 && dst.c2 === src.c2;
  const changes: Record<string, Cell | null> = {};
  const lines = vertical ? src.c2 - src.c1 + 1 : src.r2 - src.r1 + 1;
  const len = vertical ? src.r2 - src.r1 + 1 : src.c2 - src.c1 + 1;
  for (let line = 0; line < lines; line++) {
    const at = (k: number) => (vertical ? { r: src.r1 + k, c: src.c1 + line } : { r: src.r1 + line, c: src.c1 + k });
    const seed = Array.from({ length: len }, (_, k) => {
      const p = at(k);
      return { ...p, cell: sheet.cells[addressOf(p.r, p.c)] ?? null };
    });
    const nums = seed.map((s) => (s.cell && !isFormula(s.cell.v) ? readLiteral(s.cell.v).value : null));
    const allNumbers = len >= 2 && nums.every((v) => typeof v === 'number');
    const step = allNumbers ? (nums[len - 1] as number) - (nums[len - 2] as number) : 0;
    const even = allNumbers && nums.every((v, k) => k === 0 || Math.abs((v as number) - (nums[k - 1] as number) - step) < 1e-9);
    const counted = len === 1 && seed[0].cell && !isFormula(seed[0].cell.v) && typeof nums[0] !== 'number' ? NUMBERED.exec(seed[0].cell.v) : null;
    const from = vertical ? dst.r1 : dst.c1;
    const to = vertical ? dst.r2 : dst.c2;
    const start = vertical ? src.r1 : src.c1;
    for (let p = from; p <= to; p++) {
      const k = p - start;
      if (k >= 0 && k < len) continue;
      const r = vertical ? p : src.r1 + line;
      const c = vertical ? src.c1 + line : p;
      const idx = ((k % len) + len) % len;
      const s = seed[idx];
      if (!s.cell) {
        changes[addressOf(r, c)] = null;
        continue;
      }
      if (even) {
        const base = nums[len - 1] as number;
        const v = base + step * (k - (len - 1));
        changes[addressOf(r, c)] = { ...s.cell, v: String(Number(v.toPrecision(15))) };
      } else if (counted) {
        const n = Number(counted[2]) + k;
        changes[addressOf(r, c)] = n < 0 ? { ...s.cell } : { ...s.cell, v: `${counted[1]}${String(n).padStart(counted[2].length, '0')}` };
      } else {
        changes[addressOf(r, c)] = { ...s.cell, v: shiftFormula(s.cell.v, r - s.r, c - s.c) };
      }
    }
  }
  return setCells(wb, id, changes);
}
