import { closeHistory } from '@tiptap/pm/history';
import { Fragment, Slice, type Node as PMNode, type Schema } from '@tiptap/pm/model';
import { Selection, TextSelection } from '@tiptap/pm/state';
import type { Editor, JSONContent } from '@tiptap/react';
import { useSyncExternalStore } from 'react';
import type { ChatStep } from '../lib/context';

/**
 * Ask Claude, shared by the binder and the quick note. Each surface says how a request reaches the Claude CLI
 * (the binder asks its server; the quick note goes through the desktop app to the same server).
 */
export interface AiRequest {
  prompt: string;
  /** Text selected in the note, which the request is about (for a tidy: the dictation). */
  context?: string;
  /**
   * 'tidy' cleans up a dictation given as `context`, keeping its words; 'chat' talks about a note (see ChatPanel);
   * 'diagram' draws the note in `prompt` as Mermaid (see DiagramMenu).
   */
  task?: 'tidy' | 'chat' | 'diagram';
  /** For a chat: the context sources Claude may look things up in (ids). Where the surface offers them. */
  sources?: string[];
}

export interface AiService {
  /** Why Claude can't be asked right now (CLI missing, server not running), or null when it can. */
  check(): Promise<string | null>;
  /** What Claude wrote. Rejects with a message to show, or when `signal` aborts. */
  ask(request: AiRequest, signal: AbortSignal): Promise<string>;
  /**
   * The same, heard as it is written: `onText` gets each new piece, and `onStep` each thing Claude looks at in a
   * chat's sources. Where offered (the binder); else use ask.
   */
  stream?(request: AiRequest, onText: (text: string) => void, signal: AbortSignal, onStep?: (step: ChatStep) => void): Promise<string>;
}

let service: AiService | null = null;
const watchers = new Set<() => void>();

export function provideAi(next: AiService) {
  service = next;
  watchers.forEach((fn) => fn());
  return () => {
    if (service !== next) return;
    service = null;
    watchers.forEach((fn) => fn());
  };
}

export const aiAvailable = () => service !== null;
/** For buttons that show only when Claude can be asked, and should appear as soon as it can. */
export function useAiAvailable() {
  return useSyncExternalStore(
    (fn) => {
      watchers.add(fn);
      return () => watchers.delete(fn);
    },
    aiAvailable,
  );
}
export const aiService = () => service;

/* ---------------- Claude's Markdown, as the note's own blocks ---------------- */

const BULLET = /^\s*[-*+]\s+/;
const TASK = /^\s*[-*+]\s+\[( |x|X)\]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;
const HEADING = /^(#{1,6})\s+(.*)$/;
const QUOTE = /^\s*>\s?/;
const FENCE = /^\s*```\s*([\w+#.-]*)\s*$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const startsBlock = (line: string) => BULLET.test(line) || NUMBER.test(line) || HEADING.test(line) || QUOTE.test(line) || FENCE.test(line) || RULE.test(line);
/** A table's divider row, under its header: | --- | :---: | ---: | */
const TABLE_DIVIDER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

/** A table row's cells: the text between its pipes, outer pipes dropped; \| stays in the cell as a pipe. */
function tableCells(row: string): string[] {
  const body = row.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  return body.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

/** Whether a table starts at this row: a row with pipes, then a divider with as many columns. */
function tableAt(rows: string[], i: number): boolean {
  const head = rows[i];
  const divider = rows[i + 1];
  return head?.includes('|') && divider?.includes('|') && TABLE_DIVIDER.test(divider) ? tableCells(head).length === tableCells(divider).length : false;
}

const INLINE = /(⟦\d+[^⟧\n]*⟧|\*\*[^*\n]+\*\*|__[^_\n]+__|`[^`\n]+`|\[[^\]\n]+\]\((?:https?:|mailto:)[^)\s]+\)|\*[^*\s][^*\n]*\*|_[^_\s][^_\n]*_)/g;

/** What a reply is read with: the editor's schema, and the note's own items its placeholders stand for. */
type Ctx = { schema: Schema; atoms: JSONContent[] };
const BLOCK = '__aiBlock'; // a placeholder for a block item, put back in place of its paragraph

