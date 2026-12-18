import { Extension } from '@tiptap/core';
import type { Editor, JSONContent } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from '@tiptap/pm/state';
import { TableMap } from '@tiptap/pm/tables';
import { Mapping } from '@tiptap/pm/transform';

/*
 * A task table: Sl no, Title, Assignee and Status, put in ready to fill. It keeps itself in order as it is used: the
 * Sl no column counts the rows as they are added, removed or moved, and a new row starts out To do. A number typed
 * over by hand (anything but a plain number) is left alone.
 */

export const TASK_TABLE = 'tasks';
const COLUMNS = ['Sl no', 'Title', 'Assignee', 'Status'];
const FIRST_ROWS = 3;
/** Wide enough for "Sl no" and three-digit numbers, and no wider. */
const SL_NO_WIDTH = 76;
const TODO = { text: 'To do', color: 'neutral' };

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    taskTable: {
      /** A task table in place of the selection, the cursor in the first task's title. */
      insertTaskTable: () => ReturnType;
    };
  }
}

const cell = (type: 'tableHeader' | 'tableCell', content: JSONContent[] = [], first = false): JSONContent => ({
  type,
  attrs: first ? { colwidth: [SL_NO_WIDTH] } : {},
  content: [content.length ? { type: 'paragraph', content } : { type: 'paragraph' }],
});
const text = (t: string): JSONContent[] => [{ type: 'text', text: t }];

function taskTableJSON(): JSONContent {
  return {
    type: 'table',
    attrs: { kind: TASK_TABLE },
    content: [
      { type: 'tableRow', content: COLUMNS.map((c, i) => cell('tableHeader', text(c), i === 0)) },
      ...Array.from({ length: FIRST_ROWS }, (_, i) => ({
        type: 'tableRow',
        content: [cell('tableCell', text(String(i + 1)), true), cell('tableCell'), cell('tableCell'), cell('tableCell', [{ type: 'status', attrs: TODO }])],
      })),
    ],
  };
}

const isHeaderRow = (row: PMNode) => row.childCount > 0 && Array.from({ length: row.childCount }, (_, i) => row.child(i)).every((c) => c.type.name === 'tableHeader');

/** A cell holding one paragraph of plain text (or nothing): the only kind the table fills in for you. */
function plainParagraph(cell: PMNode): PMNode | null {
  if (cell.childCount !== 1) return null;
  const p = cell.firstChild!;
  if (p.type.name !== 'paragraph') return null;
  for (let i = 0; i < p.childCount; i++) if (!p.child(i).isText) return null;
  return p;
}

/** Nothing in the row at all: just added. */
function blankRow(row: PMNode) {
  let blank = true;
  row.descendants((n) => {
    if (!blank) return false;
    if ((n.isText && n.text?.trim()) || (n.isInline && !n.isText) || (n.isBlock && n.isAtom)) blank = false;
    return true;
  });
  return blank;
}

type Edit = { from: number; to: number; content: PMNode };
type Range = [from: number, to: number];

/** Where the transactions changed the document, in positions of the document they produced. */
function changedRanges(transactions: readonly Transaction[]): Range[] {
  const mapping = new Mapping();
  for (const t of transactions) mapping.appendMapping(t.mapping);
  const ranges: Range[] = [];
  mapping.maps.forEach((map, i) => {
    const after = mapping.slice(i + 1);
    map.forEach((_oldStart, _oldEnd, start, end) => ranges.push([after.map(start, -1), after.map(end, 1)]));
  });
  return ranges;
}

/**
 * The changes a task table needs, in document order. `hop`: where the cursor goes instead when it sits in the Sl no
 * of a row just added (Tab in the last cell lands there), so the next thing typed is the task's title.
 */
function tidyTable(
  table: PMNode,
  tablePos: number,
  cursor: number,
  changed: Range[],
  statusType: PMNode['type'] | undefined,
  schema: PMNode['type']['schema'],
) {
  const edits: Edit[] = [];
  let hop: number | null = null;
  // The status column is found by its heading, so columns can be added or moved.
  let statusCol = -1;
  table.forEach((row) => {
    if (statusCol >= 0 || !isHeaderRow(row)) return;
    row.forEach((c, _o, i) => {
      if (c.textContent.trim().toLowerCase() === 'status') statusCol = i;
    });
  });
  let n = 0;
  table.forEach((row, rowOffset) => {
    if (isHeaderRow(row)) return;
    n += 1;
    const rowPos = tablePos + 1 + rowOffset;
    const fresh = blankRow(row);
    row.forEach((c, cellOffset, i) => {
      const cellPos = rowPos + 1 + cellOffset;
      if (fresh && i === 0 && row.childCount > 1 && cursor > cellPos && cursor < cellPos + c.nodeSize) {
        hop = cellPos + c.nodeSize + 2;
      }
      const p = plainParagraph(c);
      if (!p) return;
      const inner = cellPos + 2;
      if (i === 0) {
        const now = p.textContent.trim();
        const want = String(n);
        // A count you are typing over is left to you (cleared to write your own, say); it counts again once you
        // write elsewhere. A row taking the place of one deleted is counted straight away, cursor or not.
        const end = cellPos + c.nodeSize;
        const typing = !fresh && cursor > cellPos && cursor < end && changed.some(([a, b]) => a < end && b > cellPos);
        if (now !== want && !typing && (now === '' || /^\d+\.?$/.test(now))) edits.push({ from: inner, to: inner + p.content.size, content: schema.text(want) });
      } else if (i === statusCol && fresh && statusType) {
        edits.push({ from: inner, to: inner + p.content.size, content: statusType.create(TODO) });
      }
    });
  });
  return { edits, hop };
}

