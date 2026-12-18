import type { Editor, JSONContent } from '@tiptap/react';
import { Fragment, type Node as PMNode, type Schema } from '@tiptap/pm/model';
import type { EditorState, Transaction } from '@tiptap/pm/state';

/*
 * A page can be open in the binder and in the quick note at once. When one saves, the other brings the change in
 * here, block by block: blocks changed only there are taken over, blocks changed only here stay as they are. When
 * both changed the same stretch of blocks, the edits made here win.
 */

const EMPTY_DOC: JSONContent = { type: 'doc', content: [{ type: 'paragraph' }] };

/** What to change in this editor's document: replace its blocks [from, to) with `blocks`. */
export type MergePlan =
  | { kind: 'same' }
  | { kind: 'apply'; from: number; to: number; blocks: PMNode[] }
  /** Both sides changed the same blocks; the edits here are kept. */
  | { kind: 'conflict' }
  | { kind: 'invalid' };

const blocksOf = (doc: PMNode) => {
  const out: PMNode[] = [];
  doc.forEach((child) => out.push(child));
  return out;
};

/** The stretch of `base` that `other` changed: base[start, endBase) became other[start, endOther). */
function changed(base: PMNode[], other: PMNode[]) {
  let start = 0;
  while (start < base.length && start < other.length && base[start].eq(other[start])) start++;
  let tail = 0;
  while (tail < base.length - start && tail < other.length - start && base[base.length - 1 - tail].eq(other[other.length - 1 - tail])) tail++;
  if (start === base.length && start === other.length) return null;
  return { start, endBase: base.length - tail, endOther: other.length - tail };
}

function parse(schema: Schema, json: JSONContent | null | undefined): PMNode | null {
  try {
    return schema.nodeFromJSON(json ?? EMPTY_DOC);
  } catch {
    return null;
  }
}

/** How to bring `theirs` (saved elsewhere, from the same `base`) into `mine`, the document open here. */
export function planMerge(schema: Schema, base: JSONContent | null, mine: PMNode, theirs: JSONContent | null): MergePlan {
  const b = parse(schema, base);
  const t = parse(schema, theirs);
  if (!b || !t) return { kind: 'invalid' };
  const B = blocksOf(b);
  const T = blocksOf(t);
  const M = blocksOf(mine);
  const there = changed(B, T);
  if (!there) return { kind: 'same' };
  const blocks = T.slice(there.start, there.endOther);
  const here = changed(B, M);
  // Nothing changed here, or only blocks after theirs: their stretch sits at the same place in this document.
  if (!here || there.endBase <= here.start) return { kind: 'apply', from: there.start, to: there.endBase, blocks };
  // Only blocks before theirs changed here: their stretch has moved by however many blocks were added here.
  if (here.endBase <= there.start) {
    const shift = M.length - B.length;
    return { kind: 'apply', from: there.start + shift, to: there.endBase + shift, blocks };
  }
  return { kind: 'conflict' };
}

/** The change a plan to apply makes, kept out of undo; null if its blocks don't fit the document. */
function mergeTransaction(state: EditorState, plan: Extract<MergePlan, { kind: 'apply' }>): Transaction | null {
  const { doc } = state;
  if (plan.from < 0 || plan.to > doc.childCount || plan.from > plan.to) return null;
  let from = 0;
  for (let i = 0; i < plan.from; i++) from += doc.child(i).nodeSize;
  let to = from;
  for (let i = plan.from; i < plan.to; i++) to += doc.child(i).nodeSize;
  return state.tr.replaceWith(from, to, Fragment.fromArray(plan.blocks)).setMeta('addToHistory', false);
}

/** Carries out a plan in the editor, keeping the cursor where it is, and outside undo. Returns false if it could not. */
export function applyMerge(editor: Editor, plan: MergePlan): boolean {
  if (plan.kind === 'same' || plan.kind === 'conflict') return true;
  if (plan.kind === 'invalid' || editor.isDestroyed) return false;
  const tr = mergeTransaction(editor.state, plan);
  if (!tr) return false;
  editor.view.dispatch(tr);
  return true;
}

/** Brings a newer copy into the editor; when the blocks can't be matched up, the newer copy replaces it outright. */
export function mergeIntoEditor(editor: Editor, base: JSONContent | null, theirs: JSONContent | null): MergePlan['kind'] {
  const plan = planMerge(editor.schema, base, editor.state.doc, theirs);
  if (!applyMerge(editor, plan)) {
    editor.commands.setContent(theirs ?? '', { emitUpdate: true });
    return 'invalid';
  }
  return plan.kind;
}

/**
 * The same for a document kept aside, in a tab that isn't showing: returns its state with the newer copy brought
 * in. Its cursor and undo history carry on as they were.
 */
export function mergeIntoState(state: EditorState, base: JSONContent | null, theirs: JSONContent | null): EditorState {
  const plan = planMerge(state.schema, base, state.doc, theirs);
  if (plan.kind === 'same' || plan.kind === 'conflict') return state;
  const tr = plan.kind === 'apply' ? mergeTransaction(state, plan) : null;
  if (tr) return state.apply(tr);
  const doc = parse(state.schema, theirs);
  return doc ? state.apply(state.tr.replaceWith(0, state.doc.content.size, doc.content).setMeta('addToHistory', false)) : state;
}