/** Bold, italic, code, links and placeholders inside a line; everything else stays as written. */
function inline(text: string, { schema, atoms }: Ctx): JSONContent[] {
  const out: JSONContent[] = [];
  const push = (t: string, marks?: JSONContent['marks']) => t && out.push(marks?.length ? { type: 'text', text: t, marks } : { type: 'text', text: t });
  const mark = (name: string, attrs?: Record<string, unknown>) => (schema.marks[name] ? [{ type: name, ...(attrs ? { attrs } : {}) }] : undefined);
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('⟦')) {
      const atom = atoms[Number(tok.match(/^⟦(\d+)/)?.[1]) - 1];
      if (atom?.type && schema.nodes[atom.type]?.isInline) out.push(atom);
      else if (atom) out.push({ type: BLOCK, attrs: { node: atom } });
    } else if (tok.startsWith('**') || tok.startsWith('__')) push(tok.slice(2, -2), mark('bold'));
    else if (tok.startsWith('`')) push(tok.slice(1, -1), mark('code'));
    else if (tok.startsWith('[')) {
      const [, label, href] = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/) ?? [];
      push(label ?? tok, href ? mark('link', { href }) : undefined);
    } else push(tok.slice(1, -1), mark('italic'));
    last = (m.index ?? 0) + tok.length;
  }
  push(text.slice(last));
  return out;
}

/** Lines joined with line breaks, as one paragraph. */
function lines(rows: string[], ctx: Ctx): JSONContent[] {
  const out: JSONContent[] = [];
  rows.forEach((row, i) => {
    if (i && ctx.schema.nodes.hardBreak) out.push({ type: 'hardBreak' });
    else if (i) out.push({ type: 'text', text: ' ' });
    out.push(...inline(row, ctx));
  });
  return out;
}

const para = (content: JSONContent[]): JSONContent => {
  const kept = content.filter((c) => c.type !== BLOCK);
  return kept.length ? { type: 'paragraph', content: kept } : { type: 'paragraph' };
};
/** A paragraph that is only a block item's placeholder becomes that item again (an image, a table). */
const topPara = (content: JSONContent[]): JSONContent => {
  const blocks = content.filter((c) => c.type === BLOCK);
  const alone = blocks.length === 1 && content.every((c) => c.type === BLOCK || (c.type === 'text' && !c.text?.trim()));
  return alone ? (blocks[0].attrs!.node as JSONContent) : para(content);
};

/**
 * A Markdown table starting at `start` (see tableAt), as the note's own table: its first row as headers, every row
 * as wide as the header, the divider's :--: and --: as centred and right-aligned cells, and <br> as a line break.
 */
function table(rows: string[], start: number, ctx: Ctx): JSONContent {
  const { schema } = ctx;
  const width = tableCells(rows[start]).length;
  const aligns = tableCells(rows[start + 1]).map((d) => (d.endsWith(':') ? (d.startsWith(':') ? 'center' : 'right') : null));
  const canAlign = 'textAlign' in (schema.nodes.paragraph?.spec.attrs ?? {});
  const body: string[] = [];
  for (let i = start + 2; i < rows.length && rows[i].trim() && rows[i].includes('|'); i++) body.push(rows[i]);
  const row = (line: string, type: string): JSONContent => {
    const cells = tableCells(line);
    return {
      type: 'tableRow',
      content: Array.from({ length: width }, (_, col) => {
        const p = para(lines((cells[col] ?? '').split(/\s*<br\s*\/?>\s*/i).filter(Boolean), ctx));
        if (aligns[col] && canAlign) p.attrs = { textAlign: aligns[col] };
        return { type, content: [p] };
      }),
    };
  };
  return {
    type: 'table',
    content: [row(rows[start], schema.nodes.tableHeader ? 'tableHeader' : 'tableCell'), ...body.map((r) => row(r, 'tableCell'))],
  };
}

/**
 * Turns the Markdown Claude writes into blocks this editor holds; anything it can't hold becomes paragraphs.
 * `atoms` are the note's own items behind placeholders like ⟦2 status: Done⟧ (see selectionMarkdown).
 */
