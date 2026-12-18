import { Extension, type Editor } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

// The words heard so far, shown in grey at the cursor while someone dictates (see ../dictation.ts). They are not
// part of the page: nothing is saved or synced, and undo never sees them. When the recording is written down they
// give way to the real text, at the same place, even if the page changed around them meanwhile.

export interface DictationDraft {
  /** Where the dictation goes: the selection when it started, kept in step with changes to the page. */
  from: number;
  to: number;
  text: string;
  /** Listening, or writing the finished recording down. */
  phase: 'listening' | 'working';
}

type Meta = { start: { from: number; to: number } } | { update: Partial<Pick<DictationDraft, 'text' | 'phase'>> } | 'clear';

const key = new PluginKey<DictationDraft | null>('dictationDraft');

export const DictationDraftExtension = Extension.create({
  name: 'dictationDraft',
  addProseMirrorPlugins() {
    return [
      new Plugin<DictationDraft | null>({
        key,
        state: {
          init: () => null,
          apply(tr, value) {
            const meta = tr.getMeta(key) as Meta | undefined;
            if (meta === 'clear') return null;
            if (meta && 'start' in meta) return { ...meta.start, text: '', phase: 'listening' };
            let next = value;
            if (next && tr.docChanged) next = { ...next, from: tr.mapping.map(next.from, -1), to: tr.mapping.map(next.to, 1) };
            if (next && meta && 'update' in meta) next = { ...next, ...meta.update };
            return next;
          },
        },
        props: {
          decorations(state) {
            const draft = key.getState(state);
            if (!draft) return null;
            const $at = state.doc.resolve(draft.to);
            const block = !$at.parent.inlineContent;
            const before = block ? '' : state.doc.textBetween(Math.max(draft.to - 1, $at.start()), draft.to);
            const lead = draft.text && before && !/\s/.test(before) ? ' ' : '';
            // The dot sits hard against the caret when nothing comes before it, a space's width after a word otherwise.
            const alone = !draft.text && (!before || /\s/.test(before));
            const widget = () => {
              const el = document.createElement(block ? 'p' : 'span');
              el.className = `dictation-draft is-${draft.phase}${block ? ' is-block' : ''}`;
              el.setAttribute('aria-hidden', 'true');
              el.textContent = lead + draft.text;
              if (draft.phase === 'listening') {
                const dot = document.createElement('span');
                dot.className = alone ? 'dictation-draft-dot is-alone' : 'dictation-draft-dot';
                el.append(dot);
              }
              return el;
            };
            return DecorationSet.create(state.doc, [
              Decoration.widget(draft.to, widget, { side: 1, ignoreSelection: true, key: `dictation:${draft.phase}:${block}:${alone}:${lead}${draft.text}` }),
            ]);
          },
        },
      }),
    ];
  },
});

const dispatch = (editor: Editor, meta: Meta) => {
  if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(key, meta).setMeta('addToHistory', false));
};

/** Marks where a dictation goes: the current selection. */
export const startDictationDraft = (editor: Editor) => dispatch(editor, { start: { from: editor.state.selection.from, to: editor.state.selection.to } });
export const updateDictationDraft = (editor: Editor, update: Partial<Pick<DictationDraft, 'text' | 'phase'>>) => dispatch(editor, { update });
export const clearDictationDraft = (editor: Editor) => dispatch(editor, 'clear');
/** Where the dictation goes now, after any changes to the page; null if the editor shows something else. */
export const dictationDraftRange = (editor: Editor) => (editor.isDestroyed ? null : key.getState(editor.state)) ?? null;
