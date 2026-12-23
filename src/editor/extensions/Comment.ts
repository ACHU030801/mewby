import { Mark, mergeAttributes, type Editor } from '@tiptap/core';
import { Fragment, Slice, type Mark as PMMark, type Node as PMNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { editorBus } from '../bus';

/*
 * Comments on words in a page. A comment is a mark on the words it is about, and carries its thread (what was said,
 * and when) in its attributes, so it lives in the page: it saves with it, follows edits, copies and moves with its
 * words, comes along when a page open in the binder and the quick note brings the other's changes in, and ⌘Z
 * takes it back like any other change. Comments can overlap, and typing at either end doesn't stretch one.
 * The binder and the quick note show and edit them in Comments.tsx.
 */

/** One thing said in a comment's thread. */
export type CommentEntry = { id: string; text: string; at: number; edited?: number };

/** A comment as the page has it: its words (from, to), those words, and its thread. */
export type CommentThread = { id: string; from: number; to: number; quote: string; thread: CommentEntry[] };

/** The longest one entry may be. */
export const COMMENT_LIMIT = 4000;

export const newCommentId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

function cleanThread(value: unknown): CommentEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((e) => e && typeof e.id === 'string' && typeof e.text === 'string' && typeof e.at === 'number')
    .map((e) => ({ id: e.id, text: String(e.text).slice(0, COMMENT_LIMIT), at: e.at, ...(typeof e.edited === 'number' ? { edited: e.edited } : {}) }));
}

/** Each run of words a comment's mark is on, with the mark there. */
function runsOf(doc: PMNode, id: string) {
  const runs: { from: number; to: number; mark: PMMark }[] = [];
  doc.descendants((node, pos) => {
    if (!node.isInline) return;
    for (const mark of node.marks) if (mark.type.name === 'comment' && mark.attrs.id === id) runs.push({ from: pos, to: pos + node.nodeSize, mark });
  });
  return runs;
}

/** The page's comments, in the order their words come. Where two pieces of one comment differ (a page brought
 *  together from two places), the thread is both together, the later version of an entry winning. */
export function commentThreads(doc: PMNode): CommentThread[] {
  const found = new Map<string, { from: number; to: number; entries: Map<string, CommentEntry> }>();
  doc.descendants((node, pos) => {
    if (!node.isInline) return;
    for (const mark of node.marks) {
      if (mark.type.name !== 'comment' || typeof mark.attrs.id !== 'string') continue;
      const end = pos + node.nodeSize;
      let c = found.get(mark.attrs.id);
      if (!c) found.set(mark.attrs.id, (c = { from: pos, to: end, entries: new Map() }));
      c.from = Math.min(c.from, pos);
      c.to = Math.max(c.to, end);
      for (const e of cleanThread(mark.attrs.thread)) {
        const had = c.entries.get(e.id);
        if (!had || (e.edited ?? e.at) > (had.edited ?? had.at)) c.entries.set(e.id, e);
      }
    }
  });
  return [...found]
    .map(([id, c]) => ({ id, from: c.from, to: c.to, quote: doc.textBetween(c.from, c.to, ' ', ' '), thread: [...c.entries.values()].sort((a, b) => a.at - b.at) }))
    .filter((c) => c.thread.length)
    .sort((a, b) => a.from - b.from || a.to - b.to);
}

export const commentById = (doc: PMNode, id: string) => commentThreads(doc).find((c) => c.id === id) ?? null;

/** Comments on some words: one that says `text` goes on from-to. Returns its id. */
export function addComment(editor: Editor, from: number, to: number, text: string): string | null {
  const type = editor.schema.marks.comment;
  const said = text.trim().slice(0, COMMENT_LIMIT);
  if (!type || !said || to <= from) return null;
  const id = newCommentId();
  const mark = type.create({ id, thread: [{ id: newCommentId(), text: said, at: Date.now() }] });
  editor.view.dispatch(editor.state.tr.addMark(from, to, mark).setMeta(commentKey, { draft: null }));
  return id;
}

/** Gives a comment a new thread everywhere its mark is; an empty thread takes the comment away. */
export function setCommentThread(editor: Editor, id: string, thread: CommentEntry[]) {
  const type = editor.schema.marks.comment;
  const runs = runsOf(editor.state.doc, id);
  if (!type || !runs.length) return;
  const tr = editor.state.tr;
  const next = thread.length ? type.create({ id, thread }) : null;
  for (const run of runs) {
    tr.removeMark(run.from, run.to, run.mark);
    if (next) tr.addMark(run.from, run.to, next);
  }
  if (!next) tr.setMeta(commentKey, { active: null });
  editor.view.dispatch(tr);
}

