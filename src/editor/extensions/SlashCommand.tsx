import { Extension, type Editor, type Range } from '@tiptap/core';
import { ReactRenderer } from '@tiptap/react';
import Suggestion, { type SuggestionOptions, type SuggestionProps, type SuggestionKeyDownProps } from '@tiptap/suggestion';
import { computePosition, flip, offset, shift, size } from '@floating-ui/dom';
import {
  AtSign,
  Bell,
  Calendar,
  CircleCheck,
  CircleX,
  ClipboardList,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Info,
  KeyRound,
  Link2,
  List,
  ListChecks,
  ListCollapse,
  ListOrdered,
  Minus,
  NotebookPen,
  Pilcrow,
  Quote,
  Smile,
  Sparkles,
  TextQuote,
  Table2,
  Tag,
  TriangleAlert,
  type LucideIcon,
  Mic,
  MessageCircle,
  Workflow,
  PanelsTopLeft,
} from 'lucide-react';
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import { editorBus, supports } from '../bus';
import { dictationAvailable, toggleDictation } from '../dictation';
import { aiAvailable } from '../ai';
import { remindersAvailable } from '../../lib/reminders';

export interface SlashItem {
  id: string;
  title: string;
  description: string;
  group: 'Text' | 'Lists' | 'Structure' | 'Panels' | 'Inline' | 'Media';
  icon: LucideIcon;
  tone?: string;
  keywords?: string[];
  hint?: string;
  /** A node the editor must have for this item to be offered (the quick note has no images or page links). */
  needs?: string;
  run: (editor: Editor, range: Range) => void;
}

const del = (editor: Editor, range: Range) => editor.chain().focus().deleteRange(range);

