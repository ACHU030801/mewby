import { AlertCircle, ChevronRight, Copy, Link as LinkIcon, MoreHorizontal, Shapes, Star, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import CanvasBoard, { CanvasConflict, type CanvasBoardHandle, type CanvasIO } from '../canvas/CanvasBoard';
import { handedOver, received } from '../canvas/diagram';
import { ApiError, api, type FullNode } from '../lib/api';
import { navigate } from '../lib/router';
import { ancestors, colorOf, useStore } from '../store';
import { SaveIndicator } from './PageView';
import { MenuItem, MenuSeparator, Popover, useAnchoredToggle } from './Popover';

export default function CanvasView({ id }: { id: string }) {
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'trashed' | 'error'; node?: FullNode; error?: string }>({ status: 'loading' });
  const pushRecent = useStore((s) => s.pushRecent);
  const revealPath = useStore((s) => s.revealPath);
  const treeReady = useStore((s) => s.treeStatus === 'ready');

  const load = useCallback(() => {
    setState({ status: 'loading' });
    api
      .get(id)
      .then((node) => {
        // An old link to a page that isn't a canvas: open it as what it is.
        if (node.kind !== 'canvas') return navigate(node.kind === 'folder' ? { name: 'folder', id } : { name: 'page', id }, true);
        setState({ status: 'ready', node });
        pushRecent(id);
      })
      .catch((err) =>
        setState(err instanceof ApiError && err.status === 410 ? { status: 'trashed' } : { status: 'error', error: (err as Error).message }),
      );
  }, [id, pushRecent]);

  useEffect(load, [load]);
  useEffect(() => {
    if (treeReady) revealPath(id);
  }, [id, treeReady, revealPath]);

  if (state.status === 'error') {
    return (
      <div className="view-message">
        <AlertCircle size={28} strokeWidth={1.5} />
        <h2>We couldn’t open this canvas</h2>
        <p>{state.error}</p>
        <div className="view-message-actions">
          <button className="btn btn-primary" onClick={load}>
            Try again
          </button>
          <button className="btn btn-quiet" onClick={() => navigate({ name: 'home' })}>
            Go home
          </button>
        </div>
      </div>
    );
  }
  if (state.status === 'trashed') {
    const restore = async () => {
      try {
        await api.restore(id);
        await useStore.getState().loadTree();
        load();
      } catch (err) {
        setState({ status: 'error', error: (err as Error).message });
      }
    };
    return (
      <div className="view-message">
        <Trash2 size={28} strokeWidth={1.5} />
        <h2>This canvas is in Trash</h2>
        <p>It was moved to Trash. Restore it to keep drawing on it.</p>
        <div className="view-message-actions">
          <button className="btn btn-primary" onClick={restore}>
            Restore canvas
          </button>
          <button className="btn btn-quiet" onClick={() => navigate({ name: 'trash' })}>
            Open Trash
          </button>
        </div>
      </div>
    );
  }
  if (state.status === 'loading' || !state.node) return <CanvasSkeleton />;
  return <CanvasEditor key={id} node={state.node} />;
}

function CanvasSkeleton() {
  return (
    <div className="canvas-shell is-loading" aria-busy="true" aria-label="Loading canvas">
      <div className="chrome">
        <div className="canvas-bar" />
      </div>
      <div className="canvas-stage" />
    </div>
  );
}

/* ---------------- the editor ---------------- */

/** The binder's way to the stored canvas, for the board. */
function binderIO(id: string): CanvasIO {
  return {
    save: async (body, opts) => {
      try {
        const saved = await api.update(id, body, opts);
        useStore.getState().patchLocal(id, { updatedAt: saved.updatedAt });
        return { version: saved.version, title: saved.title };
      } catch (err) {
        const theirs = err instanceof ApiError && err.status === 409 ? (err.body as { node?: FullNode } | null)?.node : null;
        if (theirs && typeof theirs.version === 'string') throw new CanvasConflict(theirs);
        throw err;
      }
    },
    version: async () => (await api.version(id)).version,
    get: () => api.get(id),
    upload: async (image) => (await api.upload(new File([image], 'canvas-image', { type: image.type }))).url,
    image: async (url) => {
      const res = await fetch(url);
      return res.ok ? res.blob() : null;
    },
  };
}

