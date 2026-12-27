import { ChevronRight, FilePlus2, FileText, MoreHorizontal, Shapes, Sheet } from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { TabGlyph } from '../src/components/Icons';
import { MenuItem, Popover, useAnchoredToggle } from '../src/components/Popover';
import type { FloatTarget } from './bridge';

/** What a folder's or page's menu makes inside it. */
export type NewKind = 'page' | 'canvas' | 'workbook';

/** The sidebar's width, which the card grows by while it's open (desktop/main.mjs); floating.css draws it at this. */
export const SIDEBAR_WIDTH = 220;

// Which folders and pages are open, kept while the app runs, so closing and opening the sidebar finds them as left.
let remembered = new Set<string>();

/**
 * The card's sidebar: the binder's folders, pages, canvases and workbooks, in binder order (Quick notes first, as on
 * the tab). A page, canvas or workbook opens in a tab, or brings its tab forward; a folder, or a page holding pages,
 * folds open and shut.
 * What the tab showing holds is marked, and whatever holds it is opened, so it's in view. A folder's or page's ⋯
 * menu makes a new page, canvas or workbook inside it, as the binder's sidebar does.
 */
export function CardSidebar({
  targets,
  currentId,
  onOpen,
  onNew,
}: {
  targets: FloatTarget[];
  /** The page, canvas or workbook in the tab showing, or the folder its note goes to. */
  currentId: string | null;
  onOpen: (t: FloatTarget) => void;
  /** Makes a new page, canvas or workbook inside `parent`, a folder or page, and opens it in a tab. */
  onNew: (kind: NewKind, parent: FloatTarget) => void;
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
                  ) : t.kind === 'workbook' ? (
                    <Sheet size={15} strokeWidth={1.9} className="cs-glyph" aria-hidden />
                  ) : t.icon ? (
                    <span className="cs-emoji" aria-hidden>
                      {t.icon}
                    </span>
                  ) : (
                    <FileText size={15} strokeWidth={1.9} className="cs-glyph" aria-hidden />
                  )}
                  <span className="cs-title">{t.title}</span>
                </button>
                {(folder || t.kind === 'page') && <RowMenu t={t} onNew={onNew} />}
              </li>
            );
          })}
        </ul>
      )}
    </nav>
  );
}

/** A folder's or page's ⋯ button, there while the pointer or the keyboard is on its row, and the menu it opens. */
function RowMenu({ t, onNew }: { t: FloatTarget; onNew: (kind: NewKind, parent: FloatTarget) => void }) {
  const menu = useAnchoredToggle();
  const make = (kind: NewKind) => () => {
    menu.close();
    onNew(kind, t);
  };
  return (
    <>
      <button
        ref={menu.ref}
        type="button"
        className={`row-action cs-more${menu.open ? ' is-open' : ''}`}
        aria-label={`New inside ${t.title}`}
        aria-haspopup="menu"
        aria-expanded={menu.open}
        title="New page, canvas or workbook inside"
        onClick={menu.toggle}
      >
        <MoreHorizontal size={16} aria-hidden />
      </button>
      <Popover anchor={menu.anchor} open={menu.open} onClose={menu.close} menu className="menu" placement="right-start" label={`New inside ${t.title}`}>
        <MenuItem icon={<FilePlus2 size={16} />} onSelect={make('page')}>
          New page inside
        </MenuItem>
        <MenuItem icon={<Shapes size={16} />} onSelect={make('canvas')}>
          New canvas inside
        </MenuItem>
        <MenuItem icon={<Sheet size={16} />} onSelect={make('workbook')}>
          New workbook inside
        </MenuItem>
      </Popover>
    </>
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
