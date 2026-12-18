import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { startOfDay } from '../lib/when';

// A month of days to pick one from, for a reminder's day. Six weeks always, so the box keeps its height from one
// month to the next; the week starts on the day this Mac's language starts it on. The keyboard moves a day at a time
// (arrows), a week (up and down), a month (Page Up and Page Down), or to the week's ends (Home and End); Return or
// Space picks. Days before `min` can't be picked.


/** The first day of the week where this Mac is: 0 Sunday … 6 Saturday. */
function weekStart(): number {
  try {
    const loc = new Intl.Locale(navigator.language) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const info = loc.getWeekInfo?.() ?? loc.weekInfo;
    if (info?.firstDay) return info.firstDay % 7;
  } catch {
    /* an engine without week info: Sunday */
  }
  return 0;
}
const FIRST = weekStart();

/** The same calendar day `n` days on, at midnight; counted in dates, so a change of clocks can't skip one. */
const addDays = (day: number, n: number) => {
  const d = new Date(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
};
const monthOf = (day: number) => {
  const d = new Date(day);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
};
const addMonths = (day: number, n: number) => {
  const d = new Date(day);
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), last)).getTime();
};

const LONG: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };

export function MiniCalendar({ value, min, onPick }: { value: number | null; min: number; onPick: (day: number) => void }) {
  const today = startOfDay(Date.now());
  const floor = startOfDay(min);
  const [focusDay, setFocusDay] = useState(() => startOfDay(value ?? floor));
  const [month, setMonth] = useState(() => monthOf(value ?? floor));
  const grid = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  // A day picked elsewhere (a quick pick, the time typed in words) shows its month here.
  useEffect(() => {
    if (value == null) return;
    setFocusDay(startOfDay(value));
    setMonth(monthOf(value));
  }, [value]);

  // After a move with the keyboard, the keyboard follows the day.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)?.focus();
  }, [focusDay, month]);

  const days = useMemo(() => {
    const lead = (new Date(month).getDay() - FIRST + 7) % 7;
    const start = addDays(month, -lead);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [month]);
  const names = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        // 1 January 2023 was a Sunday.
        const d = new Date(2023, 0, 1 + ((FIRST + i) % 7));
        return { short: d.toLocaleDateString(undefined, { weekday: 'narrow' }), long: d.toLocaleDateString(undefined, { weekday: 'long' }) };
      }),
    [],
  );

  const go = (day: number) => {
    const next = Math.max(floor, day);
    moved.current = true;
    setFocusDay(next);
    if (monthOf(next) !== month) setMonth(monthOf(next));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const col = (new Date(focusDay).getDay() - FIRST + 7) % 7;
    const to = {
      ArrowLeft: addDays(focusDay, -1),
      ArrowRight: addDays(focusDay, 1),
      ArrowUp: addDays(focusDay, -7),
      ArrowDown: addDays(focusDay, 7),
      PageUp: addMonths(focusDay, -1),
      PageDown: addMonths(focusDay, 1),
      Home: addDays(focusDay, -col),
      End: addDays(focusDay, 6 - col),
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  };
  const turn = (n: number) => {
    const next = addMonths(month, n);
    setMonth(next);
    // Keep the keyboard's day in view, and never before the first day allowed.
    setFocusDay(Math.max(floor, monthOf(next) === monthOf(focusDay) ? focusDay : next));
  };

  const label = new Date(month).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  // The keyboard's day if it's showing, or else the first day that can be picked.
  const tabDay = days.includes(focusDay) && monthOf(focusDay) === month ? focusDay : days.find((d) => d >= floor && monthOf(d) === month);

  return (
    <div className="cal">
      <div className="cal-head">
        <span className="cal-month" aria-live="polite">
          {label}
        </span>
        <button type="button" className="icon-btn cal-turn" aria-label="Previous month" disabled={month <= monthOf(floor)} onClick={() => turn(-1)}>
          <ChevronLeft size={16} />
        </button>
        <button type="button" className="icon-btn cal-turn" aria-label="Next month" onClick={() => turn(1)}>
          <ChevronRight size={16} />
        </button>
      </div>
      <div className="cal-grid" ref={grid} role="group" aria-label={label} onKeyDown={onKeyDown}>
        {names.map((n) => (
          <abbr key={n.long} className="cal-dow" title={n.long}>
            {n.short}
          </abbr>
        ))}
        {days.map((d) => {
          const outside = monthOf(d) !== month;
          const picked = value != null && startOfDay(value) === d;
          return (
            <button
              key={d}
              type="button"
              data-day={d}
              className={`cal-day${outside ? ' is-outside' : ''}`}
              aria-label={new Date(d).toLocaleDateString(undefined, LONG)}
              aria-pressed={picked}
              aria-current={d === today ? 'date' : undefined}
              disabled={d < floor}
              tabIndex={d === tabDay ? 0 : -1}
              onClick={() => {
                setFocusDay(d);
                onPick(d);
              }}
            >
              {new Date(d).getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

