import { EditorContent, useEditor } from '@tiptap/react';
import { AlertCircle, History, Loader2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { api } from '../lib/api';
import { WHY_NOTE, versionsByDay, wordsLabel, type PageVersion, type VersionSummary } from '../lib/history';
import { formatTime, formatWhen, sayWhen } from '../lib/when';
import { buildExtensions } from '../editor/extensions';
import { useStore } from '../store';
import '../styles/history.css';

/*
 * Page history: what a page said before. The server keeps a version as the page is edited (server/history.ts); the
 * panel lists them beside the page, and picking one shows it in the page's place, read-only, with a way to bring it
 * back. The page being written stays as it is underneath, so going back to it loses nothing.
 */

/** The list of a page's versions, the latest first, in a column beside the page. */
export function HistoryPanel({
  pageId,
  title,
  viewing,
  onView,
  onClose,
  down,
}: {
  pageId: string;
  /** The page's title now: a version says its own only when it was different. */
  title: string;
  /** The version showing in the page's place, or null while it's the page itself. */
  viewing: PageVersion | null;
  onView: (version: PageVersion | null) => void;
  onClose: () => void;
  /** In a narrow window the list lies over the page: put away while a version is being read. */
  down: boolean;
}) {
  const [versions, setVersions] = useState<VersionSummary[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const asked = useRef(0);
  const saveState = useStore((s) => s.saveState);

  const load = useCallback(() => {
    api.versions(pageId).then(
      (list) => {
        setVersions(list);
        setProblem(null);
      },
      (err) => setProblem((err as Error).message),
    );
  }, [pageId]);
  // On opening, and again after each save: a save is when the server keeps a version.
  useEffect(() => {
    if (saveState !== 'saving') load();
  }, [load, saveState]);

  // Opened from the page's menu: the keyboard comes to the list, on the row that's showing.
  useEffect(() => {
    const frame = requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>('[aria-selected=true]')?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, []);

  const pick = async (v: VersionSummary | null) => {
    const turn = ++asked.current;
    if (!v) {
      setOpening(null);
      return onView(null);
    }
    if (v.id === viewing?.id) return;
    setOpening(v.id);
    try {
      const version = await api.pageVersion(pageId, v.id);
      if (turn !== asked.current) return;
      setProblem(null);
      onView(version);
    } catch (err) {
      if (turn !== asked.current) return;
      setProblem((err as Error).message);
      // No longer kept (thinned out since the list was read): the list catches up.
      load();
    } finally {
      if (turn === asked.current) setOpening(null);
    }
  };

  // A list box: the arrows move through the versions and show each as they go.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (viewing) void pick(null);
      else onClose();
      return;
    }
    const rows = Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role=option]') ?? []);
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const to = e.key === 'ArrowDown' ? at + 1 : e.key === 'ArrowUp' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : null;
    if (to === null || !rows.length) return;
    e.preventDefault();
    const row = rows[Math.max(0, Math.min(rows.length - 1, to))];
    row.focus();
    if (row !== rows[at]) row.click();
  };

  const groups = useMemo(() => versionsByDay(versions ?? []), [versions]);
  const selected = viewing?.id ?? null;

  return (
    <aside className={`history-panel${down ? ' is-down' : ''}`} aria-label="Page history">
      <header className="chat-head">
        <History size={17} aria-hidden />
        <h2>Page history</h2>
        <button type="button" className="icon-btn" aria-label="Close page history" data-tip="Close" onClick={onClose}>
          <X size={17} />
        </button>
      </header>
      <div className="history-list" ref={listRef} role="listbox" aria-label="Versions of this page" onKeyDown={onKeyDown}>
        <button type="button" role="option" aria-selected={selected === null} tabIndex={selected === null ? 0 : -1} className="history-row" onClick={() => void pick(null)}>
          <span className="history-row-when">The page now</span>
          <span className="history-row-meta">What you’re writing</span>
        </button>
        {groups.map((g) => (
          <div key={g.day} role="group" aria-label={g.day} className="history-group">
            <h3 className="history-day">{g.day}</h3>
            {g.versions.map((v) => {
              const notes = [wordsLabel(v.wordCount), WHY_NOTE[v.why], v.title !== title ? `Titled “${v.title || 'Untitled'}”` : null].filter(Boolean);
              return (
                <button
                  key={v.id}
                  type="button"
                  role="option"
                  aria-selected={selected === v.id}
                  tabIndex={selected === v.id ? 0 : -1}
                  className="history-row"
                  onClick={() => void pick(v)}
                >
                  <span className="history-row-when">
                    {formatTime(v.at)}
                    {opening === v.id && <Loader2 size={13} className="spin" aria-label="Opening" />}
                  </span>
                  <span className="history-row-meta">{notes.join(' · ')}</span>
                </button>
              );
            })}
          </div>
        ))}
        {problem && (
          <p className="history-problem" role="alert">
            <AlertCircle size={14} aria-hidden /> {problem}{' '}
            <button type="button" onClick={load}>
              Try again
            </button>
          </p>
        )}
        {versions && !versions.length && !problem && (
          <p className="history-empty">No earlier versions yet. Mewby keeps one when you come back to a page and start writing, and every ten minutes while you write.</p>
        )}
      </div>
      <p className="history-note">Kept with the page, on this Mac. Restoring one keeps the page as it is now, too.</p>
    </aside>
  );
}

/** A version in the page's place, as the page was: read-only, in the page's own type, with the way to bring it back. */
export function VersionView({
  pageId,
  version,
  restoring,
  onRestore,
  onBack,
  onList,
}: {
  pageId: string;
  version: PageVersion;
  restoring: boolean;
  onRestore: () => void;
  onBack: () => void;
  /** Brings the list back over the page, in a narrow window. */
  onList: () => void;
}) {
  const extensions = useMemo(() => buildExtensions({ pageId }), [pageId]);
  const editor = useEditor(
    {
      extensions,
      content: version.content ?? '',
      editable: false,
      editorProps: { attributes: { class: 'doc', 'aria-label': 'The page as it was', 'aria-readonly': 'true' } },
    },
    [version.id],
  );
  const desk = useRef<HTMLDivElement>(null);
  // Each version opens at its top.
  useEffect(() => {
    if (desk.current) desk.current.scrollTop = 0;
  }, [version.id]);

  return (
    <>
      <div className="version-bar" role="status">
        <History size={16} aria-hidden />
        <p>
          The page as it was <strong>{sayWhen(version.at)}</strong>.
        </p>
        <button type="button" className="btn btn-quiet btn-small version-bar-list" onClick={onList}>
          Versions
        </button>
        <button type="button" className="btn btn-quiet btn-small" onClick={onBack}>
          Back to the page
        </button>
        <button type="button" className="btn btn-primary btn-small" disabled={restoring} onClick={onRestore}>
          {restoring ? <Loader2 size={14} className="spin" /> : null} Restore this version
        </button>
      </div>
      <div
        className="desk version-desk"
        ref={desk}
        onKeyDown={(e) => {
          if (e.key !== 'Escape' || e.defaultPrevented) return;
          e.preventDefault();
          onBack();
        }}
      >
        <div className="sheet-wrap">
          <article className="sheet">
            <header className="page-head">
              <h1 className="page-title">{version.title || 'Untitled'}</h1>
              <div className="byline">
                <span>{formatWhen(version.at)}</span>
                <span aria-hidden>·</span>
                <span>{wordsLabel(version.wordCount)}</span>
              </div>
            </header>
            <EditorContent editor={editor} className="doc-wrap" />
          </article>
        </div>
      </div>
    </>
  );
}
