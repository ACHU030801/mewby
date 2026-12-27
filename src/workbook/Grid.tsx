// The grid of a workbook's sheet: column letters and row numbers that stay in view, the cells in sight (only those
// are drawn, so a sheet of thousands of rows scrolls as lightly as a small one), the selection, and the one text field
// that takes typing for every cell. The board (WorkbookBoard.tsx) decides what keys and edits mean.
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as RPointerEvent,
  type RefObject,
} from 'react';
import { DEFAULT_WIDTH, MAX_WIDTH, MIN_WIDTH, addressOf, columnName, normal, type Range, type Sheet } from '../lib/workbook';
import type { Engine } from './formula';

export const ROW_H = 24;
export const HEAD_H = 24;
export const HEAD_W = 48;
/** The placeholder the cell field holds while not editing: selected, so typing replaces it and copying has something to copy. */
export const IDLE = '\u200b';

/** The selection: the active cell (where it started) and the opposite corner. */
export interface Sel {
  ar: number;
  ac: number;
  fr: number;
  fc: number;
}
export const selRange = (s: Sel): Range => normal({ r1: s.ar, c1: s.ac, r2: s.fr, c2: s.fc });

export interface EditState {
  r: number;
  c: number;
  text: string;
  /** Typing straight into a cell (arrows move on) or editing what's there (arrows move the caret). */
  mode: 'enter' | 'edit';
  /** Where the typing goes: the cell or the formula bar. */
  src: 'cell' | 'bar';
}

export type Hit = { kind: 'cell'; r: number; c: number } | { kind: 'col'; c: number } | { kind: 'row'; r: number } | { kind: 'corner' };

export interface GridMetrics {
  /** Rows that fit in view, for Page Up and Page Down. */
  pageRows: number;
}

interface GridProps {
  sheet: Sheet;
  engine: Engine;
  sel: Sel;
  onSelect(sel: Sel): void;
  edit: EditState | null;
  inputRef: RefObject<HTMLInputElement | null>;
  onInput(value: string, caret: number): void;
  onKeyDown(e: KeyboardEvent<HTMLInputElement>): void;
  onCopy(e: ClipboardEvent<HTMLInputElement>, cut: boolean): void;
  onPaste(e: ClipboardEvent<HTMLInputElement>): void;
  onCaret(caret: number): void;
  /** A press on a cell while editing a formula: true when it was taken to point at cells. */
  onPoint(r: number, c: number, phase: 'down' | 'move', anchor: { r: number; c: number }): boolean;
  onDoubleClick(r: number, c: number): void;
  onMenu(hit: Hit, x: number, y: number): void;
  onResize(c: number, width: number | null): void;
  onFill(target: Range): void;
  onAddRows(): void;
  /** Ranges to outline: the copied cells and, while a formula is edited, the cells it refers to. */
  marquee: Range | null;
  refs: { range: Range; color: string }[];
  /** Bumped to bring the selection's moving corner into view. */
  reveal: number;
  metrics: RefObject<GridMetrics>;
  label: string;
}

const widthOf = (sheet: Sheet, c: number) => sheet.widths?.[c] ?? DEFAULT_WIDTH;

let measurer: CanvasRenderingContext2D | null = null;
/** The width text takes in the grid's type, for fitting a column to its words. */
export function textWidth(text: string, bold = false): number {
  measurer ??= document.createElement('canvas').getContext('2d');
  if (!measurer) return text.length * 7;
  measurer.font = `${bold ? 650 : 400} 13px 'Hanken Grotesk Variable', ui-sans-serif, system-ui, sans-serif`;
  return measurer.measureText(text).width;
}

