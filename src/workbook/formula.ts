// Formulas for workbooks: reading `=SUM(A1:A5)` into a tree, working out values with references between cells and
// sheets, and rewriting references when rows, columns or sheets move. Values follow the spreadsheet conventions people
// know from Excel and Google Sheets: blanks count as 0 in sums, text in a referenced range is skipped by SUM, errors
// pass through, and dates are day counts.
import {
  addressOf,
  columnName,
  dateOf,
  localCurrency,
  readLiteral,
  serialOf,
  sheetRef,
  type AutoFormat,
  type CellStyle,
  type Sheet,
  type Workbook,
} from '../lib/workbook';

export type ErrorCode = '#DIV/0!' | '#VALUE!' | '#REF!' | '#NAME?' | '#N/A' | '#NUM!' | '#NULL!' | '#CYCLE!' | '#ERROR!';
const ERROR_CODES: ErrorCode[] = ['#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#N/A', '#NUM!', '#NULL!', '#CYCLE!', '#ERROR!'];

/** A formula's error, with a sentence saying why for the cell's tooltip. */
export class FErr {
  readonly code: ErrorCode;
  readonly why: string;
  constructor(code: ErrorCode, why?: string) {
    this.code = code;
    this.why = why ?? WHY[code];
  }
}
const WHY: Record<ErrorCode, string> = {
  '#DIV/0!': 'Divided by zero.',
  '#VALUE!': 'A value here is the wrong kind, such as words where a number is needed.',
  '#REF!': 'A cell this formula refers to was deleted.',
  '#NAME?': 'This formula uses a name Mewby doesn’t know.',
  '#N/A': 'Nothing matched what was looked up.',
  '#NUM!': 'The number is out of range.',
  '#NULL!': 'Those ranges don’t meet.',
  '#CYCLE!': 'This formula depends on itself.',
  '#ERROR!': 'This formula couldn’t be read.',
};
const fail = (code: ErrorCode, why?: string) => new FErr(code, why);

export type Scalar = number | string | boolean | null;
export type Value = Scalar | FErr;

/* ---------------- references ---------------- */

export interface CellRef {
  r: number;
  c: number;
  /** $ before the row, before the column. */
  ar: boolean;
  ac: boolean;
}
export type Target =
  | { kind: 'cell'; a: CellRef }
  | { kind: 'area'; a: CellRef; b: CellRef }
  | { kind: 'cols'; c1: number; c2: number; a1: boolean; a2: boolean }
  | { kind: 'rows'; r1: number; r2: number; a1: boolean; a2: boolean };

const CELL = String.raw`\$?[A-Za-z]{1,3}\$?\d{1,7}`;
const REF = new RegExp(String.raw`(?:(${CELL})(?::(${CELL}))?|(\$?[A-Za-z]{1,3}):(\$?[A-Za-z]{1,3})|(\$?\d{1,7}):(\$?\d{1,7}))(?![\w.(!])`, 'y');
const SHEET = /(?:'((?:[^']|'')+)'|([A-Za-z_][\w.]*))!/y;
const NUM = /(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/y;
const IDENT = /[A-Za-z_][\w.]*/y;

function cellRef(text: string): CellRef {
  const m = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(text)!;
  return { ac: !!m[1], c: colIndex(m[2]), ar: !!m[3], r: Number(m[4]) - 1 };
}
function colIndex(name: string) {
  let n = 0;
  for (const ch of name.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function targetOf(m: RegExpExecArray): Target {
  if (m[1]) return m[2] ? { kind: 'area', a: cellRef(m[1]), b: cellRef(m[2]) } : { kind: 'cell', a: cellRef(m[1]) };
  if (m[3]) {
    const [a, b] = [m[3], m[4]];
    return { kind: 'cols', c1: colIndex(a.replace('$', '')), c2: colIndex(b.replace('$', '')), a1: a.startsWith('$'), a2: b.startsWith('$') };
  }
  const [a, b] = [m[5], m[6]];
  return { kind: 'rows', r1: Number(a.replace('$', '')) - 1, r2: Number(b.replace('$', '')) - 1, a1: a.startsWith('$'), a2: b.startsWith('$') };
}

const cellText = (a: CellRef) => `${a.ac ? '$' : ''}${columnName(a.c)}${a.ar ? '$' : ''}${a.r + 1}`;

export function targetText(t: Target): string {
  switch (t.kind) {
    case 'cell':
      return cellText(t.a);
    case 'area':
      return `${cellText(t.a)}:${cellText(t.b)}`;
    case 'cols':
      return `${t.a1 ? '$' : ''}${columnName(t.c1)}:${t.a2 ? '$' : ''}${columnName(t.c2)}`;
    case 'rows':
      return `${t.a1 ? '$' : ''}${t.r1 + 1}:${t.a2 ? '$' : ''}${t.r2 + 1}`;
  }
}

/* ---------------- reading a formula ---------------- */

type Tok = { s: number; e: number } & (
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'bool'; v: boolean }
  | { t: 'err'; v: ErrorCode }
  | { t: 'ref'; sheet: string | null; target: Target }
  | { t: 'func'; name: string }
  | { t: 'name'; name: string }
  | { t: 'op'; v: string }
  | { t: '(' | ')' | ',' }
  | { t: 'bad' }
);

/** The pieces of a formula's text (without its `=`), each with where it is. */
export function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    const s = i;
    if (ch === '"') {
      let j = i + 1;
      let v = '';
      let closed = false;
      while (j < src.length) {
        if (src[j] === '"') {
          if (src[j + 1] === '"') {
            v += '"';
            j += 2;
            continue;
          }
          closed = true;
          break;
        }
        v += src[j++];
      }
      if (!closed) {
        out.push({ t: 'bad', s, e: src.length });
        break;
      }
      out.push({ t: 'str', v, s, e: j + 1 });
      i = j + 1;
      continue;
    }
    if (ch === '#') {
      const code = ERROR_CODES.find((c) => src.slice(i, i + c.length).toUpperCase() === c);
      if (code) {
        out.push({ t: 'err', v: code, s, e: i + code.length });
        i += code.length;
        continue;
      }
    }
    SHEET.lastIndex = i;
    const sm = SHEET.exec(src);
    if (sm) {
      REF.lastIndex = SHEET.lastIndex;
      const rm = REF.exec(src);
      if (rm) {
        out.push({ t: 'ref', sheet: sm[1] !== undefined ? sm[1].replaceAll("''", "'") : sm[2], target: targetOf(rm), s, e: REF.lastIndex });
        i = REF.lastIndex;
        continue;
      }
      if (src.slice(SHEET.lastIndex, SHEET.lastIndex + 5).toUpperCase() === '#REF!') {
        out.push({ t: 'err', v: '#REF!', s, e: SHEET.lastIndex + 5 });
        i = SHEET.lastIndex + 5;
        continue;
      }
    }
    REF.lastIndex = i;
    const rm = REF.exec(src);
    if (rm) {
      out.push({ t: 'ref', sheet: null, target: targetOf(rm), s, e: REF.lastIndex });
      i = REF.lastIndex;
      continue;
    }
    NUM.lastIndex = i;
    const nm = NUM.exec(src);
    if (nm) {
      out.push({ t: 'num', v: Number(nm[0]), s, e: NUM.lastIndex });
      i = NUM.lastIndex;
      continue;
    }
    IDENT.lastIndex = i;
    const im = IDENT.exec(src);
    if (im) {
      let j = IDENT.lastIndex;
      while (src[j] === ' ') j++;
      const word = im[0];
      if (src[j] === '(') out.push({ t: 'func', name: word.toUpperCase(), s, e: IDENT.lastIndex });
      else if (/^(true|false)$/i.test(word)) out.push({ t: 'bool', v: word.toUpperCase() === 'TRUE', s, e: IDENT.lastIndex });
      else out.push({ t: 'name', name: word, s, e: IDENT.lastIndex });
      i = IDENT.lastIndex;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>') {
      out.push({ t: 'op', v: two, s, e: i + 2 });
      i += 2;
      continue;
    }
    if ('+-*/^&=<>%'.includes(ch)) out.push({ t: 'op', v: ch, s, e: i + 1 });
    else if (ch === '(' || ch === ')') out.push({ t: ch, s, e: i + 1 });
    else if (ch === ',' || ch === ';') out.push({ t: ',', s, e: i + 1 });
    else out.push({ t: 'bad', s, e: i + 1 });
    i++;
  }
  return out;
}

export type Node =
  | { k: 'num'; v: number }
  | { k: 'str'; v: string }
  | { k: 'bool'; v: boolean }
  | { k: 'err'; v: ErrorCode }
  | { k: 'ref'; sheet: string | null; target: Target }
  | { k: 'un'; op: '-' | '+'; a: Node }
  | { k: 'pct'; a: Node }
  | { k: 'bin'; op: string; a: Node; b: Node }
  | { k: 'call'; name: string; args: Node[] }
  | { k: 'name'; name: string }
  | { k: 'missing' };

const BINARY: Record<string, number> = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };

class Unreadable extends Error {}

function parseTokens(toks: Tok[]): Node {
  let pos = 0;
  const peek = () => toks[pos];
  const expect = (t: Tok['t']) => {
    if (peek()?.t !== t) throw new Unreadable();
    pos++;
  };
  const expr = (min: number): Node => {
    let left = prefix();
    for (;;) {
      const tok = peek();
      if (!tok || tok.t !== 'op') break;
      if (tok.v === '%') {
        pos++;
        left = { k: 'pct', a: left };
        continue;
      }
      const p = BINARY[tok.v];
      if (p === undefined || p < min) break;
      pos++;
      left = { k: 'bin', op: tok.v, a: left, b: expr(p + 1) };
    }
    return left;
  };
  const prefix = (): Node => {
    const tok = toks[pos++];
    if (!tok) throw new Unreadable();
    switch (tok.t) {
      case 'num':
        return { k: 'num', v: tok.v };
      case 'str':
        return { k: 'str', v: tok.v };
      case 'bool':
        return { k: 'bool', v: tok.v };
      case 'err':
        return { k: 'err', v: tok.v };
      case 'ref':
        return { k: 'ref', sheet: tok.sheet, target: tok.target };
      case 'name':
        return { k: 'name', name: tok.name };
      case '(': {
        const inner = expr(1);
        expect(')');
        return inner;
      }
      case 'op':
        if (tok.v === '-' || tok.v === '+') return { k: 'un', op: tok.v, a: prefix() };
        throw new Unreadable();
      case 'func': {
        expect('(');
        const args: Node[] = [];
        if (peek()?.t === ')') {
          pos++;
          return { k: 'call', name: tok.name, args };
        }
        for (;;) {
          const next = peek();
          if (next?.t === ',' || next?.t === ')') args.push({ k: 'missing' });
          else args.push(expr(1));
          const sep = toks[pos++];
          if (sep?.t === ')') break;
          if (sep?.t !== ',') throw new Unreadable();
        }
        return { k: 'call', name: tok.name, args };
      }
      default:
        throw new Unreadable();
    }
  };
  const node = expr(1);
  if (pos < toks.length) throw new Unreadable();
  return node;
}

