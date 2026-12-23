import { posToDOMRect, type Editor } from '@tiptap/core';
import { DOMSerializer } from '@tiptap/pm/model';
import { TextSelection, type Transaction } from '@tiptap/pm/state';
import { useEditorState, type JSONContent } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Feather,
  Languages,
  ListChecks,
  Loader2,
  MessageSquareText,
  PenLine,
  RotateCcw,
  Shrink,
  MessageSquarePlus,
  Sparkles,
  SpellCheck,
  TextQuote,
  WandSparkles,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Popover, usePopoverBoundary } from '../components/Popover';
import {
  actionItemsBlocks,
  actionItemsSection,
  aiAvailable,
  aiService,
  asChecklist,
  insertReply,
  markdownToNodes,
  normalizeRange,
  noteMarkdown,
  putActionItems,
  putSummaryAtTop,
  replaceWithReply,
  selectionMarkdown,
  summaryBlock,
  topSummary,
} from './ai';
import { editorBus } from './bus';
import { markAiTarget } from './extensions/AiTarget';
import { ALT, MOD } from './Toolbar';
import { canComment } from './Comments';
import { commentUi } from './extensions/Comment';

/* ---------------- what Claude can do with selected text ---------------- */

interface Choice {
  id: string;
  label: string;
  icon?: LucideIcon;
  prompt?: string;
  /** Its answer belongs after the text rather than in its place (a summary, what comes next). */
  below?: boolean;
  sub?: 'tone' | 'translate';
}

const ACTIONS: Choice[] = [
  { id: 'improve', label: 'Improve writing', icon: WandSparkles, prompt: 'Improve the writing of the selected text: clearer and better flowing, with the same meaning, voice and about the same length.' },
  { id: 'grammar', label: 'Fix spelling & grammar', icon: SpellCheck, prompt: 'Fix the spelling, grammar and punctuation of the selected text. Change nothing else.' },
  { id: 'shorter', label: 'Make shorter', icon: Shrink, prompt: 'Make the selected text shorter, keeping everything that matters.' },
  { id: 'longer', label: 'Make longer', icon: Expand, prompt: 'Make the selected text longer, with a little more detail, in the same voice. Add nothing that isn’t true to it.' },
  { id: 'simpler', label: 'Use simpler words', icon: Feather, prompt: 'Rewrite the selected text in simpler, plainer words, keeping its meaning.' },
  { id: 'tone', label: 'Change tone', icon: MessageSquareText, sub: 'tone' },
  { id: 'continue', label: 'Continue writing', icon: PenLine, prompt: 'Continue writing from where the selected text ends, in the same voice and layout. Reply with only the new text that follows it.', below: true },
  { id: 'summarize', label: 'Summarize', icon: TextQuote, prompt: 'Summarize the selected text in a few short sentences, or a short list if it covers several points.', below: true },
  { id: 'translate', label: 'Translate', icon: Languages, sub: 'translate' },
];
const TONES = ['Professional', 'Friendly', 'Confident', 'Casual', 'Direct'];
const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Hindi', 'Malayalam', 'Arabic', 'Japanese', 'Chinese'];
const tone = (name: string): Choice => ({ id: `tone:${name}`, label: `${name[0].toUpperCase()}${name.slice(1)} tone`, prompt: `Rewrite the selected text in a ${name.toLowerCase()} tone, keeping its meaning.` });
const language = (name: string): Choice => ({ id: `lang:${name}`, label: `Translate into ${name}`, prompt: `Translate the selected text into ${name}, keeping its layout.` });
const SUB_TITLE = { tone: 'Change tone', translate: 'Translate' } as const;

/* ---------------- and with the whole note (nothing selected) ---------------- */

type NoteTask = 'summary' | 'actions';
const SUMMARIZE: Choice = { id: 'summarize-note', label: 'Summarize this note', icon: TextQuote };
const FIND_ACTIONS: Choice = { id: 'action-items', label: 'Find action items', icon: ListChecks };
/** Below this many words the Ask box doesn't suggest these (/summarize and /action items still work). */
const SUGGEST_FROM = 25;
const SUMMARY_PROMPT =
  'Summarize this note for someone who hasn’t read it, in well under a third of its length. Start with one sentence on what it is about. If it covers more than one point, follow with the key points as a bulleted list (six at most), including any decisions, deadlines and tasks it records, with who has them. Add nothing that isn’t in the note. [secret] marks a hidden value, such as a password: don’t mention it or that there is one. No heading. Write in the note’s own language.';
