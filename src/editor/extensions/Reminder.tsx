import { Node, mergeAttributes, type Editor } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import { Fragment, Slice, type Node as PMNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state';
import { Bell, BellRing, Check, Repeat as RepeatIcon } from 'lucide-react';
import { useEffect, useReducer, useRef, useState } from 'react';
import { Popover } from '../../components/Popover';
import { WhenPicker } from '../../components/WhenPicker';
import { REPEAT_LABEL, nextOccurrence, toRepeat, type Repeat } from '../../lib/repeat';
import { changeReminder, useNow, useReminder } from '../../lib/reminders';
import { defaultWhen, formatTime, formatWhen, whenIn } from '../../lib/when';
import { REMINDER, type Correction } from '../../lib/reminderDoc';
import { pendingEdit } from './Status';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    reminder: {
      /** A reminder on this line: at the time the line mentions, or tomorrow morning; its picker opens. */
      insertReminder: (at?: number) => ReturnType;
    };
  }
}

export const newReminderId = () =>
  typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;

/** Set on changes that bring a document in line with the reminders list, so they aren't taken for the writer's. */
export const REMINDER_SYNC = 'reminderSync';

/** The task a position is in (its own, not one further out), and where it starts. */
function taskAt(doc: PMNode, pos: number): { node: PMNode; pos: number } | null {
  try {
    const $pos = doc.resolve(pos);
    for (let d = $pos.depth; d > 0; d--) {
      const n = $pos.node(d);
      if (n.type.name === 'taskItem') return { node: n, pos: $pos.before(d) };
    }
  } catch {
    /* gone */
  }
  return null;
}

function setTask(editor: Editor, pos: number, checked: boolean) {
  const task = taskAt(editor.state.doc, pos);
  if (!task || Boolean(task.node.attrs.checked) === checked) return false;
  editor.view.dispatch(editor.state.tr.setNodeMarkup(task.pos, undefined, { ...task.node.attrs, checked }));
  return true;
}