const parsedCache = new Map<string, Node | FErr>();

/** The tree for a formula's text (with or without its `=`), or the error it reads as. */
export function parseFormula(text: string): Node | FErr {
  const src = text.startsWith('=') ? text.slice(1) : text;
  const hit = parsedCache.get(src);
  if (hit) return hit;
  let out: Node | FErr;
  try {
    const toks = tokenize(src);
    out = toks.some((t) => t.t === 'bad') || !toks.length ? fail('#ERROR!') : parseTokens(toks);
  } catch (e) {
    if (!(e instanceof Unreadable)) throw e;
    out = fail('#ERROR!');
  }
  if (parsedCache.size > 5000) parsedCache.clear();
  parsedCache.set(src, out);
  return out;
}

export const isFormula = (raw: string) => raw.length > 1 && raw.startsWith('=');

/* ---------------- rewriting references ---------------- */

/**
 * Rewrites every reference in a formula. `change` gets each reference's sheet name (null for this sheet) and target,
 * and returns the new target, `null` for a reference that no longer exists (it becomes #REF!), or `undefined` to
 * leave it. `rename` can give a new sheet name for the prefix.
 */
export function rewriteRefs(
  formula: string,
  change: (sheet: string | null, t: Target) => Target | null | undefined,
  rename?: (sheet: string) => string | null | undefined,
): string {
  if (!isFormula(formula)) return formula;
  const src = formula.slice(1);
  let out = '';
  let at = 0;
  let changed = false;
  for (const tok of tokenize(src)) {
    if (tok.t !== 'ref') continue;
    const next = change(tok.sheet, tok.target);
    const name = tok.sheet !== null && rename ? rename(tok.sheet) : undefined;
    if (next === undefined && name === undefined) continue;
    changed = true;
    out += src.slice(at, tok.s);
    if (next === null || name === null) out += '#REF!';
    else out += `${tok.sheet !== null ? `${sheetRef(name ?? tok.sheet)}!` : ''}${targetText(next ?? tok.target)}`;
    at = tok.e;
  }
  return changed ? `=${out}${src.slice(at)}` : formula;
}

/** A formula moved by `dr` rows and `dc` columns, as copying it does: references without $ move with it. */
export function shiftFormula(formula: string, dr: number, dc: number): string {
  if (!isFormula(formula) || (!dr && !dc)) return formula;
  const move = (a: CellRef): CellRef | null => {
    const r = a.ar ? a.r : a.r + dr;
    const c = a.ac ? a.c : a.c + dc;
    return r < 0 || c < 0 ? null : { ...a, r, c };
  };
  return rewriteRefs(formula, (_sheet, t) => {
    switch (t.kind) {
      case 'cell': {
        const a = move(t.a);
        return a && { kind: 'cell', a };
      }
      case 'area': {
        const [a, b] = [move(t.a), move(t.b)];
        return a && b ? { kind: 'area', a, b } : null;
      }
      case 'cols': {
        const c1 = t.a1 ? t.c1 : t.c1 + dc;
        const c2 = t.a2 ? t.c2 : t.c2 + dc;
        return c1 < 0 || c2 < 0 ? null : { ...t, c1, c2 };
      }
      case 'rows': {
        const r1 = t.a1 ? t.r1 : t.r1 + dr;
        const r2 = t.a2 ? t.r2 : t.r2 + dr;
        return r1 < 0 || r2 < 0 ? null : { ...t, r1, r2 };
      }
    }
  });
}

/** The ranges a formula refers to, with where each reference sits in its text (counted with the `=`). */
export function referencesIn(formula: string): { sheet: string | null; target: Target; s: number; e: number }[] {
  if (!formula.startsWith('=')) return [];
  return tokenize(formula.slice(1)).flatMap((t) => (t.t === 'ref' ? [{ sheet: t.sheet, target: t.target, s: t.s + 1, e: t.e + 1 }] : []));
}