const ACTIONS_PROMPT =
  'Find the action items in this note: tasks someone has agreed, been asked or needs to do (not decisions or standing rules). Reply with a Markdown checklist and nothing else, one item per line ("- [ ] "): a short task starting with a verb, then " — " and who has it and when it is due, if the note says (for example "- [ ] Update the calendar invite — Sam, today"). Include only what the note says or clearly asks for; invent nothing, and leave out what is already done. [secret] marks a hidden value, such as a password: never mention it. Write in the note’s own language. If there are none, reply with just: NONE';
const NO_ACTIONS = 'Claude found no action items in this note.';

const choicesFor = (mode: 'write' | 'edit', sub: Choice['sub'] | null, noteWords: number): Choice[] =>
  mode === 'write' ? (noteWords >= SUGGEST_FROM ? [SUMMARIZE, FIND_ACTIONS] : []) : sub === 'tone' ? TONES.map(tone) : sub === 'translate' ? LANGUAGES.map(language) : ACTIONS;

interface Request {
  label: string;
  prompt: string;
  context: string;
  below: boolean;
  /** About the whole note: a summary (for the top) or its action items (for the end), never in place of anything. */
  note?: NoteTask;
}

const words = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

/**
 * Claude in the editor. With nothing selected (/ask, ⌘J): a box at the cursor, and the answer goes straight in.
 * With text selected (⌘J, or the ✦ Claude button over it): things to do with it (improve, fix, shorten, change
 * the tone, continue, summarize, translate, or anything you type), a preview of Claude's version, then Replace or
 * Insert below, or tell Claude what to change. A summary of the whole note, or its action items (the box's
 * suggestions, /summarize and /action items, the page's More menu), previews the same way, then goes in a Summary
 * panel at the top or an Action items checklist at the end, replacing an earlier one.
 * Closing (Esc, Discard, a click elsewhere) stops any request.
 */
