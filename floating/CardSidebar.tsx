import { ChevronRight, FileText, Shapes } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { TabGlyph } from '../src/components/Icons';
import type { FloatTarget } from './bridge';

/** The sidebar's width, which the card grows by while it's open (desktop/main.mjs); floating.css draws it at this. */
export const SIDEBAR_WIDTH = 220;

// Which folders and pages are open, kept while the app runs, so closing and opening the sidebar finds them as left.
let remembered = new Set<string>();

/**
 * The card's sidebar: the binder's folders, pages and canvases, in binder order (Quick notes first, as on the tab).
 * A page or canvas opens in a tab, or brings its tab forward; a folder, or a page holding pages, folds open and shut.
 * What the tab showing holds is marked, and whatever holds it is opened, so it's in view.
 */
export function CardSidebar({
  targets,
  currentId,
  onOpen,
}: {
  targets: FloatTarget[];
  /** The page or canvas in the tab showing, or the folder its note goes to. */
  currentId: string | null;
  onOpen: (t: FloatTarget) => void;
}) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => withPathTo(remembered, targets, currentId));

  useEffect(() => {
    setExpanded((was) => withPathTo(was, targets, currentId));
  }, [targets, currentId]);
  useEffect(() => {
    remembered = new Set(expanded);
  }, [expanded]);

  const rows = useMemo(() => {
    const out: { t: FloatTarget; parent: boolean; open: boolean }[] = [];
    let hideBelow = Infinity;
    targets.forEach((t, i) => {
      if (t.depth > hideBelow) return;
      hideBelow = Infinity;
      const parent = (targets[i + 1]?.depth ?? -1) > t.depth;
      const open = parent && expanded.has(t.id);
      if (parent && !open) hideBelow = t.depth;
      out.push({ t, parent, open });
    });
    return out;
  }, [targets, expanded]);

  const toggle = (id: string) =>
    setExpanded((was) => {
      const next = new Set(was);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <nav id="card-sidebar" className="card-sidebar" aria-label="Binder">
      <p className="card-sidebar-head">Binder</p>
      {!targets.length ? (
        <p className="card-sidebar-empty">Folders and pages appear once Mewby is running.</p>
      ) : (
        <ul className="card-sidebar-list">
          {rows.map(({ t, parent, open }) => {
            const current = t.id === currentId;
            const folder = t.kind === 'folder';
            return (
              <li
                key={t.id}
                className={`cs-row is-${t.kind}${current ? ' is-current' : ''}`}
                style={{ '--depth': t.depth, '--tab': `var(--tab-${t.color})` } as CSSProperties}
              >
                {parent && !folder ? (
                  <button
                    type="button"
                    className={`cs-caret${open ? ' is-open' : ''}`}
                    aria-label={`${open ? 'Hide' : 'Show'} the pages in ${t.title}`}
                    aria-expanded={open}
                    onClick={() => toggle(t.id)}
                  >
                    <ChevronRight size={14} strokeWidth={2.2} aria-hidden />
                  </button>
                ) : (
                  // A folder's caret is part of the folder's row: its button folds it.
                  <span className={`cs-caret${open ? ' is-open' : ''}`} aria-hidden onClick={parent ? () => toggle(t.id) : undefined}>
                    {parent && <ChevronRight size={14} strokeWidth={2.2} />}
                  </span>
                )}
                <button
                  type="button"
                  className="cs-main"
                  title={t.path ? `${t.path} / ${t.title}` : t.title}
                  aria-current={current ? 'page' : undefined}
                  aria-expanded={folder && parent ? open : undefined}
                  onClick={() => (folder ? parent && toggle(t.id) : onOpen(t))}
                >
                  {folder ? (
                    <TabGlyph open={open} />
                  ) : t.kind === 'canvas' ? (
                    <Shapes size={15} strokeWidth={1.9} className="cs-glyph" aria-hidden />
                  ) : t.icon ? (
                    <span className="cs-emoji" aria-hidden>
                      {t.icon}
                    </span>
                  ) : (
                    <FileText size={15} strokeWidth={1.9} className="cs-glyph" aria-hidden />
                  )}
                  <span className="cs-title">{t.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </nav>
  );
}

/** `open`, with everything above `id` opened too, and a folder that is itself current, so its pages show. */
function withPathTo(open: ReadonlySet<string>, targets: FloatTarget[], id: string | null): ReadonlySet<string> {
  const at = id ? targets.findIndex((t) => t.id === id) : -1;
  if (at < 0) return open;
  const need: string[] = targets[at].kind === 'folder' ? [targets[at].id] : [];
  let depth = targets[at].depth;
  for (let i = at - 1; i >= 0 && depth > 0; i--) {
    if (targets[i].depth < depth) {
      need.push(targets[i].id);
      depth = targets[i].depth;
    }
  }
  if (need.every((n) => open.has(n))) return open;
  return new Set([...open, ...need]);
}
