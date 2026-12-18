import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

/**
 * Keeps the text Claude is working on marked while the Claude panel has the keyboard (the browser stops showing
 * the selection once focus leaves the page). It follows edits, and is never saved or undone.
 */
export const aiTargetKey = new PluginKey<DecorationSet>('aiTarget');

export function markAiTarget(view: { state: EditorState; dispatch: (tr: Transaction) => void }, range: { from: number; to: number } | null) {
  if (!aiTargetKey.get(view.state)) return;
  view.dispatch(view.state.tr.setMeta(aiTargetKey, range).setMeta('addToHistory', false));
}

export const AiTarget = Extension.create({
  name: 'aiTarget',
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: aiTargetKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, set) {
            const range = tr.getMeta(aiTargetKey) as { from: number; to: number } | null | undefined;
            if (range === undefined) return set.map(tr.mapping, tr.doc);
            if (!range || range.to <= range.from) return DecorationSet.empty;
            return DecorationSet.create(tr.doc, [Decoration.inline(range.from, range.to, { class: 'ai-target' })]);
          },
        },
        props: {
          decorations: (state) => aiTargetKey.getState(state),
        },
      }),
    ];
  },
});