function CanvasEditor({ node }: { node: FullNode }) {
  const id = node.id;
  const patchLocal = useStore((s) => s.patchLocal);
  const setSaveState = useStore((s) => s.setSaveState);
  const toast = useStore((s) => s.toast);
  const board = useRef<CanvasBoardHandle>(null);
  const io = useMemo(() => binderIO(id), [id]);
  const [title, setTitle] = useState(node.title);
  // A diagram Claude drew from a page, for this canvas just made for it.
  const [seed] = useState(() => handedOver(id));

  const onTitle = (value: string) => {
    setTitle(value);
    patchLocal(id, { title: value });
    board.current?.rename(value);
  };

  return (
    <CanvasShell id={id} title={title} onTitle={onTitle}>
      <CanvasBoard
        ref={board}
        id={id}
        start={node}
        io={io}
        title={title}
        onSaveState={(state, err) => setSaveState(state, err?.message)}
        onError={(message) => toast({ message, tone: 'error' })}
        guardUnload
        seed={seed}
        onSeeded={() => received(id)}
      />
    </CanvasShell>
  );
}

/** The canvas's frame: folder path, title and actions above the stage. Without `onTitle` the title is read-only. */
function CanvasShell({ id, title, onTitle, children }: { id: string; title: string; onTitle?: (value: string) => void; children: ReactNode }) {
  const tree = useStore((s) => s.tree);
  const color = colorOf(tree, id);
  const path = ancestors(tree, id);
  return (
    <div className={`canvas-shell tab-${color}`} style={{ ['--tab' as string]: `var(--tab-${color})` }}>
      <div className="chrome">
        <div className="canvas-bar">
          <nav className="breadcrumbs canvas-crumbs" aria-label="Breadcrumb">
            {path.map((a) => (
              <span key={a.id} className="crumb-wrap">
                <a
                  href={a.kind === 'folder' ? `#/f/${a.id}` : `#/p/${a.id}`}
                  className={`crumb${a.kind === 'folder' ? ' is-folder' : ''}`}
                  style={a.kind === 'folder' ? { ['--crumb' as string]: `var(--tab-${a.color ?? 'slate'})` } : undefined}
                >
                  {a.kind === 'folder' ? <span className="crumb-tab" aria-hidden /> : a.icon ? <span className="crumb-icon">{a.icon}</span> : null}
                  {a.title || 'Untitled'}
                </a>
                <ChevronRight size={13} className="crumb-sep" aria-hidden />
              </span>
            ))}
          </nav>
          <Shapes size={17} className="canvas-title-icon" aria-hidden />
          <input
            className="canvas-title"
            value={title}
            readOnly={!onTitle}
            placeholder="Untitled canvas"
            aria-label="Canvas title"
            spellCheck={false}
            onChange={(e) => onTitle?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') {
                e.preventDefault();
                (e.target as HTMLInputElement).blur();
              }
            }}
          />
          <CanvasActions nodeId={id} />
        </div>
      </div>
      {children}
    </div>
  );
}

function CanvasActions({ nodeId }: { nodeId: string }) {
  const starred = useStore((s) => !!s.tree.find((n) => n.id === nodeId)?.starred);
  const toggleStar = useStore((s) => s.toggleStar);
  const trashNode = useStore((s) => s.trashNode);
  const duplicate = useStore((s) => s.duplicate);
  const toast = useStore((s) => s.toast);
  const more = useAnchoredToggle();

  return (
    <div className="page-actions">
      <SaveIndicator />
      <button
        type="button"
        className={`icon-btn${starred ? ' is-starred' : ''}`}
        aria-pressed={starred}
        aria-label={starred ? 'Unstar canvas' : 'Star canvas'}
        data-tip={starred ? 'Unstar' : 'Star'}
        onClick={() => toggleStar(nodeId)}
      >
        <Star size={17} fill={starred ? 'currentColor' : 'none'} />
      </button>
      <button ref={more.ref} type="button" className="icon-btn" aria-label="More actions" aria-haspopup="menu" aria-expanded={more.open} data-tip="More" onClick={more.toggle}>
        <MoreHorizontal size={18} />
      </button>
      <Popover anchor={more.anchor} open={more.open} onClose={more.close} menu className="menu" placement="bottom-end" label="Canvas actions">
        <MenuItem
          icon={<LinkIcon size={16} />}
          onSelect={() => {
            navigator.clipboard.writeText(location.href).then(() => toast({ message: 'Link copied' }));
            more.close();
          }}
        >
          Copy link
        </MenuItem>
        <MenuItem
          icon={<Copy size={16} />}
          onSelect={() => {
            more.close();
            duplicate(nodeId);
          }}
        >
          Duplicate
        </MenuItem>
        <MenuSeparator />
        <MenuItem
          icon={<Trash2 size={16} />}
          danger
          onSelect={() => {
            more.close();
            trashNode(nodeId);
          }}
        >
          Move to Trash
        </MenuItem>
      </Popover>
    </div>
  );
}
