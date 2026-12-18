// The document shape the binder's editor stores, rebuilt here so imports are parsed by the same rules before they
// are saved. It holds the nodes and marks an import can produce, under the names and attributes
// src/editor/extensions/core.ts gives them; the editor's interactive parts (menus, node views, dictation) are left
// out, and the panel is the editor's own file. It must stay a subset of the editor's schema, so an imported page
// opens exactly as saved: when core.ts renames or changes a node, change it here too.
import { Extension, getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Details, DetailsContent, DetailsSummary } from '@tiptap/extension-details';
import { Color, TextStyle } from '@tiptap/extension-text-style';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import Image from '@tiptap/extension-image';
import { Panel } from '../src/editor/extensions/Panel.ts';

const cellBackground = {
  background: {
    default: null as string | null,
    parseHTML: (el: HTMLElement) => el.getAttribute('data-background'),
    renderHTML: (attrs: { background: string | null }) => (attrs.background ? { 'data-background': attrs.background } : {}),
  },
};

const ColoredCell = TableCell.extend({
  addAttributes() {
    return { ...this.parent?.(), ...cellBackground };
  },
});
const ColoredHeader = TableHeader.extend({
  addAttributes() {
    return { ...this.parent?.(), ...cellBackground };
  },
});
const KindTable = Table.extend({
  addAttributes() {
    return { ...this.parent?.(), kind: { default: null as string | null, parseHTML: () => null } };
  },
});

/** Headings can carry a link anchor (HeadingLinks.ts); imported ones start without. */
const HeadingAnchor = Extension.create({
  name: 'headingAnchor',
  addGlobalAttributes() {
    return [{ types: ['heading'], attributes: { anchor: { default: null, parseHTML: () => null } } }];
  },
});

export const schema = getSchema([
  StarterKit.configure({
    // The editor's code block is CodeBlockLowlight, stored the same way: a language, 'plaintext' when none is given.
    codeBlock: { defaultLanguage: 'plaintext' },
    heading: { levels: [1, 2, 3, 4, 5, 6] },
    link: { openOnClick: false, autolink: false, defaultProtocol: 'https', HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } },
  }),
  TextStyle,
  Color,
  Highlight.configure({ multicolor: true }),
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  Subscript,
  Superscript,
  TaskList,
  TaskItem.configure({ nested: true }),
  KindTable,
  TableRow,
  ColoredHeader,
  ColoredCell,
  Details.configure({ persist: true }),
  DetailsSummary,
  DetailsContent,
  Panel,
  HeadingAnchor,
  Image.configure({ allowBase64: false }),
]);
