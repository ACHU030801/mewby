/*
 * How a reminder repeats, and when it comes round next. Shared by the editors, the binder's Reminders view and
 * the server, so plain TypeScript the server can run as it is (no enums or other syntax that needs compiling).
 */

export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly';

export const REPEATS: readonly Repeat[] = ['none', 'daily', 'weekdays', 'weekly', 'monthly', 'yearly'];

export const REPEAT_LABEL: Record<Repeat, string> = {
  none: 'Doesn’t repeat',
  daily: 'Every day',
  weekdays: 'Every weekday',
  weekly: 'Every week',
  monthly: 'Every month',
  yearly: 'Every year',
};

export const isRepeat = (value: unknown): value is Repeat => typeof value === 'string' && (REPEATS as readonly string[]).includes(value);

/** The repeat a stored value stands for: anything unknown repeats never. */
export const toRepeat = (value: unknown): Repeat => (isRepeat(value) ? value : 'none');

/** `start` moved on by `steps` months (or years, 12 at a time), kept on its day or the month's last day. */
function addMonths(start: Date, steps: number): Date {
  const out = new Date(start.getTime());
  out.setDate(1);
  out.setMonth(out.getMonth() + steps);
  const last = new Date(out.getFullYear(), out.getMonth() + 1, 0).getDate();
  out.setDate(Math.min(start.getDate(), last));
  return out;
}

/** The occurrence after the `n`th step from `start`, in local time so 9 AM stays 9 AM across clock changes. */
function step(start: Date, repeat: Repeat, n: number): Date {
  const out = new Date(start.getTime());
  switch (repeat) {
    case 'daily':
      out.setDate(out.getDate() + n);
      return out;
    case 'weekly':
      out.setDate(out.getDate() + 7 * n);
      return out;
    case 'monthly':
      return addMonths(start, n);
    case 'yearly':
      return addMonths(start, 12 * n);
    default:
      return out;
  }
}

/**
 * When a repeating reminder is next due after it was done: the first occurrence later than both its own time and
 * `now`, so a daily reminder done three days late comes back tomorrow, not three times. Null for one that doesn't
 * repeat.
 */
export function nextOccurrence(at: number, repeat: Repeat, now: number = Date.now()): number | null {
  if (repeat === 'none' || !Number.isFinite(at)) return null;
  const start = new Date(at);
  const after = Math.max(at, now);
  if (repeat === 'weekdays') {
    const out = new Date(at);
    // Move a day at a time past the weekend; jump whole weeks first when far behind.
    const behindDays = Math.floor((after - at) / 86_400_000);
    if (behindDays > 14) out.setDate(out.getDate() + Math.floor(behindDays / 7) * 7 - 7);
    do out.setDate(out.getDate() + 1);
    while (out.getTime() <= after || out.getDay() === 0 || out.getDay() === 6);
    return out.getTime();
  }
  // A rough guess at how many steps behind, then walk: cheap even years late.
  const unit = repeat === 'daily' ? 86_400_000 : repeat === 'weekly' ? 604_800_000 : repeat === 'monthly' ? 2_419_200_000 : 31_449_600_000;
  let n = Math.max(1, Math.floor((after - at) / unit) - 1);
  let next = step(start, repeat, n);
  while (next.getTime() <= after) next = step(start, repeat, ++n);
  return next.getTime();
}