export function markdownToNodes(markdown: string, schema: Schema, atoms: JSONContent[] = []): JSONContent[] {
  const ctx: Ctx = { schema, atoms };
  const has = (type: string) => Boolean(schema.nodes[type]);
  const rows = markdown.replace(/\r\n?/g, '\n').split('\n');
  const out: JSONContent[] = [];
  let i = 0;
  const run = (test: RegExp) => {
    const items: string[] = [];
    while (i < rows.length && test.test(rows[i])) items.push(rows[i++]);
    return items;
  };
  while (i < rows.length) {
    const row = rows[i];
    if (!row.trim()) {
      i++;
      continue;
    }
    const fence = row.match(FENCE);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < rows.length && !/^\s*```\s*$/.test(rows[i])) body.push(rows[i++]);
      i++;
      const code = body.join('\n');
      if (has('codeBlock')) out.push({ type: 'codeBlock', attrs: { language: fence[1] || null }, ...(code ? { content: [{ type: 'text', text: code }] } : {}) });
      else body.forEach((b) => out.push(para(b ? [{ type: 'text', text: b }] : [])));
      continue;
    }
    const heading = row.match(HEADING);
    if (heading) {
      const content = para(inline(heading[2].trim(), ctx)).content ?? [];
      out.push(has('heading') ? { type: 'heading', attrs: { level: Math.min(3, heading[1].length) }, ...(content.length ? { content } : {}) } : para(content));
      i++;
      continue;
    }
    if (RULE.test(row)) {
      if (has('horizontalRule')) out.push({ type: 'horizontalRule' });
      i++;
      continue;
    }
    if (TASK.test(row) && has('taskList')) {
      const items = run(TASK).map((r) => {
        const checked = /\[(x|X)\]/.test(r.match(TASK)![0]);
        return { type: 'taskItem', attrs: { checked }, content: [para(inline(r.replace(TASK, ''), ctx))] };
      });
      out.push({ type: 'taskList', content: items });
      continue;
    }
    if (BULLET.test(row) || NUMBER.test(row)) {
      const ordered = NUMBER.test(row);
      const items = run(ordered ? NUMBER : BULLET).map((r) => ({ type: 'listItem', content: [para(inline(r.replace(ordered ? NUMBER : BULLET, '').replace(/^\[( |x|X)\]\s+/, ''), ctx))] }));
      const type = ordered ? 'orderedList' : 'bulletList';
      if (has(type)) out.push({ type, content: items });
      else items.forEach((item) => out.push(item.content[0]));
      continue;
    }
    if (QUOTE.test(row)) {
      const quoted = run(QUOTE).map((r) => r.replace(QUOTE, ''));
      const body = para(lines(quoted.filter((q) => q.trim()), ctx));
      out.push(has('blockquote') ? { type: 'blockquote', content: [body] } : body);
      continue;
    }
    if (has('table') && has('tableRow') && has('tableCell') && tableAt(rows, i)) {
      out.push(table(rows, i, ctx));
      i += 2;
      while (i < rows.length && rows[i].trim() && rows[i].includes('|')) i++;
      continue;
    }
    const text: string[] = [];
    while (i < rows.length && rows[i].trim() && !(text.length && (startsBlock(rows[i]) || tableAt(rows, i)))) text.push(rows[i++].trim());
    out.push(topPara(lines(text, ctx)));
  }
  return out.length ? out : [para([])];
}

/**
 * Puts Claude's reply in the note: in place of the empty line it was asked from, or just after the line or
 * selection it was asked about, at the nearest place that can hold whole blocks.
 */
export function insertReply(editor: Editor, nodes: JSONContent[], at: { from: number; to: number }) {
  const { doc, schema } = editor.state;
  const $to = doc.resolve(Math.max(0, Math.min(at.to, doc.content.size)));
  const parent = $to.parent;
  if (at.from === at.to && parent.type.name === 'paragraph' && parent.content.size === 0 && $to.depth > 0) {
    return editor.chain().focus().insertContentAt({ from: $to.before(), to: $to.after() }, nodes).scrollIntoView().run();
  }
  for (let depth = $to.depth; depth > 0; depth--) {
    const pos = $to.after(depth);
    const $pos = doc.resolve(pos);
    if ($pos.parent.canReplaceWith($pos.index(), $pos.index(), schema.nodes.paragraph)) {
      return editor.chain().focus().insertContentAt(pos, nodes).scrollIntoView().run();
    }
  }
  return editor.chain().focus().insertContentAt(doc.content.size, nodes).scrollIntoView().run();
}

/* ---------------- selected text, as Markdown for Claude ---------------- */

const LISTS = new Set(['bulletList', 'orderedList', 'taskList']);

/** A selection, without a stray end in the next line or a start at the end of the line before. */
export function normalizeRange(doc: PMNode, from: number, to: number) {
  if (to <= from) return { from, to };
  const $to = doc.resolve(to);
  if ($to.depth > 0 && $to.parent.isTextblock && $to.parentOffset === 0) {
    const back = Selection.findFrom(doc.resolve($to.before()), -1, true);
    if (back && back.from > from) to = back.from;
  }
  const $from = doc.resolve(from);
  if ($from.depth > 0 && $from.parent.isTextblock && $from.parentOffset === $from.parent.content.size) {
    const next = Selection.findFrom(doc.resolve($from.after()), 1, true);
    if (next && next.from < to) from = next.from;
  }
  return { from, to };
}

/**
 * The text between `from` and `to` as Markdown, for Claude. Items that aren't text (status labels, dates, page
 * links, secrets, images, tables) go as numbered placeholders, ⟦2 status: Done⟧; `atoms` holds them, so the reply
 * gets them back as they were. A secret's placeholder never carries its value.
 */
export function selectionMarkdown(doc: PMNode, from: number, to: number): { markdown: string; atoms: JSONContent[] } {
  // With its parents, so text inside one paragraph still comes as that paragraph (and a list item as its list).
  // Inside a table cell, a panel or an expand, only the selected lines matter, not the box around them.
  let content = doc.slice(from, to, true).content;
  while (content.childCount === 1) {
    const only = content.firstChild!;
    if (only.isTextblock || only.isAtom || LISTS.has(only.type.name) || only.type.name === 'blockquote') break;
    content = only.content;
  }
  return toMarkdown(content, false);
}

/**
 * The whole note, for Claude to read (a summary, its action items): tables, panels and expands with what is in
 * them, images as "[image]", and a secret as "[secret]", never its value. Labels, dates and page links stay
 * placeholders, so an answer that mentions one gets the real thing back. A summary Claude wrote earlier is left
 * out; so, for action items, is the Action items list, which comes separately as `listed`.
 */
export function noteMarkdown(doc: PMNode, forActions = false): { markdown: string; atoms: JSONContent[]; words: number; listed: string } {
  const summary = topSummary(doc);
  const actions = forActions ? actionItemsSection(doc) : null;
  const kept: PMNode[] = [];
  doc.forEach((node, offset) => {
    if (summary && offset < summary.to) return;
    if (actions && offset >= actions.from && offset < actions.to) return;
    kept.push(node);
  });
  const atoms: JSONContent[] = [];
  const { markdown } = toMarkdown(Fragment.fromArray(kept), true, atoms);
  const listed = actions ? toMarkdown(Fragment.from(actions.list), true, atoms).markdown : '';
  const words = kept.reduce((n, node) => n + node.textBetween(0, node.content.size, ' ', ' ').split(/\s+/).filter(Boolean).length, 0);
  return { markdown, atoms, words, listed };
}

/** All of the note as it is, for a conversation about it (the same reading as noteMarkdown, leaving nothing out). */
export function wholeNoteMarkdown(doc: PMNode): { markdown: string; atoms: JSONContent[] } {
  return toMarkdown(doc.content, true);
}

/** Placeholders written back as what they stand for ("⟦2 status: Done⟧" → "Done"), for text kept to read again. */
export const withoutPlaceholders = (text: string) =>
  text.replace(/⟦\d+ ([^⟧]*)⟧/g, (_m, what: string) => what.replace(/^(status|date|page link): /, '').replace(/^secret, hidden$/, '[secret]'));

function toMarkdown(content: Fragment, read: boolean, atoms: JSONContent[] = []): { markdown: string; atoms: JSONContent[] } {
  const token = (node: PMNode) => {
    const name = node.type.name;
    if (read && name === 'secret') return '[secret]';
    if (read && name === 'image') return node.attrs.alt ? `[image: ${node.attrs.alt}]` : '[image]';
    if (read && node.isBlock) return `[${name}]`;
    atoms.push(node.toJSON());
    const a = node.attrs;
    const what =
      name === 'secret' ? 'secret, hidden' : name === 'status' ? `status: ${a.text}` : name === 'date' ? `date: ${a.date ?? ''}` : name === 'mention' ? `page link: ${a.label ?? ''}` : name;
    return `⟦${atoms.length} ${what}⟧`;
  };
  // Marks go around the words, never around the spaces next to them ("**bold** text", not "**bold **text").
  const wrap = (text: string, open: string, close = open) => {
    const [, lead, core, trail] = text.match(/^(\s*)([\s\S]*?)(\s*)$/) ?? ['', '', text, ''];
    return core ? `${lead}${open}${core}${close}${trail}` : text;
  };
  const text = (node: PMNode) => {
    let s = node.text ?? '';
    const mark = (name: string) => node.marks.find((m) => m.type.name === name);
    if (mark('code')) s = wrap(s, '`');
    else {
      if (mark('italic')) s = wrap(s, '*');
      if (mark('bold')) s = wrap(s, '**');
    }
    const link = mark('link');
    return link ? wrap(s, '[', `](${link.attrs.href})`) : s;
  };
  const inlineMd = (node: PMNode) => {
    let out = '';
    node.forEach((child) => {
      out += child.isText ? text(child) : child.type.name === 'hardBreak' ? '\n' : token(child);
    });
    return out;
  };
  const block = (node: PMNode, indent: string): string[] => {
    const name = node.type.name;
    if (name === 'codeBlock') return [`${indent}\`\`\`${node.attrs.language ?? ''}`, ...node.textContent.split('\n').map((l) => indent + l), `${indent}\`\`\``];
    if (node.isTextblock) {
      const prefix = name === 'heading' ? `${'#'.repeat(node.attrs.level ?? 1)} ` : '';
      return (prefix + inlineMd(node)).split('\n').map((l) => indent + l);
    }
    if (name === 'horizontalRule') return [`${indent}---`];
    if (LISTS.has(name)) {
      const out: string[] = [];
      node.forEach((item, _offset, i) => {
        const bullet = name === 'orderedList' ? `${(node.attrs.start ?? 1) + i}. ` : name === 'taskList' ? `- [${item.attrs.checked ? 'x' : ' '}] ` : '- ';
        let first = true;
        item.forEach((child) => {
          const rows = block(child, `${indent}  `);
          if (first && child.isTextblock && rows.length) {
            rows[0] = indent + bullet + rows[0].slice(indent.length + 2);
            first = false;
          }
          out.push(...rows);
        });
      });
      return out;
    }
    if (name === 'blockquote') {
      const out: string[] = [];
      node.forEach((child) => out.push(...block(child, '').map((l) => `${indent}> ${l}`)));
      return out;
    }
    if (read && name === 'table') {
      const out: string[] = [];
      node.forEach((row, _offset, r) => {
        const cells: string[] = [];
        row.forEach((cell) => {
          const lines: string[] = [];
          cell.forEach((child) => lines.push(...block(child, '').filter((l) => l.trim())));
          cells.push(lines.join(' ').replace(/\|/g, '\\|'));
        });
        out.push(`${indent}| ${cells.join(' | ')} |`);
        if (r === 0) out.push(`${indent}|${cells.map(() => ' --- ').join('|')}|`);
      });
      return out;
    }
    // Reading the note, a tab is its title over what is in it (all of a page's tabs, not just the one showing).
    if (read && name === 'tab') {
      const out = [`${indent}**Tab: ${String(node.attrs.title ?? '')}**`];
      node.forEach((child) => out.push('', ...block(child, indent)));
      return out;
    }
    // Reading the note, a box (a panel, an expand) is what is in it.
    if (read && !node.isAtom && node.childCount) {
      const out: string[] = [];
      node.forEach((child, _offset, i) => {
        if (i) out.push('');
        out.push(...block(child, indent));
      });
      return out;
    }
    return [indent + token(node)];
  };
  const rows: string[] = [];
  content.forEach((node, _offset, i) => {
    if (i) rows.push('');
    rows.push(...block(node, ''));
  });
  return { markdown: rows.join('\n').trim(), atoms };
}

