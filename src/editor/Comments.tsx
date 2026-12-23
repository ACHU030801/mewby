import { posToDOMRect, type Editor } from '@tiptap/core';
import { Check, MessageSquare, MessageSquarePlus, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useReducer, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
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

  const quote = mode === 'new' && ui.draft ? editor.state.doc.textBetween(ui.draft.from, ui.draft.to, ' ', ' ') : (comment?.quote ?? '');

  return (
    <Popover
      anchor={anchor}
      open={Boolean(mode) && !gone}
      onClose={close}
      autoFocus={mode === 'new'}
      className="comment-pop"
      label={mode === 'new' ? 'New comment' : 'Comment'}
      placement="bottom-start"
    >
      {mode === 'new' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            post();
          }}
        >
          <div className="comment-head">
            <MessageSquarePlus size={15} strokeWidth={2} aria-hidden />
            <span>Comment</span>
          </div>
          <p className="comment-quote">{quote}</p>
          <textarea
            data-autofocus
            className="field comment-field"
            aria-label="Your comment"
            placeholder="Add a comment…"
            rows={2}
            maxLength={COMMENT_LIMIT}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              grow(e.target);
            }}
            onKeyDown={enterSends(post)}
          />
          <div className="comment-actions">
            <span className="comment-hint">↵ to comment · ⇧↵ new line</span>
            <button type="button" className="btn btn-quiet btn-small" onClick={close}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-small" disabled={!draft.trim()}>
              Comment
            </button>
          </div>
        </form>
      ) : comment ? (
        <>
          <div className="comment-head">
            <MessageSquare size={15} strokeWidth={2} aria-hidden />
            <span>{comment.thread.length === 1 ? 'Comment' : `${comment.thread.length} comments`}</span>
            {editable && (
              <button type="button" className="btn btn-quiet btn-small comment-resolve" onClick={resolve} data-tip="Done with it: takes the comment away (⌘Z brings it back)">
                <Check size={14} strokeWidth={2.4} aria-hidden /> Resolve
              </button>
            )}
          </div>
          <p className="comment-quote">{quote}</p>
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
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveEdit();
                    }}
                  >
                    <textarea
                      ref={(el) => {
                        if (el && document.activeElement !== el && !el.dataset.placed) {
                          el.dataset.placed = '1';
                          el.focus();
                          el.setSelectionRange(el.value.length, el.value.length);
                          grow(el);
                        }
                      }}
                      className="field comment-field"
                      aria-label="Edit your comment"
                      rows={2}
                      maxLength={COMMENT_LIMIT}
                      value={editing.text}
                      onChange={(e) => {
                        setEditing({ id: entry.id, text: e.target.value });
                        grow(e.target);
                      }}
                      onKeyDown={enterSends(saveEdit)}
                    />
                    <div className="comment-actions">
                      <button type="button" className="btn btn-quiet btn-small" onClick={() => setEditing(null)}>
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-primary btn-small" disabled={!editing.text.trim()}>
                        Save
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="comment-text">{entry.text}</p>
                )}
              </li>
            ))}
          </ol>
          {editable && (
            <form
              className="comment-reply"
              onSubmit={(e) => {
                e.preventDefault();
                sendReply();
              }}
            >
              <textarea
                ref={replyRef}
                className="field comment-field"
                aria-label="Reply"
                placeholder="Reply…"
                rows={1}
                maxLength={COMMENT_LIMIT}
                value={reply}
                onChange={(e) => {
                  setReply(e.target.value);
                  grow(e.target);
                }}
                onKeyDown={enterSends(sendReply)}
              />
              {reply.trim() && (
                <div className="comment-actions">
                  <button type="submit" className="btn btn-primary btn-small">
                    Reply
                  </button>
                </div>
              )}
            </form>
          )}
        </>
      ) : null}
    </Popover>
  );
}
