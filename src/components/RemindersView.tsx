import { useEffect, useMemo, useRef, useState } from 'react';
import { AlarmClock, Bell, BellRing, Check, ChevronRight, Clock, FileText, NotebookPen, Repeat as RepeatIcon, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { navigate } from '../lib/router';
import { REPEAT_LABEL, type Repeat } from '../lib/repeat';
import { changeReminder, deleteReminder, isOverdue, refreshReminders, useNow, useReminders, type Reminder } from '../lib/reminders';
import { dayOffset, formatFromNow, formatTime, formatWhen, sayWhen, snoozePicks } from '../lib/when';
import { useStore } from '../store';
import { Popover } from './Popover';
import { ReminderDesk, useBuddy, type Flash } from './ReminderDesk';
import { WhenPicker } from './WhenPicker';

type Group = { key: string; title: string; items: Reminder[] };

export function groupsOf(list: Reminder[], now: number): Group[] {
  const open = list.filter((r) => r.doneAt == null);
  const overdue = open.filter((r) => isOverdue(r, now));
  const today = open.filter((r) => !isOverdue(r, now) && dayOffset(r.alertAt, now) === 0);
  const upcoming = open.filter((r) => !isOverdue(r, now) && dayOffset(r.alertAt, now) > 0);
  return [
    { key: 'overdue', title: 'Overdue', items: overdue },
    { key: 'today', title: 'Today', items: today },
    { key: 'upcoming', title: 'Upcoming', items: upcoming },
  ].filter((g) => g.items.length);
}

/** Every reminder: those overdue first, then today's, then what's coming; done ones fold away at the end. */
export function RemindersView() {
  const { reminders, error } = useReminders();
  const now = useNow();
  const [showDone, setShowDone] = useState(false);
  // Fresh each time the list opens, not just at the next look.
  useEffect(() => {
    void refreshReminders();
  }, []);
  const groups = useMemo(() => groupsOf(reminders ?? [], now), [reminders, now]);
  const done = useMemo(() => (reminders ?? []).filter((r) => r.doneAt != null).sort((a, b) => b.doneAt! - a.doneAt!), [reminders]);
  const openCount = (reminders ?? []).length - done.length;
  const buddy = useBuddy();
  const [fresh, setFresh] = useFresh();

  return (
    <div className="view-scroll">
      <div className="reminders">
        <header className="reminders-head">
          <h1>Reminders</h1>
          <p className="muted">Type /remind on any line of a page or quick note, and Mewby nudges you about it then. Or add one here.</p>
        </header>
        <ReminderDesk buddy={buddy} onAdded={setFresh} />
        {error && !reminders && <p className="error-text">{error}</p>}
        {reminders && openCount === 0 && (
          <div className="empty-state reminders-empty">
            <Bell size={28} strokeWidth={1.25} />
            <h2>Nothing to be reminded of</h2>
            <p>Reminders you set in your pages and quick notes gather here, with what’s overdue at the top.</p>
          </div>
        )}
        {groups.map((g) => (
          <section key={g.key} className={`reminders-group is-${g.key}`} aria-labelledby={`rg-${g.key}`}>
            <h2 id={`rg-${g.key}`}>
              {g.title} <span className="reminders-count">{g.items.length}</span>
            </h2>
            <ul className="reminders-list">
              {g.items.map((r) => (
                <ReminderRow key={r.id} r={r} now={now} fresh={r.id === fresh} />
              ))}
            </ul>
          </section>
        ))}
        {done.length > 0 && (
          <section className="reminders-group is-done" aria-labelledby="rg-done">
            <h2 id="rg-done">
              <button type="button" className="reminders-fold" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
                <ChevronRight size={15} className="reminders-fold-chevron" aria-hidden />
                Done <span className="reminders-count">{done.length}</span>
              </button>
            </h2>
            {showDone && (
              <ul className="reminders-list">
                {done.map((r) => (
                  <ReminderRow key={r.id} r={r} now={now} />
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

/** Which reminder was just added, for two seconds: its row arrives with a wash. */
export function useFresh() {
  const [fresh, setFresh] = useState<string | null>(null);
  useEffect(() => {
    if (!fresh) return;
    const t = window.setTimeout(() => setFresh(null), 2400);
    return () => clearTimeout(t);
  }, [fresh]);
  return [fresh, setFresh] as const;
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * One reminder. On the Reminders page it is a full row with the time in its own column and answers with toasts; in
 * the panel (`compact`) the time joins the line under the words, and the companion answers instead (`say`).
 */
export function ReminderRow({ r, now, compact = false, say, fresh = false }: { r: Reminder; now: number; compact?: boolean; say?: (f: Flash) => void; fresh?: boolean }) {
  const toast = useStore((s) => s.toast);
  const [menu, setMenu] = useState<'snooze' | 'time' | null>(null);
  const [leaving, setLeaving] = useState(false);
  const snoozeRef = useRef<HTMLButtonElement>(null);
  const timeRef = useRef<HTMLButtonElement>(null);
  const overdue = isOverdue(r, now);
  const done = r.doneAt != null;
  const [repeat, setRepeatState] = useState<Repeat>(r.repeat);

  const fail = (e: unknown) => {
    const message = (e as Error).message;
    if (say) say({ tone: 'error', body: message });
    else toast({ message, tone: 'error' });
  };
  /** Says what happened, by the companion or in a toast, with Undo when there's one. */
  const tell = (spoken: Flash['body'], written: string, undo?: () => void, cheer?: boolean) => {
    if (say) say({ body: spoken, undo, cheer });
    else toast({ message: written, action: undo ? { label: 'Undo', run: undo } : undefined });
  };
  const undoWith = (patch: Parameters<typeof changeReminder>[1]) => () => void changeReminder(r.id, patch).catch(fail);

  // Ticked off: the check fills and a line draws through the words, then it goes (or, repeating, moves on).
  const complete = async () => {
    if (leaving) return;
    setLeaving(true);
    if (!calm()) await new Promise((res) => setTimeout(res, 420));
    try {
      const next = await changeReminder(r.id, { done: true });
      const once = r.repeat === 'none';
      const undo = undoWith(once ? { done: false } : { dueAt: r.dueAt, repeat: r.repeat });
      if (once) tell(<>Nice, that’s done.</>, `Done: “${r.text}”`, undo, true);
      else
        tell(
          <>
            Done for now. Next one <b>{sayWhen(next.dueAt)}</b>.
          </>,
          `Done for now. Next ${formatWhen(next.dueAt)}`,
          undo,
          true,
        );
    } catch (e) {
      fail(e);
    } finally {
      setLeaving(false);
    }
  };
  const reopen = () => changeReminder(r.id, { done: false }).catch(fail);
  const snooze = async (until: number) => {
    try {
      await changeReminder(r.id, { snoozeUntil: until });
      tell(
        <>
          Okay, I’ll remind you again <b>{sayWhen(until)}</b>.
        </>,
        `Snoozed until ${formatWhen(until)}`,
        undoWith({ snoozeUntil: r.snoozedUntil }),
      );
    } catch (e) {
      fail(e);
    }
  };
  const move = async (at: number) => {
    try {
      await changeReminder(r.id, { dueAt: at, repeat });
      tell(
        <>
          Moved to <b>{sayWhen(at)}</b>.
        </>,
        `Moved to ${formatWhen(at)}`,
        undoWith({ dueAt: r.dueAt, repeat: r.repeat }),
      );
    } catch (e) {
      fail(e);
    }
  };
  const remove = async () => {
    try {
      await deleteReminder(r.id);
      tell(<>Deleted “{r.text}”.</>, `Deleted “${r.text}”`);
    } catch (e) {
      fail(e);
    }
  };
  const open = async () => {
    if (r.pageId) return navigate({ name: 'page', id: r.pageId, heading: r.id });
    if (r.noteId) {
      try {
        await api.revealReminder(r.id);
        toast({ message: 'Opening it in the quick note.' });
      } catch (e) {
        fail(e);
      }
    }
  };
  const SourceIcon = r.pageId ? FileText : NotebookPen;
  const linked = !!(r.pageId || r.noteId);
  const time = dayOffset(r.alertAt, now) === 0 ? formatTime(r.alertAt) : formatWhen(r.alertAt, now);

  return (
    <li
      className={`reminder-row${compact ? ' is-compact' : ''}${overdue ? ' is-overdue' : ''}${done ? ' is-done' : ''}${leaving ? ' is-leaving' : ''}${fresh ? ' is-fresh' : ''}`}
    >
      <button
        type="button"
        className="reminder-check"
        role="checkbox"
        aria-checked={done || leaving}
        aria-label={done ? `Mark “${r.text}” not done` : `Mark “${r.text}” done`}
        onClick={() => (done ? reopen() : complete())}
      >
        {(done || leaving) && <Check size={13} strokeWidth={3} />}
      </button>
      <div className="reminder-main">
        {linked ? (
          <button type="button" className="reminder-text is-link" onClick={open} title={r.pageId ? 'Open the page at this line' : 'Open the quick note'}>
            {r.text}
          </button>
        ) : (
          <span className="reminder-text">{r.text}</span>
        )}
        <span className="reminder-meta">
          {compact && (
            <span className="reminder-when-inline" title={new Date(r.alertAt).toLocaleString()}>
              {done ? (
                <>Done {formatFromNow(r.doneAt!, now)}</>
              ) : (
                <>
                  {overdue && <BellRing size={12} aria-hidden />}
                  {time}
                  <span className="reminder-when-rel">· {formatFromNow(r.alertAt, now)}</span>
                </>
              )}
            </span>
          )}
          {linked && (
            <span className="reminder-source">
              <SourceIcon size={13} aria-hidden />
              {r.pageId ? r.sourceTitle : `Quick note${r.sourceTitle && r.sourceTitle !== 'Quick note' ? ` · ${r.sourceTitle}` : ''}`}
            </span>
          )}
          {r.repeat !== 'none' && (
            <span className="reminder-repeat">
              <RepeatIcon size={12} aria-hidden />
              {REPEAT_LABEL[r.repeat]}
            </span>
          )}
          {r.snoozedUntil != null && !done && (
            <span className="reminder-snoozed">
              <AlarmClock size={12} aria-hidden />
              Snoozed
            </span>
          )}
        </span>
      </div>
      {!compact && (
        <div className="reminder-when" title={new Date(r.alertAt).toLocaleString()}>
          {done ? (
            <span className="reminder-when-main">Done {formatFromNow(r.doneAt!, now)}</span>
          ) : (
            <>
              <span className="reminder-when-main">
                {overdue && <BellRing size={13} aria-hidden />}
                {time}
              </span>
              <span className="reminder-when-rel">{formatFromNow(r.alertAt, now)}</span>
            </>
          )}
        </div>
      )}
      <div className="reminder-actions">
        {!done && (
          <button ref={snoozeRef} type="button" className="icon-btn" aria-label="Snooze" data-tip="Snooze" aria-expanded={menu === 'snooze'} onClick={() => setMenu('snooze')}>
            <AlarmClock size={16} />
          </button>
        )}
        <button ref={timeRef} type="button" className="icon-btn" aria-label="Change time" data-tip="Change time" aria-expanded={menu === 'time'} onClick={() => setMenu('time')}>
          <Clock size={16} />
        </button>
        <button type="button" className="icon-btn is-danger-hover" aria-label="Delete reminder" data-tip="Delete" onClick={remove}>
          <Trash2 size={16} />
        </button>
      </div>
      <Popover anchor={snoozeRef.current} open={menu === 'snooze'} onClose={() => setMenu(null)} className="snooze-menu" label="Snooze until" placement="bottom-end">
        <p className="snooze-title">Remind me again</p>
        {snoozePicks().map((p, i) => (
          <button
            key={p.label}
            type="button"
            className="when-pick"
            data-autofocus={i === 0 ? true : undefined}
            onClick={() => {
              setMenu(null);
              void snooze(p.at);
            }}
          >
            <span className="when-pick-label">{p.label}</span>
            <span className="when-pick-time">{formatWhen(p.at)}</span>
          </button>
        ))}
      </Popover>
      <Popover anchor={timeRef.current} open={menu === 'time'} onClose={() => setMenu(null)} className="reminder-editor" label="Change time" placement="bottom-end">
        <WhenPicker
          at={r.dueAt}
          repeat={repeat}
          line={r.text}
          idPrefix={`row-${r.id}`}
          onPick={(at) => {
            setMenu(null);
            void move(at);
          }}
          onRepeat={(next) => {
            setRepeatState(next);
            void changeReminder(r.id, { repeat: next }).catch(fail);
          }}
        />
      </Popover>
    </li>
  );
}
