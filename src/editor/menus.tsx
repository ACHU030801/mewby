import { findParentNode, posToDOMRect, type ChainedCommands, type Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import {
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  Check,
  CircleCheck,
  CircleX,
  Copy,
  ExternalLink,
  Hash,
  Info,
  NotebookPen,
  PaintBucket,
  Pencil,
  Rows3,
  Columns3,
  TableCellsMerge,
  TableCellsSplit,
  Trash2,
  TriangleAlert,
  Unlink,
  PanelTop,
  PanelLeft,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Popover } from '../components/Popover';
import { PANEL_TYPES, type PanelType } from './extensions/Panel';
import { headingsOf, jumpToHeading, linkedHeading, newAnchor } from './extensions/HeadingLinks';
import { editorBus } from './bus';

/* ---------- shared bits ---------- */

export function ToolButton({
  label,
  onClick,
  active,
  danger,
  disabled,
  children,
  shortcut,
  ref,
  ...rest
}: {
  ref?: React.Ref<HTMLButtonElement>;
  label: string;
  onClick?: () => void;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  shortcut?: string;
  children: ReactNode;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'children'>) {
  return (
    <button
      ref={ref}
      type="button"
      className={`tool-btn${active ? ' is-active' : ''}${danger ? ' is-danger' : ''}`}
      aria-label={label}
      aria-pressed={active ?? undefined}
      data-tip={shortcut ? `${label}  ${shortcut}` : label}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      {...rest}
    >
      {children}
    </button>
  );
}

const Sep = () => <span className="tool-sep" aria-hidden />;

function domFor(editor: Editor, pos: number): HTMLElement | null {
  const dom = editor.view.nodeDOM(pos);
  return dom instanceof HTMLElement ? dom : null;
}

/* ---------- table ---------- */

const CELL_COLORS: { key: string | null; label: string }[] = [
  { key: null, label: 'No colour' },
  { key: 'grey', label: 'Grey' },
  { key: 'blue', label: 'Blue' },
  { key: 'teal', label: 'Teal' },
  { key: 'green', label: 'Green' },
  { key: 'yellow', label: 'Yellow' },
  { key: 'red', label: 'Red' },
  { key: 'purple', label: 'Purple' },
];

export function TableMenu({ editor }: { editor: Editor }) {
  const [colorBtn, setColorBtn] = useState<HTMLButtonElement | null>(null);
  const [colorOpen, setColorOpen] = useState(false);
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      canMerge: e.can().mergeCells(),
      canSplit: e.can().splitCell(),
    }),
  });

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="tableMenu"
      className="floating-toolbar"
      updateDelay={0}
      shouldShow={({ editor: e }) => e.isEditable && e.isActive('table')}
      getReferencedVirtualElement={() => {
        const table = findParentNode((n) => n.type.name === 'table')(editor.state.selection);
        if (!table) return null;
        const dom = domFor(editor, table.pos);
        const el = dom?.querySelector('table') ?? dom;
        return el ? { getBoundingClientRect: () => el.getBoundingClientRect(), contextElement: el } : null;
      }}
      options={{ placement: 'top-start', offset: 10, flip: { padding: 64 }, shift: { padding: 12 } }}
    >
      <ToolButton label="Insert row above" onClick={() => editor.chain().focus().addRowBefore().run()}>
        <ArrowUpToLine size={16} />
      </ToolButton>
      <ToolButton label="Insert row below" onClick={() => editor.chain().focus().addRowAfter().run()}>
        <ArrowDownToLine size={16} />
      </ToolButton>
      <ToolButton label="Insert column left" onClick={() => editor.chain().focus().addColumnBefore().run()}>
        <ArrowLeftToLine size={16} />
      </ToolButton>
      <ToolButton label="Insert column right" onClick={() => editor.chain().focus().addColumnAfter().run()}>
        <ArrowRightToLine size={16} />
      </ToolButton>
      <Sep />
      <ToolButton label="Header row" onClick={() => editor.chain().focus().toggleHeaderRow().run()}>
        <PanelTop size={16} />
      </ToolButton>
      <ToolButton label="Header column" onClick={() => editor.chain().focus().toggleHeaderColumn().run()}>
        <PanelLeft size={16} />
      </ToolButton>
      <ToolButton label="Merge cells" disabled={!state.canMerge} onClick={() => editor.chain().focus().mergeCells().run()}>
        <TableCellsMerge size={16} />
      </ToolButton>
      <ToolButton label="Split cell" disabled={!state.canSplit} onClick={() => editor.chain().focus().splitCell().run()}>
        <TableCellsSplit size={16} />
      </ToolButton>
      <ToolButton label="Cell colour" ref={setColorBtn} active={colorOpen} onClick={() => setColorOpen((o) => !o)}>
        <PaintBucket size={16} />
      </ToolButton>
      <Popover anchor={colorBtn} open={colorOpen} onClose={() => setColorOpen(false)} className="swatch-popover" label="Cell colour" placement="bottom">
        <div className="swatch-grid cells">
          {CELL_COLORS.map((c) => (
            <button
              key={c.label}
              type="button"
              className={`cell-swatch${c.key ? ` cell-${c.key}` : ' is-none'}`}
              aria-label={c.label}
              data-tip={c.label}
              onClick={() => {
                editor.chain().focus().setCellAttribute('background', c.key).run();
                setColorOpen(false);
              }}
            />
          ))}
        </div>
      </Popover>
      <Sep />
      <ToolButton label="Delete row" onClick={() => editor.chain().focus().deleteRow().run()}>
        <Rows3 size={16} />
      </ToolButton>
      <ToolButton label="Delete column" onClick={() => editor.chain().focus().deleteColumn().run()}>
        <Columns3 size={16} />
      </ToolButton>
      <span className="tool-gap" aria-hidden />
      <ToolButton label="Delete table" danger onClick={() => editor.chain().focus().deleteTable().run()}>
        <Trash2 size={16} />
      </ToolButton>
    </BubbleMenu>
  );
}

