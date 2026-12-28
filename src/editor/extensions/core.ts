import type { Extensions } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Details, DetailsContent, DetailsSummary } from '@tiptap/extension-details';
import { CharacterCount, Placeholder } from '@tiptap/extensions';
import { Color, TextStyle } from '@tiptap/extension-text-style';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import Typography from '@tiptap/extension-typography';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Code from '@tiptap/extension-code';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { common, createLowlight } from 'lowlight';
import { Panel } from './Panel';
import { Status } from './Status';
import { DateNode } from './DateNode';
import { Reminder } from './Reminder';
import { SlashCommand } from './SlashCommand';
import { CodeBlockView } from './CodeBlockView';
import { TaskTable } from './TaskTable';
import { AiTarget } from './AiTarget';
import { Secret } from './Secret';
import { HeadingLinks, type HeadingLinksOptions } from './HeadingLinks';
import { PasteColors } from './PasteColors';
import { DictationDraftExtension } from './DictationDraft';
import { ListJoin } from './ListJoin';
import { Comment } from './Comment';
import { Tab, Tabs } from './Tabs';
import { CanvasBoardNode, WorkbookBoardNode } from './Boards';

const lowlight = createLowlight(common);

/** A tint behind a table cell or a whole code block, by key (tints.ts). */
const tint = {
  background: {
    default: null as string | null,
    parseHTML: (el: HTMLElement) => el.getAttribute('data-background'),
    renderHTML: (attrs: { background: string | null }) =>
      attrs.background ? { 'data-background': attrs.background } : {},
  },
};

const ColoredCell = TableCell.extend({
  addAttributes() {
    return { ...this.parent?.(), ...tint };
  },
});
const ColoredHeader = TableHeader.extend({
  addAttributes() {
    return { ...this.parent?.(), ...tint };
  },
});

/** A table can be a kind of table the editor looks after, such as a task table (see TaskTable). */
const KindTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      kind: {
        default: null as string | null,
        parseHTML: (el: HTMLElement) => el.getAttribute('data-kind'),
        renderHTML: (attrs: { kind: string | null }) => (attrs.kind ? { 'data-kind': attrs.kind } : {}),
      },
    };
  },
});

type PlaceholderFn = (props: { node: PMNode; editor: Editor }) => string;

/**
 * Everything both editors share: the binder's pages and the quick note. Images and page mentions are added by each
 * editor with its own storage and page list (imageBlock() and pageMention()); menus check the schema and offer
 * just what the editor holds. The Claude import plugin's schema (mcp/schema.ts) copies the node and mark names and
 * attributes set here: renaming or changing one means the same change there, then `npm run mcp:build`.
 */
export function coreExtensions({
  placeholder,
  headingLinks,
}: {
  placeholder: PlaceholderFn;
  /** Where headings can be linked and what to do with a link (see HeadingLinks.ts); without it, none can be. */
  headingLinks?: Partial<HeadingLinksOptions>;
}): Extensions {
  return [
    StarterKit.configure({
      codeBlock: false,
      code: false,
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      link: { openOnClick: false, autolink: true, linkOnPaste: true, defaultProtocol: 'https', HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } },
      dropcursor: { width: 2, class: 'drop-cursor' },
    }),
    // Inline code keeps out every other mark, as it always has, but a comment: words with a comment can include it.
    Code.extend({ excludes: 'bold italic underline strike link textStyle highlight subscript superscript' }),
    TextStyle,
    Color,
    Highlight.configure({ multicolor: true }),
    Comment,
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Subscript,
    Superscript,
    Typography,
    TaskList,
    TaskItem.configure({ nested: true }),
    KindTable.configure({ resizable: true, cellMinWidth: 72, HTMLAttributes: { class: 'doc-table' } }),
    TableRow,
    ColoredHeader,
    ColoredCell,
    TaskTable,
    AiTarget,
    // Words in code can be made bold, italic, underlined or struck through, and given a text colour or a highlight,
    // from the toolbar as anywhere, and take comments; links, inline code and the rest stay out. A colour given wins over the syntax
    // colours (editor.css). The whole block can take a tint behind it, from its own bar (CodeBlockView).
    CodeBlockLowlight.extend({
      marks: 'bold italic underline strike textStyle highlight comment',
      addAttributes() {
        return { ...this.parent?.(), ...tint };
      },
      addNodeView() {
        return ReactNodeViewRenderer(CodeBlockView);
      },
      addKeyboardShortcuts() {
        return {
          ...this.parent?.(),
          // ⇧⌥F, as in VS Code: formats the block the cursor is in, through its Format button, which shows how it went.
          'Shift-Alt-f': ({ editor }) => {
            const { selection } = editor.state;
            const pos =
              selection instanceof NodeSelection && selection.node.type.name === 'codeBlock'
                ? selection.from
                : selection.$from.parent.type.name === 'codeBlock'
                  ? selection.$from.before()
                  : null;
            if (pos === null || !editor.isEditable) return false;
            const dom = editor.view.nodeDOM(pos);
            const button = dom instanceof HTMLElement ? dom.querySelector<HTMLButtonElement>('.code-format') : null;
            button?.click();
            return Boolean(button);
          },
        };
      },
    }).configure({ lowlight, defaultLanguage: 'plaintext' }),
    Details.configure({ persist: true, openWithoutDelay: true, HTMLAttributes: { class: 'expand' } }),
    DetailsSummary,
    DetailsContent,
    Panel,
    Tabs,
    Tab,
    // A canvas or a workbook in a tab of its own, kept in the page.
    CanvasBoardNode,
    WorkbookBoardNode,
    Status,
    Secret,
    DateNode,
    Reminder,
    SlashCommand,
    HeadingLinks.configure(headingLinks ?? {}),
    PasteColors,
    DictationDraftExtension,
    ListJoin,
    CharacterCount,
    Placeholder.configure({
      includeChildren: true,
      placeholder: ({ node, editor }) => {
        if (node.type.name === 'heading') return `Heading ${node.attrs.level}`;
        if (node.type.name === 'detailsSummary') return 'Expand title';
        // Only a line of text shows the hint. A code block has its own bar, which the hint would sit on top of.
        if (!node.isTextblock || node.type.spec.code) return '';
        return placeholder({ node, editor });
      },
    }),
  ];
}
