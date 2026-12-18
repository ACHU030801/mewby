/*
 * Habits: small things to do through the day (a sip of water, resting the eyes, standing up), each on a schedule
 * the companion nudges by. Shared by the binder, the quick note and the server, so plain TypeScript the server can
 * run as it is (no enums or other syntax that needs compiling). Every time here is local time on this Mac.
 */

export const HABIT_KINDS = ['water', 'eyes', 'move', 'posture', 'focus', 'meal', 'winddown', 'other'] as const;
export type HabitKind = (typeof HABIT_KINDS)[number];

/**
 * How a habit comes round:
 * - `every`: every `minutes` within the day's window (start to end), on its days;
 * - `screen`: after `minutes` of screen time without a break, within the window. Stepping away starts it again;
 * - `daily`: once, at `at`, on its days.
 */
export type Cadence = 'every' | 'screen' | 'daily';
export const CADENCES: readonly Cadence[] = ['every', 'screen', 'daily'];

/** Who nudges: the companion alone, or a macOS notification as well. */
export type Nudge = 'companion' | 'notify';

/** Days of the week as bits, Sunday first (bit 0), as Date.getDay() counts them. */
export const WEEKDAYS = 0b0111110;
export const EVERY_DAY = 0b1111111;
export const WEEKENDS = 0b1000001;

export interface HabitPlan {
  kind: HabitKind;
  title: string;
  /** One line on why it helps, from Claude or Mewby; '' for one you added yourself. */
  why: string;
  cadence: Cadence;
  /** `every` and `screen`: how many minutes. */
  minutes: number;
  /** `daily`: the time, in minutes after midnight. */
  at: number;
  /** `every` and `screen`: the window, in minutes after midnight. */
  start: number;
  end: number;
  days: number;
  nudge: Nudge;
}

export type HabitSource = 'ai' | 'mewby' | 'you';

export interface Habit extends HabitPlan {
  id: string;
  enabled: boolean;
  source: HabitSource;
  /** When it next nudges, if that can be known: the next slot, or for `screen` when the screen time would add up. */
  nextAt: number | null;
  snoozedUntil: number | null;
  lastNudgeAt: number | null;
  lastDoneAt: number | null;
  createdAt: number;
  updatedAt: number;
  /** Times done today, and how many times it comes today (null for `screen`, which depends on the day). */
  today: { done: number; of: number | null };
  /** Nudged and not answered yet (Done or Later). */
  due: boolean;
}

/** What the person told the Habits page about their day. This goes to Claude; Claude picks the kinds of habit itself. */
export interface HabitProfile {
  start: number;
  end: number;
  days: number;
  note: string;
}

export const DEFAULT_PROFILE: HabitProfile = { start: 9 * 60, end: 18 * 60, days: WEEKDAYS, note: '' };

/**
 * A suggestion the person said "Not for me" to. For a habit of a kind (water, meals…) the whole kind is turned
 * down; for one of no kind ('other'), just that habit, by its name.
 */
export interface Declined {
  kind: HabitKind;
  title: string;
}
export const DECLINED_MAX = 24;

/** Whether a suggestion is one the person turned down. */
export const isDeclined = (list: readonly Declined[], p: { kind: HabitKind; title: string }) =>
  list.some((d) => (d.kind === 'other' ? d.title.toLowerCase() === p.title.trim().toLowerCase() : d.kind === p.kind));

/** The same turn-down, for the list: the same kind, or for 'other' the same name. */
export const sameDeclined = (a: Declined, b: Declined) =>
  a.kind === b.kind && (a.kind !== 'other' || a.title.toLowerCase() === b.title.toLowerCase());

/** A turn-down, checked; null when it isn't one. */
export function readDeclined(x: unknown): Declined | null {
  const o = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
  if (!isKind(o.kind)) return null;
  const title = text(o.title, TITLE_MAX);
  if (!title) return null;
  return { kind: o.kind, title };
}

/** The kinds of habit, as the Habits page names them, in its order. */
export const AREAS: readonly { kind: HabitKind; label: string }[] = [
  { kind: 'water', label: 'Water' },
  { kind: 'eyes', label: 'Eye breaks' },
  { kind: 'move', label: 'Moving' },
  { kind: 'posture', label: 'Posture' },
  { kind: 'focus', label: 'Focus' },
  { kind: 'meal', label: 'Meals' },
  { kind: 'winddown', label: 'Winding down' },
];

export const KIND_LABEL: Record<HabitKind, string> = {
  water: 'Water',
  eyes: 'Eyes',
  move: 'Moving',
  posture: 'Posture',
  focus: 'Focus',
  meal: 'Meals',
  winddown: 'Winding down',
  other: 'Something else',
};

