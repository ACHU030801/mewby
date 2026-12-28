import { Node, mergeAttributes } from '@tiptap/core';
import type { Node as PMNode, Schema } from '@tiptap/pm/model';
import { NodeSelection, Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import { Shapes, Sheet } from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import type { CanvasBoardHandle, CanvasCopy, CanvasIO, CanvasSaveState } from '../../canvas/CanvasBoard';
import type { WorkbookHandle, WorkbookIO, WorkbookSaveState } from '../../workbook/WorkbookBoard';
import { isCanvasScene } from '../../lib/canvas';
import { isWorkbook } from '../../lib/workbook';

/*
 * A canvas or a workbook in a page's tab: the drawing or the sheets kept in the page itself, saved, moved, trashed and
 * brought back with it, so one page can hold the thinking, the diagram and the tasks side by side. Each is a block
 * that only a tab can hold, and then on its own (Tabs.tsx: a tab holds words or one of these). The board is the one a
 * canvas or a workbook in the binder uses, loaded when its tab first shows, and it saves into the page: a change is
 * an edit to the page like any other, so Undo in the page takes it back, and a copy of the page changed elsewhere
 * (or an earlier version brought back) starts the board again from what the page now says.
 */

export type BoardKind = 'canvas' | 'workbook';

const NODE = { canvas: 'canvasBoard', workbook: 'workbookBoard' } as const;
/** The attribute that holds the drawing or the sheets. */
const DATA = { canvas: 'scene', workbook: 'book' } as const;

export const boardKindOf = (node: PMNode | null | undefined): BoardKind | null =>
  node?.type.name === NODE.canvas ? 'canvas' : node?.type.name === NODE.workbook ? 'workbook' : null;

/** A new, empty canvas or workbook for a tab. */
export const makeBoard = (schema: Schema, kind: BoardKind) => schema.nodes[NODE[kind]].create({ id: crypto.randomUUID() });

/** A tab with nothing in it yet: one empty line, or a canvas with nothing drawn, or a workbook with every cell empty. */
export function isEmptyTab(tab: PMNode) {
  const first = tab.firstChild;
  const kind = boardKindOf(first);
  if (kind === 'canvas') {
    const scene = first!.attrs.scene;
    return !isCanvasScene(scene) || !scene.elements.some((e) => !e.isDeleted);
  }
  if (kind === 'workbook') {
    const book = first!.attrs.book;
    return !isWorkbook(book) || book.sheets.every((s) => !s.cells || !Object.keys(s.cells).length);
  }
  return tab.childCount === 1 && !!first?.isTextblock && first.content.size === 0;
}

/* ---------------- what each app gives the boards ---------------- */

export interface BoardHost {
  /** Keeps a picture added to a canvas; returns the address the canvas stores for it. */
  upload(image: Blob): Promise<string>;
  /** A stored picture's bytes, by that address; null when it is missing. */
  image(url: string): Promise<Blob | null>;
  /** Leaves out what needs a file dialog or the network (the quick note has neither). */
  compact?: boolean;
}

let host: BoardHost = {
  upload: async () => {
    throw new Error('Pictures can’t be added to this canvas here.');
  },
  image: async (url) => {
    const res = await fetch(url);
    return res.ok ? res.blob() : null;
  },
};

/** Set once by each app as it starts (src/main.tsx, floating/main.tsx). */
export function setBoardHost(next: BoardHost) {
  host = next;
}

/* ---------------- the blocks ---------------- */

const readJSON = (text: string | null) => {
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
};

const boardSelected = (state: EditorState) => state.selection instanceof NodeSelection && !!boardKindOf(state.selection.node);

/** Puts the keyboard on the board at `pos` (Enter on a board tab). */
function enterBoard(view: EditorView, pos: number) {
  const dom = view.nodeDOM(pos);
  if (dom instanceof HTMLElement) dom.querySelector('.board-frame')?.dispatchEvent(new CustomEvent('board-enter'));
}

function boardNode(kind: BoardKind) {
  const data = DATA[kind];
  return Node.create({
    name: NODE[kind],
    group: 'tabBoard',
    atom: true,
    selectable: true,
    draggable: false,
    // Before the keymaps, so the guard below sees a key first.
    priority: 1000,

    addAttributes() {
      return {
        id: {
          default: null as string | null,
          parseHTML: (el: HTMLElement) => el.getAttribute('data-id'),
          renderHTML: (attrs: Record<string, unknown>) => (attrs.id ? { 'data-id': attrs.id } : {}),
        },
        [data]: {
          default: null,
          parseHTML: (el: HTMLElement) => readJSON(el.getAttribute(`data-${data}`)),
          renderHTML: (attrs: Record<string, unknown>) => (attrs[data] ? { [`data-${data}`]: JSON.stringify(attrs[data]) } : {}),
        },
      };
    },

    parseHTML() {
      return [{ tag: `div[data-${kind}-board]` }];
    },

    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes(HTMLAttributes, { [`data-${kind}-board`]: '' })];
    },

    addNodeView() {
      // Everything on the board is the board's: the editor neither handles its keys, clicks and pastes nor reads its DOM.
      return ReactNodeViewRenderer(BoardView, { stopEvent: () => true, ignoreMutation: () => true });
    },

    addProseMirrorPlugins() {
      if (kind !== 'canvas') return [];
      // A board tab shown from its tab has the board selected, as a whole: a key typed then mustn't replace it.
      // Enter goes onto the board; arrows leave it, as from any block.
      return [
        new Plugin({
          key: new PluginKey('boardGuard'),
          props: {
            handleKeyDown(view, event) {
              if (!boardSelected(view.state)) return false;
              if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey && !event.altKey) {
                enterBoard(view, view.state.selection.from);
                return true;
              }
              return event.key === 'Backspace' || event.key === 'Delete' || event.key === 'Enter' || event.key === 'Tab';
            },
            handleTextInput: (view) => boardSelected(view.state),
            handlePaste: (view) => boardSelected(view.state),
            handleDrop: (view) => boardSelected(view.state),
            handleDOMEvents: {
              cut: (view, event) => {
                if (!boardSelected(view.state)) return false;
                event.preventDefault();
                return true;
              },
            },
          },
        }),
      ];
    },
  });
}

