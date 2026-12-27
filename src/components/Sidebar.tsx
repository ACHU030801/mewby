import {
  Bell,
  ChevronRight,
  ChevronsLeft,
  Copy,
  FilePlus2,
  FolderPlus,
  Home,
  Library,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Shapes,
  Sheet,
  Sprout,
  Star,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent as RPointerEvent } from 'react';
import type { TabColor, TreeNode } from '../lib/api';
import { hrefOf, openNode, useRoute } from '../lib/router';
import { isOverdue, useNow, useReminders } from '../lib/reminders';
import { TAB_COLORS, ancestors, childrenOf, tabFor, useStore } from '../store';
import { CompanionPicker } from './CompanionPicker';
import { TabGlyph } from './Icons';
import { DocGlyph, holdsNothing, untitled } from './NodeGlyph';
import { MenuItem, MenuLabel, MenuSeparator, Popover, useAnchoredToggle } from './Popover';
import { MOD } from '../editor/Toolbar';

type DropZone = 'before' | 'after' | 'inside';
let dragging: TreeNode | null = null;

export function Sidebar() {
  const tree = useStore((s) => s.tree);
  const treeStatus = useStore((s) => s.treeStatus);
  const treeError = useStore((s) => s.treeError);
  const loadTree = useStore((s) => s.loadTree);
  const sidebar = useStore((s) => s.sidebar);
  const setSidebar = useStore((s) => s.setSidebar);
  const setSearchOpen = useStore((s) => s.setSearchOpen);
  const createNode = useStore((s) => s.createNode);
  const moveNode = useStore((s) => s.moveNode);
  const route = useRoute();
  const activeId = route.name === 'page' || route.name === 'canvas' || route.name === 'workbook' || route.name === 'folder' ? route.id : null;
  const [rootDrop, setRootDrop] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const routeIds = useMemo(() => new Set(activeId ? ancestors(tree, activeId).map((a) => a.id) : []), [tree, activeId]);
  const roots = childrenOf(tree, null);
  const starred = tree.filter((n) => n.starred).sort((a, b) => a.title.localeCompare(b.title));
  const recentIds = useStore((s) => s.recent);
  const recent = useMemo(() => {
    const byId = new Map(tree.map((n) => [n.id, n]));
    return recentIds
      .map((id) => byId.get(id))
      .filter((n): n is TreeNode => !!n && n.kind !== 'folder' && !n.starred && n.id !== activeId)
      .slice(0, 5);
  }, [tree, recentIds, activeId]);
  const contextFolder = activeId ? tabFor(tree, activeId) : null;

  useEffect(() => {
    const start = () => setIsDragging(true);
    const end = () => {
      setIsDragging(false);
      setRootDrop(false);
    };
    window.addEventListener('dragstart', start);
    window.addEventListener('dragend', end);
    window.addEventListener('drop', end);
    return () => {
      window.removeEventListener('dragstart', start);
      window.removeEventListener('dragend', end);
      window.removeEventListener('drop', end);
    };
  }, []);

  const startResize = (e: RPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebar.width;
    const move = (ev: PointerEvent) => setSidebar({ width: Math.max(220, Math.min(440, startW + ev.clientX - startX)) });
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.body.classList.remove('is-resizing');
    };
    document.body.classList.add('is-resizing');
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <aside className="sidebar" aria-label="Binder" style={{ ['--sb-width' as string]: `${sidebar.width}px` }}>
      <div className="sb-head">
        <div className="sb-brand">
          <CompanionPicker />
          <a href="#/" className="sb-name" aria-label="Mewby, home">
            Mewby
          </a>
        </div>
        <button
          type="button"
          className="sb-icon-btn"
          aria-label="Collapse sidebar"
          data-tip={`Collapse  ${MOD}\\`}
          onClick={() => setSidebar({ collapsed: true, mobileOpen: false })}
        >
          <ChevronsLeft size={18} />
        </button>
      </div>

      <button type="button" className="sb-search" onClick={() => setSearchOpen(true)}>
        <Search size={16} />
        <span>Search</span>
        <kbd>{MOD}K</kbd>
      </button>

      <div className="sb-scroll">
        <nav className="sb-nav">
          <a href="#/" className={`sb-link${route.name === 'home' ? ' is-active' : ''}`}>
            <Home size={17} />
            <span>Home</span>
          </a>
          <RemindersLink active={route.name === 'reminders'} />
          <a href="#/habits" className={`sb-link${route.name === 'habits' ? ' is-active' : ''}`} aria-current={route.name === 'habits' ? 'page' : undefined} onClick={() => setSidebar({ mobileOpen: false })}>
            <Sprout size={17} />
            <span>Habits</span>
          </a>
          <a href="#/context" className={`sb-link${route.name === 'context' ? ' is-active' : ''}`} aria-current={route.name === 'context' ? 'page' : undefined} onClick={() => setSidebar({ mobileOpen: false })}>
            <Library size={17} />
            <span>Context</span>
          </a>
          <button type="button" className="sb-link" onClick={() => createNode('page', contextFolder?.id ?? null)}>
            <FilePlus2 size={17} />
            <span>New page</span>
            {contextFolder && <span className="sb-link-meta">in {contextFolder.title || 'Untitled'}</span>}
          </button>
          <button type="button" className="sb-link" onClick={() => createNode('canvas', contextFolder?.id ?? null)}>
            <Shapes size={17} />
            <span>New canvas</span>
            {contextFolder && <span className="sb-link-meta">in {contextFolder.title || 'Untitled'}</span>}
          </button>
          <button type="button" className="sb-link" onClick={() => createNode('workbook', contextFolder?.id ?? null)}>
            <Sheet size={17} />
            <span>New workbook</span>
            {contextFolder && <span className="sb-link-meta">in {contextFolder.title || 'Untitled'}</span>}
          </button>
        </nav>

        {starred.length > 0 && <FlatSection id="starred" title="Starred" nodes={starred} activeId={activeId} />}
        {recent.length > 0 && <FlatSection id="recent" title="Recent" nodes={recent} activeId={activeId} />}

        <section className="sb-section sb-binder">
          <div className="sb-section-head">
            <h3 className="sb-section-title">Binder</h3>
            <button type="button" className="sb-icon-btn is-small" aria-label="New folder" data-tip="New folder" onClick={() => createNode('folder', null, { open: true, rename: true })}>
              <FolderPlus size={16} />
            </button>
          </div>

          {treeStatus === 'loading' && (
            <div className="tree-skeleton" aria-busy="true">
              <span />
              <span />
              <span />
            </div>
          )}
          {treeStatus === 'error' && (
            <div className="sb-error">
              <p>{treeError}</p>
              <button type="button" className="btn btn-small btn-secondary" onClick={loadTree}>
                Try again
              </button>
            </div>
          )}
          {treeStatus === 'ready' && roots.length === 0 && (
            <div className="sb-empty">
              <p>Your binder is empty.</p>
              <button type="button" className="btn btn-small btn-secondary" onClick={() => createNode('folder', null, { rename: true })}>
                <FolderPlus size={15} /> Create a folder
              </button>
            </div>
          )}

          <div className="tree" role="tree" aria-label="Folders and pages">
            {roots.map((n) => (
              <TreeItem key={n.id} node={n} depth={0} activeId={activeId} routeIds={routeIds} color={n.kind === 'folder' ? (n.color ?? 'slate') : 'slate'} />
            ))}
          </div>

          {isDragging && (
            <div
              className={`root-drop${rootDrop ? ' is-over' : ''}`}
              onDragOver={(e) => {
                if (!dragging) return;
                e.preventDefault();
                setRootDrop(true);
              }}
              onDragLeave={() => setRootDrop(false)}
              onDrop={(e) => {
                e.preventDefault();
                if (!dragging) return;
                const max = Math.max(0, ...childrenOf(tree, null).map((n) => n.position));
                moveNode(dragging.id, null, max + 1);
                dragging = null;
              }}
            >
              Move to the top level
            </div>
          )}
        </section>
      </div>

      <div className="sb-foot">
        <a href="#/trash" className={`sb-link${route.name === 'trash' ? ' is-active' : ''}`}>
          <Trash2 size={17} />
          <span>Trash</span>
        </a>
      </div>
      <div className="sb-resizer" onPointerDown={startResize} role="separator" aria-orientation="vertical" aria-label="Resize sidebar" />
    </aside>
  );
}

