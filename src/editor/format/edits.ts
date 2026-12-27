import type { Editor } from '@tiptap/core';
import type { Mark, Node as PMNode } from '@tiptap/pm/model';
import { canFormat, formatCode, FormatError, looksLikeJson } from './formatters';

/** A stretch of the old text and what goes there instead, as offsets into the block's text. */
export interface TextEdit {
  from: number;
  to: number;
  text: string;
}

/** Words, numbers and single marks of punctuation: what a formatter moves around but seldom changes. */
const TOKEN = /[\p{L}\p{N}_$]+|[^\s\p{L}\p{N}_$]/gu;

function tokens(text: string): { value: string; start: number; end: number }[] {
  return Array.from(text.matchAll(TOKEN), (m) => ({ value: m[0], start: m.index, end: m.index + m[0].length }));
}

/**
 * The fewest changes that turn `before` into `after`. Whatever a formatter leaves alone (in practice every
 * word, and most punctuation) stays where it is, so the colours, highlights and comments on it stay too; what
 * changes is the space between, and the odd quote or semicolon. Null when the two are too far apart to match
 * up quickly, for a caller to replace the whole text instead.
 */
export function textEdits(before: string, after: string, maxEdits = 2000): TextEdit[] | null {
  const a = tokens(before);
  const b = tokens(after);
  const pairs = matchTokens(
    a.map((t) => t.value),
    b.map((t) => t.value),
    maxEdits,
  );
  if (!pairs) return null;
  const edits: TextEdit[] = [];
  let oldAt = 0;
  let newAt = 0;
  const gap = (oldEnd: number, newEnd: number) => {
    const was = before.slice(oldAt, oldEnd);
    const now = after.slice(newAt, newEnd);
    if (was !== now) {
      // Keep the edit to the part that differs: a space that becomes a space and a line break adds only the break.
      let head = 0;
      while (head < was.length && head < now.length && was[head] === now[head]) head++;
      let tail = 0;
      while (tail < was.length - head && tail < now.length - head && was[was.length - 1 - tail] === now[now.length - 1 - tail]) tail++;
      edits.push({ from: oldAt + head, to: oldEnd - tail, text: now.slice(head, now.length - tail) });
    }
  };
  for (const [i, j] of pairs) {
    gap(a[i].start, b[j].start);
    oldAt = a[i].end;
    newAt = b[j].end;
  }
  gap(before.length, after.length);
  return edits;
}

/** Which tokens of `a` and `b` are the same token: the longest common run, by Myers' diff. */
export function matchTokens(a: string[], b: string[], maxEdits: number): [number, number][] | null {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const middle = myers(a, b, start, endA, start, endB, maxEdits);
  if (!middle) return null;
  const pairs: [number, number][] = [];
  for (let i = 0; i < start; i++) pairs.push([i, i]);
  pairs.push(...middle);
  for (let k = 0; endA + k < a.length; k++) pairs.push([endA + k, endB + k]);
  return pairs;
}

function myers(a: string[], b: string[], a0: number, a1: number, b0: number, b1: number, maxEdits: number): [number, number][] | null {
  const n = a1 - a0;
  const m = b1 - b0;
  if (n === 0 || m === 0) return [];
  const max = Math.min(n + m, maxEdits);
  const offset = max + 1;
  // v[k + offset]: how far along `a` the furthest path on diagonal k has got.
  const v = new Int32Array(2 * max + 3);
  // What v was after each round, diagonals -d..d only, to walk the path back.
  const trace: Int32Array[] = [];
  for (let d = 0; d <= max; d++) {
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1]) ? v[offset + k + 1] : v[offset + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[a0 + x] === b[b0 + y]) {
        x++;
        y++;
      }
      v[offset + k] = x;
      if (x >= n && y >= m) {
        trace.push(v.slice(offset - d, offset + d + 1));
        return backtrack(trace, n, m, a0, b0);
      }
    }
    trace.push(v.slice(offset - d, offset + d + 1));
  }
  return null;
}

