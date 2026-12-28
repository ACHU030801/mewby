import { ArrowLeft, ArrowUp, Check, Pencil, SquarePen, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { NAME_MAX, cleanName, defaultName } from '../src/lib/companionNames';
import { describeHabit } from '../src/lib/habits';
import { avatarById, avatarStyle } from './avatars';
import { bridge, type HabitNudge, type MewbyFacts, type MewbyHabit } from './bridge';
import type { CatMood } from './Cat';

/**
 * A chat with Mewby, the companion itself, filling the card. Mewby opens by saying how it feels and why, worked out
 * here from what the desktop app knows (so it shows at once, and without Claude); what you say is answered by Claude
 * speaking as Mewby, from the same: its mood and the reason, the habits it nudges about and today's progress, the
 * time and the overdue reminders (a count). Nothing from your notes goes. The conversation is kept on this Mac (the
 * window's storage) and starts afresh after a long gap or with New chat. It goes by the name given to it (Mewby until
 * then): its name in the header renames it, as the menu's Rename does.
 */

type Turn = { id: string; who: 'you' | 'mewby'; text: string; at: number; error?: boolean };

const STORE = 'mewby.chat';
/** How much of the conversation is kept, and how much goes with each message. */
const KEEP = 40;
const SEND = 12;
const TURN_LIMIT = 2000;
/** A conversation left this long starts afresh when the chat is opened. */
const STALE = 6 * 60 * 60_000;

const newId = () => crypto.randomUUID();

function loadTurns(): Turn[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORE) ?? '[]');
    if (!Array.isArray(saved)) return [];
    const turns = saved.filter(
      (t): t is Turn => !!t && (t.who === 'you' || t.who === 'mewby') && typeof t.text === 'string' && typeof t.id === 'string' && typeof t.at === 'number',
    );
    const last = turns.at(-1);
    return last && Date.now() - last.at < STALE ? turns.slice(-KEEP) : [];
  } catch {
    return [];
  }
}

function saveTurns(turns: Turn[]) {
  try {
    localStorage.setItem(STORE, JSON.stringify(turns.filter((t) => !t.error).slice(-KEEP)));
  } catch {
    /* no room: it lasts as long as the window does */
  }
}

/* ---------------- how Mewby feels, and why ---------------- */

const clock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const minutes = (ms: number) => Math.max(1, Math.round(ms / 60_000));
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
/** "10:05", "yesterday 9:20", "Mon 21 Dec, 9:20". */
function when(ms: number, now: number) {
  if (sameDay(ms, now)) return clock(ms);
  if (sameDay(ms, now - 86_400_000)) return `yesterday ${clock(ms)}`;
  return `${new Date(ms).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}, ${clock(ms)}`;
}
const quoted = (title: string) => `“${title}”`;

export type Feeling = {
  /** In a word, for the header. */
  line: string;
  /** Why, in its own words, for Claude. */
  why: string;
  /** What it says when the chat opens. */
  hello: string;
  cross: boolean;
};