/* ---------- panel ---------- */

const PANEL_META: Record<PanelType, { label: string; icon: typeof Info }> = {
  info: { label: 'Info', icon: Info },
  note: { label: 'Note', icon: NotebookPen },
  success: { label: 'Success', icon: CircleCheck },
  warning: { label: 'Warning', icon: TriangleAlert },
  error: { label: 'Error', icon: CircleX },
};

export function PanelMenu({ editor }: { editor: Editor }) {
  const current = useEditorState({
    editor,
    selector: ({ editor: e }) => (e.isActive('panel') ? (e.getAttributes('panel').type as PanelType) : null),
  });

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="panelMenu"
      className="floating-toolbar"
      updateDelay={0}
      shouldShow={({ editor: e }) => e.isEditable && e.isActive('panel') && !e.isActive('table')}
      getReferencedVirtualElement={() => {
        const panel = findParentNode((n) => n.type.name === 'panel')(editor.state.selection);
        const el = panel ? domFor(editor, panel.pos) : null;
        return el ? { getBoundingClientRect: () => el.getBoundingClientRect(), contextElement: el } : null;
      }}
      options={{ placement: 'bottom-start', offset: 8, flip: { padding: 64 } }}
    >
      {PANEL_TYPES.map((t) => {
        const { label, icon: Icon } = PANEL_META[t];
        return (
          <ToolButton key={t} label={`${label} panel`} active={current === t} className={`tool-btn panel-pick tone-${t}${current === t ? ' is-active' : ''}`} onClick={() => editor.chain().focus().setPanelType(t).run()}>
            <Icon size={16} />
          </ToolButton>
        );
      })}
      <span className="tool-gap" aria-hidden />
      <ToolButton label="Remove panel" danger onClick={() => editor.chain().focus().deletePanel().run()}>
        <Trash2 size={16} />
      </ToolButton>
    </BubbleMenu>
  );
}

