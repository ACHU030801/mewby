/** The app mark, Mewby, who watches the pointer: see AppMark.tsx. */
export { AppMark } from './AppMark';

/** A divider tab, drawn in the folder's colour; lifts when the folder is open. */
export function TabGlyph({ open }: { open?: boolean }) {
  return (
    <svg className={`tab-glyph${open ? ' is-open' : ''}`} width="18" height="16" viewBox="0 0 18 16" aria-hidden>
      <path className="tab-glyph-back" d="M1.5 5.5h15v8.5a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1Z" />
      <path className="tab-glyph-tab" d="M2.6 1.5h6.2c.5 0 .9.3 1.1.7L11 5.5H1.5l.3-3.2c.1-.5.4-.8.8-.8Z" />
    </svg>
  );
}
