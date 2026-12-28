// A workbook open in the binder: its toolbar, the formula bar, the grid of the sheet in view and the sheet tabs. It
// holds the workbook, Undo and Redo, and the saving: changes go to the server a moment after you stop, a save made
// from an old copy is refused and the two copies are merged cell by cell, and coming back to the window brings in
// what changed elsewhere meanwhile.
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  ArrowUpZA,
  Baseline,
  Bold,
  ChevronDown,
  Coins,
  DecimalsArrowLeft,
  DecimalsArrowRight,
  DollarSign,
  Euro,
  IndianRupee,
  Italic,
  PaintBucket,
  Percent,
  Pin,
  Plus,
  PoundSterling,
  Redo2,
  Sigma,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { TEXT_COLORS } from '../editor/Toolbar';
import { TINTS } from '../editor/tints';
import { MenuItem, MenuLabel, MenuSeparator, Popover, useAnchoredToggle } from '../components/Popover';
import {
  MAX_COLS,
  MAX_ROWS,
  addressOf,
  localCurrency,
  mergeWorkbooks,
  normal,
  parseAddress,
  parseDelimited,
  rangeLabel,
  toDelimited,
  workbookOf,
  type Align,
  type Cell,
  type CellStyle,
  type NumberFormat,
  type Range,
  type Sheet,
  type Workbook,
} from '../lib/workbook';
import {
  Engine,
  FErr,
  FUNCTION_HELP,
  FUNCTION_NAMES,
  canPointAt,
  formatNumber,
  functionAt,
  nameAt,
  referencesIn,
  shownDecimals,
  tidyFormula,
  type Target,
} from './formula';
import {
  addSheet,
  addresses,
  clearRange,
  deleteSheet,
  duplicateSheet,
  fillRange,
  moveSheet,
  pasteBlock,
  renameSheet,
  setCells,
  shiftAxis,
  sortRange,
  styleRange,
  takeBlock,
  updateSheet,
  type Block,
} from './ops';
import { Grid, IDLE, selRange, textWidth, type EditState, type GridMetrics, type Hit, type Sel } from './Grid';
// With the board, so the binder's workbook view and the quick note's workbook tab both have it.
import '../styles/workbook.css';

/* ---------------- reaching the stored workbook ---------------- */

export interface WorkbookCopy {
  content: unknown;
  version: string;
}

/** A save refused because the workbook changed somewhere else; carries the copy that's stored now. */
export class WorkbookConflict extends Error {
  readonly theirs: WorkbookCopy;
  constructor(theirs: WorkbookCopy) {
    super('This workbook changed somewhere else.');
    this.theirs = theirs;
  }
}

export interface WorkbookIO {
  save(body: { title?: string; content?: Workbook; baseVersion?: string }, opts?: { keepalive?: boolean }): Promise<{ version: string }>;
  version(): Promise<string>;
  get(): Promise<WorkbookCopy>;
}

export type WorkbookSaveState = 'idle' | 'saving' | 'saved' | 'error';

export interface WorkbookHandle {
  flush(): Promise<void>;
  rename(title: string): void;
  /** Adds a sheet made from CSV or tab-separated text. */
  importText(name: string, text: string): void;
  /** The sheet in view as CSV, with a file name. */
  exportCsv(title: string): { name: string; text: string };
}

interface Props {
  id: string;
  start: WorkbookCopy;
  io: WorkbookIO;
  onSaveState(state: WorkbookSaveState, error?: Error): void;
  onError(message: string): void;
  onNotice(message: string): void;
  guardUnload?: boolean;
  /** How long after a change it is saved, in ms (800 by default). A workbook kept in a page saves into the page sooner. */
  saveDelay?: number;
}

const KEEPALIVE_MAX = 60_000;
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = IS_MAC ? '⌘' : 'Ctrl+';
const REF_COLORS = ['#2b5fcc', '#6e3fb5', '#0e7c86', '#a85a00', '#1f7a4d', '#c0392b'];
const sheetKey = (id: string) => `mewby.workbook.sheet.${id}`;

/** What was copied last, so pasting it back here keeps formulas and formatting. */
let clip: { text: string; block: Block; book: string; sheet: string; range: Range; cut: boolean } | null = null;

interface History {
  book: Workbook;
  sheet: string;
  sel: Sel;
}