export const SLASH_ITEMS: SlashItem[] = [
  { id: 'p', title: 'Normal text', description: 'Plain paragraph text', group: 'Text', icon: Pilcrow, keywords: ['paragraph', 'body'], run: (e, r) => del(e, r).setParagraph().run() },
  { id: 'h1', title: 'Heading 1', description: 'Large section heading', group: 'Text', icon: Heading1, hint: '#', keywords: ['title', 'h1'], run: (e, r) => del(e, r).setHeading({ level: 1 }).run() },
  { id: 'h2', title: 'Heading 2', description: 'Medium section heading', group: 'Text', icon: Heading2, hint: '##', keywords: ['subtitle', 'h2'], run: (e, r) => del(e, r).setHeading({ level: 2 }).run() },
  { id: 'h3', title: 'Heading 3', description: 'Small section heading', group: 'Text', icon: Heading3, hint: '###', keywords: ['h3'], run: (e, r) => del(e, r).setHeading({ level: 3 }).run() },
  { id: 'quote', title: 'Quote', description: 'Call out a quotation', group: 'Text', icon: Quote, hint: '>', keywords: ['blockquote', 'citation'], run: (e, r) => del(e, r).toggleBlockquote().run() },

  { id: 'ul', title: 'Bulleted list', description: 'A simple bulleted list', group: 'Lists', icon: List, hint: '-', keywords: ['unordered', 'bullet'], run: (e, r) => del(e, r).toggleBulletList().run() },
  { id: 'ol', title: 'Numbered list', description: 'A list with numbering', group: 'Lists', icon: ListOrdered, hint: '1.', keywords: ['ordered', 'number'], run: (e, r) => del(e, r).toggleOrderedList().run() },
  { id: 'task', title: 'Task list', description: 'Track tasks with checkboxes', group: 'Lists', icon: ListChecks, hint: '[]', keywords: ['todo', 'checkbox', 'action'], run: (e, r) => del(e, r).toggleTaskList().run() },
  { id: 'tasktable', title: 'Task table', description: 'Sl no, title, assignee and status', group: 'Lists', icon: ClipboardList, keywords: ['tasks', 'tracker', 'todo', 'assignee', 'status', 'table'], run: (e, r) => del(e, r).insertTaskTable().run() },

  { id: 'table', title: 'Table', description: 'Insert a 3 × 3 table', group: 'Structure', icon: Table2, keywords: ['grid', 'rows', 'columns'], run: (e, r) => del(e, r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { id: 'expand', title: 'Expand', description: 'Hide content in a collapsible section', group: 'Structure', icon: ListCollapse, keywords: ['toggle', 'collapse', 'details', 'accordion'], run: (e, r) => del(e, r).setDetails().updateAttributes('details', { open: true }).run() },
  { id: 'tabs', title: 'Tabs', description: 'Content in named tabs, one showing at a time', group: 'Structure', icon: PanelsTopLeft, keywords: ['tab', 'tabbed', 'tab bar', 'sections', 'switch', 'pages'], needs: 'tabs', run: (e, r) => del(e, r).insertTabs().run() },
  { id: 'code', title: 'Code snippet', description: 'Code with syntax highlighting', group: 'Structure', icon: Code2, hint: '```', keywords: ['codeblock', 'pre', 'snippet'], run: (e, r) => del(e, r).toggleCodeBlock().run() },
  { id: 'divider', title: 'Divider', description: 'Separate sections with a line', group: 'Structure', icon: Minus, hint: '---', keywords: ['rule', 'hr', 'line', 'separator'], run: (e, r) => del(e, r).setHorizontalRule().run() },

  { id: 'info', title: 'Info panel', description: 'Highlight helpful information', group: 'Panels', icon: Info, tone: 'info', keywords: ['callout', 'panel'], run: (e, r) => del(e, r).setPanel('info').run() },
  { id: 'note', title: 'Note panel', description: 'Add a side note', group: 'Panels', icon: NotebookPen, tone: 'note', keywords: ['callout', 'panel'], run: (e, r) => del(e, r).setPanel('note').run() },
  { id: 'success', title: 'Success panel', description: 'Mark something done or positive', group: 'Panels', icon: CircleCheck, tone: 'success', keywords: ['callout', 'panel', 'tip'], run: (e, r) => del(e, r).setPanel('success').run() },
  { id: 'warning', title: 'Warning panel', description: 'Flag something to be careful with', group: 'Panels', icon: TriangleAlert, tone: 'warning', keywords: ['callout', 'panel', 'caution'], run: (e, r) => del(e, r).setPanel('warning').run() },
  { id: 'error', title: 'Error panel', description: 'Call out a problem or a hard rule', group: 'Panels', icon: CircleX, tone: 'error', keywords: ['callout', 'panel', 'danger'], run: (e, r) => del(e, r).setPanel('error').run() },

  { id: 'status', title: 'Status', description: 'A coloured label like In progress', group: 'Inline', icon: Tag, keywords: ['lozenge', 'label', 'badge'], run: (e, r) => del(e, r).insertStatus().run() },
  { id: 'date', title: 'Date', description: 'Insert a date', group: 'Inline', icon: Calendar, keywords: ['today', 'due', 'calendar'], run: (e, r) => del(e, r).insertDate().run() },
  { id: 'remind', title: 'Reminder', description: 'Get a nudge about this line at a time you pick', group: 'Inline', icon: Bell, keywords: ['remind', 'reminder', 'alarm', 'alert', 'notify', 'notification', 'nudge', 'later', 'due', 'snooze', 'schedule', 'time'], needs: 'reminders', run: (e, r) => del(e, r).insertReminder().run() },
  { id: 'secret', title: 'Secret', description: 'A password or key, hidden, with show and copy', group: 'Inline', icon: KeyRound, keywords: ['password', 'token', 'key', 'api', 'hide', 'hidden', 'redact', 'private', 'credential', 'pin'], run: (e, r) => del(e, r).insertSecret().run() },
  { id: 'mention', title: 'Link to page', description: 'Mention another page in your binder', group: 'Inline', icon: AtSign, keywords: ['mention', 'page', 'reference'], needs: 'mention', run: (e, r) => del(e, r).insertContent('@').run() },
  { id: 'dictate', title: 'Dictate', description: 'Speak in any language, get English text', group: 'Inline', icon: Mic, keywords: ['voice', 'speech', 'speak', 'dictation', 'translate', 'microphone', 'talk'], needs: 'dictation', run: (e, r) => { del(e, r).run(); toggleDictation(e); } },
  { id: 'ai', title: 'Ask Claude', description: 'Claude writes it here. ⌘J asks about selected text', group: 'Inline', icon: Sparkles, keywords: ['ai', 'claude', 'assistant', 'write', 'draft', 'generate', 'rewrite', 'gpt'], needs: 'ai', run: (e, r) => { del(e, r).run(); editorBus.emit('ai'); } },
  { id: 'summarize', title: 'Summarize note', description: 'Claude sums up the whole note, for the top', group: 'Inline', icon: TextQuote, keywords: ['summary', 'summarise', 'tldr', 'tl;dr', 'ai', 'claude', 'key points', 'recap'], needs: 'ai', run: (e, r) => { del(e, r).run(); editorBus.emit('summarize'); } },
  { id: 'actions', title: 'Action items', description: 'Claude lists the to-dos in this note, for the end', group: 'Inline', icon: ListChecks, keywords: ['todo', 'to-do', 'tasks', 'follow up', 'follow-ups', 'next steps', 'extract', 'ai', 'claude'], needs: 'ai', run: (e, r) => { del(e, r).run(); editorBus.emit('actions'); } },
  { id: 'chat', title: 'Chat with Claude', description: 'Ask about what’s here, then follow up', group: 'Inline', icon: MessageCircle, keywords: ['chat', 'talk', 'conversation', 'ask', 'question', 'discuss', 'ai', 'claude'], needs: 'chat', run: (e, r) => { del(e, r).run(); editorBus.emit('chat'); } },
  { id: 'diagram', title: 'Diagram', description: 'Claude draws this page on a new canvas', group: 'Inline', icon: Workflow, keywords: ['draw', 'drawing', 'chart', 'flowchart', 'flow', 'sequence', 'mermaid', 'canvas', 'visual', 'map', 'ai', 'claude'], needs: 'diagram', run: (e, r) => { del(e, r).run(); editorBus.emit('diagram'); } },
  { id: 'emoji', title: 'Emoji', description: 'Pick an emoji', group: 'Inline', icon: Smile, keywords: ['smiley', 'icon'], run: (e, r) => { del(e, r).run(); editorBus.emit('emoji'); } },

  { id: 'image', title: 'Image', description: 'Upload an image from your computer', group: 'Media', icon: ImageIcon, keywords: ['picture', 'photo', 'upload'], needs: 'image', run: (e, r) => { del(e, r).run(); editorBus.emit('image'); } },
  { id: 'link', title: 'Link', description: 'A web link, or a heading further on', group: 'Media', icon: Link2, keywords: ['url', 'href', 'heading', 'anchor', 'jump', 'section'], run: (e, r) => { del(e, r).run(); editorBus.emit('link'); } },
];

/** The slash items this editor can hold. */
export const slashItemsFor = (editor: Editor) =>
  SLASH_ITEMS.filter((i) => !i.needs || (i.needs === 'dictation' ? dictationAvailable() : i.needs === 'ai' ? aiAvailable() : i.needs === 'reminders' ? remindersAvailable() : i.needs === 'chat' || i.needs === 'diagram' ? aiAvailable() && editorBus.listens(i.needs) : supports(editor, i.needs)));

export function filterSlashItems(query: string, editor: Editor): SlashItem[] {
  const q = query.toLowerCase().trim();
  const items = slashItemsFor(editor);
  if (!q) return items;
  return items.filter(
    (i) => i.title.toLowerCase().includes(q) || i.keywords?.some((k) => k.startsWith(q)) || i.group.toLowerCase().startsWith(q),
  ).sort((a, b) => Number(!a.title.toLowerCase().startsWith(q)) - Number(!b.title.toLowerCase().startsWith(q)));
}

/* ---------------- Generic floating renderer for suggestion lists ---------------- */

export interface SuggestionListHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

export function suggestionRenderer<I>(Component: ComponentType<SuggestionProps<I> & { ref?: unknown }>, className: string) {
  return () => {
    let renderer: ReactRenderer<SuggestionListHandle, SuggestionProps<I>> | null = null;

    let frame = 0;
    // Measure only after React has painted the list: an empty element never flips.
    const place = (props: SuggestionProps<I>) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = renderer?.element as HTMLElement | undefined;
        const rect = props.clientRect?.();
        if (!el || !rect) return;
        el.style.maxHeight = '';
        computePosition({ getBoundingClientRect: () => props.clientRect?.() ?? rect }, el, {
          placement: 'bottom-start',
          strategy: 'fixed',
          middleware: [
            offset(8),
            flip({ padding: 12 }),
            shift({ padding: 12 }),
            size({
              padding: 12,
              apply({ availableHeight, elements }) {
                const natural = parseFloat(getComputedStyle(elements.floating).maxHeight) || Infinity;
                elements.floating.style.maxHeight = `${Math.max(140, Math.min(natural, availableHeight))}px`;
              },
            }),
          ],
        }).then(({ x, y }) => {
          el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
          el.dataset.ready = 'true';
        });
      });
    };

    return {
      onStart: (props: SuggestionProps<I>) => {
        renderer = new ReactRenderer(Component as never, { props, editor: props.editor });
        const el = renderer.element as HTMLElement;
        el.className = `popover suggestion-popover ${className}`;
        document.body.appendChild(el);
        place(props);
      },
      onUpdate: (props: SuggestionProps<I>) => {
        renderer?.updateProps(props);
        place(props);
      },
      onKeyDown: (props: SuggestionKeyDownProps) => renderer?.ref?.onKeyDown(props) ?? false,
      onExit: () => {
        cancelAnimationFrame(frame);
        renderer?.element.remove();
        renderer?.destroy();
        renderer = null;
      },
    };
  };
}

