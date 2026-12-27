import { ArchiveRestore, FilePlus2, FolderPlus, Shapes, Sheet, Star, Trash2, AlertCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, type TreeNode } from '../lib/api';
import { hrefOf, navigate, openNode } from '../lib/router';
import { TAB_COLORS, ancestors, childrenOf, relativeTime, tabFor, useStore } from '../store';
import { TabGlyph } from './Icons';
import { DocGlyph, isDoc, untitled } from './NodeGlyph';

/* ---------------- shared row ---------------- */

/** `edited`: say the time is when the page was last edited, in a list ordered by something else. */
function NodeRow({ node, showPath, edited }: { node: TreeNode; showPath?: boolean; edited?: boolean }) {
  const tree = useStore((s) => s.tree);
  const color = node.kind === 'folder' ? (node.color ?? 'slate') : (tabFor(tree, node.id)?.color ?? 'slate');
  const path = showPath ? ancestors(tree, node.id) : [];
  const count = childrenOf(tree, node.id).length;
  return (
    <li>
      <a
        href={hrefOf(node)}
        className="list-row"
        style={{ ['--tab' as string]: `var(--tab-${color})` }}
        onClick={(e) => {
          e.preventDefault();
          openNode(node);
        }}
      >
        <span className="list-glyph">
          {node.kind === 'folder' ? <TabGlyph /> : <DocGlyph node={node} size={17} />}
        </span>
        <span className="list-main">
          <span className="list-title">{node.title || untitled(node.kind)}</span>
          {showPath && path.length > 0 && (
            <span className="list-path">
              <span className="list-path-tab" aria-hidden />
              {path.map((p) => p.title || 'Untitled').join(' / ')}
            </span>
          )}
        </span>
        <span className="list-meta">
          {count > 0 && <span>{count} inside</span>}
          <span>{edited ? `Edited ${relativeTime(node.updatedAt)}` : relativeTime(node.updatedAt)}</span>
        </span>
      </a>
    </li>
  );
}

/* ---------------- home ---------------- */

