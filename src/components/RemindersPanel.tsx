import { Maximize2, X } from 'lucide-react';
import { useEffect, useMemo, type KeyboardEvent } from 'react';
import { navigate } from '../lib/router';
import { refreshReminders, useNow, useReminders } from '../lib/reminders';
import { useStore } from '../store';
import { ReminderDesk, useBuddy } from './ReminderDesk';
import { ReminderRow, groupsOf, useFresh } from './RemindersView';

/**
 * Reminders beside whatever is open: a column on the right of the binder (over the page when the window is narrow),
 * opened from Reminders in the sidebar. The companion and the composer at the top, then what's overdue, today's and
 * what's coming; the Reminders page has the rest, done ones included.
 */
export function RemindersPanel({ closing = false }: { closing?: boolean }) {
  const setOpen = useStore((s) => s.setRemindersOpen);
  const { reminders, error } = useReminders();
  const now = useNow();
  const buddy = useBuddy();
  const [fresh, setFresh] = useFresh();

  useEffect(() => {
    void refreshReminders();
  }, []);
  const groups = useMemo(() => groupsOf(reminders ?? [], now), [reminders, now]);
  const done = (reminders ?? []).filter((r) => r.doneAt != null).length;

  const close = () => {
    setOpen(false);
    document.querySelector<HTMLElement>('[aria-controls="reminders-panel"]')?.focus({ preventScroll: true });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    close();
  };

  return (
    <aside id="reminders-panel" className={`rp${closing ? ' is-closing' : ''}`} aria-label="Reminders" inert={closing} onKeyDown={onKeyDown}>
      <header className="rp-head">
        <h2>Reminders</h2>
        <button type="button" className="icon-btn" aria-label="Open the Reminders page" data-tip="Open the Reminders page" onClick={() => navigate({ name: 'reminders' })}>
          <Maximize2 size={15} />
        </button>
        <button type="button" className="icon-btn" aria-label="Close reminders" data-tip="Close  Esc" onClick={close}>
          <X size={17} />
        </button>
      </header>
      <div className="rp-body">
        <ReminderDesk buddy={buddy} onAdded={setFresh} />
        <div className="rp-list">
          {error && !reminders && <p className="error-text rp-note">{error}</p>}
          {reminders && groups.length === 0 && (
            <p className="rp-note">
              Nothing coming up. You can also type <kbd>/remind</kbd> on any line of a page to be reminded about it.
            </p>
          )}
          {groups.map((g) => (
            <section key={g.key} className={`rp-group is-${g.key}`} aria-labelledby={`rp-${g.key}`}>
              <h3 id={`rp-${g.key}`}>
                {g.title} <span className="reminders-count">{g.items.length}</span>
              </h3>
              <ul className="rp-rows">
                {g.items.map((r) => (
                  <ReminderRow key={r.id} r={r} now={now} compact say={buddy.say} fresh={r.id === fresh} />
                ))}
              </ul>
            </section>
          ))}
          {reminders && (
            <a className="rp-all" href="#/reminders">
              See all reminders{done ? `, with ${done} done` : ''}
            </a>
          )}
        </div>
      </div>
    </aside>
  );
}
