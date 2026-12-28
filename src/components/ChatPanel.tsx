import { DOMSerializer, type Schema } from '@tiptap/pm/model';
import { Selection } from '@tiptap/pm/state';
import type { Editor, JSONContent } from '@tiptap/react';
import { ArrowLeft, ArrowUp, Check, ChevronRight, Copy, History, Library, Loader2, MessageCircle, SquarePen, Trash2, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type HTMLAttributes, type ReactNode } from 'react';
import { aiService, insertReply, markdownToNodes, wholeNoteMarkdown, withoutPlaceholders } from '../editor/ai';
import { chatWhen, keepable, type ChatHistory, type ChatSummary, type ChatTurn } from '../lib/chats';
import { sourceDetail, type ChatStep, type Source } from '../lib/context';
import { Popover } from './Popover';
import { SourceIcon } from './SourceIcon';

type Turn = ChatTurn;

/**
 * The conversation each page (or quick note) has open, for as long as the window is: the panel is made again for
 * another page or tab, and comes back to it. Where there is a history, each conversation is also saved there.
 */
const openChats = new Map<string, { id: string; turns: Turn[]; sources?: string[] }>();
/** What was last saved of each conversation, so an unchanged one isn't saved again (and moved to the top). */
const lastSaved = new Map<string, string>();
/** How many earlier chats show under an empty chat; the rest are under History. */
const EARLIER_SHOWN = 3;
/** How many of the things Claude is looking at show while it works; the earlier ones are counted. */
const STEPS_SHOWN = 3;

/** What the chat is about, in its words: a page in the binder, a note in the quick note. */
type Noun = 'page' | 'note';

const suggestions = (noun: Noun) => [`What’s this ${noun} about?`, 'What’s still open or undecided?', 'Who needs to do what?'];
/** How much of the conversation goes with each question: enough to follow on, not the whole history. */
const KEEP_TURNS = 12;
const TURN_LIMIT = 4000;

const id = () => crypto.randomUUID();
/** An answer still arriving, readable as it is: a placeholder cut off mid-way waits until it is whole. */
const sofar = (text: string) => text.replace(/⟦[^⟧]*$/, '');
/**
 * What of a live answer is shown: as sofar, and a table's rows come in whole, the table itself once its header
 * and divider are both there, so a half-written row or a header waiting for its divider never shows as | text.
 */
function settled(text: string) {
  const rows = sofar(text).split('\n');
  const piped = (row?: string) => /^\s*\|/.test(row ?? '');
  if (piped(rows.at(-1))) rows.pop(); // still being written: the text doesn't end in its line break yet
  let last = rows.length - 1;
  while (last >= 0 && !rows[last].trim()) last--;
  if (piped(rows[last]) && !piped(rows[last - 1])) rows.length = last;
  return rows.join('\n');
}

