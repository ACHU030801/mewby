import { CornerDownLeft, FilePlus2, Search, Shapes, Sheet } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, type SearchHit, type TreeNode } from '../lib/api';
import { openNode } from '../lib/router';
import { ancestors, relativeTime, tabFor, useStore } from '../store';
import { TabGlyph } from './Icons';
import { DocGlyph, isDoc } from './NodeGlyph';

type Result =
  | { kind: 'node'; node: Pick<TreeNode, 'id' | 'kind' | 'title' | 'icon' | 'updatedAt'>; snippet?: string }
  | { kind: 'create'; title: string; as: 'page' | 'canvas' | 'workbook' };

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

export function SearchPalette() {
  const open = useStore((s) => s.searchOpen);
  const setOpen = useStore((s) => s.setSearchOpen);
  const tree = useStore((s) => s.tree);
  const recent = useStore((s) => s.recent);
  const createNode = useStore((s) => s.createNode);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setHits(null);
      setIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setHits(null);
      return;
    }
    let cancelled = false;
    const t = setTimeout(() => {
      api
        .search(q)
        .then((h) => {
          if (!cancelled) {
            setHits(h);
            setError(null);
            setIndex(0);
          }
        })
        .catch((e) => !cancelled && setError((e as Error).message));
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query]);

  const results: Result[] = useMemo(() => {
    const q = query.trim();
    if (!q) {
      const byId = new Map(tree.map((n) => [n.id, n]));
      const seen = recent.map((id) => byId.get(id)).filter((n): n is TreeNode => !!n);
      const rest = tree
        .filter((n) => isDoc(n) && !recent.includes(n.id))
        .sort((a, b) => b.updatedAt - a.updatedAt);
      return [...seen, ...rest].slice(0, 8).map((node) => ({ kind: 'node' as const, node }));
    }
    const list: Result[] = (hits ?? []).map((h) => ({ kind: 'node' as const, node: { ...h }, snippet: h.snippet }));
    list.push({ kind: 'create', title: q, as: 'page' }, { kind: 'create', title: q, as: 'canvas' }, { kind: 'create', title: q, as: 'workbook' });
    return list;
  }, [query, hits, tree, recent]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  if (!open) return null;

  const choose = (r: Result) => {
    setOpen(false);
    if (r.kind === 'node') openNode(r.node);
    else createNode(r.as, null, { title: r.title });
  };

  return createPortal(
    <div className="palette-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Search pages">
        <div className="palette-input">
          <Search size={18} />
          <input
            ref={inputRef}
            autoFocus
            value={query}
            placeholder="Search pages, canvases, workbooks and folders"
            aria-label="Search"
            aria-controls="palette-results"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setIndex((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && results[index]) {
                e.preventDefault();
                choose(results[index]);
              } else if (e.key === 'Escape') {
                setOpen(false);
              }
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="palette-results" id="palette-results" ref={listRef} role="listbox">
          <div className="palette-group">{query.trim() ? (hits === null ? 'Searching…' : hits.length ? 'Results' : 'No pages match') : 'Recent'}</div>
          {error && <div className="palette-error">{error}</div>}
          {results.map((r, i) => {
            if (r.kind === 'create') {
              return (
                <button
                  key={`create-${r.as}`}
                  type="button"
                  role="option"
                  aria-selected={i === index}
                  data-index={i}
                  className={`palette-row${i === index ? ' is-active' : ''}`}
                  onMouseMove={() => setIndex(i)}
                  onClick={() => choose(r)}
                >
                  <span className="palette-glyph is-create">
                    {r.as === 'canvas' ? <Shapes size={17} /> : r.as === 'workbook' ? <Sheet size={17} /> : <FilePlus2 size={17} />}
                  </span>
                  <span className="palette-main">
                    <span className="palette-title">
                      Create {r.as} “{r.title}”
                    </span>
                  </span>
                  {i === index && <CornerDownLeft size={15} className="palette-enter" />}
                </button>
              );
            }
            const n = r.node;
            const path = ancestors(tree, n.id);
            const color = n.kind === 'folder' ? (tree.find((x) => x.id === n.id)?.color ?? 'slate') : (tabFor(tree, n.id)?.color ?? 'slate');
            return (
              <button
                key={n.id}
                type="button"
                role="option"
                aria-selected={i === index}
                data-index={i}
                className={`palette-row${i === index ? ' is-active' : ''}`}
                style={{ ['--tab' as string]: `var(--tab-${color})` }}
                onMouseMove={() => setIndex(i)}
                onClick={() => choose(r)}
              >
                <span className="palette-glyph">{n.kind === 'folder' ? <TabGlyph /> : <DocGlyph node={n} size={17} />}</span>
                <span className="palette-main">
                  <span className="palette-title">
                    <Highlight text={n.title || 'Untitled'} query={query} />
                  </span>
                  {r.snippet && query.trim() ? (
                    <span className="palette-snippet">
                      <Highlight text={r.snippet} query={query} />
                    </span>
                  ) : (
                    <span className="palette-path">
                      <span className="list-path-tab" aria-hidden />
                      {path.length ? path.map((p) => p.title || 'Untitled').join(' / ') : 'Top level'} · {relativeTime(n.updatedAt)}
                    </span>
                  )}
                </span>
                {i === index && <CornerDownLeft size={15} className="palette-enter" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}
