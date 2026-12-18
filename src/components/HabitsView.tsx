import { Bell, Check, Clock, Lock, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { api } from '../lib/api';
import {
  AREAS,
  EVERY_DAY,
  HABIT_KINDS,
  KIND_LABEL,
  TITLE_MAX,
  WEEKDAYS,
  clockLabel,
  daysLabel,
  describeHabit,
  stepLabel,
  type Cadence,
  type Declined,
  type Habit,
  type HabitKind,
  type HabitPlan,
  type HabitProfile,
  type HabitSource,
  type Nudge,
} from '../lib/habits';
import { formatTime } from '../lib/when';
import { useStore } from '../store';
import { AppMark } from './AppMark';
import { HabitArt } from './HabitArt';
import { useBuddy, type Buddy } from './ReminderDesk';

/*
 * Habits: small things for a kinder day (water, eye breaks, moving), each on a schedule the companion nudges by.
 * The page is the companion's stage. The first time, it asks about your day (hours, days, one optional line) and
 * suggests habits, from Claude when it's set up (only those answers, your habits' names and what you turned down go
 * to it; Claude picks the kinds) or from Mewby's own picks. Suggestions are dealt in as cards to add, adjust or turn
 * down ("Not for me" is remembered, so that kind isn't offered again). Your habits list
 * below, each with a switch, its schedule and today's ticks. Nudges come from the Mewby app (desktop/main.mjs); a
 * habit waiting on you shows here too, held up by the companion.
 */

type Data = Awaited<ReturnType<typeof api.habits>>;

const calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => calmQuery.matches;

function useHabitsData() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setData(await api.habits());
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);
  // The app nudges while the page is open: a look every ten seconds shows a habit waiting, and the ticks it got.
  useEffect(() => {
    void load();
    const look = () => document.visibilityState === 'visible' && void load();
    const t = window.setInterval(look, 10_000);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', look);
    };
  }, [load]);
  const put = useCallback(
    (h: Habit) => setData((d) => d && { ...d, habits: d.habits.some((x) => x.id === h.id) ? d.habits.map((x) => (x.id === h.id ? h : x)) : [...d.habits, h] }),
    [],
  );
  const drop = useCallback((id: string) => setData((d) => d && { ...d, habits: d.habits.filter((x) => x.id !== id) }), []);
  return { data, error, load, put, drop, setData };
}

type Pick = { key: string; plan: HabitPlan; state: 'open' | 'adding' | 'added' | 'passed' };
type Phase =
  | { kind: 'idle' }
  | { kind: 'setup' }
  | { kind: 'thinking'; stop: AbortController; ai: boolean }
  | { kind: 'picks'; picks: Pick[]; source: HabitSource; say: string; note?: string; added: number };

/** How a habit's nudge is said once it's added: "every hour", "after 20 min of screen time", "weekdays at 1 PM". */
const nudgeWords = (p: HabitPlan) =>
  p.cadence === 'daily' ? `${daysLabel(p.days)} at ${clockLabel(p.at)}` : p.cadence === 'screen' ? `after ${p.minutes} min of screen time` : stepLabel(p.minutes);

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** A turned-down suggestion as the page names it: its kind ("Meals"), or for one of no kind its name. */
const declinedLabel = (d: Declined) => (d.kind === 'other' ? `“${d.title}”` : (AREAS.find((a) => a.kind === d.kind)?.label ?? KIND_LABEL[d.kind]));

