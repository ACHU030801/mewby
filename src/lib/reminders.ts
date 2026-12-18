import { useSyncExternalStore } from 'react';
import type { Repeat } from './repeat';

/*
 * The reminders as this window knows them, shared by every chip and by the Reminders view. Each surface says where
 * they come from: the binder asks its server, the quick note asks through the desktop app. A chip reads its
 * reminder's state here (done, snoozed, overdue); its time and repeat are in the chip itself.
 */

export interface Reminder {
  id: string;
  text: string;
  dueAt: number;
  repeat: Repeat;
  pageId: string | null;
  noteId: string | null;
  sourceTitle: string;
  sourceIcon: string | null;
  doneAt: number | null;
  snoozedUntil: number | null;
  alertAt: number;
  createdAt: number;
  updatedAt: number;
}

export interface ReminderPatch {
  text?: string;
  dueAt?: number;
  repeat?: Repeat;
  done?: boolean;
  snoozeUntil?: number | null;
}

export interface RemindersService {
  list(): Promise<{ reminders: Reminder[]; stamp: string }>;
  update(id: string, patch: ReminderPatch): Promise<Reminder>;
  remove(id: string): Promise<void>;
}

type State = { reminders: Reminder[] | null; stamp: string; error: string | null };

let service: RemindersService | null = null;
let state: State = { reminders: null, stamp: '', error: null };
const listeners = new Set<() => void>();

const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((fn) => fn());
};

/** Says where reminders come from. Returns the way to take it back. */
export function provideReminders(s: RemindersService) {
  service = s;
  void refreshReminders();
  return () => {
    if (service === s) service = null;
  };
}

/** Whether this window can keep reminders (the slash menu offers /remind only then). */
export const remindersAvailable = () => service !== null;

let inflight: Promise<void> | null = null;
let again = false;

/** Asks for the list again; a call while one is on its way asks once more after it. */
export function refreshReminders(): Promise<void> {
  if (!service) return Promise.resolve();
  if (inflight) {
    again = true;
    return inflight;
  }
  const s = service;
  inflight = s
    .list()
    .then(
      (res) => set({ reminders: res.reminders, stamp: res.stamp, error: null }),
      (err: Error) => set({ error: err.message }),
    )
    .finally(() => {
      inflight = null;
      if (again) {
        again = false;
        void refreshReminders();
      }
    });
  return inflight;
}

const replace = (r: Reminder) => set({ reminders: (state.reminders ?? []).some((x) => x.id === r.id) ? state.reminders!.map((x) => (x.id === r.id ? r : x)) : [...(state.reminders ?? []), r] });

export async function changeReminder(id: string, patch: ReminderPatch): Promise<Reminder> {
  if (!service) throw new Error('Reminders aren’t available here.');
  const out = await service.update(id, patch);
  replace(out);
  void refreshReminders();
  return out;
}

export async function deleteReminder(id: string): Promise<void> {
  if (!service) throw new Error('Reminders aren’t available here.');
  await service.remove(id);
  set({ reminders: (state.reminders ?? []).filter((r) => r.id !== id) });
  void refreshReminders();
}

/** Puts a reminder in the list straight away, such as one just added, before the next look. */
export const rememberReminder = replace;

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const useReminders = () => useSyncExternalStore(subscribe, () => state);

export function useReminder(id: string | null | undefined): Reminder | undefined {
  return useSyncExternalStore(subscribe, () => (id ? state.reminders?.find((r) => r.id === id) : undefined));
}

/* ---------------- a clock for "overdue" ---------------- */

const STEP = 15_000;
const clockListeners = new Set<() => void>();
let clock = 0;
const nowStep = () => Math.floor(Date.now() / STEP) * STEP;

/** The time, to 15 seconds: chips and rows turn overdue as their time passes, without anything else changing. */
export function useNow(): number {
  return useSyncExternalStore((fn) => {
    clockListeners.add(fn);
    if (!clock) clock = window.setInterval(() => clockListeners.forEach((l) => l()), STEP / 3);
    return () => {
      clockListeners.delete(fn);
      if (!clockListeners.size) {
        window.clearInterval(clock);
        clock = 0;
      }
    };
  }, nowStep);
}

/** Whether a reminder is overdue: its time has come and it isn't done. */
export const isOverdue = (r: Pick<Reminder, 'alertAt' | 'doneAt'>, at = Date.now()) => r.doneAt == null && r.alertAt <= at;
