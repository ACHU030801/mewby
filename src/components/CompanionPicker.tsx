import { Check } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { AVATARS, avatarById, type Avatar } from '../../floating/avatars';
import { NAME_MAX, cleanName, defaultName } from '../lib/companionNames';
import { useStore } from '../store';
import { AppMark } from './AppMark';
import { Popover, useAnchoredToggle } from './Popover';

// The companion at the top of the sidebar is also the way to choose another. Each one in the picker is alive, the
// same drawing as in the sidebar and on the quick note's bubble, so it can be judged by how it moves as well as how
// it looks. A choice takes effect at once in both places (the setting is shared through the server, see store.ts),
// and the picker stays open to try another. Under the grid, the chosen one can be given a name of its own
// (lib/companionNames.ts): it goes by it in the grid, on the bubble's menu and in chat. Each keeps its own name.

/** Matches the grid's columns in app.css. */
const COLUMNS = 4;

/**
 * What a companion is, for under a name given to it: its own name, or where that's the name it goes by anyway (the cat,
 * Mewby; Orange) its line, "The cat".
 */
const kindOf = (a: Avatar) => (a.name === defaultName(a.id) ? a.about : a.name);

export function CompanionPicker() {
  const companion = useStore((s) => s.companion);
  const setCompanion = useStore((s) => s.setCompanion);
  const names = useStore((s) => s.companionNames);
  // A reminder coming due: it hops (App.tsx counts those).
  const cheers = useStore((s) => s.cheers);
  const pop = useAnchoredToggle();
  const grid = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const current = avatarById(companion);
  const given = names[current.id];

  const choose = (id: string) => {
    if (id !== current.id) void setCompanion(id);
  };

  // A grid of radio buttons: the arrow keys move through it, and choose as they go.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const options = Array.from(grid.current?.querySelectorAll<HTMLButtonElement>('[role=radio]') ?? []);
    const i = options.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    const n = options.length;
    // Up and down stay in the column, wrapping to its other end; the last row needn't be full.
    const col = i % COLUMNS;
    const bottom = col + Math.floor((n - 1 - col) / COLUMNS) * COLUMNS;
    const to = {
      ArrowRight: (i + 1) % n,
      ArrowLeft: (i - 1 + n) % n,
      ArrowDown: i + COLUMNS < n ? i + COLUMNS : col,
      ArrowUp: i - COLUMNS >= 0 ? i - COLUMNS : bottom,
      Home: 0,
      End: n - 1,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    options[to].focus();
    choose(AVATARS[to].id);
  };

  return (
    <>
      <button
        ref={pop.ref}
        type="button"
        className="sb-mark"
        aria-label={`Choose your companion. Now ${given ? `${given} (${kindOf(current)})` : current.name}`}
        aria-haspopup="dialog"
        aria-expanded={pop.open}
        data-tip="Choose your companion"
        onClick={pop.toggle}
      >
        <AppMark avatar={companion} cheer={cheers} />
      </button>
      <Popover anchor={pop.anchor} open={pop.open} onClose={pop.close} className="companion-picker" label="Choose your companion">
        <h2 className="companion-title" id={titleId}>
          Choose your companion
        </h2>
        <div ref={grid} className="companion-grid" role="radiogroup" aria-labelledby={titleId} onKeyDown={onKeyDown}>
          {AVATARS.map((a) => {
            const chosen = a.id === current.id;
            return (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={chosen}
                tabIndex={chosen ? 0 : -1}
                data-autofocus={chosen || undefined}
                className="companion-option"
                onClick={() => choose(a.id)}
              >
                <AppMark avatar={a.id} size={48} />
                {/* A named one shows its name, and what it is beneath, where the others say what they do. */}
                <span className="companion-name">{names[a.id] ?? a.name}</span>
                <span className="companion-about">{names[a.id] ? kindOf(a) : a.about}</span>
                {chosen && (
                  <span className="companion-check" aria-hidden>
                    <Check size={11} strokeWidth={3.2} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <CompanionNameField key={current.id} id={current.id} given={given} />
        <p className="companion-note">Shows here and on the quick note’s bubble, and answers to its name in chat.</p>
      </Popover>
    </>
  );
}

/**
 * The chosen companion's name, saved on Enter, when the field is left, or when it goes (another companion chosen, which
 * starts the field afresh with that one's name, or the picker closed by a click outside: clicks inside the picker keep
 * the focus where it is, so they don't leave the field). Esc puts it back as it was, and closes the picker as Esc does.
 * Cleared, the companion goes back to its default: Mewby, or its own name (Orange).
 */
function CompanionNameField({ id, given }: { id: string; given: string | undefined }) {
  const nameCompanion = useStore((s) => s.nameCompanion);
  const [draft, setDraft] = useState(given ?? '');
  const input = useRef<HTMLInputElement>(null);
  const cancelled = useRef(false);
  const fieldId = useId();
  // For saving as it goes, after its last render.
  const last = useRef({ draft, given });
  last.current = { draft, given };

  // A name given elsewhere (the bubble's menu, the chat) while this is open shows here, unless it's being typed over;
  // so does the name put back when saving fails (what was sent is still in the field, untouched since).
  const sent = useRef<string | null>(null);
  useEffect(() => {
    if (document.activeElement !== input.current || last.current.draft === sent.current) setDraft(given ?? '');
  }, [given]);

  // The popover closes on Esc before the field hears it (Popover.tsx listens on the document as it captures), and
  // moving focus back blurs the field: note the Esc first, from the window, so that blur doesn't save.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && document.activeElement === input.current) cancelled.current = true;
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  useEffect(
    () => () => {
      const name = cleanName(last.current.draft) ?? defaultName(id);
      if (!cancelled.current && name !== (last.current.given ?? defaultName(id))) void nameCompanion(id, name);
    },
    [id, nameCompanion],
  );

  // The store does nothing when the name is the one it already has, so saving twice (Enter, then leaving) is harmless.
  const save = () => {
    // Esc: put back, and stays so until the field has the focus again (the picker is closing).
    if (cancelled.current) {
      last.current.draft = given ?? '';
      setDraft(given ?? '');
      return;
    }
    const name = cleanName(draft);
    sent.current = name && name !== defaultName(id) ? name : '';
    setDraft(sent.current);
    void nameCompanion(id, name);
  };

  return (
    <div className="companion-naming">
      <label className="companion-naming-label" htmlFor={fieldId}>
        Name
      </label>
      <input
        ref={input}
        id={fieldId}
        className="field"
        value={draft}
        placeholder={defaultName(id)}
        maxLength={NAME_MAX}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={() => (cancelled.current = false)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            save();
          }
        }}
      />
    </div>
  );
}
