import { casual } from 'chrono-node/en';

/*
 * Times for reminders: reading what was typed ("fri 5pm", "in 2 hours", "15 Jan 10:30"), the quick picks, and how
 * a time reads on a chip or in the Reminders view. Everything is worked out here, on this Mac.
 */

const HOUR = 3_600_000;
const MORNING = 9;

const at = (base: Date, days: number, hour: number, minute = 0) => {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days, hour, minute, 0, 0);
  return d.getTime();
};

export const startOfDay = (ms: number) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** Whole days from today to the day of `ms` (0 today, 1 tomorrow, -1 yesterday). */
export function dayOffset(ms: number, now = Date.now()): number {
  return Math.round((startOfDay(ms) - startOfDay(now)) / 86_400_000);
}

export const formatTime = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** The day, said the short way: Today, Tomorrow, Fri, or Mon 15 Jan (with the year when it isn't this one). */
export function formatDay(ms: number, now = Date.now()): string {
  const days = dayOffset(ms, now);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  const d = new Date(ms);
  if (days > 1 && days < 7) return d.toLocaleDateString(undefined, { weekday: 'short' });
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

/** "Tomorrow, 9:00 AM". */
export const formatWhen = (ms: number, now = Date.now()) => `${formatDay(ms, now)}, ${formatTime(ms)}`;

/** How long ago or until, roughly: "in 20 min", "2 h ago", "3 days ago". */
export function formatFromNow(ms: number, now = Date.now()): string {
  const diff = ms - now;
  const abs = Math.abs(diff);
  const say = (n: number, unit: string) => (diff >= 0 ? `in ${n} ${unit}` : `${n} ${unit} ago`);
  if (abs < 60_000) return diff >= 0 ? 'now' : 'just now';
  if (abs < HOUR) return say(Math.round(abs / 60_000), 'min');
  if (abs < 24 * HOUR) return say(Math.round(abs / HOUR), 'h');
  const days = Math.round(abs / (24 * HOUR));
  return say(days, days === 1 ? 'day' : 'days');
}

// Words that say what part of the day; without one, a day with no time given means the morning.
const PART_OF_DAY = /\b(tonight|evening|morning|afternoon|noon|midday|midnight|night)\b/i;

/** The time in some typed words, or null when there isn't one. Always in the future. */
export function parseWhen(text: string, now = Date.now()): number | null {
  const words = text.trim();
  if (!words) return null;
  const ref = new Date(now);
  const found = casual.parse(words, ref, { forwardDate: true })[0];
  if (!found) return null;
  let ms = found.start.date().getTime();
  if (!found.start.isCertain('hour') && !PART_OF_DAY.test(found.text)) {
    const d = found.start.date();
    ms = at(d, 0, MORNING);
    // "Today" when the morning has gone: an hour from now, on the hour.
    if (ms <= now) ms = nextHour(now, 1);
  }
  return ms > now ? ms : null;
}

/** The text a time was found in, so a line like "Call mom at 5pm" can offer 5 PM. */
export function whenIn(text: string, now = Date.now()): { ms: number; text: string } | null {
  const found = casual.parse(text, new Date(now), { forwardDate: true })[0];
  if (!found) return null;
  const ms = parseWhen(found.text, now);
  return ms ? { ms, text: found.text } : null;
}

/** On the hour, `hours` from now (rounded up). */
export function nextHour(now: number, hours: number): number {
  const d = new Date(now + hours * HOUR);
  if (d.getMinutes() || d.getSeconds() || d.getMilliseconds()) d.setHours(d.getHours() + 1, 0, 0, 0);
  return d.getTime();
}

export interface QuickPick {
  label: string;
  at: number;
}

/**
 * The usual choices, leaving out any that have gone by today: an hour from now; this evening, or while it is
 * evening, later tonight; tomorrow morning; next Monday morning. Four at most, so the picker fits the quick note.
 */
export function quickPicks(now = Date.now()): QuickPick[] {
  const today = new Date(now);
  const out: QuickPick[] = [{ label: 'In an hour', at: Math.ceil((now + HOUR) / 300_000) * 300_000 }];
  const evening = at(today, 0, 18);
  const later = nextHour(now, 3);
  if (evening - now > HOUR) out.push({ label: 'This evening', at: evening });
  else if (dayOffset(later, now) === 0 && new Date(later).getHours() <= 21) out.push({ label: 'Later today', at: later });
  out.push({ label: 'Tomorrow', at: at(today, 1, MORNING) });
  // Next Monday: never tomorrow, which is already there.
  let toMonday = (8 - today.getDay()) % 7 || 7;
  if (toMonday === 1) toMonday = 8;
  out.push({ label: 'Next Monday', at: at(today, toMonday, MORNING) });
  return out;
}

/** Snoozing: ten minutes, an hour, or tomorrow morning. */
export function snoozePicks(now = Date.now()): QuickPick[] {
  return [
    { label: '10 minutes', at: now + 10 * 60_000 },
    { label: '1 hour', at: now + HOUR },
    { label: 'Tomorrow', at: at(new Date(now), 1, MORNING) },
  ];
}

/** Where a new reminder starts: tomorrow morning. */
export const defaultWhen = (now = Date.now()) => at(new Date(now), 1, MORNING);

/**
 * A time said in a sentence, the way the companion says it: "today at 4:00 PM", "tomorrow at 9:00 AM",
 * "on Friday at 9:00 AM", "on Mon 15 Jan at 9:00 AM".
 */
export function sayWhen(ms: number, now = Date.now()): string {
  const days = dayOffset(ms, now);
  const time = formatTime(ms);
  if (days === 0) return `today at ${time}`;
  if (days === 1) return `tomorrow at ${time}`;
  if (days === -1) return `yesterday at ${time}`;
  const d = new Date(ms);
  if (days > 1 && days < 7) return `on ${d.toLocaleDateString(undefined, { weekday: 'long' })} at ${time}`;
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return `on ${d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })} at ${time}`;
}

/**
 * A time of day typed on its own, in minutes after midnight: "9", "9am", "9:30", "5.30 pm", "17:45", "noon".
 * A bare hour from 1 to 6 means the afternoon, as reminders at 5 in the morning are rare.
 */
export function parseClock(text: string): number | null {
  const t = text.trim().toLowerCase().replace(/\s+/g, '');
  if (!t) return null;
  if (t === 'noon' || t === 'midday') return 12 * 60;
  if (t === 'midnight') return 0;
  const m = /^(\d{1,2})(?:[:.h]?(\d{2}))?(a|p|am|pm|a\.m\.|p\.m\.)?$/.exec(t);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (min > 59) return null;
  const half = m[3]?.[0];
  if (half) {
    if (h < 1 || h > 12) return null;
    if (half === 'a') h = h === 12 ? 0 : h;
    else h = h === 12 ? 12 : h + 12;
  } else {
    if (h > 23) return null;
    if (h >= 1 && h <= 6 && !m[1].startsWith('0')) h += 12;
  }
  return h * 60 + min;
}

/** The time on a day: `day` is any moment of that day, `minutes` after its midnight. */
export const onDay = (day: number, minutes: number) => {
  const d = new Date(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(minutes / 60), minutes % 60, 0, 0).getTime();
};

/** Minutes after midnight of a moment. */
export const minutesOf = (ms: number) => {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
};
