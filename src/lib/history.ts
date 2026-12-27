import type { JSONContent } from '@tiptap/react';
import { dayOffset, formatDay } from './when';

/** Why the server kept a version of a page (see server/history.ts). */
export type VersionWhy = 'edit' | 'cut' | 'restore' | 'unseen';

/** An earlier version of a page as the history lists it: when the page last said this, and how much it said. */
export interface VersionSummary {
  id: string;
  at: number;
  title: string;
  wordCount: number;
  why: VersionWhy;
}

export interface PageVersion extends VersionSummary {
  content: JSONContent | null;
}

/** What a version's row says about why it was kept; an ordinary one, kept as the page was written, says nothing. */
export const WHY_NOTE: Record<VersionWhy, string | null> = {
  edit: null,
  cut: 'Before a big cut',
  restore: 'Before a restore',
  unseen: 'Before it was overwritten',
};

/** Versions under the day the page said them, the latest day first: Today, Yesterday, then the date. */
export function versionsByDay(versions: VersionSummary[], now = Date.now()): { day: string; versions: VersionSummary[] }[] {
  const out: { key: number; day: string; versions: VersionSummary[] }[] = [];
  for (const v of versions) {
    const key = dayOffset(v.at, now);
    const last = out[out.length - 1];
    if (last?.key === key) last.versions.push(v);
    else out.push({ key, day: formatDay(v.at, now), versions: [v] });
  }
  return out;
}

export const wordsLabel = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'word' : 'words'}`;