function backtrack(trace: Int32Array[], n: number, m: number, a0: number, b0: number): [number, number][] {
  const pairs: [number, number][] = [];
  let x = n;
  let y = m;
  for (let d = trace.length - 1; d > 0; d--) {
    const prev = trace[d - 1];
    const at = (k: number) => prev[k + d - 1];
    const k = x - y;
    const prevK = k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1;
    const prevX = at(prevK);
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      x--;
      y--;
      pairs.push([a0 + x, b0 + y]);
    }
    x = prevX;
    y = prevY;
  }
  while (x > 0 && y > 0) {
    x--;
    y--;
    pairs.push([a0 + x, b0 + y]);
  }
  return pairs.reverse();
}

/** The marks the text at offset `at` of a block carries, or none past either end. */
function marksAt(block: PMNode, at: number): readonly Mark[] {
  if (at < 0 || at >= block.content.size) return [];
  return block.childAfter(at).node?.marks ?? [];
}

/**
 * What new text takes on. Text that replaces words takes the first of their marks (a quote that changes from
 * ' to " stays the colour the string was). Space put between words keeps only what both sides share, so a
 * break in highlighted words stays highlighted and the indent after a highlighted line doesn't.
 */
function marksFor(block: PMNode, old: string, edit: TextEdit): readonly Mark[] {
  const replaced = old.slice(edit.from, edit.to);
  const word = replaced.search(/\S/);
  if (word >= 0) return marksAt(block, edit.from + word);
  const before = marksAt(block, edit.from - 1);
  const after = marksAt(block, edit.to);
  return before.filter((mark) => mark.isInSet(after));
}

export type FormatOutcome = { status: 'formatted' } | { status: 'tidy' } | { status: 'error'; message: string };

/**
 * Formats the code block at `pos` and writes the result in as one change, which ⌘Z takes back whole. A plain
 * text block that's really JSON is formatted as JSON and becomes a JSON block in the same change.
 */
export async function formatCodeBlock(editor: Editor, pos: number): Promise<FormatOutcome> {
  const block = editor.state.doc.nodeAt(pos);
  if (!block || block.type.name !== 'codeBlock') return { status: 'error', message: 'This isn’t a code block' };
  const code = block.textContent;
  if (!code.trim()) return { status: 'tidy' };
  let language = (block.attrs.language as string) || 'plaintext';
  const asJson = language === 'plaintext' && looksLikeJson(code);
  if (asJson) language = 'json';
  if (!canFormat(language)) {
    return {
      status: 'error',
      message: language === 'plaintext' ? 'Choose the code’s language first' : 'Mewby can’t format this language yet',
    };
  }
  let formatted: string;
  try {
    formatted = await formatCode(language, code);
  } catch (err) {
    return { status: 'error', message: err instanceof FormatError ? err.message : 'It couldn’t be formatted' };
  }
  // The page may have changed while the formatter ran: write it only over the code it read.
  const now = editor.state.doc.nodeAt(pos);
  if (editor.isDestroyed || !now || now.type.name !== 'codeBlock' || now.textContent !== code) {
    return { status: 'error', message: 'The code changed while it was being formatted. Try again.' };
  }
  if (formatted === code && !asJson) return { status: 'tidy' };

  const { schema } = editor.state;
  const start = pos + 1;
  const edits = textEdits(code, formatted);
  let tr = editor.state.tr;
  if (edits) {
    const marks = edits.map((edit) => marksFor(now, code, edit));
    // From the end back, so each edit's offsets still hold when it's made.
    for (let i = edits.length - 1; i >= 0; i--) {
      const { from, to, text } = edits[i];
      if (text) tr.replaceWith(start + from, start + to, schema.text(text, marks[i]));
      else tr.delete(start + from, start + to);
    }
  }
  // Should the edits not add up to the formatted code, which they always should, the whole text is replaced.
  if (!edits || tr.doc.nodeAt(pos)?.textContent !== formatted) {
    tr = editor.state.tr.replaceWith(start, start + now.content.size, schema.text(formatted));
  }
  if (asJson) tr.setNodeAttribute(pos, 'language', 'json');
  editor.view.dispatch(tr);
  return { status: 'formatted' };
}