/** The name being typed just before `caret`, when it could be the start of a function name. */
export function nameAt(formula: string, caret: number): { name: string; s: number } | null {
  if (!formula.startsWith('=')) return null;
  const before = formula.slice(0, caret);
  const m = /([A-Za-z][\w.]*)$/.exec(before);
  if (!m) return null;
  const s = caret - m[1].length;
  const prev = before.slice(0, s).trimEnd().slice(-1);
  if (s > 1 && !'=(,;+-*/^&<>:'.includes(prev)) return null;
  // Inside quotes it's words, not a name.
  if ((before.slice(0, s).match(/"/g)?.length ?? 0) % 2) return null;
  return { name: m[1], s };
}

/** Whether a reference can go in at `caret`: right after `=`, an operator, a bracket or a comma. */
export function canPointAt(formula: string, caret: number): boolean {
  if (!formula.startsWith('=')) return false;
  const before = formula.slice(0, caret);
  if ((before.match(/"/g)?.length ?? 0) % 2) return false;
  const prev = before.trimEnd().slice(-1);
  return '=(,;+-*/^&<>:'.includes(prev);
}

/* ---------------- working out values ---------------- */

interface RangeVal {
  k: 'range';
  sheet: Sheet;
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}
type EV = Value | RangeVal;
const isRange = (v: EV): v is RangeVal => typeof v === 'object' && v !== null && !(v instanceof FErr);

/** How a number shows. */
export type Fmt =
  | { kind: 'number'; decimals: number; group: boolean }
  | { kind: 'percent'; decimals: number }
  | { kind: 'currency'; code: string; decimals: number }
  | { kind: 'date'; iso: boolean }
  | { kind: 'time'; seconds: boolean }
  | { kind: 'datetime' }
  | { kind: 'text' };

const SYMBOL_CODE: Record<string, string> = { $: 'USD', '€': 'EUR', '£': 'GBP', '₹': 'INR', '¥': 'JPY' };

function fromAuto(a: AutoFormat): Fmt {
  switch (a.kind) {
    case 'grouped':
      return { kind: 'number', decimals: a.decimals, group: true };
    case 'percent':
      return { kind: 'percent', decimals: a.decimals };
    case 'currency':
      return { kind: 'currency', code: SYMBOL_CODE[a.symbol] ?? 'USD', decimals: a.decimals };
    case 'date':
      return { kind: 'date', iso: a.iso };
    case 'time':
      return { kind: 'time', seconds: a.seconds };
    case 'datetime':
      return { kind: 'datetime' };
  }
}

/** The format a cell's style sets, over what its value brought (`auto`). */
export function styleFmt(s: CellStyle | undefined, auto: Fmt | null): Fmt | null {
  const d = s?.decimals;
  switch (s?.format) {
    case 'text':
      return { kind: 'text' };
    case 'number':
      return { kind: 'number', decimals: d ?? 2, group: true };
    case 'percent':
      return { kind: 'percent', decimals: d ?? 2 };
    case 'currency':
      return { kind: 'currency', code: s.currency ?? (auto?.kind === 'currency' ? auto.code : localCurrency()), decimals: d ?? 2 };
    case 'date':
      return { kind: 'date', iso: false };
    case 'time':
      return { kind: 'time', seconds: false };
    case 'datetime':
      return { kind: 'datetime' };
  }
  if (d === undefined) return auto;
  if (auto && (auto.kind === 'number' || auto.kind === 'percent' || auto.kind === 'currency')) return { ...auto, decimals: d };
  if (!auto) return { kind: 'number', decimals: d, group: false };
  return auto;
}

/** What a cell shows, and how. */
export interface Shown {
  text: string;
  align: 'left' | 'center' | 'right';
  error?: string;
}

const EMPTY_SHOWN: Shown = { text: '', align: 'left' };
const key = (sheet: Sheet, r: number, c: number) => `${sheet.id}\u0000${addressOf(r, c)}`;

/**
 * Works out a workbook's values. Make one for each version of the workbook; it remembers what it has worked out, so
 * the grid can ask for any cell as often as it likes.
 */
export class Engine {
  readonly wb: Workbook;
  private byId = new Map<string, Sheet>();
  private byName = new Map<string, Sheet>();
  private values = new Map<string, Value>();
  private fmts = new Map<string, Fmt | null>();
  private shown = new Map<string, Shown>();
  private busy = new Set<string>();
  private busyFmt = new Set<string>();
  private warmed = new Set<string>();
  /** One moment for every NOW() and TODAY() in this version. */
  readonly now = new Date();

  constructor(wb: Workbook) {
    this.wb = wb;
    for (const s of wb.sheets) {
      this.byId.set(s.id, s);
      this.byName.set(s.name.toLowerCase(), s);
    }
  }

  sheet(id: string) {
    return this.byId.get(id);
  }

  sheetNamed(name: string | null, from: Sheet): Sheet | null {
    return name === null ? from : (this.byName.get(name.toLowerCase()) ?? null);
  }

  /** Works out every formula on a sheet, top to bottom, so long chains of cells are worked out one step at a time. */
  private warm(sheet: Sheet) {
    if (this.warmed.has(sheet.id)) return;
    this.warmed.add(sheet.id);
    const formulas = Object.keys(sheet.cells).filter((k) => isFormula(sheet.cells[k].v));
    if (formulas.length < 64) return;
    const at = formulas.map((k) => {
      const m = /^([A-Z]+)(\d+)$/.exec(k)!;
      return { r: Number(m[2]) - 1, c: colIndex(m[1]) };
    });
    at.sort((a, b) => a.r - b.r || a.c - b.c);
    for (const p of at) this.value(sheet, p.r, p.c);
  }

  value(sheet: Sheet, r: number, c: number): Value {
    const cell = sheet.cells[addressOf(r, c)];
    if (!cell) return null;
    if (cell.s?.format === 'text') return cell.v;
    if (!isFormula(cell.v)) return readLiteral(cell.v).value;
    const k = key(sheet, r, c);
    const known = this.values.get(k);
    if (known !== undefined) return known;
    if (this.busy.has(k)) return fail('#CYCLE!');
    this.busy.add(k);
    let v: Value;
    try {
      const node = parseFormula(cell.v);
      v = node instanceof FErr ? node : this.top(node, new Cx(this, sheet, r, c));
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      v = fail('#NUM!', 'This formula refers along too long a chain of cells.');
    } finally {
      this.busy.delete(k);
    }
    this.values.set(k, v);
    return v;
  }

  private top(node: Node, cx: Cx): Value {
    const v = cx.ev(node);
    if (!isRange(v)) return v;
    if (v.r1 === v.r2 && v.c1 === v.c2) return this.value(v.sheet, v.r1, v.c1);
    const one = cx.intersect(v);
    return one ?? fail('#VALUE!', 'A cell shows one value, and this range has many. Wrap it in SUM, INDEX or the like.');
  }

  /** How a cell's number shows: its own format, or the one its value or formula brought. */
  fmt(sheet: Sheet, r: number, c: number): Fmt | null {
    const cell = sheet.cells[addressOf(r, c)];
    if (!cell) return null;
    const k = key(sheet, r, c);
    if (this.fmts.has(k)) return this.fmts.get(k)!;
    if (this.busyFmt.has(k)) return null;
    this.busyFmt.add(k);
    let auto: Fmt | null = null;
    try {
      if (cell.s?.format !== 'text') {
        if (isFormula(cell.v)) {
          const node = parseFormula(cell.v);
          if (!(node instanceof FErr)) auto = this.fmtOfNode(node, sheet, r, c);
        } else {
          const lit = readLiteral(cell.v);
          if (typeof lit.value === 'number' && 'auto' in lit && lit.auto) auto = fromAuto(lit.auto);
        }
      }
    } finally {
      this.busyFmt.delete(k);
    }
    const out = styleFmt(cell.s, auto);
    this.fmts.set(k, out);
    return out;
  }

  /** The format a formula's value takes on: a date for TODAY(), a price for a sum of prices. */
  private fmtOfNode(node: Node, sheet: Sheet, r: number, c: number): Fmt | null {
    const refFmt = (n: Node): Fmt | null => {
      if (n.k !== 'ref') return null;
      const target = this.sheetNamed(n.sheet, sheet);
      const area = target && bounds(n.target, target);
      if (!target || !area) return null;
      for (let rr = area.r1; rr <= Math.min(area.r2, area.r1 + 50); rr++)
        for (let cc = area.c1; cc <= area.c2; cc++) {
          const f = this.fmt(target, rr, cc);
          if (f && f.kind !== 'text') return f;
        }
      return null;
    };
    switch (node.k) {
      case 'ref':
        return refFmt(node);
      case 'un':
        return this.fmtOfNode(node.a, sheet, r, c);
      case 'bin': {
        if (node.op === '+' || node.op === '-') {
          const a = this.fmtOfNode(node.a, sheet, r, c);
          const b = this.fmtOfNode(node.b, sheet, r, c);
          const dated = (f: Fmt | null) => f?.kind === 'date' || f?.kind === 'datetime';
          if (node.op === '-' && dated(a) && dated(b)) return null;
          return a ?? b;
        }
        if (node.op === '*' || node.op === '/') {
          const a = this.fmtOfNode(node.a, sheet, r, c);
          const b = node.op === '*' ? this.fmtOfNode(node.b, sheet, r, c) : null;
          return a?.kind === 'currency' ? a : b?.kind === 'currency' ? b : null;
        }
        return null;
      }
      case 'call': {
        const n = node.name;
        if (n === 'TODAY' || n === 'DATE' || n === 'EDATE' || n === 'EOMONTH' || n === 'DATEVALUE') return { kind: 'date', iso: false };
        if (n === 'NOW') return { kind: 'datetime' };
        if (n === 'TIME') return { kind: 'time', seconds: false };
        const SAME = ['SUM', 'AVERAGE', 'MIN', 'MAX', 'MEDIAN', 'ROUND', 'ROUNDUP', 'ROUNDDOWN', 'ABS', 'LARGE', 'SMALL', 'MAXIFS', 'MINIFS'];
        if (SAME.includes(n)) {
          for (const a of node.args) {
            const f = a.k === 'ref' ? refFmt(a) : this.fmtOfNode(a, sheet, r, c);
            if (f) return f.kind === 'date' && n === 'SUM' ? null : f;
          }
        }
        const CRIT = ['SUMIF', 'AVERAGEIF'];
        if (CRIT.includes(n)) return refFmt(node.args[2] ?? node.args[0] ?? { k: 'missing' });
        if (n === 'SUMIFS' || n === 'AVERAGEIFS') return refFmt(node.args[0] ?? { k: 'missing' });
        if (n === 'IF' || n === 'IFERROR') return node.args[1] ? this.fmtOfNode(node.args[1], sheet, r, c) : null;
        if (n === 'VLOOKUP' || n === 'XLOOKUP' || n === 'INDEX') return null;
        return null;
      }
      default:
        return null;
    }
  }

  /** What a cell shows: its value, formatted, and where it sits. */
  display(sheet: Sheet, r: number, c: number): Shown {
    const cell = sheet.cells[addressOf(r, c)];
    if (!cell || cell.v === '') return EMPTY_SHOWN;
    const k = key(sheet, r, c);
    const hit = this.shown.get(k);
    if (hit) return hit;
    this.warm(sheet);
    const v = this.value(sheet, r, c);
    const f = this.fmt(sheet, r, c);
    let out: Shown;
    if (v instanceof FErr) out = { text: v.code, align: 'center', error: v.why };
    else if (typeof v === 'number') out = { text: f?.kind === 'text' ? cell.v : formatNumber(v, f), align: f?.kind === 'text' ? 'left' : 'right' };
    else if (typeof v === 'boolean') out = { text: v ? 'TRUE' : 'FALSE', align: 'center' };
    else out = { text: v ?? '', align: 'left' };
    if (cell.s?.align) out = { ...out, align: cell.s.align };
    this.shown.set(k, out);
    return out;
  }

  /** The values in a range, row by row. */
  *cells(v: RangeVal): Generator<Value> {
    for (let r = v.r1; r <= v.r2; r++) for (let c = v.c1; c <= v.c2; c++) yield this.value(v.sheet, r, c);
  }

  grid(v: RangeVal): Value[][] {
    const out: Value[][] = [];
    for (let r = v.r1; r <= v.r2; r++) {
      const row: Value[] = [];
      for (let c = v.c1; c <= v.c2; c++) row.push(this.value(v.sheet, r, c));
      out.push(row);
    }
    return out;
  }
}

/** A reference's rows and columns on its sheet; whole columns and rows run to the sheet's edge. */
function bounds(t: Target, sheet: Sheet): { r1: number; c1: number; r2: number; c2: number } | null {
  switch (t.kind) {
    case 'cell':
      return { r1: t.a.r, c1: t.a.c, r2: t.a.r, c2: t.a.c };
    case 'area':
      return { r1: Math.min(t.a.r, t.b.r), c1: Math.min(t.a.c, t.b.c), r2: Math.max(t.a.r, t.b.r), c2: Math.max(t.a.c, t.b.c) };
    case 'cols':
      return { r1: 0, c1: Math.min(t.c1, t.c2), r2: sheet.rows - 1, c2: Math.max(t.c1, t.c2) };
    case 'rows':
      return { r1: Math.min(t.r1, t.r2), c1: 0, r2: Math.max(t.r1, t.r2), c2: sheet.cols - 1 };
  }
}

/* ---------------- coercion ---------------- */

function toNum(v: Value): number | FErr {
  if (typeof v === 'number') return v;
  if (v instanceof FErr) return v;
  if (v === null) return 0;
  if (typeof v === 'boolean') return v ? 1 : 0;
  const lit = readLiteral(v);
  return typeof lit.value === 'number' ? lit.value : fail('#VALUE!', `“${v.length > 24 ? `${v.slice(0, 24)}…` : v}” isn’t a number.`);
}

/** A number as General format writes it: whole numbers as they are, others to ten significant figures. */
export function generalText(n: number): string {
  if (!Number.isFinite(n)) return '#NUM!';
  if (Object.is(n, -0)) return '0';
  const abs = Math.abs(n);
  if (abs !== 0 && (abs >= 1e15 || abs < 1e-9)) return n.toExponential(5).replace(/\.?0+e/, 'e');
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toPrecision(10)));
}

function toStr(v: Value): string | FErr {
  if (v instanceof FErr) return v;
  if (v === null) return '';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'number') return generalText(v);
  return v;
}

function toBool(v: Value): boolean | FErr {
  if (v instanceof FErr) return v;
  if (typeof v === 'boolean') return v;
  if (v === null) return false;
  if (typeof v === 'number') return v !== 0;
  if (/^true$/i.test(v)) return true;
  if (/^false$/i.test(v)) return false;
  return fail('#VALUE!', `“${v}” isn’t TRUE or FALSE.`);
}

const rank = (v: Scalar) => (typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2);

/** Orders two values as comparisons do: numbers before words before TRUE/FALSE; words in any case. */
function compare(a: Scalar, b: Scalar): number {
  if (a === null) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0;
  if (b === null) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0;
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (typeof a === 'string') {
    const x = a.toLowerCase();
    const y = (b as string).toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
  }
  return Number(a) - Number(b);
}

const looksEqual = (a: Value, b: Value) => !(a instanceof FErr) && !(b instanceof FErr) && compare(a, b) === 0;

/* ---------------- a formula's surroundings ---------------- */

class Cx {
  readonly eng: Engine;
  readonly sheet: Sheet;
  readonly r: number;
  readonly c: number;
  constructor(eng: Engine, sheet: Sheet, r: number, c: number) {
    this.eng = eng;
    this.sheet = sheet;
    this.r = r;
    this.c = c;
  }

  ev(n: Node): EV {
    switch (n.k) {
      case 'num':
        return n.v;
      case 'str':
        return n.v;
      case 'bool':
        return n.v;
      case 'err':
        return fail(n.v);
      case 'missing':
        return null;
      case 'name':
        return fail('#NAME?', `Mewby doesn’t know the name “${n.name}”. Words in a formula go in "quotes".`);
      case 'ref': {
        const sheet = this.eng.sheetNamed(n.sheet, this.sheet);
        if (!sheet) return fail('#REF!', `There’s no sheet called “${n.sheet}”.`);
        const b = bounds(n.target, sheet)!;
        return { k: 'range', sheet, ...b };
      }
      case 'un': {
        const v = toNum(this.sc(n.a));
        return v instanceof FErr ? v : n.op === '-' ? -v : v;
      }
      case 'pct': {
        const v = toNum(this.sc(n.a));
        return v instanceof FErr ? v : v / 100;
      }
      case 'bin':
        return this.binary(n.op, n.a, n.b);
      case 'call': {
        const fn = FUNCTIONS[n.name];
        if (!fn) return fail('#NAME?', `Mewby doesn’t have a function called ${n.name}.`);
        return fn(n.args, this);
      }
    }
  }

  /** A single cell of a range: the one in the formula's own row or column. */
  intersect(v: RangeVal): Value | null {
    if (v.sheet.id !== this.sheet.id) return null;
    if (v.c1 === v.c2 && this.r >= v.r1 && this.r <= v.r2) return this.eng.value(v.sheet, this.r, v.c1);
    if (v.r1 === v.r2 && this.c >= v.c1 && this.c <= v.c2) return this.eng.value(v.sheet, v.r1, this.c);
    return null;
  }

  /** A node as one value. */
  sc(n: Node): Value {
    const v = this.ev(n);
    if (!isRange(v)) return v;
    if (v.r1 === v.r2 && v.c1 === v.c2) return this.eng.value(v.sheet, v.r1, v.c1);
    return this.intersect(v) ?? fail('#VALUE!', 'A range was given where one value is needed.');
  }

  num(n: Node | undefined, fallback?: number): number | FErr {
    if (!n || n.k === 'missing') return fallback ?? 0;
    return toNum(this.sc(n));
  }

  str(n: Node | undefined, fallback = ''): string | FErr {
    if (!n || n.k === 'missing') return fallback;
    return toStr(this.sc(n));
  }

  bool(n: Node | undefined, fallback = false): boolean | FErr {
    if (!n || n.k === 'missing') return fallback;
    return toBool(this.sc(n));
  }

  range(n: Node | undefined): RangeVal | FErr {
    if (!n) return fail('#VALUE!');
    const v = this.ev(n);
    if (isRange(v)) return v;
    return v instanceof FErr ? v : fail('#VALUE!', 'A range of cells is needed here.');
  }

  /** Every value in the arguments, ranges spread out, with whether it came from a range. */
  *spread(args: Node[]): Generator<{ v: Value; ref: boolean }> {
    for (const a of args) {
      if (a.k === 'missing') continue;
      const v = this.ev(a);
      if (isRange(v)) for (const x of this.eng.cells(v)) yield { v: x, ref: true };
      else yield { v, ref: false };
    }
  }

  /** The numbers in the arguments: numbers in ranges (words and blanks skipped), and any argument read as a number. */
  numbers(args: Node[]): number[] | FErr {
    const out: number[] = [];
    for (const { v, ref } of this.spread(args)) {
      if (v instanceof FErr) return v;
      if (ref) {
        if (typeof v === 'number') out.push(v);
        continue;
      }
      const n = toNum(v);
      if (n instanceof FErr) return n;
      out.push(n);
    }
    return out;
  }

  private binary(op: string, an: Node, bn: Node): Value {
    const a = this.sc(an);
    if (a instanceof FErr) return a;
    const b = this.sc(bn);
    if (b instanceof FErr) return b;
    if (op === '&') return (toStr(a) as string) + (toStr(b) as string);
    if (op === '=' || op === '<>' || op === '<' || op === '>' || op === '<=' || op === '>=') {
      const d = compare(a, b);
      return op === '=' ? d === 0 : op === '<>' ? d !== 0 : op === '<' ? d < 0 : op === '>' ? d > 0 : op === '<=' ? d <= 0 : d >= 0;
    }
    const x = toNum(a);
    if (x instanceof FErr) return x;
    const y = toNum(b);
    if (y instanceof FErr) return y;
    let out: number;
    if (op === '+') out = x + y;
    else if (op === '-') out = x - y;
    else if (op === '*') out = x * y;
    else if (op === '/') {
      if (y === 0) return fail('#DIV/0!');
      out = x / y;
    } else out = Math.pow(x, y);
    return Number.isFinite(out) ? fix(out) : fail('#NUM!');
  }
}

/** Takes off the dust floating point leaves behind (0.1 + 0.2 shows 0.3). */
const fix = (n: number) => (Number.isInteger(n) ? n : Number(n.toPrecision(15)));

/* ---------------- matching ---------------- */

function wildcard(pattern: string): RegExp {
  let re = '';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '~' && i + 1 < pattern.length) re += pattern[++i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    else if (ch === '*') re += '[\\s\\S]*';
    else if (ch === '?') re += '[\\s\\S]';
    else re += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`, 'i');
}

/** A test from a criterion like 10, ">5", "<>done" or "a*", as SUMIF and COUNTIF take them. */
function criterion(c: Value): (v: Value) => boolean {
  if (c instanceof FErr) return () => false;
  if (typeof c === 'number') return (v) => (typeof v === 'number' ? v === c : typeof v === 'string' && readLiteral(v).value === c);
  if (typeof c === 'boolean') return (v) => v === c;
  const text = c ?? '';
  const m = /^(<=|>=|<>|<|>|=)?([\s\S]*)$/.exec(text)!;
  const op = m[1] ?? '=';
  const rhs = m[2];
  const lit = rhs === '' ? null : readLiteral(rhs).value;
  if (typeof lit === 'number') {
    return (v) => {
      const n = typeof v === 'number' ? v : typeof v === 'string' && v !== '' ? readLiteral(v).value : null;
      if (typeof n !== 'number') return op === '<>';
      return op === '=' ? n === lit : op === '<>' ? n !== lit : op === '<' ? n < lit : op === '>' ? n > lit : op === '<=' ? n <= lit : n >= lit;
    };
  }
  if (rhs === '') return op === '<>' ? (v) => v !== null && v !== '' : op === '=' ? (v) => v === null || v === '' : () => false;
  if (op === '=' || op === '<>') {
    const re = /[*?~]/.test(rhs) ? wildcard(rhs) : null;
    const want = rhs.toLowerCase();
    const hit = (v: Value) => {
      if (v instanceof FErr) return false;
      const s = typeof v === 'boolean' ? (v ? 'true' : 'false') : v === null ? '' : String(typeof v === 'number' ? generalText(v) : v).toLowerCase();
      return re ? re.test(s) : s === want;
    };
    return op === '=' ? hit : (v) => !hit(v);
  }
  return (v) => {
    if (typeof v !== 'string') return false;
    const d = compare(v, rhs);
    return op === '<' ? d < 0 : op === '>' ? d > 0 : op === '<=' ? d <= 0 : d >= 0;
  };
}

/** Where `want` is in a row or column of values: exactly (0), the largest at or under it (1), the smallest at or over it (-1), or as a wildcard (2). */
function findIn(list: Value[], want: Value, mode: number): number {
  if (want instanceof FErr) return -1;
  if (mode === 0 || mode === 2) {
    const re = typeof want === 'string' && (mode === 2 || /[*?]/.test(want)) ? wildcard(want) : null;
    return list.findIndex((v) => (re ? typeof v === 'string' && re.test(v) : looksEqual(v, want)));
  }
  let best = -1;
  for (let i = 0; i < list.length; i++) {
    const v = list[i];
    if (v instanceof FErr || v === null || rank(v) !== rank(want)) continue;
    const d = compare(v, want);
    if (d === 0) return i;
    if (mode === 1 && d < 0 && (best < 0 || compare(v, list[best] as Scalar) > 0)) best = i;
    if (mode === -1 && d > 0 && (best < 0 || compare(v, list[best] as Scalar) < 0)) best = i;
  }
  return best;
}

/* ---------------- dates ---------------- */

function today(cx: Cx) {
  const d = cx.eng.now;
  return serialOf(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

function addMonths(serial: number, months: number, endOfMonth: boolean): number {
  const d = dateOf(Math.floor(serial));
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + months;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const day = endOfMonth ? last : Math.min(d.getUTCDate(), last);
  return Math.round((Date.UTC(y, m, day) - Date.UTC(1899, 11, 30)) / 86400000);
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** TEXT's formats: 0, 0.00, #,##0, 0%, $#,##0.00 for numbers; yyyy-mm-dd, d mmm yyyy, h:mm AM/PM for dates. */
function textFormat(n: number, format: string): string {
  const bare = format.replace(/"[^"]*"/g, '');
  if (/[ymdhs]/i.test(bare) && !/[0#]/.test(bare)) return dateFormat(n, format);
  let at = -1;
  let len = 0;
  for (const mm of format.matchAll(/[#0][#0,]*(?:\.[#0]+)?|\.[#0]+/g)) {
    at = mm.index ?? -1;
    len = mm[0].length;
    break;
  }
  if (at < 0) return format.replace(/"([^"]*)"/g, '$1');
  const pattern = format.slice(at, at + len);
  const pct = format.includes('%');
  const value = pct ? n * 100 : n;
  const [whole, frac = ''] = pattern.split('.');
  const decimals = frac.length;
  const minInt = (whole.match(/0/g) ?? []).length;
  const body = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: (frac.match(/0/g) ?? []).length,
    maximumFractionDigits: decimals,
    minimumIntegerDigits: Math.max(1, minInt),
    useGrouping: whole.includes(','),
  });
  const strip = (s: string) => s.replace(/"([^"]*)"/g, '$1');
  return `${value < 0 ? '-' : ''}${strip(format.slice(0, at))}${minInt === 0 && body.startsWith('0.') ? body.slice(1) : body}${strip(format.slice(at + len))}`;
}

function dateFormat(serial: number, format: string): string {
  const d = dateOf(serial);
  const pad = (x: number, w = 2) => String(x).padStart(w, '0');
  const ampm = /am\/pm|a\/p/i.test(format);
  const parts = format.match(/"[^"]*"|yyyy|yy|mmmm|mmm|mm|m|dddd|ddd|dd|d|hh|h|ss|s|am\/pm|a\/p|./gi) ?? [];
  let out = '';
  let lastWasHour = false;
  parts.forEach((p, i) => {
    const low = p.toLowerCase();
    const nextIsSec = /^s/.test((parts[i + 1] ?? '').toLowerCase()) || /^s/.test((parts[i + 2] ?? '').toLowerCase());
    const hours = d.getUTCHours();
    if (p.startsWith('"')) out += p.slice(1, -1);
    else if (low === 'yyyy') out += d.getUTCFullYear();
    else if (low === 'yy') out += pad(d.getUTCFullYear() % 100);
    else if (low === 'mmmm') out += MONTHS[d.getUTCMonth()];
    else if (low === 'mmm') out += MONTHS[d.getUTCMonth()].slice(0, 3);
    else if (low === 'mm' || low === 'm') {
      const minutes = lastWasHour || nextIsSec;
      const v = minutes ? d.getUTCMinutes() : d.getUTCMonth() + 1;
      out += low === 'mm' ? pad(v) : v;
    } else if (low === 'dddd') out += DAYS[d.getUTCDay()];
    else if (low === 'ddd') out += DAYS[d.getUTCDay()].slice(0, 3);
    else if (low === 'dd') out += pad(d.getUTCDate());
    else if (low === 'd') out += d.getUTCDate();
    else if (low === 'hh' || low === 'h') {
      const h = ampm ? hours % 12 || 12 : hours;
      out += low === 'hh' ? pad(h) : h;
    } else if (low === 'ss') out += pad(d.getUTCSeconds());
    else if (low === 's') out += d.getUTCSeconds();
    else if (low === 'am/pm') out += hours < 12 ? 'AM' : 'PM';
    else if (low === 'a/p') out += hours < 12 ? 'A' : 'P';
    else out += p;
    if (/^h/.test(low)) lastWasHour = true;
    else if (/^[ymd]/.test(low) || low === 'mm' || low === 'm') lastWasHour = false;
  });
  return out;
}

/* ---------------- showing numbers ---------------- */

const nfCache = new Map<string, Intl.NumberFormat>();
function nf(key: string, opts: Intl.NumberFormatOptions) {
  let f = nfCache.get(key);
  if (!f) {
    try {
      f = new Intl.NumberFormat(undefined, opts);
    } catch {
      f = new Intl.NumberFormat(undefined, { ...opts, style: 'decimal', currency: undefined });
    }
    nfCache.set(key, f);
  }
  return f;
}
const dfCache = new Map<string, Intl.DateTimeFormat>();
function df(key: string, opts: Intl.DateTimeFormatOptions) {
  let f = dfCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(undefined, { ...opts, timeZone: 'UTC' });
    dfCache.set(key, f);
  }
  return f;
}

/** A number as its format shows it. */
export function formatNumber(n: number, f: Fmt | null): string {
  if (!Number.isFinite(n)) return '#NUM!';
  if (!f) return generalText(n);
  switch (f.kind) {
    case 'number':
      return nf(`n${f.decimals}${f.group}`, { minimumFractionDigits: f.decimals, maximumFractionDigits: f.decimals, useGrouping: f.group }).format(n);
    case 'percent':
      return nf(`p${f.decimals}`, { style: 'percent', minimumFractionDigits: f.decimals, maximumFractionDigits: f.decimals }).format(n);
    case 'currency':
      return nf(`c${f.code}${f.decimals}`, { style: 'currency', currency: f.code, minimumFractionDigits: f.decimals, maximumFractionDigits: f.decimals }).format(n);
    case 'date':
      if (n < -657434 || n > 2958465) return '#NUM!';
      if (f.iso) return dateOf(Math.floor(n)).toISOString().slice(0, 10);
      return df('d', { dateStyle: 'medium' }).format(dateOf(Math.floor(n)));
    case 'time':
      return df(f.seconds ? 'ts' : 't', { timeStyle: f.seconds ? 'medium' : 'short' }).format(dateOf(n - Math.floor(n)));
    case 'datetime':
      if (n < -657434 || n > 2958465) return '#NUM!';
      return df('dt', { dateStyle: 'medium', timeStyle: 'short' }).format(dateOf(n));
    case 'text':
      return generalText(n);
  }
}

/** How many places after the point a number shows now, for the decimal buttons. */
export function shownDecimals(n: number, f: Fmt | null): number {
  if (f && (f.kind === 'number' || f.kind === 'percent' || f.kind === 'currency')) return f.decimals;
  const text = generalText(n);
  const m = /\.(\d+)/.exec(text);
  return m && !text.includes('e') ? m[1].length : 0;
}

/* ---------------- functions ---------------- */

type Fn = (args: Node[], cx: Cx) => EV;

const need = (args: Node[], min: number, max = min) => (args.length < min || args.length > max ? fail('#VALUE!', `This function takes ${min === max ? min : `${min} to ${max === Infinity ? 'any number of' : max}`} values.`) : null);

const firstError = (...vs: unknown[]): FErr | null => (vs.find((v) => v instanceof FErr) as FErr | undefined) ?? null;

function aggregate(fn: (ns: number[]) => Value, min = 1): Fn {
  return (args, cx) => {
    const bad = need(args, min, Infinity);
    if (bad) return bad;
    const ns = cx.numbers(args);
    return ns instanceof FErr ? ns : fn(ns);
  };
}

function math1(fn: (x: number) => number): Fn {
  return (args, cx) => {
    const bad = need(args, 1);
    if (bad) return bad;
    const x = cx.num(args[0]);
    if (x instanceof FErr) return x;
    const out = fn(x);
    return Number.isFinite(out) ? fix(out) : fail('#NUM!');
  };
}

function text1(fn: (s: string) => Value): Fn {
  return (args, cx) => {
    const bad = need(args, 1);
    if (bad) return bad;
    const s = cx.str(args[0]);
    return s instanceof FErr ? s : fn(s);
  };
}

function roundTo(x: number, places: number, how: 'round' | 'up' | 'down') {
  const f = Math.pow(10, places);
  const v = Math.abs(x) * f;
  const r = how === 'round' ? Math.round(Number(v.toPrecision(15))) : how === 'up' ? Math.ceil(Number(v.toPrecision(15))) : Math.floor(Number(v.toPrecision(15)));
  return fix((Math.sign(x) * r) / f);
}

/** The pairs of ranges and criteria SUMIFS and the like take, as one test per row. */
function criteriaRows(args: Node[], cx: Cx, size: { rows: number; cols: number } | null): { test: (i: number) => boolean; rows: number; cols: number } | FErr {
  const pairs: { cells: Value[]; test: (v: Value) => boolean; rows: number; cols: number }[] = [];
  for (let i = 0; i + 1 < args.length; i += 2) {
    const range = cx.range(args[i]);
    if (range instanceof FErr) return range;
    const c = cx.sc(args[i + 1]);
    pairs.push({ cells: [...cx.eng.cells(range)], test: criterion(c), rows: range.r2 - range.r1 + 1, cols: range.c2 - range.c1 + 1 });
  }
  const want = size ?? pairs[0];
  if (!want || pairs.some((p) => p.rows !== want.rows || p.cols !== want.cols)) return fail('#VALUE!', 'The ranges must be the same size.');
  return { test: (i) => pairs.every((p) => p.test(p.cells[i])), rows: want.rows, cols: want.cols };
}

function ifsAggregate(kind: 'sum' | 'avg' | 'count' | 'max' | 'min'): Fn {
  return (args, cx) => {
    const counting = kind === 'count';
    if (counting ? args.length < 2 || args.length % 2 : args.length < 3 || args.length % 2 === 0) return fail('#VALUE!', 'This function takes a range, then pairs of a range and what to match.');
    let values: Value[] | null = null;
    let size: { rows: number; cols: number } | null = null;
    if (!counting) {
      const r = cx.range(args[0]);
      if (r instanceof FErr) return r;
      values = [...cx.eng.cells(r)];
      size = { rows: r.r2 - r.r1 + 1, cols: r.c2 - r.c1 + 1 };
    }
    const rows = criteriaRows(counting ? args : args.slice(1), cx, size);
    if (rows instanceof FErr) return rows;
    const picked: number[] = [];
    let count = 0;
    for (let i = 0; i < rows.rows * rows.cols; i++) {
      if (!rows.test(i)) continue;
      count++;
      if (values) {
        const v = values[i];
        if (v instanceof FErr) return v;
        if (typeof v === 'number') picked.push(v);
      }
    }
    if (kind === 'count') return count;
    if (kind === 'sum') return fix(picked.reduce((a, b) => a + b, 0));
    if (kind === 'avg') return picked.length ? fix(picked.reduce((a, b) => a + b, 0) / picked.length) : fail('#DIV/0!', 'No cells matched.');
    if (!picked.length) return 0;
    return kind === 'max' ? Math.max(...picked) : Math.min(...picked);
  };
}

/** SUMIF, COUNTIF and AVERAGEIF: a range, what to match, and (for the sums) the cells to add up beside it. */
function ifAggregate(kind: 'sum' | 'avg' | 'count'): Fn {
  return (args, cx) => {
    const bad = need(args, 2, kind === 'count' ? 2 : 3);
    if (bad) return bad;
    const range = cx.range(args[0]);
    if (range instanceof FErr) return range;
    let sumRange = range;
    if (args[2] && args[2].k !== 'missing') {
      const s = cx.range(args[2]);
      if (s instanceof FErr) return s;
      // Like Excel, the cells to add up are as many as the range tested, from the top-left one given.
      sumRange = { ...s, r2: s.r1 + (range.r2 - range.r1), c2: s.c1 + (range.c2 - range.c1) };
    }
    const test = criterion(cx.sc(args[1]));
    const tested = [...cx.eng.cells(range)];
    const summed = [...cx.eng.cells(sumRange)];
    let total = 0;
    let count = 0;
    for (let i = 0; i < tested.length; i++) {
      if (!test(tested[i])) continue;
      if (kind === 'count') {
        count++;
        continue;
      }
      const v = summed[i];
      if (v instanceof FErr) return v;
      if (typeof v === 'number') {
        total += v;
        count++;
      }
    }
    if (kind === 'count') return count;
    if (kind === 'sum') return fix(total);
    return count ? fix(total / count) : fail('#DIV/0!', 'No cells matched.');
  };
}

function lookup(vertical: boolean): Fn {
  return (args, cx) => {
    const bad = need(args, 3, 4);
    if (bad) return bad;
    const want = cx.sc(args[0]);
    if (want instanceof FErr) return want;
    const table = cx.range(args[1]);
    if (table instanceof FErr) return table;
    const index = cx.num(args[2]);
    if (index instanceof FErr) return index;
    const approx = cx.bool(args[3], true);
    if (approx instanceof FErr) return approx;
    const grid = cx.eng.grid(table);
    const width = vertical ? grid[0]?.length ?? 0 : grid.length;
    const i = Math.trunc(index);
    if (i < 1) return fail('#VALUE!', 'The column number starts at 1.');
    if (i > width) return fail('#REF!', 'The column number is past the edge of the table.');
    const keys = vertical ? grid.map((row) => row[0]) : grid[0];
    const at = findIn(keys, want, approx ? 1 : 0);
    if (at < 0) return fail('#N/A', `“${toStr(want)}” wasn’t found.`);
    return vertical ? grid[at][i - 1] : grid[i - 1][at];
  };
}

const FUNCTIONS: Record<string, Fn> = {
  SUM: aggregate((ns) => fix(ns.reduce((a, b) => a + b, 0))),
  AVERAGE: aggregate((ns) => (ns.length ? fix(ns.reduce((a, b) => a + b, 0) / ns.length) : fail('#DIV/0!', 'There are no numbers to average.'))),
  MIN: aggregate((ns) => (ns.length ? Math.min(...ns) : 0)),
  MAX: aggregate((ns) => (ns.length ? Math.max(...ns) : 0)),
  PRODUCT: aggregate((ns) => (ns.length ? fix(ns.reduce((a, b) => a * b, 1)) : 0)),
  MEDIAN: aggregate((ns) => {
    if (!ns.length) return fail('#NUM!', 'There are no numbers.');
    const s = [...ns].sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : fix((s[m - 1] + s[m]) / 2);
  }),
  STDEV: aggregate((ns) => stdev(ns, true)),
  'STDEV.S': aggregate((ns) => stdev(ns, true)),
  'STDEV.P': aggregate((ns) => stdev(ns, false)),
  COUNT: (args, cx) => {
    let n = 0;
    for (const { v, ref } of cx.spread(args)) {
      if (ref ? typeof v === 'number' : !(toNum(v) instanceof FErr) && v !== null) n++;
    }
    return n;
  },
  COUNTA: (args, cx) => {
    let n = 0;
    for (const { v } of cx.spread(args)) if (v !== null && v !== '') n++;
    return n;
  },
  COUNTBLANK: (args, cx) => {
    const r = cx.range(args[0]);
    if (r instanceof FErr) return r;
    let n = 0;
    for (const v of cx.eng.cells(r)) if (v === null || v === '') n++;
    return n;
  },
  LARGE: (args, cx) => kth(args, cx, true),
  SMALL: (args, cx) => kth(args, cx, false),
  SUMPRODUCT: (args, cx) => {
    if (!args.length) return fail('#VALUE!');
    const grids: Value[][] = [];
    for (const a of args) {
      const r = cx.range(a);
      if (r instanceof FErr) return r;
      grids.push([...cx.eng.cells(r)]);
    }
    if (grids.some((g) => g.length !== grids[0].length)) return fail('#VALUE!', 'The ranges must be the same size.');
    let total = 0;
    for (let i = 0; i < grids[0].length; i++) {
      let p = 1;
      for (const g of grids) {
        const v = g[i];
        if (v instanceof FErr) return v;
        p *= typeof v === 'number' ? v : 0;
      }
      total += p;
    }
    return fix(total);
  },
  SUMIF: ifAggregate('sum'),
  COUNTIF: ifAggregate('count'),
  AVERAGEIF: ifAggregate('avg'),
  SUMIFS: ifsAggregate('sum'),
  COUNTIFS: ifsAggregate('count'),
  AVERAGEIFS: ifsAggregate('avg'),
  MAXIFS: ifsAggregate('max'),
  MINIFS: ifsAggregate('min'),

  ABS: math1(Math.abs),
  SQRT: (args, cx) => {
    const x = cx.num(args[0]);
    if (x instanceof FErr) return x;
    return x < 0 ? fail('#NUM!', 'A negative number has no square root.') : fix(Math.sqrt(x));
  },
  INT: math1(Math.floor),
  TRUNC: (args, cx) => {
    const x = cx.num(args[0]);
    const p = cx.num(args[1], 0);
    const e = firstError(x, p);
    return e ?? roundTo(x as number, p as number, 'down');
  },
  SIGN: math1(Math.sign),
  EXP: math1(Math.exp),
  LN: (args, cx) => {
    const x = cx.num(args[0]);
    if (x instanceof FErr) return x;
    return x <= 0 ? fail('#NUM!') : fix(Math.log(x));
  },
  LOG10: (args, cx) => {
    const x = cx.num(args[0]);
    if (x instanceof FErr) return x;
    return x <= 0 ? fail('#NUM!') : fix(Math.log10(x));
  },
  LOG: (args, cx) => {
    const x = cx.num(args[0]);
    const b = cx.num(args[1], 10);
    const e = firstError(x, b);
    if (e) return e;
    return (x as number) <= 0 || (b as number) <= 0 || b === 1 ? fail('#NUM!') : fix(Math.log(x as number) / Math.log(b as number));
  },
  PI: () => Math.PI,
  POWER: (args, cx) => {
    const x = cx.num(args[0]);
    const y = cx.num(args[1]);
    const e = firstError(x, y);
    if (e) return e;
    const out = Math.pow(x as number, y as number);
    return Number.isFinite(out) ? fix(out) : fail('#NUM!');
  },
  MOD: (args, cx) => {
    const x = cx.num(args[0]);
    const d = cx.num(args[1]);
    const e = firstError(x, d);
    if (e) return e;
    if (d === 0) return fail('#DIV/0!');
    return fix((x as number) - (d as number) * Math.floor((x as number) / (d as number)));
  },
  ROUND: (args, cx) => rounding(args, cx, 'round'),
  ROUNDUP: (args, cx) => rounding(args, cx, 'up'),
  ROUNDDOWN: (args, cx) => rounding(args, cx, 'down'),
  CEILING: (args, cx) => {
    const x = cx.num(args[0]);
    const s = cx.num(args[1], 1);
    const e = firstError(x, s);
    if (e) return e;
    return s === 0 ? 0 : fix(Math.ceil((x as number) / (s as number)) * (s as number));
  },
  FLOOR: (args, cx) => {
    const x = cx.num(args[0]);
    const s = cx.num(args[1], 1);
    const e = firstError(x, s);
    if (e) return e;
    return s === 0 ? fail('#DIV/0!') : fix(Math.floor((x as number) / (s as number)) * (s as number));
  },
  RAND: () => Math.random(),
  RANDBETWEEN: (args, cx) => {
    const lo = cx.num(args[0]);
    const hi = cx.num(args[1]);
    const e = firstError(lo, hi);
    if (e) return e;
    const [a, b] = [Math.ceil(lo as number), Math.floor(hi as number)];
    return b < a ? fail('#NUM!') : a + Math.floor(Math.random() * (b - a + 1));
  },

  IF: (args, cx) => {
    const bad = need(args, 2, 3);
    if (bad) return bad;
    const test = cx.bool(args[0]);
    if (test instanceof FErr) return test;
    if (test) return cx.ev(args[1]);
    return args[2] ? cx.ev(args[2]) : false;
  },
  IFS: (args, cx) => {
    if (args.length < 2 || args.length % 2) return fail('#VALUE!', 'IFS takes pairs of a test and a value.');
    for (let i = 0; i < args.length; i += 2) {
      const t = cx.bool(args[i]);
      if (t instanceof FErr) return t;
      if (t) return cx.ev(args[i + 1]);
    }
    return fail('#N/A', 'None of the tests was true.');
  },
  SWITCH: (args, cx) => {
    if (args.length < 3) return fail('#VALUE!');
    const v = cx.sc(args[0]);
    if (v instanceof FErr) return v;
    let i = 1;
    for (; i + 1 < args.length; i += 2) if (looksEqual(v, cx.sc(args[i]))) return cx.ev(args[i + 1]);
    return i < args.length ? cx.ev(args[i]) : fail('#N/A', 'Nothing matched.');
  },
  IFERROR: (args, cx) => {
    const bad = need(args, 2);
    if (bad) return bad;
    const v = cx.sc(args[0]);
    return v instanceof FErr ? cx.ev(args[1]) : v;
  },
  IFNA: (args, cx) => {
    const v = cx.sc(args[0]);
    return v instanceof FErr && v.code === '#N/A' ? cx.ev(args[1]) : v;
  },
  AND: (args, cx) => logic(args, cx, (bs) => bs.every(Boolean)),
  OR: (args, cx) => logic(args, cx, (bs) => bs.some(Boolean)),
  XOR: (args, cx) => logic(args, cx, (bs) => bs.filter(Boolean).length % 2 === 1),
  NOT: (args, cx) => {
    const b = cx.bool(args[0]);
    return b instanceof FErr ? b : !b;
  },
  TRUE: () => true,
  FALSE: () => false,
  NA: () => fail('#N/A'),
  ISBLANK: (args, cx) => cx.sc(args[0]) === null,
  ISNUMBER: (args, cx) => typeof cx.sc(args[0]) === 'number',
  ISTEXT: (args, cx) => typeof cx.sc(args[0]) === 'string',
  ISLOGICAL: (args, cx) => typeof cx.sc(args[0]) === 'boolean',
  ISERROR: (args, cx) => cx.sc(args[0]) instanceof FErr,
  ISNA: (args, cx) => {
    const v = cx.sc(args[0]);
    return v instanceof FErr && v.code === '#N/A';
  },

  CONCAT: (args, cx) => {
    let out = '';
    for (const { v } of cx.spread(args)) {
      const s = toStr(v);
      if (s instanceof FErr) return s;
      out += s;
    }
    return out;
  },
  CONCATENATE: (args, cx) => {
    let out = '';
    for (const a of args) {
      const s = cx.str(a);
      if (s instanceof FErr) return s;
      out += s;
    }
    return out;
  },
  TEXTJOIN: (args, cx) => {
    if (args.length < 3) return fail('#VALUE!', 'TEXTJOIN takes a separator, whether to skip blanks, and the text.');
    const sep = cx.str(args[0]);
    const skip = cx.bool(args[1]);
    const e = firstError(sep, skip);
    if (e) return e;
    const parts: string[] = [];
    for (const { v } of cx.spread(args.slice(2))) {
      const s = toStr(v);
      if (s instanceof FErr) return s;
      if (skip && s === '') continue;
      parts.push(s);
    }
    return parts.join(sep as string);
  },
  LEN: text1((s) => s.length),
  UPPER: text1((s) => s.toUpperCase()),
  LOWER: text1((s) => s.toLowerCase()),
  PROPER: text1((s) => s.toLowerCase().replace(/(^|[^\p{L}'’])(\p{L})/gu, (_m, a: string, b: string) => a + b.toUpperCase())),
  TRIM: text1((s) => s.trim().replace(/ {2,}/g, ' ')),
  LEFT: (args, cx) => {
    const s = cx.str(args[0]);
    const n = cx.num(args[1], 1);
    const e = firstError(s, n);
    if (e) return e;
    return (n as number) < 0 ? fail('#VALUE!') : (s as string).slice(0, Math.trunc(n as number));
  },
  RIGHT: (args, cx) => {
    const s = cx.str(args[0]);
    const n = cx.num(args[1], 1);
    const e = firstError(s, n);
    if (e) return e;
    const k = Math.trunc(n as number);
    return k < 0 ? fail('#VALUE!') : k === 0 ? '' : (s as string).slice(-k);
  },
  MID: (args, cx) => {
    const s = cx.str(args[0]);
    const start = cx.num(args[1]);
    const n = cx.num(args[2]);
    const e = firstError(s, start, n);
    if (e) return e;
    if ((start as number) < 1 || (n as number) < 0) return fail('#VALUE!');
    const from = Math.trunc(start as number) - 1;
    return (s as string).slice(from, from + Math.trunc(n as number));
  },
  FIND: (args, cx) => locate(args, cx, false),
  SEARCH: (args, cx) => locate(args, cx, true),
  SUBSTITUTE: (args, cx) => {
    const s = cx.str(args[0]);
    const from = cx.str(args[1]);
    const to = cx.str(args[2]);
    const which = args[3] ? cx.num(args[3]) : null;
    const e = firstError(s, from, to, which);
    if (e) return e;
    const [text, a, b] = [s as string, from as string, to as string];
    if (!a) return text;
    if (which === null) return text.split(a).join(b);
    let n = 0;
    let i = text.indexOf(a);
    while (i >= 0) {
      if (++n === which) return text.slice(0, i) + b + text.slice(i + a.length);
      i = text.indexOf(a, i + a.length);
    }
    return text;
  },
  REPLACE: (args, cx) => {
    const s = cx.str(args[0]);
    const start = cx.num(args[1]);
    const n = cx.num(args[2]);
    const by = cx.str(args[3]);
    const e = firstError(s, start, n, by);
    if (e) return e;
    const from = Math.max(0, Math.trunc(start as number) - 1);
    return (s as string).slice(0, from) + by + (s as string).slice(from + Math.trunc(n as number));
  },
  REPT: (args, cx) => {
    const s = cx.str(args[0]);
    const n = cx.num(args[1]);
    const e = firstError(s, n);
    if (e) return e;
    const k = Math.trunc(n as number);
    return k < 0 || k * (s as string).length > 32767 ? fail('#VALUE!') : (s as string).repeat(k);
  },
  EXACT: (args, cx) => {
    const a = cx.str(args[0]);
    const b = cx.str(args[1]);
    return firstError(a, b) ?? a === b;
  },
  TEXT: (args, cx) => {
    const bad = need(args, 2);
    if (bad) return bad;
    const v = cx.sc(args[0]);
    const f = cx.str(args[1]);
    const e = firstError(v, f);
    if (e) return e;
    const n = typeof v === 'number' ? v : typeof v === 'string' ? readLiteral(v).value : null;
    return typeof n === 'number' ? textFormat(n, f as string) : (toStr(v) as string);
  },
  VALUE: (args, cx) => {
    const v = cx.sc(args[0]);
    if (v instanceof FErr || typeof v === 'number') return v;
    const lit = readLiteral(String(toStr(v)));
    return typeof lit.value === 'number' ? lit.value : fail('#VALUE!', `“${toStr(v)}” isn’t a number.`);
  },

  TODAY: (_a, cx) => today(cx),
  NOW: (_a, cx) => {
    const d = cx.eng.now;
    return today(cx) + (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400;
  },
  DATE: (args, cx) => {
    const bad = need(args, 3);
    if (bad) return bad;
    const y = cx.num(args[0]);
    const m = cx.num(args[1]);
    const d = cx.num(args[2]);
    const e = firstError(y, m, d);
    if (e) return e;
    let year = Math.trunc(y as number);
    if (year < 1900) year += 1900;
    const serial = Math.round((Date.UTC(year, Math.trunc(m as number) - 1, Math.trunc(d as number)) - Date.UTC(1899, 11, 30)) / 86400000);
    return serial < 0 ? fail('#NUM!') : serial;
  },
  TIME: (args, cx) => {
    const h = cx.num(args[0]);
    const m = cx.num(args[1]);
    const s = cx.num(args[2]);
    const e = firstError(h, m, s);
    if (e) return e;
    const t = ((h as number) * 3600 + (m as number) * 60 + (s as number)) / 86400;
    return t - Math.floor(t);
  },
  DATEVALUE: (args, cx) => {
    const s = cx.str(args[0]);
    if (s instanceof FErr) return s;
    const v = readLiteral(s).value;
    return typeof v === 'number' ? Math.floor(v) : fail('#VALUE!', `“${s}” isn’t a date.`);
  },
  YEAR: datePart((d) => d.getUTCFullYear()),
  MONTH: datePart((d) => d.getUTCMonth() + 1),
  DAY: datePart((d) => d.getUTCDate()),
  HOUR: datePart((d) => d.getUTCHours()),
  MINUTE: datePart((d) => d.getUTCMinutes()),
  SECOND: datePart((d) => d.getUTCSeconds()),
  WEEKDAY: (args, cx) => {
    const n = cx.num(args[0]);
    const type = cx.num(args[1], 1);
    const e = firstError(n, type);
    if (e) return e;
    const dow = dateOf(Math.floor(n as number)).getUTCDay();
    if (type === 2) return ((dow + 6) % 7) + 1;
    if (type === 3) return (dow + 6) % 7;
    return dow + 1;
  },
  EDATE: (args, cx) => {
    const n = cx.num(args[0]);
    const m = cx.num(args[1]);
    return firstError(n, m) ?? addMonths(n as number, Math.trunc(m as number), false);
  },
  EOMONTH: (args, cx) => {
    const n = cx.num(args[0]);
    const m = cx.num(args[1]);
    return firstError(n, m) ?? addMonths(n as number, Math.trunc(m as number), true);
  },
  DAYS: (args, cx) => {
    const a = cx.num(args[0]);
    const b = cx.num(args[1]);
    return firstError(a, b) ?? Math.floor(a as number) - Math.floor(b as number);
  },

  VLOOKUP: lookup(true),
  HLOOKUP: lookup(false),
  XLOOKUP: (args, cx) => {
    const bad = need(args, 3, 5);
    if (bad) return bad;
    const want = cx.sc(args[0]);
    if (want instanceof FErr) return want;
    const keys = cx.range(args[1]);
    const results = cx.range(args[2]);
    const mode = cx.num(args[4], 0);
    const e = firstError(keys, results, mode);
    if (e) return e;
    const ks = [...cx.eng.cells(keys as RangeVal)];
    // XLOOKUP's -1 is "or the next smaller" and 1 "or the next larger".
    const found = findIn(ks, want, mode === -1 ? 1 : mode === 1 ? -1 : mode === 2 ? 2 : 0);
    if (found < 0) return args[3] && args[3].k !== 'missing' ? cx.ev(args[3]) : fail('#N/A', `“${toStr(want)}” wasn’t found.`);
    const r = results as RangeVal;
    const vertical = (keys as RangeVal).c1 === (keys as RangeVal).c2;
    return vertical ? cx.eng.value(r.sheet, r.r1 + found, r.c1) : cx.eng.value(r.sheet, r.r1, r.c1 + found);
  },
  INDEX: (args, cx) => {
    const bad = need(args, 2, 3);
    if (bad) return bad;
    const r = cx.range(args[0]);
    const row = cx.num(args[1]);
    const col = cx.num(args[2], 1);
    const e = firstError(r, row, col);
    if (e) return e;
    const range = r as RangeVal;
    const oneRow = range.r1 === range.r2;
    let [i, j] = [Math.trunc(row as number), Math.trunc(col as number)];
    if (oneRow && args.length === 2) [i, j] = [1, i];
    if (i < 1 || j < 1 || range.r1 + i - 1 > range.r2 || range.c1 + j - 1 > range.c2) return fail('#REF!', 'That’s outside the range.');
    return cx.eng.value(range.sheet, range.r1 + i - 1, range.c1 + j - 1);
  },
  MATCH: (args, cx) => {
    const bad = need(args, 2, 3);
    if (bad) return bad;
    const want = cx.sc(args[0]);
    const r = cx.range(args[1]);
    const type = cx.num(args[2], 1);
    const e = firstError(want, r, type);
    if (e) return e;
    const at = findIn([...cx.eng.cells(r as RangeVal)], want, type === 0 ? 0 : (type as number) > 0 ? 1 : -1);
    return at < 0 ? fail('#N/A', `“${toStr(want)}” wasn’t found.`) : at + 1;
  },
  ROW: (args, cx) => {
    if (!args.length) return cx.r + 1;
    const r = cx.range(args[0]);
    return r instanceof FErr ? r : r.r1 + 1;
  },
  COLUMN: (args, cx) => {
    if (!args.length) return cx.c + 1;
    const r = cx.range(args[0]);
    return r instanceof FErr ? r : r.c1 + 1;
  },
  ROWS: (args, cx) => {
    const r = cx.range(args[0]);
    return r instanceof FErr ? r : r.r2 - r.r1 + 1;
  },
  COLUMNS: (args, cx) => {
    const r = cx.range(args[0]);
    return r instanceof FErr ? r : r.c2 - r.c1 + 1;
  },
};

function stdev(ns: number[], sample: boolean): Value {
  const n = ns.length;
  if (n < (sample ? 2 : 1)) return fail('#DIV/0!', 'There aren’t enough numbers.');
  const mean = ns.reduce((a, b) => a + b, 0) / n;
  const sq = ns.reduce((a, b) => a + (b - mean) ** 2, 0);
  return fix(Math.sqrt(sq / (sample ? n - 1 : n)));
}

function kth(args: Node[], cx: Cx, largest: boolean): Value {
  const bad = need(args, 2);
  if (bad) return bad;
  const ns = cx.numbers([args[0]]);
  const k = cx.num(args[1]);
  const e = firstError(ns, k);
  if (e) return e;
  const s = [...(ns as number[])].sort((a, b) => (largest ? b - a : a - b));
  const i = Math.ceil(k as number) - 1;
  return i < 0 || i >= s.length ? fail('#NUM!', 'There aren’t that many numbers.') : s[i];
}

function rounding(args: Node[], cx: Cx, how: 'round' | 'up' | 'down'): Value {
  const bad = need(args, 1, 2);
  if (bad) return bad;
  const x = cx.num(args[0]);
  const p = cx.num(args[1], 0);
  const e = firstError(x, p);
  return e ?? roundTo(x as number, Math.trunc(p as number), how);
}

function logic(args: Node[], cx: Cx, fn: (bs: boolean[]) => boolean): Value {
  if (!args.length) return fail('#VALUE!');
  const bs: boolean[] = [];
  for (const { v, ref } of cx.spread(args)) {
    if (v instanceof FErr) return v;
    if (ref && (v === null || typeof v === 'string')) continue;
    const b = toBool(v);
    if (b instanceof FErr) return b;
    bs.push(b);
  }
  return bs.length ? fn(bs) : fail('#VALUE!');
}

function locate(args: Node[], cx: Cx, loose: boolean): Value {
  const bad = need(args, 2, 3);
  if (bad) return bad;
  const what = cx.str(args[0]);
  const within = cx.str(args[1]);
  const start = cx.num(args[2], 1);
  const e = firstError(what, within, start);
  if (e) return e;
  const from = Math.trunc(start as number) - 1;
  let at: number;
  if (loose) {
    const re = new RegExp(wildcard(what as string).source.slice(1, -1), 'i');
    const m = re.exec((within as string).slice(from));
    at = m ? m.index + from : -1;
  } else at = (within as string).indexOf(what as string, from);
  return at < 0 ? fail('#VALUE!', `“${what}” isn’t in the text.`) : at + 1;
}

function datePart(fn: (d: Date) => number): Fn {
  return (args, cx) => {
    const n = cx.num(args[0]);
    if (n instanceof FErr) return n;
    return fn(dateOf(n as number));
  };
}

/** What each function takes and does, for the hints shown while typing a formula. */
export const FUNCTION_HELP: Record<string, [string, string]> = {
  SUM: ['number1, [number2], …', 'Adds up numbers'],
  AVERAGE: ['number1, [number2], …', 'The average of numbers'],
  MIN: ['number1, [number2], …', 'The smallest number'],
  MAX: ['number1, [number2], …', 'The largest number'],
  COUNT: ['value1, [value2], …', 'How many cells hold numbers'],
  COUNTA: ['value1, [value2], …', 'How many cells aren’t empty'],
  COUNTBLANK: ['range', 'How many cells are empty'],
  PRODUCT: ['number1, [number2], …', 'Multiplies numbers together'],
  MEDIAN: ['number1, [number2], …', 'The middle number'],
  STDEV: ['number1, [number2], …', 'Standard deviation of a sample'],
  'STDEV.S': ['number1, [number2], …', 'Standard deviation of a sample'],
  'STDEV.P': ['number1, [number2], …', 'Standard deviation of a whole population'],
  LARGE: ['range, k', 'The k-th largest number'],
  SMALL: ['range, k', 'The k-th smallest number'],
  SUMPRODUCT: ['range1, [range2], …', 'Multiplies ranges cell by cell and adds the results'],
  SUMIF: ['range, criterion, [sum_range]', 'Adds the cells that match'],
  COUNTIF: ['range, criterion', 'Counts the cells that match'],
  AVERAGEIF: ['range, criterion, [average_range]', 'Averages the cells that match'],
  SUMIFS: ['sum_range, range1, criterion1, …', 'Adds the cells that match every test'],
  COUNTIFS: ['range1, criterion1, …', 'Counts the rows that match every test'],
  AVERAGEIFS: ['average_range, range1, criterion1, …', 'Averages the cells that match every test'],
  MAXIFS: ['max_range, range1, criterion1, …', 'The largest of the cells that match'],
  MINIFS: ['min_range, range1, criterion1, …', 'The smallest of the cells that match'],
  ABS: ['number', 'The number without its sign'],
  SQRT: ['number', 'Square root'],
  INT: ['number', 'Rounds down to a whole number'],
  TRUNC: ['number, [places]', 'Cuts off the decimals'],
  SIGN: ['number', '1, 0 or -1 by its sign'],
  EXP: ['number', 'e raised to a power'],
  LN: ['number', 'Natural logarithm'],
  LOG: ['number, [base]', 'Logarithm, base 10 unless given'],
  LOG10: ['number', 'Logarithm base 10'],
  PI: ['', 'The number π'],
  POWER: ['number, power', 'A number raised to a power'],
  MOD: ['number, divisor', 'The remainder after dividing'],
  ROUND: ['number, [places]', 'Rounds to a number of places'],
  ROUNDUP: ['number, [places]', 'Rounds away from zero'],
  ROUNDDOWN: ['number, [places]', 'Rounds towards zero'],
  CEILING: ['number, [significance]', 'Rounds up to a multiple'],
  FLOOR: ['number, [significance]', 'Rounds down to a multiple'],
  RAND: ['', 'A random number from 0 to 1'],
  RANDBETWEEN: ['low, high', 'A random whole number between two'],
  IF: ['test, value_if_true, [value_if_false]', 'One value or another, by a test'],
  IFS: ['test1, value1, [test2, value2], …', 'The value for the first true test'],
  SWITCH: ['value, case1, result1, …, [default]', 'The result for the case that matches'],
  IFERROR: ['value, value_if_error', 'A value, or another if it’s an error'],
  IFNA: ['value, value_if_na', 'A value, or another if it’s #N/A'],
  AND: ['test1, [test2], …', 'TRUE if every test is true'],
  OR: ['test1, [test2], …', 'TRUE if any test is true'],
  XOR: ['test1, [test2], …', 'TRUE if an odd number of tests are true'],
  NOT: ['test', 'The opposite of a test'],
  TRUE: ['', 'TRUE'],
  FALSE: ['', 'FALSE'],
  NA: ['', 'The #N/A error'],
  ISBLANK: ['value', 'Whether a cell is empty'],
  ISNUMBER: ['value', 'Whether a value is a number'],
  ISTEXT: ['value', 'Whether a value is text'],
  ISLOGICAL: ['value', 'Whether a value is TRUE or FALSE'],
  ISERROR: ['value', 'Whether a value is an error'],
  ISNA: ['value', 'Whether a value is #N/A'],
  CONCAT: ['text1, [text2], …', 'Joins text together'],
  CONCATENATE: ['text1, [text2], …', 'Joins text together'],
  TEXTJOIN: ['separator, skip_blanks, text1, …', 'Joins text with a separator'],
  LEN: ['text', 'How many characters'],
  UPPER: ['text', 'In capitals'],
  LOWER: ['text', 'In small letters'],
  PROPER: ['text', 'With Each Word Capitalised'],
  TRIM: ['text', 'Without extra spaces'],
  LEFT: ['text, [count]', 'The first characters'],
  RIGHT: ['text, [count]', 'The last characters'],
  MID: ['text, start, count', 'Characters from the middle'],
  FIND: ['find, within, [start]', 'Where text is, matching case'],
  SEARCH: ['find, within, [start]', 'Where text is, any case, with * and ?'],
  SUBSTITUTE: ['text, old, new, [which]', 'Swaps text for other text'],
  REPLACE: ['text, start, count, new', 'Replaces characters by position'],
  REPT: ['text, times', 'Text repeated'],
  EXACT: ['text1, text2', 'Whether two texts are exactly the same'],
  TEXT: ['value, format', 'A number as text in a format, such as "0.00" or "yyyy-mm-dd"'],
  VALUE: ['text', 'Text as a number'],
  TODAY: ['', 'Today’s date'],
  NOW: ['', 'The date and time now'],
  DATE: ['year, month, day', 'A date from its parts'],
  TIME: ['hour, minute, second', 'A time from its parts'],
  DATEVALUE: ['text', 'Text as a date'],
  YEAR: ['date', 'The year of a date'],
  MONTH: ['date', 'The month of a date, 1 to 12'],
  DAY: ['date', 'The day of the month'],
  HOUR: ['time', 'The hour, 0 to 23'],
  MINUTE: ['time', 'The minute'],
  SECOND: ['time', 'The second'],
  WEEKDAY: ['date, [type]', 'The day of the week, 1 for Sunday'],
  EDATE: ['date, months', 'The date some months on'],
  EOMONTH: ['date, months', 'The last day of the month, some months on'],
  DAYS: ['end, start', 'Days between two dates'],
  VLOOKUP: ['value, table, column, [approximate]', 'Finds a row by its first column. Give FALSE for an exact match'],
  HLOOKUP: ['value, table, row, [approximate]', 'Finds a column by its first row'],
  XLOOKUP: ['value, look_in, return_from, [if_not_found], [match_mode]', 'Finds a value and gives what’s beside it'],
  INDEX: ['range, row, [column]', 'The value at a position in a range'],
  MATCH: ['value, range, [type]', 'The position of a value in a range. Give 0 for an exact match'],
  ROW: ['[cell]', 'The row number'],
  COLUMN: ['[cell]', 'The column number'],
  ROWS: ['range', 'How many rows'],
  COLUMNS: ['range', 'How many columns'],
};

export const FUNCTION_NAMES = Object.keys(FUNCTION_HELP).filter((n) => n in FUNCTIONS);

/**
 * A formula as it's kept once entered: brackets left open are closed, and function names and references are put in
 * capitals (=sum(a1:a3 becomes =SUM(A1:A3)), as spreadsheets do.
 */
export function tidyFormula(text: string): string {
  if (!isFormula(text)) return text;
  const src = text.slice(1);
  const toks = tokenize(src);
  if (toks.some((t) => t.t === 'bad')) return text;
  let out = '';
  let at = 0;
  let depth = 0;
  for (const t of toks) {
    if (t.t === '(') depth++;
    else if (t.t === ')') depth--;
    let next: string | null = null;
    if (t.t === 'func') next = t.name;
    else if (t.t === 'bool') next = t.v ? 'TRUE' : 'FALSE';
    else if (t.t === 'ref') next = `${t.sheet !== null ? `${sheetRef(t.sheet)}!` : ''}${targetText(t.target)}`;
    if (next === null) continue;
    out += src.slice(at, t.s) + next;
    at = t.e;
  }
  return `=${out}${src.slice(at)}${depth > 0 ? ')'.repeat(depth) : ''}`;
}

/** The function whose brackets the caret is inside, for the hint under the cell. */
export function functionAt(formula: string, caret: number): string | null {
  if (!formula.startsWith('=')) return null;
  const toks = tokenize(formula.slice(1, caret));
  const stack: (string | null)[] = [];
  let lastFunc: string | null = null;
  for (const t of toks) {
    if (t.t === 'func') lastFunc = t.name;
    else if (t.t === '(') {
      stack.push(lastFunc);
      lastFunc = null;
    } else if (t.t === ')') stack.pop();
    else lastFunc = null;
  }
  for (let i = stack.length - 1; i >= 0; i--) if (stack[i]) return stack[i];
  return null;
}