export function HomeView() {
  const tree = useStore((s) => s.tree);
  const recentIds = useStore((s) => s.recent);
  const treeStatus = useStore((s) => s.treeStatus);
  const createNode = useStore((s) => s.createNode);
  const byId = new Map(tree.map((n) => [n.id, n]));
  const visited = recentIds.map((id) => byId.get(id)).filter((n): n is TreeNode => !!n && isDoc(n));
  const edited = tree
    .filter(isDoc)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 8);
  const starred = tree.filter((n) => n.starred);
  const folders = childrenOf(tree, null).filter((n) => n.kind === 'folder');
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="view-scroll">
      <div className="home">
        <header className="home-head">
          <h1>{greeting}</h1>
          <p>
            {homeCount(tree)} across {folders.length} folders
          </p>
          <div className="home-actions">
            <button type="button" className="btn btn-primary" onClick={() => createNode('page', null)}>
              <FilePlus2 size={16} /> New page
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => createNode('canvas', null)}>
              <Shapes size={16} /> New canvas
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => createNode('workbook', null)}>
              <Sheet size={16} /> New workbook
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => createNode('folder', null, { rename: true })}>
              <FolderPlus size={16} /> New folder
            </button>
          </div>
        </header>

        {folders.length > 0 && (
          <section className="home-section">
            <h2>Folders</h2>
            <div className="divider-strip">
              {folders.map((f) => {
                const pages = pagesIn(tree, f.id);
                const latest = [...pages].sort((x, y) => y.updatedAt - x.updatedAt).slice(0, 3);
                return (
                  <div key={f.id} className="divider-card" style={{ ['--tab' as string]: `var(--tab-${f.color ?? 'slate'})` }}>
                    <a href={`#/f/${f.id}`} className="divider-card-tab">
                      <TabGlyph />
                      <span>{f.title || 'Untitled folder'}</span>
                    </a>
                    <div className="divider-card-body">
                      {latest.length ? (
                        <ul className="divider-pages">
                          {latest.map((n) => (
                            <li key={n.id}>
                              <a
                                href={hrefOf(n)}
                                className="divider-page"
                                onClick={(e) => {
                                  e.preventDefault();
                                  openNode(n);
                                }}
                              >
                                <span className="divider-page-glyph">
                                  <DocGlyph node={n} size={15} />
                                </span>
                                <span className="divider-page-title">{n.title || untitled(n.kind)}</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="divider-empty">No pages yet</p>
                      )}
                      <a href={`#/f/${f.id}`} className="divider-card-foot">
                        <span>
                          {pages.length} {pages.length === 1 ? 'item' : 'items'}
                        </span>
                        {latest[0] && <span>{relativeTime(latest[0].updatedAt)}</span>}
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {treeStatus === 'ready' && (
          <div className="home-columns">
            <section className="home-section">
              <h2>Recently edited</h2>
              {edited.length ? (
                <ul className="list">
                  {edited.map((n) => (
                    <NodeRow key={n.id} node={n} showPath />
                  ))}
                </ul>
              ) : (
                <p className="muted">Nothing yet. Create a page to get started.</p>
              )}
            </section>
            <section className="home-section">
              <h2>{starred.length ? 'Starred' : 'Recently opened'}</h2>
              {starred.length ? (
                <ul className="list">
                  {starred.map((n) => (
                    <NodeRow key={n.id} node={n} showPath />
                  ))}
                </ul>
              ) : visited.length ? (
                <ul className="list">
                  {visited.slice(0, 8).map((n) => (
                    <NodeRow key={n.id} node={n} showPath edited />
                  ))}
                </ul>
              ) : (
                <p className="muted">
                  <Star size={14} /> Star a page from its top bar to pin it here.
                </p>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

/** The pages, canvases and workbooks under a folder, at any depth. */
function pagesIn(tree: TreeNode[], id: string): TreeNode[] {
  return childrenOf(tree, id).flatMap((n) => (isDoc(n) ? [n, ...pagesIn(tree, n.id)] : pagesIn(tree, n.id)));
}

/** "12 pages, 3 canvases and 2 workbooks", leaving out a kind there are none of. */
function homeCount(tree: TreeNode[]): string {
  const count = (kind: TreeNode['kind'], one: string, many: string) => {
    const n = tree.filter((x) => x.kind === kind).length;
    return `${n} ${n === 1 ? one : many}`;
  };
  const parts = [count('page', 'page', 'pages')];
  if (tree.some((n) => n.kind === 'canvas')) parts.push(count('canvas', 'canvas', 'canvases'));
  if (tree.some((n) => n.kind === 'workbook')) parts.push(count('workbook', 'workbook', 'workbooks'));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
}

/* ---------------- folder ---------------- */

export function FolderView({ id }: { id: string }) {
  const tree = useStore((s) => s.tree);
  const treeStatus = useStore((s) => s.treeStatus);
  const folder = tree.find((n) => n.id === id);
  const renameNode = useStore((s) => s.renameNode);
  const setColor = useStore((s) => s.setColor);
  const createNode = useStore((s) => s.createNode);
  const revealPath = useStore((s) => s.revealPath);
  const renamingId = useStore((s) => s.renamingId);
  const setRenaming = useStore((s) => s.setRenaming);
  const [title, setTitle] = useState(folder?.title ?? '');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => setTitle(folder?.title ?? ''), [folder?.id, folder?.title]);
  useEffect(() => {
    if (treeStatus === 'ready') revealPath(id);
  }, [id, treeStatus, revealPath]);
  useEffect(() => {
    if (renamingId === id) {
      inputRef.current?.focus();
      setRenaming(null);
    }
  }, [renamingId, id, setRenaming]);

  if (treeStatus !== 'ready') return <div className="view-scroll" />;
  if (!folder) {
    return (
      <div className="view-message">
        <AlertCircle size={28} strokeWidth={1.5} />
        <h2>This folder no longer exists</h2>
        <p>It may have been moved to Trash.</p>
        <button className="btn btn-primary" onClick={() => navigate({ name: 'home' })}>
          Go home
        </button>
      </div>
    );
  }

  const kids = childrenOf(tree, id);
  const color = folder.color ?? 'slate';
  const commit = () => {
    const v = title.trim();
    if (v !== folder.title) renameNode(id, v);
  };

  return (
    <div className="view-scroll">
      <div className="folder-view" style={{ ['--tab' as string]: `var(--tab-${color})` }}>
        <div className="sheet-wrap">
          <article className="sheet folder-sheet">
            <div className="folder-head">
              <span className="folder-glyph">
                <TabGlyph open />
              </span>
              <input
                ref={inputRef}
                className="page-title"
                value={title}
                placeholder="Name this folder"
                aria-label="Folder name"
                onChange={(e) => setTitle(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget.blur(), undefined)}
              />
              <div className="folder-controls">
                <div className="tab-picker" role="radiogroup" aria-label="Tab colour">
                  {TAB_COLORS.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      role="radio"
                      aria-checked={color === c.key}
                      aria-label={c.label}
                      data-tip={c.label}
                      className={`tab-swatch${color === c.key ? ' is-current' : ''}`}
                      style={{ ['--tab' as string]: `var(--tab-${c.key})` }}
                      onClick={() => setColor(id, c.key)}
                    />
                  ))}
                </div>
                <span className="folder-actions">
                  <button type="button" className="btn btn-secondary" onClick={() => createNode('folder', id, { rename: true, open: false })}>
                    <FolderPlus size={16} /> Folder
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => createNode('canvas', id)}>
                    <Shapes size={16} /> Canvas
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => createNode('workbook', id)}>
                    <Sheet size={16} /> Workbook
                  </button>
                  <button type="button" className="btn btn-primary" onClick={() => createNode('page', id)}>
                    <FilePlus2 size={16} /> New page
                  </button>
                </span>
              </div>
            </div>
            {kids.length ? (
              <ul className="list">
                {kids.map((n) => (
                  <NodeRow key={n.id} node={n} />
                ))}
              </ul>
            ) : (
              <div className="empty-state">
                <TabGlyph />
                <h2>This folder is empty</h2>
                <p>Pages, canvases and workbooks you create here are filed under {folder.title || 'this folder'}.</p>
                <div className="empty-state-actions">
                  <button type="button" className="btn btn-primary" onClick={() => createNode('page', id)}>
                    <FilePlus2 size={16} /> Create the first page
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => createNode('canvas', id)}>
                    <Shapes size={16} /> Start a canvas
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => createNode('workbook', id)}>
                    <Sheet size={16} /> Start a workbook
                  </button>
                </div>
              </div>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}

/* ---------------- trash ---------------- */

export function TrashView() {
  const [items, setItems] = useState<TreeNode[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const loadTree = useStore((s) => s.loadTree);
  const toast = useStore((s) => s.toast);

  const load = () =>
    api
      .listTrash()
      .then((t) => {
        setItems(t);
        setError(null);
      })
      .catch((e) => setError((e as Error).message));
  useEffect(() => {
    load();
  }, []);

  const restore = async (n: TreeNode) => {
    try {
      await api.restore(n.id);
      await Promise.all([load(), loadTree()]);
      toast({ message: `Restored “${n.title || 'Untitled'}”`, action: { label: 'Open', run: () => openNode(n) } });
    } catch (e) {
      toast({ message: (e as Error).message, tone: 'error' });
    }
  };
  const remove = async (n: TreeNode) => {
    try {
      await api.deleteForever(n.id);
      await load();
    } catch (e) {
      toast({ message: (e as Error).message, tone: 'error' });
    }
  };

  return (
    <div className="view-scroll">
      <div className="trash">
        <header className="trash-head">
          <div>
            <h1>Trash</h1>
            <p className="muted">Pages and folders stay here until you delete them for good.</p>
          </div>
          {!!items?.length &&
            (confirmEmpty ? (
              <span className="confirm-inline" role="alert">
                Delete {items.length} item{items.length === 1 ? '' : 's'} forever?
                <button type="button" className="btn btn-quiet" onClick={() => setConfirmEmpty(false)}>
                  Keep
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={async () => {
                    await api.emptyTrash();
                    setConfirmEmpty(false);
                    load();
                  }}
                >
                  Delete forever
                </button>
              </span>
            ) : (
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmEmpty(true)}>
                <Trash2 size={16} /> Empty Trash
              </button>
            ))}
        </header>
        {error && <p className="error-text">{error}</p>}
        {items && items.length === 0 && (
          <div className="empty-state">
            <Trash2 size={28} strokeWidth={1.25} />
            <h2>Trash is empty</h2>
            <p>Anything you delete lands here first, so you can change your mind.</p>
          </div>
        )}
        {!!items?.length && (
          <ul className="list trash-list">
            {items.map((n) => (
              <li key={n.id} className="list-row is-static">
                <span className="list-glyph">{n.kind === 'folder' ? <TabGlyph /> : <DocGlyph node={n} size={17} />}</span>
                <span className="list-main">
                  <span className="list-title">{n.title || 'Untitled'}</span>
                  <span className="list-path">Deleted {relativeTime(n.deletedAt ?? n.updatedAt)}</span>
                </span>
                <span className="list-actions">
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => restore(n)}>
                    <ArchiveRestore size={15} /> Restore
                  </button>
                  <button type="button" className="btn btn-quiet btn-small is-danger-text" onClick={() => remove(n)}>
                    Delete forever
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
