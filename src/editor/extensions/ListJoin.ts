import { Extension } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { canJoin } from '@tiptap/pm/transform';

/*
 * Two lists of the same kind side by side read as one list split in two: a numbered one starts again at 1, with a
 * gap above. They come about easily (Enter twice to leave a list, then typing "1. "; pasting a list under one), so
 * whenever the page changes, lists of a kind that touch are made one, and the numbers run on. Something between
 * them, even an empty line, keeps them apart, which is how to start a new list.
 */

const LISTS = new Set(['orderedList', 'bulletList', 'taskList']);

/** Whether two neighbouring lists are the same kind of list (a numbered one also by its numbering style). */
const sameList = (a: PMNode, b: PMNode) => a.type === b.type && LISTS.has(a.type.name) && (a.type.name !== 'orderedList' || a.attrs.type === b.attrs.type);

/** The positions between neighbouring lists of a kind, anywhere on the page (in panels, table cells, nested lists). */
function seams(doc: PMNode): number[] {
  const out: number[] = [];
  const scan = (parent: PMNode, start: number) => {
    let prev: PMNode | null = null;
    parent.forEach((child, offset) => {
      if (prev && sameList(prev, child)) out.push(start + offset);
      prev = child;
    });
  };
  scan(doc, 0);
  doc.descendants((node, pos) => {
    if (node.isTextblock || node.isLeaf) return false;
    scan(node, pos + 1);
    return true;
  });
  return out;
}

export const ListJoin = Extension.create({
  name: 'listJoin',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('listJoin'),
        appendTransaction(transactions, _old, state) {
          // Loading a page isn't an edit: it is put right with the first change made to it.
          if (!transactions.some((tr) => tr.docChanged && !tr.getMeta('preventUpdate'))) return null;
          const at = seams(state.doc);
          if (!at.length) return null;
          const tr = state.tr;
          // From the end, so each join leaves the positions before it as they were.
          for (const pos of at.reverse()) if (canJoin(tr.doc, pos)) tr.join(pos);
          return tr.docChanged ? tr : null;
        },
      }),
    ];
  },
});
