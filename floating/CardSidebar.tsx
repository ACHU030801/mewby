import { ChevronRight, FilePlus2, FileText, FolderInput, MoreHorizontal, Pencil, Shapes, Sheet, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import { TabGlyph } from '../src/components/Icons';
import { MenuItem, MenuSeparator, Popover, useAnchoredToggle } from '../src/components/Popover';
import type { FloatTarget, MoveTo } from './bridge';

/** What a folder's or page's menu makes inside it. */
export type NewKind = 'page' | 'canvas' | 'workbook';

/** The sidebar's width, which the card grows by while it's open (desktop/main.mjs); floating.css draws it at this. */
export const SIDEBAR_WIDTH = 220;

// Which folders and pages are open, kept while the app runs, so closing and opening the sidebar finds them as left.
let remembered = new Set<string>();

/** A row dragged in the sidebar travels as this, so the note's editor never takes it as text. */
const ROW_TYPE = 'application/x-mewby-row';

type Zone = 'before' | 'after' | 'inside';

/** Folders hold anything; a page holds pages, canvases and workbooks; a canvas or a workbook holds nothing. */
const holds = (parent: FloatTarget | null, child: FloatTarget) =>
  !parent || parent.kind === 'folder' || (parent.kind === 'page' && child.kind !== 'folder');

/** Where `t` sits in the list, the end of all it holds, and what holds it. */
function placeOf(targets: FloatTarget[], id: string) {
  const at = targets.findIndex((t) => t.id === id);
  if (at < 0) return null;
  let end = at + 1;
  while (end < targets.length && targets[end].depth > targets[at].depth) end++;
  let parent: FloatTarget | null = null;
  for (let i = at - 1; i >= 0; i--) {
    if (targets[i].depth < targets[at].depth) {
      parent = targets[i];
      break;
    }
  }
  return { at, end, parent };
}

/**
 * The card's sidebar: the binder's folders, pages, canvases and workbooks, in binder order (Quick notes first, as on
 * the tab). A page, canvas or workbook opens in a tab, or brings its tab forward; a folder, or a page holding pages,
 * folds open and shut. What the tab showing holds is marked, and whatever holds it is opened, so it's in view.
 * Each row's ⋯ menu does what the binder's sidebar does: a new page, canvas or workbook inside a folder or page;
 * rename (F2 too); move somewhere else; move to Trash. Rows also move by dragging, before, after or into another.
 */
export function CardSidebar({
  targets,
  currentId,
  onOpen,
  onNew,
  onRename,
  onMove,
  onTrash,
}: {
  targets: FloatTarget[];
  /** The page, canvas or workbook in the tab showing, or the folder its note goes to. */
  currentId: string | null;
  onOpen: (t: FloatTarget) => void;
  /** Makes a new page, canvas or workbook inside `parent`, a folder or page, and opens it in a tab. */
  onNew: (kind: NewKind, parent: FloatTarget) => void;
  onRename: (t: FloatTarget, title: string) => void;
  onMove: (t: FloatTarget, to: MoveTo) => void;
  onTrash: (t: FloatTarget) => void;
}) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => withPathTo(remembered, targets, currentId));
  const [renaming, setRenaming] = useState<string | null>(null);
  const [moving, setMoving] = useState<{ t: FloatTarget; anchor: HTMLElement } | null>(null);
  const [dragging, setDragging] = useState<FloatTarget | null>(null);
  const [drop, setDrop] = useState<{ id: string | null; zone: Zone } | null>(null);
  const list = useRef<HTMLUListElement>(null);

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

  /** Back to the row's button once a rename is done, so the keyboard isn't left nowhere. */
  const refocus = (id: string) =>
    requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"] .cs-main`)?.focus());

  const finishRename = (t: FloatTarget, title: string | null) => {
    setRenaming(null);
    refocus(t.id);
    const next = title?.trim();
    if (next && next !== t.title) onRename(t, next);
  };

  /* dragging: as in the binder's sidebar, the top or bottom of a row puts it beside, the middle inside */
  const zoneFor = (e: DragEvent<HTMLElement>, t: FloatTarget, open: boolean, parent: boolean): Zone | null => {
    if (!dragging || dragging.id === t.id) return null;
    const from = placeOf(targets, dragging.id);
    const at = targets.findIndex((x) => x.id === t.id);
    if (!from || (at > from.at && at < from.end)) return null;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = (e.clientY - rect.top) / rect.height;
    const nest = holds(t, dragging) && t.kind !== 'canvas' && t.kind !== 'workbook';
    const beside = holds(placeOf(targets, t.id)?.parent ?? null, dragging);
    const zone: Zone | null =
      y < 0.28 ? 'before' : y > 0.72 ? (open && parent && nest ? 'inside' : 'after') : nest ? 'inside' : y < 0.5 ? 'before' : 'after';
    if (zone !== 'inside' && !beside) return nest ? 'inside' : null;
    return zone;
  };
  const endDrag = () => {
    setDragging(null);
    setDrop(null);
  };

  return (
    <nav id="card-sidebar" className={`card-sidebar${dragging ? ' is-dragging' : ''}`} aria-label="Binder">
      <p className="card-sidebar-head">Binder</p>
      {!targets.length ? (
        <p className="card-sidebar-empty">Folders and pages appear once Mewby is running.</p>
      ) : (
        <ul className="card-sidebar-list" ref={list}>
          {rows.map(({ t, parent, open }) => {
            const current = t.id === currentId;
            const folder = t.kind === 'folder';
            const editing = renaming === t.id;
            const dropZone = drop?.id === t.id ? drop.zone : null;
            return (
              <li
                key={t.id}
                data-row={t.id}
                className={`cs-row is-${t.kind}${current ? ' is-current' : ''}${dropZone ? ` drop-${dropZone}` : ''}${dragging?.id === t.id ? ' is-dragged' : ''}`}
                style={{ '--depth': t.depth, '--tab': `var(--tab-${t.color})` } as CSSProperties}
                draggable={!editing && !t.isNew}
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData(ROW_TYPE, t.id);
                  setDragging(t);
                }}
                onDragEnd={endDrag}
                onDragOver={(e) => {
                  const zone = zoneFor(e, t, open, parent);
                  if (!zone) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (drop?.id !== t.id || drop.zone !== zone) setDrop({ id: t.id, zone });
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null) && drop?.id === t.id) setDrop(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const zone = zoneFor(e, t, open, parent);
                  const dragged = dragging;
                  endDrag();
                  if (!zone || !dragged) return;
                  if (zone === 'inside') setExpanded((was) => new Set([...was, t.id]));
                  onMove(dragged, zone === 'inside' ? { into: t.id } : zone === 'before' ? { before: t.id } : { after: t.id });
                }}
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
                {editing ? (
                  <span className="cs-main is-editing">
                    <Glyph t={t} open={open} />
                    <RenameField initial={t.title} label={`Rename ${t.title}`} onDone={(title) => finishRename(t, title)} />
                  </span>
                ) : (
                  <button
                    type="button"
                    className="cs-main"
                    title={t.path ? `${t.path} / ${t.title}` : t.title}
                    aria-current={current ? 'page' : undefined}
                    aria-expanded={folder && parent ? open : undefined}
                    onClick={() => (folder ? parent && toggle(t.id) : onOpen(t))}
                    onKeyDown={(e) => {
                      if (e.key !== 'F2' || t.isNew) return;
                      e.preventDefault();
                      setRenaming(t.id);
                    }}
                  >
                    <Glyph t={t} open={open} />
                    <span className="cs-title">{t.title}</span>
                  </button>
                )}
                {!editing && (
                  <RowMenu
                    t={t}
                    onNew={onNew}
                    onRename={() => setRenaming(t.id)}
                    onMove={(anchor) => setMoving({ t, anchor })}
                    onTrash={() => onTrash(t)}
                  />
                )}
              </li>
            );
          })}
          {dragging && (
            <li
              className={`cs-root-drop${drop?.id === null ? ' is-over' : ''}`}
              onDragOver={(e) => {
                if (!dragging) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (drop?.id !== null) setDrop({ id: null, zone: 'inside' });
              }}
              onDragLeave={() => drop?.id === null && setDrop(null)}
              onDrop={(e) => {
                e.preventDefault();
                const dragged = dragging;
                endDrag();
                if (dragged) onMove(dragged, { into: null });
              }}
            >
              Move to the top level
            </li>
          )}
        </ul>
      )}
      {moving && (
        <MovePicker
          t={moving.t}
          anchor={moving.anchor}
          targets={targets}
          onClose={() => setMoving(null)}
          onPick={(to) => {
            setMoving(null);
            if (to.into) setExpanded((was) => new Set([...was, to.into!]));
            onMove(moving.t, to);
          }}
        />
      )}
    </nav>
  );
}

