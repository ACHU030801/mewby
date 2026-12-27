// A workbook in a quick-note tab: the binder's grid and formulas, reaching the workbook through the desktop app
// (this window can't fetch). It loads with the grid code, the first time a workbook tab shows, and holds the
// workbook only while the card is open: it opens fresh next time, with any changes made in the binder.
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import WorkbookBoard, { WorkbookConflict, type WorkbookCopy, type WorkbookHandle, type WorkbookIO, type WorkbookSaveState } from '../src/workbook/WorkbookBoard';
import { bridge, type PageProblem, type WorkbookData } from './bridge';
import type { CanvasSync } from './canvasHost';

/** How often a workbook that couldn't be opened is tried again. */
const RETRY = 4000;

/** A workbook the desktop app couldn't reach: `offline` when Mewby isn't running, `gone` when it was deleted or trashed. */
class Problem extends Error {
  readonly offline: boolean;
  readonly gone: boolean;
  constructor(p: PageProblem) {
    super(p.error);
    this.offline = !!p.offline;
    this.gone = !!p.gone;
  }
}

const copyOf = (w: WorkbookData): WorkbookCopy => ({ content: w.content, version: w.version });

/** What the card holds on a workbook showing in it. */
export interface WorkbookPaneHandle {
  /** Puts the keyboard on the grid. */
  focus(): void;
  /** Saves what hasn't been saved yet, now (Mewby is quitting, or ⌘↵). */
  flush(): Promise<void>;
  /** A title typed in the card, saved with the workbook. */
  rename(title: string): void;
}

export interface WorkbookPaneProps {
  workbookId: string;
  /** Whether the card is open. Closed, the workbook is saved and let go of; it opens fresh next time. */
  open: boolean;
  /** The workbook's title as stored, when it opens. */
  onTitle(title: string): void;
  /** How it is saving: as a canvas tab's, `waiting` while it can't be opened until Mewby runs. */
  onSync(sync: CanvasSync): void;
  /** The workbook was deleted or put in Trash. */
  onGone(message: string): void;
  onError(message: string): void;
  /** A passing word from the grid ("Press ⌘V to paste."). */
  onNotice(message: string): void;
}

function WorkbookPane({ workbookId, open, onTitle, onSync, onGone, onError, onNotice }: WorkbookPaneProps, ref: Ref<WorkbookPaneHandle>) {
  const [copy, setCopy] = useState<WorkbookCopy | null>(null);
  const board = useRef<WorkbookHandle>(null);
  const pane = useRef<HTMLDivElement>(null);
  const gone = useRef(false);
  /** A name typed before the workbook opened, given to it once it has. */
  const named = useRef<string | null>(null);
  const hooks = useRef({ onTitle, onSync, onGone, onError, onNotice });
  hooks.current = { onTitle, onSync, onGone, onError, onNotice };

  const lost = (message: string) => {
    if (gone.current) return;
    gone.current = true;
    hooks.current.onGone(message);
  };

  // Opens the workbook whenever the card does, waiting for Mewby if it isn't running.
  useEffect(() => {
    setCopy(null);
    if (!open) return;
    let stop = false;
    let wait: number | undefined;
    hooks.current.onSync({ kind: 'opening' });
    const attempt = async () => {
      const res = await bridge.openWorkbook(workbookId).catch((err: Error) => ({ error: err.message, offline: true }) as PageProblem);
      if (stop) return;
      if ('workbook' in res) {
        hooks.current.onTitle(res.workbook.title);
        setCopy(copyOf(res.workbook));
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
  }, [workbookId, open]);

  // Once the grid is in: a name typed while it opened goes with the first save, and the keyboard goes to the grid.
  useEffect(() => {
    if (!copy) return;
    if (named.current !== null) board.current?.rename(named.current);
    named.current = null;
    pane.current?.querySelector<HTMLInputElement>('.wb-field')?.focus({ preventScroll: true });
  }, [copy]);

  const io = useMemo<WorkbookIO>(
    () => ({
      save: async (body) => {
        const res = await bridge.saveWorkbook(workbookId, body);
        if ('saved' in res) return res.saved;
        if ('conflict' in res) throw new WorkbookConflict(copyOf(res.conflict));
        throw new Problem(res);
      },
      version: async () => {
        const res = await bridge.pageVersion(workbookId);
        if ('version' in res) return res.version;
        throw new Problem(res);
      },
      get: async () => {
        const res = await bridge.openWorkbook(workbookId);
        if ('workbook' in res) return copyOf(res.workbook);
        throw new Problem(res);
      },
    }),
    [workbookId],
  );

  const onSaveState = (state: WorkbookSaveState, err?: Error) => {
    if (state === 'error' && err instanceof Problem && err.gone) return lost(err.message);
    hooks.current.onSync(
      state === 'saving'
        ? { kind: 'saving' }
        : state === 'error'
          ? err instanceof Problem && err.offline
            ? { kind: 'offline' }
            : { kind: 'error', message: err?.message ?? 'The workbook couldn’t be saved.' }
          : { kind: 'saved' },
    );
  };

  useImperativeHandle(
    ref,
    () => ({
      focus: () => pane.current?.querySelector<HTMLInputElement>('.wb-field')?.focus({ preventScroll: true }),
      flush: async () => board.current?.flush(),
      rename: (next) => {
        if (board.current) board.current.rename(next);
        else named.current = next;
      },
    }),
    [],
  );

  return (
    <div className="note-workbook-pane" ref={pane}>
      {open && copy ? (
        <WorkbookBoard
          ref={board}
          id={workbookId}
          start={copy}
          io={io}
          onSaveState={onSaveState}
          onError={(message) => {
            if (!gone.current) hooks.current.onError(message);
          }}
          onNotice={(message) => hooks.current.onNotice(message)}
        />
      ) : (
        <div className="note-workbook-wait" aria-busy="true" aria-label="Opening workbook" />
      )}
    </div>
  );
}

export default forwardRef(WorkbookPane);
