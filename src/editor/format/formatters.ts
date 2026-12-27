/**
 * Tidies the code in a code block: a formatter per language, each loaded the first time it's asked for, so a
 * page with no code never pays for them. All of them run here, on this Mac: Prettier and its plugins in plain
 * JavaScript, the rest as WebAssembly builds of each language's own formatter (ruff, gofmt, shfmt,
 * clang-format, ktfmt). Ruby, Rust, Swift and diffs have none that can run here.
 */

import type { Plugin } from 'prettier';

type Format = (code: string) => string | Promise<string>;

/** Prettier with the plugins a language needs. */
async function prettier(parser: string, plugins: () => Promise<unknown[]>, options: Record<string, unknown> = {}): Promise<Format> {
  const [{ format }, loaded] = await Promise.all([import('prettier/standalone'), plugins()]);
  return (code) => format(code, { parser, plugins: loaded as Plugin[], ...options });
}

const babel = () => Promise.all([import('prettier/plugins/babel'), import('prettier/plugins/estree')]);

/** clang-format, which reads the language off the file name it's given. */
async function clang(file: string, style: string): Promise<Format> {
  const mod = await import('@wasm-fmt/clang-format/vite');
  await mod.default();
  return (code) => mod.format(code, file, style);
}

/** A formatter for each language a code block can be set to (CODE_LANGUAGES), by its value there. */
const LOADERS: Record<string, () => Promise<Format>> = {
  json: async () => {
    const run = await prettier('json', babel);
    // Every object opens onto its own lines, as a JSON beautifier would: Prettier keeps an object on one line
    // when it fits and was written on one, which minified JSON always was.
    return (code) => run(openObjects(code));
  },
  javascript: () => prettier('babel', babel),
  typescript: () => prettier('typescript', () => Promise.all([import('prettier/plugins/typescript'), import('prettier/plugins/estree')])),
  css: () => prettier('css', () => Promise.all([import('prettier/plugins/postcss')])),
  scss: () => prettier('scss', () => Promise.all([import('prettier/plugins/postcss')])),
  graphql: () => prettier('graphql', () => Promise.all([import('prettier/plugins/graphql')])),
  markdown: () => prettier('markdown', () => Promise.all([import('prettier/plugins/markdown')])),
  yaml: () => prettier('yaml', () => Promise.all([import('prettier/plugins/yaml')])),
  // One entry in the menu for both: which one it is comes from the code itself.
  xml: async () => {
    const [html, xml] = await Promise.all([
      prettier('html', () => Promise.all([import('prettier/plugins/html')])),
      prettier('xml', () => Promise.all([import('@prettier/plugin-xml').then((m) => m.default)]), { xmlWhitespaceSensitivity: 'ignore' }),
    ]);
    // The XML plugin writes `<?xml version="1.0" ?>`; the declaration keeps its usual shape.
    return async (code) => (looksLikeHtml(code) ? html(code) : (await xml(code)).replace(/^(<\?xml\b[^?]*?)\s+\?>/, '$1?>'));
  },
  php: async () => {
    // A version given, so the plugin doesn't look for a composer.json on disk to guess one.
    const run = await prettier('php', () => Promise.all([import('@prettier/plugin-php/standalone').then((m) => m.default)]), { phpVersion: '8.5' });
    // A snippet without the opening tag is still PHP: it's lent one, and it's taken away again after.
    return async (code) => {
      if (/<\?(php|=)/.test(code)) return run(code);
      return (await run(`<?php\n${code}`)).replace(/^<\?php\s*\n?/, '');
    };
  },
  sql: async () => {
    const { format } = await import('sql-formatter');
    // Standard SQL first, then the dialects people paste most; the first that reads the query formats it.
    const dialects = ['sql', 'postgresql', 'mysql', 'transactsql', 'plsql'] as const;
    return (code) => {
      let first: unknown;
      for (const language of dialects) {
        try {
          return format(code, { language, tabWidth: 2, keywordCase: 'preserve' });
        } catch (err) {
          first ??= err;
        }
      }
      throw first;
    };
  },
  python: async () => {
    const mod = await import('@wasm-fmt/ruff_fmt/vite');
    await mod.default();
    return (code) => mod.format(dedent(code));
  },
  go: async () => {
    const mod = await import('@wasm-fmt/gofmt/vite');
    await mod.default();
    return (code) => mod.format(code);
  },
  bash: async () => {
    const mod = await import('@wasm-fmt/shfmt/vite');
    await mod.default();
    return (code) => mod.format(code, { indent: 2 });
  },
  c: () => clang('code.c', '{BasedOnStyle: LLVM, IndentWidth: 4}'),
  cpp: () => clang('code.cpp', '{BasedOnStyle: LLVM, IndentWidth: 4}'),
  java: () => clang('Code.java', '{BasedOnStyle: Google, IndentWidth: 4, ContinuationIndentWidth: 8, ColumnLimit: 100}'),
  csharp: () => clang('Code.cs', 'Microsoft'),
  kotlin: async () => {
    const { format } = await import('@scalar/kotlin-fmt');
    return (code) => format(code, { style: 'kotlinlang' });
  },
};