export function HabitsView() {
  const { data, error, load, put, drop, setData } = useHabitsData();
  const companion = useStore((s) => s.companion);
  const toast = useStore((s) => s.toast);
  const buddy = useBuddy();
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [draft, setDraft] = useState<HabitProfile | null>(null);
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const picksRef = useRef<HTMLElement>(null);

  useEffect(() => {
    api.ai().then(
      (s) => setAiReady(s.ready),
      () => setAiReady(false),
    );
  }, []);
  // The answers start as they were last saved.
  useEffect(() => {
    if (data && !draft) setDraft(data.profile);
  }, [data, draft]);
  useEffect(() => {
    if (!fresh) return;
    const t = window.setTimeout(() => setFresh(null), 2400);
    return () => clearTimeout(t);
  }, [fresh]);
  // Leaving the page stops Claude.
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  useEffect(() => () => (phaseRef.current.kind === 'thinking' ? phaseRef.current.stop.abort() : undefined), []);

  const habits = data?.habits ?? [];
  const declined = data?.declined ?? [];
  const setDeclined = (list: Declined[]) => setData((d) => d && { ...d, declined: list });
  const showSetup = phase.kind === 'setup' || (phase.kind === 'idle' && data != null && !data.saved);
  const due = habits.find((h) => h.due && h.enabled) ?? null;

  /* ---- asking for suggestions ---- */
  const suggest = async (profile: HabitProfile, ai: boolean) => {
    if (phase.kind === 'thinking') return;
    buddy.hush();
    const stop = new AbortController();
    setPhase({ kind: 'thinking', stop, ai });
    try {
      const res = await api.suggestHabits({ profile, ai }, stop.signal);
      void load();
      if (!res.suggestions.length) {
        setPhase({ kind: 'idle' });
        buddy.say({ body: <>I’ve nothing new to suggest. You already have the habits I’d pick.</> });
        return;
      }
      setPhase({
        kind: 'picks',
        source: res.source,
        say: res.say,
        note: res.note,
        added: 0,
        picks: res.suggestions.map((plan, i) => ({ key: `${Date.now()}-${i}`, plan, state: 'open' })),
      });
      requestAnimationFrame(() => picksRef.current?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'nearest' }));
    } catch (err) {
      if (stop.signal.aborted) return;
      setPhase({ kind: 'setup' });
      buddy.say({ tone: 'error', body: <>That didn’t work. {(err as Error).message}</> });
    }
  };
  const stopThinking = () => {
    if (phase.kind !== 'thinking') return;
    phase.stop.abort();
    setPhase({ kind: 'setup' });
    buddy.say({ body: <>Stopped. Ask again whenever you like.</> });
  };

  /* ---- the cards ---- */
  const setPick = (key: string, change: Partial<Pick>) =>
    setPhase((p) => (p.kind === 'picks' ? { ...p, picks: p.picks.map((x) => (x.key === key ? { ...x, ...change } : x)) } : p));
  // A card that's been handled leaves after its moment; the last to go ends the dealing (quietly, when what the
  // companion just said should stay, such as a turn-down with its Undo).
  const retire = (key: string, after: number, quiet = false) =>
    window.setTimeout(
      () =>
        setPhase((p) => {
          if (p.kind !== 'picks') return p;
          const picks = p.picks.filter((x) => x.key !== key);
          if (picks.length) return { ...p, picks };
          if (quiet) return { kind: 'idle' };
          buddy.say(
            p.added
              ? { cheer: true, body: <>That’s your day set. I’ll nudge you when it’s time.</> }
              : { body: <>No problem. Ask me again any time.</> },
          );
          return { kind: 'idle' };
        }),
      calm() ? 0 : after,
    );
  const addPick = async (pick: Pick, source: HabitSource) => {
    setPick(pick.key, { state: 'adding' });
    try {
      const h = await api.addHabit(pick.plan, source);
      put(h);
      setFresh(h.id);
      setPick(pick.key, { state: 'added' });
      setPhase((p) => (p.kind === 'picks' ? { ...p, added: p.added + 1 } : p));
      buddy.say({
        cheer: true,
        body: (
          <>
            Added. I’ll nudge you <b>{nudgeWords(h)}</b>.
          </>
        ),
      });
      retire(pick.key, 900);
    } catch (err) {
      setPick(pick.key, { state: 'open' });
      buddy.say({ tone: 'error', body: <>That didn’t save. {(err as Error).message}</> });
    }
  };
  // Not now: the card goes. Not for me: it goes, and that kind (or, for one of no kind, that habit) isn't
  // suggested again; the companion says so, with Undo.
  const passPick = (pick: Pick, decline: boolean) => {
    setPick(pick.key, { state: 'passed' });
    retire(pick.key, 380, decline);
    if (!decline) return;
    const d: Declined = { kind: pick.plan.kind, title: pick.plan.title };
    const what = d.kind === 'other' ? declinedLabel(d) : lower(declinedLabel(d));
    api.declineHabit(d).then(
      (list) => {
        setDeclined(list);
        buddy.say({
          body: <>Okay, I won’t suggest {what} again.</>,
          undo: () =>
            void api.declineHabit(d, true).then(
              (back) => {
                setDeclined(back);
                buddy.say({ body: <>Okay, I can suggest {what} again.</> });
              },
              (err: Error) => toast({ message: err.message, tone: 'error' }),
            ),
        });
      },
      (err: Error) => buddy.say({ tone: 'error', body: <>I couldn’t remember that. {err.message}</> }),
    );
  };
  const undecline = async (d: Declined) => {
    try {
      setDeclined(await api.declineHabit(d, true));
    } catch (err) {
      toast({ message: (err as Error).message, tone: 'error' });
    }
  };

  /* ---- answering a nudge, ticking, switching ---- */
  const answer = async (h: Habit, what: 'done' | 'later' | 'skip') => {
    setBusy(h.id);
    try {
      const out = await api.answerHabit(h.id, what, what === 'later' ? { minutes: 10 } : undefined);
      put(out);
      if (what === 'done') {
        const count = out.today.of ? `${out.today.done} of ${out.today.of}` : `${out.today.done}`;
        buddy.say({
          cheer: true,
          body: (
            <>
              Nice. That’s <b>{count}</b> today.
            </>
          ),
          undo: () =>
            void api.answerHabit(h.id, 'done', { undo: true }).then(
              (back) => {
                put(back);
                buddy.say({ body: <>Okay, not counted.</> });
              },
              (err: Error) => toast({ message: err.message, tone: 'error' }),
            ),
        });
      } else if (what === 'later') buddy.say({ body: <>I’ll ask again in 10 minutes.</> });
      else buddy.say({ body: <>Skipped this one. See you at the next.</> });
    } catch (err) {
      buddy.say({ tone: 'error', body: <>That didn’t work. {(err as Error).message}</> });
    } finally {
      setBusy(null);
    }
  };
  const toggle = async (h: Habit) => {
    put({ ...h, enabled: !h.enabled });
    try {
      put(await api.updateHabit(h.id, { enabled: !h.enabled }));
    } catch (err) {
      put(h);
      toast({ message: (err as Error).message, tone: 'error' });
    }
  };
  const save = async (h: Habit, plan: HabitPlan) => {
    const out = await api.updateHabit(h.id, { plan });
    put(out);
    buddy.say({ body: <>Saved. {describeHabit(out)}.</> });
  };
  const create = async (plan: HabitPlan) => {
    const h = await api.addHabit(plan, 'you');
    put(h);
    setFresh(h.id);
    setAdding(false);
    buddy.say({
      cheer: true,
      body: (
        <>
          Added. I’ll nudge you <b>{nudgeWords(h)}</b>.
        </>
      ),
    });
  };
  const remove = async (h: Habit) => {
    try {
      await api.deleteHabit(h.id);
      drop(h.id);
      buddy.say({
        body: (
          <>
            Removed <b>{h.title}</b>.
          </>
        ),
        undo: () =>
          void api.restoreHabit(h.id).then(
            (back) => {
              put(back);
              setFresh(back.id);
              buddy.say({ body: <>It’s back.</> });
            },
            (err: Error) => toast({ message: err.message, tone: 'error' }),
          ),
      });
    } catch (err) {
      toast({ message: (err as Error).message, tone: 'error' });
    }
  };

  /* ---- what the companion says ---- */
  let tone: 'ok' | 'error' | 'due' = 'ok';
  let say: ReactNode;
  let speechKey: string;
  const next = useMemo(() => nextUp(habits), [habits]);
  if (buddy.flash) {
    tone = buddy.flash.tone === 'error' ? 'error' : 'ok';
    speechKey = `f${buddy.flash.id}`;
    say = (
      <>
        {buddy.flash.body}
        {buddy.flash.undo && (
          <button
            type="button"
            className="rb-undo"
            onClick={() => {
              const undo = buddy.flash?.undo;
              buddy.hush();
              undo?.();
            }}
          >
            Undo
          </button>
        )}
      </>
    );
  } else if (!data) {
    speechKey = 'loading';
    say = error ? <>I can’t reach your habits. {error}</> : <>One moment…</>;
    if (error) tone = 'error';
  } else if (phase.kind === 'thinking') {
    speechKey = 'thinking';
    say = (
      <>
        {phase.ai ? 'Thinking about your day…' : 'Picking a few for you…'}
        <button type="button" className="rb-undo" onClick={stopThinking}>
          Stop
        </button>
      </>
    );
  } else if (phase.kind === 'picks') {
    speechKey = 'picks';
    say = phase.say ? <>{phase.say}</> : <>Here are a few I’d start with. Keep the ones you like.</>;
  } else if (showSetup) {
    speechKey = 'setup';
    say = habits.length ? (
      <>Tell me what’s changed, and I’ll suggest a few more.</>
    ) : (
      <>Hi! Tell me a little about your day, and I’ll suggest a few small habits to make it kinder.</>
    );
  } else if (due) {
    tone = 'due';
    speechKey = `due-${due.id}-${due.lastNudgeAt}`;
    say = (
      <>
        <span className="hs-due-text">
          Time to <b>{lower(due.title)}</b>.
        </span>
        <span className="hs-due-actions">
          <button type="button" className="btn btn-primary btn-small" disabled={busy === due.id} onClick={() => void answer(due, 'done')}>
            <Check size={14} strokeWidth={2.6} /> Done
          </button>
          <button type="button" className="btn btn-secondary btn-small" disabled={busy === due.id} onClick={() => void answer(due, 'later')}>
            Later
          </button>
          <button type="button" className="btn btn-quiet btn-small" disabled={busy === due.id} onClick={() => void answer(due, 'skip')}>
            Skip
          </button>
        </span>
      </>
    );
  } else if (!habits.length) {
    speechKey = 'empty';
    say = <>No habits yet. Ask me for ideas, or add your own.</>;
  } else if (next) {
    speechKey = `next-${next.h.id}-${next.at}`;
    say = (
      <>
        Next up: <b>{next.h.title}</b>, {next.words}.
      </>
    );
  } else {
    speechKey = 'quiet';
    say = habits.some((h) => h.enabled) ? <>All quiet for now. I’ll nudge you when it’s time.</> : <>Your habits are all switched off. I’m here when you want them.</>;
  }

  return (
    <div className="view-scroll">
      <div className="habits">
        <header className="habits-head">
          <h1>Habits</h1>
          <p className="muted">Small things for a kinder day. Keep the ones you like, and your companion nudges you through the day.</p>
        </header>

        <Stage
          companion={companion}
          buddy={buddy}
          tone={tone}
          thinking={phase.kind === 'thinking'}
          prop={!buddy.flash && phase.kind === 'idle' && !showSetup ? (due?.kind ?? null) : null}
          propKey={due ? `${due.id}-${due.lastNudgeAt}` : ''}
          speechKey={speechKey}
        >
          {say}
        </Stage>

        {phase.kind === 'picks' && phase.note && <p className="habits-note">{phase.note}</p>}
        {data && !data.screen.known && habits.some((h) => h.enabled) && (
          <p className="habits-note">Nudges come from the Mewby app on this Mac. It isn’t running right now, so your habits will wait until it is.</p>
        )}

        {draft && showSetup && (
          <Setup
            draft={draft}
            onChange={setDraft}
            declined={declined}
            onUndecline={(d) => void undecline(d)}
            aiReady={aiReady}
            busy={false}
            canCancel={!!data?.saved}
            onSuggest={(ai) => void suggest(draft, ai)}
            onCancel={() => {
              setDraft(data!.profile);
              setPhase({ kind: 'idle' });
            }}
          />
        )}
        {draft && phase.kind === 'thinking' && (
          <Setup
            draft={draft}
            onChange={setDraft}
            declined={declined}
            onUndecline={() => {}}
            aiReady={aiReady}
            busy
            canCancel={false}
            onSuggest={() => {}}
            onCancel={() => {}}
          />
        )}
        {data?.saved && phase.kind === 'idle' && !showSetup && (
          <DaySummary
            profile={data.profile}
            onChange={() => {
              setDraft(data.profile);
              setPhase({ kind: 'setup' });
            }}
            onSuggest={() => void suggest(data.profile, aiReady !== false)}
          />
        )}

        {phase.kind === 'picks' && (
          <section ref={picksRef} className="hpicks" aria-label={phase.source === 'ai' ? 'Suggestions from Claude' : 'Mewby’s picks'}>
            <div className="hpicks-head">
              <h2>
                {phase.source === 'ai' ? (
                  <>
                    <Sparkles size={15} aria-hidden /> Suggested for you
                  </>
                ) : (
                  'Mewby’s picks'
                )}
              </h2>
              <button type="button" className="btn btn-quiet btn-small" onClick={() => phase.picks.forEach((p) => p.state === 'open' && passPick(p, false))}>
                Not now
              </button>
            </div>
            <ol className="hpicks-list">
              {phase.picks.map((pick, i) => (
                <PickCard
                  key={pick.key}
                  pick={pick}
                  index={i}
                  onAdd={() => void addPick(pick, phase.source)}
                  onPass={() => passPick(pick, true)}
                  onAdjust={(plan) => setPick(pick.key, { plan })}
                />
              ))}
            </ol>
          </section>
        )}

        {data && (data.saved || habits.length > 0) && (
          <section className="hhabits" aria-labelledby="hhabits-title">
            <div className="hhabits-head">
              <h2 id="hhabits-title">
                Your habits <span className="reminders-count">{habits.length}</span>
              </h2>
              {!adding && (
                <button type="button" className="btn btn-secondary btn-small" onClick={() => setAdding(true)}>
                  <Plus size={15} /> Add your own
                </button>
              )}
            </div>
            {adding && (
              <div className="hrow is-editing">
                <HabitEditor plan={blankPlan(data.profile)} saveLabel="Add habit" onSave={create} onCancel={() => setAdding(false)} />
              </div>
            )}
            {habits.length > 0 ? (
              <ul className="hrows">
                {habits.map((h) => (
                  <HabitRow
                    key={h.id}
                    h={h}
                    fresh={h.id === fresh}
                    busy={busy === h.id}
                    onDone={() => void answer(h, 'done')}
                    onToggle={() => void toggle(h)}
                    onSave={(plan) => save(h, plan)}
                    onDelete={() => void remove(h)}
                  />
                ))}
              </ul>
            ) : (
              !adding && <p className="hhabits-empty">Nothing here yet. Add one from the suggestions above, or your own.</p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

/** The habit coming soonest, and when, in words: "at 11:00 AM", "in 12 min of screen time". */
function nextUp(habits: Habit[]): { h: Habit; at: number; words: string } | null {
  let best: Habit | null = null;
  for (const h of habits) if (h.enabled && h.nextAt != null && (!best || h.nextAt < best.nextAt!)) best = h;
  if (!best) return null;
  const at = best.nextAt!;
  const mins = Math.max(1, Math.round((at - Date.now()) / 60_000));
  const today = new Date(at).toDateString() === new Date().toDateString();
  let words: string;
  if (best.cadence === 'screen' && !best.snoozedUntil) words = `after ${mins} more min at the screen`;
  else if (today) words = `at ${formatTime(at)}`;
  else words = `${new Date(at).toLocaleDateString(undefined, { weekday: 'long' })} at ${formatTime(at)}`;
  return { h: best, at, words };
}

const blankPlan = (p: HabitProfile): HabitPlan => ({
  kind: 'other',
  title: '',
  why: '',
  cadence: 'every',
  minutes: 60,
  at: 9 * 60,
  start: p.start,
  end: p.end,
  days: p.days,
  nudge: 'companion',
});

/* ---------------- the companion's stage ---------------- */

function Stage({
  companion,
  buddy,
  tone,
  thinking,
  prop,
  propKey,
  speechKey,
  children,
}: {
  companion: string | null;
  buddy: Buddy;
  tone: 'ok' | 'error' | 'due';
  thinking: boolean;
  prop: HabitKind | null;
  propKey: string;
  speechKey: string;
  children: ReactNode;
}) {
  const bubble = useRef<HTMLDivElement>(null);
  const shown = useRef(speechKey);
  // A habit coming due is a little event: the companion hops as it holds it up.
  const [hop, setHop] = useState(0);
  const lastProp = useRef('');
  useEffect(() => {
    if (prop && propKey && propKey !== lastProp.current) setHop((n) => n + 1);
    lastProp.current = prop ? propKey : '';
  }, [prop, propKey]);
  // Each new thing it says comes up the way the panel's does; the element stays, so screen readers hear it.
  useEffect(() => {
    if (shown.current === speechKey) return;
    shown.current = speechKey;
    if (calm()) return;
    bubble.current?.animate([{ opacity: 0, transform: 'translateY(4px) scale(0.985)' }, { opacity: 1, transform: 'none' }], {
      duration: 260,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    });
  }, [speechKey]);
  return (
    <div className={`hs is-${tone}${thinking ? ' is-thinking' : ''}${prop ? ' has-prop' : ''}`}>
      <div className="hs-figure">
        <AppMark size={96} avatar={companion} cheer={buddy.cheer + hop} thinking={thinking} />
        <span className="hs-ground" aria-hidden />
        {thinking && (
          <span className="hs-thought" aria-hidden>
            <i />
            <i />
            <i />
          </span>
        )}
        {prop && (
          <span key={propKey} className="hs-prop">
            <HabitArt kind={prop} size={38} play />
          </span>
        )}
      </div>
      <div ref={bubble} className="hs-say" role="status" aria-live="polite">
        {children}
      </div>
    </div>
  );
}

/* ---------------- telling it about your day ---------------- */

function Setup({
  draft,
  onChange,
  declined,
  onUndecline,
  aiReady,
  busy,
  canCancel,
  onSuggest,
  onCancel,
}: {
  draft: HabitProfile;
  onChange: (p: HabitProfile) => void;
  declined: Declined[];
  onUndecline: (d: Declined) => void;
  aiReady: boolean | null;
  busy: boolean;
  canCancel: boolean;
  onSuggest: (ai: boolean) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const set = (change: Partial<HabitProfile>) => onChange({ ...draft, ...change });
  const backwards = draft.end <= draft.start;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!backwards && draft.days) onSuggest(aiReady !== false);
  };
  return (
    <form className={`hsetup${busy ? ' is-busy' : ''}`} onSubmit={submit} aria-busy={busy} inert={busy}>
      <div className="hsetup-row">
        <span className="hsetup-label" id={`${id}-hours`}>
          My day
        </span>
        <div className="hsetup-sentence" role="group" aria-labelledby={`${id}-hours`}>
          <span>from</span>
          <TimeSelect label="Starts at" value={draft.start} onChange={(start) => set({ start })} />
          <span>to</span>
          <TimeSelect label="Ends at" value={draft.end} onChange={(end) => set({ end })} />
        </div>
      </div>
      <div className="hsetup-row">
        <span className="hsetup-label" id={`${id}-days`}>
          On
        </span>
        <DayPicker labelledBy={`${id}-days`} value={draft.days} onChange={(days) => set({ days })} />
      </div>
      <div className="hsetup-row">
        <label className="hsetup-label" htmlFor={`${id}-note`}>
          Anything else?
        </label>
        <input
          id={`${id}-note`}
          className="hsetup-note"
          value={draft.note}
          maxLength={200}
          placeholder="Optional. Say, “calls all afternoon” or “I forget lunch”"
          onChange={(e) => set({ note: e.target.value })}
        />
      </div>
      {declined.length > 0 && (
        <div className="hsetup-row is-top is-declined">
          <span className="hsetup-label" id={`${id}-declined`}>
            Not suggesting
          </span>
          <div className="hsetup-declined" role="group" aria-labelledby={`${id}-declined`}>
            {declined.map((d) => (
              <button
                key={`${d.kind}:${d.title}`}
                type="button"
                className="hdeclined"
                aria-label={`Suggest ${d.kind === 'other' ? declinedLabel(d) : lower(declinedLabel(d))} again`}
                title="Suggest again"
                onClick={() => onUndecline(d)}
              >
                {d.kind !== 'other' && <HabitArt kind={d.kind} size={20} />}
                <span className="hdeclined-label">{declinedLabel(d)}</span>
                <X size={13} strokeWidth={2.4} aria-hidden />
              </button>
            ))}
          </div>
        </div>
      )}
      {backwards && <p className="hsetup-error">Your day ends before it starts. Pick a later end.</p>}
      {!draft.days && <p className="hsetup-error">Pick at least one day.</p>}
      <div className="hsetup-foot">
        <div className="hsetup-actions">
          <button type="submit" className="btn btn-primary" disabled={busy || backwards || !draft.days}>
            <Sparkles size={16} /> Suggest habits
          </button>
          {aiReady !== false && (
            <button type="button" className="btn btn-quiet" disabled={busy || backwards || !draft.days} onClick={() => onSuggest(false)}>
              Just Mewby’s picks
            </button>
          )}
          {canCancel && (
            <button type="button" className="btn btn-quiet" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
        <p className="hsetup-privacy">
          <Lock size={13} aria-hidden />
          {aiReady === false
            ? 'Claude isn’t set up on this Mac, so these come from Mewby’s own picks.'
            : 'Claude sees only these answers and your habits’ names, through your Claude login. Nothing from your notes.'}
        </p>
      </div>
    </form>
  );
}

function DaySummary({ profile, onChange, onSuggest }: { profile: HabitProfile; onChange: () => void; onSuggest: () => void }) {
  return (
    <div className="hday">
      <div className="hday-text">
        <Clock size={16} aria-hidden />
        <p>
          Your day: <b>{`${clockLabel(profile.start)} – ${clockLabel(profile.end)}`}</b>, {daysLabel(profile.days)}
          {profile.note && <span className="hday-note">“{profile.note}”</span>}
        </p>
      </div>
      <div className="hday-actions">
        <button type="button" className="btn btn-quiet btn-small" onClick={onChange}>
          Change
        </button>
        <button type="button" className="btn btn-secondary btn-small" onClick={onSuggest}>
          <Sparkles size={14} /> Suggest more
        </button>
      </div>
    </div>
  );
}

/* ---------------- a suggestion ---------------- */

function PickCard({ pick, index, onAdd, onPass, onAdjust }: { pick: Pick; index: number; onAdd: () => void; onPass: () => void; onAdjust: (plan: HabitPlan) => void }) {
  const [adjusting, setAdjusting] = useState(false);
  const { plan, state } = pick;
  const titleId = useId();
  return (
    <li className={`hpick ha-host is-${state}`} style={{ '--i': index } as CSSProperties} aria-labelledby={titleId}>
      <div className="hpick-inner">
        <HabitArt kind={plan.kind} size={52} play />
        <div className="hpick-main">
          <h3 id={titleId}>{plan.title}</h3>
          <p className="hpick-when">
            {plan.nudge === 'notify' && <Bell size={13} aria-label="With a notification" />}
            {describeHabit(plan)}
          </p>
          {plan.why && <p className="hpick-why">{plan.why}</p>}
          {!adjusting && (
            <div className="hpick-actions">
              {state === 'added' ? (
                <span className="hpick-added" role="status">
                  <Check size={15} strokeWidth={2.8} /> Added
                </span>
              ) : (
                <>
                  <button type="button" className="btn btn-primary btn-small" disabled={state !== 'open'} onClick={onAdd}>
                    <Plus size={15} strokeWidth={2.4} /> Add
                  </button>
                  <button type="button" className="btn btn-quiet btn-small" disabled={state !== 'open'} onClick={() => setAdjusting(true)}>
                    Adjust
                  </button>
                  <button type="button" className="btn btn-quiet btn-small" disabled={state !== 'open'} onClick={onPass}>
                    Not for me
                  </button>
                </>
              )}
            </div>
          )}
          {adjusting && (
            <HabitEditor
              plan={plan}
              saveLabel="Use this"
              onSave={async (p) => {
                onAdjust(p);
                setAdjusting(false);
              }}
              onCancel={() => setAdjusting(false)}
            />
          )}
        </div>
      </div>
    </li>
  );
}

/* ---------------- one of your habits ---------------- */

function HabitRow({
  h,
  fresh,
  busy,
  onDone,
  onToggle,
  onSave,
  onDelete,
}: {
  h: Habit;
  fresh: boolean;
  busy: boolean;
  onDone: () => void;
  onToggle: () => void;
  onSave: (plan: HabitPlan) => Promise<void>;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const titleId = useId();
  if (editing)
    return (
      <li className="hrow is-editing">
        <HabitEditor
          plan={h}
          saveLabel="Save"
          onSave={async (plan) => {
            await onSave(plan);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  const { done, of } = h.today;
  return (
    <li className={`hrow ha-host${h.enabled ? '' : ' is-off'}${h.due ? ' is-due' : ''}${fresh ? ' is-fresh' : ''}`} aria-labelledby={titleId}>
      <HabitArt kind={h.kind} size={40} />
      <div className="hrow-main">
        <div className="hrow-title" id={titleId}>
          {h.title}
          {h.due && h.enabled && <span className="hrow-now">Now</span>}
        </div>
        <div className="hrow-when">
          {describeHabit(h)}
          {h.nudge === 'notify' && (
            <span className="hrow-notify">
              {' · '}
              <Bell size={12} aria-hidden /> notification too
            </span>
          )}
        </div>
      </div>
      <Today done={done} of={of} enabled={h.enabled} />
      <div className="hrow-actions">
        <button type="button" className="hrow-tick" aria-label={`Done: ${h.title}`} data-tip="Done" disabled={busy || !h.enabled} onClick={onDone}>
          <Check size={16} strokeWidth={2.6} />
        </button>
        <span className="hrow-tools">
          <button type="button" className="sb-icon-btn is-small" aria-label={`Edit ${h.title}`} data-tip="Edit" onClick={() => setEditing(true)}>
            <Pencil size={15} />
          </button>
          <button type="button" className="sb-icon-btn is-small" aria-label={`Delete ${h.title}`} data-tip="Delete" onClick={onDelete}>
            <Trash2 size={15} />
          </button>
        </span>
        <Switch on={h.enabled} label={`${h.title}: nudges`} onChange={onToggle} />
      </div>
    </li>
  );
}

/** Today's ticks: a dot for each time it comes today (filled when done), or a count for screen-time habits. */
function Today({ done, of, enabled }: { done: number; of: number | null; enabled: boolean }) {
  if (of == null || of > 12) {
    return (
      <span className="htoday is-count" aria-label={`${done} done today`}>
        {done > 0 ? `${done} today` : enabled ? 'None yet today' : ''}
      </span>
    );
  }
  if (of === 0)
    return (
      <span className="htoday is-count" aria-label="Not today">
        Not today
      </span>
    );
  return (
    <span className="htoday" role="img" aria-label={`${Math.min(done, of)} of ${of} done today`}>
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={i < done ? 'is-done' : undefined} />
      ))}
      {done > of && <span className="htoday-extra">+{done - of}</span>}
    </span>
  );
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className="hswitch" onClick={onChange}>
      <span className="hswitch-knob" />
    </button>
  );
}

/* ---------------- editing a schedule ---------------- */

const EVERY_STEPS = [15, 20, 30, 45, 60, 90, 120, 180, 240];
const SCREEN_STEPS = [15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120];
const CADENCE_LABEL: Record<Cadence, string> = { every: 'Every so often', screen: 'After screen time', daily: 'Once a day' };
const NUDGE_LABEL: Record<Nudge, string> = { companion: 'Companion only', notify: 'Notification too' };

function HabitEditor({ plan, saveLabel, onSave, onCancel }: { plan: HabitPlan; saveLabel: string; onSave: (plan: HabitPlan) => Promise<void>; onCancel: () => void }) {
  const [p, setP] = useState<HabitPlan>(plan);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const id = useId();
  const title = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!plan.title) title.current?.focus();
  }, [plan.title]);
  const set = (change: Partial<HabitPlan>) => {
    setError(null);
    setP((x) => ({ ...x, ...change }));
  };
  const setCadence = (cadence: Cadence) =>
    set({
      cadence,
      minutes: cadence === 'every' ? (EVERY_STEPS.includes(p.minutes) ? p.minutes : 60) : cadence === 'screen' ? (SCREEN_STEPS.includes(p.minutes) ? p.minutes : 30) : p.minutes,
      nudge: cadence === 'daily' ? 'notify' : p.nudge === 'notify' && plan.cadence === 'daily' ? 'companion' : p.nudge,
    });
  const problem = !p.title.trim()
    ? 'Give it a name.'
    : !p.days
      ? 'Pick at least one day.'
      : p.cadence !== 'daily' && p.end <= p.start
        ? 'The window ends before it starts.'
        : p.cadence === 'every' && p.start + p.minutes > p.end
          ? `That window is shorter than ${p.minutes % 60 ? `${p.minutes} min` : p.minutes === 60 ? 'an hour' : `${p.minutes / 60} hours`}. Widen it, or nudge more often.`
          : null;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (problem) return setError(problem);
    setSaving(true);
    try {
      await onSave({ ...p, title: p.title.trim() });
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onCancel();
    }
  };
  return (
    <form className="hedit" onSubmit={submit} onKeyDown={onKey} noValidate>
      <div className="hedit-row">
        <label className="hedit-label" htmlFor={`${id}-title`}>
          Name
        </label>
        <input
          ref={title}
          id={`${id}-title`}
          className="hedit-title"
          value={p.title}
          maxLength={TITLE_MAX}
          placeholder="Water the plants"
          onChange={(e) => set({ title: e.target.value })}
        />
      </div>
      <div className="hedit-row">
        <span className="hedit-label" id={`${id}-kind`}>
          Picture
        </span>
        <Choice
          labelledBy={`${id}-kind`}
          className="hedit-kinds"
          value={p.kind}
          options={HABIT_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k], body: <HabitArt kind={k} size={30} /> }))}
          onChange={(kind) => set({ kind })}
        />
      </div>
      <div className="hedit-row">
        <span className="hedit-label" id={`${id}-cadence`}>
          When
        </span>
        <Choice labelledBy={`${id}-cadence`} className="hseg" value={p.cadence} options={(['every', 'screen', 'daily'] as const).map((c) => ({ value: c, label: CADENCE_LABEL[c] }))} onChange={setCadence} />
      </div>
      <div className="hedit-row">
        <span className="hedit-label" aria-hidden />
        <div className="hsetup-sentence">
          {p.cadence === 'daily' ? (
            <>
              <span>At</span>
              <TimeSelect label="Time" value={p.at} step={15} onChange={(at) => set({ at })} />
            </>
          ) : (
            <>
              <span>{p.cadence === 'every' ? 'Every' : 'After'}</span>
              <select className="hselect" aria-label={p.cadence === 'every' ? 'How often' : 'Minutes of screen time'} value={p.minutes} onChange={(e) => set({ minutes: Number(e.target.value) })}>
                {(p.cadence === 'every' ? EVERY_STEPS : SCREEN_STEPS).concat((p.cadence === 'every' ? EVERY_STEPS : SCREEN_STEPS).includes(p.minutes) ? [] : [p.minutes]).sort((a, b) => a - b).map((m) => (
                  <option key={m} value={m}>
                    {p.cadence === 'every' ? stepLabel(m).replace('every ', '') : `${m} min`}
                  </option>
                ))}
              </select>
              {p.cadence === 'screen' && <span>at the screen,</span>}
              <span>from</span>
              <TimeSelect label="From" value={p.start} onChange={(start) => set({ start })} />
              <span>to</span>
              <TimeSelect label="To" value={p.end} onChange={(end) => set({ end })} />
            </>
          )}
        </div>
      </div>
      <div className="hedit-row">
        <span className="hedit-label" id={`${id}-days`}>
          On
        </span>
        <DayPicker labelledBy={`${id}-days`} value={p.days} onChange={(days) => set({ days })} />
      </div>
      <div className="hedit-row">
        <span className="hedit-label" id={`${id}-nudge`}>
          Nudge
        </span>
        <Choice labelledBy={`${id}-nudge`} className="hseg" value={p.nudge} options={(['companion', 'notify'] as const).map((n) => ({ value: n, label: NUDGE_LABEL[n] }))} onChange={(nudge) => set({ nudge })} />
      </div>
      <div className="hedit-foot">
        <p className={`hedit-preview${error ? ' is-error' : ''}`} role={error ? 'alert' : undefined}>
          {error ?? (p.title.trim() ? `${p.title.trim()}: ${lower(describeHabit(p))}.` : describeHabit(p))}
        </p>
        <div className="hedit-actions">
          <button type="button" className="btn btn-quiet btn-small" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-small" disabled={saving}>
            {saveLabel}
          </button>
        </div>
      </div>
    </form>
  );
}

