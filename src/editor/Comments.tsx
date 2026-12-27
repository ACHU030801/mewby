import { posToDOMRect, type Editor } from '@tiptap/core';
import { ArrowUp, Check, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useReducer, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react';
import { Popover } from '../components/Popover';
import { editorBus } from './bus';
import { addComment, commentById, commentUi, COMMENT_LIMIT, newCommentId, removeComment, setCommentThread, showComment, type CommentEntry } from './extensions/Comment';

/** Whether this editor can take comments: it has them, and a CommentsMenu is listening for new ones. */
export const canComment = (editor: Editor) => Boolean(editor.schema.marks.comment) && editorBus.listens('comment');

/** "10:42 AM" today, "Yesterday 10:42 AM", "21 Dec, 10:42 AM" this year, with the year before that. */
function when(ms: number, now = Date.now()) {
  const d = new Date(ms);
  const today = new Date(now);
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === today.toDateString()) return time;
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday ${time}`;
  const day = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(d.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}) });
  return `${day}, ${time}`;
}

/** A box that grows with what's typed, up to 160px, then scrolls. */
const grow = (el: HTMLTextAreaElement | null) => {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight + 2, 160)}px`;
};

const enterSends = (send: () => void) => (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
    e.preventDefault();
    send();
  }
};

/**
 * Comments in a page (binder) or note (quick note): writing a new one about the selected words (the Comment button
 * beside ✦ Claude, or ⌘⌥M), and a comment's thread when its words are clicked, to reply, edit, delete or resolve.
 * Everything is a change to the page (extensions/Comment.ts), so it saves with it and ⌘Z takes it back.
 */