/** The task table cell the cursor is in: its table, and its row and column. */
function taskCellAt(state: EditorState) {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 2; d--) {
    const role = $from.node(d).type.spec.tableRole;
    if (role !== 'cell' && role !== 'header_cell') continue;
    const table = $from.node(d - 2);
    if (table.type.name !== 'table' || table.attrs.kind !== TASK_TABLE) return null;
    const tablePos = $from.before(d - 2);
    const map = TableMap.get(table);
    const rect = map.findCell($from.before(d) - tablePos - 1);
    return { table, tablePos, map, row: rect.top, col: rect.left };
  }
  return null;
}

/** Selects what is in a cell, as moving with Tab does. */
function goToCell(editor: Editor, at: NonNullable<ReturnType<typeof taskCellAt>>, row: number, col: number) {
  const rel = at.map.positionAt(row, col, at.table);
  const cell = at.table.nodeAt(rel);
  if (!cell) return false;
  const start = at.tablePos + 1 + rel;
  const { doc } = editor.state;
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.between(doc.resolve(start + 1), doc.resolve(start + cell.nodeSize - 1))).scrollIntoView());
  return true;
}

export const TaskTable = Extension.create({
  name: 'taskTable',
  // Its Tab runs before the table's own.
  priority: 101,

  addKeyboardShortcuts() {
    return {
      // The Sl no column fills itself, so Tab from the end of a row goes on to the next task's title.
      Tab: ({ editor }) => {
        const at = taskCellAt(editor.state);
        if (!at || at.map.width < 2 || at.col !== at.map.width - 1 || at.row === at.map.height - 1) return false;
        return goToCell(editor, at, at.row + 1, 1);
      },
      // And back: from a title to the end of the task before.
      'Shift-Tab': ({ editor }) => {
        const at = taskCellAt(editor.state);
        if (!at || at.col !== 1 || at.row < 2) return false;
        return goToCell(editor, at, at.row - 1, at.map.width - 1);
      },
    };
  },

  addCommands() {
    return {
      insertTaskTable:
        () =>
        ({ tr, dispatch, editor }) => {
          let node: PMNode;
          try {
            node = editor.schema.nodeFromJSON(taskTableJSON());
          } catch {
            return false;
          }
          if (!dispatch) return true;
          tr.replaceSelectionWith(node).scrollIntoView();
          // Into the first task's title, ready to type.
          let tablePos = -1;
          tr.doc.descendants((n, pos) => {
            if (tablePos >= 0) return false;
            if (n === node) tablePos = pos;
            return tablePos < 0;
          });
          if (tablePos >= 0) {
            const map = TableMap.get(node);
            const titleCell = tablePos + 1 + map.positionAt(1, 1, node);
            tr.setSelection(TextSelection.near(tr.doc.resolve(titleCell + 1)));
          }
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('taskTable'),
        appendTransaction(transactions, _old, state) {
          if (!transactions.some((t) => t.docChanged)) return null;
          const statusType = state.schema.nodes.status;
          const changed = changedRanges(transactions);
          const edits: Edit[] = [];
          let hop: number | null = null;
          state.doc.descendants((node, pos) => {
            if (node.type.name === 'table') {
              if (node.attrs.kind === TASK_TABLE) {
                const tidy = tidyTable(node, pos, state.selection.empty ? state.selection.from : -1, changed, statusType, state.schema);
                edits.push(...tidy.edits);
                hop ??= tidy.hop;
              }
              return false;
            }
            return !node.isTextblock;
          });
          if (!edits.length) return null;
          let tr: Transaction = state.tr;
          // From the end back, so each change leaves the positions before it as they were.
          for (const e of edits.reverse()) tr = tr.replaceWith(e.from, e.to, e.content);
          if (hop !== null) tr = tr.setSelection(TextSelection.near(tr.doc.resolve(tr.mapping.map(hop))));
          return tr.setMeta('taskTable', true);
        },
      }),
    ];
  },
});