/** Shared keyboard handling for suggestion lists. */
export function useListNavigation<I>(items: I[], onPick: (item: I) => void, ref: React.ForwardedRef<SuggestionListHandle>) {
  const [index, setIndex] = useState(0);
  useEffect(() => setIndex(0), [items]);
  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (!items.length) return false;
      if (event.key === 'ArrowDown') {
        setIndex((i) => (i + 1) % items.length);
        return true;
      }
      if (event.key === 'ArrowUp') {
        setIndex((i) => (i - 1 + items.length) % items.length);
        return true;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        onPick(items[index]);
        return true;
      }
      return false;
    },
  }));
  return [index, setIndex] as const;
}

const SlashMenu = forwardRef<SuggestionListHandle, SuggestionProps<SlashItem>>(function SlashMenu({ items, command }, ref) {
  const [index, setIndex] = useListNavigation(items, (item) => command(item), ref);
  const listRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  if (!items.length) {
    return <div className="slash-empty">No matching blocks. Keep typing to write “/” as text.</div>;
  }

  let lastGroup = '';
  return (
    <div className="slash-menu" ref={listRef} role="listbox" aria-label="Insert a block">
      {items.map((item, i) => {
        const header = item.group !== lastGroup ? item.group : null;
        lastGroup = item.group;
        const Icon = item.icon;
        return (
          <div key={item.id}>
            {header && <div className="slash-group">{header}</div>}
            <button
              type="button"
              role="option"
              aria-selected={i === index}
              data-index={i}
              className={`slash-item${i === index ? ' is-active' : ''}`}
              onMouseEnter={() => setIndex(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => command(item)}
            >
              <span className={`slash-icon${item.tone ? ` tone-${item.tone}` : ''}`}>
                <Icon size={18} strokeWidth={1.75} />
              </span>
              <span className="slash-text">
                <span className="slash-title">{item.title}</span>
                <span className="slash-desc">{item.description}</span>
              </span>
              {item.hint && <kbd className="slash-hint">{item.hint}</kbd>}
            </button>
          </div>
        );
      })}
    </div>
  );
});

export const SlashCommand = Extension.create({
  name: 'slashCommand',

  addProseMirrorPlugins() {
    const options: Omit<SuggestionOptions<SlashItem, SlashItem>, 'editor'> = {
      char: '/',
      startOfLine: false,
      allowedPrefixes: [' ', ' ', '(', '\n'],
      shouldShow: ({ editor }) => !editor.isActive('codeBlock'),
      items: ({ query, editor }) => filterSlashItems(query, editor),
      command: ({ editor, range, props }) => props.run(editor, range),
      render: suggestionRenderer<SlashItem>(SlashMenu as never, 'slash-popover'),
    };
    return [Suggestion({ editor: this.editor, ...options })];
  },
});