export function CommentsMenu({ editor }: { editor: Editor }) {
  const [mode, setMode] = useState<'new' | 'thread' | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [reply, setReply] = useState('');
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const replyRef = useRef<HTMLTextAreaElement>(null);

  const close = () => {
    setMode(null);
    setOpenId(null);
    setEditing(null);
    setReply('');
    if (editor.isDestroyed) return;
    showComment(editor, { active: null, draft: null });
    // A button in the box had the keyboard and is gone: back to the page. A click elsewhere keeps it where it went.
    requestAnimationFrame(() => {
      if (editor.isDestroyed) return;
      const now = document.activeElement;
      if (!now || now === document.body) editor.commands.focus(undefined, { scrollIntoView: false });
    });
  };

  const openThread = (id: string) => {
    setMode('thread');
    setOpenId(id);
    setEditing(null);
    setReply('');
    showComment(editor, { active: id, draft: null });
  };

  // A new comment on the selected words: from the bubble's Comment, or ⌘⌥M.
  useEffect(
    () =>
      editorBus.on('comment', () => {
        if (editor.isDestroyed || !editor.isEditable) return;
        const { from, to, empty } = editor.state.selection;
        if (empty || !editor.state.doc.textBetween(from, to, ' ', ' ').trim()) return;
        setDraft('');
        setOpenId(null);
        setEditing(null);
        showComment(editor, { draft: { from, to }, active: null });
        setMode('new');
      }),
    [editor],
  );

  // Clicking words with a comment opens its thread (the innermost, where comments overlap). A drag that selects doesn't.
  useEffect(() => {
    const dom = editor.view.dom;
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || !editor.state.selection.empty) return;
      const hit = (e.target as Element | null)?.closest?.('[data-comment]');
      const id = hit && dom.contains(hit) ? hit.getAttribute('data-comment') : null;
      if (id && commentById(editor.state.doc, id)) openThread(id);
    };
    dom.addEventListener('click', onClick);
    return () => dom.removeEventListener('click', onClick);
  }, [editor]);

  // While open, it keeps up with the page: an undo, an edit elsewhere, the words going.
  useEffect(() => {
    if (!mode) return;
    const on = () => bump();
    editor.on('transaction', on);
    return () => {
      editor.off('transaction', on);
    };
  }, [editor, mode]);

  // Esc while editing an entry stops the editing, not the whole box (this runs before the popover's own Esc).
  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault();
      setEditing(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [editing]);

  const ui = editor.isDestroyed ? { active: null, draft: null } : commentUi(editor.state);
  const comment = mode === 'thread' && openId && !editor.isDestroyed ? commentById(editor.state.doc, openId) : null;
  const gone = (mode === 'new' && !ui.draft) || (mode === 'thread' && !comment);
  useEffect(() => {
    if (gone) close();
  });

  const anchor = useMemo(() => {
    if (!mode) return null;
    return {
      getBoundingClientRect: () => {
        if (editor.isDestroyed) return new DOMRect();
        const range = mode === 'new' ? commentUi(editor.state).draft : openId ? commentById(editor.state.doc, openId) : null;
        return range ? posToDOMRect(editor.view, range.from, range.to) : new DOMRect();
      },
      contextElement: editor.view.dom,
    };
  }, [editor, mode, openId]);

  const editable = editor.isEditable;
  const setThread = (thread: CommentEntry[]) => openId && setCommentThread(editor, openId, thread);

  const post = () => {
    const range = commentUi(editor.state).draft;
    const text = draft.trim();
    if (!range || !text) return;
    addComment(editor, range.from, range.to, text);
    close();
    editor.chain().focus(undefined, { scrollIntoView: false }).setTextSelection(range.to).run();
  };
  const sendReply = () => {
    const text = reply.trim().slice(0, COMMENT_LIMIT);
    if (!comment || !text) return;
    setThread([...comment.thread, { id: newCommentId(), text, at: Date.now() }]);
    setReply('');
    requestAnimationFrame(() => grow(replyRef.current));
  };
  const saveEdit = () => {
    if (!comment || !editing) return;
    const text = editing.text.trim().slice(0, COMMENT_LIMIT);
    if (!text) return;
    setThread(comment.thread.map((e) => (e.id === editing.id ? (e.text === text ? e : { ...e, text, edited: Date.now() }) : e)));
    setEditing(null);
  };
  const remove = (entry: CommentEntry) => {
    if (!comment) return;
    setThread(comment.thread.filter((e) => e.id !== entry.id));
  };
  const resolve = () => {
    if (!openId) return;
    removeComment(editor, openId);
    close();
  };

  return (
    <Popover
      anchor={anchor}
      open={Boolean(mode) && !gone}
      onClose={close}
      autoFocus={mode === 'new'}
      className={`comment-pop${mode === 'new' ? ' is-new' : ''}`}
      label={mode === 'new' ? 'New comment' : 'Comment'}
      placement="bottom-start"
    >
      {mode === 'new' ? (
        <Compose value={draft} onChange={setDraft} onSend={post} placeholder="Add a comment…" label="Your comment" send="Comment" rows={2} autoFocus />
      ) : comment ? (
        <>
          {editable && (
            <button type="button" className="comment-resolve" aria-label="Resolve" data-tip="Resolve: done with it (⌘Z brings it back)" onClick={resolve}>
              <Check size={15} strokeWidth={2.4} aria-hidden />
            </button>
          )}
          <ol className="comment-entries">
            {comment.thread.map((entry) => (
              <li key={entry.id} className="comment-entry">
                <div className="comment-meta">
                  <time dateTime={new Date(entry.at).toISOString()}>{when(entry.at)}</time>
                  {entry.edited && <span>· edited</span>}
                  {editable && editing?.id !== entry.id && (
                    <span className="comment-tools">
                      <button type="button" className="comment-tool" aria-label="Edit" data-tip="Edit" onClick={() => setEditing({ id: entry.id, text: entry.text })}>
                        <Pencil size={13} aria-hidden />
                      </button>
                      <button type="button" className="comment-tool is-danger" aria-label="Delete" data-tip="Delete" onClick={() => remove(entry)}>
                        <Trash2 size={13} aria-hidden />
                      </button>
                    </span>
                  )}
                </div>
                {editing?.id === entry.id ? (
                  <Compose
                    value={editing.text}
                    onChange={(text) => setEditing({ id: entry.id, text })}
                    onSend={saveEdit}
                    label="Edit your comment"
                    send="Save"
                    rows={2}
                    autoFocus
                  />
                ) : (
                  <p className="comment-text">{entry.text}</p>
                )}
              </li>
            ))}
          </ol>
          {editable && <Compose value={reply} onChange={setReply} onSend={sendReply} placeholder="Reply…" label="Reply" send="Reply" rows={1} inputRef={replyRef} />}
        </>
      ) : null}
    </Popover>
  );
}

/** A soft field with a round send button inside it: Enter sends, Shift+Enter starts a new line. */
function Compose({
  value,
  onChange,
  onSend,
  placeholder,
  label,
  send,
  rows,
  autoFocus,
  inputRef,
}: {
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  placeholder?: string;
  label: string;
  send: string;
  rows: number;
  autoFocus?: boolean;
  inputRef?: RefObject<HTMLTextAreaElement | null>;
}) {
  return (
    <form
      className="comment-compose"
      onSubmit={(e) => {
        e.preventDefault();
        onSend();
      }}
    >
      <textarea
        ref={(el) => {
          if (inputRef) inputRef.current = el;
          if (el && autoFocus && !el.dataset.placed) {
            el.dataset.placed = '1';
            requestAnimationFrame(() => {
              el.focus({ preventScroll: true });
              el.setSelectionRange(el.value.length, el.value.length);
              grow(el);
            });
          }
        }}
        data-autofocus={autoFocus || undefined}
        className="comment-input"
        aria-label={label}
        placeholder={placeholder}
        rows={rows}
        maxLength={COMMENT_LIMIT}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          grow(e.target);
        }}
        onKeyDown={enterSends(onSend)}
      />
      <button type="submit" className="comment-send" aria-label={send} data-tip={`${send} (↵)`} disabled={!value.trim()}>
        {send === 'Save' ? <Check size={15} strokeWidth={2.6} aria-hidden /> : <ArrowUp size={15} strokeWidth={2.4} aria-hidden />}
      </button>
    </form>
  );
}
