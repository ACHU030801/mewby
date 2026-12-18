import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import { useEffect, useRef, useState } from 'react';
import { Popover } from '../../components/Popover';
import { pendingEdit } from './Status';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    date: {
      insertDate: (iso?: string) => ReturnType;
    };
  }
}

export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function formatDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function DateView({ node, updateAttributes, selected, editor, getPos }: ReactNodeViewProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const iso = (node.attrs.date as string) || todayIso();
  const overdue = iso < todayIso() && isInOpenTask(editor, getPos);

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
    <NodeViewWrapper as="span" className="date-node">
      <span
        ref={ref}
        className={`date-chip${selected ? ' is-selected' : ''}${overdue ? ' is-overdue' : ''}`}
        onClick={() => editor.isEditable && setOpen(true)}
        title={overdue ? 'Overdue' : undefined}
      >
        {formatDate(iso)}
      </span>
      <Popover anchor={ref.current} open={open && editor.isEditable} onClose={() => setOpen(false)} className="date-editor" label="Edit date">
        <label className="field-label" htmlFor="date-input">
          Date
        </label>
        <input
          id="date-input"
          data-autofocus
          type="date"
          className="field"
          value={iso}
          onChange={(e) => e.target.value && updateAttributes({ date: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              finish();
            }
          }}
        />
        <div className="date-quick">
          {[
            ['Today', 0],
            ['Tomorrow', 1],
            ['Next week', 7],
          ].map(([label, days]) => (
            <button
              key={label}
              type="button"
              className="chip-button"
              onClick={() => {
                const d = new Date();
                d.setDate(d.getDate() + (days as number));
                updateAttributes({
                  date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
                });
                finish();
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </Popover>
    </NodeViewWrapper>
  );
}

function isInOpenTask(editor: ReactNodeViewProps['editor'], getPos: ReactNodeViewProps['getPos']) {
  const pos = typeof getPos === 'function' ? getPos() : undefined;
  if (pos == null) return false;
  try {
    const $pos = editor.state.doc.resolve(pos);
    for (let d = $pos.depth; d > 0; d--) {
      const n = $pos.node(d);
      if (n.type.name === 'taskItem') return !n.attrs.checked;
    }
  } catch {
    return false;
  }
  return false;
}

export const DateNode = Node.create({
  name: 'date',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return { date: { default: null } };
  },

  parseHTML() {
    return [{ tag: 'time[data-date]', getAttrs: (el) => ({ date: (el as HTMLElement).getAttribute('datetime') }) }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return ['time', mergeAttributes(HTMLAttributes, { 'data-date': '', datetime: node.attrs.date, class: 'date-chip' }), formatDate(node.attrs.date ?? todayIso())];
  },

  renderText({ node }) {
    return formatDate(node.attrs.date ?? todayIso());
  },

  addNodeView() {
    return ReactNodeViewRenderer(DateView);
  },

  addCommands() {
    return {
      insertDate:
        (iso) =>
        ({ chain, state }) => {
          const pos = state.selection.from;
          pendingEdit.pos = pos;
          return chain()
            .insertContent({ type: this.name, attrs: { date: iso ?? todayIso() } })
            .setNodeSelection(pos)
            .run();
        },
    };
  },
});
