import { AlertCircle, ChevronRight, Copy, Download, FileUp, Link as LinkIcon, MoreHorizontal, Sheet, Star, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { ApiError, api, type FullNode } from '../lib/api';
import { navigate, routeFor } from '../lib/router';
import { ancestors, colorOf, useStore } from '../store';
import WorkbookBoard, { WorkbookConflict, type WorkbookHandle, type WorkbookIO } from '../workbook/WorkbookBoard';
import { SaveIndicator } from './PageView';
import { MenuItem, MenuSeparator, Popover, useAnchoredToggle } from './Popover';
import '../styles/workbook.css';

export default function WorkbookView({ id }: { id: string }) {
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'trashed' | 'error'; node?: FullNode; error?: string }>({ status: 'loading' });
  const pushRecent = useStore((s) => s.pushRecent);
  const revealPath = useStore((s) => s.revealPath);
  const treeReady = useStore((s) => s.treeStatus === 'ready');

  const load = useCallback(() => {
    setState({ status: 'loading' });
    api
      .get(id)
      .then((node) => {
        // An old link to something that isn't a workbook: open it as what it is.
        if (node.kind !== 'workbook') return navigate(routeFor(node), true);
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
        <h2>We couldn’t open this workbook</h2>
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
        <h2>This workbook is in Trash</h2>
        <p>It was moved to Trash. Restore it to keep working in it.</p>
        <div className="view-message-actions">
          <button className="btn btn-primary" onClick={restore}>
            Restore workbook
          </button>
          <button className="btn btn-quiet" onClick={() => navigate({ name: 'trash' })}>
            Open Trash
          </button>
        </div>
      </div>
    );
  }
  if (state.status === 'loading' || !state.node) return <div className="wb-shell is-loading" aria-busy="true" aria-label="Loading workbook" />;
  return <WorkbookEditor key={id} node={state.node} />;
}

/** The binder's way to the stored workbook, for the board. */
function binderIO(id: string): WorkbookIO {
  return {
    save: async (body, opts) => {
      try {
        const saved = await api.update(id, body, opts);
        useStore.getState().patchLocal(id, { updatedAt: saved.updatedAt });
        return { version: saved.version };
      } catch (err) {
        const theirs = err instanceof ApiError && err.status === 409 ? (err.body as { node?: FullNode } | null)?.node : null;
        if (theirs && typeof theirs.version === 'string') throw new WorkbookConflict({ content: theirs.content, version: theirs.version });
        throw err;
      }
    },
    version: async () => (await api.version(id)).version,
    get: async () => {
      const node = await api.get(id);
      return { content: node.content, version: node.version };
    },
  };
}

function WorkbookEditor({ node }: { node: FullNode }) {
  const id = node.id;
  const tree = useStore((s) => s.tree);
  const patchLocal = useStore((s) => s.patchLocal);
  const setSaveState = useStore((s) => s.setSaveState);
  const toast = useStore((s) => s.toast);
  const board = useRef<WorkbookHandle>(null);
  const io = useMemo(() => binderIO(id), [id]);
  const [title, setTitle] = useState(node.title);
  const [start] = useState(() => ({ content: node.content, version: node.version }));
  const color = colorOf(tree, id);
  const path = ancestors(tree, id);

  const onTitle = (value: string) => {
    setTitle(value);
    patchLocal(id, { title: value });
    board.current?.rename(value);
  };

  return (
    <div className={`wb-shell tab-${color}`} style={{ ['--tab' as string]: `var(--tab-${color})` }}>
      <div className="chrome">
        <div className="wb-bar">
          <nav className="breadcrumbs wb-crumbs" aria-label="Breadcrumb">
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
          <Sheet size={17} className="wb-title-icon" aria-hidden />
          <input
            className="wb-title"
            value={title}
            placeholder="Untitled workbook"
            aria-label="Workbook title"
            spellCheck={false}
            onChange={(e) => onTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'Escape') {
                e.preventDefault();
                (e.target as HTMLInputElement).blur();
              }
            }}
          />
          <WorkbookActions nodeId={id} title={title} board={board} />
        </div>
      </div>
      <WorkbookBoard
        ref={board}
        id={id}
        start={start}
        io={io}
        onSaveState={(s, err) => setSaveState(s, err?.message)}
        onError={(message) => toast({ message, tone: 'error' })}
        onNotice={(message) => toast({ message })}
        guardUnload
      />
    </div>
  );
}

function WorkbookActions({ nodeId, title, board }: { nodeId: string; title: string; board: RefObject<WorkbookHandle | null> }) {
  const starred = useStore((s) => !!s.tree.find((n) => n.id === nodeId)?.starred);
  const toggleStar = useStore((s) => s.toggleStar);
  const trashNode = useStore((s) => s.trashNode);
  const duplicate = useStore((s) => s.duplicate);
  const toast = useStore((s) => s.toast);
  const more = useAnchoredToggle();
  const file = useRef<HTMLInputElement>(null);

  const download = () => {
    const out = board.current?.exportCsv(title);
    if (!out) return;
    const url = URL.createObjectURL(new Blob(['\ufeff', out.text], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = out.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="page-actions">
      <SaveIndicator />
      <button
        type="button"
        className={`icon-btn${starred ? ' is-starred' : ''}`}
        aria-pressed={starred}
        aria-label={starred ? 'Unstar workbook' : 'Star workbook'}
        data-tip={starred ? 'Unstar' : 'Star'}
        onClick={() => toggleStar(nodeId)}
      >
        <Star size={17} fill={starred ? 'currentColor' : 'none'} />
      </button>
      <button ref={more.ref} type="button" className="icon-btn" aria-label="More actions" aria-haspopup="menu" aria-expanded={more.open} data-tip="More" onClick={more.toggle}>
        <MoreHorizontal size={18} />
      </button>
      <input
        ref={file}
        type="file"
        accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          if (f.size > 15 * 1024 * 1024) return toast({ message: 'That file is too big to import (15 MB at most).', tone: 'error' });
          board.current?.importText(f.name, await f.text());
        }}
      />
      <Popover anchor={more.anchor} open={more.open} onClose={more.close} menu className="menu" placement="bottom-end" label="Workbook actions">
        <MenuItem
          icon={<FileUp size={16} />}
          onSelect={() => {
            more.close();
            file.current?.click();
          }}
        >
          Import CSV as a new sheet…
        </MenuItem>
        <MenuItem
          icon={<Download size={16} />}
          onSelect={() => {
            more.close();
            download();
          }}
        >
          Download this sheet as CSV
        </MenuItem>
        <MenuSeparator />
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
          onSelect={async () => {
            more.close();
            await board.current?.flush();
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