/* ---------------- flat sections (Starred, Recent) ---------------- */

const SECTION_KEY = 'tabs.sections';
function readClosed(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(SECTION_KEY) ?? '{}');
  } catch {
    return {};
  }
}

/** Reminders, with how many are overdue. */
/**
 * Reminders: opens the panel on the right (or, on the Reminders page, takes you to its composer). While any are
 * overdue it counts them, and its bell rings when one comes due.
 */
function RemindersLink({ active }: { active: boolean }) {
  const { reminders } = useReminders();
  const now = useNow();
  const open = useStore((s) => s.remindersOpen);
  const setOpen = useStore((s) => s.setRemindersOpen);
  const callComposer = useStore((s) => s.callComposer);
  const setSidebar = useStore((s) => s.setSidebar);
  const cheers = useStore((s) => s.cheers);
  const overdue = reminders?.filter((r) => isOverdue(r, now)).length ?? 0;
  const onClick = () => {
    if (window.matchMedia('(max-width: 900px)').matches) setSidebar({ mobileOpen: false });
    if (active) return callComposer();
    setOpen(!open);
    if (!open) callComposer();
  };
  return (
    <button
      type="button"
      className={`sb-link${active || open ? ' is-active' : ''}`}
      aria-expanded={active ? undefined : open}
      aria-controls={active ? undefined : 'reminders-panel'}
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
    >
      <span key={cheers} className={`sb-bell${cheers ? ' is-ringing' : ''}`}>
        <Bell size={17} />
      </span>
      <span>Reminders</span>
      {overdue > 0 && (
        <span className="sb-link-count is-alert" aria-label={`${overdue} overdue`}>
          {overdue}
        </span>
      )}
    </button>
  );
}