export const isKind = (value: unknown): value is HabitKind => typeof value === 'string' && (HABIT_KINDS as readonly string[]).includes(value);

/** The limits on each cadence's minutes: nudges closer than these would be nagging. */
export const MINUTES_RANGE: Record<'every' | 'screen', [number, number]> = { every: [15, 240], screen: [15, 180] };

const MINUTE = 60_000;
const DAY_MINUTES = 24 * 60;

/* ---------------- days and times ---------------- */

const dayStart = (ms: number, plus = 0) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus).getTime();
};

/** The time on a day: `day` is any moment of that day, `minutes` after its midnight. */
const onDay = (day: number, minutes: number) => {
  const d = new Date(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(minutes / 60), minutes % 60, 0, 0).getTime();
};

const minutesOf = (ms: number) => {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
};

export const hasDay = (days: number, ms: number) => (days & (1 << new Date(ms).getDay())) !== 0;

/** The local day a moment is on, as 2026-12-16: how the log counts "today". */
export function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The times in a day a habit nudges, in minutes after midnight. `screen` has none it can know ahead. */
export function slotsOf(h: Pick<HabitPlan, 'cadence' | 'minutes' | 'at' | 'start' | 'end'>): number[] {
  if (h.cadence === 'daily') return [h.at];
  if (h.cadence === 'screen' || h.minutes <= 0) return [];
  // The first comes one step after the window opens: nobody needs water the minute they sit down.
  const out: number[] = [];
  for (let t = h.start + h.minutes; t <= h.end; t += h.minutes) out.push(t);
  return out;
}

/** How many times a habit comes on the day of `ms`: 0 on a day it's off, null for `screen`. */
export function slotsOn(h: HabitPlan, ms: number): number | null {
  if (h.cadence === 'screen') return null;
  return hasDay(h.days, ms) ? slotsOf(h).length : 0;
}

/** The first time a habit nudges after `after`, looking a week and a day ahead; null when it never does. */
export function nextNudge(h: HabitPlan, after: number): number | null {
  if (h.cadence === 'screen') return null;
  const slots = slotsOf(h);
  if (!slots.length || !(h.days & EVERY_DAY)) return null;
  for (let i = 0; i <= 8; i++) {
    const day = dayStart(after, i);
    if (!hasDay(h.days, day)) continue;
    for (const slot of slots) {
      const t = onDay(day, slot);
      if (t > after) return t;
    }
  }
  return null;
}

/** Whether `ms` is inside the habit's window on one of its days. */
export function inWindow(h: Pick<HabitPlan, 'start' | 'end' | 'days'>, ms: number): boolean {
  if (!hasDay(h.days, ms)) return false;
  const m = minutesOf(ms);
  return m >= h.start && m < h.end;
}

export interface ScreenState {
  /** Since when the person has been at the Mac without a break, or null when they're away. */
  activeSince: number | null;
}

/**
 * When a `screen` habit's time adds up: `minutes` of screen time since the latest of being back at the Mac, doing
 * it, being nudged for it and the window opening. Null when that can't happen now (away, or outside the window).
 */
export function screenDueAt(
  h: HabitPlan & { lastDoneAt: number | null; lastNudgeAt: number | null },
  screen: ScreenState,
  now: number,
): number | null {
  if (h.cadence !== 'screen' || screen.activeSince == null || !inWindow(h, now)) return null;
  const from = Math.max(screen.activeSince, h.lastDoneAt ?? 0, h.lastNudgeAt ?? 0, onDay(now, h.start));
  const due = from + h.minutes * MINUTE;
  return due <= onDay(now, h.end) ? due : null;
}

/* ---------------- saying it ---------------- */

const hour12 = () => {
  try {
    const cycle = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle;
    return cycle === 'h11' || cycle === 'h12';
  } catch {
    return true;
  }
};

/** A time of day, the short way: "9 AM", "9:30 AM" (or "09:00" where clocks run to 24). */
export function clockLabel(minutes: number): string {
  const m = ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  const d = new Date(2000, 0, 1, Math.floor(m / 60), m % 60);
  const twelve = hour12();
  return d.toLocaleTimeString(undefined, twelve && m % 60 === 0 ? { hour: 'numeric' } : { hour: 'numeric', minute: '2-digit' });
}

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Monday first, as a week is usually said. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** "every day", "weekdays", "weekends", "Mon, Wed, Fri". */
export function daysLabel(days: number): string {
  const mask = days & EVERY_DAY;
  if (mask === EVERY_DAY) return 'every day';
  if (mask === WEEKDAYS) return 'weekdays';
  if (mask === WEEKENDS) return 'weekends';
  if (!mask) return 'no days';
  return WEEK_ORDER.filter((d) => mask & (1 << d))
    .map((d) => SHORT_DAYS[d])
    .join(', ');
}

