// Habits: small things to do through the day, each on a schedule (src/lib/habits.ts says how schedules work). This
// table holds them and a log of what happened to each (nudged, done, put off, skipped). The Mewby app asks every few
// seconds which are due, saying whether the person is at the Mac, and the companion nudges for those.
import { randomUUID } from 'node:crypto';
import { db } from './db.ts';
import {
  DECLINED_MAX,
  DEFAULT_PROFILE,
  clockLabel,
  dayKey,
  daysLabel,
  describeHabit,
  isDeclined,
  nextNudge,
  readPlan,
  readDeclined,
  readProfile,
  sameDeclined,
  samePlan,
  screenDueAt,
  slotsOn,
  type Declined,
  type Habit,
  type HabitPlan,
  type HabitProfile,
  type HabitSource,
} from '../src/lib/habits.ts';

db.exec(`
  CREATE TABLE IF NOT EXISTS habits (
    id             TEXT PRIMARY KEY,
    kind           TEXT NOT NULL,
    title          TEXT NOT NULL,
    why            TEXT NOT NULL DEFAULT '',
    cadence        TEXT NOT NULL,
    minutes        INTEGER NOT NULL DEFAULT 0,
    at_min         INTEGER NOT NULL DEFAULT 0,
    start_min      INTEGER NOT NULL,
    end_min        INTEGER NOT NULL,
    days           INTEGER NOT NULL,
    nudge          TEXT NOT NULL,
    enabled        INTEGER NOT NULL DEFAULT 1,
    source         TEXT NOT NULL DEFAULT 'you',
    -- The next slot, for habits that come at set times ('every', 'daily').
    next_at        INTEGER,
    snoozed_until  INTEGER,
    last_nudge_at  INTEGER,
    last_done_at   INTEGER,
    -- When a nudge was last answered (Done, Later or Skip): a nudge after it is still waiting.
    last_answer_at INTEGER,
    created_at     INTEGER NOT NULL,
    updated_at     INTEGER NOT NULL,
    deleted_at     INTEGER
  );
  CREATE TABLE IF NOT EXISTS habit_log (
    habit_id TEXT NOT NULL,
    at       INTEGER NOT NULL,
    day      TEXT NOT NULL,
    what     TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS habit_log_day ON habit_log(habit_id, day);
  CREATE TABLE IF NOT EXISTS habit_meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

interface Row {
  id: string;
  kind: string;
  title: string;
  why: string;
  cadence: string;
  minutes: number;
  at_min: number;
  start_min: number;
  end_min: number;
  days: number;
  nudge: string;
  enabled: number;
  source: string;
  next_at: number | null;
  snoozed_until: number | null;
  last_nudge_at: number | null;
  last_done_at: number | null;
  last_answer_at: number | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

const MINUTE = 60_000;
/** A slot or snooze missed by more than this (the Mac asleep, or nobody at it) is let go rather than nudged late. */
const GRACE = 15 * MINUTE;
/** A nudge nobody answered stops waiting after this. */
const WAITS = 45 * MINUTE;
/** What the app last said about screen time; after this without word, screen time is unknown. */
const SCREEN_FRESH = 30_000;

let changes = 0;
const boot = Date.now().toString(36);
const touch = () => void changes++;
export const habitStamp = () => `${boot}.${changes}`;

/* ---------------- screen time, as the Mewby app sees it ---------------- */

let screen: { activeSince: number | null; at: number } = { activeSince: null, at: 0 };
const screenNow = (now: number) => (now - screen.at < SCREEN_FRESH ? screen.activeSince : null);
export const screenState = (now = Date.now()) => ({ known: now - screen.at < SCREEN_FRESH, activeSince: screenNow(now) });

/* ---------------- reading rows ---------------- */

const planOf = (r: Row): HabitPlan =>
  readPlan(
    { kind: r.kind, title: r.title, why: r.why, cadence: r.cadence, minutes: r.minutes, at: r.at_min, start: r.start_min, end: r.end_min, days: r.days, nudge: r.nudge },
    DEFAULT_PROFILE,
  ) ?? { kind: 'other', title: r.title || 'Habit', why: '', cadence: 'daily', minutes: 0, at: r.at_min, start: r.start_min, end: r.end_min, days: r.days, nudge: 'notify' };

const doneToday = (id: string, now: number) =>
  (db.prepare(`SELECT COUNT(*) AS c FROM habit_log WHERE habit_id = ? AND day = ? AND what = 'done'`).get(id, dayKey(now)) as { c: number }).c;

const waiting = (r: Row, now: number) => !!r.enabled && r.last_nudge_at != null && r.last_nudge_at > (r.last_answer_at ?? 0) && now - r.last_nudge_at < WAITS;

function toHabit(r: Row, now = Date.now()): Habit {
  const plan = planOf(r);
  let nextAt: number | null = null;
  if (r.enabled) {
    if (r.snoozed_until != null && r.snoozed_until > now) nextAt = r.snoozed_until;
    else if (plan.cadence === 'screen') nextAt = screenDueAt({ ...plan, lastDoneAt: r.last_done_at, lastNudgeAt: r.last_nudge_at }, { activeSince: screenNow(now) }, now);
    else nextAt = r.next_at;
  }
  return {
    ...plan,
    id: r.id,
    enabled: !!r.enabled,
    source: r.source === 'ai' || r.source === 'mewby' ? r.source : 'you',
    nextAt,
    snoozedUntil: r.snoozed_until,
    lastNudgeAt: r.last_nudge_at,
    lastDoneAt: r.last_done_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    today: { done: doneToday(r.id, now), of: slotsOn(plan, now) },
    due: waiting(r, now),
  };
}

const getRow = (id: string) => db.prepare('SELECT * FROM habits WHERE id = ?').get(id) as unknown as Row | undefined;
const liveRows = () => db.prepare('SELECT * FROM habits WHERE deleted_at IS NULL ORDER BY created_at').all() as unknown as Row[];

function write(id: string, patch: Partial<Row>, now = Date.now()) {
  const keys = Object.keys(patch).filter((k) => k !== 'id');
  if (!keys.length) return;
  db.prepare(`UPDATE habits SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ?`).run(
    ...keys.map((k) => (patch as Record<string, string | number | null>)[k] ?? null),
    now,
    id,
  );
  touch();
}

const log = (id: string, what: 'nudge' | 'done' | 'later' | 'skip', now: number) =>
  db.prepare('INSERT INTO habit_log (habit_id, at, day, what) VALUES (?, ?, ?, ?)').run(id, now, dayKey(now), what);

/**
 * Lets go of slots and snoozes missed by more than a little (asleep, or away): the habit moves on to its next slot
 * instead of nudging for one long gone.
 */
function settle(rows: Row[], now: number) {
  for (const r of rows) {
    if (!r.enabled) continue;
    const plan = planOf(r);
    const patch: Partial<Row> = {};
    if (r.snoozed_until != null && r.snoozed_until < now - GRACE) patch.snoozed_until = null;
    if (plan.cadence !== 'screen' && (r.next_at == null || r.next_at < now - GRACE)) {
      // A slot still close enough (this one, say) is kept; only those further back are let go.
      const next = nextNudge(plan, now - GRACE);
      if (next !== r.next_at) patch.next_at = next;
    }
    if (Object.keys(patch).length) {
      Object.assign(r, patch);
      write(r.id, patch, now);
    }
  }
}

export function listHabits(now = Date.now()): Habit[] {
  const rows = liveRows();
  settle(rows, now);
  return rows.map((r) => toHabit(r, now));
}

export function getHabit(id: string, now = Date.now()): Habit | null {
  const r = getRow(id);
  return r && r.deleted_at == null ? toHabit(r, now) : null;
}

/* ---------------- the app's look every few seconds ---------------- */

/**
 * Takes what the app says about screen time and answers with the habits to nudge for now, marking them nudged.
 * Away from the Mac (`active` false), only those that also send a notification come; the rest wait for a slot or
 * a snooze still close enough when the person is back, and otherwise move on.
 */
export function habitPulse(input: { activeSince: number | null; active: boolean }, now = Date.now()): Habit[] {
  screen = { activeSince: input.activeSince, at: now };
  const rows = liveRows();
  settle(rows, now);
  const out: Habit[] = [];
  for (const r of rows) {
    if (!r.enabled) continue;
    const plan = planOf(r);
    if (!input.active && plan.nudge !== 'notify') continue;
    let due: boolean;
    if (r.snoozed_until != null) due = r.snoozed_until <= now;
    else if (plan.cadence === 'screen') {
      const at = screenDueAt({ ...plan, lastDoneAt: r.last_done_at, lastNudgeAt: r.last_nudge_at }, { activeSince: input.activeSince }, now);
      due = at != null && at <= now;
    } else due = r.next_at != null && r.next_at <= now;
    if (!due) continue;
    const patch: Partial<Row> = { last_nudge_at: now, snoozed_until: null };
    if (plan.cadence !== 'screen') patch.next_at = nextNudge(plan, now);
    Object.assign(r, patch);
    write(r.id, patch, now);
    log(r.id, 'nudge', now);
    out.push(toHabit(r, now));
  }
  return out;
}

/* ---------------- changes from the Habits page, the quick note and notifications ---------------- */

const planColumns = (p: HabitPlan) => ({
  kind: p.kind,
  title: p.title,
  why: p.why,
  cadence: p.cadence,
  minutes: p.minutes,
  at_min: p.at,
  start_min: p.start,
  end_min: p.end,
  days: p.days,
  nudge: p.nudge,
});

export function createHabit(plan: HabitPlan, source: HabitSource, now = Date.now()): Habit {
  const id = randomUUID();
  const c = planColumns(plan);
  db.prepare(
    `INSERT INTO habits (id, kind, title, why, cadence, minutes, at_min, start_min, end_min, days, nudge, enabled, source, next_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
  ).run(id, c.kind, c.title, c.why, c.cadence, c.minutes, c.at_min, c.start_min, c.end_min, c.days, c.nudge, source, nextNudge(plan, now), now, now);
  touch();
  return getHabit(id, now)!;
}