function FlatSection({ id, title, nodes, activeId }: { id: string; title: string; nodes: TreeNode[]; activeId: string | null }) {
  const tree = useStore((s) => s.tree);
  const [open, setOpen] = useState(() => !readClosed()[id]);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    localStorage.setItem(SECTION_KEY, JSON.stringify({ ...readClosed(), [id]: !next }));
  };
  return (
    <section className="sb-section">
      <h3 className="sb-section-heading">
        <button type="button" className="sb-section-toggle" aria-expanded={open} onClick={toggle}>
          <span className="sb-section-title">{title}</span>
          <ChevronRight size={13} strokeWidth={2.2} className={open ? 'is-open' : undefined} />
        </button>
      </h3>
      {open && (
        <ul className="sb-flat">
          {nodes.map((n) => {
            const c = n.kind === 'folder' ? (n.color ?? 'slate') : (tabFor(tree, n.id)?.color ?? 'slate');
            return (
              <li key={n.id}>
                <a
                  href={hrefOf(n)}
                  className={`sb-row${activeId === n.id ? ' is-current' : ''}`}
                  aria-current={activeId === n.id ? 'page' : undefined}
                  style={{ ['--tab' as string]: `var(--tab-${c})` }}
                  onClick={() => useStore.getState().setSidebar({ mobileOpen: false })}
                >
                  <span className="row-glyph">
                    {n.kind === 'folder' ? <TabGlyph /> : <DocGlyph node={n} />}
                  </span>
                  <span className="row-label">{n.title || untitled(n.kind)}</span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ---------------- tree item ---------------- */

function TreeItem({
  node,
  depth,
  activeId,
  routeIds,
  color,
}: {
  node: TreeNode;
  depth: number;
  activeId: string | null;
  routeIds: Set<string>;
  color: TabColor;
}) {
  const tree = useStore((s) => s.tree);
  const expanded = useStore((s) => !!s.expanded[node.id]);
  const setExpanded = useStore((s) => s.setExpanded);
  const renamingId = useStore((s) => s.renamingId);
  const setRenaming = useStore((s) => s.setRenaming);
  const renameNode = useStore((s) => s.renameNode);
  const createNode = useStore((s) => s.createNode);
  const moveNode = useStore((s) => s.moveNode);
  const [drop, setDrop] = useState<DropZone | null>(null);
  const kids = childrenOf(tree, node.id);
  const isActive = activeId === node.id;
  const onRoute = routeIds.has(node.id);
  const myColor: TabColor = node.kind === 'folder' && node.color ? node.color : color;
  const hasKids = kids.length > 0;
  const renaming = renamingId === node.id;

  const zoneFor = (e: DragEvent<HTMLElement>): DropZone | null => {
    if (!dragging || dragging.id === node.id) return null;
    if (ancestors(tree, node.id).some((a) => a.id === dragging!.id)) return null;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = (e.clientY - rect.top) / rect.height;
    // Folders hold anything; a page holds pages, canvases and workbooks; a canvas or a workbook holds nothing.
    const canNest = node.kind === 'folder' || (node.kind === 'page' && dragging.kind !== 'folder');
    if (y < 0.28) return 'before';
    if (y > 0.72) return expanded && hasKids && canNest ? 'inside' : 'after';
    return canNest ? 'inside' : y < 0.5 ? 'before' : 'after';
  };

  const onDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const zone = zoneFor(e);
    setDrop(null);
    const dragged = dragging;
    dragging = null;
    if (!zone || !dragged) return;
    if (zone === 'inside') {
      const max = Math.max(0, ...childrenOf(tree, node.id).map((n) => n.position));
      moveNode(dragged.id, node.id, max + 1);
      return;
    }
    const parentId = node.parentId;
    const parent = parentId ? tree.find((n) => n.id === parentId) : null;
    if (dragged.kind === 'folder' && parent?.kind === 'page') return;
    const siblings = childrenOf(tree, parentId).filter((n) => n.id !== dragged.id);
    const i = siblings.findIndex((n) => n.id === node.id);
    const neighbour = zone === 'before' ? siblings[i - 1] : siblings[i + 1];
    const position = neighbour
      ? (neighbour.position + node.position) / 2
      : zone === 'before'
        ? node.position - 1
        : node.position + 1;
    moveNode(dragged.id, parentId, position);
  };

  return (
    <div
      className={`tree-node${onRoute ? ' on-route' : ''}`}
      role="treeitem"
      aria-expanded={hasKids || node.kind === 'folder' ? expanded : undefined}
      aria-selected={isActive}
      style={{ ['--tab' as string]: `var(--tab-${myColor})`, ['--depth' as string]: depth }}
    >
      <div
        className={`sb-row tree-row${isActive ? ' is-active' : ''}${drop ? ` drop-${drop}` : ''}`}
        draggable={!renaming}
        onDragStart={(e) => {
          dragging = node;
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', node.title || 'Untitled');
        }}
        onDragOver={(e) => {
          const zone = zoneFor(e);
          if (!zone) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (zone !== drop) setDrop(zone);
        }}
        onDragLeave={() => setDrop(null)}
        onDrop={onDrop}
      >
        <button
          type="button"
          className={`row-caret${expanded ? ' is-open' : ''}${!hasKids ? ' is-empty' : ''}`}
          aria-label={expanded ? 'Collapse' : 'Expand'}
          tabIndex={-1}
          onClick={() => setExpanded(node.id, !expanded)}
        >
          <ChevronRight size={14} strokeWidth={2.2} />
        </button>
        {renaming ? (
          <RenameInput
            initial={node.title}
            onDone={(value) => {
              setRenaming(null);
              if (value !== null && value !== node.title) renameNode(node.id, value);
            }}
          />
        ) : (
          <a
            href={hrefOf(node)}
            className="row-link"
            onClick={(e) => {
              e.preventDefault();
              openNode(node);
              if (node.kind === 'folder' && !expanded) setExpanded(node.id, true);
              useStore.getState().setSidebar({ mobileOpen: false });
            }}
            onDoubleClick={() => setRenaming(node.id)}
            onKeyDown={(e) => {
              if (e.key === 'F2') setRenaming(node.id);
              if (e.key === 'ArrowRight' && !expanded) setExpanded(node.id, true);
              if (e.key === 'ArrowLeft' && expanded) setExpanded(node.id, false);
            }}
          >
            <span className="row-glyph">
              {node.kind === 'folder' ? <TabGlyph open={expanded} /> : <DocGlyph node={node} />}
            </span>
            <span className="row-label">{node.title || untitled(node.kind)}</span>
          </a>
        )}
        {!renaming && (
          <span className="row-actions">
            <ItemMenu node={node} />
            {!holdsNothing(node) && (
              <button
                type="button"
                className="row-action"
                aria-label={`New page in ${node.title || 'Untitled'}`}
                data-tip="New page inside"
                onClick={() => createNode('page', node.id)}
              >
                <Plus size={15} />
              </button>
            )}
          </span>
        )}
      </div>
      {expanded && (
        <div className="tree-children" role="group">
          {hasKids ? (
            kids.map((k) => <TreeItem key={k.id} node={k} depth={depth + 1} activeId={activeId} routeIds={routeIds} color={myColor} />)
          ) : (
            <div className="tree-empty">{node.kind === 'folder' ? 'No pages yet' : 'No pages inside'}</div>
          )}
        </div>
      )}
    </div>
  );
}

function RenameInput({ initial, onDone }: { initial: string; onDone: (value: string | null) => void }) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const finish = (v: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(v === null ? null : v.trim());
  };
  return (
    <input
      ref={ref}
      className="rename-input"
      value={value}
      aria-label="Name"
      placeholder="Name"
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => finish(value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(value);
        if (e.key === 'Escape') finish(null);
      }}
    />
  );
}

function ItemMenu({ node }: { node: TreeNode }) {
  const menu = useAnchoredToggle();
  const createNode = useStore((s) => s.createNode);
  const setRenaming = useStore((s) => s.setRenaming);
  const toggleStar = useStore((s) => s.toggleStar);
  const duplicate = useStore((s) => s.duplicate);
  const trashNode = useStore((s) => s.trashNode);
  const setColor = useStore((s) => s.setColor);
  const act = (fn: () => void) => () => {
    menu.close();
    fn();
  };

  return (
    <>
      <button
        ref={menu.ref}
        type="button"
        className={`row-action${menu.open ? ' is-open' : ''}`}
        aria-label={`Actions for ${node.title || 'Untitled'}`}
        aria-haspopup="menu"
        aria-expanded={menu.open}
        data-tip="More actions"
        onClick={menu.toggle}
      >
        <MoreHorizontal size={16} />
      </button>
      <Popover anchor={menu.anchor} open={menu.open} onClose={menu.close} menu className="menu" placement="right-start" label="Item actions">
        {!holdsNothing(node) && (
          <>
            <MenuItem icon={<FilePlus2 size={16} />} onSelect={act(() => createNode('page', node.id))}>
              New page inside
            </MenuItem>
            <MenuItem icon={<Shapes size={16} />} onSelect={act(() => createNode('canvas', node.id))}>
              New canvas inside
            </MenuItem>
            <MenuItem icon={<Sheet size={16} />} onSelect={act(() => createNode('workbook', node.id))}>
              New workbook inside
            </MenuItem>
          </>
        )}
        {node.kind === 'folder' && (
          <MenuItem icon={<FolderPlus size={16} />} onSelect={act(() => createNode('folder', node.id, { rename: true, open: false }))}>
            New folder inside
          </MenuItem>
        )}
        {!holdsNothing(node) && <MenuSeparator />}
        <MenuItem icon={<Pencil size={16} />} hint="F2" onSelect={act(() => setRenaming(node.id))}>
          Rename
        </MenuItem>
        <MenuItem icon={<Star size={16} />} onSelect={act(() => toggleStar(node.id))}>
          {node.starred ? 'Unstar' : 'Star'}
        </MenuItem>
        {node.kind !== 'folder' && (
          <MenuItem icon={<Copy size={16} />} onSelect={act(() => duplicate(node.id))}>
            Duplicate
          </MenuItem>
        )}
        {node.kind === 'folder' && (
          <>
            <MenuSeparator />
            <MenuLabel>Tab colour</MenuLabel>
            <div className="menu-swatches" role="radiogroup" aria-label="Tab colour">
              {TAB_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  role="radio"
                  aria-checked={node.color === c.key}
                  aria-label={c.label}
                  data-tip={c.label}
                  className={`tab-swatch${node.color === c.key ? ' is-current' : ''}`}
                  style={{ ['--tab' as string]: `var(--tab-${c.key})` }}
                  onClick={() => setColor(node.id, c.key)}
                />
              ))}
            </div>
          </>
        )}
        <MenuSeparator />
        <MenuItem icon={<Trash2 size={16} />} danger onSelect={act(() => trashNode(node.id))}>
          Move to Trash
        </MenuItem>
      </Popover>
    </>
  );
}