/** "every hour", "every 90 min", "every 2 hours". */
export function stepLabel(minutes: number): string {
  if (minutes === 60) return 'every hour';
  if (minutes % 60 === 0) return `every ${minutes / 60} hours`;
  return `every ${minutes} min`;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * A habit's schedule in words: "Every hour, 9 AM – 6 PM, weekdays", "After 20 min of screen time, 9 AM – 6 PM,
 * weekdays", "Weekdays at 1 PM".
 */
export function describeHabit(h: Pick<HabitPlan, 'cadence' | 'minutes' | 'at' | 'start' | 'end' | 'days'>): string {
  const window = `${clockLabel(h.start)} – ${clockLabel(h.end)}`;
  if (h.cadence === 'daily') return `${cap(daysLabel(h.days))} at ${clockLabel(h.at)}`;
  if (h.cadence === 'screen') return `After ${h.minutes} min of screen time, ${window}, ${daysLabel(h.days)}`;
  return `${cap(stepLabel(h.minutes))}, ${window}, ${daysLabel(h.days)}`;
}

/** Only the first part, for tight places: "Every hour", "After 20 min of screen time", "Weekdays at 1 PM". */
export function describeShort(h: Pick<HabitPlan, 'cadence' | 'minutes' | 'at' | 'days'>): string {
  if (h.cadence === 'daily') return `${cap(daysLabel(h.days))} at ${clockLabel(h.at)}`;
  if (h.cadence === 'screen') return `After ${h.minutes} min of screen time`;
  return cap(stepLabel(h.minutes));
}

/* ---------------- reading a plan (from Claude, or a page) ---------------- */

/** A time of day as "13:00", "1:30 PM" or minutes after midnight, in minutes; null when it isn't one. */
export function readClock(value: unknown): number | null {
  if (typeof value === 'number') return Number.isInteger(value) && value >= 0 && value < DAY_MINUTES ? value : null;
  if (typeof value !== 'string') return null;
  const m = /^\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\s*$/i.exec(value);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (min > 59) return null;
  const half = m[3]?.[0].toLowerCase();
  if (half) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (half === 'p' ? 12 : 0);
  } else if (h > 23) return null;
  return h * 60 + min;
}

const DAY_WORDS: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

/** Days as a mask, a word ("weekdays", "every day", "weekends", "daily") or a list (["mon", "wed"]); null if not. */
export function readDays(value: unknown): number | null {
  if (typeof value === 'number') return Number.isInteger(value) && value > 0 && value <= EVERY_DAY ? value : null;
  if (typeof value === 'string') {
    const w = value.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
    if (w === 'weekdays' || w === 'workdays' || w === 'mon fri' || w === 'monday friday') return WEEKDAYS;
    if (w === 'every day' || w === 'everyday' || w === 'daily' || w === 'all') return EVERY_DAY;
    if (w === 'weekends' || w === 'weekend') return WEEKENDS;
    return readDays(w.split(/[,\s]+/));
  }
  if (Array.isArray(value)) {
    let mask = 0;
    for (const v of value) {
      if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 6) mask |= 1 << v;
      else if (typeof v === 'string' && v.trim().slice(0, 3).toLowerCase() in DAY_WORDS) mask |= 1 << DAY_WORDS[v.trim().slice(0, 3).toLowerCase()];
      else return null;
    }
    return mask || null;
  }
  return null;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const text = (value: unknown, max: number) =>
  typeof value === 'string'
    ? value
        .replace(/[\u0000-\u001f\u007f]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max)
    : '';

export const TITLE_MAX = 48;
export const WHY_MAX = 140;

/**
 * A plan, checked and made sensible: from Claude (times as "13:00", days as words) or from a page (numbers). What
 * it leaves out comes from the profile. Null when it can't be a habit (no title, an unknown cadence).
 */
export function readPlan(x: unknown, profile: HabitProfile = DEFAULT_PROFILE): HabitPlan | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const title = text(o.title, TITLE_MAX);
  const cadence = o.cadence;
  if (!title || (cadence !== 'every' && cadence !== 'screen' && cadence !== 'daily')) return null;
  const kind = isKind(o.kind) ? o.kind : 'other';
  let start = readClock(o.start) ?? profile.start;
  let end = readClock(o.end) ?? profile.end;
  if (end <= start) [start, end] = [profile.start, profile.end];
  const days = readDays(o.days) ?? profile.days;
  let minutes = 0;
  let at = 0;
  if (cadence === 'daily') {
    at = readClock(o.at) ?? clamp(start + 30, 0, DAY_MINUTES - 1);
  } else {
    const [lo, hi] = MINUTES_RANGE[cadence];
    const asked = typeof o.minutes === 'number' && Number.isFinite(o.minutes) ? o.minutes : cadence === 'every' ? 60 : 30;
    minutes = clamp(Math.round(asked / 5) * 5, lo, hi);
    // A window too short for even one nudge is stretched to fit one.
    if (cadence === 'every' && start + minutes > end) end = Math.min(DAY_MINUTES - 1, start + minutes);
  }
  const nudge: Nudge = o.nudge === 'companion' || o.nudge === 'notify' ? o.nudge : cadence === 'daily' ? 'notify' : 'companion';
  return { kind, title, why: text(o.why, WHY_MAX), cadence, minutes, at, start, end, days, nudge };
}