export const CanvasBoardNode = boardNode('canvas');
export const WorkbookBoardNode = boardNode('workbook');

/* ---------------- the board in the page ---------------- */

const CanvasBoard = lazy(() => import('../../canvas/CanvasBoard'));
const WorkbookBoard = lazy(() => import('../../workbook/WorkbookBoard'));

/** A change saved into the page this soon after the drawing or typing stops. */
const SAVE_DELAY = 150;

function BoardView({ node, editor, getPos, selected }: ReactNodeViewProps) {
  const kind = boardKindOf(node) ?? 'canvas';
  const data = DATA[kind];
  const value: unknown = node.attrs[data];
  const boardId = useMemo(() => (node.attrs.id as string | null) ?? crypto.randomUUID(), [node.attrs.id]);
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<CanvasBoardHandle>(null);
  const workbook = useRef<WorkbookHandle>(null);
  const handle = () => (kind === 'canvas' ? canvas.current : workbook.current);

  // What the board last saved into the page, and a count of the copies it has seen.
  const written = useRef<unknown>(value);
  const version = useRef(1);
  // A fresh board, when the page changed what it holds from outside.
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (value === written.current) return;
    const same = JSON.stringify(value ?? null) === JSON.stringify(written.current ?? null);
    written.current = value;
    if (same) return;
    version.current += 1;
    setRound((r) => r + 1);
  }, [value]);
  const start = useMemo(() => ({ content: written.current, version: String(version.current), title: '' }), [round]);

  /** Saves into the page: an edit to this block, if it is still where it was. */
  const write = useCallback(
    (next: unknown) => {
      const pos = getPos();
      if (editor.isDestroyed || typeof pos !== 'number') return;
      const at = editor.state.doc.nodeAt(pos);
      if (!at || at.type !== node.type) return;
      written.current = next;
      version.current += 1;
      editor.view.dispatch(editor.state.tr.setNodeAttribute(pos, data, next));
    },
    [editor, getPos, node.type, data],
  );

  const canvasIO = useMemo<CanvasIO>(
    () => ({
      save: async (body) => {
        if (body.content) write(body.content);
        return { version: String(version.current) };
      },
      version: async () => String(version.current),
      get: async () => ({ content: written.current, version: String(version.current), title: '' }),
      upload: (image) => host.upload(image),
      image: (url) => host.image(url),
    }),
    [write],
  );
  const workbookIO = useMemo<WorkbookIO>(
    () => ({
      save: async (body) => {
        if (body.content) write(body.content);
        return { version: String(version.current) };
      },
      version: async () => String(version.current),
      get: async () => ({ content: written.current, version: String(version.current) }),
    }),
    [write],
  );

  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [notice]);
  const onSaveState = useCallback((state: CanvasSaveState | WorkbookSaveState, err?: Error) => {
    if (state === 'error') setProblem(err?.message ?? 'This couldn’t be kept in the page.');
    else if (state === 'saved') setProblem(null);
  }, []);

  // Drawn only while its tab shows: a hidden tab's board saves what it has and goes, and comes back when shown.
  const [shown, setShown] = useState(false);
  const seen = useRef(0);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const visible = el.getClientRects().length > 0;
      const tick = ++seen.current;
      if (visible) return setShown(true);
      const h = kind === 'canvas' ? canvas.current : workbook.current;
      if (!h) return setShown(false);
      void h.flush().finally(() => {
        if (tick === seen.current) setShown(false);
      });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [kind]);

  // Enter on the tab's board (see the guard above).
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const onEnter = () => {
      if (kind === 'canvas') canvas.current?.focus();
      else el.querySelector<HTMLInputElement>('.wb-field')?.focus({ preventScroll: true });
    };
    el.addEventListener('board-enter', onEnter);
    return () => el.removeEventListener('board-enter', onEnter);
  }, [kind]);

  // Esc goes to the drawing first, to finish or drop what's under way there (the workbook says so itself). Then it
  // hands the keyboard back to the page, the board selected, rather than closing what the page is in.
  const escUsed = useRef(false);
  const onKeyDownCapture = (e: KeyboardEvent) => {
    if (e.key === 'Escape') escUsed.current = kind === 'canvas' && !!canvas.current?.escape();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.nativeEvent.isComposing) return;
    if (escUsed.current || e.defaultPrevented) {
      e.preventDefault();
      return;
    }
    const pos = getPos();
    if (typeof pos !== 'number' || editor.isDestroyed) return;
    e.preventDefault();
    editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, pos)));
    editor.view.focus();
  };
  // Leaving the board saves what's left straight away.
  const onBlur = (e: FocusEvent) => {
    if (!frame.current?.contains(e.relatedTarget as Element | null)) void handle()?.flush();
  };

  const pos = getPos();
  const title = typeof pos === 'number' && !editor.isDestroyed ? String(editor.state.doc.resolve(pos).parent.attrs.title ?? '') : '';

  if (!editor.isEditable) {
    return (
      <NodeViewWrapper className={`board-block is-${kind}`}>
        <div className="board-frame is-static">{kind === 'canvas' ? <Shapes size={18} aria-hidden /> : <Sheet size={18} aria-hidden />}{staticSummary(kind, value)}</div>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper className={`board-block is-${kind}`}>
      <div
        ref={frame}
        className={`board-frame is-${kind}${selected ? ' is-selected' : ''}`}
        onKeyDownCapture={onKeyDownCapture}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
      >
        {shown && (
          <Suspense fallback={<p className="board-loading">{kind === 'canvas' ? 'Opening the canvas…' : 'Opening the workbook…'}</p>}>
            {kind === 'canvas' ? (
              <CanvasBoard
                key={round}
                ref={canvas}
                id={boardId}
                start={start as CanvasCopy}
                io={canvasIO}
                title={title}
                compact={host.compact}
                autoFocus={false}
                saveDelay={SAVE_DELAY}
                onSaveState={onSaveState}
                onError={setProblem}
              />
            ) : (
              <WorkbookBoard
                key={round}
                ref={workbook}
                id={boardId}
                start={start}
                io={workbookIO}
                saveDelay={SAVE_DELAY}
                onSaveState={onSaveState}
                onError={setProblem}
                onNotice={setNotice}
              />
            )}
          </Suspense>
        )}
        {(problem || notice) && (
          <p className={`board-note${problem ? ' is-problem' : ''}`} role={problem ? 'alert' : 'status'}>
            {problem ?? notice}
          </p>
        )}
      </div>
    </NodeViewWrapper>
  );
}

/** What a board holds, in words, where it can't be opened (a page shown read-only). */
function staticSummary(kind: BoardKind, value: unknown) {
  if (kind === 'canvas') {
    const n = isCanvasScene(value) ? value.elements.filter((e) => !e.isDeleted).length : 0;
    return n ? `A canvas with ${n} ${n === 1 ? 'shape' : 'shapes'}` : 'An empty canvas';
  }
  const sheets = isWorkbook(value) ? value.sheets : [];
  const filled = sheets.reduce((sum, s) => sum + Object.keys(s.cells ?? {}).length, 0);
  return filled ? `A workbook: ${sheets.length} ${sheets.length === 1 ? 'sheet' : 'sheets'}, ${filled} ${filled === 1 ? 'cell' : 'cells'} filled` : 'An empty workbook';
}
