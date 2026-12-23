import { posToDOMRect, type Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AtSign,
  Bold,
  ChevronDown,
  Code,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Plus,
  Redo2,
  RemoveFormatting,
  Smile,
  Strikethrough,
  Subscript as SubIcon,
  Superscript as SupIcon,
  Table2,
  Type,
  Underline as UnderlineIcon,
  Undo2,
  Ellipsis,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { EmojiPicker } from '../components/EmojiPicker';
import { MenuItem, MenuSeparator, Popover, useAnchoredToggle } from '../components/Popover';
import { ToolButton } from './menus';
import { slashItemsFor } from './extensions/SlashCommand';
import { editorBus, supports } from './bus';
import { DictateButton } from './DictateButton';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const MOD = isMac ? '⌘' : 'Ctrl+';
export const ALT = isMac ? '⌥' : 'Alt+';
const SHIFT = isMac ? '⇧' : 'Shift+';

const TEXT_STYLES = [
  { level: 0, label: 'Normal text', key: '0' },
  { level: 1, label: 'Heading 1', key: '1' },
  { level: 2, label: 'Heading 2', key: '2' },
  { level: 3, label: 'Heading 3', key: '3' },
  { level: 4, label: 'Heading 4', key: '4' },
  { level: 5, label: 'Heading 5', key: '5' },
  { level: 6, label: 'Heading 6', key: '6' },
] as const;

export const TEXT_COLORS: { value: string | null; label: string }[] = [
  { value: null, label: 'Default' },
  { value: '#2b5fcc', label: 'Blue' },
  { value: '#0e7c86', label: 'Teal' },
  { value: '#1f7a4d', label: 'Green' },
  { value: '#a85a00', label: 'Orange' },
  { value: '#c0392b', label: 'Red' },
  { value: '#6e3fb5', label: 'Purple' },
  { value: '#5a6380', label: 'Grey' },
  { value: '#5e8de8', label: 'Light blue' },
  { value: '#22a3ad', label: 'Light teal' },
  { value: '#3a9e6c', label: 'Light green' },
  { value: '#d98410', label: 'Light orange' },
  { value: '#e2533f', label: 'Light red' },
  { value: '#8b5ed9', label: 'Light purple' },
];

export const HIGHLIGHTS: { value: string | null; label: string }[] = [
  { value: null, label: 'No highlight' },
  { value: '#fff0b3', label: 'Yellow' },
  { value: '#d3f1e0', label: 'Green' },
  { value: '#dce7fd', label: 'Blue' },
  { value: '#eadffb', label: 'Purple' },
  { value: '#fcdcd6', label: 'Red' },
  { value: '#e6e8ee', label: 'Grey' },
];

function caretAnchor(editor: Editor) {
  const { from, to } = editor.state.selection;
  const rect = posToDOMRect(editor.view, from, to);
  return { getBoundingClientRect: () => rect };
}

export function Toolbar({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      level: ([1, 2, 3, 4, 5, 6] as const).find((l) => e.isActive('heading', { level: l })) ?? 0,
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      code: e.isActive('code'),
      sub: e.isActive('subscript'),
      sup: e.isActive('superscript'),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      task: e.isActive('taskList'),
      link: e.isActive('link'),
      color: (e.getAttributes('textStyle').color as string | undefined) ?? null,
      highlight: (e.getAttributes('highlight').color as string | undefined) ?? null,
      align: (['center', 'right'] as const).find((a) => e.isActive({ textAlign: a })) ?? 'left',
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
      inCode: e.isActive('codeBlock'),
    }),
  });

  const styleMenu = useAnchoredToggle();
  const moreMenu = useAnchoredToggle();
  const colorMenu = useAnchoredToggle();
  const alignMenu = useAnchoredToggle();
  const tableMenu = useAnchoredToggle();
  const insertMenu = useAnchoredToggle();
  const emoji = useAnchoredToggle();
  const [emojiAtCaret, setEmojiAtCaret] = useState<ReturnType<typeof caretAnchor> | null>(null);

  useEffect(
    () =>
      editorBus.on('emoji', () => {
        setEmojiAtCaret(caretAnchor(editor));
      }),
    [editor],
  );

  const run = (fn: (c: ReturnType<Editor['chain']>) => ReturnType<Editor['chain']>) => fn(editor.chain().focus()).run();
  const styleLabel = TEXT_STYLES.find((t) => t.level === s.level)?.label ?? 'Normal text';
  const AlignIcon = s.align === 'center' ? AlignCenter : s.align === 'right' ? AlignRight : AlignLeft;
  const insertEmoji = (e: string) => {
    editor.chain().focus().insertContent(e).run();
    emoji.close();
    setEmojiAtCaret(null);
  };

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      {/* Groups are layout-neutral (display: contents), so a narrow host such as the quick note can drop
          whole groups as it shrinks; anything dropped is still in the + menu, the slash menu or on the keyboard. */}
      <span className="tool-group" data-group="history">
        <ToolButton label="Undo" shortcut={`${MOD}Z`} disabled={!s.canUndo} onClick={() => run((c) => c.undo())}>
          <Undo2 size={17} />
        </ToolButton>
        <ToolButton label="Redo" shortcut={`${MOD}${SHIFT}Z`} disabled={!s.canRedo} onClick={() => run((c) => c.redo())}>
          <Redo2 size={17} />
        </ToolButton>
        <span className="tool-sep" />
      </span>

      <span className="tool-group" data-group="style">
        <button
          ref={styleMenu.ref}
          type="button"
          className={`tool-select${styleMenu.open ? ' is-open' : ''}`}
          aria-haspopup="menu"
          aria-expanded={styleMenu.open}
          data-tip="Text styles"
          disabled={s.inCode}
          onMouseDown={(e) => e.preventDefault()}
          onClick={styleMenu.toggle}
        >
          <span>{styleLabel}</span>
          <ChevronDown size={14} />
        </button>
        <Popover anchor={styleMenu.anchor} open={styleMenu.open} onClose={styleMenu.close} menu className="menu text-style-menu" label="Text styles">
          {TEXT_STYLES.map((t) => (
            <MenuItem
              key={t.level}
              active={s.level === t.level}
              hint={`${MOD}${ALT}${t.key}`}
              onSelect={() => {
                run((c) => (t.level === 0 ? c.setParagraph() : c.setHeading({ level: t.level })));
                styleMenu.close();
              }}
            >
              <span className={`style-preview style-h${t.level}`}>{t.label}</span>
            </MenuItem>
          ))}
        </Popover>
        <span className="tool-sep" />
      </span>

      <span className="tool-group" data-group="format">
        <ToolButton label="Bold" shortcut={`${MOD}B`} active={s.bold} onClick={() => run((c) => c.toggleBold())}>
          <Bold size={17} strokeWidth={2.4} />
        </ToolButton>
        <ToolButton label="Italic" shortcut={`${MOD}I`} active={s.italic} onClick={() => run((c) => c.toggleItalic())}>
          <Italic size={17} />
        </ToolButton>
        <ToolButton label="More formatting" ref={moreMenu.ref} active={moreMenu.open || s.underline || s.strike || s.code || s.sub || s.sup} onClick={moreMenu.toggle} aria-haspopup="menu">
          <Ellipsis size={17} />
        </ToolButton>
        <Popover anchor={moreMenu.anchor} open={moreMenu.open} onClose={moreMenu.close} menu className="menu" label="More formatting">
          <MenuItem icon={<UnderlineIcon size={16} />} hint={`${MOD}U`} active={s.underline} onSelect={() => run((c) => c.toggleUnderline())}>
            Underline
          </MenuItem>
          <MenuItem icon={<Strikethrough size={16} />} hint={`${MOD}${SHIFT}S`} active={s.strike} onSelect={() => run((c) => c.toggleStrike())}>
            Strikethrough
          </MenuItem>
          <MenuItem icon={<Code size={16} />} hint={`${MOD}E`} active={s.code} onSelect={() => run((c) => c.toggleCode())}>
            Code
          </MenuItem>
          <MenuItem icon={<SubIcon size={16} />} hint={`${MOD},`} active={s.sub} onSelect={() => run((c) => c.toggleSubscript())}>
            Subscript
          </MenuItem>
          <MenuItem icon={<SupIcon size={16} />} hint={`${MOD}.`} active={s.sup} onSelect={() => run((c) => c.toggleSuperscript())}>
            Superscript
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            icon={<RemoveFormatting size={16} />}
            onSelect={() => {
              // Every mark but comments: clearing the look of some words doesn't take away what was said about them.
              run((c) =>
                c
                  .command(({ tr, state }) => {
                    const { from, to, empty } = state.selection;
                    if (empty) return true;
                    for (const type of Object.values(state.schema.marks)) if (type.name !== 'comment') tr.removeMark(from, to, type);
                    return true;
                  })
                  .clearNodes(),
              );
              moreMenu.close();
            }}
          >
            Clear formatting
          </MenuItem>
        </Popover>

        <button
          ref={colorMenu.ref}
          type="button"
          className={`tool-btn color-btn${colorMenu.open ? ' is-active' : ''}`}
          aria-label="Text colour"
          aria-haspopup="dialog"
          data-tip="Text colour"
          onMouseDown={(e) => e.preventDefault()}
          onClick={colorMenu.toggle}
        >
          <Type size={16} />
          <span className="color-bar" style={{ background: s.color ?? 'var(--ink)' }} />
        </button>
        <Popover anchor={colorMenu.anchor} open={colorMenu.open} onClose={colorMenu.close} className="swatch-popover" label="Text colour">
          <div className="swatch-title">Text colour</div>
          <div className="swatch-grid">
            {TEXT_COLORS.map((c) => (
              <button
                key={c.label}
                type="button"
                className={`text-swatch${(s.color ?? null) === c.value ? ' is-current' : ''}`}
                style={{ color: c.value ?? 'var(--ink)' }}
                aria-label={c.label}
                data-tip={c.label}
                onClick={() => run((ch) => (c.value ? ch.setColor(c.value) : ch.unsetColor()))}
              >
                A
              </button>
            ))}
          </div>
          <div className="swatch-title">
            <Highlighter size={13} /> Highlight
          </div>
          <div className="swatch-grid">
            {HIGHLIGHTS.map((h) => (
              <button
                key={h.label}
                type="button"
                className={`hl-swatch${(s.highlight ?? null) === h.value ? ' is-current' : ''}${h.value ? '' : ' is-none'}`}
                style={{ background: h.value ?? undefined }}
                aria-label={h.label}
                data-tip={h.label}
                onClick={() => run((ch) => (h.value ? ch.setHighlight({ color: h.value }) : ch.unsetHighlight()))}
              />
            ))}
          </div>
        </Popover>
        <span className="tool-sep" />
      </span>

      <span className="tool-group" data-group="lists">
        <ToolButton label="Bulleted list" shortcut={`${MOD}${SHIFT}8`} active={s.bullet} onClick={() => run((c) => c.toggleBulletList())}>
          <List size={18} />
        </ToolButton>
        <ToolButton data-tool="ordered" label="Numbered list" shortcut={`${MOD}${SHIFT}7`} active={s.ordered} onClick={() => run((c) => c.toggleOrderedList())}>
          <ListOrdered size={18} />
        </ToolButton>
        <ToolButton label="Task list" shortcut={`${MOD}${SHIFT}9`} active={s.task} onClick={() => run((c) => c.toggleTaskList())}>
          <ListChecks size={18} />
        </ToolButton>
        <ToolButton data-tool="align" label="Text alignment" ref={alignMenu.ref} active={alignMenu.open} onClick={alignMenu.toggle} aria-haspopup="menu">
          <AlignIcon size={17} />
        </ToolButton>
        <Popover anchor={alignMenu.anchor} open={alignMenu.open} onClose={alignMenu.close} menu className="menu" label="Text alignment">
          {(
            [
              ['left', 'Align left', AlignLeft],
              ['center', 'Align centre', AlignCenter],
              ['right', 'Align right', AlignRight],
            ] as const
          ).map(([value, label, Icon]) => (
            <MenuItem
              key={value}
              icon={<Icon size={16} />}
              active={s.align === value}
              onSelect={() => {
                run((c) => c.setTextAlign(value));
                alignMenu.close();
              }}
            >
              {label}
            </MenuItem>
          ))}
        </Popover>
        <span className="tool-sep" />
      </span>

      <span className="tool-group" data-group="insert">
        <ToolButton label="Link" shortcut={`${MOD}K`} active={s.link} onClick={() => editorBus.emit('link')}>
          <Link2 size={17} />
        </ToolButton>
        {supports(editor, 'image') && (
          <ToolButton label="Image" onClick={() => editorBus.emit('image')}>
            <ImageIcon size={17} />
          </ToolButton>
        )}
        {supports(editor, 'mention') && (
          <ToolButton label="Link to a page" shortcut="@" onClick={() => run((c) => c.insertContent(' @'))}>
            <AtSign size={17} />
          </ToolButton>
        )}
        <ToolButton label="Emoji" ref={emoji.ref} active={emoji.open} onClick={emoji.toggle}>
          <Smile size={17} />
        </ToolButton>
        <Popover
          anchor={emojiAtCaret ?? emoji.anchor}
          open={emoji.open || !!emojiAtCaret}
          onClose={() => {
            emoji.close();
            setEmojiAtCaret(null);
          }}
          className="emoji-popover"
          label="Emoji"
        >
          <EmojiPicker onPick={insertEmoji} />
        </Popover>
        <ToolButton label="Table" ref={tableMenu.ref} active={tableMenu.open} onClick={tableMenu.toggle} aria-haspopup="dialog">
          <Table2 size={17} />
        </ToolButton>
        <Popover anchor={tableMenu.anchor} open={tableMenu.open} onClose={tableMenu.close} className="table-picker-popover" label="Insert table">
          <TablePicker
            onPick={(rows, cols) => {
              run((c) => c.insertTable({ rows, cols, withHeaderRow: true }));
              tableMenu.close();
            }}
          />
        </Popover>
      </span>

      <DictateButton editor={editor} />
      <button
        ref={insertMenu.ref}
        type="button"
        className={`tool-insert${insertMenu.open ? ' is-open' : ''}`}
        aria-haspopup="menu"
        aria-expanded={insertMenu.open}
        data-tip="Insert elements  /"
        onMouseDown={(e) => e.preventDefault()}
        onClick={insertMenu.toggle}
      >
        <Plus size={16} strokeWidth={2.4} />
        <ChevronDown size={14} />
      </button>
      <Popover anchor={insertMenu.anchor} open={insertMenu.open} onClose={insertMenu.close} menu className="menu insert-menu" label="Insert elements" placement="bottom-end">
        <InsertList
          editor={editor}
          onDone={() => insertMenu.close()}
        />
      </Popover>
    </div>
  );
}