function Glyph({ t, open }: { t: FloatTarget; open: boolean }) {
  if (t.kind === 'folder') return <TabGlyph open={open} />;
  if (t.kind === 'canvas') return <Shapes size={15} strokeWidth={1.9} className="cs-glyph" aria-hidden />;
  if (t.kind === 'workbook') return <Sheet size={15} strokeWidth={1.9} className="cs-glyph" aria-hidden />;
  if (t.icon)
    return (
      <span className="cs-emoji" aria-hidden>
        {t.icon}
      </span>
    );
  return <FileText size={15} strokeWidth={1.9} className="cs-glyph" aria-hidden />;
}

/** The name, ready to type over: Enter or leaving it keeps it, Esc puts it back. */
function RenameField({ initial, label, onDone }: { initial: string; label: string; onDone: (title: string | null) => void }) {
  const [value, setValue] = useState(initial);
  const done = useRef(false);
  const finish = (v: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(v);
  };
  return (
    <input
      className="cs-rename"
      value={value}
      aria-label={label}
      maxLength={200}
      spellCheck={false}
      ref={(el) => {
        if (el && !el.dataset.placed) {
          el.dataset.placed = '1';
          el.focus();
          el.select();
        }
      }}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => finish(value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          finish(value);
        } else if (e.key === 'Escape') {
          // Taken here, so the card stays open.
          e.preventDefault();
          finish(null);
        }
      }}
    />
  );
}