export function AskAiMenu({ editor, title = '' }: { editor: Editor; title?: string }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'write' | 'edit'>('write');
  const [phase, setPhase] = useState<'ask' | 'working' | 'result'>('ask');
  const [sub, setSub] = useState<Choice['sub'] | null>(null);
  const [prompt, setPrompt] = useState('');
  const [refine, setRefine] = useState('');
  const [hi, setHi] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  // Not a failure, just news (no action items found): said in a quieter voice than an error.
  const [notice, setNotice] = useState<string | null>(null);
  const [about, setAbout] = useState(0);
  const [result, setResult] = useState<{ markdown: string; nodes: JSONContent[] } | null>(null);
  const [asked, setAsked] = useState<Request | null>(null);
  const [noteWords, setNoteWords] = useState(0);
  // The text it is about (or where the answer goes), kept in step with edits while the box is open.
  const target = useRef({ from: 0, to: 0 });
  const original = useRef('');
  const atoms = useRef<JSONContent[]>([]);
  const noteText = useRef('');
  const taskOnOpen = useRef<NoteTask | null>(null);
  const request = useRef<AbortController | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  // What the bubble over a selection offers: ✦ Claude (not in code), and Comment wherever comments are kept (code too).
  const offerFor = (e: Editor, state = e.state) => {
    const { selection, doc } = state;
    // Nothing while a comment is being written about the selection.
    if (commentUi(state).draft) return { claude: false, comment: false };
    const text = selection instanceof TextSelection && !selection.empty ? doc.textBetween(selection.from, selection.to, ' ', ' ').trim() : '';
    return {
      claude: aiAvailable() && !e.isActive('codeBlock') && text.length > 1,
      comment: canComment(e) && text.length > 0 && !commentUi(state).draft,
    };
  };
  const offer = useEditorState({ editor, selector: ({ editor: e }) => offerFor(e), equalityFn: (a, b) => a.claude === b?.claude && a.comment === b?.comment });
  const input = useRef<HTMLTextAreaElement>(null);
  const refineInput = useRef<HTMLTextAreaElement>(null);
  const preview = useRef<HTMLDivElement>(null);

  const show = () => {
    if (!editor.isEditable || !aiAvailable() || openRef.current) return false;
    const { selection, doc } = editor.state;
    const edit = selection instanceof TextSelection && !selection.empty && doc.textBetween(selection.from, selection.to, ' ', ' ').trim().length > 0;
    if (edit) {
      const range = normalizeRange(doc, selection.from, selection.to);
      const sent = selectionMarkdown(doc, range.from, range.to);
      target.current = range;
      original.current = sent.markdown;
      atoms.current = sent.atoms;
      setAbout(words(doc.textBetween(range.from, range.to, ' ', ' ')));
      markAiTarget(editor.view, range);
    } else {
      const { from, to, empty } = selection;
      target.current = { from, to };
      original.current = empty ? '' : doc.textBetween(from, to, '\n\n', ' ');
      atoms.current = [];
      setAbout(words(original.current));
      setNoteWords(noteMarkdown(doc).words);
    }
    setMode(edit ? 'edit' : 'write');
    setPhase('ask');
    setSub(null);
    setPrompt('');
    setRefine('');
    setHi(-1);
    setError(null);
    setNotice(null);
    setResult(null);
    setAsked(null);
    setOpen(true);
    return true;
  };

  // /summarize, /action items and the page's More menu: the box opens already working, at the cursor, or from the
  // menu where the answer will go (the top for a summary, the end for action items).
  const startNoteTask = (task: NoteTask, from?: string) => {
    if (!editor.isEditable || !aiAvailable() || openRef.current) return;
    if (from === 'page') editor.commands.focus(task === 'summary' ? 'start' : 'end');
    else if (!editor.state.selection.empty) editor.commands.setTextSelection(editor.state.selection.to);
    if (show()) taskOnOpen.current = task;
  };

  useEffect(() => {
    // ⌘J: about the selection when there is one, otherwise a box at the cursor (as /ask).
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'j' && show()) e.preventDefault();
    };
    const dom = editor.view.dom;
    dom.addEventListener('keydown', onKey);
    const off = editorBus.on('ai', () => show());
    const offSummary = editorBus.on('summarize', (from) => startNoteTask('summary', from));
    const offActions = editorBus.on('actions', (from) => startNoteTask('actions', from));
    return () => {
      dom.removeEventListener('keydown', onKey);
      off();
      offSummary();
      offActions();
    };
    // (show reads only refs and the editor)
  }, [editor]);

  useEffect(() => {
    if (!open) return;
    const follow = ({ transaction }: { transaction: Transaction }) => {
      if (!transaction.docChanged) return;
      const t = target.current;
      // A range keeps to its own text; a bare cursor stays before anything typed at it.
      const collapsed = t.from === t.to;
      target.current = { from: transaction.mapping.map(t.from, collapsed ? -1 : 1), to: transaction.mapping.map(t.to, -1) };
    };
    editor.on('transaction', follow);
    return () => {
      editor.off('transaction', follow);
    };
  }, [editor, open]);

  // Typing straight after ⌘J goes in the box, not the note. (The Popover would focus it a frame later; its own
  // effect runs first, so it still knows to hand focus back to the note on Esc.)
  useEffect(() => {
    if (!open) return;
    if (phase === 'ask') input.current?.focus({ preventScroll: true });
    if (phase === 'result') refineInput.current?.focus({ preventScroll: true });
  }, [open, phase]);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    const task = taskOnOpen.current;
    if (!open || !task) return;
    taskOnOpen.current = null;
    runNoteTask(task);
  });

  // Claude's version, drawn the way the note draws it (lists, chips and all).
  useLayoutEffect(() => {
    const el = preview.current;
    if (!el || !result) return;
    try {
      const doc = editor.schema.nodeFromJSON({ type: 'doc', content: result.nodes });
      el.replaceChildren(DOMSerializer.fromSchema(editor.schema).serializeFragment(doc.content));
    } catch {
      el.textContent = result.markdown;
    }
  }, [editor, result, phase]);

  const close = () => {
    request.current?.abort();
    request.current = null;
    setOpen(false);
    if (mode === 'edit') markAiTarget(editor.view, null);
    // A button in the box (Discard, Stop) had the keyboard and is gone: hand it back to the note. A click
    // elsewhere that closed the box keeps it where it went. (Unless the page went with it.)
    requestAnimationFrame(() => {
      if (editor.isDestroyed) return;
      const now = document.activeElement;
      if (!now || now === document.body) editor.commands.focus(undefined, { scrollIntoView: false });
    });
  };

  const run = async (req: Request) => {
    const svc = aiService();
    if (!svc || request.current) return;
    const ctrl = new AbortController();
    request.current = ctrl;
    const had = result;
    setAsked(req);
    setError(null);
    setNotice(null);
    setPhase('working');
    try {
      const problem = await svc.check();
      if (problem) throw new Error(problem);
      const reply = await svc.ask(req.context ? { prompt: req.prompt, context: req.context } : { prompt: req.prompt }, ctrl.signal);
      if (ctrl.signal.aborted) return;
      let nodes = markdownToNodes(reply, editor.schema, atoms.current);
      if (req.note === 'actions') {
        nodes = /^\s*NONE\.?\s*$/i.test(reply) ? [] : asChecklist(nodes);
        if (!nodes.length) {
          setNotice(NO_ACTIONS);
          setPhase(had ? 'result' : 'ask');
          return;
        }
      }
      if (mode === 'write' && !req.note) {
        insertReply(editor, nodes, target.current);
        setPrompt('');
        setOpen(false);
        return;
      }
      setResult({ markdown: reply, nodes });
      setRefine('');
      setPhase('result');
    } catch (err) {
      if (ctrl.signal.aborted) return;
      setError((err as Error).message || 'Claude couldn’t answer. Try again.');
      setPhase(had ? 'result' : 'ask');
    } finally {
      if (request.current === ctrl) request.current = null;
    }
  };

  const stop = () => {
    request.current?.abort();
    request.current = null;
    setPhase(result ? 'result' : 'ask');
  };

  const items = useMemo(() => {
    const all = choicesFor(mode, sub, noteWords);
    const q = prompt.trim().toLowerCase();
    return q ? all.filter((c) => c.label.toLowerCase().includes(q)) : all;
  }, [mode, sub, noteWords, prompt]);

  const runNoteTask = (task: NoteTask) => {
    const note = noteMarkdown(editor.state.doc, task === 'actions');
    if (!note.words) {
      setError(task === 'summary' ? 'There’s nothing in this note to summarize yet.' : 'There’s nothing in this note to look through yet.');
      return;
    }
    atoms.current = note.atoms;
    noteText.current = `The note${title.trim() ? ` “${title.trim()}”` : ''}:\n"""\n${note.markdown}\n"""`;
    if (task === 'summary') return run({ label: 'Summary of this note', prompt: `${SUMMARY_PROMPT}\n\n${noteText.current}`, context: '', below: false, note: task });
    // Run again, the list already there is kept as it is (ticks, and items added by hand) and only added to.
    const listed = note.listed
      ? `\n\nAlready listed under Action items (keep each one exactly as written, with its [x] if ticked, and add only what is missing):\n"""\n${note.listed}\n"""`
      : '';
    run({ label: 'Action items', prompt: `${ACTIONS_PROMPT}\n\n${noteText.current}${listed}`, context: '', below: false, note: task });
  };

  const choose = (c: Choice) => {
    if (c.id === SUMMARIZE.id) return runNoteTask('summary');
    if (c.id === FIND_ACTIONS.id) return runNoteTask('actions');
    if (c.sub) {
      setSub(c.sub);
      setPrompt('');
      setHi(-1);
      input.current?.focus({ preventScroll: true });
      return;
    }
    run({ label: c.label, prompt: c.prompt!, context: original.current, below: !!c.below });
  };

  const askTyped = () => {
    const text = prompt.trim();
    if (!text) return;
    if (mode === 'write') return run({ label: text, prompt: text, context: original.current, below: false });
    if (sub === 'tone') return choose(tone(text));
    if (sub === 'translate') return choose(language(text));
    run({ label: text, prompt: text, context: original.current, below: false });
  };

  const revise = () => {
    const text = refine.trim();
    if (!text || !result || !asked) return;
    if (asked.note) {
      const what = asked.note === 'summary' ? 'summary' : 'list';
      const shape = asked.note === 'summary' ? 'with no heading' : 'as a Markdown checklist';
      const current = `The ${what}:\n"""\n${result.markdown}\n"""`;
      return run({ ...asked, prompt: `${text}\n\nApply this to the ${what} below and reply with the whole revised ${what}, ${shape}.\n\n${current}\n\n${noteText.current}` });
    }
    run({ label: text, prompt: `${text}\n\nApply this to the selected text and reply with the whole revised text.`, context: result.markdown, below: asked.below });
  };

  const replace = () => {
    if (!result) return;
    close();
    replaceWithReply(editor, target.current, result.nodes);
  };
  const insertBelow = () => {
    if (!result) return;
    close();
    insertReply(editor, result.nodes, { from: target.current.to, to: target.current.to });
  };
  // A note-wide answer's own place: the summary at the top, the action items at the end.
  const putInPlace = () => {
    if (!result || !asked?.note) return;
    close();
    if (asked.note === 'summary') putSummaryAtTop(editor, result.nodes);
    else putActionItems(editor, result.nodes);
  };
  const insertHere = () => {
    if (!result || !asked?.note) return;
    close();
    insertReply(editor, asked.note === 'summary' ? [summaryBlock(result.nodes)] : actionItemsBlocks(result.nodes), target.current);
  };

  const anchor = useMemo(
    () => ({
      getBoundingClientRect: () => {
        const size = editor.state.doc.content.size;
        return posToDOMRect(editor.view, Math.min(target.current.from, size), Math.min(target.current.to, size));
      },
      contextElement: editor.view.dom,
    }),
    // One anchor for the editor: the box re-places itself as it changes size, and the Popover keeps knowing where
    // the keyboard was before it opened (so Esc hands it back to the note).
    [editor],
  );

  const working = phase === 'working';
  const below = asked?.below ?? false;
  const noteResult = phase !== 'ask' && !!asked?.note;
  // Already in the note (so the button updates it), and whether the cursor is anywhere but where it would go.
  let earlier = false;
  let canInsertHere = false;
  if (noteResult) {
    const { doc } = editor.state;
    const at = Math.min(target.current.from, doc.content.size);
    const block = doc.resolve(at).index(0);
    if (asked?.note === 'summary') {
      earlier = !!topSummary(doc);
      canInsertHere = block > (earlier ? 1 : 0);
    } else {
      const section = actionItemsSection(doc);
      earlier = !!section;
      let last = doc.childCount - 1;
      while (last > 0 && doc.child(last).type.name === 'paragraph' && !doc.child(last).content.size) last--;
      canInsertHere = block < last && !(section && at >= section.from && at <= section.to);
    }
  }
  const placeLabel = asked?.note === 'summary' ? (earlier ? 'Update summary' : 'Add to top') : earlier ? 'Update action items' : 'Add to end';

  // The ✦ Claude button keeps to the same area as the panel: the card, in the quick note.
  const boundary = usePopoverBoundary();
  const bubbleOptions = useMemo(() => {
    const area = boundary ? { boundary } : {};
    return { placement: 'top' as const, offset: 8, flip: { padding: 8, ...area }, shift: { padding: 8, ...area } };
  }, [boundary]);

  // Arrowing through a list that scrolls (a short card) keeps the highlighted choice in view.
  useEffect(() => {
    if (hi < 0 || !items[hi]) return;
    document.getElementById(`ai-choice-${items[hi].id}`)?.scrollIntoView({ block: 'nearest' });
  }, [hi, items]);

  return (
    <>
      {!open && (
        <BubbleMenu
          editor={editor}
          pluginKey="claudeSelection"
          className="ai-bubble"
          updateDelay={150}
          shouldShow={({ editor: e, state, from, to }) => {
            // Not while a comment is being written about the selection either.
            if (openRef.current || !e.isEditable || !(state.selection instanceof TextSelection) || to <= from || commentUi(state).draft) return false;
            const o = offerFor(e, state);
            return o.claude || o.comment;
          }}
          options={bubbleOptions}
        >
          <span className="ai-bubble-row">
            {offer?.claude && (
              <button type="button" className="ai-bubble-btn" onMouseDown={(e) => e.preventDefault()} onClick={show} aria-label={`Ask Claude about the selection (${MOD}J)`}>
                <Sparkles size={14} strokeWidth={2} aria-hidden />
                Claude
                <kbd>{MOD}J</kbd>
              </button>
            )}
            {offer?.comment && (
              <button
                type="button"
                className="ai-bubble-btn"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => editorBus.emit('comment')}
                aria-label={`Comment on the selection (${MOD}${ALT}M)`}
              >
                <MessageSquarePlus size={14} strokeWidth={2} aria-hidden />
                Comment
                <kbd>
                  {MOD}
                  {ALT}M
                </kbd>
              </button>
            )}
          </span>
        </BubbleMenu>
      )}

      <Popover
        anchor={anchor}
        open={open && editor.isEditable}
        onClose={close}
        className={`ai-editor${mode === 'edit' || noteResult ? ' is-edit' : ''}`}
        label={mode === 'edit' ? 'Claude, on the selected text' : 'Ask Claude'}
        placement="bottom-start"
      >
        <div className="ai-head">
          <Sparkles size={15} strokeWidth={2} aria-hidden />
          <span>{(mode === 'edit' || noteResult) && phase !== 'ask' && asked ? asked.label : 'Ask Claude'}</span>
          {about > 0 && phase === 'ask' && <span className="ai-about">About the selection · {about === 1 ? '1 word' : `${about} words`}</span>}
        </div>

        {phase === 'ask' || (mode === 'write' && !noteResult) ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askTyped();
            }}
          >
            {sub && (
              <button type="button" className="ai-back" onClick={() => setSub(null)}>
                <ChevronLeft size={15} aria-hidden />
                {SUB_TITLE[sub]}
              </button>
            )}
            <textarea
              ref={input}
              data-autofocus
              className="field ai-input"
              aria-label={mode === 'edit' ? 'What should Claude do with the selected text?' : 'What should Claude do?'}
              aria-controls={items.length ? 'ai-choices' : undefined}
              aria-activedescendant={hi >= 0 && items[hi] ? `ai-choice-${items[hi].id}` : undefined}
              rows={mode === 'edit' ? 1 : 2}
              placeholder={
                mode === 'write'
                  ? about
                    ? 'What should Claude do with it? Make it shorter, fix the grammar…'
                    : 'What should Claude write? A checklist for a launch, a summary of…'
                  : sub === 'tone'
                    ? 'Or describe the tone…'
                    : sub === 'translate'
                      ? 'Or type a language…'
                      : 'Tell Claude what to do with it…'
              }
              value={prompt}
              readOnly={working}
              onChange={(e) => {
                setPrompt(e.target.value);
                const q = e.target.value.trim().toLowerCase();
                setHi(q && choicesFor(mode, sub, noteWords).some((c) => c.label.toLowerCase().includes(q)) ? 0 : -1);
              }}
              onKeyDown={(e) => {
                if (!working) {
                  if (e.key === 'ArrowDown' && items.length) {
                    e.preventDefault();
                    setHi((h) => Math.min(items.length - 1, h + 1));
                    return;
                  }
                  if (e.key === 'ArrowUp' && hi >= 0) {
                    e.preventDefault();
                    setHi((h) => h - 1);
                    return;
                  }
                  if (e.key === 'Backspace' && sub && !prompt) {
                    e.preventDefault();
                    setSub(null);
                    return;
                  }
                }
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (working) return;
                  if (hi >= 0 && items[hi]) choose(items[hi]);
                  else askTyped();
                }
              }}
            />
            {!working && items.length > 0 && (
              <div className="ai-choices" id="ai-choices" role="listbox" aria-label={sub ? SUB_TITLE[sub] : mode === 'edit' ? 'Things Claude can do' : 'Suggestions'}>
                {items.map((c, i) => {
                  const Icon = c.icon;
                  return (
                    <button
                      key={c.id}
                      id={`ai-choice-${c.id}`}
                      type="button"
                      role="option"
                      aria-selected={i === hi}
                      tabIndex={-1}
                      className={`ai-choice${i === hi ? ' is-active' : ''}`}
                      // Only a pointer that moves picks (the box can open under one resting there).
                      onMouseMove={(e) => (e.movementX || e.movementY) && hi !== i && setHi(i)}
                      onClick={() => choose(c)}
                    >
                      {Icon && <Icon size={15} strokeWidth={1.9} aria-hidden />}
                      <span>{c.label}</span>
                      {c.sub && <ChevronRight size={14} className="ai-choice-more" aria-hidden />}
                    </button>
                  );
                })}
              </div>
            )}
            {error && (
              <p className="ai-error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="ai-error is-quiet" role="status">
                {notice}
              </p>
            )}
            <div className="ai-foot">
              {working ? (
                <span className="ai-working" role="status">
                  <Loader2 size={14} className="spin" aria-hidden />
                  Claude is writing…
                </span>
              ) : (
                <span className="ai-note">{mode === 'edit' ? 'Sent to Claude with your Claude login · secrets stay here' : 'Sent to Claude with your Claude login · ↵ to ask'}</span>
              )}
              {/* Separate keys: one reused button would turn into Ask under the click that pressed Stop, and send again. */}
              {working ? (
                <button
                  key="stop"
                  type="button"
                  className="btn btn-quiet"
                  onClick={(e) => {
                    e.preventDefault();
                    stop();
                  }}
                >
                  Stop
                </button>
              ) : (
                mode === 'write' && (
                  <button key="ask" type="submit" className="btn btn-primary" disabled={!prompt.trim()}>
                    Ask
                  </button>
                )
              )}
            </div>
          </form>
        ) : (
          <div className="ai-result">
            {result && <div ref={preview} className={`doc ai-preview${working ? ' is-stale' : ''}`} aria-label="Claude’s version" />}
            {error && (
              <p className="ai-error" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="ai-error is-quiet" role="status">
                {notice}
              </p>
            )}
            {working ? (
              <div className="ai-foot">
                <span className="ai-working" role="status">
                  <Loader2 size={14} className="spin" aria-hidden />
                  Claude is writing…
                </span>
                <button key="stop" type="button" className="btn btn-quiet" onClick={stop}>
                  Stop
                </button>
              </div>
            ) : (
              <>
                <textarea
                  ref={refineInput}
                  data-autofocus
                  className="field ai-input ai-refine"
                  aria-label="Tell Claude what to change"
                  rows={1}
                  placeholder="Tell Claude what to change…"
                  value={refine}
                  onChange={(e) => setRefine(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
                    e.preventDefault();
                    if (e.metaKey || e.ctrlKey) (asked?.note ? putInPlace : below ? insertBelow : replace)();
                    else revise();
                  }}
                />
                <div className="ai-actions">
                  {asked?.note ? (
                    <>
                      <button key="place" type="button" className="btn btn-primary" onClick={putInPlace} title={`${MOD}↵`}>
                        {placeLabel}
                      </button>
                      {canInsertHere && (
                        <button key="here" type="button" className="btn btn-secondary" onClick={insertHere}>
                          Insert here
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <button key="replace" type="button" className={`btn ${below ? 'btn-secondary' : 'btn-primary'}`} onClick={replace} title={below ? undefined : `${MOD}↵`}>
                        Replace
                      </button>
                      <button key="below" type="button" className={`btn ${below ? 'btn-primary' : 'btn-secondary'}`} onClick={insertBelow} title={below ? `${MOD}↵` : undefined}>
                        Insert below
                      </button>
                    </>
                  )}
                  <span className="ai-gap" />
                  <button key="again" type="button" className="btn btn-quiet ai-icon-btn" aria-label="Try again" data-tip="Try again" onClick={() => asked && run(asked)}>
                    <RotateCcw size={15} />
                  </button>
                  <button key="discard" type="button" className="btn btn-quiet" onClick={close}>
                    Discard
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </Popover>
    </>
  );
}