function InsertList({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const items = useMemo(() => slashItemsFor(editor).filter((i) => !['p', 'h1', 'h2', 'h3', 'ul', 'ol'].includes(i.id)), [editor]);
  return (
    <>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <MenuItem
            key={item.id}
            icon={
              <span className={`slash-icon is-small${item.tone ? ` tone-${item.tone}` : ''}`}>
                <Icon size={15} strokeWidth={1.75} />
              </span>
            }
            hint={item.hint}
            onSelect={() => {
              onDone();
              const { from } = editor.state.selection;
              item.run(editor, { from, to: from });
            }}
          >
            {item.title}
          </MenuItem>
        );
      })}
    </>
  );
}

function TablePicker({ onPick }: { onPick: (rows: number, cols: number) => void }) {
  const [hover, setHover] = useState<[number, number]>([3, 3]);
  const MAX = 8;
  return (
    <div className="table-picker">
      <div className="table-picker-grid" onMouseLeave={() => setHover([3, 3])}>
        {Array.from({ length: MAX * MAX }, (_, i) => {
          const r = Math.floor(i / MAX) + 1;
          const c = (i % MAX) + 1;
          const on = r <= hover[0] && c <= hover[1];
          return (
            <button
              key={i}
              type="button"
              className={`tp-cell${on ? ' is-on' : ''}`}
              aria-label={`${r} by ${c} table`}
              onMouseEnter={() => setHover([r, c])}
              onFocus={() => setHover([r, c])}
              onClick={() => onPick(r, c)}
            />
          );
        })}
      </div>
      <div className="table-picker-label">
        {hover[0]} × {hover[1]} table
      </div>
    </div>
  );
}