/** A row's ⋯ button, there while the pointer or the keyboard is on its row, and the menu it opens. */
function RowMenu({
  t,
  onNew,
  onRename,
  onMove,
  onTrash,
}: {
  t: FloatTarget;
  onNew: (kind: NewKind, parent: FloatTarget) => void;
  onRename: () => void;
  onMove: (anchor: HTMLElement) => void;
  onTrash: () => void;
}) {
  const menu = useAnchoredToggle();
  const holder = t.kind === 'folder' || t.kind === 'page';
  // Quick notes before it's in the binder: only something new inside makes it.
  const kept = !t.isNew;
  const act = (fn: () => void) => () => {
    menu.close();
    fn();
  };
  return (
    <>
      <button
        ref={menu.ref}
        type="button"
        className={`row-action cs-more${menu.open ? ' is-open' : ''}`}
        aria-label={`Actions for ${t.title}`}
        aria-haspopup="menu"
        aria-expanded={menu.open}
        title="More actions"
        onClick={menu.toggle}
      >
        <MoreHorizontal size={16} aria-hidden />
      </button>
      <Popover anchor={menu.anchor} open={menu.open} onClose={menu.close} menu className="menu" placement="right-start" label={`Actions for ${t.title}`}>
        {holder && (
          <>
            <MenuItem icon={<FilePlus2 size={16} />} onSelect={act(() => onNew('page', t))}>
              New page inside
            </MenuItem>
            <MenuItem icon={<Shapes size={16} />} onSelect={act(() => onNew('canvas', t))}>
              New canvas inside
            </MenuItem>
            <MenuItem icon={<Sheet size={16} />} onSelect={act(() => onNew('workbook', t))}>
              New workbook inside
            </MenuItem>
          </>
        )}
        {holder && kept && <MenuSeparator />}
        {kept && (
          <>
            <MenuItem icon={<Pencil size={16} />} hint="F2" onSelect={act(onRename)}>
              Rename
            </MenuItem>
            {/* Beside the row, not the ⋯: that hides once the pointer leaves the row, and a hidden anchor has no place. */}
            <MenuItem icon={<FolderInput size={16} />} onSelect={act(() => menu.anchor && onMove(menu.anchor.closest<HTMLElement>('.cs-row') ?? menu.anchor))}>
              Move to…
            </MenuItem>
            <MenuSeparator />
            <MenuItem icon={<Trash2 size={16} />} danger onSelect={act(onTrash)}>
              Move to Trash
            </MenuItem>
          </>
        )}
      </Popover>
    </>
  );
}

/**
 * Move to…: the folders and pages `t` can go into, as the binder nests them (not itself or anything in it; not a
 * page, for a folder), with the top level first and a box to find one by name. What holds it now is marked.
 */
function MovePicker({
  t,
  anchor,
  targets,
  onClose,
  onPick,
}: {
  t: FloatTarget;
  anchor: HTMLElement;
  targets: FloatTarget[];
  onClose: () => void;
  onPick: (to: { into: string | null }) => void;
}) {
  const [query, setQuery] = useState('');
  const place = placeOf(targets, t.id);
  const here = place?.parent?.id ?? null;
  const q = query.trim().toLowerCase();
  const places = targets.filter((x, i) => {
    if (!place || (i >= place.at && i < place.end)) return false;
    if (x.kind === 'canvas' || x.kind === 'workbook' || x.isNew || !holds(x, t)) return false;
    return !q || x.title.toLowerCase().includes(q);
  });
  const top = !q || 'top level'.includes(q);
  return (
    <Popover anchor={anchor} open onClose={onClose} menu className="menu cs-move" placement="right-start" label={`Move ${t.title}`}>
      <p className="cs-move-head">Move “{t.title}” to</p>
      <input
        className="cs-move-find"
        value={query}
        placeholder="Find a folder or page"
        aria-label="Find a folder or page"
        data-autofocus
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          const first = top && here !== null ? null : places.find((x) => x.id !== here)?.id;
          if (first !== undefined) onPick({ into: first });
        }}
      />
      <div className="cs-move-list">
        {top && (
          <MenuItem icon={<FolderInput size={16} />} disabled={here === null} hint={here === null ? 'Here' : undefined} onSelect={() => onPick({ into: null })}>
            Top level
          </MenuItem>
        )}
        {places.map((x) => (
          <div key={x.id} className="cs-move-item" style={{ '--depth': q ? 0 : x.depth, '--tab': `var(--tab-${x.color})` } as CSSProperties}>
            <MenuItem icon={<Glyph t={x} open={false} />} disabled={x.id === here} hint={x.id === here ? 'Here' : undefined} onSelect={() => onPick({ into: x.id })}>
              {x.title}
            </MenuItem>
          </div>
        ))}
        {!top && !places.length && <p className="cs-move-none">Nothing called that can hold it.</p>}
      </div>
    </Popover>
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