/* ---------- link ---------- */

/**
 * A link to a page or a heading of this binder, as the address to go to inside it; null for anything else. Such a
 * link opens in place rather than in a new tab. In the quick note (a window of its own) nothing matches, and the link
 * opens the binder in the browser instead.
 */
function binderHash(href: string | null): string | null {
  if (!href) return null;
  if (href.startsWith('#/')) return href;
  try {
    const to = new URL(href);
    const here = new URL(location.href);
    const local = (host: string) => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host);
    const sameBinder = to.port === here.port && (to.hostname === here.hostname || (local(to.hostname) && local(here.hostname)));
    return sameBinder && /^#\/[pfc]\//.test(to.hash) ? to.hash : null;
  } catch {
    return null;
  }
}

type HeadingChoice = ReturnType<typeof headingsOf>[number];

/** Words as the heading search reads them: any case, any spacing. */
const fold = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
/** What was typed is an address, not words to find among the headings. */
const looksLikeUrl = (s: string) => /^(https?:|mailto:|tel:|#|\/|www\.)/i.test(s) || /^\S+\.[a-z]{2,}(\/\S*)?$/i.test(s);

export function LinkMenu({ editor }: { editor: Editor }) {
  const [editing, setEditing] = useState(false);
  const [url, setUrl] = useState('');
  const [text, setText] = useState('');
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  // The link can go to a heading of this page instead (HeadingLinks.ts): the headings as the editor opened, the one
  // the link goes to now, and the one Enter takes (-1: what was typed).
  const [headings, setHeadings] = useState<HeadingChoice[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const listRef = useRef<HTMLDivElement>(null);

  const open = () => {
    const { from, to, empty } = editor.state.selection;
    const existing = editor.getAttributes('link').href as string | undefined;
    if (existing && empty) editor.chain().extendMarkRange('link').run();
    const sel = editor.state.selection;
    const target = linkedHeading(editor, existing);
    // Not the heading the words are in: a link there would go nowhere.
    const own = sel.$from.parent.type.name === 'heading' ? sel.$from.before() : -1;
    setHeadings(headingsOf(editor.state.doc).filter((h) => h.pos !== own));
    setCurrent(target?.found ? target.anchor : null);
    // A link to a heading shows as the heading's words, the heading picked.
    setUrl(target?.found ? target.found.node.textContent.trim() : (existing ?? ''));
    setActive(target?.found ? 0 : -1);
    setText(sel.empty ? '' : editor.state.doc.textBetween(sel.from, sel.to, ' '));
    setAnchorRect(posToDOMRect(editor.view, from, to));
    setEditing(true);
  };

  useEffect(() => editorBus.on('link', open));

  const query = fold(url);
  const findable = !looksLikeUrl(url.trim());
  const rank = (h: HeadingChoice) => (fold(h.text) === query ? 0 : fold(h.text).startsWith(query) ? 1 : 2);
  const matches = !findable ? [] : query ? headings.filter((h) => fold(h.text).includes(query)).sort((a, b) => rank(a) - rank(b)) : headings;
  const picked = active >= 0 ? matches[active] : undefined;
  const top = Math.min(...matches.map((h) => h.level));

  useEffect(() => {
    if (editing && active >= 0) listRef.current?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
  }, [editing, active, url]);

  const finish = (chain: ChainedCommands, href: string, words: string) => {
    if (editor.state.selection.empty) chain.insertContent({ type: 'text', text: text.trim() || words, marks: [{ type: 'link', attrs: { href } }] }).run();
    else chain.extendMarkRange('link').setLink({ href }).run();
    setEditing(false);
  };

  const apply = () => {
    const href = url.trim();
    if (!href) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      setEditing(false);
      return;
    }
    const normalized = /^(https?:|mailto:|tel:|#|\/)/i.test(href) ? href : `https://${href}`;
    finish(editor.chain().focus(), normalized, normalized);
  };

  // To a heading of this page: `#<anchor>`, the heading given its anchor in the same step if it has none yet, so
  // that Undo takes back both.
  const linkTo = (choice: HeadingChoice) => {
    const now = headingsOf(editor.state.doc);
    const h = (choice.anchor && now.find((x) => x.anchor === choice.anchor)) || now.find((x) => x.pos === choice.pos && x.text === choice.text) || now.find((x) => x.text === choice.text);
    if (!h) return setEditing(false);
    const chain = editor.chain().focus();
    let anchor = h.anchor;
    if (!anchor) {
      const given = newAnchor();
      anchor = given;
      chain.command(({ tr }) => {
        tr.setNodeAttribute(h.pos, 'anchor', given);
        return true;
      });
    }
    finish(chain, `#${anchor}`, h.text);
  };

  const virtual = useMemo(() => (anchorRect ? { getBoundingClientRect: () => anchorRect } : null), [anchorRect]);
  // The link the cursor is in; for a link to a heading here, that heading's words as they are now (null once gone).
  const link = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e.isActive('link')) return null;
      const href = e.getAttributes('link').href as string;
      const to = linkedHeading(e, href);
      return { href, heading: to ? { words: to.found?.node.textContent.trim() ?? null, address: to.address } : null };
    },
  });
  const href = link?.href ?? null;
  const target = link?.heading ?? null;
  const copyable = target ? target.address : href;
  const isEmptySelection = editor.state.selection.empty;
  const goToTarget = () => {
    const to = linkedHeading(editor, href);
    if (to?.found) jumpToHeading(editor.view, to.found.pos);
  };

  return (
    <>
      <BubbleMenu
        editor={editor}
        pluginKey="linkMenu"
        className="floating-toolbar link-toolbar"
        shouldShow={({ editor: e, state }) => e.isEditable && e.isActive('link') && !(state.selection instanceof NodeSelection) && !editing}
        options={{ placement: 'bottom-start', offset: 8 }}
      >
        {target ? (
          <button
            type="button"
            className="link-preview"
            disabled={target.words == null}
            title={target.words != null ? 'Go to this heading' : undefined}
            onMouseDown={(e) => e.preventDefault()}
            onClick={goToTarget}
          >
            <Hash size={14} />
            <span>{target.words ?? 'That heading isn’t here any more'}</span>
          </button>
        ) : (
          <a
            className="link-preview"
            href={href ?? '#'}
            target="_blank"
            rel="noopener noreferrer"
            title={href ?? ''}
            onClick={(e) => {
              const hash = binderHash(href);
              if (!hash) return;
              e.preventDefault();
              location.hash = hash;
            }}
          >
            <ExternalLink size={14} />
            <span>{href?.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
          </a>
        )}
        <Sep />
        <ToolButton label="Edit link" onClick={open}>
          <Pencil size={15} />
        </ToolButton>
        {copyable && (
          <ToolButton label="Copy link" onClick={() => navigator.clipboard.writeText(copyable)}>
            <Copy size={15} />
          </ToolButton>
        )}
        <ToolButton label="Remove link" onClick={() => editor.chain().focus().extendMarkRange('link').unsetLink().run()}>
          <Unlink size={15} />
        </ToolButton>
      </BubbleMenu>
      <Popover anchor={virtual} open={editing} onClose={() => setEditing(false)} className="link-editor" label="Edit link">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (picked) linkTo(picked);
            else apply();
          }}
        >
          <label className="field-label" htmlFor="link-url">
            Link
          </label>
          <input
            id="link-url"
            data-autofocus
            className="field"
            placeholder={headings.length ? 'Paste a URL, or find a heading' : 'Paste or type a URL'}
            autoComplete="off"
            role={headings.length ? 'combobox' : undefined}
            aria-expanded={headings.length ? matches.length > 0 : undefined}
            aria-controls={headings.length ? 'link-headings' : undefined}
            aria-autocomplete={headings.length ? 'list' : undefined}
            aria-activedescendant={picked ? `link-heading-${active}` : undefined}
            value={url}
            onChange={(e) => {
              const v = e.target.value;
              setUrl(v);
              setActive(fold(v) && !looksLikeUrl(v.trim()) ? 0 : -1);
            }}
            onKeyDown={(e) => {
              if (!matches.length || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
              e.preventDefault();
              setActive((i) => (e.key === 'ArrowDown' ? Math.min(i + 1, matches.length - 1) : Math.max(i - 1, -1)));
            }}
          />
          {matches.length > 0 && (
            <div className="link-headings" ref={listRef}>
              <div className="link-headings-label" id="link-headings-label">
                Headings
              </div>
              <div role="listbox" id="link-headings" aria-labelledby="link-headings-label">
                {matches.map((h, i) => (
                  <button
                    key={h.pos}
                    id={`link-heading-${i}`}
                    type="button"
                    role="option"
                    aria-selected={i === active}
                    tabIndex={-1}
                    className={`link-heading${i === active ? ' is-active' : ''}`}
                    style={{ '--indent': Math.min(h.level - top, 3) } as React.CSSProperties}
                    onMouseDown={(e) => e.preventDefault()}
                    // Only a pointer that moves picks (the box can open under one resting there).
                    onMouseMove={(e) => (e.movementX || e.movementY) && active !== i && setActive(i)}
                    onClick={() => linkTo(h)}
                  >
                    <Hash size={14} aria-hidden />
                    <span className="link-heading-text">{h.text}</span>
                    {h.anchor && h.anchor === current && <Check size={14} strokeWidth={2.4} className="link-heading-current" aria-label="Linked now" />}
                  </button>
                ))}
              </div>
            </div>
          )}
          {isEmptySelection && (
            <>
              <label className="field-label" htmlFor="link-text">
                Text to display
              </label>
              <input id="link-text" className="field" placeholder={picked ? picked.text : 'Optional'} value={text} onChange={(e) => setText(e.target.value)} />
            </>
          )}
          <div className="popover-actions">
            <button type="button" className="btn btn-quiet" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {picked ? 'Link heading' : url.trim() ? 'Apply link' : 'Remove link'}
            </button>
          </div>
        </form>
      </Popover>
    </>
  );
}

