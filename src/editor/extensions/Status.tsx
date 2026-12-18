import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import { useEffect, useRef, useState } from 'react';
import { Popover } from '../../components/Popover';

export const STATUS_COLORS = ['neutral', 'blue', 'green', 'yellow', 'red', 'purple'] as const;
export type StatusColor = (typeof STATUS_COLORS)[number];

const COLOR_LABEL: Record<StatusColor, string> = {
  neutral: 'Grey',
  blue: 'Blue',
  green: 'Green',
  yellow: 'Yellow',
  red: 'Red',
  purple: 'Purple',
};

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    status: {
      insertStatus: (attrs?: { text?: string; color?: StatusColor }) => ReturnType;
    };
  }
}

/** Marks a freshly inserted node so its editor opens straight away. */
export const pendingEdit = { pos: -1 };

function StatusView({ node, updateAttributes, selected, editor, getPos }: ReactNodeViewProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const text = (node.attrs.text as string) || '';
  const color = node.attrs.color as StatusColor;

  useEffect(() => {
    const pos = typeof getPos === 'function' ? getPos() : -1;
    if (selected && pos === pendingEdit.pos) {
      pendingEdit.pos = -1;
      setOpen(true);
    }
  }, [selected, getPos]);

  const finish = () => {
    setOpen(false);
    const pos = typeof getPos === 'function' ? getPos() : undefined;
    if (pos != null) editor.chain().focus().setTextSelection(pos + node.nodeSize).run();
  };

  return (
    <NodeViewWrapper as="span" className="status-node">
      <span
        ref={ref}
        className={`lozenge lozenge-${color}${selected ? ' is-selected' : ''}`}
        onClick={() => editor.isEditable && setOpen(true)}
        data-drag-handle
      >
        {text || 'Set status'}
      </span>
      <Popover anchor={ref.current} open={open && editor.isEditable} onClose={() => setOpen(false)} className="status-editor" label="Edit status">
        <input
          data-autofocus
          className="field"
          value={text}
          maxLength={40}
          placeholder="Set a status"
          onChange={(e) => updateAttributes({ text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              finish();
            }
          }}
        />
        <div className="status-swatches" role="radiogroup" aria-label="Status colour">
          {STATUS_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={c === color}
              aria-label={COLOR_LABEL[c]}
              title={COLOR_LABEL[c]}
              className={`lozenge lozenge-${c} swatch-lozenge${c === color ? ' is-current' : ''}`}
              onClick={() => updateAttributes({ color: c })}
            >
              {(text || COLOR_LABEL[c]).slice(0, 12)}
            </button>
          ))}
        </div>
      </Popover>
    </NodeViewWrapper>
  );
}

export const Status = Node.create({
  name: 'status',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      text: { default: '' },
      color: { default: 'neutral' as StatusColor },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-status]',
        getAttrs: (el) => ({ text: (el as HTMLElement).textContent ?? '', color: (el as HTMLElement).dataset.color ?? 'neutral' }),
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, { 'data-status': '', 'data-color': node.attrs.color, class: `lozenge lozenge-${node.attrs.color}` }),
      node.attrs.text,
    ];
  },

  renderText({ node }) {
    return `[${node.attrs.text}]`;
  },

  addNodeView() {
    return ReactNodeViewRenderer(StatusView);
  },

  addCommands() {
    return {
      insertStatus:
        (attrs = {}) =>
        ({ chain, state }) => {
          const pos = state.selection.from;
          pendingEdit.pos = pos;
          return chain()
            .insertContent({ type: this.name, attrs: { text: attrs.text ?? '', color: attrs.color ?? 'blue' } })
            .setNodeSelection(pos)
            .run();
        },
    };
  },
});