/* ---------------- small controls ---------------- */

/** A time of day to pick, in steps (half hours unless asked), with the current value kept even when off the steps. */
function TimeSelect({ label, value, step = 30, onChange }: { label: string; value: number; step?: number; onChange: (minutes: number) => void }) {
  const options = useMemo(() => {
    const out: number[] = [];
    for (let m = 0; m < 24 * 60; m += step) out.push(m);
    if (!out.includes(value)) out.push(value);
    return out.sort((a, b) => a - b);
  }, [step, value]);
  return (
    <select className="hselect" aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {options.map((m) => (
        <option key={m} value={m}>
          {clockLabel(m)}
        </option>
      ))}
    </select>
  );
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** The week, Monday first: a toggle for each day, and the usual sets one click away. */
function DayPicker({ value, onChange, labelledBy }: { value: number; onChange: (days: number) => void; labelledBy: string }) {
  return (
    <div className="hdays" role="group" aria-labelledby={labelledBy}>
      <span className="hdays-week">
        {WEEK.map((d) => {
          const on = (value & (1 << d)) !== 0;
          return (
            <button key={d} type="button" className="hday-btn" aria-pressed={on} aria-label={DAY_NAMES[d]} onClick={() => onChange(value ^ (1 << d))}>
              {DAY_NAMES[d].slice(0, 2)}
            </button>
          );
        })}
      </span>
      <span className="hdays-sets">
        <button type="button" className="hdays-set" aria-pressed={value === WEEKDAYS} onClick={() => onChange(WEEKDAYS)}>
          Weekdays
        </button>
        <button type="button" className="hdays-set" aria-pressed={value === EVERY_DAY} onClick={() => onChange(EVERY_DAY)}>
          Every day
        </button>
      </span>
    </div>
  );
}

/** One of a few, as a row of buttons (a radio group: arrows move along it). */
function Choice<T extends string>({
  value,
  options,
  onChange,
  labelledBy,
  className,
}: {
  value: T;
  options: { value: T; label: string; body?: ReactNode }[];
  onChange: (value: T) => void;
  labelledBy: string;
  className: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (e: KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const j = (i + step + options.length) % options.length;
    onChange(options[j].value);
    refs.current[j]?.focus();
  };
  return (
    <div className={className} role="radiogroup" aria-labelledby={labelledBy}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => void (refs.current[i] = el)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          aria-label={o.body ? o.label : undefined}
          data-tip={o.body ? o.label : undefined}
          tabIndex={o.value === value ? 0 : -1}
          className={`${className}-opt ha-host`}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => move(e, i)}
        >
          {o.body ?? o.label}
        </button>
      ))}
    </div>
  );
}