/** A profile, checked; what's missing or wrong comes from the default. */
export function readProfile(x: unknown): HabitProfile {
  const o = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
  let start = readClock(o.start) ?? DEFAULT_PROFILE.start;
  let end = readClock(o.end) ?? DEFAULT_PROFILE.end;
  if (end <= start) [start, end] = [DEFAULT_PROFILE.start, DEFAULT_PROFILE.end];
  return { start, end, days: readDays(o.days) ?? DEFAULT_PROFILE.days, note: text(o.note, 200) };
}

/** Two plans are the same habit when they'd nudge for the same thing the same way. */
export const samePlan = (a: HabitPlan, b: HabitPlan) =>
  a.kind === b.kind && a.cadence === b.cadence && a.title.toLowerCase() === b.title.toLowerCase();

/* ---------------- Mewby's own picks ---------------- */

/** Mewby's picks, in the order it offers them: the everyday four first. */
const PICK_ORDER = ['water', 'eyes', 'move', 'posture', 'focus', 'meal', 'winddown'] as const;
export const PICKS_MAX = 4;

/**
 * Suggestions without Claude: kind, well-known advice, fitted to the working hours. Water, eye breaks, moving and
 * posture, unless the person keeps or turned down one of those kinds already, when the next in line stands in.
 * Used when Claude isn't set up or can't answer, and when the person asks for these.
 */
export function fallbackSuggestions(profile: HabitProfile, skip: readonly HabitKind[] = []): HabitPlan[] {
  const { start, end, days } = profile;
  const window = { start, end, days };
  const lunch = clamp(13 * 60, start + 60, Math.max(start + 60, end - 60));
  const picks: Record<Exclude<HabitKind, 'other'>, HabitPlan> = {
    water: {
      kind: 'water',
      title: 'Sip some water',
      why: 'Small sips through the day are easier than catching up at night, and keep the afternoon slump away.',
      cadence: 'every',
      minutes: 60,
      at: 0,
      ...window,
      nudge: 'companion',
    },
    eyes: {
      kind: 'eyes',
      title: 'Rest your eyes',
      why: 'Every 20 minutes, look at something 20 feet away for 20 seconds: the 20-20-20 rule for tired eyes.',
      cadence: 'screen',
      minutes: 20,
      at: 0,
      ...window,
      nudge: 'companion',
    },
    move: {
      kind: 'move',
      title: 'Stand up and stretch',
      why: 'A minute on your feet after a long stretch of sitting wakes up your back, legs and mind.',
      cadence: 'screen',
      minutes: 50,
      at: 0,
      ...window,
      nudge: 'companion',
    },
    posture: {
      kind: 'posture',
      title: 'Check your posture',
      why: 'Shoulders down, back against the chair, screen at eye height: a quick reset before stiffness sets in.',
      cadence: 'every',
      minutes: 90,
      at: 0,
      ...window,
      nudge: 'companion',
    },
    focus: {
      kind: 'focus',
      title: 'Pick today’s one big thing',
      why: 'Choosing one thing that matters most, early, makes the rest of the day easier to say no to.',
      cadence: 'daily',
      minutes: 0,
      at: Math.min(end - 30, start + 30),
      start,
      end,
      days,
      nudge: 'notify',
    },
    meal: {
      kind: 'meal',
      title: 'Lunch break',
      why: 'Stepping away from the screen to eat gives your eyes and head a real pause.',
      cadence: 'daily',
      minutes: 0,
      at: lunch,
      start,
      end,
      days,
      nudge: 'notify',
    },
    winddown: {
      kind: 'winddown',
      title: 'Start winding down',
      why: 'An hour of dimmer screens and calmer things before bed helps you fall asleep sooner.',
      cadence: 'daily',
      minutes: 0,
      at: clamp(Math.max(21 * 60 + 30, end + 3 * 60), 20 * 60, 23 * 60),
      start,
      end,
      days: EVERY_DAY,
      nudge: 'notify',
    },
  };
  return PICK_ORDER.filter((k) => !skip.includes(k))
    .slice(0, PICKS_MAX)
    .map((k) => picks[k]);
}