/**
 * Puts Claude's version in place of the text it was asked about, the way pasting it there would, as one undo
 * step. The new text is left selected. Returns where it went.
 */
export function replaceWithReply(editor: Editor, range: { from: number; to: number }, nodes: JSONContent[]) {
  const { state, view } = editor;
  const tr = state.tr;
  closeHistory(tr);
  tr.replaceRange(range.from, range.to, Slice.maxOpen(Fragment.fromJSON(state.schema, nodes)));
  const from = tr.mapping.map(range.from, -1);
  const to = tr.mapping.map(range.to, 1);
  tr.setSelection(TextSelection.between(tr.doc.resolve(from), tr.doc.resolve(to))).scrollIntoView();
  view.dispatch(tr);
  view.focus();
  return { from, to };
}

/* ---------------- a summary of the whole note ---------------- */

const SUMMARY_TITLE = 'Summary';

/** Claude's summary, as it sits in the note: a note panel headed "Summary". */
export function summaryBlock(nodes: JSONContent[]): JSONContent {
  return {
    type: 'panel',
    attrs: { type: 'note' },
    content: [{ type: 'paragraph', content: [{ type: 'text', marks: [{ type: 'bold' }], text: SUMMARY_TITLE }] }, ...nodes],
  };
}

/** A summary put there earlier: a panel at the very top of the note whose first line is "Summary". */
export function topSummary(doc: PMNode): { from: number; to: number } | null {
  const first = doc.firstChild;
  if (!first || first.type.name !== 'panel' || first.firstChild?.textContent.trim() !== SUMMARY_TITLE) return null;
  return { from: 0, to: first.nodeSize };
}

