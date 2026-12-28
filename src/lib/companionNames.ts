import { avatarById, canonicalCompanion } from '../../floating/avatars';

// The names people give their companions, shared by the binder and the quick note through the server's `names`
// setting: JSON from a companion's id to its name. A companion without one is Mewby, as every companion always was,
// unless it has a name of its own (the Avatar's ownName: Orange, asked for by that name); each keeps its own, so naming
// the panda Bao leaves the fox Mewby until it's named too. Names are kept under the id a
// companion goes by now (canonicalCompanion), so one chosen under an old id finds its name. desktop/main.mjs keeps the
// same rules for the bubble's menu (it can't import this file).

export type CompanionNames = Record<string, string>;

export const DEFAULT_COMPANION_NAME = 'Mewby';
export const NAME_MAX = 24;

/** A name as typed, tidied: one line, no markup characters, at most 24 characters. Null when nothing is left. */
export function cleanName(text: string): string | null {
  const name = text
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Counted in characters (code points), as the server counts them, so an emoji is never cut in half.
  return Array.from(name).slice(0, NAME_MAX).join('').trim() || null;
}

/** The setting as stored, read: anything that isn't a name for an id is left out, and so is a companion's default. */
export function readNames(value: unknown): CompanionNames {
  let parsed: unknown = value;
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch {
      return {};
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const names: CompanionNames = {};
  for (const [id, name] of Object.entries(parsed)) {
    const clean = typeof name === 'string' ? cleanName(name) : null;
    if (/^[a-z][a-z-]{0,23}$/.test(id) && clean && clean !== defaultName(id)) names[id] = clean;
  }
  return names;
}

/** What a companion goes by until it's given a name: its own (Orange), or Mewby. */
export const defaultName = (id: string | null | undefined) => avatarById(id).ownName ?? DEFAULT_COMPANION_NAME;

/** What a companion is called: the name given to it, or its default. */
export const companionName = (names: CompanionNames, id: string | null | undefined) =>
  names[canonicalCompanion(id)] || defaultName(id);

/**
 * The names with this companion's set, or taken away (back to its default) when `name` is null or that default itself.
 * Mewby is a name like any other for a companion with its own (Orange called Mewby).
 */
export function withName(names: CompanionNames, id: string, name: string | null): CompanionNames {
  const next = { ...names };
  const key = canonicalCompanion(id);
  const clean = name === null ? null : cleanName(name);
  if (clean && clean !== defaultName(key)) next[key] = clean;
  else delete next[key];
  return next;
}