/* ---------- image ---------- */

export function ImageMenu({ editor }: { editor: Editor }) {
  const setWidth = (width: number | null) => {
    const { selection } = editor.state;
    if (!(selection instanceof NodeSelection)) return;
    const node = selection.node;
    const ratio = node.attrs.width && node.attrs.height ? node.attrs.height / node.attrs.width : null;
    editor
      .chain()
      .focus()
      .updateAttributes('image', { width, height: width && ratio ? Math.round(width * ratio) : null })
      .run();
  };
  return (
    <BubbleMenu
      editor={editor}
      pluginKey="imageMenu"
      className="floating-toolbar"
      shouldShow={({ editor: e, state }) => e.isEditable && state.selection instanceof NodeSelection && state.selection.node.type.name === 'image'}
      options={{ placement: 'top', offset: 10 }}
    >
      <button type="button" className="tool-text-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => setWidth(320)}>
        Small
      </button>
      <button type="button" className="tool-text-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => setWidth(560)}>
        Medium
      </button>
      <button type="button" className="tool-text-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => setWidth(null)}>
        Original
      </button>
      <span className="tool-gap" aria-hidden />
      <ToolButton label="Delete image" danger onClick={() => editor.chain().focus().deleteSelection().run()}>
        <Trash2 size={16} />
      </ToolButton>
    </BubbleMenu>
  );
}