/** Puts the summary at the top of the note, in place of an earlier one, as one undo step. */
export function putSummaryAtTop(editor: Editor, nodes: JSONContent[]) {
  const { state, view } = editor;
  const block = state.schema.nodeFromJSON(summaryBlock(nodes));
  const tr = state.tr;
  closeHistory(tr);
  const earlier = topSummary(state.doc);
  if (earlier) tr.replaceWith(earlier.from, earlier.to, block);
  else tr.insert(0, block);
  tr.setSelection(Selection.near(tr.doc.resolve(block.nodeSize))).scrollIntoView();
  view.dispatch(tr);
  view.focus();
}

/* ---------------- the note's action items ---------------- */

const ACTIONS_TITLE = 'Action items';

/** Claude's answer as one checklist: its checklist items, and any plain list items as unticked ones. */
export function asChecklist(nodes: JSONContent[]): JSONContent[] {
  const items: JSONContent[] = [];
  const gather = (list: JSONContent[]) =>
    list.forEach((node) => {
      if (node.type === 'taskList') items.push(...(node.content ?? []));
      else if (node.type === 'bulletList' || node.type === 'orderedList')
        (node.content ?? []).forEach((li) => items.push({ type: 'taskItem', attrs: { checked: false }, content: li.content }));
    });
  gather(nodes);
  return items.length ? [{ type: 'taskList', content: items }] : [];
}

