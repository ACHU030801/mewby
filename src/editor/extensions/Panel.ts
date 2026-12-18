import { Node, mergeAttributes, findParentNode } from '@tiptap/core';

export type PanelType = 'info' | 'note' | 'success' | 'warning' | 'error';
export const PANEL_TYPES: PanelType[] = ['info', 'note', 'success', 'warning', 'error'];

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    panel: {
      setPanel: (type?: PanelType) => ReturnType;
      setPanelType: (type: PanelType) => ReturnType;
      unsetPanel: () => ReturnType;
      deletePanel: () => ReturnType;
    };
  }
}

/** A coloured callout block (info, note, success, warning, error) that holds any blocks. */
export const Panel = Node.create({
  name: 'panel',
  group: 'block',
  content: 'block+',
  defining: true,
  draggable: false,

  addAttributes() {
    return {
      type: {
        default: 'info' as PanelType,
        parseHTML: (el) => (el.getAttribute('data-panel-type') as PanelType) ?? 'info',
        renderHTML: (attrs) => ({ 'data-panel-type': attrs.type }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-panel]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-panel': '', class: 'panel' }), ['div', { class: 'panel-body' }, 0]];
  },

  addCommands() {
    return {
      setPanel:
        (type = 'info') =>
        ({ commands, editor }) => {
          if (editor.isActive(this.name)) return commands.updateAttributes(this.name, { type });
          return commands.wrapIn(this.name, { type });
        },
      setPanelType:
        (type) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, { type }),
      unsetPanel:
        () =>
        ({ commands }) =>
          commands.lift(this.name),
      deletePanel:
        () =>
        ({ state, tr, dispatch }) => {
          const panel = findParentNode((n) => n.type.name === this.name)(state.selection);
          if (!panel) return false;
          if (dispatch) tr.delete(panel.pos, panel.pos + panel.node.nodeSize);
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      // Enter on an empty last line leaves the panel, like pressing Enter twice in Confluence.
      Enter: ({ editor }) => {
        const { selection } = editor.state;
        const panel = findParentNode((n) => n.type.name === this.name)(selection);
        if (!panel || !selection.empty) return false;
        const { $from } = selection;
        const para = $from.parent;
        const isLastChild = $from.depth === panel.depth + 1 && $from.index(panel.depth) === panel.node.childCount - 1;
        if (para.type.name !== 'paragraph' || para.content.size > 0 || !isLastChild || panel.node.childCount < 2) return false;
        const after = panel.pos + panel.node.nodeSize;
        return editor
          .chain()
          .command(({ tr }) => {
            tr.delete($from.before(), $from.after());
            return true;
          })
          .insertContentAt(after - para.nodeSize, { type: 'paragraph' })
          .setTextSelection(after - para.nodeSize + 1)
          .run();
      },
      // Backspace at the very start of an empty panel turns it back into a paragraph.
      Backspace: ({ editor }) => {
        const { selection } = editor.state;
        const panel = findParentNode((n) => n.type.name === this.name)(selection);
        if (!panel || !selection.empty) return false;
        const atStart = selection.$from.parentOffset === 0 && selection.from === panel.start + 1;
        if (atStart && panel.node.textContent.length === 0 && panel.node.childCount === 1) {
          return editor.commands.lift(this.name);
        }
        return false;
      },
    };
  },
});
