// A canvas in a quick-note tab: the binder's drawing board, reaching the canvas through the desktop app (this window
// can't fetch). It loads with the drawing code, the first time a canvas tab shows, and holds its drawing only while
// the card is open: an open canvas costs a lot of memory, and the card window never counts as hidden.
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import CanvasBoard, { CanvasConflict, type CanvasBoardHandle, type CanvasCopy, type CanvasIO, type CanvasSaveState } from '../src/canvas/CanvasBoard';
import { handedOver, received } from '../src/canvas/diagram';
import { bridge, type PageProblem } from './bridge';
import { canvasTookKey, type CanvasPaneHandle, type CanvasSync } from './canvasHost';

/** How often a canvas that couldn't be opened is tried again. */
const RETRY = 4000;

/** A canvas the desktop app couldn't reach: `offline` when Mewby isn't running, `gone` when it was deleted or trashed. */
class Problem extends Error {
  readonly offline: boolean;
  readonly gone: boolean;
  constructor(p: PageProblem) {
    super(p.error);
    this.offline = !!p.offline;
    this.gone = !!p.gone;
  }
}

export interface CanvasPaneProps {
  canvasId: string;
  /** The tab's title, which the card's title field edits; renames reach the canvas through the handle. */
  title: string;
  /** Whether the card is open. Closed, the drawing is saved and let go of; it opens fresh next time. */
  open: boolean;
  /** The canvas's title as stored, when it opens. */
  onTitle(title: string): void;
  onSync(sync: CanvasSync): void;
  /** The canvas was deleted or put in Trash. */
  onGone(message: string): void;
  onError(message: string): void;
  /** Esc pressed on the drawing with nothing there for it to do: the card closes, as Esc does anywhere else in it. */
  onEscape(): void;
}

function CanvasPane({ canvasId, title, open, onTitle, onSync, onGone, onError, onEscape }: CanvasPaneProps, ref: Ref<CanvasPaneHandle>) {
  const [copy, setCopy] = useState<CanvasCopy | null>(null);
  const board = useRef<CanvasBoardHandle>(null);
  const pane = useRef<HTMLDivElement>(null);
  const gone = useRef(false);
  const hooks = useRef({ onTitle, onSync, onGone, onError, onEscape });
  hooks.current = { onTitle, onSync, onGone, onError, onEscape };

  const lost = (message: string) => {
    if (gone.current) return;
    gone.current = true;
    hooks.current.onGone(message);
  };

  // Opens the canvas whenever the card does, waiting for Mewby if it isn't running.
  useEffect(() => {
    setCopy(null);
    if (!open) return;
    let stop = false;
    let wait: number | undefined;
    hooks.current.onSync({ kind: 'opening' });
    const attempt = async () => {
      const res = await bridge.openCanvas(canvasId).catch((err: Error) => ({ error: err.message, offline: true }) as PageProblem);
      if (stop) return;
      if ('canvas' in res) {
        hooks.current.onTitle(res.canvas.title);
        setCopy(res.canvas);
        return;
      }
      if (res.gone) return lost(res.error);
      hooks.current.onSync(res.offline ? { kind: 'waiting' } : { kind: 'error', message: res.error });
      wait = window.setTimeout(attempt, res.offline ? RETRY : RETRY * 4);
    };
    void attempt();
    return () => {
      stop = true;
      window.clearTimeout(wait);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasId, open]);

  const io = useMemo<CanvasIO>(
    () => ({
      save: async (body) => {
        const res = await bridge.saveCanvas(canvasId, body);
        if ('saved' in res) return res.saved;
        if ('conflict' in res) throw new CanvasConflict(res.conflict);
        throw new Problem(res);
      },
      version: async () => {
        const res = await bridge.pageVersion(canvasId);
        if ('version' in res) return res.version;
        throw new Problem(res);
      },
      get: async () => {
        const res = await bridge.openCanvas(canvasId);
        if ('canvas' in res) return res.canvas;
        throw new Problem(res);
      },
      upload: async (image) => {
        const res = await bridge.addImage({ type: image.type, data: await image.arrayBuffer() }, { toBinder: true });
        if ('src' in res) return res.src;
        throw new Error(res.error);
      },
      image: async (url) => {
        const res = await bridge.canvasImage(url);
        if ('data' in res) return new Blob([res.data], { type: res.type });
        if (res.offline) throw new Problem(res);
        return null;
      },
    }),
    [canvasId],
  );

  const onSaveState = (state: CanvasSaveState, err?: Error) => {
    if (state === 'error' && err instanceof Problem && err.gone) return lost(err.message);
    hooks.current.onSync(
      state === 'saving'
        ? { kind: 'saving' }
        : state === 'error'
          ? err instanceof Problem && err.offline
            ? { kind: 'offline' }
            : { kind: 'error', message: err?.message ?? 'The canvas couldn’t be saved.' }
          : { kind: 'saved' },
    );
  };

  // Esc on the drawing (its menus and dialogs included, which sit outside this pane) goes to the drawing first, to
  // finish or drop what's under way there; with nothing to do there it closes the card. The card's own Esc leaves it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing) return;
      const target = e.target instanceof Element ? e.target : null;
      if (!target || !(pane.current?.contains(target) || target.closest('.excalidraw'))) return;
      canvasTookKey.add(e);
      if (!board.current || board.current.escape()) return;
      hooks.current.onEscape();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => board.current?.focus(),
      flush: async () => board.current?.flush(),
      rename: (next) => board.current?.rename(next),
    }),
    [],
  );

  return (
    <div className="note-canvas-pane" ref={pane}>
      {open && copy ? (
        <CanvasBoard
          ref={board}
          id={canvasId}
          start={copy}
          io={io}
          title={title}
          compact
          // A diagram Claude drew from the note (/diagram), added once as the canvas opens; kept waiting if the card
          // closes before it is in.
          seed={handedOver(canvasId)}
          onSeeded={() => received(canvasId)}
          onSaveState={onSaveState}
          onError={(message) => {
            if (!gone.current) hooks.current.onError(message);
          }}
        />
      ) : (
        <div className="note-canvas-wait" aria-busy="true" aria-label="Opening canvas" />
      )}
    </div>
  );
}

export default forwardRef(CanvasPane);
