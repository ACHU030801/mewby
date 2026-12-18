import Mention from '@tiptap/extension-mention';
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import type { SuggestionProps } from '@tiptap/suggestion';
import { FileText } from 'lucide-react';
import { forwardRef, useLayoutEffect, useRef } from 'react';
import { suggestionRenderer, useListNavigation, type SuggestionListHandle } from './SlashCommand';

/** A page that @ can link to. `path` is the folders above it, as "Projects / Launch". */
export interface PageRef {
  id: string;
  title: string;
  icon: string | null;
  path?: string;
}

/**
 * Where the pages come from and how to open one. The binder reads its own tree; the quick note gets the list
 * from the desktop app, which keeps the last one it saw so links still work while the binder isn't running.
 */
export interface PageSource {
  /** The page as it is now, or undefined once it's gone. A hook: the link re-renders when the page changes. */
  usePage(id: string): PageRef | undefined;
  /** Pages whose title matches what was typed after @, best first. */
  search(query: string): PageRef[];
  open(id: string): void;
}

const MentionList = forwardRef<SuggestionListHandle, SuggestionProps<PageRef>>(function MentionList({ items, command }, ref) {
  const [index, setIndex] = useListNavigation(items, (item) => command({ id: item.id, label: item.title } as never), ref);
  const listRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  if (!items.length) return <div className="slash-empty">No pages match. Press Esc to keep typing.</div>;
  return (
    <div className="mention-menu" ref={listRef} role="listbox" aria-label="Link to a page">
      <div className="slash-group">Link to a page</div>
      {items.map((item, i) => (
        <button
          key={item.id}
          type="button"
          role="option"
          aria-selected={i === index}
          data-index={i}
          className={`slash-item is-compact${i === index ? ' is-active' : ''}`}
          onMouseEnter={() => setIndex(i)}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => command({ id: item.id, label: item.title } as never)}
        >
          <span className="mention-item-icon">{item.icon ?? <FileText size={16} strokeWidth={1.75} />}</span>
          <span className="slash-text">
            <span className="slash-title">{item.title || 'Untitled'}</span>
            {item.path && <span className="slash-desc">{item.path}</span>}
          </span>
        </button>
      ))}
    </div>
  );
});

/** Links to other pages, typed with @. */
export function pageMention(source: PageSource) {
  function MentionView({ node }: ReactNodeViewProps) {
    const id = node.attrs.id as string;
    const live = source.usePage(id);
    const label = live ? live.title || 'Untitled' : (node.attrs.label as string) || 'Missing page';
    return (
      <NodeViewWrapper as="span" className="page-mention-wrap">
        <a
          href={`#/p/${id}`}
          className={`page-mention${live ? '' : ' is-missing'}`}
          title={live ? `Open “${label}”` : 'This page was deleted'}
          onClick={(e) => {
            e.preventDefault();
            if (live) source.open(id);
          }}
        >
          {live?.icon ? <span className="page-mention-icon">{live.icon}</span> : <FileText size={14} strokeWidth={2} />}
          {label}
        </a>
      </NodeViewWrapper>
    );
  }

  return Mention.extend({
    addNodeView() {
      return ReactNodeViewRenderer(MentionView);
    },
  }).configure({
    HTMLAttributes: { class: 'page-mention' },
    renderText: ({ node }) => node.attrs.label ?? '',
    renderHTML: ({ node }) => ['a', { href: `#/p/${node.attrs.id}`, class: 'page-mention', 'data-type': 'mention', 'data-id': node.attrs.id }, node.attrs.label ?? ''],
    suggestion: {
      char: '@',
      allowSpaces: true,
      items: ({ query }) => source.search(query),
      render: suggestionRenderer<PageRef>(MentionList as never, 'mention-popover'),
    },
  });
}
