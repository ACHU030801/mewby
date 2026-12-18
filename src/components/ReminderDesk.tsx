import { Bell, BellRing, CalendarDays, ChevronDown, Clock, Repeat as RepeatIcon } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../lib/api';
import { REPEATS, REPEAT_LABEL, type Repeat } from '../lib/repeat';
import { deleteReminder, isOverdue, refreshReminders, rememberReminder, useNow, useReminders } from '../lib/reminders';
import { defaultWhen, formatTime, formatWhen, minutesOf, onDay, parseClock, quickPicks, sayWhen, startOfDay, whenIn } from '../lib/when';
import { useStore } from '../store';
import { AppMark } from './AppMark';
import { MiniCalendar } from './MiniCalendar';

/*
 * Making a reminder by hand, with the companion beside you. It reads along as you type (its eyes follow the text
 * cursor), says back when it will remind you, and hops when one is set or done. The words can carry the time
 * ("Call mom tomorrow 5pm"), or a quick pick, or a day from the calendar and a time.
 *
 * Used at the top of the Reminders panel (RemindersPanel.tsx) and of the Reminders page (RemindersView.tsx).
 */

/** Something the companion says about what just happened, for a few seconds. */
export interface Flash {
  body: ReactNode;
  tone?: 'ok' | 'error';
  /** Offered beside what it says. */
  undo?: () => void;
  /** Celebrate it with a hop. */
  cheer?: boolean;
}