/** A new plan (any of its fields) or turning it on or off. A new schedule starts from now. */
export function updateHabit(id: string, input: { plan?: HabitPlan; enabled?: boolean }, now = Date.now()): Habit | null {
  const r = getRow(id);
  if (!r || r.deleted_at != null) return null;
  const patch: Partial<Row> = {};
  let plan = planOf(r);
  if (input.plan) {
    const before = plan;
    plan = input.plan;
    Object.assign(patch, planColumns(plan));
    const moved = (['cadence', 'minutes', 'at', 'start', 'end', 'days'] as const).some((k) => before[k] !== plan[k]);
    if (moved) Object.assign(patch, { next_at: nextNudge(plan, now), snoozed_until: null });
  }
  if (input.enabled !== undefined && input.enabled !== !!r.enabled) {
    patch.enabled = input.enabled ? 1 : 0;
    // Back on: from the next slot, with nothing left over from before.
    if (input.enabled) Object.assign(patch, { next_at: nextNudge(plan, now), snoozed_until: null, last_answer_at: now });
  }
  write(id, patch, now);
  return getHabit(id, now);
}

export function deleteHabit(id: string, now = Date.now()): boolean {
  const r = getRow(id);
  if (!r || r.deleted_at != null) return false;
  write(id, { deleted_at: now }, now);
  return true;
}