export function Grid(p: GridProps) {
  const { sheet, engine, sel, edit } = p;
  const scroller = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ top: 0, left: 0, w: 800, h: 600 });
  const [resizing, setResizing] = useState<{ c: number; width: number } | null>(null);
  const [filling, setFilling] = useState<Range | null>(null);
  const drag = useRef<null | { kind: 'cells' | 'cols' | 'rows' | 'point' | 'fill'; anchor: { r: number; c: number } }>(null);
  const lastPointer = useRef<{ x: number; y: number } | null>(null);
  const autoScroll = useRef<number | undefined>(undefined);

  const freeze = Math.min(sheet.freeze ?? 0, sheet.rows - 1);
  const frozenH = freeze * ROW_H;

  const lefts = useMemo(() => {
    const out = [0];
    for (let c = 0; c < sheet.cols; c++) out.push(out[c] + (resizing?.c === c ? resizing.width : widthOf(sheet, c)));
    return out;
  }, [sheet, resizing]);
  const totalW = lefts[sheet.cols];
  const totalH = sheet.rows * ROW_H;
  const colAt = useCallback(
    (x: number) => {
      let lo = 0;
      let hi = sheet.cols - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (lefts[mid] <= x) lo = mid;
        else hi = mid - 1;
      }
      return Math.max(0, Math.min(sheet.cols - 1, lo));
    },
    [lefts, sheet.cols],
  );

  // The scroll position and size, once a frame.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      setView((v) => (v.top === el.scrollTop && v.left === el.scrollLeft && v.w === el.clientWidth && v.h === el.clientHeight ? v : { top: el.scrollTop, left: el.scrollLeft, w: el.clientWidth, h: el.clientHeight }));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    el.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(onScroll);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', onScroll);
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  const bodyH = Math.max(0, view.h - HEAD_H - frozenH);
  p.metrics.current.pageRows = Math.max(1, Math.floor(bodyH / ROW_H) - 1);

  // Brings the selection's moving corner into view.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !p.reveal) return;
    const { fr, fc } = sel;
    const x = lefts[fc];
    const w = lefts[fc + 1] - x;
    const viewW = el.clientWidth - HEAD_W;
    if (x < el.scrollLeft) el.scrollLeft = x;
    else if (x + w > el.scrollLeft + viewW) el.scrollLeft = Math.min(x, x + w - viewW);
    if (fr >= freeze) {
      const y = (fr - freeze) * ROW_H;
      const viewH = el.clientHeight - HEAD_H - frozenH;
      if (y < el.scrollTop) el.scrollTop = y;
      else if (y + ROW_H > el.scrollTop + viewH) el.scrollTop = y + ROW_H - viewH;
    }
  }, [p.reveal]);

  // The cell field keeps its placeholder selected while not editing, so typing replaces it.
  useLayoutEffect(() => {
    const input = p.inputRef.current;
    if (!edit && input && document.activeElement === input && (input.selectionStart !== 0 || input.selectionEnd !== input.value.length)) input.select();
  });

  /* ---------------- where the pointer is ---------------- */

  const hitAt = useCallback(
    (clientX: number, clientY: number, clamp = false): Hit | null => {
      const el = scroller.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      let vx = clientX - rect.left;
      let vy = clientY - rect.top;
      if (!clamp && (vx < 0 || vy < 0 || vx >= el.clientWidth || vy >= el.clientHeight)) return null;
      if (clamp) {
        vx = Math.max(HEAD_W, Math.min(el.clientWidth - 1, vx));
        vy = Math.max(HEAD_H, Math.min(el.clientHeight - 1, vy));
      }
      if (vx < HEAD_W && vy < HEAD_H) return { kind: 'corner' };
      const c = colAt(vx - HEAD_W + el.scrollLeft);
      let r: number;
      if (vy < HEAD_H) r = -1;
      else if (vy < HEAD_H + frozenH) r = Math.floor((vy - HEAD_H) / ROW_H);
      else r = freeze + Math.floor((vy - HEAD_H - frozenH + el.scrollTop) / ROW_H);
      r = Math.min(sheet.rows - 1, r);
      if (vy < HEAD_H) return { kind: 'col', c };
      if (vx < HEAD_W) return { kind: 'row', r };
      return { kind: 'cell', r, c };
    },
    [colAt, freeze, frozenH, sheet.rows],
  );

  const focusField = () => p.inputRef.current?.focus({ preventScroll: true });

  const extendTo = useCallback(
    (h: Hit) => {
      const d = drag.current;
      if (!d) return;
      if (d.kind === 'cells' && h.kind === 'cell') p.onSelect({ ar: d.anchor.r, ac: d.anchor.c, fr: h.r, fc: h.c });
      else if (d.kind === 'cols') {
        const c = h.kind === 'cell' || h.kind === 'col' ? h.c : d.anchor.c;
        p.onSelect({ ar: 0, ac: d.anchor.c, fr: sheet.rows - 1, fc: c });
      } else if (d.kind === 'rows') {
        const r = h.kind === 'cell' || h.kind === 'row' ? h.r : d.anchor.r;
        p.onSelect({ ar: d.anchor.r, ac: 0, fr: r, fc: sheet.cols - 1 });
      } else if (d.kind === 'point' && h.kind === 'cell') p.onPoint(h.r, h.c, 'move', d.anchor);
      else if (d.kind === 'fill' && h.kind === 'cell') {
        const s = selRange(sel);
        const down = h.r > s.r2 ? h.r - s.r2 : h.r < s.r1 ? h.r - s.r1 : 0;
        const right = h.c > s.c2 ? h.c - s.c2 : h.c < s.c1 ? h.c - s.c1 : 0;
        if (!down && !right) setFilling(null);
        else if (Math.abs(down) >= Math.abs(right)) setFilling(down > 0 ? { ...s, r2: h.r } : { ...s, r1: h.r });
        else setFilling(right > 0 ? { ...s, c2: h.c } : { ...s, c1: h.c });
      }
    },
    [p.onSelect, p.onPoint, sel, sheet.rows, sheet.cols],
  );

  // While dragging past an edge, the grid scrolls on its own.
  const runAutoScroll = useCallback(() => {
    const el = scroller.current;
    const at = lastPointer.current;
    if (!el || !at || !drag.current) return;
    const rect = el.getBoundingClientRect();
    const dx = at.x < rect.left + HEAD_W ? at.x - rect.left - HEAD_W : at.x > rect.left + el.clientWidth ? at.x - rect.left - el.clientWidth : 0;
    const dy = at.y < rect.top + HEAD_H + frozenH ? at.y - rect.top - HEAD_H - frozenH : at.y > rect.top + el.clientHeight ? at.y - rect.top - el.clientHeight : 0;
    if (dx || dy) {
      el.scrollLeft += Math.max(-40, Math.min(40, dx / 2));
      el.scrollTop += Math.max(-40, Math.min(40, dy / 2));
      const h = hitAt(at.x, at.y, true);
      if (h) extendTo(h);
    }
    autoScroll.current = requestAnimationFrame(runAutoScroll);
  }, [extendTo, frozenH, hitAt]);

  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    // The resize handles and the add-rows button are their own; a press in the field being edited places the caret.
    if (e.button !== 0 || (e.target as HTMLElement).closest('.wb-resizer, .wb-more-rows, .wb-field.is-editing')) return;
    const h = hitAt(e.clientX, e.clientY);
    if (!h) return;
    e.preventDefault();
    if ((e.target as HTMLElement).closest('.wb-fill-handle')) {
      drag.current = { kind: 'fill', anchor: { r: sel.fr, c: sel.fc } };
    } else if (h.kind === 'cell') {
      if (edit && p.onPoint(h.r, h.c, 'down', { r: h.r, c: h.c })) {
        drag.current = { kind: 'point', anchor: { r: h.r, c: h.c } };
      } else if (e.shiftKey) {
        drag.current = { kind: 'cells', anchor: { r: sel.ar, c: sel.ac } };
        p.onSelect({ ...sel, fr: h.r, fc: h.c });
        focusField();
      } else {
        drag.current = { kind: 'cells', anchor: { r: h.r, c: h.c } };
        p.onSelect({ ar: h.r, ac: h.c, fr: h.r, fc: h.c });
        focusField();
      }
    } else if (h.kind === 'col') {
      const anchor = e.shiftKey ? { r: 0, c: sel.ac } : { r: 0, c: h.c };
      drag.current = { kind: 'cols', anchor };
      p.onSelect({ ar: 0, ac: anchor.c, fr: sheet.rows - 1, fc: h.c });
      focusField();
    } else if (h.kind === 'row') {
      const anchor = e.shiftKey ? { r: sel.ar, c: 0 } : { r: h.r, c: 0 };
      drag.current = { kind: 'rows', anchor };
      p.onSelect({ ar: anchor.r, ac: 0, fr: h.r, fc: sheet.cols - 1 });
      focusField();
    } else {
      p.onSelect({ ar: 0, ac: 0, fr: sheet.rows - 1, fc: sheet.cols - 1 });
      focusField();
      return;
    }
    if (e.pointerType === 'touch') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastPointer.current = { x: e.clientX, y: e.clientY };
    cancelAnimationFrame(autoScroll.current ?? 0);
    autoScroll.current = requestAnimationFrame(runAutoScroll);
  };

  const onPointerMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    lastPointer.current = { x: e.clientX, y: e.clientY };
    const h = hitAt(e.clientX, e.clientY, true);
    if (h) extendTo(h);
  };

  const endDrag = () => {
    cancelAnimationFrame(autoScroll.current ?? 0);
    if (drag.current?.kind === 'fill' && filling) p.onFill(filling);
    setFilling(null);
    drag.current = null;
    lastPointer.current = null;
  };

  /* ---------------- drawing ---------------- */

  const firstCol = colAt(view.left);
  const lastCol = colAt(view.left + view.w - HEAD_W);
  const firstRow = Math.max(freeze, freeze + Math.floor(view.top / ROW_H) - 2);
  const lastRow = Math.min(sheet.rows - 1, freeze + Math.ceil((view.top + bodyH) / ROW_H) + 2);
  const range = selRange(sel);

  /** Where a cell is drawn in a band: frozen rows in the top band, the rest in the body. */
  const place = (r: number, c: number, wide?: number) => ({
    left: lefts[c],
    top: (r < freeze ? r : r - freeze) * ROW_H,
    width: (wide ?? lefts[c + 1] - lefts[c]) - 1,
    height: ROW_H - 1,
  });

  const cellsIn = (r1: number, r2: number) => {
    const out = [];
    for (let r = r1; r <= r2; r++) {
      for (let c = firstCol; c <= lastCol; c++) {
        const cell = sheet.cells[addressOf(r, c)];
        if (!cell) continue;
        const shown = engine.display(sheet, r, c);
        const s = cell.s;
        let wide: number | undefined;
        // Words run on over empty cells to their right, as in any spreadsheet.
        if (shown.text && shown.align === 'left' && !s?.fill) {
          let end = c + 1;
          const need = textWidth(shown.text, !!s?.bold) + 12;
          while (end < sheet.cols && end - c < 12 && lefts[end] - lefts[c] < need && !sheet.cells[addressOf(r, end)]?.v) end++;
          if (end > c + 1) wide = lefts[end] - lefts[c];
        }
        const cls = [
          'wb-cell',
          `is-${shown.align}`,
          s?.bold && 'is-bold',
          s?.italic && 'is-italic',
          s?.underline && 'is-underline',
          s?.strike && 'is-strike',
          s?.fill && `cell-${s.fill}`,
          wide && 'is-overflow',
          shown.error && 'is-error',
        ]
          .filter(Boolean)
          .join(' ');
        out.push(
          <div key={`${r}:${c}`} className={cls} style={{ ...place(r, c, wide), color: shown.error ? undefined : s?.color }} title={shown.error}>
            {shown.text}
          </div>,
        );
        if (wide) c = Math.max(c, colAt(lefts[c] + wide - 1));
      }
    }
    return out;
  };

  /** A range's outline in a band, clipped to the band's rows. */
  const boxIn = (rg: Range, band: 'top' | 'body', className: string, key: string, style?: CSSProperties) => {
    const n = normal(rg);
    const [lo, hi] = band === 'top' ? [0, freeze - 1] : [freeze, sheet.rows - 1];
    const r1 = Math.max(n.r1, lo);
    const r2 = Math.min(n.r2, hi);
    if (r1 > r2) return null;
    const top = (band === 'top' ? r1 : r1 - freeze) * ROW_H;
    const height = (r2 - r1 + 1) * ROW_H;
    return <div key={key} className={className} style={{ left: lefts[n.c1] - 1, top: top - 1, width: lefts[n.c2 + 1] - lefts[n.c1] + 1, height: height + 1, ...style }} />;
  };

  const many = range.r1 !== range.r2 || range.c1 !== range.c2;
  const overlays = (band: 'top' | 'body') => {
    const out = [];
    if (many) {
      // The range takes a tint, but not its active cell.
      const { ar, ac } = sel;
      const rowPart = { r1: ar, r2: ar, c1: ac === range.c1 ? range.c1 + 1 : range.c1, c2: ac === range.c1 ? range.c2 : range.c2 - 1 };
      const restRows = ar === range.r1 ? { r1: range.r1 + 1, r2: range.r2 } : { r1: range.r1, r2: range.r2 - 1 };
      if (rowPart.c1 <= rowPart.c2) out.push(boxIn(rowPart, band, 'wb-sel-tint', 'tint1'));
      if (restRows.r1 <= restRows.r2) out.push(boxIn({ ...restRows, c1: range.c1, c2: range.c2 }, band, 'wb-sel-tint', 'tint2'));
      out.push(boxIn(range, band, 'wb-sel-range', 'range'));
    }
    p.refs.forEach((ref, i) => out.push(boxIn(ref.range, band, 'wb-ref', `ref${i}`, { borderColor: ref.color, background: `color-mix(in oklab, ${ref.color} 8%, transparent)` })));
    if (p.marquee) out.push(boxIn(p.marquee, band, 'wb-marquee', 'marquee'));
    if (filling) out.push(boxIn(filling, band, 'wb-fill-preview', 'fill'));
    if (!edit || edit.r !== sel.ar || edit.c !== sel.ac) out.push(boxIn({ r1: sel.ar, c1: sel.ac, r2: sel.ar, c2: sel.ac }, band, 'wb-sel-active', 'active'));
    const inBand = band === 'top' ? range.r2 < freeze : range.r2 >= freeze;
    if (inBand && !edit) {
      const top = ((band === 'top' ? range.r2 : range.r2 - freeze) + 1) * ROW_H;
      out.push(<div key="handle" className="wb-fill-handle" style={{ left: lefts[range.c2 + 1] - 4, top: top - 4 }} aria-hidden />);
    }
    return out;
  };

  const vlines = (height: number) => {
    const out = [];
    for (let c = firstCol; c <= lastCol; c++) out.push(<div key={c} className="wb-vline" style={{ left: lefts[c + 1] - 1, height }} />);
    return out;
  };

  const colHeads = [];
  for (let c = firstCol; c <= lastCol; c++) {
    const on = c >= range.c1 && c <= range.c2;
    const whole = range.r1 === 0 && range.r2 === sheet.rows - 1;
    colHeads.push(
      <div key={c} className={`wb-colhead${on ? ' is-on' : ''}${on && whole ? ' is-whole' : ''}`} style={{ left: HEAD_W + lefts[c], width: lefts[c + 1] - lefts[c] }}>
        {columnName(c)}
        <div
          className="wb-resizer"
          role="separator"
          aria-orientation="vertical"
          aria-label={`Resize column ${columnName(c)}`}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const startX = e.clientX;
            const start = widthOf(sheet, c);
            const target = e.currentTarget;
            target.setPointerCapture(e.pointerId);
            let width = start;
            const move = (ev: PointerEvent) => {
              width = Math.round(Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, start + ev.clientX - startX)));
              setResizing({ c, width });
            };
            const up = () => {
              target.removeEventListener('pointermove', move);
              target.removeEventListener('pointerup', up);
              target.removeEventListener('pointercancel', up);
              setResizing(null);
              if (width !== start) p.onResize(c, width);
            };
            target.addEventListener('pointermove', move);
            target.addEventListener('pointerup', up);
            target.addEventListener('pointercancel', up);
          }}
          onDoubleClick={(e) => {
            e.stopPropagation();
            p.onResize(c, null);
          }}
        />
      </div>,
    );
  }
  const rowHead = (r: number) => {
    const on = r >= range.r1 && r <= range.r2;
    const whole = range.c1 === 0 && range.c2 === sheet.cols - 1;
    return (
      <div key={r} className={`wb-rowhead${on ? ' is-on' : ''}${on && whole ? ' is-whole' : ''}`} style={{ top: (r < freeze ? r : r - freeze) * ROW_H + (r < freeze ? HEAD_H : 0) }}>
        {r + 1}
      </div>
    );
  };
  const frozenHeads = [];
  for (let r = 0; r < freeze; r++) frozenHeads.push(rowHead(r));
  const bodyHeads = [];
  for (let r = firstRow; r <= lastRow; r++) bodyHeads.push(rowHead(r));

  // The cell field sits over the active cell; over a frozen row it moves with the band.
  const fieldR = edit ? edit.r : sel.ar;
  const fieldC = edit ? edit.c : sel.ac;
  const fieldTop = fieldR < freeze ? view.top + HEAD_H + fieldR * ROW_H : HEAD_H + frozenH + (fieldR - freeze) * ROW_H;
  const fieldCell = sheet.cells[addressOf(fieldR, fieldC)];
  const editing = !!edit && edit.src === 'cell';
  const showField = !!edit;
  const fieldW = Math.max(lefts[fieldC + 1] - lefts[fieldC] + 1, edit ? Math.min(560, textWidth(edit.text, !!fieldCell?.s?.bold) + 20) : 0);

  return (
    <div
      ref={scroller}
      className="wb-scroll"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={(e) => {
        const h = hitAt(e.clientX, e.clientY);
        if (h?.kind === 'cell') p.onDoubleClick(h.r, h.c);
      }}
      onContextMenu={(e) => {
        const h = hitAt(e.clientX, e.clientY);
        if (!h) return;
        e.preventDefault();
        p.onMenu(h, e.clientX, e.clientY);
      }}
    >
      <div className="wb-sizer" style={{ width: HEAD_W + totalW, height: HEAD_H + totalH + 56 }}>
        <div className={`wb-top${freeze ? ' has-freeze' : ''}`} style={{ height: HEAD_H + frozenH, width: HEAD_W + totalW }}>
          <div className="wb-top-left" style={{ height: HEAD_H + frozenH }}>
            <div className="wb-corner" aria-hidden />
            {frozenHeads}
          </div>
          {colHeads}
          {freeze > 0 && (
            <div className="wb-band is-frozen" style={{ left: HEAD_W, top: HEAD_H, width: totalW, height: frozenH }}>
              {vlines(frozenH)}
              {cellsIn(0, freeze - 1)}
              {overlays('top')}
            </div>
          )}
        </div>
        <div className="wb-left" style={{ height: totalH - frozenH }}>
          {bodyHeads}
        </div>
        <div className="wb-band" style={{ left: HEAD_W, top: HEAD_H + frozenH, width: totalW, height: totalH - frozenH }}>
          {vlines(totalH - frozenH)}
          {cellsIn(firstRow, lastRow)}
          {overlays('body')}
        </div>
        <button type="button" className="wb-more-rows" style={{ top: HEAD_H + totalH + 12 }} onClick={p.onAddRows}>
          Add 100 more rows
        </button>
        <input
          ref={p.inputRef}
          className={`wb-field${showField ? ' is-editing' : ''}${fieldCell?.s?.bold ? ' is-bold' : ''}${fieldCell?.s?.italic ? ' is-italic' : ''}`}
          style={{
            left: HEAD_W + lefts[fieldC] - 1,
            top: fieldTop - 1,
            width: fieldW,
            height: ROW_H + 1,
            textAlign: edit ? 'left' : undefined,
            color: showField ? fieldCell?.s?.color : undefined,
          }}
          value={editing ? edit.text : edit ? edit.text : IDLE}
          readOnly={!!edit && edit.src === 'bar'}
          aria-label={p.label}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(e) => p.onInput(e.target.value, e.target.selectionStart ?? e.target.value.length)}
          onKeyDown={p.onKeyDown}
          onKeyUp={(e) => p.onCaret(e.currentTarget.selectionStart ?? 0)}
          onClick={(e) => p.onCaret(e.currentTarget.selectionStart ?? 0)}
          onCopy={(e) => p.onCopy(e, false)}
          onCut={(e) => p.onCopy(e, true)}
          onPaste={p.onPaste}
        />
      </div>
    </div>
  );
}