/** What the companion has just said, and its hops. */
export function useBuddy() {
  const [flash, setFlash] = useState<(Flash & { id: number }) | null>(null);
  const [cheer, setCheer] = useState(0);
  const timer = useRef(0);
  const say = useCallback((f: Flash) => {
    clearTimeout(timer.current);
    setFlash({ ...f, id: Date.now() });
    if (f.cheer) setCheer((c) => c + 1);
    timer.current = window.setTimeout(() => setFlash(null), f.undo ? 7000 : 4500);
  }, []);
  const hush = useCallback(() => {
    clearTimeout(timer.current);
    setFlash(null);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { flash, cheer, say, hush };
}
export type Buddy = ReturnType<typeof useBuddy>;

/** How a reminder repeats, said after its time: ", then every weekday". */
const thenRepeat = (repeat: Repeat) => (repeat === 'none' ? '' : `, then ${REPEAT_LABEL[repeat].toLowerCase()}`);

/** The words to keep once the time has been read out of them: "Call mom tomorrow 5pm" keeps "Call mom". */
const without = (text: string, phrase: string) =>
  text
    .replace(phrase, ' ')
    .replace(/\s+(at|on|by|in)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Times offered under the calendar, in minutes after midnight. */
const PRESETS = [9 * 60, 12 * 60, 15 * 60, 18 * 60];
const presetLabel = (minutes: number) => new Date(2000, 0, 1, minutes / 60).toLocaleTimeString(undefined, { hour: 'numeric' });

type Choice = { kind: 'auto' } | { kind: 'pick'; label: string } | { kind: 'day'; day: number };

// What was typed survives closing the panel, as the rest of Mewby never loses a keystroke.
let keptText = '';

export function ReminderDesk({ buddy, onAdded }: { buddy: Buddy; onAdded?: (id: string) => void }) {
  const companion = useStore((s) => s.companion);
  const composerCall = useStore((s) => s.composerCall);
  const toast = useStore((s) => s.toast);
  const storeCheers = useStore((s) => s.cheers);
  const { reminders } = useReminders();
  const now = useNow();
  const field = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const bubble = useRef<HTMLParagraphElement>(null);
  const calId = useId();

  const [text, setText] = useState(keptText);
  const [choice, setChoice] = useState<Choice>({ kind: 'auto' });
  const [calOpen, setCalOpen] = useState(false);
  const [timeText, setTimeText] = useState('');
  const [repeat, setRepeat] = useState<Repeat>('none');
  const [busy, setBusy] = useState(false);
  const lastPhrase = useRef<string | null>(null);

  // Asked for (the sidebar's Reminders, or the panel opening): the words take the keyboard.
  const mountedAt = useRef(Date.now());
  useEffect(() => {
    if (!composerCall || composerCall < mountedAt.current - 1500) return;
    requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
  }, [composerCall]);

  // A reminder coming due rings the bell, and the companion hops (the store counts those, see App.tsx).
  const overdue = (reminders ?? []).filter((r) => isOverdue(r, now)).length;
  const [ring, setRing] = useState(0);
  const firstCheers = useRef(storeCheers);
  useEffect(() => {
    if (storeCheers !== firstCheers.current) setRing((n) => n + 1);
  }, [storeCheers]);

  // ---- what will be set ----
  const live = Date.now();
  const words = text.trim() ? whenIn(text, now) : null;
  const picks = quickPicks(now);
  const clock = parseClock(timeText);
  const at =
    choice.kind === 'auto'
      ? (words?.ms ?? defaultWhen(now))
      : choice.kind === 'pick'
        ? (picks.find((p) => p.label === choice.label)?.at ?? null)
        : clock == null
          ? null
          : onDay(choice.day, clock);
  const saveText = (choice.kind === 'auto' && words ? without(text, words.text) : text.trim()).slice(0, 300);
  const timeUnread = choice.kind === 'day' && timeText.trim() !== '' && clock == null;
  const gone = at != null && at <= live;
  const ready = !!saveText && at != null && !gone;

  const onText = (value: string) => {
    setText(value);
    keptText = value;
    if (buddy.flash) buddy.hush();
    // A new time in the words is the latest word on when.
    const found = value.trim() ? whenIn(value, now) : null;
    if (found && found.text !== lastPhrase.current) setChoice({ kind: 'auto' });
    lastPhrase.current = found?.text ?? null;
  };
  const choose = (next: Choice, nextAt: number | null) => {
    setChoice(next);
    if (buddy.flash) buddy.hush();
    if (nextAt != null && next.kind !== 'day') setTimeText(formatTime(nextAt));
  };
  const toggleCalendar = () => {
    if (calOpen) return setCalOpen(false);
    // It opens on the time already chosen; only picking a day or a time makes it the choice.
    setTimeText(formatTime(at ?? defaultWhen(now)));
    setCalOpen(true);
    // In a short window the composer scrolls: bring its foot, and Remind me, into view.
    requestAnimationFrame(() => setTimeout(() => form.current?.querySelector('.rc-foot')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 270));
  };
  const pickDay = (day: number) => {
    if (clock == null) setTimeText(formatTime(onDay(day, at != null ? minutesOf(at) : 9 * 60)));
    setChoice({ kind: 'day', day });
  };
  const onTime = (value: string) => {
    setTimeText(value);
    if (choice.kind !== 'day') setChoice({ kind: 'day', day: startOfDay(at ?? defaultWhen(now)) });
  };

  const reset = () => {
    setText('');
    keptText = '';
    lastPhrase.current = null;
    setChoice({ kind: 'auto' });
    setCalOpen(false);
    setTimeText('');
    setRepeat('none');
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || busy || at == null) return;
    setBusy(true);
    try {
      const r = await api.addReminder({ text: saveText, dueAt: at, repeat });
      rememberReminder(r);
      void refreshReminders();
      reset();
      onAdded?.(r.id);
      buddy.say({
        cheer: true,
        body: (
          <>
            Got it. I’ll remind you <b>{sayWhen(r.dueAt)}</b>
            {thenRepeat(r.repeat)}.
          </>
        ),
        undo: () =>
          void deleteReminder(r.id).then(
            () => buddy.say({ body: <>Okay, I won’t.</> }),
            (err: Error) => toast({ message: err.message, tone: 'error' }),
          ),
      });
      field.current?.focus({ preventScroll: true });
    } catch (err) {
      buddy.say({ tone: 'error', body: <>That didn’t save. {(err as Error).message}</> });
    } finally {
      setBusy(false);
    }
  };

  // ---- what the companion says ----
  const drafting = text.trim() !== '' || choice.kind !== 'auto' || calOpen;
  let tone: 'ok' | 'alert' | 'error' = 'ok';
  let say: ReactNode;
  if (buddy.flash) {
    tone = buddy.flash.tone === 'error' ? 'error' : 'ok';
    say = buddy.flash.body;
  } else if (drafting) {
    if (timeUnread) {
      tone = 'error';
      say = (
        <>
          I can’t read “{timeText.trim()}” as a time. Try <b>5:30 pm</b>.
        </>
      );
    } else if (at == null) say = <>Pick when, and I’ll remind you then.</>;
    else if (gone) {
      tone = 'error';
      say = <>That time has gone by. Pick a later one.</>;
    } else if (!saveText)
      say = (
        <>
          Tell me what, and I’ll remind you <b>{sayWhen(at, live)}</b>
          {thenRepeat(repeat)}.
        </>
      );
    else
      say = (
        <>
          I’ll remind you <b>{sayWhen(at, live)}</b>
          {thenRepeat(repeat)}.
        </>
      );
  } else {
    const open = (reminders ?? []).filter((r) => r.doneAt == null && !isOverdue(r, now)).sort((a, b) => a.alertAt - b.alertAt);
    if (overdue) {
      tone = 'alert';
      say = overdue === 1 ? <>One reminder is overdue. Tick it off below, or snooze it.</> : <>{overdue} reminders are overdue. Tick them off below, or snooze them.</>;
    } else if (open[0])
      say = (
        <>
          Next up: <b className="rb-what">{open[0].text}</b>, {sayWhen(open[0].alertAt, now)}.
        </>
      );
    else say = <>What should I remind you about?</>;
  }
  const speechKey = buddy.flash ? `f${buddy.flash.id}` : drafting ? 'draft' : 'idle';
  // Something new to say (not each keystroke of the same thought): the bubble comes up again. The same element
  // throughout, so screen readers hear each new thing it says.
  const shownKey = useRef(speechKey);
  useEffect(() => {
    if (shownKey.current === speechKey) return;
    shownKey.current = speechKey;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    bubble.current?.animate([{ opacity: 0, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  }, [speechKey]);

  return (
    <div className="rdesk">
      <div className={`rb is-${tone}`}>
        <div className="rb-figure">
          <AppMark size={64} avatar={companion} cheer={buddy.cheer + storeCheers} watch={field} />
          <span className="rb-ground" aria-hidden />
          {overdue > 0 && (
            <span key={ring} className="rb-bell" aria-hidden>
              <BellRing size={11} strokeWidth={2.4} />
              {overdue}
            </span>
          )}
        </div>
        <p ref={bubble} className="rb-say" aria-live="polite" aria-atomic="true">
          <span className="rb-words">{say}</span>
          {buddy.flash?.undo && (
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
        </p>
      </div>

      <form ref={form} className="rc" onSubmit={submit} aria-label="New reminder">
        <input
          ref={field}
          className="rc-text"
          value={text}
          onChange={(e) => onText(e.target.value)}
          placeholder="Remind me to…"
          aria-label="What to be reminded of"
          maxLength={300}
          autoComplete="off"
          enterKeyHint="done"
        />
        <div className="rc-when" role="group" aria-label="When">
          {words && (
            <button
              type="button"
              className="rc-chip is-words"
              aria-pressed={choice.kind === 'auto'}
              data-tip={formatWhen(words.ms, now)}
              onClick={() => choose({ kind: 'auto' }, words.ms)}
            >
              “{words.text}”
            </button>
          )}
          {picks.map((p) => (
            <button
              key={p.label}
              type="button"
              className="rc-chip"
              aria-pressed={(choice.kind === 'pick' && choice.label === p.label) || (choice.kind === 'auto' && !words && p.label === 'Tomorrow')}
              data-tip={formatWhen(p.at, now)}
              onClick={() => choose({ kind: 'pick', label: p.label }, p.at)}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            className="rc-chip is-day"
            aria-pressed={choice.kind === 'day'}
            aria-expanded={calOpen}
            aria-controls={calId}
            onClick={toggleCalendar}
          >
            <CalendarDays size={14} aria-hidden />
            {choice.kind === 'day' ? new Date(choice.day).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : 'Pick a day'}
          </button>
        </div>
        {calOpen && (
          <div className="rc-cal" id={calId}>
            <div className="rc-cal-inner">
              <MiniCalendar value={at ?? (choice.kind === 'day' ? choice.day : null)} min={live} onPick={pickDay} />
              <div className="rc-time">
                <label className={`rc-time-field${timeUnread ? ' is-unread' : ''}`}>
                  <Clock size={14} aria-hidden />
                  <input
                    className="rc-time-input"
                    value={timeText}
                    onChange={(e) => onTime(e.target.value)}
                    onBlur={() => clock != null && setTimeText(formatTime(onDay(live, clock)))}
                    placeholder="9:00 AM"
                    aria-label="Time"
                    aria-invalid={timeUnread || undefined}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </label>
                <div className="rc-presets" role="group" aria-label="Usual times">
                  {PRESETS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className="rc-chip is-small"
                      aria-pressed={choice.kind === 'day' && clock === m}
                      onClick={() => onTime(formatTime(onDay(live, m)))}
                    >
                      {presetLabel(m)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        <div className="rc-foot">
          <label className="rc-repeat">
            <RepeatIcon size={14} aria-hidden />
            <select value={repeat} aria-label="Repeat" onChange={(e) => setRepeat(e.target.value as Repeat)}>
              {REPEATS.map((r) => (
                <option key={r} value={r}>
                  {REPEAT_LABEL[r]}
                </option>
              ))}
            </select>
            <ChevronDown size={13} className="rc-repeat-caret" aria-hidden />
          </label>
          <button type="submit" className="btn btn-primary rc-submit" disabled={!ready || busy}>
            <Bell size={15} aria-hidden />
            Remind me
          </button>
        </div>
      </form>
    </div>
  );
}