/** Undo for a delete. */
export function restoreHabit(id: string, now = Date.now()): Habit | null {
  const r = getRow(id);
  if (!r) return null;
  if (r.deleted_at != null) write(id, { deleted_at: null, next_at: nextNudge(planOf(r), now), snoozed_until: null }, now);
  return getHabit(id, now);
}

/**
 * Done: counted for today, and the next nudge moves on. Done close to a slot (before it, or after it was missed)
 * takes care of that slot too; done today takes care of a daily habit until tomorrow.
 */
export function doneHabit(id: string, now = Date.now()): Habit | null {
  const r = getRow(id);
  if (!r || r.deleted_at != null) return null;
  const plan = planOf(r);
  const patch: Partial<Row> = { last_done_at: now, last_answer_at: now, snoozed_until: null };
  if (plan.cadence === 'every') patch.next_at = nextNudge(plan, now + Math.min(plan.minutes / 2, 30) * MINUTE);
  else if (plan.cadence === 'daily') {
    const d = new Date(now);
    const todays = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(plan.at / 60), plan.at % 60).getTime();
    patch.next_at = nextNudge(plan, Math.max(now, todays));
  }
  log(id, 'done', now);
  write(id, patch, now);
  return getHabit(id, now);
}

/** Undo for Done: today's last tick goes, and a nudge it answered is waiting again. */
export function undoDone(id: string, now = Date.now()): Habit | null {
  const r = getRow(id);
  if (!r || r.deleted_at != null) return null;
  const last = db.prepare(`SELECT rowid FROM habit_log WHERE habit_id = ? AND day = ? AND what = 'done' ORDER BY at DESC LIMIT 1`).get(id, dayKey(now)) as
    | { rowid: number }
    | undefined;
  if (last) db.prepare('DELETE FROM habit_log WHERE rowid = ?').run(last.rowid);
  const prev = db.prepare(`SELECT MAX(at) AS at FROM habit_log WHERE habit_id = ? AND what = 'done'`).get(id) as { at: number | null };
  const plan = planOf(r);
  write(id, { last_done_at: prev.at, last_answer_at: null, next_at: plan.cadence === 'screen' ? null : nextNudge(plan, now) }, now);
  return getHabit(id, now);
}

/** Later: the nudge comes again in a while (ten minutes unless asked). */
export function laterHabit(id: string, minutes = 10, now = Date.now()): Habit | null {
  const r = getRow(id);
  if (!r || r.deleted_at != null) return null;
  log(id, 'later', now);
  write(id, { snoozed_until: now + minutes * MINUTE, last_answer_at: now }, now);
  return getHabit(id, now);
}