/** How it feels and why, from its mood in the bubble and what the desktop app knows. */
export function feeling(f: MewbyFacts | null, mood: CatMood, huff: boolean): Feeling {
  const now = f?.now ?? Date.now();
  if (f?.nudge?.cross) {
    const { title, at } = f.nudge;
    return {
      line: `Cross · ${title} is waiting`,
      cross: true,
      why: `I nudged them to ${title} at ${clock(at)}, ${minutes(now - at)} minutes ago, and it's still waiting. I get cross once a nudge has waited ${minutes(f.crossAfter)} minutes. Pressing Done on it (in the note card) cheers me up at once. Left alone, the nudge gives up at ${clock(at + f.waits)}, and then I sulk a while longer.`,
      hello: `Hmph. 😤 ${quoted(title)} has been waiting since ${clock(at)}. Do it and press Done, and I'll cheer right up!`,
    };
  }
  if (f?.sulk) {
    const { title, at, until } = f.sulk;
    const what = title ? `${quoted(title)}` : 'a habit';
    return {
      line: `Sulking until ${clock(until)}`,
      cross: true,
      why: `${title ? `I nudged them to ${title}${at ? ` at ${clock(at)}` : ''}` : 'I nudged them about a habit'} and nobody answered, so the nudge gave up. I'm sulking until ${clock(until)}, unless they do one of their habits before then (Done on a nudge, or ticking one off on the Habits page), which cheers me up at once.`,
      hello: `Hmph. 😤 You left ${what} waiting${at ? ` from ${clock(at)}` : ''} until it gave up. I'm sulking till ${clock(until)}… unless you do one of your habits.`,
    };
  }
  if (huff || (mood === 'angry' && !f?.nudge)) {
    return {
      line: 'Huffy',
      cross: true,
      why: 'They skipped a habit just now (or asked me to get cross from my menu), so I huffed. It passes in a few seconds.',
      hello: 'Hmph! 😤 …All right, I’m over it. What’s up?',
    };
  }
  if (f?.nudge) {
    const { title, at } = f.nudge;
    return {
      line: `Waiting on ${title}`,
      cross: false,
      why: `It's time for them to ${title}: I nudged them at ${clock(at)} and I'm holding it up. If it waits ${minutes(f.crossAfter)} minutes I'll get cross. Done in the note card puts it away.`,
      hello: `It’s time for ${quoted(title)}! 🐾 Press Done when you have, or Later if now’s no good.`,
    };
  }
  if (mood === 'sleepy' || (f && !f.binder)) {
    return {
      line: 'Sleepy',
      cross: false,
      why: "The binder (Mewby's server) isn't running, so I'm sleepy, and I can't see their habits just now.",
      hello: 'Mmm… 💤 The binder isn’t running, so I’m half asleep. I can’t see your habits till it’s back.',
    };
  }
  const done = f?.habits.reduce((n, h) => n + h.done, 0) ?? 0;
  if (mood === 'happy') {
    return { line: 'Happy', cross: false, why: 'Something good just happened: a note was filed or a habit done, and I jumped for joy.', hello: 'Yay! 🎉 That was a good one. What’s up?' };
  }
  return {
    line: f?.napping ? 'Just woke up' : 'Happy to see you',
    cross: false,
    why: f?.napping
      ? 'I was napping after a long quiet spell, and just woke up.'
      : `I'm content: nothing is waiting on them just now${done ? `, and they've done ${done} habit${done === 1 ? '' : 's'} today` : ''}.`,
    hello: done ? `Hi! 🐾 You’ve done ${done} habit${done === 1 ? '' : 's'} today. What’s on your mind?` : 'Hi! 🐾 I’m all ears. What’s on your mind?',
  };
}

function habitLine(h: MewbyHabit, now: number) {
  const parts = [`- ${h.title}: ${describeHabit(h)}.`];
  parts.push(h.of ? `Today ${h.done} of ${h.of} done.` : `Today ${h.done} done.`);
  if (h.lastDoneAt) parts.push(`Last done ${when(h.lastDoneAt, now)}.`);
  if (h.due) parts.push('Due now.');
  else if (h.snoozedUntil) parts.push(`Snoozed until ${when(h.snoozedUntil, now)}.`);
  else if (h.nextAt && h.nextAt > now) parts.push(`Next nudge ${when(h.nextAt, now)}.`);
  return parts.join(' ');
}

/** How things are right now, as Claude is given it with each message. */
function stateFor(f: MewbyFacts | null, feel: Feeling, mood: CatMood, name: string) {
  const now = f?.now ?? Date.now();
  const day = new Date(now).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const lines = [`Now: ${day}, ${clock(now)}.`, `My name: ${name}.`];
  if (f) lines.push(`I look like: ${f.companion}.`);
  lines.push(`How I feel: ${feel.line} (my face in the bubble: ${mood === 'angry' ? 'cross' : mood}).`, `Why: ${feel.why}`);
  if (f) {
    if (f.overdue) lines.push(`Reminders overdue: ${f.overdue}.`);
    if (!f.binder) lines.push("The binder isn't running, so I can't see their habits.");
    else if (!f.habits.length) lines.push('They have no habits set up yet (the Habits page in the binder sets them up).');
    else lines.push('The habits I nudge them about:', ...f.habits.map((h) => habitLine(h, now)));
  }
  return `<mewby_state>\n${lines.join('\n')}\n</mewby_state>`;
}