function WorkbookBoard({ id, start, io, onSaveState, onError, onNotice, guardUnload, saveDelay = 800 }: Props, ref: Ref<WorkbookHandle>) {
  const hooks = useRef({ io, onSaveState, onError, onNotice, saveDelay });
  hooks.current = { io, onSaveState, onError, onNotice, saveDelay };

  const [book, setBook] = useState<Workbook>(() => workbookOf(start.content));
  const [sheetId, setSheetId] = useState(() => {
    const wanted = localStorage.getItem(sheetKey(id));
    const b = workbookOf(start.content);
    return b.sheets.find((s) => s.id === wanted)?.id ?? b.sheets[0].id;
  });
  const [sel, setSelState] = useState<Sel>({ ar: 0, ac: 0, fr: 0, fc: 0 });
  const [edit, setEdit] = useState<EditState | null>(null);
  const [caret, setCaret] = useState(0);
  const [reveal, setReveal] = useState(0);
  const [marquee, setMarquee] = useState<{ sheet: string; range: Range } | null>(null);
  const [menu, setMenu] = useState<{ hit: Hit; x: number; y: number } | null>(null);
  const [suggest, setSuggest] = useState(0);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [tabMenu, setTabMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [nameBox, setNameBox] = useState<string | null>(null);

  const bookRef = useRef(book);
  bookRef.current = book;
  const selRef = useRef(sel);
  selRef.current = sel;
  const editRef = useRef(edit);
  editRef.current = edit;
  const sheetRefId = useRef(sheetId);
  sheetRefId.current = sheetId;
  const sels = useRef(new Map<string, Sel>());
  const undo = useRef<History[]>([]);
  const redo = useRef<History[]>([]);
  const point = useRef<{ s: number; e: number } | null>(null);
  const pasteValues = useRef(false);
  const cellInput = useRef<HTMLInputElement>(null);
  const barInput = useRef<HTMLInputElement>(null);
  const metrics = useRef<GridMetrics>({ pageRows: 20 });

  const sheet: Sheet = book.sheets.find((s) => s.id === sheetId) ?? book.sheets[0];
  const engine = useMemo(() => new Engine(book), [book]);
  const range = selRange(sel);

  useEffect(() => {
    if (sheet.id !== sheetId) setSheetId(sheet.id);
    localStorage.setItem(sheetKey(id), sheet.id);
  }, [id, sheet.id, sheetId]);

  /* ---------------- saving ---------------- */

  const version = useRef(start.version);
  const base = useRef<Workbook>(workbookOf(start.content));
  const pending = useRef<{ title?: string; content?: true }>({});
  const timer = useRef<number | undefined>(undefined);
  const inflight = useRef(false);
  const attempts = useRef(0);

  useEffect(() => hooks.current.onSaveState('idle'), []);

  /** Another copy of this workbook (edits made somewhere else) brought in, keeping what changed here too. */
  const bringIn = useCallback((theirs: WorkbookCopy) => {
    const other = workbookOf(theirs.content);
    const merged = workbookOf(mergeWorkbooks(base.current, bookRef.current, other));
    base.current = other;
    version.current = theirs.version;
    bookRef.current = merged;
    setBook(merged);
  }, []);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    if (inflight.current) {
      timer.current = window.setTimeout(() => flush(), 300);
      return;
    }
    const want = pending.current;
    if (!Object.keys(want).length) return;
    pending.current = {};
    inflight.current = true;
    hooks.current.onSaveState('saving');
    const sent = bookRef.current;
    const body: { title?: string; content?: Workbook; baseVersion?: string } = {};
    if (want.title !== undefined) body.title = want.title;
    if (want.content) Object.assign(body, { content: sent, baseVersion: version.current });
    try {
      const saved = await hooks.current.io.save(body);
      attempts.current = 0;
      if (want.content) {
        version.current = saved.version;
        base.current = sent;
      }
      if (!Object.keys(pending.current).length) hooks.current.onSaveState('saved');
    } catch (err) {
      pending.current = { ...want, ...pending.current };
      if (err instanceof WorkbookConflict) {
        // Changed somewhere else since: bring that in, then save the two together straight away.
        bringIn(err.theirs);
        timer.current = window.setTimeout(() => flush(), 0);
        return;
      }
      attempts.current += 1;
      hooks.current.onSaveState('error', err as Error);
      timer.current = window.setTimeout(() => flush(), Math.min(30000, 1000 * 2 ** attempts.current));
    } finally {
      inflight.current = false;
    }
  }, [bringIn]);

  const schedule = useCallback(
    (patch: { title?: string; content?: true }, delay = hooks.current.saveDelay) => {
      pending.current = { ...pending.current, ...patch };
      hooks.current.onSaveState('saving');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => flush(), delay);
    },
    [flush],
  );

  // Leaving: closing the workbook saves what's left. Closing a browser tab saves with keepalive when it fits, and
  // warns when not.
  useEffect(() => {
    const body = () => {
      const want = pending.current;
      if (!Object.keys(want).length) return null;
      return { ...(want.title !== undefined ? { title: want.title } : {}), ...(want.content ? { content: bookRef.current } : {}) };
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const b = body();
      if (!b && !inflight.current) return;
      if (!b || JSON.stringify(b).length > KEEPALIVE_MAX) {
        e.preventDefault();
        e.returnValue = '';
        if (b) void flush();
        return;
      }
      pending.current = {};
      void hooks.current.io.save(b, { keepalive: true }).catch(() => {});
    };
    if (guardUnload) window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.clearTimeout(timer.current);
      const b = body();
      if (b) void hooks.current.io.save(b).catch(() => hooks.current.onError('Your last workbook change may not be saved.'));
    };
  }, [flush, guardUnload]);

  // Coming back to the window: bring in what was saved somewhere else meanwhile, unless edits here are on their way.
  useEffect(() => {
    const check = async () => {
      if (document.visibilityState !== 'visible' || inflight.current || Object.keys(pending.current).length) return;
      try {
        const now = await hooks.current.io.version();
        if (now === version.current || inflight.current || Object.keys(pending.current).length) return;
        bringIn(await hooks.current.io.get());
      } catch {
        /* offline: the next save sorts it out */
      }
    };
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [bringIn]);

  /* ---------------- changing the workbook ---------------- */

  const setSel = useCallback((next: Sel, show = true) => {
    const s = bookRef.current.sheets.find((x) => x.id === sheetRefId.current);
    const max = (n: number, hi: number) => Math.max(0, Math.min(hi - 1, n));
    const clamped = s ? { ar: max(next.ar, s.rows), ac: max(next.ac, s.cols), fr: max(next.fr, s.rows), fc: max(next.fc, s.cols) } : next;
    selRef.current = clamped;
    setSelState(clamped);
    if (show) setReveal((n) => n + 1);
  }, []);

  const apply = useCallback(
    (next: Workbook, after?: { sel?: Sel; sheet?: string }) => {
      if (next === bookRef.current) return;
      undo.current.push({ book: bookRef.current, sheet: sheetRefId.current, sel: selRef.current });
      if (undo.current.length > 200) undo.current.shift();
      redo.current = [];
      bookRef.current = next;
      setBook(next);
      if (after?.sheet) {
        sheetRefId.current = after.sheet;
        setSheetId(after.sheet);
      }
      if (after?.sel) setSel(after.sel);
      schedule({ content: true });
    },
    [schedule, setSel],
  );

  const travel = useCallback(
    (back: boolean) => {
      const from = back ? undo.current : redo.current;
      const to = back ? redo.current : undo.current;
      const step = from.pop();
      if (!step) return;
      to.push({ book: bookRef.current, sheet: sheetRefId.current, sel: selRef.current });
      bookRef.current = step.book;
      setBook(step.book);
      sheetRefId.current = step.sheet;
      setSheetId(step.sheet);
      setSel(step.sel);
      setEdit(null);
      schedule({ content: true });
    },
    [schedule, setSel],
  );

  const focusGrid = useCallback(() => cellInput.current?.focus({ preventScroll: true }), []);

  const switchSheet = useCallback(
    (to: string) => {
      if (to === sheetRefId.current) return;
      sels.current.set(sheetRefId.current, selRef.current);
      sheetRefId.current = to;
      setSheetId(to);
      setEdit(null);
      setSel(sels.current.get(to) ?? { ar: 0, ac: 0, fr: 0, fc: 0 });
      requestAnimationFrame(focusGrid);
    },
    [focusGrid, setSel],
  );

  /* ---------------- editing ---------------- */

  const rawAt = (r: number, c: number) => sheet.cells[addressOf(r, c)]?.v ?? '';

  const startEdit = (text: string, mode: EditState['mode'], src: EditState['src'] = 'cell') => {
    const { ar, ac } = selRef.current;
    point.current = null;
    setEdit({ r: ar, c: ac, text, mode, src });
    setCaret(text.length);
    setSuggest(0);
    setMarquee(null);
    requestAnimationFrame(() => {
      const input = src === 'cell' ? cellInput.current : barInput.current;
      if (!input) return;
      input.focus({ preventScroll: src === 'bar' });
      input.setSelectionRange(text.length, text.length);
    });
  };

  const cancelEdit = () => {
    setEdit(null);
    point.current = null;
    focusGrid();
  };

  /** Puts what was typed into the cell (every selected cell, with `all`), then moves the selection. */
  const commitEdit = (dr: number, dc: number, all = false) => {
    const e = editRef.current;
    if (!e) return;
    const s = bookRef.current.sheets.find((x) => x.id === sheetRefId.current)!;
    const at = addressOf(e.r, e.c);
    const old = s.cells[at];
    const text = tidyFormula(e.text);
    let next = bookRef.current;
    const cur = selRef.current;
    const rg = selRange(cur);
    if (all && (rg.r1 !== rg.r2 || rg.c1 !== rg.c2)) {
      next = pasteBlock(next, s.id, { cells: [[{ v: text, s: old?.s }]], from: { r: e.r, c: e.c } }, rg).wb;
    } else if (text !== (old?.v ?? '')) {
      next = setCells(next, s.id, { [at]: { v: text, s: old?.s } });
    }
    setEdit(null);
    point.current = null;
    let moved = cur;
    if (dr || dc) {
      const r = Math.max(0, Math.min(s.rows - 1, e.r + dr));
      const c = Math.max(0, Math.min(s.cols - 1, e.c + dc));
      moved = { ar: r, ac: c, fr: r, fc: c };
    }
    if (next !== bookRef.current) apply(next, { sel: moved });
    else setSel(moved);
    focusGrid();
  };

  const updateText = (text: string, at: number) => {
    const e = editRef.current;
    if (!e) return;
    // Typing anything moves on from a reference just pointed at.
    if (point.current && (at !== point.current.e || text.length !== e.text.length)) point.current = null;
    setEdit({ ...e, text });
    setCaret(at);
    setSuggest(0);
  };

  /** Puts a reference to the cells pointed at into the formula being typed. */
  const onPoint = (r: number, c: number, phase: 'down' | 'move', anchor: { r: number; c: number }): boolean => {
    const e = editRef.current;
    if (!e || !e.text.startsWith('=')) {
      if (e && phase === 'down') commitEdit(0, 0);
      return false;
    }
    const input = e.src === 'cell' ? cellInput.current : barInput.current;
    const at = input?.selectionStart ?? e.text.length;
    const span = point.current && point.current.e === at ? point.current : canPointAt(e.text, at) ? { s: at, e: at } : null;
    if (!span) {
      if (phase === 'down') commitEdit(0, 0);
      return false;
    }
    const label = rangeLabel({ r1: anchor.r, c1: anchor.c, r2: r, c2: c });
    const text = e.text.slice(0, span.s) + label + e.text.slice(span.e);
    const end = span.s + label.length;
    point.current = { s: span.s, e: end };
    setEdit({ ...e, text });
    setCaret(end);
    requestAnimationFrame(() => {
      input?.focus({ preventScroll: true });
      input?.setSelectionRange(end, end);
    });
    return true;
  };

  /* ---------------- formatting ---------------- */

  const activeCell = sheet.cells[addressOf(sel.ar, sel.ac)];
  const style: CellStyle = activeCell?.s ?? {};

  const restyle = (patch: Partial<Record<keyof CellStyle, unknown>>) => {
    apply(styleRange(bookRef.current, sheet.id, range, patch));
    focusGrid();
  };
  const toggle = (key: 'bold' | 'italic' | 'underline' | 'strike') => restyle({ [key]: style[key] ? undefined : true });
  const setFormat = (format: NumberFormat | undefined, extra: Partial<CellStyle> = {}) => restyle({ format, decimals: undefined, currency: undefined, ...extra });

  const nudgeDecimals = (by: number) => {
    const v = engine.value(sheet, sel.ar, sel.ac);
    const now = typeof v === 'number' ? shownDecimals(v, engine.fmt(sheet, sel.ar, sel.ac)) : (style.decimals ?? 0);
    restyle({ decimals: Math.max(0, Math.min(10, now + by)) });
  };

  const currency = useMemo(() => localCurrency(), []);
  const CurrencyIcon = currency === 'INR' ? IndianRupee : currency === 'EUR' ? Euro : currency === 'GBP' ? PoundSterling : currency === 'USD' ? DollarSign : Coins;

  /* ---------------- rows, columns and sheets ---------------- */

  const usedEnd = (s: Sheet) => {
    let r = -1;
    let c = -1;
    for (const k of Object.keys(s.cells)) {
      if (!s.cells[k].v) continue;
      const p = parseAddress(k)!;
      r = Math.max(r, p.r);
      c = Math.max(c, p.c);
    }
    return { r, c };
  };

  const insertRows = (above: boolean) => {
    const n = range.r2 - range.r1 + 1;
    const at = above ? range.r1 : range.r2 + 1;
    apply(shiftAxis(bookRef.current, sheet.id, 'row', at, n, false), { sel: { ar: at, ac: sel.ac, fr: at + n - 1, fc: sel.ac } });
  };
  const insertCols = (left: boolean) => {
    const n = range.c2 - range.c1 + 1;
    const at = left ? range.c1 : range.c2 + 1;
    apply(shiftAxis(bookRef.current, sheet.id, 'col', at, n, false), { sel: { ar: sel.ar, ac: at, fr: sel.ar, fc: at + n - 1 } });
  };
  const deleteRows = () => {
    const r = range.r1;
    apply(shiftAxis(bookRef.current, sheet.id, 'row', range.r1, range.r2 - range.r1 + 1, true), { sel: { ar: r, ac: sel.ac, fr: r, fc: sel.ac } });
  };
  const deleteCols = () => {
    const c = range.c1;
    apply(shiftAxis(bookRef.current, sheet.id, 'col', range.c1, range.c2 - range.c1 + 1, true), { sel: { ar: sel.ar, ac: c, fr: sel.ar, fc: c } });
  };

  /** Sorts the selected rows, or with one row selected the sheet's rows under any frozen ones, by the active column. */
  const sort = (ascending: boolean, col = sel.ac) => {
    const end = usedEnd(sheet);
    const area: Range =
      range.r2 > range.r1 && range.r2 - range.r1 < sheet.rows - 1
        ? range
        : { r1: Math.min(sheet.freeze ?? 0, sheet.rows - 1), c1: 0, r2: Math.max(end.r, 0), c2: Math.max(end.c, col) };
    if (area.r2 <= area.r1) return;
    apply(sortRange(bookRef.current, sheet.id, area, col, ascending));
    focusGrid();
  };

  const fitColumn = (c: number) => {
    let w = 40;
    for (const [k, cell] of Object.entries(sheet.cells)) {
      const p = parseAddress(k)!;
      if (p.c !== c || !cell.v) continue;
      w = Math.max(w, textWidth(engine.display(sheet, p.r, p.c).text, !!cell.s?.bold) + 18);
    }
    return Math.min(560, Math.ceil(w));
  };

  const resize = (c: number, width: number | null) => {
    const cols = c >= range.c1 && c <= range.c2 && range.r1 === 0 && range.r2 === sheet.rows - 1 ? [...Array(range.c2 - range.c1 + 1).keys()].map((i) => range.c1 + i) : [c];
    apply(
      updateSheet(bookRef.current, sheet.id, (s) => {
        const widths = { ...(s.widths ?? {}) };
        for (const col of cols) widths[col] = width ?? fitColumn(col);
        return { ...s, widths };
      }),
    );
  };

  const setFreeze = (rows: number) => {
    apply(updateSheet(bookRef.current, sheet.id, (s) => ({ ...s, freeze: rows > 0 ? Math.min(rows, 20, s.rows - 1) : undefined })));
    focusGrid();
  };

  const newSheet = () => {
    const made = addSheet(bookRef.current, sheet.id);
    sels.current.set(sheetRefId.current, selRef.current);
    apply(made.wb, { sheet: made.id, sel: { ar: 0, ac: 0, fr: 0, fc: 0 } });
    requestAnimationFrame(focusGrid);
  };

  /* ---------------- copying and pasting ---------------- */

  const copyText = (rg: Range) => {
    const rows: string[][] = [];
    const html: string[] = [];
    for (let r = rg.r1; r <= rg.r2; r++) {
      const row: string[] = [];
      const tds: string[] = [];
      for (let c = rg.c1; c <= rg.c2; c++) {
        const shown = engine.display(sheet, r, c).text;
        row.push(shown);
        const s = sheet.cells[addressOf(r, c)]?.s;
        const css = [s?.bold && 'font-weight:bold', s?.italic && 'font-style:italic', s?.color && `color:${s.color}`].filter(Boolean).join(';');
        tds.push(`<td${css ? ` style="${css}"` : ''}>${escapeHtml(shown)}</td>`);
      }
      rows.push(row);
      html.push(`<tr>${tds.join('')}</tr>`);
    }
    return { text: toDelimited(rows, '\t'), html: `<table><tbody>${html.join('')}</tbody></table>` };
  };

  const onCopy = (e: ClipboardEvent<HTMLInputElement>, cut: boolean) => {
    if (editRef.current) return;
    e.preventDefault();
    const { text, html } = copyText(range);
    e.clipboardData.setData('text/plain', text);
    e.clipboardData.setData('text/html', html);
    clip = { text, block: takeBlock(sheet, range), book: id, sheet: sheet.id, range, cut };
    setMarquee({ sheet: sheet.id, range });
  };

  const pasteRows = (rows: string[][]) => {
    if (!rows.length) return;
    const tooMany = rows.length + range.r1 > MAX_ROWS || Math.max(...rows.map((r) => r.length)) + range.c1 > MAX_COLS;
    const block: Block = { cells: rows.map((r) => r.map((v) => (v === '' ? null : { v }))), from: { r: range.r1, c: range.c1 } };
    const out = pasteBlock(bookRef.current, sheet.id, block, rows.length === 1 && rows[0].length === 1 ? range : { r1: range.r1, c1: range.c1, r2: range.r1, c2: range.c1 }, true);
    apply(out.wb, { sel: { ar: out.range.r1, ac: out.range.c1, fr: out.range.r2, fc: out.range.c2 } });
    if (tooMany) hooks.current.onNotice(`Only the first ${MAX_ROWS.toLocaleString()} rows and ${MAX_COLS} columns fit in a sheet.`);
  };

  const pasteText = (text: string, html: string) => {
    const valuesOnly = pasteValues.current;
    pasteValues.current = false;
    if (clip && clip.text === text) {
      const c = clip;
      const block: Block = c.cut ? { ...c.block, from: { r: range.r1, c: range.c1 } } : c.block;
      const target = c.block.cells.length === 1 && c.block.cells[0].length === 1 ? range : { r1: range.r1, c1: range.c1, r2: range.r1, c2: range.c1 };
      let next = pasteBlock(bookRef.current, sheet.id, block, target, valuesOnly);
      if (c.cut && c.book === id) {
        // Moving: the cells left behind are emptied, unless the paste landed on them.
        const landed = next.range;
        const keep = (r: number, col: number) => c.sheet === sheet.id && r >= landed.r1 && r <= landed.r2 && col >= landed.c1 && col <= landed.c2;
        const empty: Record<string, Cell | null> = {};
        for (const [k, r, col] of addresses(c.range)) if (!keep(r, col)) empty[k] = null;
        next = { ...next, wb: setCells(next.wb, c.sheet, empty) };
        clip = null;
        setMarquee(null);
      }
      apply(next.wb, { sel: { ar: next.range.r1, ac: next.range.c1, fr: next.range.r2, fc: next.range.c2 } });
      return;
    }
    const fromTable = html && /<table[\s>]/i.test(html) ? tableRows(html) : null;
    pasteRows(fromTable ?? (text.includes('\t') || text.includes('\n') ? parseDelimited(text, '\t') : [[text.replace(/\r?\n$/, '')]]));
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    if (editRef.current) return;
    e.preventDefault();
    pasteText(e.clipboardData.getData('text/plain'), e.clipboardData.getData('text/html'));
  };

  const copyFromMenu = async (cut: boolean) => {
    const { text, html } = copyText(range);
    clip = { text, block: takeBlock(sheet, range), book: id, sheet: sheet.id, range, cut };
    setMarquee({ sheet: sheet.id, range });
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]);
    } catch {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        hooks.current.onNotice(`Press ${MOD}${cut ? 'X' : 'C'} to ${cut ? 'cut' : 'copy'}.`);
      }
    }
  };

  const pasteFromMenu = async () => {
    try {
      const text = await navigator.clipboard.readText();
      pasteText(text, '');
    } catch {
      hooks.current.onNotice(`Press ${MOD}V to paste.`);
    }
  };

  /* ---------------- keys ---------------- */

  const moveBy = (dr: number, dc: number, extend: boolean, jump: boolean) => {
    const s = selRef.current;
    const [r0, c0] = extend ? [s.fr, s.fc] : [s.ar, s.ac];
    let r = r0;
    let c = c0;
    if (jump) [r, c] = edgeFrom(sheet, r0, c0, dr, dc);
    else {
      r = r0 + dr;
      c = c0 + dc;
    }
    r = Math.max(0, Math.min(sheet.rows - 1, r));
    c = Math.max(0, Math.min(sheet.cols - 1, c));
    setSel(extend ? { ...s, fr: r, fc: c } : { ar: r, ac: c, fr: r, fc: c });
  };

  const suggestions = useMemo(() => {
    if (!edit || !edit.text.startsWith('=')) return [];
    const at = nameAt(edit.text, caret);
    if (!at || caret < edit.text.length && /[\w.(]/.test(edit.text[caret])) return [];
    const want = at.name.toUpperCase();
    return FUNCTION_NAMES.filter((n) => n.startsWith(want) && n !== want).slice(0, 8);
  }, [edit, caret]);
  const hintFn = edit ? functionAt(edit.text, caret) : null;

  const acceptSuggestion = (name: string) => {
    const e = editRef.current;
    if (!e) return;
    const at = nameAt(e.text, caret);
    if (!at) return;
    const text = `${e.text.slice(0, at.s)}${name}(${e.text.slice(caret)}`;
    const end = at.s + name.length + 1;
    setEdit({ ...e, text });
    setCaret(end);
    requestAnimationFrame(() => {
      const input = e.src === 'cell' ? cellInput.current : barInput.current;
      input?.focus({ preventScroll: true });
      input?.setSelectionRange(end, end);
    });
  };

  /** Keys while typing in a cell or the formula bar. */
  const editKeys = (e: KeyboardEvent<HTMLInputElement>) => {
    const ed = editRef.current!;
    const mod = e.metaKey || e.ctrlKey;
    if (suggestions.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setSuggest((i) => (i + (e.key === 'ArrowDown' ? 1 : suggestions.length - 1)) % suggestions.length);
        return;
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !mod)) {
        e.preventDefault();
        acceptSuggestion(suggestions[suggest] ?? suggestions[0]);
        return;
      }
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      commitEdit(mod ? 0 : e.shiftKey ? -1 : 1, 0, mod);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      commitEdit(0, e.shiftKey ? -1 : 1);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    } else if (e.key === 'F2') {
      e.preventDefault();
      setEdit({ ...ed, mode: ed.mode === 'enter' ? 'edit' : 'enter' });
    } else if (ed.mode === 'enter' && ed.src === 'cell' && !e.shiftKey && !mod && !ed.text.startsWith('=') && e.key.startsWith('Arrow')) {
      e.preventDefault();
      const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key] as [number, number];
      commitEdit(d[0], d[1]);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (editRef.current) return editKeys(e);
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key;
    const arrows: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const done = () => e.preventDefault();
    if (arrows[key]) {
      done();
      moveBy(arrows[key][0], arrows[key][1], e.shiftKey, mod);
    } else if (key === 'Tab') {
      done();
      moveBy(0, e.shiftKey ? -1 : 1, false, false);
    } else if (key === 'Enter') {
      done();
      if (e.shiftKey) moveBy(-1, 0, false, false);
      else startEdit(rawAt(sel.ar, sel.ac), 'edit');
    } else if (key === 'F2') {
      done();
      startEdit(rawAt(sel.ar, sel.ac), 'edit');
    } else if (key === 'Escape') {
      if (marquee) {
        done();
        setMarquee(null);
        clip = null;
      }
    } else if (key === 'Backspace' || key === 'Delete') {
      done();
      apply(clearRange(bookRef.current, sheet.id, range));
    } else if (key === 'Home') {
      done();
      const r = mod ? 0 : sel.fr;
      setSel(e.shiftKey ? { ...sel, fr: r, fc: 0 } : { ar: r, ac: 0, fr: r, fc: 0 });
    } else if (key === 'End' && mod) {
      done();
      const end = usedEnd(sheet);
      const r = Math.max(0, end.r);
      const c = Math.max(0, end.c);
      setSel(e.shiftKey ? { ...sel, fr: r, fc: c } : { ar: r, ac: c, fr: r, fc: c });
    } else if (key === 'PageDown' || key === 'PageUp') {
      done();
      moveBy((key === 'PageDown' ? 1 : -1) * metrics.current.pageRows, 0, e.shiftKey, false);
    } else if (mod && !e.altKey) {
      const k = key.toLowerCase();
      if (k === 'a') {
        done();
        setSel({ ar: 0, ac: 0, fr: sheet.rows - 1, fc: sheet.cols - 1 }, false);
      } else if (k === 'z') {
        done();
        travel(!e.shiftKey);
      } else if (k === 'y') {
        done();
        travel(false);
      } else if (k === 'b' || k === 'i' || k === 'u') {
        done();
        toggle(k === 'b' ? 'bold' : k === 'i' ? 'italic' : 'underline');
      } else if (k === 'd' || k === 'r') {
        done();
        const down = k === 'd';
        if (down ? range.r2 > range.r1 : range.c2 > range.c1) {
          const src = down ? { ...range, r2: range.r1 } : { ...range, c2: range.c1 };
          apply(fillRange(bookRef.current, sheet.id, src, range));
        } else if (down ? range.r1 > 0 : range.c1 > 0) {
          const src = down ? { ...range, r1: range.r1 - 1, r2: range.r1 - 1 } : { ...range, c1: range.c1 - 1, c2: range.c1 - 1 };
          apply(pasteBlock(bookRef.current, sheet.id, takeBlock(sheet, src), range).wb);
        }
      } else if (k === 'v' && e.shiftKey) {
        // The paste event follows; this one keeps only values.
        pasteValues.current = true;
      } else if (key === ';') {
        done();
        const d = new Date();
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        apply(setCells(bookRef.current, sheet.id, { [addressOf(sel.ar, sel.ac)]: { v: iso, s: activeCell?.s } }));
      }
    }
  };

  /** Typing into the cell while not editing starts editing with what was typed. */
  const onInput = (value: string, at: number) => {
    if (editRef.current) return updateText(value, at);
    const text = value.replaceAll(IDLE, '');
    if (!text) return;
    point.current = null;
    setEdit({ r: sel.ar, c: sel.ac, text, mode: 'enter', src: 'cell' });
    setCaret(text.length);
    setSuggest(0);
    setMarquee(null);
  };

  /* ---------------- the menus ---------------- */

  const onMenu = (hit: Hit, x: number, y: number) => {
    if (editRef.current) commitEdit(0, 0);
    if (hit.kind === 'cell' && !(hit.r >= range.r1 && hit.r <= range.r2 && hit.c >= range.c1 && hit.c <= range.c2)) setSel({ ar: hit.r, ac: hit.c, fr: hit.r, fc: hit.c }, false);
    if (hit.kind === 'col' && !(hit.c >= range.c1 && hit.c <= range.c2 && range.r1 === 0 && range.r2 === sheet.rows - 1))
      setSel({ ar: 0, ac: hit.c, fr: sheet.rows - 1, fc: hit.c }, false);
    if (hit.kind === 'row' && !(hit.r >= range.r1 && hit.r <= range.r2 && range.c1 === 0 && range.c2 === sheet.cols - 1))
      setSel({ ar: hit.r, ac: 0, fr: hit.r, fc: sheet.cols - 1 }, false);
    setMenu({ hit, x, y });
  };

  const menuAnchor = useMemo(() => (menu ? { getBoundingClientRect: () => new DOMRect(menu.x, menu.y, 0, 0) } : null), [menu]);
  const tabAnchor = useMemo(() => (tabMenu ? { getBoundingClientRect: () => new DOMRect(tabMenu.x, tabMenu.y, 0, 0) } : null), [tabMenu]);
  const closeMenu = () => {
    setMenu(null);
    focusGrid();
  };
  const act = (fn: () => void) => () => {
    setMenu(null);
    fn();
    focusGrid();
  };

  const rowsN = range.r2 - range.r1 + 1;
  const colsN = range.c2 - range.c1 + 1;
  const plural = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);

  /* ---------------- the board's handle ---------------- */

  useImperativeHandle(
    ref,
    () => ({
      flush,
      rename: (next) => schedule({ title: next }, 400),
      importText: (name, text) => {
        const rows = parseDelimited(text);
        if (!rows.length) return hooks.current.onNotice('That file has nothing in it.');
        const made = addSheet(bookRef.current, sheetRefId.current);
        const stem = name.replace(/\.(csv|tsv|txt)$/i, '').slice(0, 60) || 'Imported';
        let next = renameSheet(made.wb, made.id, stem);
        const cells: Record<string, Cell> = {};
        let cut = false;
        rows.forEach((row, r) =>
          row.forEach((v, c) => {
            if (r >= MAX_ROWS || c >= MAX_COLS) return void (cut = true);
            if (v !== '') cells[addressOf(r, c)] = { v };
          }),
        );
        next = setCells(next, made.id, cells);
        sels.current.set(sheetRefId.current, selRef.current);
        apply(next, { sheet: made.id, sel: { ar: 0, ac: 0, fr: 0, fc: 0 } });
        hooks.current.onNotice(cut ? `Imported the first ${MAX_ROWS.toLocaleString()} rows and ${MAX_COLS} columns.` : `Imported ${rows.length.toLocaleString()} rows as “${next.sheets.find((s) => s.id === made.id)?.name}”.`);
      },
      exportCsv: (title) => {
        const s = bookRef.current.sheets.find((x) => x.id === sheetRefId.current)!;
        const eng = new Engine(bookRef.current);
        let lastR = -1;
        let lastC = -1;
        for (const k of Object.keys(s.cells)) {
          const p = parseAddress(k)!;
          lastR = Math.max(lastR, p.r);
          lastC = Math.max(lastC, p.c);
        }
        const rows: string[][] = [];
        for (let r = 0; r <= lastR; r++) {
          const row: string[] = [];
          for (let c = 0; c <= lastC; c++) row.push(eng.display(s, r, c).text);
          rows.push(row);
        }
        const safe = (x: string) => x.replace(/[\\/:*?"<>|]+/g, ' ').trim();
        return { name: `${safe(title || 'Workbook')} - ${safe(s.name)}.csv`, text: toDelimited(rows) };
      },
    }),
    [apply, flush, schedule],
  );

  /* ---------------- what's shown ---------------- */

  const refs = useMemo(() => {
    if (!edit || !edit.text.startsWith('=')) return [];
    const out: { range: Range; color: string }[] = [];
    referencesIn(edit.text).forEach((ref, i) => {
      if (ref.sheet !== null && ref.sheet.toLowerCase() !== sheet.name.toLowerCase()) return;
      out.push({ range: targetRange(ref.target, sheet), color: REF_COLORS[i % REF_COLORS.length] });
    });
    return out;
  }, [edit, sheet]);

  const status = useMemo(() => {
    if (range.r1 === range.r2 && range.c1 === range.c2) return null;
    const area = (range.r2 - range.r1 + 1) * (range.c2 - range.c1 + 1);
    let sum = 0;
    let nums = 0;
    let count = 0;
    let fmt = null as ReturnType<Engine['fmt']>;
    const visit = (r: number, c: number) => {
      const v = engine.value(sheet, r, c);
      if (v === null || v === '' || v instanceof FErr) return;
      count++;
      if (typeof v === 'number') {
        sum += v;
        nums++;
        fmt ??= engine.fmt(sheet, r, c);
      }
    };
    if (area <= 50000) {
      for (let r = range.r1; r <= range.r2; r++) for (let c = range.c1; c <= range.c2; c++) visit(r, c);
    } else {
      for (const k of Object.keys(sheet.cells)) {
        const p = parseAddress(k)!;
        if (p.r >= range.r1 && p.r <= range.r2 && p.c >= range.c1 && p.c <= range.c2) visit(p.r, p.c);
      }
    }
    if (!count) return null;
    const show = (n: number) => formatNumber(n, fmt && fmt.kind !== 'date' && fmt.kind !== 'time' && fmt.kind !== 'datetime' && fmt.kind !== 'text' ? fmt : null);
    return { sum: nums ? show(Number(sum.toPrecision(15))) : null, avg: nums ? show(Number((sum / nums).toPrecision(15))) : null, count };
  }, [engine, sheet, range.r1, range.r2, range.c1, range.c2]);

  const activeShown = engine.display(sheet, sel.ar, sel.ac);
  const label = `${addressOf(sel.ar, sel.ac)}${activeShown.text ? `, ${activeShown.text}` : ', empty'}${activeShown.error ? `, ${activeShown.error}` : ''}`;
  const barValue = edit ? edit.text : rawAt(sel.ar, sel.ac);
  const editorEl = edit ? (edit.src === 'cell' ? cellInput.current : barInput.current) : null;

  const fmtMenu = useAnchoredToggle();
  const colorMenu = useAnchoredToggle();
  const fillMenu = useAnchoredToggle();
  const sumMenu = useAnchoredToggle();
  const freezeMenu = useAnchoredToggle();
  const sortMenu = useAnchoredToggle();

  const autoSum = (fn: string) => {
    sumMenu.close();
    const { ar, ac } = sel;
    // Like AutoSum: the run of numbers just above the cell, or just to its left.
    const numberAt = (r: number, c: number) => typeof engine.value(sheet, r, c) === 'number';
    let r = ar - 1;
    while (r >= 0 && numberAt(r, ac)) r--;
    let text: string;
    if (r < ar - 1) text = `=${fn}(${rangeLabel({ r1: r + 1, c1: ac, r2: ar - 1, c2: ac })})`;
    else {
      let c = ac - 1;
      while (c >= 0 && numberAt(ar, c)) c--;
      text = c < ac - 1 ? `=${fn}(${rangeLabel({ r1: ar, c1: c + 1, r2: ar, c2: ac - 1 })})` : `=${fn}()`;
    }
    startEdit(text.endsWith('()') ? text.slice(0, -1) : text, 'edit');
  };

  const currentFmt = style.format;
  const tool = (props: { label: string; tip?: string; on?: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) => (
    <button
      key={props.label}
      type="button"
      className={`tool-btn${props.on ? ' is-active' : ''}`}
      aria-label={props.label}
      aria-pressed={props.on}
      data-tip={props.tip ?? props.label}
      disabled={props.disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={props.onClick}
    >
      {props.children}
    </button>
  );

  return (
    <div className="wb-board">
      <div className="wb-toolbar toolbar" role="toolbar" aria-label="Workbook formatting">
        {tool({ label: 'Undo', tip: `Undo  ${MOD}Z`, onClick: () => travel(true), disabled: !undo.current.length, children: <Undo2 size={16} /> })}
        {tool({ label: 'Redo', tip: `Redo  ${MOD}⇧Z`, onClick: () => travel(false), disabled: !redo.current.length, children: <Redo2 size={16} /> })}
        <span className="tool-sep" />
        {tool({ label: 'Currency', on: currentFmt === 'currency', onClick: () => setFormat(currentFmt === 'currency' ? undefined : 'currency', currentFmt === 'currency' ? {} : { currency }), children: <CurrencyIcon size={16} /> })}
        {tool({ label: 'Percent', on: currentFmt === 'percent', onClick: () => setFormat(currentFmt === 'percent' ? undefined : 'percent'), children: <Percent size={16} /> })}
        {tool({ label: 'Fewer decimal places', onClick: () => nudgeDecimals(-1), children: <DecimalsArrowLeft size={16} /> })}
        {tool({ label: 'More decimal places', onClick: () => nudgeDecimals(1), children: <DecimalsArrowRight size={16} /> })}
        <button ref={fmtMenu.ref} type="button" className={`tool-btn wb-fmt-btn${fmtMenu.open ? ' is-active' : ''}`} aria-label="Number format" aria-haspopup="menu" aria-expanded={fmtMenu.open} data-tip="Number format" onMouseDown={(e) => e.preventDefault()} onClick={fmtMenu.toggle}>
          123
          <ChevronDown size={13} />
        </button>
        <Popover anchor={fmtMenu.anchor} open={fmtMenu.open} onClose={fmtMenu.close} menu className="menu wb-fmt-menu" label="Number format">
          {(
            [
              [undefined, 'Automatic', 'As typed'],
              ['text', 'Plain text', 'Shown as typed, never a formula'],
              ['number', 'Number', formatNumber(1234.5, { kind: 'number', decimals: 2, group: true })],
              ['percent', 'Percent', formatNumber(0.1234, { kind: 'percent', decimals: 2 })],
              ['currency', 'Currency', formatNumber(1234.5, { kind: 'currency', code: currency, decimals: 2 })],
              ['date', 'Date', formatNumber(46383, { kind: 'date', iso: false })],
              ['time', 'Time', formatNumber(0.7708333, { kind: 'time', seconds: false })],
              ['datetime', 'Date and time', formatNumber(46383.7708333, { kind: 'datetime' })],
            ] as [NumberFormat | undefined, string, string][]
          ).map(([f, name, eg]) => (
            <MenuItem
              key={name}
              active={currentFmt === f}
              hint={eg}
              onSelect={() => {
                fmtMenu.close();
                setFormat(f, f === 'currency' ? { currency } : {});
              }}
            >
              {name}
            </MenuItem>
          ))}
        </Popover>
        <span className="tool-sep" />
        {tool({ label: 'Bold', tip: `Bold  ${MOD}B`, on: !!style.bold, onClick: () => toggle('bold'), children: <Bold size={16} /> })}
        {tool({ label: 'Italic', tip: `Italic  ${MOD}I`, on: !!style.italic, onClick: () => toggle('italic'), children: <Italic size={16} /> })}
        {tool({ label: 'Underline', tip: `Underline  ${MOD}U`, on: !!style.underline, onClick: () => toggle('underline'), children: <Underline size={16} /> })}
        {tool({ label: 'Strikethrough', on: !!style.strike, onClick: () => toggle('strike'), children: <Strikethrough size={16} /> })}
        <button ref={colorMenu.ref} type="button" className={`tool-btn color-btn${colorMenu.open ? ' is-active' : ''}`} aria-label="Text colour" aria-haspopup="dialog" data-tip="Text colour" onMouseDown={(e) => e.preventDefault()} onClick={colorMenu.toggle}>
          <Baseline size={16} />
          <span className="color-bar" style={{ background: style.color ?? 'var(--ink)' }} />
        </button>
        <Popover anchor={colorMenu.anchor} open={colorMenu.open} onClose={colorMenu.close} className="swatch-popover" label="Text colour">
          <div className="swatch-title">Text colour</div>
          <div className="swatch-grid">
            {TEXT_COLORS.map((c) => (
              <button
                key={c.label}
                type="button"
                className={`text-swatch${(style.color ?? null) === c.value ? ' is-current' : ''}`}
                style={{ color: c.value ?? 'var(--ink)' }}
                aria-label={c.label}
                data-tip={c.label}
                onClick={() => {
                  colorMenu.close();
                  restyle({ color: c.value ?? undefined });
                }}
              >
                A
              </button>
            ))}
          </div>
        </Popover>
        <button ref={fillMenu.ref} type="button" className={`tool-btn color-btn${fillMenu.open ? ' is-active' : ''}`} aria-label="Fill colour" aria-haspopup="dialog" data-tip="Fill colour" onMouseDown={(e) => e.preventDefault()} onClick={fillMenu.toggle}>
          <PaintBucket size={16} />
          <span className={`color-bar${style.fill ? ` cell-${style.fill}` : ''}`} style={style.fill ? undefined : { background: 'var(--line-strong)' }} />
        </button>
        <Popover anchor={fillMenu.anchor} open={fillMenu.open} onClose={fillMenu.close} className="swatch-popover" label="Fill colour">
          <div className="swatch-title">Fill colour</div>
          <div className="swatch-grid cells">
            {TINTS.map((t) => (
              <button
                key={t.label}
                type="button"
                className={`cell-swatch${t.key ? ` cell-${t.key}` : ' is-none'}${(style.fill ?? null) === t.key ? ' is-current' : ''}`}
                aria-label={t.label}
                data-tip={t.label}
                onClick={() => {
                  fillMenu.close();
                  restyle({ fill: t.key ?? undefined });
                }}
              />
            ))}
          </div>
        </Popover>
        <span className="tool-sep" />
        {(['left', 'center', 'right'] as Align[]).map((a) =>
          tool({
            label: `Align ${a === 'center' ? 'centre' : a}`,
            on: style.align === a,
            onClick: () => restyle({ align: style.align === a ? undefined : a }),
            children: a === 'left' ? <AlignLeft size={16} /> : a === 'center' ? <AlignCenter size={16} /> : <AlignRight size={16} />,
          }),
        )}
        <span className="tool-sep" />
        <button ref={sumMenu.ref} type="button" className={`tool-btn wb-menu-btn${sumMenu.open ? ' is-active' : ''}`} aria-label="Functions" aria-haspopup="menu" aria-expanded={sumMenu.open} data-tip="Functions" onMouseDown={(e) => e.preventDefault()} onClick={sumMenu.toggle}>
          <Sigma size={16} />
          <ChevronDown size={13} />
        </button>
        <Popover anchor={sumMenu.anchor} open={sumMenu.open} onClose={sumMenu.close} menu className="menu" label="Functions">
          {['SUM', 'AVERAGE', 'COUNT', 'MAX', 'MIN'].map((fn) => (
            <MenuItem key={fn} hint={FUNCTION_HELP[fn][1]} onSelect={() => autoSum(fn)}>
              {fn}
            </MenuItem>
          ))}
          <MenuSeparator />
          <MenuLabel>Type = in a cell for any of {FUNCTION_NAMES.length} functions</MenuLabel>
        </Popover>
        <button ref={sortMenu.ref} type="button" className={`tool-btn wb-menu-btn${sortMenu.open ? ' is-active' : ''}`} aria-label="Sort" aria-haspopup="menu" aria-expanded={sortMenu.open} data-tip="Sort" onMouseDown={(e) => e.preventDefault()} onClick={sortMenu.toggle}>
          <ArrowDownAZ size={16} />
          <ChevronDown size={13} />
        </button>
        <Popover anchor={sortMenu.anchor} open={sortMenu.open} onClose={sortMenu.close} menu className="menu" label="Sort">
          <MenuLabel>{rowsN > 1 && rowsN < sheet.rows ? `Rows ${range.r1 + 1}–${range.r2 + 1}` : 'The sheet'}, by column {addressOf(0, sel.ac).replace(/\d+$/, '')}</MenuLabel>
          <MenuItem icon={<ArrowDownAZ size={16} />} onSelect={() => (sortMenu.close(), sort(true))}>
            Sort A to Z
          </MenuItem>
          <MenuItem icon={<ArrowUpZA size={16} />} onSelect={() => (sortMenu.close(), sort(false))}>
            Sort Z to A
          </MenuItem>
        </Popover>
        <button ref={freezeMenu.ref} type="button" className={`tool-btn wb-menu-btn${freezeMenu.open || sheet.freeze ? ' is-active' : ''}`} aria-label="Freeze rows" aria-haspopup="menu" aria-expanded={freezeMenu.open} data-tip="Freeze rows" onMouseDown={(e) => e.preventDefault()} onClick={freezeMenu.toggle}>
          <Pin size={16} />
          <ChevronDown size={13} />
        </button>
        <Popover anchor={freezeMenu.anchor} open={freezeMenu.open} onClose={freezeMenu.close} menu className="menu" label="Freeze rows">
          <MenuLabel>Keep rows in view while scrolling</MenuLabel>
          <MenuItem active={!sheet.freeze} onSelect={() => (freezeMenu.close(), setFreeze(0))}>
            No rows
          </MenuItem>
          <MenuItem active={sheet.freeze === 1} onSelect={() => (freezeMenu.close(), setFreeze(1))}>
            1 row
          </MenuItem>
          <MenuItem active={sheet.freeze === 2} onSelect={() => (freezeMenu.close(), setFreeze(2))}>
            2 rows
          </MenuItem>
          {sel.ar > 1 && sel.ar < 20 && (
            <MenuItem active={sheet.freeze === sel.ar + 1} onSelect={() => (freezeMenu.close(), setFreeze(sel.ar + 1))}>
              Up to row {sel.ar + 1}
            </MenuItem>
          )}
        </Popover>
      </div>

      <div className="wb-formula">
        <input
          className="wb-namebox"
          aria-label="Cell or range: type one to go there"
          value={nameBox ?? rangeLabel(range)}
          spellCheck={false}
          onFocus={(e) => {
            setNameBox(rangeLabel(range));
            requestAnimationFrame(() => e.target.select());
          }}
          onChange={(e) => setNameBox(e.target.value)}
          onBlur={() => setNameBox(null)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              setNameBox(null);
              focusGrid();
            } else if (e.key === 'Enter') {
              e.preventDefault();
              const [a, b] = (nameBox ?? '').trim().split(':');
              const p1 = parseAddress(a ?? '');
              const p2 = b ? parseAddress(b) : p1;
              if (p1 && p2) setSel({ ar: p1.r, ac: p1.c, fr: p2.r, fc: p2.c });
              else hooks.current.onNotice('Type a cell such as B12, or a range such as A1:C5.');
              setNameBox(null);
              focusGrid();
            }
          }}
        />
        <span className="wb-fx" aria-hidden>
          fx
        </span>
        <input
          ref={barInput}
          className="wb-bar-input"
          aria-label={`Contents of ${addressOf(sel.ar, sel.ac)}`}
          value={barValue}
          spellCheck={false}
          autoComplete="off"
          onFocus={() => {
            if (!editRef.current) {
              point.current = null;
              setEdit({ r: sel.ar, c: sel.ac, text: rawAt(sel.ar, sel.ac), mode: 'edit', src: 'bar' });
              setMarquee(null);
            } else if (editRef.current.src !== 'bar') setEdit({ ...editRef.current, src: 'bar', mode: 'edit' });
          }}
          onChange={(e) => updateText(e.target.value, e.target.selectionStart ?? e.target.value.length)}
          onKeyDown={(e) => editRef.current && editKeys(e)}
          onKeyUp={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
          onClick={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
          onBlur={(e) => {
            // Leaving the bar for somewhere other than the grid keeps what was typed.
            const to = e.relatedTarget as HTMLElement | null;
            if (editRef.current?.src === 'bar' && to && !to.closest('.wb-board')) commitEdit(0, 0);
          }}
        />
      </div>

      <Grid
        sheet={sheet}
        engine={engine}
        sel={sel}
        onSelect={(s) => {
          setSel(s, false);
          if (marquee && !clip) setMarquee(null);
        }}
        edit={edit}
        inputRef={cellInput}
        onInput={onInput}
        onKeyDown={onKeyDown}
        onCopy={onCopy}
        onPaste={onPaste}
        onCaret={setCaret}
        onPoint={onPoint}
        onDoubleClick={(r, c) => {
          setSel({ ar: r, ac: c, fr: r, fc: c }, false);
          selRef.current = { ar: r, ac: c, fr: r, fc: c };
          startEdit(rawAt(r, c), 'edit');
        }}
        onMenu={onMenu}
        onResize={resize}
        onFill={(target) => {
          apply(fillRange(bookRef.current, sheet.id, range, target), { sel: { ar: target.r1, ac: target.c1, fr: target.r2, fc: target.c2 } });
          focusGrid();
        }}
        onAddRows={() => apply(updateSheet(bookRef.current, sheet.id, (s) => ({ ...s, rows: Math.min(MAX_ROWS, s.rows + 100) })))}
        marquee={marquee && marquee.sheet === sheet.id ? marquee.range : null}
        refs={refs}
        reveal={reveal}
        metrics={metrics}
        label={label}
      />

      <div className="wb-tabs">
        <button type="button" className="wb-add-sheet" aria-label="Add sheet" data-tip="Add sheet" onClick={newSheet}>
          <Plus size={16} />
        </button>
        <div className="wb-tab-list" role="tablist" aria-label="Sheets">
          {book.sheets.map((s, i) =>
            renaming === s.id ? (
              <input
                key={s.id}
                className="wb-tab-rename"
                defaultValue={s.name}
                aria-label="Sheet name"
                autoFocus
                onFocus={(e) => e.target.select()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                  if (e.key === 'Escape') {
                    // Taken here: in the quick note an Esc no one takes closes the card.
                    e.preventDefault();
                    e.currentTarget.value = s.name;
                    e.currentTarget.blur();
                  }
                }}
                onBlur={(e) => {
                  setRenaming(null);
                  const name = e.target.value.trim();
                  if (name && name !== s.name) {
                    if (book.sheets.some((o) => o.id !== s.id && o.name.toLowerCase() === name.toLowerCase())) hooks.current.onNotice(`There’s already a sheet called “${name}”.`);
                    else apply(renameSheet(bookRef.current, s.id, name));
                  }
                  focusGrid();
                }}
                style={{ width: Math.max(64, textWidth(s.name) + 28) }}
              />
            ) : (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={s.id === sheet.id}
                className={`wb-tab${s.id === sheet.id ? ' is-current' : ''}`}
                onClick={() => switchSheet(s.id)}
                onDoubleClick={() => setRenaming(s.id)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  switchSheet(s.id);
                  setTabMenu({ id: s.id, x: e.clientX, y: e.clientY });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                    const next = book.sheets[i + (e.key === 'ArrowRight' ? 1 : -1)];
                    if (next) switchSheet(next.id);
                  }
                }}
                data-tip={s.id === sheet.id ? 'Double-click to rename' : undefined}
              >
                {s.name}
                {s.id === sheet.id && (
                  <span
                    className="wb-tab-caret"
                    role="button"
                    aria-label={`Actions for ${s.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                      setTabMenu({ id: s.id, x: r.left, y: r.top });
                    }}
                  >
                    <ChevronDown size={13} />
                  </span>
                )}
              </button>
            ),
          )}
        </div>
        {status && (
          <div className="wb-status" aria-live="polite">
            {status.sum !== null && (
              <span>
                Sum <b>{status.sum}</b>
              </span>
            )}
            {status.avg !== null && (
              <span>
                Average <b>{status.avg}</b>
              </span>
            )}
            <span>
              Count <b>{status.count.toLocaleString()}</b>
            </span>
          </div>
        )}
      </div>

      {editorEl && (suggestions.length > 0 || (hintFn && FUNCTION_HELP[hintFn])) && (
        <Popover anchor={editorEl} open onClose={() => setSuggest(0)} autoFocus={false} placement="bottom-start" gap={4} className="wb-suggest" label="Functions">
          {suggestions.length > 0 ? (
            <ul role="listbox" aria-label="Functions">
              {suggestions.map((n, i) => (
                <li key={n} role="option" aria-selected={i === suggest} className={i === suggest ? 'is-active' : undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => acceptSuggestion(n)}>
                  <span className="wb-suggest-name">{n}</span>
                  <span className="wb-suggest-desc">{FUNCTION_HELP[n][1]}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="wb-hint">
              <code>
                {hintFn}({FUNCTION_HELP[hintFn!][0]})
              </code>
              <span>{FUNCTION_HELP[hintFn!][1]}</span>
            </div>
          )}
        </Popover>
      )}

      <Popover anchor={menuAnchor} open={!!menu} onClose={closeMenu} menu className="menu" placement="bottom-start" label="Cell actions">
        {menu?.hit.kind === 'cell' && (
          <>
            <MenuItem hint={`${MOD}X`} onSelect={act(() => void copyFromMenu(true))}>
              Cut
            </MenuItem>
            <MenuItem hint={`${MOD}C`} onSelect={act(() => void copyFromMenu(false))}>
              Copy
            </MenuItem>
            <MenuItem hint={`${MOD}V`} onSelect={act(() => void pasteFromMenu())}>
              Paste
            </MenuItem>
            <MenuSeparator />
          </>
        )}
        {menu?.hit.kind !== 'col' && (
          <>
            <MenuItem onSelect={act(() => insertRows(true))}>Insert {plural(rowsN, 'row', 'rows')} above</MenuItem>
            <MenuItem onSelect={act(() => insertRows(false))}>Insert {plural(rowsN, 'row', 'rows')} below</MenuItem>
          </>
        )}
        {menu?.hit.kind !== 'row' && (
          <>
            <MenuItem onSelect={act(() => insertCols(true))}>Insert {plural(colsN, 'column', 'columns')} left</MenuItem>
            <MenuItem onSelect={act(() => insertCols(false))}>Insert {plural(colsN, 'column', 'columns')} right</MenuItem>
          </>
        )}
        {menu?.hit.kind !== 'col' && (
          <MenuItem danger disabled={rowsN >= sheet.rows} onSelect={act(deleteRows)}>
            Delete {plural(rowsN, 'row', 'rows')}
          </MenuItem>
        )}
        {menu?.hit.kind !== 'row' && (
          <MenuItem danger disabled={colsN >= sheet.cols} onSelect={act(deleteCols)}>
            Delete {plural(colsN, 'column', 'columns')}
          </MenuItem>
        )}
        <MenuSeparator />
        <MenuItem hint="Delete" onSelect={act(() => apply(clearRange(bookRef.current, sheet.id, range)))}>
          Clear contents
        </MenuItem>
        <MenuItem onSelect={act(() => apply(clearRange(bookRef.current, sheet.id, range, true)))}>Clear contents and formatting</MenuItem>
        {menu?.hit.kind !== 'row' && (
          <>
            <MenuSeparator />
            <MenuItem icon={<ArrowDownAZ size={16} />} onSelect={act(() => sort(true, menu?.hit.kind === 'col' ? menu.hit.c : sel.ac))}>
              Sort A to Z
            </MenuItem>
            <MenuItem icon={<ArrowUpZA size={16} />} onSelect={act(() => sort(false, menu?.hit.kind === 'col' ? menu.hit.c : sel.ac))}>
              Sort Z to A
            </MenuItem>
          </>
        )}
        {menu?.hit.kind === 'col' && <MenuItem onSelect={act(() => resize(menu.hit.kind === 'col' ? menu.hit.c : sel.ac, null))}>Fit width to contents</MenuItem>}
        {menu?.hit.kind === 'row' && (
          <>
            <MenuSeparator />
            {sheet.freeze ? (
              <MenuItem onSelect={act(() => setFreeze(0))}>Unfreeze rows</MenuItem>
            ) : (
              menu.hit.r < 20 && <MenuItem onSelect={act(() => setFreeze(menu.hit.kind === 'row' ? menu.hit.r + 1 : 1))}>Freeze up to row {menu.hit.r + 1}</MenuItem>
            )}
          </>
        )}
      </Popover>

      <Popover anchor={tabAnchor} open={!!tabMenu} onClose={() => setTabMenu(null)} menu className="menu" placement="top-start" label="Sheet actions">
        {tabMenu && (
          <>
            <MenuItem onSelect={() => (setTabMenu(null), setRenaming(tabMenu.id))}>Rename</MenuItem>
            <MenuItem
              onSelect={() => {
                setTabMenu(null);
                const made = duplicateSheet(bookRef.current, tabMenu.id);
                if (made) apply(made.wb, { sheet: made.id });
              }}
            >
              Duplicate
            </MenuItem>
            <MenuItem disabled={book.sheets[0]?.id === tabMenu.id} onSelect={() => (setTabMenu(null), apply(moveSheet(bookRef.current, tabMenu.id, book.sheets.findIndex((s) => s.id === tabMenu.id) - 1)))}>
              Move left
            </MenuItem>
            <MenuItem disabled={book.sheets[book.sheets.length - 1]?.id === tabMenu.id} onSelect={() => (setTabMenu(null), apply(moveSheet(bookRef.current, tabMenu.id, book.sheets.findIndex((s) => s.id === tabMenu.id) + 1)))}>
              Move right
            </MenuItem>
            <MenuSeparator />
            <MenuItem
              danger
              disabled={book.sheets.length <= 1}
              onSelect={() => {
                setTabMenu(null);
                const i = book.sheets.findIndex((s) => s.id === tabMenu.id);
                const next = deleteSheet(bookRef.current, tabMenu.id);
                const to = next.sheets[Math.max(0, i - 1)]?.id;
                apply(next, to ? { sheet: to, sel: sels.current.get(to) ?? { ar: 0, ac: 0, fr: 0, fc: 0 } } : undefined);
                hooks.current.onNotice('Sheet deleted. Undo brings it back.');
              }}
            >
              Delete sheet
            </MenuItem>
          </>
        )}
      </Popover>
    </div>
  );
}

export default forwardRef(WorkbookBoard);

/* ---------------- helpers ---------------- */

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!);

/** The rows of the first table in pasted HTML (what Excel, Google Sheets and Numbers put on the clipboard). */
function tableRows(html: string): string[][] | null {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const table = doc.querySelector('table');
  if (!table) return null;
  const rows: string[][] = [];
  for (const tr of Array.from(table.querySelectorAll('tr'))) {
    const row: string[] = [];
    for (const td of Array.from(tr.querySelectorAll('td, th'))) {
      const text = (td.textContent ?? '').replace(/\u00a0/g, ' ').replace(/\s*\n\s*/g, ' ').trim();
      row.push(text);
      const span = Number(td.getAttribute('colspan') ?? 1);
      for (let i = 1; i < Math.min(span, 50); i++) row.push('');
    }
    rows.push(row);
  }
  return rows.length ? rows : null;
}

/** Where Ctrl+Arrow lands: the edge of the run of filled cells, or the next filled cell past a gap. */
function edgeFrom(sheet: Sheet, r: number, c: number, dr: number, dc: number): [number, number] {
  const filled = (rr: number, cc: number) => rr >= 0 && cc >= 0 && rr < sheet.rows && cc < sheet.cols && !!sheet.cells[addressOf(rr, cc)]?.v;
  const inside = (rr: number, cc: number) => rr >= 0 && cc >= 0 && rr < sheet.rows && cc < sheet.cols;
  let rr = r;
  let cc = c;
  if (filled(r, c) && filled(r + dr, c + dc)) {
    while (filled(rr + dr, cc + dc)) {
      rr += dr;
      cc += dc;
    }
    return [rr, cc];
  }
  rr += dr;
  cc += dc;
  while (inside(rr, cc) && !filled(rr, cc)) {
    rr += dr;
    cc += dc;
  }
  if (!inside(rr, cc)) return [Math.max(0, Math.min(sheet.rows - 1, rr - dr)), Math.max(0, Math.min(sheet.cols - 1, cc - dc))];
  return [rr, cc];
}

/** A formula reference's cells, for outlining them while the formula is edited. */
function targetRange(t: Target, sheet: Sheet): Range {
  switch (t.kind) {
    case 'cell':
      return { r1: t.a.r, c1: t.a.c, r2: t.a.r, c2: t.a.c };
    case 'area':
      return normal({ r1: t.a.r, c1: t.a.c, r2: t.b.r, c2: t.b.c });
    case 'cols':
      return normal({ r1: 0, c1: t.c1, r2: sheet.rows - 1, c2: t.c2 });
    case 'rows':
      return normal({ r1: t.r1, c1: 0, r2: t.r2, c2: sheet.cols - 1 });
  }
}