/** The action items, as they sit in the note: an "Action items" heading over the checklist. */
export function actionItemsBlocks(nodes: JSONContent[]): JSONContent[] {
  return [{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: ACTIONS_TITLE }] }, ...nodes];
}

/** An Action items list put there earlier: a heading "Action items" with a checklist straight under it. */
export function actionItemsSection(doc: PMNode): { from: number; to: number; list: PMNode } | null {
  let found: { from: number; to: number; list: PMNode } | null = null;
  doc.forEach((node, offset, i) => {
    if (found || node.type.name !== 'heading' || node.textContent.trim() !== ACTIONS_TITLE) return;
    const next = i + 1 < doc.childCount ? doc.child(i + 1) : null;
    if (next?.type.name === 'taskList') found = { from: offset, to: offset + node.nodeSize + next.nodeSize, list: next };
  });
  return found;
}

/**
 * Puts the action items at the end of the note (above the empty line kept for typing), or in place of an
 * earlier Action items list, as one undo step.
 */
export function putActionItems(editor: Editor, nodes: JSONContent[]) {
  const { state, view } = editor;
  const { doc } = state;
  const blocks = Fragment.fromJSON(state.schema, actionItemsBlocks(nodes));
  const tr = state.tr;
  closeHistory(tr);
  const earlier = actionItemsSection(doc);
  let at: number;
  if (earlier) {
    at = earlier.from;
    tr.replaceWith(earlier.from, earlier.to, blocks);
  } else {
    const last = doc.lastChild;
    at = doc.childCount > 1 && last?.type.name === 'paragraph' && last.content.size === 0 ? doc.content.size - last.nodeSize : doc.content.size;
    tr.insert(at, blocks);
  }
  tr.setSelection(Selection.near(tr.doc.resolve(at + blocks.size), -1)).scrollIntoView();
  view.dispatch(tr);
  view.focus();
}