function ReminderView({ node, updateAttributes, selected, editor, getPos, deleteNode }: ReactNodeViewProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const id = node.attrs.id as string | null;
  const at = Number(node.attrs.at) || defaultWhen();
  const repeat = toRepeat(node.attrs.repeat);
  const row = useReminder(id);
  const now = useNow();
  const pos = typeof getPos === 'function' ? getPos() : undefined;
  const task = pos != null ? taskAt(editor.state.doc, pos) : null;
  // The list's state counts once it has caught up with this chip's time; until then the chip goes by itself.
  const current = row && row.dueAt === at ? row : undefined;
  const done = repeat === 'none' && (task ? Boolean(task.node.attrs.checked) : current?.doneAt != null);
  const alertAt = current?.snoozedUntil ?? at;
  const overdue = !done && alertAt <= now;
  const snoozed = current?.snoozedUntil != null && !done;

  // Ticking the task the chip is in changes the task, not the chip, so the chip looks for itself.
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const ticked = useRef(task ? Boolean(task.node.attrs.checked) : null);
  useEffect(() => {
    const look = () => {
      const p = typeof getPos === 'function' ? getPos() : undefined;
      const t = p != null ? taskAt(editor.state.doc, p) : null;
      const checked = t ? Boolean(t.node.attrs.checked) : null;
      if (checked !== ticked.current) {
        ticked.current = checked;
        redraw();
      }
    };
    editor.on('transaction', look);
    return () => {
      editor.off('transaction', look);
    };
  }, [editor, getPos]);

  useEffect(() => {
    if (selected && pos === pendingEdit.pos) {
      pendingEdit.pos = -1;
      setOpen(true);
    }
  }, [selected, pos]);

  const finish = () => {
    setOpen(false);
    const p = typeof getPos === 'function' ? getPos() : undefined;
    if (p != null) editor.chain().focus().setTextSelection(p + node.nodeSize).run();
  };

  const pick = (next: number) => {
    updateAttributes({ at: next });
    // A new time opens it again.
    if (repeat === 'none' && pos != null) setTask(editor, pos, false);
    finish();
  };
  const setRepeat = (next: Repeat) => updateAttributes({ repeat: next });
  const complete = () => {
    if (repeat !== 'none') {
      updateAttributes({ at: nextOccurrence(at, repeat) ?? at });
      if (pos != null) setTask(editor, pos, false);
    } else if (pos != null && task) setTask(editor, pos, true);
    else if (id) void changeReminder(id, { done: true }).catch(() => {});
    finish();
  };
  const reopen = () => {
    if (pos != null && task) setTask(editor, pos, false);
    else if (id) void changeReminder(id, { done: false }).catch(() => {});
    finish();
  };

  const label = formatWhen(alertAt, now);
  const lineText = (() => {
    if (pos == null) return '';
    try {
      return editor.state.doc.resolve(pos).parent.textContent;
    } catch {
      return '';
    }
  })();
  const state = done ? 'Done' : snoozed ? `Snoozed until ${formatTime(alertAt)}` : overdue ? 'Overdue' : null;
  const Icon = done ? Check : overdue ? BellRing : Bell;

  return (
    <NodeViewWrapper as="span" className="reminder-node">
      <span
        ref={ref}
        className={`reminder-chip${selected ? ' is-selected' : ''}${overdue ? ' is-overdue' : ''}${done ? ' is-done' : ''}`}
        onClick={() => editor.isEditable && setOpen(true)}
        title={[state, repeat !== 'none' ? REPEAT_LABEL[repeat] : null].filter(Boolean).join(' · ') || 'Reminder'}
        aria-label={`Reminder, ${label}${state ? `, ${state.toLowerCase()}` : ''}${repeat !== 'none' ? `, ${REPEAT_LABEL[repeat].toLowerCase()}` : ''}`}
        data-reminder-id={id ?? undefined}
      >
        <Icon size={12} strokeWidth={2.25} aria-hidden className="reminder-chip-icon" />
        <span className="reminder-chip-when">{label}</span>
        {repeat !== 'none' && <RepeatIcon size={11} strokeWidth={2.25} aria-hidden className="reminder-chip-repeat" />}
      </span>
      <Popover anchor={ref.current} open={open && editor.isEditable} onClose={() => setOpen(false)} className="reminder-editor" label="Reminder">
        <WhenPicker
          at={at}
          repeat={repeat}
          line={lineText}
          idPrefix={`reminder-${id ?? 'new'}`}
          onPick={pick}
          onRepeat={setRepeat}
          footer={
            <>
              {state && <span className={`when-state${overdue ? ' is-overdue' : ''}`}>{state}</span>}
              <span className="when-foot-actions">
                <button
                  type="button"
                  className="btn btn-quiet btn-small is-danger-text"
                  onClick={() => {
                    setOpen(false);
                    deleteNode();
                    editor.commands.focus();
                  }}
                >
                  Remove
                </button>
                {done ? (
                  <button type="button" className="btn btn-secondary btn-small" onClick={reopen}>
                    Not done
                  </button>
                ) : (
                  <button type="button" className="btn btn-secondary btn-small" onClick={complete}>
                    <Check size={14} /> {repeat === 'none' ? 'Done' : 'Done for now'}
                  </button>
                )}
              </span>
            </>
          }
        />
      </Popover>
    </NodeViewWrapper>
  );
}

const renewIds = (fragment: Fragment): Fragment => {
  const out: PMNode[] = [];
  fragment.forEach((child) => {
    if (child.type.name === REMINDER) out.push(child.type.create({ ...child.attrs, id: newReminderId() }, child.content, child.marks));
    else out.push(child.copy(renewIds(child.content)));
  });
  return Fragment.fromArray(out);
};

/** Each repeating chip's task, ticked or not, by chip id. */
function repeatingTasks(state: EditorState): Map<string, boolean> {
  const out = new Map<string, boolean>();
  state.doc.descendants((n, pos) => {
    if (n.type.name !== REMINDER || toRepeat(n.attrs.repeat) === 'none') return;
    const task = taskAt(state.doc, pos);
    if (task) out.set(String(n.attrs.id), Boolean(task.node.attrs.checked));
  });
  return out;
}