function conversation(title: string, note: string, earlier: Turn[], said: string) {
  const name = (title.trim() || 'Untitled').replace(/"/g, '”');
  const parts = [`<note title="${name}">\n${note.trim() || '(The note is empty.)'}\n</note>`];
  if (earlier.length) {
    const lines = earlier.slice(-KEEP_TURNS).map((t) => {
      const tag = t.who === 'you' ? 'person' : 'claude';
      return `<${tag}>\n${t.text.slice(0, TURN_LIMIT)}\n</${tag}>`;
    });
    parts.push(`<conversation>\n${lines.join('\n')}\n</conversation>`);
  }
  parts.push(`<person>\n${said}\n</person>`);
  return parts.join('\n\n');
}

interface ChatPanelProps {
  editor: Editor;
  /** Whose conversation this is: a page's id, or a quick-note tab's. */
  chatId: string;
  title: string;
  onClose: () => void;
  noun?: Noun;
  /**
   * `side`: a column beside the binder's page, closed with ×. `card`: fills the quick note's card in place of the
   * note, with a way back to it.
   */
  variant?: 'side' | 'card';
  /**
   * In the card: docked along that edge, beside the note rather than over it (see floating/ChatLayout.tsx). The note
   * is in view, so the way back becomes a × as in the binder.
   */
  dock?: 'left' | 'right' | null;
  /** More for the header, before its ×: the card's layout button. */
  headExtra?: ReactNode;
  /** Kept, but out of sight: an answer still being written carries on, and is there on coming back. */
  hidden?: boolean;
  /** For the header, such as the card's drag to move it. */
  headProps?: HTMLAttributes<HTMLElement>;
  /** Called just before an answer goes in, to bring the text into view (the card shows the note again). */
  beforeInsert?: () => void;
  /** Where chats are kept, chatId being the page's id. Without one, a chat lasts while the window is open. */
  history?: ChatHistory;
  /**
   * The context sources Claude may look things up in (see ContextView), where the window offers them: each chat
   * attaches the ones it needs, and keeps them with it.
   */
  contextSources?: () => Promise<Source[]>;
}

/**
 * Talking with Claude about the open page, beside it. Each question goes with the page as it is right now and the
 * conversation so far, so follow-ups work and edits made meanwhile are seen. Answers appear as Claude writes them
 * (where the service streams), and can go into the page (at the cursor, or at the end when the page hasn't been
 * clicked into). A secret's value is never sent.
 */
export function ChatPanel({ editor, chatId, title, onClose, noun = 'page', variant = 'side', dock = null, headExtra, hidden = false, headProps, beforeInsert, history, contextSources }: ChatPanelProps) {
  const [convId, setConvId] = useState(() => openChats.get(chatId)?.id ?? id());
  const [turns, setTurns] = useState<Turn[]>(() => openChats.get(chatId)?.turns ?? []);
  // The context sources attached to this chat (ids), and all there are, once asked for.
  const [attached, setAttached] = useState<string[]>(() => openChats.get(chatId)?.sources ?? []);
  const [allSources, setAllSources] = useState<Source[] | null>(null);
  const [contextOpen, setContextOpen] = useState(false);
  const contextButton = useRef<HTMLButtonElement>(null);
  // Attaching or taking out a source by hand: the page's last chat no longer sets them.
  const chose = useRef(openChats.has(chatId));
  // What Claude has looked at so far, while it answers.
  const [steps, setSteps] = useState<ChatStep[]>([]);
  const stepsNow = useRef<ChatStep[]>([]);
  // This page's saved chats, the latest first: null until they've been asked for.
  const [saved, setSaved] = useState<ChatSummary[] | null>(null);
  const [savedProblem, setSavedProblem] = useState<string | null>(null);
  const [saveProblem, setSaveProblem] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyButton = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  // The answer while it arrives: drawn at most once a frame, however fast the pieces come.
  const [live, setLive] = useState<string | null>(null);
  const liveText = useRef('');
  const liveAtoms = useRef<JSONContent[]>([]);
  const frame = useRef(0);
  const request = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  // Follow the newest words, unless you've scrolled up to read something earlier.
  const stick = useRef(true);

  const endLive = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    liveText.current = '';
    setLive(null);
    stepsNow.current = [];
    setSteps([]);
  };

  const turnsNow = useRef(turns);
  turnsNow.current = turns;
  const convNow = useRef(convId);
  convNow.current = convId;
  const attachedNow = useRef(attached);
  attachedNow.current = attached;
  useEffect(() => {
    openChats.set(chatId, { id: convId, turns, sources: attached });
  }, [chatId, convId, turns, attached]);

  // The sources there are: for the chips, and fresh each time the menu opens.
  const loadSources = () =>
    contextSources?.().then(
      (list) => {
        setAllSources(list);
        // A source deleted on the Context page leaves the chat too.
        setAttached((ids) => (ids.every((x) => list.some((s) => s.id === x)) ? ids : ids.filter((x) => list.some((s) => s.id === x))));
      },
      () => setAllSources((list) => list ?? []),
    );
  useEffect(() => {
    void loadSources();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextSources]);

  // The page's saved chats, for History and for picking one up from an empty chat.
  useEffect(() => {
    if (!history) return;
    let live = true;
    history.list(chatId).then(
      (list) => {
        if (!live) return;
        setSaved(list);
        setSavedProblem(null);
        // A new chat about a page starts with the sources its last chat had.
        if (contextSources && !chose.current && !turnsNow.current.length && list[0]?.sources?.length) setAttached(list[0].sources);
      },
      (err: Error) => live && (setSaved([]), setSavedProblem(err.message)),
    );
    return () => {
      live = false;
    };
  }, [history, chatId]);

  /** Saves the conversation as it stands (and its sources), when there is something new in it to keep. */
  const keep = (conv: string, all: Turn[], sources = attachedNow.current) => {
    if (!history) return;
    const kept = keepable(all);
    const json = savedKey(kept, contextSources ? sources : undefined);
    if (!kept.length || lastSaved.get(conv) === json) return;
    lastSaved.set(conv, json);
    history.save(conv, chatId, kept, contextSources ? sources : undefined).then(
      (summary) => {
        setSaveProblem(null);
        setSaved((list) => [summary, ...(list ?? []).filter((c) => c.id !== summary.id)]);
      },
      (err: Error) => {
        lastSaved.delete(conv);
        setSaveProblem(`Couldn’t save this chat. ${err.message}`);
      },
    );
  };
  // Each answer, once it is whole (or stopped), saves the chat; so does attaching or taking out a source.
  useEffect(() => {
    if (!busy) keep(convId, turns, attached);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, convId, turns, attached]);
  // Leaving while Claude is still answering (another page or tab, or closing the chat) stops it. What it had
  // written so far stays, as when stopped; before that, the question waits with Try again.
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      if (!request.current) return;
      request.current.abort();
      request.current = null;
      const partial = sofar(liveText.current).trim();
      const looked = stepsNow.current.length ? { steps: stepsNow.current } : {};
      const left: Turn = partial
        ? { id: id(), who: 'claude', text: withoutPlaceholders(partial), nodes: markdownToNodes(partial, editor.schema, liveAtoms.current), stopped: true, ...looked }
        : { id: id(), who: 'claude', text: 'Stopped when you left the chat.', error: true, quiet: true };
      openChats.set(chatId, { id: convNow.current, turns: [...turnsNow.current, left], sources: attachedNow.current });
      keep(convNow.current, [...turnsNow.current, left]);
    },
    // Once, on leaving: the panel is made again for another page or tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  // Ready to type on opening, and on coming back to it.
  useEffect(() => {
    if (!hidden) input.current?.focus({ preventScroll: true });
  }, [hidden]);
  // The newest turn (or "Claude is reading…", or the words arriving) in view.
  useLayoutEffect(() => {
    const el = log.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [turns, busy, live, hidden, steps]);
  // And kept there when the panel changes size (the card or the window resized).
  useEffect(() => {
    const el = log.current;
    if (!el) return;
    const keep = new ResizeObserver(() => {
      if (stick.current) el.scrollTop = el.scrollHeight;
    });
    keep.observe(el);
    return () => keep.disconnect();
  }, []);

  /** Asks, following on from `history` (the conversation so far, unless asking again after a failure). */
  const send = async (text: string, history = turns) => {
    const said = text.trim();
    const svc = aiService();
    if (!said || !svc || request.current) return;
    // A failed answer isn't part of the conversation; asking again takes its place.
    const earlier = history.filter((t) => !t.error);
    setTurns([...earlier, { id: id(), who: 'you', text: said }]);
    setDraft('');
    setBusy(true);
    stick.current = true;
    endLive();
    const ctrl = new AbortController();
    request.current = ctrl;
    try {
      const problem = await svc.check();
      if (problem) throw new Error(problem);
      const note = wholeNoteMarkdown(editor.state.doc);
      liveAtoms.current = note.atoms;
      const sources = contextSources && attached.length ? attached : undefined;
      const asking = { prompt: conversation(title, note.markdown, earlier, said), task: 'chat' as const, ...(sources ? { sources } : {}) };
      const heard = (piece: string) => {
        if (ctrl.signal.aborted) return;
        liveText.current += piece;
        frame.current ||= requestAnimationFrame(() => {
          frame.current = 0;
          setLive(liveText.current);
        });
      };
      // Claude looks something up: what it wrote before that was only on its way there, so the answer starts over.
      const looked = (step: ChatStep) => {
        if (ctrl.signal.aborted) return;
        cancelAnimationFrame(frame.current);
        frame.current = 0;
        liveText.current = '';
        setLive(null);
        stepsNow.current = [...stepsNow.current, step];
        setSteps(stepsNow.current);
      };
      const reply = svc.stream ? await svc.stream(asking, heard, ctrl.signal, looked) : await svc.ask(asking, ctrl.signal);
      if (ctrl.signal.aborted) return;
      const nodes = markdownToNodes(reply, editor.schema, note.atoms);
      const steps = stepsNow.current;
      endLive();
      setTurns((all) => [...all, { id: id(), who: 'claude', text: withoutPlaceholders(reply), nodes, ...(steps.length ? { steps } : {}) }]);
    } catch (err) {
      if (ctrl.signal.aborted) return;
      endLive();
      setTurns((all) => [...all, { id: id(), who: 'claude', text: (err as Error).message || 'Claude couldn’t answer. Try again.', error: true }]);
    } finally {
      if (request.current === ctrl) {
        request.current = null;
        setBusy(false);
      }
    }
  };

  // Stopping keeps what Claude had written so far, as its answer. Before it wrote anything, the question goes back
  // into the box, to change or send again.
  const stop = () => {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    const partial = sofar(liveText.current).trim();
    const looked = stepsNow.current.length ? { steps: stepsNow.current } : {};
    endLive();
    if (partial) {
      setTurns([...turns, { id: id(), who: 'claude', text: withoutPlaceholders(partial), nodes: markdownToNodes(partial, editor.schema, liveAtoms.current), stopped: true, ...looked }]);
    } else {
      const last = turns.at(-1);
      if (last?.who === 'you') {
        setDraft(last.text);
        setTurns(turns.slice(0, -1));
      }
    }
    input.current?.focus({ preventScroll: true });
  };

  // Asks the last question again, in place of the failed answer.
  const retry = () => {
    const at = turns.findLastIndex((t) => t.who === 'you');
    if (at >= 0) void send(turns[at].text, turns.slice(0, at));
  };

  // A new chat. The one before stays in History.
  const startOver = () => {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    endLive();
    setConvId(id());
    setTurns([]);
    setSaveProblem(null);
    input.current?.focus({ preventScroll: true });
  };

  // Picks up an earlier chat where it was left.
  const resume = async (chat: ChatSummary) => {
    if (!history || busy || opening) return;
    if (chat.id === convId) {
      setHistoryOpen(false);
      input.current?.focus({ preventScroll: true });
      return;
    }
    setOpening(chat.id);
    try {
      const whole = await history.load(chat.id);
      const sources = contextSources ? (whole.sources ?? []).filter((x) => !allSources || allSources.some((s) => s.id === x)) : attached;
      lastSaved.set(whole.id, savedKey(keepable(whole.turns), contextSources ? sources : undefined));
      stick.current = true;
      chose.current = true;
      setConvId(whole.id);
      setTurns(whole.turns);
      setAttached(sources);
      setSaveProblem(null);
      setHistoryOpen(false);
      input.current?.focus({ preventScroll: true });
    } catch (err) {
      setSavedProblem(`Couldn’t open that chat. ${(err as Error).message}`);
      if ((err as { status?: number }).status === 404) setSaved((list) => list?.filter((c) => c.id !== chat.id) ?? null);
    } finally {
      setOpening(null);
    }
  };

  // Deletes a saved chat; deleting the one that is open starts a new one.
  const forget = async (chat: ChatSummary) => {
    if (!history) return;
    try {
      await history.remove(chat.id);
      lastSaved.delete(chat.id);
      setSaved((list) => list?.filter((c) => c.id !== chat.id) ?? null);
      if (chat.id === convId) startOver();
    } catch (err) {
      setSavedProblem(`Couldn’t delete that chat. ${(err as Error).message}`);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(draft);
  };

  // Attaching a source to this chat, or taking one out.
  const toggleSource = (sourceId: string) => {
    chose.current = true;
    setAttached((ids) => (ids.includes(sourceId) ? ids.filter((x) => x !== sourceId) : [...ids, sourceId]));
  };
  const attachedSources = (allSources ?? []).filter((s) => attached.includes(s.id));
  const lookIn = attachedSources.map((s) => s.name);

  return (
    <aside className={`chat-panel is-${variant}${dock ? ` is-docked is-dock-${dock}` : ''}`} aria-label={`Chat about this ${noun}`} hidden={hidden}>
      <header className="chat-head" {...headProps}>
        {variant === 'card' && !dock ? (
          <button type="button" className="icon-btn chat-back" aria-label={`Back to the ${noun}`} data-tip={`Back to the ${noun}`} onClick={onClose}>
            <ArrowLeft size={17} />
          </button>
        ) : (
          <MessageCircle size={16} strokeWidth={2} aria-hidden />
        )}
        <h2>Chat about this {noun}</h2>
        {history && (
          <button
            ref={historyButton}
            type="button"
            className={`icon-btn${historyOpen ? ' is-on' : ''}`}
            aria-label="Earlier chats"
            data-tip={busy ? 'Earlier chats, once Claude has answered' : 'Earlier chats'}
            aria-haspopup="menu"
            aria-expanded={historyOpen}
            disabled={busy}
            onClick={() => setHistoryOpen((o) => !o)}
          >
            <History size={16} />
          </button>
        )}
        <button type="button" className="icon-btn" aria-label="New chat" data-tip="New chat" disabled={!turns.length && !busy} onClick={startOver}>
          <SquarePen size={16} />
        </button>
        {headExtra}
        {(variant === 'side' || dock) && (
          <button type="button" className="icon-btn" aria-label="Close chat" data-tip="Close" onClick={onClose}>
            <X size={17} />
          </button>
        )}
      </header>

      <div
        className="chat-log"
        ref={log}
        role="log"
        aria-live="polite"
        aria-busy={busy}
        aria-label="Conversation"
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
        }}
      >
        {!turns.length && !busy && (
          <div className="chat-empty">
            <p className="chat-empty-lead">Ask Claude anything about this {noun}.</p>
            <p className="chat-empty-sub">
              {lookIn.length
                ? `It reads the ${noun} as it is each time you ask, and can look things up in ${listed(lookIn)}.`
                : `It reads the ${noun} as it is each time you ask, so it keeps up with your edits.`}
            </p>
            <div className="chat-suggestions">
              {suggestions(noun).map((s) => (
                <button key={s} type="button" className="chat-suggestion" onClick={() => void send(s)}>
                  {s}
                </button>
              ))}
            </div>
            {!!saved?.length && (
              <section className="chat-earlier" aria-label={`Earlier chats about this ${noun}`}>
                <h3 className="chat-earlier-head">Earlier chats</h3>
                {saved.slice(0, EARLIER_SHOWN).map((c) => (
                  <button key={c.id} type="button" className="chat-earlier-row" disabled={!!opening} onClick={() => void resume(c)}>
                    <span className="chat-earlier-title">{c.title || 'Untitled chat'}</span>
                    {opening === c.id ? <Loader2 size={13} className="spin" aria-label="Opening" /> : <span className="chat-earlier-when">{chatWhen(c.updatedAt)}</span>}
                  </button>
                ))}
                {saved.length > EARLIER_SHOWN && (
                  <button type="button" className="chat-earlier-all" onClick={() => setHistoryOpen(true)}>
                    All {saved.length} chats
                  </button>
                )}
              </section>
            )}
            {savedProblem && !historyOpen && <p className="chat-earlier-problem" role="status">{savedProblem}</p>}
          </div>
        )}
        {turns.map((t) =>
          t.who === 'you' ? (
            <div key={t.id} className="chat-turn is-you">
              <p className="chat-bubble">{t.text}</p>
            </div>
          ) : t.error ? (
            <div key={t.id} className="chat-turn is-claude">
              <p className={`chat-error${t.quiet ? ' is-quiet' : ''}`} role={t.quiet ? 'status' : 'alert'}>
                {t.text}
              </p>
              <div className="chat-actions">
                <button type="button" className="chat-action" onClick={retry}>
                  Try again
                </button>
              </div>
            </div>
          ) : (
            <Answer key={t.id} turn={t} editor={editor} noun={noun} beforeInsert={beforeInsert} />
          ),
        )}
        {busy && !live && !steps.length && (
          <div className="chat-working" role="status">
            <Loader2 size={14} className="spin" aria-hidden />
            Claude is reading the {noun}…
          </div>
        )}
        {busy && !!steps.length && <LiveSteps steps={steps} working={!live} />}
        {busy && live && <LiveAnswer text={live} atoms={liveAtoms.current} schema={editor.schema} />}
      </div>

      {contextSources && (
        <div className="chat-context">
          <button
            ref={contextButton}
            type="button"
            className={`chat-context-add${contextOpen ? ' is-on' : ''}`}
            aria-haspopup="menu"
            aria-expanded={contextOpen}
            data-tip={busy ? 'Context, once Claude has answered' : 'What Claude may look things up in'}
            disabled={busy}
            onClick={() => {
              if (!contextOpen) void loadSources();
              setContextOpen((o) => !o);
            }}
          >
            <Library size={14} aria-hidden />
            {attachedSources.length ? 'Context' : 'Add context'}
          </button>
          {attachedSources.map((s) => (
            <span key={s.id} className={`chat-context-chip${s.state !== 'ready' ? ` is-${s.state}` : ''}`} data-tip={s.state === 'ready' ? sourceDetail(s) : (s.note ?? sourceDetail(s))}>
              {s.state === 'syncing' ? <Loader2 size={13} className="spin" aria-hidden /> : <SourceIcon source={s} size={13} />}
              <span className="chat-context-name">{s.name}</span>
              <button type="button" className="chat-context-remove" aria-label={`Take “${s.name}” out of this chat`} disabled={busy} onClick={() => toggleSource(s.id)}>
                <X size={12} strokeWidth={2.4} />
              </button>
            </span>
          ))}
        </div>
      )}

      <form className="chat-compose" onSubmit={submit}>
        <textarea
          ref={input}
          className="field chat-input"
          aria-label={`Ask Claude about this ${noun}`}
          placeholder={turns.length ? 'Ask a follow-up…' : `Ask about this ${noun}…`}
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send(draft);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              if (busy) stop();
              else if (!draft) onClose();
            }
          }}
        />
        {busy ? (
          <button key="stop" type="button" className="chat-send is-stop" aria-label="Stop" data-tip="Stop" onClick={stop}>
            <span className="chat-stop-glyph" aria-hidden />
          </button>
        ) : (
          <button key="send" type="submit" className="chat-send" aria-label="Send" disabled={!draft.trim()}>
            <ArrowUp size={16} strokeWidth={2.2} />
          </button>
        )}
      </form>
      {saveProblem ? (
        <p className="chat-note is-problem" role="alert">
          {saveProblem}
        </p>
      ) : (
        <p className="chat-note">{attachedSources.length ? 'Claude only reads the sources you attach · secrets stay here' : 'Sent to Claude with your login · secrets stay here'}</p>
      )}
      {contextSources && (
        <Popover anchor={contextButton.current} open={contextOpen} onClose={() => setContextOpen(false)} placement="top-start" className="menu chat-context-menu" menu label="Context for this chat">
          <SourcePicker sources={allSources} attached={attached} onToggle={toggleSource} onManage={() => setContextOpen(false)} />
        </Popover>
      )}
      {history && (
        <Popover anchor={historyButton.current} open={historyOpen} onClose={() => setHistoryOpen(false)} placement="bottom-end" className="menu chat-history" menu label={`Earlier chats about this ${noun}`}>
          <ChatList chats={saved} current={convId} opening={opening} problem={savedProblem} noun={noun} onOpen={(c) => void resume(c)} onDelete={(c) => void forget(c)} />
        </Popover>
      )}
    </aside>
  );
}