const loaded = new Map<string, Promise<Format>>();

export function canFormat(language: string): boolean {
  return language in LOADERS;
}

/**
 * The code, tidied. It throws a FormatError with a message fit to show when the code can't be read as
 * that language. No trailing newline: a code block doesn't keep one.
 */
export async function formatCode(language: string, code: string): Promise<string> {
  const load = LOADERS[language];
  if (!load) throw new FormatError('No formatter for this language');
  let pending = loaded.get(language);
  if (!pending) {
    pending = load();
    loaded.set(language, pending);
    // A formatter that failed to load can be tried again.
    pending.catch(() => loaded.delete(language));
  }
  let format: Format;
  try {
    format = await pending;
  } catch {
    throw new FormatError('The formatter didn’t load. Try again.');
  }
  let out: string;
  try {
    out = await format(code);
  } catch (err) {
    throw new FormatError(readError(err, code));
  }
  return out.replace(/\s+$/, '');
}

export class FormatError extends Error {}

/** Whether the code reads as JSON, for a plain-text block that's really JSON. */
export function looksLikeJson(code: string): boolean {
  const text = code.trim();
  if (!/^[[{]/.test(text)) return false;
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/** A line break after every `{` outside strings and comments, so Prettier keeps each object open. */
export function openObjects(src: string): string {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1;
      out += src.slice(i, j + 1);
      i = j + 1;
    } else if (c === '/' && (src[i + 1] === '/' || src[i + 1] === '*')) {
      const end = src[i + 1] === '/' ? src.indexOf('\n', i) : src.indexOf('*/', i + 2);
      const stop = end < 0 ? src.length : src[i + 1] === '/' ? end : end + 2;
      out += src.slice(i, stop);
      i = stop;
    } else {
      out += c;
      i++;
      if (c === '{') out += '\n';
    }
  }
  return out;
}

const HTML_TAGS =
  /^(html|head|body|div|span|p|a|ul|ol|li|table|thead|tbody|tr|td|th|img|br|hr|h[1-6]|section|article|aside|header|footer|nav|main|form|input|button|label|select|option|textarea|script|style|link|meta|title|strong|em|b|i|u|small|code|pre|blockquote|svg|canvas|iframe|video|audio|picture|source|template|slot|figure|figcaption|details|summary|dialog)$/i;

/** HTML, rather than XML: a doctype, or a first tag HTML knows, and no XML declaration. */
export function looksLikeHtml(code: string): boolean {
  if (/^\s*<\?xml/i.test(code)) return false;
  if (/^\s*<!doctype html/i.test(code)) return true;
  const first = /<([A-Za-z][\w:.-]*)/.exec(code);
  return first ? HTML_TAGS.test(first[1]) : false;
}

/** Takes off the indent every line shares, so a snippet copied from inside a function still reads. */
export function dedent(code: string): string {
  const lines = code.split('\n');
  const indents = lines.filter((l) => l.trim()).map((l) => /^[ \t]*/.exec(l)![0].length);
  const cut = indents.length ? Math.min(...indents) : 0;
  return cut ? lines.map((l) => l.slice(cut)).join('\n') : code;
}

/** What went wrong, in a line: where, and what the formatter expected. */
export function readError(err: unknown, code: string): string {
  const raw = err instanceof Error ? err.message : String(err);
  let text = raw.split('\n')[0].trim();
  let where = '';
  const loc = (err as { loc?: { start?: { line: number; column: number } } } | null)?.loc?.start;
  const prefix = /^(\d+):(\d+):\s*(?:error:\s*)?/.exec(text);
  const atLine = /\s*at line (\d+),? column (\d+)\.?$/.exec(text);
  const bytes = /\s*at byte range (\d+)\.\.\d+$/.exec(text);
  if (loc) {
    where = `line ${loc.line}, column ${loc.column}`;
    text = text.replace(/\s*\(\d+:\d+\)$/, '');
  } else if (prefix) {
    where = `line ${prefix[1]}, column ${prefix[2]}`;
    text = text.slice(prefix[0].length);
  } else if (atLine) {
    where = `line ${atLine[1]}, column ${atLine[2]}`;
    text = text.slice(0, atLine.index);
  } else if (bytes) {
    // ruff counts in UTF-8 bytes.
    const before = new TextDecoder().decode(new TextEncoder().encode(code).slice(0, Number(bytes[1])));
    const lines = before.split('\n');
    where = `line ${lines.length}, column ${lines[lines.length - 1].length + 1}`;
    text = text.slice(0, bytes.index);
  }
  text = text.replace(/^Parse error:?\s*(at token:\s*)?/i, '').replace(/\.$/, '');
  text = text ? text[0].toUpperCase() + text.slice(1) : 'It doesn’t read as this language';
  return where ? `${text} (${where})` : text;
}