/** The chat so far, in order: what was said before this opening, its greeting on opening, and what was said since. */
function conversation(state: string, before: Turn[], hello: string, since: Turn[], said: string) {
  const line = (t: Turn) => {
    const tag = t.who === 'you' ? 'person' : 'mewby';
    return `<${tag}>\n${t.text.slice(0, TURN_LIMIT)}\n</${tag}>`;
  };
  const ok = (t: Turn) => !t.error;
  const lines = [...before.filter(ok).map(line), `<mewby>\n${hello}\n</mewby>`, ...since.filter(ok).map(line)].slice(-SEND);
  return `${state}\n\n<conversation>\n${lines.join('\n')}\n</conversation>\n\n<person>\n${said}\n</person>`;
}

function suggestions(feel: Feeling) {
  return [feel.cross ? 'Why are you cross?' : 'How are you feeling?', 'How am I doing today?', 'What’s coming up next?', 'Cheer me up'];
}

/* ---------------- the chat ---------------- */

/** Its face, as in the bubble, mood and all. */
function Face({ avatar, mood }: { avatar: string | null | undefined; mood: CatMood }) {
  const a = avatarById(avatar);
  const uid = `mewby-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg className={`cat mewby-face av av-${a.id} is-${mood}`} style={avatarStyle(a)} viewBox="0 0 64 64" aria-hidden>
      <a.Art uid={uid} />
    </svg>
  );
}

export function MewbyChat({
  avatar,
  name: given,
  renameCall = 0,
  mood,
  huff,
  nudge,
  answering,
  onAnswer,
  onHabits,
  onClose,
  headProps,
  dock = null,
  headExtra,
}: {
  /** The companion it looks like (layout.companion). */
  avatar: string | null | undefined;
  /** What it's called (layout.companionName): the name given to it, or its default (Mewby, or its own: Orange). */
  name: string | null | undefined;
  /** Counts the menu's Rename: each one opens its name to change. */
  renameCall?: number;
  /** Its mood in the bubble, and whether that's a passing huff (Skip). */
  mood: CatMood;
  huff: boolean;
  /** The habit nudge waiting on you, answered from here as from the note: Done cheers it up at once. */
  nudge: HabitNudge | null;
  answering: boolean;
  onAnswer: (answer: 'done' | 'later') => void;
  /** The Habits page, where doing any habit ends a sulk. */
  onHabits: () => void;
  /** Back to the note. */
  onClose: () => void;
  /** For the header, such as the card's drag to move it. */
  headProps?: HTMLAttributes<HTMLElement>;
  /** Docked along that edge of the card, beside the note rather than over it (see ChatLayout.tsx): closed with ×. */
  dock?: 'left' | 'right' | null;
  /** More for the header, before its ×: the card's layout button. */
  headExtra?: ReactNode;
}) {
  const [facts, setFacts] = useState<MewbyFacts | null>(null);
  const [turns, setTurns] = useState<Turn[]>(loadTurns);
  // Where this opening begins: earlier talk (kept a while) reads above its greeting, in order, under a time.
  const [openedAt, setOpenedAt] = useState(() => turns.length);
  const [openedTime] = useState(Date.now);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState('');
  const asking = useRef<string | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);
  const now = useRef<HTMLParagraphElement>(null);
  const placed = useRef(false);

  // Its name: just given, it shows at once, before the desktop app's layout comes back with it.
  const [justNamed, setJustNamed] = useState<string | null>(null);
  useEffect(() => setJustNamed(null), [given]);
  const ownName = defaultName(avatar);
  const name = justNamed ?? (given || ownName);
  const [naming, setNaming] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const nameInput = useRef<HTMLInputElement>(null);
  // Set at once, where the state waits for a render: the field can blur as it goes (Esc, Enter), and that mustn't save.
  const namingNow = useRef(false);
  const startNaming = () => {
    setNameDraft(name === ownName ? '' : name);
    namingNow.current = true;
    setNaming(true);
  };
  useEffect(() => {
    if (renameCall) startNaming();
  }, [renameCall]);
  useEffect(() => {
    if (naming) nameInput.current?.select();
  }, [naming]);
  /** Saves the name typed (empty is its default again), or with `keep` false puts it back; then back to the chat's box. */
  const doneNaming = (keep: boolean) => {
    if (!namingNow.current) return;
    namingNow.current = false;
    setNaming(false);
    if (keep) {
      const typed = cleanName(nameDraft) ?? ownName;
      if (typed !== name) {
        setJustNamed(typed);
        void bridge.nameCompanion(typed).then((res) => setJustNamed('error' in res ? null : res.name));
      }
    }
    requestAnimationFrame(() => input.current?.focus());
  };

  // What it knows, fresh on opening and with each change of mood (a habit done, a nudge come or gone).
  const refresh = () => bridge.mewbyFacts().then((f) => setFacts(f));
  useEffect(() => {
    void refresh();
  }, [mood, huff, nudge?.id, nudge?.cross]);
  useEffect(() => {
    input.current?.focus();
    return () => {
      if (asking.current) bridge.stopAsk(asking.current);
    };
  }, []);
  useEffect(() => saveTurns(turns), [turns]);
  useLayoutEffect(() => {
    const el = log.current;
    if (!el) return;
    // Opening, it shows its greeting first, with any earlier talk above to scroll back to; then it keeps up with the talk.
    if (!placed.current) {
      if (!facts) return;
      placed.current = true;
      if (now.current) el.scrollTop += now.current.getBoundingClientRect().top - el.getBoundingClientRect().top - 12;
      stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    } else if (stick.current) el.scrollTop = el.scrollHeight;
  }, [turns, live, facts]);

  const feel = feeling(facts, mood, huff);

  const send = async (text: string) => {
    const said = text.trim();
    if (!said || busy) return;
    const fresh = await bridge.mewbyFacts();
    setFacts(fresh);
    const feelNow = feeling(fresh, mood, huff);
    const before = turns.slice(0, openedAt);
    const since = turns.slice(openedAt);
    const you: Turn = { id: newId(), who: 'you', text: said, at: Date.now() };
    setTurns((t) => [...t, you]);
    setDraft('');
    setBusy(true);
    setLive('');
    stick.current = true;
    const id = `mewby-${newId()}`;
    asking.current = id;
    let sofar = '';
    const res = await bridge.askStream(id, { prompt: conversation(stateFor(fresh, feelNow, mood, name), before, feelNow.hello, since, said), task: 'mewby' }, (piece) => {
      sofar += piece;
      setLive(sofar);
    });
    asking.current = null;
    setBusy(false);
    setLive('');
    const answer: Turn =
      'error' in res
        ? { id: newId(), who: 'mewby', text: res.error === 'Stopped.' ? sofar.trim() || 'Stopped.' : res.error, at: Date.now(), error: res.error !== 'Stopped.' || !sofar.trim() }
        : { id: newId(), who: 'mewby', text: res.text.trim(), at: Date.now() };
    setTurns((t) => [...t, answer]);
    requestAnimationFrame(() => input.current?.focus());
  };

  const stop = () => asking.current && bridge.stopAsk(asking.current);
  const startOver = () => {
    if (busy) stop();
    setTurns([]);
    setOpenedAt(0);
    void refresh();
    input.current?.focus();
  };
  const before = turns.slice(0, openedAt);
  const since = turns.slice(openedAt);
  const said = since.some((t) => t.who === 'you');
  const turn = (t: Turn) =>
    t.who === 'you' ? (
      <div key={t.id} className="chat-turn is-you">
        <p className="chat-bubble">{t.text}</p>
      </div>
    ) : (
      <div key={t.id} className="chat-turn is-mewby">
        <p className={t.error ? 'chat-error' : 'mewby-says'} role={t.error ? 'alert' : undefined}>
          {t.text}
        </p>
      </div>
    );

  return (
    <aside className={`chat-panel is-card mewby-chat${dock ? ` is-docked is-dock-${dock}` : ''}`} aria-label={`Chat with ${name}`}>
      <header className="chat-head mewby-head" {...headProps}>
        {!dock && (
          <button type="button" className="icon-btn chat-back" aria-label="Back to the note" data-tip="Back to the note" onClick={onClose}>
            <ArrowLeft size={17} />
          </button>
        )}
        <Face avatar={avatar} mood={mood} />
        <div className="mewby-who">
          {naming ? (
            <input
              ref={nameInput}
              className="mewby-name-field"
              aria-label="Its name"
              value={nameDraft}
              placeholder={ownName}
              maxLength={NAME_MAX}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => doneNaming(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  doneNaming(true);
                } else if (e.key === 'Escape') {
                  // Puts the name back, and leaves the chat open.
                  e.preventDefault();
                  e.stopPropagation();
                  doneNaming(false);
                }
              }}
            />
          ) : (
            <h2>
              <button type="button" className="mewby-name" aria-label={`${name}. Rename`} data-tip="Rename" onClick={startNaming}>
                <span className="mewby-name-text">{name}</span>
                <Pencil size={11} strokeWidth={2.4} aria-hidden />
              </button>
            </h2>
          )}
          <p className={`mewby-mood${feel.cross ? ' is-cross' : ''}`}>{feel.line}</p>
        </div>
        <button type="button" className="icon-btn" aria-label="New chat" data-tip="New chat" disabled={!turns.length && !busy} onClick={startOver}>
          <SquarePen size={16} />
        </button>
        {headExtra}
        {dock && (
          <button type="button" className="icon-btn" aria-label="Close chat" data-tip="Close" onClick={onClose}>
            <X size={17} />
          </button>
        )}
      </header>

      <div
        className="chat-log mewby-log"
        ref={log}
        role="log"
        aria-live="polite"
        aria-busy={busy}
        aria-label={`Conversation with ${name}`}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
        }}
      >
        {before.length > 0 && (
          <>
            <p className="mewby-when">{clock(before[0].at)}</p>
            {before.map(turn)}
            <p className="mewby-when" ref={now}>
              {clock(openedTime)}
            </p>
          </>
        )}
        <div className="chat-turn is-mewby is-hello">
          <p className="mewby-says">{facts ? feel.hello : '…'}</p>
          {nudge ? (
            <div className="mewby-fix">
              <button type="button" className="btn btn-primary btn-small" disabled={answering} onClick={() => onAnswer('done')}>
                <Check size={14} strokeWidth={2.6} /> Done
              </button>
              <button type="button" className="btn btn-quiet btn-small" disabled={answering} onClick={() => onAnswer('later')}>
                Later
              </button>
            </div>
          ) : (
            facts?.sulk && (
              <div className="mewby-fix">
                <button type="button" className="btn btn-secondary btn-small" onClick={onHabits}>
                  Open Habits
                </button>
              </div>
            )
          )}
        </div>
        {!said && !busy && facts && (
          <div className="chat-suggestions mewby-suggestions">
            {suggestions(feel).map((s) => (
              <button key={s} type="button" className="chat-suggestion" onClick={() => void send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        {since.map(turn)}
        {busy && (
          <div className="chat-turn is-mewby is-live">
            <p className="mewby-says">{live || <span className="mewby-typing" aria-label={`${name} is thinking`} />}</p>
          </div>
        )}
      </div>

      <form
        className="chat-compose"
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
      >
        <textarea
          ref={input}
          className="field chat-input"
          aria-label={`Say something to ${name}`}
          placeholder={turns.length ? 'Say something…' : `Ask ${name} anything…`}
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send(draft);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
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
      <p className="chat-note">Sent to Claude with your login: {name}’s mood and your habits, not your notes</p>
    </aside>
  );
}