/** What is kept of a chat, to know whether it changed since it was last saved. */
const savedKey = (turns: Turn[], sources?: string[]) => JSON.stringify(sources ? { turns, sources } : turns);

/** Names in a sentence: “a”, “a and b”, “a, b and c”. */
const listed = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** The Context menu: each source, attached to this chat or not, and the way to the Context page. */
function SourcePicker({ sources, attached, onToggle, onManage }: { sources: Source[] | null; attached: string[]; onToggle: (id: string) => void; onManage: () => void }) {
  return (
    <>
      <div className="menu-label">Claude may look things up in</div>
      {sources === null ? (
        <p className="chat-history-empty">
          <Loader2 size={13} className="spin" aria-hidden /> Loading…
        </p>
      ) : !sources.length ? (
        <p className="chat-history-empty">Nothing yet. Add a repository, a folder, an AWS account or a MongoDB database, and Claude can read it in this chat.</p>
      ) : (
        <div className="chat-context-list">
          {sources.map((s) => {
            const on = attached.includes(s.id);
            // A source that isn't ready can be taken out, not attached.
            const blocked = !on && s.state !== 'ready';
            return (
              <button
                key={s.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={on}
                aria-disabled={blocked || undefined}
                className={`chat-context-option${on ? ' is-on' : ''}`}
                onClick={() => !blocked && onToggle(s.id)}
              >
                <span className="chat-context-check" aria-hidden>
                  {on && <Check size={12} strokeWidth={3} />}
                </span>
                <span className={`chat-context-icon is-${s.kind}`}>
                  <SourceIcon source={s} size={14} />
                </span>
                <span className="chat-context-text">
                  <span className="chat-context-option-name">{s.name}</span>
                  <span className={`chat-context-option-detail${s.state === 'failed' ? ' is-failed' : ''}`}>
                    {s.state === 'syncing' ? (s.note ?? 'Cloning…') : s.state === 'failed' ? `Needs a look: ${s.note ?? ''}` : sourceDetail(s)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      <div className="menu-separator" role="separator" />
      <a className="menu-item" role="menuitem" href="#/context" onClick={onManage}>
        <span className="menu-item-icon">
          <Library size={15} />
        </span>
        <span className="menu-item-label">{sources?.length ? 'Manage context…' : 'Set up context…'}</span>
      </a>
    </>
  );
}

/** What Claude is looking at while it answers: the latest few, the one under way with a spinner. */
function LiveSteps({ steps, working }: { steps: ChatStep[]; working: boolean }) {
  const shown = steps.slice(-STEPS_SHOWN);
  const before = steps.length - shown.length;
  return (
    <div className="chat-turn is-claude is-steps">
      <div className="chat-steps is-live" role="status" aria-label="What Claude is looking at">
        {before > 0 && <p className="chat-steps-earlier">{before === 1 ? 'One thing looked at before' : `${before} things looked at before`}</p>}
        <ol className="chat-steps-list">
          {shown.map((s, i) => {
            const now = working && i === shown.length - 1;
            return (
              <li key={before + i} className={`chat-step${now ? ' is-now' : ''}`}>
                <span className="chat-step-icon">{now ? <Loader2 size={13} className="spin" aria-hidden /> : <SourceIcon kind={s.kind} size={13} />}</span>
                <span className="chat-step-label">{s.label}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/** What Claude looked at for an answer, folded away under it: “Looked 4 things up”. */
function StepsUsed({ steps }: { steps: ChatStep[] }) {
  return (
    <details className="chat-steps">
      <summary>
        <ChevronRight size={13} className="chat-steps-chevron" aria-hidden />
        {steps.length === 1 ? 'Looked one thing up' : `Looked ${steps.length} things up`}
      </summary>
      <ol className="chat-steps-list">
        {steps.map((s, i) => (
          <li key={i} className="chat-step">
            <span className="chat-step-icon">
              <SourceIcon kind={s.kind} size={13} />
            </span>
            <span className="chat-step-label">{s.label}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

/** The page's saved chats in the History menu: each opens where it was left, and can be deleted (asked first). */
function ChatList({
  chats,
  current,
  opening,
  problem,
  noun,
  onOpen,
  onDelete,
}: {
  chats: ChatSummary[] | null;
  current: string;
  opening: string | null;
  problem: string | null;
  noun: Noun;
  onOpen: (chat: ChatSummary) => void;
  onDelete: (chat: ChatSummary) => void;
}) {
  const [asking, setAsking] = useState<string | null>(null);
  return (
    <>
      <div className="menu-label">Chats about this {noun}</div>
      {chats === null ? (
        <p className="chat-history-empty">
          <Loader2 size={13} className="spin" aria-hidden /> Loading…
        </p>
      ) : !chats.length ? (
        <p className="chat-history-empty">{problem ?? `No saved chats about this ${noun} yet. Each chat is kept here once Claude answers.`}</p>
      ) : (
        <div className="chat-history-list">
          {chats.map((c) =>
            asking === c.id ? (
              <div key={c.id} className="chat-history-ask" role="group" aria-label="Delete this chat?">
                <span>Delete this chat?</span>
                <button type="button" className="chat-history-yes" role="menuitem" onClick={() => onDelete(c)}>
                  Delete
                </button>
                <button type="button" className="chat-history-no" role="menuitem" autoFocus onClick={() => setAsking(null)}>
                  Keep
                </button>
              </div>
            ) : (
              <div key={c.id} className={`chat-history-row${c.id === current ? ' is-current' : ''}`}>
                <button type="button" role="menuitem" className="chat-history-open" aria-current={c.id === current ? 'true' : undefined} disabled={!!opening} onClick={() => onOpen(c)}>
                  <span className="chat-history-title">{c.title || 'Untitled chat'}</span>
                  <span className="chat-history-meta">
                    {opening === c.id ? 'Opening…' : `${c.id === current ? 'Open now · ' : ''}${chatWhen(c.updatedAt)} · ${c.questions} ${c.questions === 1 ? 'question' : 'questions'}`}
                  </span>
                </button>
                <button type="button" className="icon-btn is-danger-hover chat-history-delete" aria-label={`Delete “${c.title || 'Untitled chat'}”`} data-tip="Delete" onClick={() => setAsking(c.id)}>
                  <Trash2 size={14} />
                </button>
              </div>
            ),
          )}
          {problem && <p className="chat-history-problem" role="status">{problem}</p>}
        </div>
      )}
    </>
  );
}

/** One of Claude's answers, drawn the way the page draws it, with Insert and Copy. */
function Answer({ turn, editor, noun, beforeInsert }: { turn: Turn; editor: Editor; noun: Noun; beforeInsert?: () => void }) {
  const body = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState<'inserted' | 'copied' | null>(null);

  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    draw(el, turn, editor.schema);
  }, [turn, editor]);

  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setDone(null), 1800);
    return () => window.clearTimeout(t);
  }, [done]);

  const insert = () => {
    if (!turn.nodes?.length || editor.isDestroyed) return;
    beforeInsert?.();
    const { doc, selection } = editor.state;
    // Where the cursor was in the page; the end of the page when it was never clicked into.
    if (selection.from > Selection.atStart(doc).from) insertReply(editor, turn.nodes, { from: selection.to, to: selection.to });
    else {
      const last = doc.lastChild;
      const end = last && last.type.name === 'paragraph' && !last.content.size ? doc.content.size - 1 : doc.content.size;
      insertReply(editor, turn.nodes, { from: end, to: end });
    }
    setDone('inserted');
  };

  const copy = () => {
    const text = body.current?.innerText.trim() ?? turn.text;
    navigator.clipboard.writeText(text).then(() => setDone('copied'), () => {});
  };

  return (
    <div className="chat-turn is-claude">
      {!!turn.steps?.length && <StepsUsed steps={turn.steps} />}
      <div ref={body} className="doc chat-answer" />
      <div className="chat-actions">
        <button type="button" className="chat-action" onClick={insert} disabled={!turn.nodes?.length}>
          {done === 'inserted' ? <Check size={14} aria-hidden /> : null}
          {done === 'inserted' ? 'Inserted' : `Insert in ${noun}`}
        </button>
        <button type="button" className="chat-action is-icon" aria-label={done === 'copied' ? 'Copied' : 'Copy'} data-tip={done === 'copied' ? 'Copied' : 'Copy'} onClick={copy}>
          {done === 'copied' ? <Check size={14} /> : <Copy size={14} />}
        </button>
        {turn.stopped && <span className="chat-stopped">Stopped</span>}
      </div>
    </div>
  );
}

/** Claude's answer while it is still being written, with a mark where the writing is. */
function LiveAnswer({ text, atoms, schema }: { text: string; atoms: JSONContent[]; schema: Schema }) {
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const shown = settled(text);
    draw(el, { id: 'live', who: 'claude', text: shown, nodes: markdownToNodes(shown, schema, atoms) }, schema);
  }, [text, atoms, schema]);
  return (
    <div className="chat-turn is-claude is-live">
      <div ref={body} className="doc chat-answer" />
    </div>
  );
}

function draw(el: HTMLElement, turn: Turn, schema: Schema) {
  try {
    if (!turn.nodes?.length) throw new Error('nothing to draw');
    const doc = schema.nodeFromJSON({ type: 'doc', content: turn.nodes });
    el.replaceChildren(DOMSerializer.fromSchema(schema).serializeFragment(doc.content));
  } catch {
    el.textContent = turn.text;
  }
  // Links open beside the binder, and only to the web or mail.
  el.querySelectorAll('a').forEach((a) => {
    if (!/^(https?:|mailto:)/i.test(a.getAttribute('href') ?? '')) a.removeAttribute('href');
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  });
  el.querySelectorAll('input').forEach((i) => (i.disabled = true));
  // A table sits in its own frame, which scrolls sideways when its columns need more room than the chat has.
  el.querySelectorAll('table').forEach((table) => {
    const frame = document.createElement('div');
    frame.className = 'chat-table';
    table.replaceWith(frame);
    frame.append(table);
    // Squeezed to its narrowest it still doesn't fit, so it scrolls anyway: its columns get room to read instead.
    if (frame.scrollWidth > frame.clientWidth + 1) frame.classList.add('is-wide');
  });
}