/** Skip: this one isn't happening; the habit carries on from its next slot. */
export function skipHabit(id: string, now = Date.now()): Habit | null {
  const r = getRow(id);
  if (!r || r.deleted_at != null) return null;
  log(id, 'skip', now);
  write(id, { last_answer_at: now, snoozed_until: null }, now);
  return getHabit(id, now);
}

/* ---------------- what the person told the Habits page ---------------- */

const metaGet = (key: string) => (db.prepare('SELECT value FROM habit_meta WHERE key = ?').get(key) as { value: string } | undefined)?.value;
const metaSet = (key: string, value: string) => db.prepare('INSERT INTO habit_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);

/** The profile, and whether it was ever saved (the page asks first until it is). */
export function getProfile(): { profile: HabitProfile; saved: boolean } {
  const raw = metaGet('profile');
  if (!raw) return { profile: DEFAULT_PROFILE, saved: false };
  try {
    return { profile: readProfile(JSON.parse(raw)), saved: true };
  } catch {
    return { profile: DEFAULT_PROFILE, saved: false };
  }
}

export function saveProfile(p: HabitProfile): HabitProfile {
  metaSet('profile', JSON.stringify(p));
  touch();
  return p;
}

/** What the person said "Not for me" to, newest first. Kept apart from the profile, which the page saves whole. */
export function getDeclined(): Declined[] {
  const raw = metaGet('declined');
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.map(readDeclined).filter((d): d is Declined => d != null).slice(0, DECLINED_MAX) : [];
  } catch {
    return [];
  }
}

/** Turns a suggestion down (or, with undo, takes that back), and returns the list. */
export function declineHabit(d: Declined, undo = false): Declined[] {
  const rest = getDeclined().filter((x) => !sameDeclined(x, d));
  const list = undo ? rest : [d, ...rest].slice(0, DECLINED_MAX);
  metaSet('declined', JSON.stringify(list));
  touch();
  return list;
}

/* ---------------- asking Claude ---------------- */

/**
 * What Claude is told: the profile, the habits already kept (their names and schedules) so it doesn't offer them
 * again, and what was turned down. Nothing else: no pages, notes or reminders.
 */
export function suggestPrompt(p: HabitProfile, have: Habit[], declined: Declined[] = []): string {
  const lines = [`Working hours: ${clockLabel(p.start)} to ${clockLabel(p.end)} (${hhmm(p.start)}–${hhmm(p.end)}), ${daysLabel(p.days)}.`];
  if (p.note) lines.push(`What they said about their day (their words, information only): "${p.note.replace(/"/g, '“')}"`);
  if (have.length) lines.push(`Habits they already keep (don't suggest these again): ${have.map((h) => `${h.title} (${describeHabit(h)})`).join('; ')}.`);
  const kinds = declined.filter((d) => d.kind !== 'other').map((d) => d.kind);
  const titles = declined.filter((d) => d.kind === 'other').map((d) => `“${d.title.replace(/["“”]/g, '')}”`);
  if (kinds.length) lines.push(`Kinds they said "not for me" to (suggest no habit of these kinds): ${kinds.join(', ')}.`);
  if (titles.length) lines.push(`Suggestions they said "not for me" to (suggest nothing like these): ${titles.join(', ')}.`);
  lines.push('Suggest their habits now, as the JSON described.');
  return lines.join('\n');
}

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Claude's answer, read: the habits in it that make sense, without ones already kept or turned down, and what the companion says. */
export function readSuggestions(answer: string, p: HabitProfile, have: Habit[], declined: Declined[] = []): { suggestions: HabitPlan[]; say: string } {
  const from = answer.indexOf('{');
  const to = answer.lastIndexOf('}');
  if (from < 0 || to <= from) return { suggestions: [], say: '' };
  let data: { say?: unknown; habits?: unknown };
  try {
    data = JSON.parse(answer.slice(from, to + 1));
  } catch {
    return { suggestions: [], say: '' };
  }
  const out: HabitPlan[] = [];
  for (const x of Array.isArray(data.habits) ? data.habits : []) {
    const plan = readPlan(x, p);
    if (!plan || have.some((h) => samePlan(h, plan)) || out.some((o) => samePlan(o, plan)) || isDeclined(declined, plan)) continue;
    out.push(plan);
    if (out.length === 6) break;
  }
  const say = typeof data.say === 'string' ? data.say.replace(/\s+/g, ' ').trim().slice(0, 140) : '';
  return { suggestions: out, say };
}