export const Reminder = Node.create({
  name: REMINDER,
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      id: { default: null, parseHTML: (el) => el.getAttribute('data-id'), renderHTML: (a) => (a.id ? { 'data-id': a.id } : {}) },
      at: {
        default: null,
        parseHTML: (el) => {
          const n = Number(el.getAttribute('data-at'));
          return Number.isFinite(n) && n > 0 ? n : null;
        },
        renderHTML: (a) => (a.at ? { 'data-at': String(a.at) } : {}),
      },
      repeat: { default: 'none', parseHTML: (el) => toRepeat(el.getAttribute('data-repeat')), renderHTML: (a) => ({ 'data-repeat': a.repeat }) },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-reminder]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-reminder': '', class: 'reminder-chip' }), `⏰ ${node.attrs.at ? formatWhen(node.attrs.at) : 'Reminder'}`];
  },

  renderText({ node }) {
    return `⏰ ${node.attrs.at ? formatWhen(node.attrs.at) : 'Reminder'}`;
  },

  addNodeView() {
    return ReactNodeViewRenderer(ReminderView);
  },

  addCommands() {
    return {
      insertReminder:
        (when) =>
        ({ chain, state }) => {
          const pos = state.selection.from;
          const line = state.selection.$from.parent.textContent;
          pendingEdit.pos = pos;
          return chain()
            .insertContent({ type: this.name, attrs: { id: newReminderId(), at: when ?? whenIn(line)?.ms ?? defaultWhen(), repeat: 'none' } })
            .setNodeSelection(pos)
            .run();
        },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('reminderChips'),
        props: {
          // A pasted or dropped chip is a new reminder at the same time; one dragged along this text stays itself.
          transformPasted: (slice, view) => {
            if (view.dragging?.move) return slice;
            let has = false;
            slice.content.descendants((n) => {
              if (n.type.name === REMINDER) has = true;
              return !has;
            });
            return has ? new Slice(renewIds(slice.content), slice.openStart, slice.openEnd) : slice;
          },
        },
        // Ticking a task whose reminder repeats: the task unticks and the reminder moves to its next time.
        appendTransaction: (trs: readonly Transaction[], before: EditorState, after: EditorState) => {
          if (!trs.some((tr) => tr.docChanged) || trs.some((tr) => tr.getMeta(REMINDER_SYNC))) return null;
          const was = repeatingTasks(before);
          if (!was.size) return null;
          let tr: Transaction | null = null;
          after.doc.descendants((n, pos) => {
            if (n.type.name !== REMINDER || toRepeat(n.attrs.repeat) === 'none' || was.get(String(n.attrs.id)) !== false) return;
            const task = taskAt(after.doc, pos);
            if (!task?.node.attrs.checked) return;
            tr ??= after.tr;
            const next = nextOccurrence(Number(n.attrs.at), toRepeat(n.attrs.repeat));
            tr.setNodeMarkup(tr.mapping.map(task.pos), undefined, { ...task.node.attrs, checked: false });
            if (next) tr.setNodeMarkup(tr.mapping.map(pos), undefined, { ...n.attrs, at: next });
          });
          return tr;
        },
      }),
    ];
  },
});

/**
 * The change that brings the chips in a document in line with the reminders list (see Correction): a time moved, a
 * task to tick or untick, a chip to take away. Null when they already agree. Kept out of Undo.
 */
export function reminderCorrections(state: EditorState, corrections: Correction[]): Transaction | null {
  if (!corrections.length) return null;
  const byId = new Map(corrections.map((c) => [c.id, c]));
  const tr = state.tr;
  const found: { pos: number; node: PMNode; c: Correction }[] = [];
  state.doc.descendants((n, pos) => {
    if (n.type.name !== REMINDER) return;
    const c = byId.get(String(n.attrs.id));
    if (c) found.push({ pos, node: n, c });
  });
  for (const { pos, node, c } of found) {
    if (c.checked !== undefined) {
      const task = taskAt(state.doc, pos);
      if (task && Boolean(task.node.attrs.checked) !== c.checked) tr.setNodeMarkup(tr.mapping.map(task.pos), undefined, { ...task.node.attrs, checked: c.checked });
    }
    if (c.remove) tr.delete(tr.mapping.map(pos), tr.mapping.map(pos + node.nodeSize));
    else if ((c.at !== undefined && c.at !== node.attrs.at) || (c.repeat !== undefined && c.repeat !== node.attrs.repeat)) {
      tr.setNodeMarkup(tr.mapping.map(pos), undefined, { ...node.attrs, ...(c.at !== undefined ? { at: c.at } : {}), ...(c.repeat !== undefined ? { repeat: c.repeat } : {}) });
    }
  }
  return tr.docChanged ? tr.setMeta('addToHistory', false).setMeta(REMINDER_SYNC, true) : null;
}

/** The same, made in an open editor. */
export function applyReminderCorrections(editor: Editor, corrections: Correction[]): boolean {
  if (editor.isDestroyed) return false;
  const tr = reminderCorrections(editor.state, corrections);
  if (tr) editor.view.dispatch(tr);
  return !!tr;
}

/** Where a reminder's chip is in an editor, to scroll to it. */
export function findReminder(doc: PMNode, id: string): number | null {
  let found: number | null = null;
  doc.descendants((n, pos) => {
    if (found != null) return false;
    if (n.type.name === REMINDER && n.attrs.id === id) found = pos;
  });
  return found;
}
