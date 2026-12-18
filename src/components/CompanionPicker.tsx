import { Check } from 'lucide-react';
import { useId, useRef, type KeyboardEvent } from 'react';
import { AVATARS, avatarById } from '../../floating/avatars';
import { useStore } from '../store';
import { AppMark } from './AppMark';
import { Popover, useAnchoredToggle } from './Popover';

// The companion at the top of the sidebar is also the way to choose another. Each one in the picker is alive, the
// same drawing as in the sidebar and on the quick note's bubble, so it can be judged by how it moves as well as how
// it looks. A choice takes effect at once in both places (the setting is shared through the server, see store.ts),
// and the picker stays open to try another.

/** Matches the grid's columns in app.css. */
const COLUMNS = 4;

export function CompanionPicker() {
  const companion = useStore((s) => s.companion);
  const setCompanion = useStore((s) => s.setCompanion);
  // A reminder coming due: it hops (App.tsx counts those).
  const cheers = useStore((s) => s.cheers);
  const pop = useAnchoredToggle();
  const grid = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const current = avatarById(companion);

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
        aria-label={`Choose your companion. Now ${current.name}`}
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
                <span className="companion-name">{a.name}</span>
                <span className="companion-about">{a.about}</span>
                {chosen && (
                  <span className="companion-check" aria-hidden>
                    <Check size={11} strokeWidth={3.2} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="companion-note">Shows here and on the quick note’s bubble.</p>
      </Popover>
    </>
  );
}
