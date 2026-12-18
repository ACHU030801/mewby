import { posToDOMRect, type Editor, type JSONContent } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import type { Transaction } from '@tiptap/pm/state';
import { Check, Loader2, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Popover } from '../components/Popover';
import { aiAvailable, aiService, markdownToNodes } from './ai';
import { onDictated } from './dictation';

type Phase = 'offer' | 'working' | 'done' | 'error';
const OURS = 'tidyDictation';

/**
 * After each dictation, a small "Tidy with Claude" button under what was written. Claude takes out the ums and
 * false starts, applies "no wait" corrections, fixes punctuation and lays spoken lists out as lists, keeping the
 * words. Undo (or ⌘Z) brings back what was said. Writing on, clicking elsewhere or Esc puts the button away.
 */
export function TidyDictation({ editor }: { editor: Editor }) {
  const [phase, setPhase] = useState<Phase | null>(null);
  const [error, setError] = useState('');
  // The dictated words (then the tidied ones), kept in step with edits while Claude works.
  const range = useRef({ from: 0, to: 0 });
  const said = useRef('');
  const request = useRef<AbortController | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const hide = () => {
    request.current?.abort();
    request.current = null;
    setPhase(null);
  };

  useEffect(
    () =>
      onDictated((written) => {
        if (written.editor !== editor || !aiAvailable() || !editor.isEditable) return;
        request.current?.abort();
        range.current = { from: written.from, to: written.to };
        said.current = editor.state.doc.textBetween(written.from, written.to, '\n', ' ');
        setError('');
        setPhase('offer');
      }),
    [editor],
  );
  useEffect(() => () => request.current?.abort(), []);

  // Any change to the note but ours means the person has moved on, except while Claude works: then the words are
  // followed, and checked before they are replaced.
  useEffect(() => {
    if (!phase) return;
    const follow = ({ transaction }: { transaction: Transaction }) => {
      if (!transaction.docChanged || transaction.getMeta(OURS)) return;
      if (phaseRef.current !== 'working') return hide();
      const r = range.current;
      range.current = { from: transaction.mapping.map(r.from, 1), to: transaction.mapping.map(r.to, -1) };
    };
    editor.on('transaction', follow);
    return () => {
      editor.off('transaction', follow);
    };
  }, [editor, phase]);

  // "Tidied" steps back on its own after a few seconds.
  useEffect(() => {
    if (phase !== 'done') return;
    const t = setTimeout(() => setPhase((p) => (p === 'done' ? null : p)), 6000);
    return () => clearTimeout(t);
  }, [phase]);

  const tidy = async () => {
    const svc = aiService();
    if (!svc || phaseRef.current === 'working') return;
    const ctrl = new AbortController();
    request.current = ctrl;
    setError('');
    setPhase('working');
    try {
      const problem = await svc.check();
      if (problem) throw new Error(problem);
      const tidied = await svc.ask({ task: 'tidy', prompt: 'Tidy this dictation.', context: said.current }, ctrl.signal);
      if (ctrl.signal.aborted) return;
      let { from, to } = range.current;
      const { doc } = editor.state;
      if (to > doc.content.size || doc.textBetween(from, to, '\n', ' ') !== said.current) {
        throw new Error('The words changed while Claude was tidying them, so they were left as they are.');
      }
      const nodes = markdownToNodes(tidied, editor.schema);
      const inline = nodes.length === 1 && nodes[0].type === 'paragraph';
      const content: JSONContent[] = inline ? (nodes[0].content ?? []) : nodes;
      if (!content.length) throw new Error('Claude sent back nothing. The words are as you said them.');
      // Blocks (a list, several paragraphs) take the whole line when the dictation was all of it.
      const $from = doc.resolve(from);
      const $to = doc.resolve(to);
      if (!inline && $from.sameParent($to) && $from.parent.type.name === 'paragraph' && $from.parentOffset === 0 && $to.parentOffset === $to.parent.content.size) {
        from = $from.before();
        to = $to.after();
      }
      editor
        .chain()
        .command(({ tr }) => {
          closeHistory(tr); // its own step in the history, so Undo takes back exactly this
          tr.setMeta(OURS, true);
          return true;
        })
        .insertContentAt({ from, to }, content)
        .focus(undefined, { scrollIntoView: false })
        .run();
      range.current = { from, to: editor.state.selection.to };
      setPhase('done');
    } catch (err) {
      if (ctrl.signal.aborted) return;
      setError((err as Error).message || 'Claude couldn’t tidy it. Try again.');
      setPhase('error');
    } finally {
      if (request.current === ctrl) request.current = null;
    }
  };

  const undo = () => {
    editor.chain().focus(undefined, { scrollIntoView: false }).undo().run();
    hide();
  };

  // Under the end of the words; re-measured as the note scrolls or changes size.
  const anchor = useMemo(
    () => ({
      getBoundingClientRect: () => {
        const at = Math.min(range.current.to, editor.state.doc.content.size);
        return posToDOMRect(editor.view, at, at);
      },
      contextElement: editor.view.dom,
    }),
    // A new anchor when the phase changes, so the button is placed again after the words change.
    [editor, phase],
  );

  return (
    <Popover anchor={anchor} open={phase !== null && editor.isEditable} onClose={hide} autoFocus={false} className="tidy-chip" label="Tidy dictation" placement="bottom-start" gap={6}>
      {phase === 'offer' && (
        <>
          <button key="tidy" type="button" className="tidy-btn" onClick={tidy}>
            <Sparkles size={14} strokeWidth={2} aria-hidden />
            Tidy with Claude
          </button>
          <button key="x" type="button" className="tidy-x" aria-label="Keep as said" data-tip="Keep as said" onClick={hide}>
            <X size={14} />
          </button>
        </>
      )}
      {phase === 'working' && (
        <>
          <span key="status" className="tidy-status" role="status">
            <Loader2 size={14} className="spin" aria-hidden />
            Tidying…
          </span>
          <button key="stop" type="button" className="tidy-btn is-quiet" onClick={hide}>
            Stop
          </button>
        </>
      )}
      {phase === 'done' && (
        <>
          <span key="status" className="tidy-status" role="status">
            <Check size={14} aria-hidden />
            Tidied
          </span>
          <button key="undo" type="button" className="tidy-btn is-quiet" onClick={undo}>
            Undo
          </button>
        </>
      )}
      {phase === 'error' && (
        <>
          <span key="error" className="tidy-error" role="alert">
            {error}
          </span>
          <button key="again" type="button" className="tidy-btn" onClick={tidy}>
            Try again
          </button>
        </>
      )}
    </Popover>
  );
}