export const removeComment = (editor: Editor, id: string) => setCommentThread(editor, id, []);

/** Pasted (or dropped) words bring their comments as new ones, so a copy is a comment of its own and never joins
 *  up with the one it was copied from. */
function freshComments(slice: Slice): Slice {
  const ids = new Map<string, string>();
  const renew = (fragment: Fragment): Fragment => {
    const nodes: PMNode[] = [];
    fragment.forEach((node) => {
      let next = node.content.size ? node.copy(renew(node.content)) : node;
      if (node.marks.some((m) => m.type.name === 'comment')) {
        const marks = node.marks.map((m) => {
          if (m.type.name !== 'comment' || typeof m.attrs.id !== 'string') return m;
          if (!ids.has(m.attrs.id)) ids.set(m.attrs.id, newCommentId());
          return m.type.create({ ...m.attrs, id: ids.get(m.attrs.id) });
        });
        next = next.mark(marks);
      }
      nodes.push(next);
    });
    return Fragment.from(nodes);
  };
  return new Slice(renew(slice.content), slice.openStart, slice.openEnd);
}

/* ---------- which comment is open, and the words a new one is being written about ---------- */

type CommentUi = { active: string | null; draft: { from: number; to: number } | null };
export const commentKey = new PluginKey<CommentUi>('comments');

/** Marks a comment as the open one (its words stand out), and/or the words a new comment is being written about. */
export function showComment(editor: Editor, ui: Partial<CommentUi>) {
  if (editor.isDestroyed) return;
  editor.view.dispatch(editor.state.tr.setMeta(commentKey, ui).setMeta('addToHistory', false));
}

export const commentUi = (state: EditorState) => commentKey.getState(state) ?? { active: null, draft: null };

export const Comment = Mark.create({
  name: 'comment',
  // Typing at either end of the words doesn't make them part of the comment; comments can overlap.
  inclusive: false,
  excludes: '',
  spanning: true,

  addAttributes() {
    return {
      id: {
        default: null as string | null,
        parseHTML: (el: HTMLElement) => el.getAttribute('data-comment'),
        renderHTML: (attrs: { id: string | null }) => (attrs.id ? { 'data-comment': attrs.id } : {}),
      },
      thread: {
        default: [] as CommentEntry[],
        parseHTML: (el: HTMLElement) => {
          try {
            return cleanThread(JSON.parse(el.getAttribute('data-thread') ?? '[]'));
          } catch {
            return [];
          }
        },
        renderHTML: (attrs: { thread: CommentEntry[] }) => ({ 'data-thread': JSON.stringify(attrs.thread ?? []) }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-comment]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes({ class: 'comment' }, HTMLAttributes), 0];
  },

  addKeyboardShortcuts() {
    return {
      // ⌘⌥M, as in most editors with comments.
      'Mod-Alt-m': ({ editor }) => {
        if (!editor.isEditable || editor.state.selection.empty || !editorBus.listens('comment')) return false;
        editorBus.emit('comment');
        return true;
      },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<CommentUi>({
        key: commentKey,
        state: {
          init: () => ({ active: null, draft: null }),
          apply(tr, ui) {
            const meta = tr.getMeta(commentKey) as Partial<CommentUi> | undefined;
            let next = meta ? { ...ui, ...meta } : ui;
            if (next.draft && tr.docChanged) {
              const from = tr.mapping.map(next.draft.from, 1);
              const to = tr.mapping.map(next.draft.to, -1);
              next = { ...next, draft: to > from ? { from, to } : null };
            }
            return next;
          },
        },
        props: {
          transformPasted: (slice) => freshComments(slice),
          decorations(state) {
            const ui = commentKey.getState(state);
            if (!ui || (!ui.active && !ui.draft)) return null;
            const decos: Decoration[] = [];
            if (ui.draft) decos.push(Decoration.inline(ui.draft.from, ui.draft.to, { class: 'comment-draft' }));
            if (ui.active) for (const run of runsOf(state.doc, ui.active)) decos.push(Decoration.inline(run.from, run.to, { class: 'comment-active' }));
            return DecorationSet.create(state.doc, decos);
          },
        },
      }),
    ];
  },
});
