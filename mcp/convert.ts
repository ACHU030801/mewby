// Turns a document (Markdown, HTML, Word, plain text) into a binder page: the editor's own JSON, with every picture
// kept in the binder's uploads. Everything goes through HTML, then through the editor's schema (schema.ts), so a
// page only ever holds what the editor can show, the same way pasting into the editor works.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, extname, isAbsolute, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { DOMParser as PMDOMParser } from '@tiptap/pm/model';
import { parseHTML } from 'linkedom';
import { marked } from 'marked';
import mammoth from 'mammoth';
import { schema } from './schema.ts';

/** The pictures the binder keeps (server/index.ts): anything else can't be uploaded. */
export const IMAGE_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  avif: 'image/avif',
};
const KEPT_TYPES = new Set(Object.values(IMAGE_TYPES));
const MAX_IMAGE = 25 * 1024 * 1024;

/** Where an import's relative links and pictures start from. */
export interface Origin {
  /** The folder on disk the document came from. */
  dir?: string;
  /** The web address the document came from. */
  url?: string;
}

export interface ConvertOptions {
  /** Keeps an image in the binder and returns its address there. */
  storeImage: (bytes: Uint8Array, mimeType: string) => Promise<string>;
  origin?: Origin;
  /** Gives a page title to use instead of one found in the document. */
  title?: string;
  /**
   * A link to another file on disk: return the address to link to instead (another document in the same import),
   * or null to keep its words without the link.
   */
  linkToFile?: (path: string) => string | null;
  /** Shared across one import, so the same picture is uploaded once. */
  imageCache?: Map<string, string>;
}

export interface Converted {
  /** The title found in the document (frontmatter, its first heading or <title>), if any. */
  title: string | null;
  doc: Record<string, unknown>;
  images: number;
  warnings: string[];
}

export type Format = 'markdown' | 'html' | 'text';

/* ---------------- into HTML ---------------- */

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** YAML frontmatter is the document's settings, not its words; its title is used when there is one. */
function splitFrontmatter(md: string): { body: string; title: string | null } {
  const m = md.match(/^﻿?---\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)\r?\n?/);
  if (!m) return { body: md, title: null };
  const t = m[1].match(/^title:\s*(.+?)\s*$/m);
  return { body: md.slice(m[0].length), title: t ? t[1].replace(/^(['"])(.*)\1$/, '$2').trim() || null : null };
}

export function markdownToHtml(md: string): { html: string; title: string | null } {
  const { body, title } = splitFrontmatter(md);
  return { html: marked.parse(body, { gfm: true, async: false }) as string, title };
}

/** Plain text: a blank line starts a new paragraph, and a line break stays a line break. */
export function textToHtml(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .filter((p) => p.trim())
    .map((p) => `<p>${escapeHtml(p.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

export async function docxToHtml(path: string): Promise<{ html: string; warnings: string[] }> {
  // Pictures come out as data: addresses, which are uploaded with the rest. Word's Title style (what Word and Google
  // Docs start a document with) is the page title; quotes stay quotes, and underlining stays (mammoth drops it).
  const { value, messages } = await mammoth.convertToHtml(
    { path },
    {
      styleMap: [
        "p[style-name='Title'] => h1:fresh",
        "p[style-name='Subtitle'] => p:fresh",
        "p[style-name='Quote'] => blockquote > p:fresh",
        "p[style-name='Intense Quote'] => blockquote > p:fresh",
        'u => u',
      ],
    },
  );
  const warnings = messages.filter((m) => m.type === 'error').map((m) => m.message);
  return { html: value, warnings };
}

/** Older word-processor files (.doc, .rtf, .odt, web archives), through the converter every Mac has. */
export async function textutilToHtml(path: string): Promise<string> {
  if (process.platform !== 'darwin') throw new Error('Only a Mac can read this kind of file here. Save it as .docx, Markdown or HTML first.');
  const { stdout } = await promisify(execFile)('/usr/bin/textutil', ['-convert', 'html', '-stdout', '-noload', '-nostore', path], {
    maxBuffer: 64 * 1024 * 1024,
  });
  return stdout;
}

/* ---------------- tidying the HTML ---------------- */

type Doc = ReturnType<typeof parseHTML>['document'];
type El = Element;

const PANEL_ALERTS: Record<string, string> = {
  NOTE: 'info',
  INFO: 'info',
  TIP: 'success',
  SUCCESS: 'success',
  CHECK: 'success',
  IMPORTANT: 'note',
  WARNING: 'warning',
  CAUTION: 'error',
  DANGER: 'error',
  ERROR: 'error',
};

/** A callout's kind from the classes other tools give it (Confluence, MkDocs, Docusaurus, Notion). */
function panelFromClass(cls: string): string | null {
  // Confluence's older macros name their colours differently: its note is yellow and its warning red.
  const confluence = cls.match(/confluence-information-macro-(information|note|tip|warning)/);
  if (confluence) return { information: 'info', note: 'warning', tip: 'success', warning: 'error' }[confluence[1]]!;
  if (!/\b(admonition|callout|alert|aui-message|panel|notice)\b/.test(cls)) return null;
  if (/\b(error|danger|caution|failure|bug)\b/.test(cls)) return 'error';
  if (/\b(warning|warn|attention)\b/.test(cls)) return 'warning';
  if (/\b(success|tip|hint|check)\b/.test(cls)) return 'success';
  if (/\b(note|important)\b/.test(cls)) return 'note';
  return 'info';
}

function unwrap(el: El) {
  el.replaceWith(...Array.from(el.childNodes));
}

function asPanel(doc: Doc, el: El, type: string) {
  const panel = doc.createElement('div');
  panel.setAttribute('data-panel', '');
  panel.setAttribute('data-panel-type', type);
  panel.append(...Array.from(el.childNodes));
  if (!panel.textContent?.trim() && !panel.querySelector('img')) panel.innerHTML = '<p></p>';
  el.replaceWith(panel);
}

/** `> [!NOTE]` and friends (GitHub's callouts) become the editor's panels. */
function alertsToPanels(doc: Doc) {
  for (const quote of Array.from(doc.querySelectorAll('blockquote'))) {
    const first = quote.firstElementChild;
    if (!first || first.tagName !== 'P') continue;
    const m = first.innerHTML.match(/^\s*\[!(\w+)\][ \t]*(?:<br\s*\/?>|\n)?\s*/i);
    const type = m && PANEL_ALERTS[m[1].toUpperCase()];
    if (!m || !type) continue;
    first.innerHTML = first.innerHTML.slice(m[0].length);
    if (!first.textContent?.trim() && !first.querySelector('img')) first.remove();
    asPanel(doc, quote, type);
  }
  for (const el of Array.from(doc.querySelectorAll('div[class], aside[class], section[class], figure[class]'))) {
    if (el.hasAttribute('data-panel')) continue;
    const type = panelFromClass(el.getAttribute('class') ?? '');
    if (type) asPanel(doc, el, type);
  }
}

/** Checkbox lists (`- [ ]` in Markdown) become the editor's task lists. */
function taskLists(doc: Doc) {
  const box = (li: El): El | null => {
    const first = li.firstElementChild;
    if (first?.tagName === 'INPUT' && first.getAttribute('type') === 'checkbox') return first;
    const inner = first?.tagName === 'P' ? first.firstElementChild : null;
    return inner?.tagName === 'INPUT' && inner.getAttribute('type') === 'checkbox' ? inner : null;
  };
  for (const list of Array.from(doc.querySelectorAll('ul, ol'))) {
    const items = Array.from(list.children).filter((c) => c.tagName === 'LI');
    if (!items.length) continue;
    const boxes = items.map(box);
    if (boxes.every(Boolean)) {
      list.setAttribute('data-type', 'taskList');
      items.forEach((li, i) => {
        li.setAttribute('data-type', 'taskItem');
        li.setAttribute('data-checked', boxes[i]!.hasAttribute('checked') ? 'true' : 'false');
        boxes[i]!.remove();
      });
    } else {
      // A list with only some items ticked keeps the ticks as characters.
      boxes.forEach((b) => b?.replaceWith(doc.createTextNode(b.hasAttribute('checked') ? '☑ ' : '☐ ')));
    }
  }
}

/** A <details> holds its summary and then its content, each where the editor expects it. */
function detailsBlocks(doc: Doc) {
  for (const details of Array.from(doc.querySelectorAll('details'))) {
    let summary = Array.from(details.children).find((c) => c.tagName === 'SUMMARY');
    if (!summary) {
      summary = doc.createElement('summary');
      summary.textContent = 'Details';
    }
    const body = doc.createElement('div');
    body.setAttribute('data-type', 'detailsContent');
    body.append(...Array.from(details.childNodes).filter((n) => n !== summary));
    if (!body.textContent?.trim() && !body.querySelector('img')) body.innerHTML = '<p></p>';
    details.replaceChildren(summary, body);
  }
}

/** Text comes in the page's own ink, as when pasting (src/editor/extensions/PasteColors.ts). */
function withoutColours(doc: Doc) {
  for (const el of Array.from(doc.querySelectorAll('[style], font[color], [bgcolor]'))) {
    const style = (el.getAttribute('style') ?? '')
      .split(';')
      .filter((d) => d.trim() && !/^\s*(color|background|background-color|caret-color)\s*:/i.test(d))
      .join(';');
    if (style.trim()) el.setAttribute('style', style);
    else el.removeAttribute('style');
    el.removeAttribute('color');
    el.removeAttribute('bgcolor');
  }
}

/**
 * Code blocks name their language the way the editor's language menu does (CODE_LANGUAGES in
 * src/editor/extensions/CodeBlockView.tsx), not by the short names documents use. One it doesn't list (mermaid,
 * dockerfile) keeps its name.
 */
const LANGUAGE_NAMES: Record<string, string> = {
  ts: 'typescript', tsx: 'typescript', mts: 'typescript', cts: 'typescript',
  js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript', node: 'javascript',
  sh: 'bash', shell: 'bash', zsh: 'bash', console: 'bash', shellscript: 'bash', terminal: 'bash',
  py: 'python', python3: 'python', rb: 'ruby', rs: 'rust', golang: 'go', kt: 'kotlin', kts: 'kotlin',
  yml: 'yaml', md: 'markdown', html: 'xml', htm: 'xml', xhtml: 'xml', svg: 'xml',
  'c++': 'cpp', cc: 'cpp', hpp: 'cpp', cxx: 'cpp', cs: 'csharp', 'c#': 'csharp',
  gql: 'graphql', patch: 'diff', json5: 'json', jsonc: 'json', postgres: 'sql', postgresql: 'sql', mysql: 'sql', psql: 'sql',
  text: 'plaintext', txt: 'plaintext', plain: 'plaintext',
};

function codeLanguages(doc: Doc) {
  for (const code of Array.from(doc.querySelectorAll('pre > code[class]'))) {
    const cls = code.getAttribute('class') ?? '';
    const m = cls.match(/(?:^|\s)(?:language|lang)-(\S+)/);
    if (!m) continue;
    const name = m[1].toLowerCase();
    code.setAttribute('class', `language-${LANGUAGE_NAMES[name] ?? name}`);
  }
}

/** The parts of a web page that aren't the document: menus, forms, scripts. */
function withoutChrome(doc: Doc) {
  for (const el of Array.from(doc.querySelectorAll('script, style, noscript, template, iframe, object, embed, nav, footer, form, button, select, textarea, input:not([type="checkbox"])'))) el.remove();
}

const isFileLink = (href: string) => !/^[a-z][a-z0-9+.-]*:/i.test(href) && !href.startsWith('//') && !href.startsWith('#');

/** Links: a web address stays, one to another imported document points at its page, and the rest keep their words. */
function links(doc: Doc, opts: ConvertOptions, warnings: string[]) {
  let dropped = 0;
  for (const a of Array.from(doc.querySelectorAll('a'))) {
    const href = (a.getAttribute('href') ?? '').trim();
    if (href.startsWith('#/')) continue; // already a binder address
    // A jump within the original document has nowhere to go here.
    if (!href || href.startsWith('#') || /^(javascript|vbscript|data|file):/i.test(href)) {
      unwrap(a);
      continue;
    }
    if (!isFileLink(href)) {
      if (href.startsWith('//')) a.setAttribute('href', `https:${href}`);
      continue;
    }
    if (opts.origin?.url) {
      try {
        a.setAttribute('href', new URL(href, opts.origin.url).href);
        continue;
      } catch {
        /* falls through to keeping its words */
      }
    }
    const path = opts.origin?.dir ? resolvePath(opts.origin.dir, decodeURIComponent(href.replace(/[?#].*$/, ''))) : null;
    const target = path && opts.linkToFile?.(path);
    if (target) a.setAttribute('href', target);
    else {
      dropped++;
      unwrap(a);
    }
  }
  if (dropped) warnings.push(`${dropped} link${dropped === 1 ? '' : 's'} to files on disk that weren't imported kept their words but not the link.`);
}

const mimeFromName = (name: string) => IMAGE_TYPES[extname(name).slice(1).toLowerCase()] ?? null;

function decodeDataUrl(src: string): { bytes: Uint8Array; mimeType: string } | null {
  const m = src.match(/^data:([^;,]+)((?:;[^;,]+)*?),(.*)$/s);
  if (!m) return null;
  const bytes = /;base64/i.test(m[2]) ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]), 'utf8');
  return { bytes, mimeType: m[1].toLowerCase() };
}

async function download(url: string): Promise<{ bytes: Uint8Array; mimeType: string }> {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000), redirect: 'follow' });
  if (!res.ok) throw new Error(`the site answered ${res.status}`);
  const declared = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  const size = Number(res.headers.get('content-length') ?? 0);
  if (size > MAX_IMAGE) throw new Error('it is over 25 MB');
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MAX_IMAGE) throw new Error('it is over 25 MB');
  const mimeType = KEPT_TYPES.has(declared) ? declared : (mimeFromName(new URL(url).pathname) ?? declared);
  return { bytes, mimeType };
}

/**
 * Every picture is kept in the binder, so pages show them offline. One that can't be fetched from the web keeps
 * its web address; one that can't be found at all leaves its name in the page, so nothing goes missing unseen.
 */
async function images(doc: Doc, opts: ConvertOptions, warnings: string[]): Promise<number> {
  const cache = opts.imageCache ?? new Map<string, string>();
  let kept = 0;
  const trace = (img: El, why: string) => {
    const name = img.getAttribute('alt')?.trim() || (img.getAttribute('src') ?? '').split(/[/\\]/).pop()?.slice(0, 80) || 'picture';
    const em = doc.createElement('em');
    em.textContent = `[Image not imported: ${name}]`;
    img.replaceWith(em);
    warnings.push(`Image "${name}" wasn't imported: ${why}.`);
  };
  for (const img of Array.from(doc.querySelectorAll('img'))) {
    let src = (img.getAttribute('src') ?? '').trim();
    if (!src) {
      img.remove();
      continue;
    }
    if (src.startsWith('/uploads/') && !opts.origin?.url) continue; // already in a binder
    if (src.startsWith('//')) src = `https:${src}`;
    try {
      // Where the picture really is: the same file linked from two documents is uploaded once.
      let remote: string | null = null;
      let local: string | null = null;
      if (src.startsWith('data:')) {
        /* the picture is in the address itself */
      } else if (/^https?:/i.test(src)) remote = src;
      else if (/^file:/i.test(src)) local = fileURLToPath(src);
      else if (opts.origin?.url) remote = new URL(src, opts.origin.url).href;
      else if (isAbsolute(src) || opts.origin?.dir) local = resolvePath(opts.origin?.dir ?? '/', decodeURIComponent(src.replace(/[?#].*$/, '')));
      else throw new Error('there is no folder or web address to find it from');
      const key = remote ?? local ?? `data:${createHash('sha1').update(src).digest('hex')}`;
      const cached = cache.get(key);
      if (cached) {
        img.setAttribute('src', cached);
        kept++;
        continue;
      }
      let picture: { bytes: Uint8Array; mimeType: string } | null = null;
      if (remote) {
        try {
          picture = await download(remote);
        } catch (err) {
          img.setAttribute('src', remote);
          warnings.push(`Image ${remote} stays a web address (it couldn't be copied: ${(err as Error).message}); it shows only while online.`);
          continue;
        }
      } else picture = local ? await readLocal(local) : decodeDataUrl(src);
      if (!picture) throw new Error('it could not be read');
      if (!KEPT_TYPES.has(picture.mimeType)) throw new Error(`${picture.mimeType || 'its format'} isn't a format pages can show (PNG, JPEG, GIF, WebP, SVG or AVIF)`);
      const url = await opts.storeImage(picture.bytes, picture.mimeType);
      cache.set(key, url);
      img.setAttribute('src', url);
      kept++;
    } catch (err) {
      trace(img, (err as Error).message);
    }
  }
  return kept;
}

async function readLocal(path: string): Promise<{ bytes: Uint8Array; mimeType: string }> {
  const mimeType = mimeFromName(path);
  let bytes: Uint8Array;
  try {
    bytes = await readFile(path);
  } catch {
    throw new Error(`${path} wasn't found`);
  }
  if (bytes.length > MAX_IMAGE) throw new Error('it is over 25 MB');
  return { bytes, mimeType: mimeType ?? '' };
}

/* ---------------- into the editor's JSON ---------------- */

type Json = { type?: string; text?: string; attrs?: Record<string, unknown>; marks?: Json[]; content?: Json[] };

/** A styled span with nothing left to say (its colours removed) leaves no mark behind. */
function tidy(node: Json): Json {
  if (node.marks) {
    node.marks = node.marks.filter((m) => m.type !== 'textStyle' || Object.values(m.attrs ?? {}).some((v) => v != null && v !== ''));
    if (!node.marks.length) delete node.marks;
  }
  node.content?.forEach(tidy);
  return node;
}

/** The first block, when it is a level-1 heading: a page's title is its own field, not its first line. */
function takeTitle(root: El, wanted: string | undefined): string | null {
  const first = root.firstElementChild;
  if (!first || first.tagName !== 'H1') return null;
  const text = first.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  if (!text) return null;
  if (wanted && wanted.trim().toLowerCase() !== text.toLowerCase()) return null;
  first.remove();
  return text;
}

export async function htmlToPage(html: string, opts: ConvertOptions & { titleFromDoc?: string | null }): Promise<Converted> {
  const warnings: string[] = [];
  const { document } = parseHTML(/<html[\s>]/i.test(html) ? html : `<!doctype html><html><head></head><body>${html}</body></html>`);
  const pageTitle = document.querySelector('title')?.textContent?.replace(/\s+/g, ' ').trim() || null;
  // A web page's document is its <main> or single <article> when it marks one.
  const articles = document.querySelectorAll('article');
  const root = (document.querySelector('main') ?? (articles.length === 1 ? articles[0] : null) ?? document.body) as El;
  withoutChrome(document);
  withoutColours(document);
  alertsToPanels(document);
  taskLists(document);
  detailsBlocks(document);
  codeLanguages(document);
  links(document, opts, warnings);
  const kept = await images(document, opts, warnings);
  const fromHeading = takeTitle(root, opts.title ?? opts.titleFromDoc ?? undefined);
  const parsed = PMDOMParser.fromSchema(schema).parse(root as unknown as Node);
  parsed.check();
  const doc = tidy(parsed.toJSON() as Json);
  // The editor keeps a line to type on after a closing list, table or picture (StarterKit's TrailingNode); with it
  // already there, opening the page changes nothing and saves nothing.
  if (doc.content?.at(-1)?.type !== 'paragraph') doc.content = [...(doc.content ?? []), { type: 'paragraph', attrs: { textAlign: null } }];
  return { title: opts.titleFromDoc ?? fromHeading ?? pageTitle, doc: doc as Record<string, unknown>, images: kept, warnings };
}

/** Text already in hand: Markdown (the usual), HTML or plain text. */
export async function convertText(text: string, format: Format, opts: ConvertOptions): Promise<Converted> {
  if (format === 'markdown') {
    const { html, title } = markdownToHtml(text);
    return htmlToPage(html, { ...opts, titleFromDoc: title });
  }
  return htmlToPage(format === 'html' ? text : textToHtml(text), opts);
}

/** The kinds of file an import reads, by extension. */
export const READERS: Record<string, 'markdown' | 'html' | 'text' | 'docx' | 'textutil' | 'excalidraw'> = {
  '.md': 'markdown',
  '.markdown': 'markdown',
  '.mdx': 'markdown',
  '.mdown': 'markdown',
  '.html': 'html',
  '.htm': 'html',
  '.xhtml': 'html',
  '.txt': 'text',
  '.text': 'text',
  '.docx': 'docx',
  '.doc': 'textutil',
  '.rtf': 'textutil',
  '.odt': 'textutil',
  '.webarchive': 'textutil',
  '.excalidraw': 'excalidraw',
};

/** A document file on disk, as a page. (Excalidraw files become canvases; see canvasFromFile.) */
export async function convertFile(path: string, opts: ConvertOptions): Promise<Converted> {
  const reader = READERS[extname(path).toLowerCase()];
  const withOrigin = { ...opts, origin: { dir: dirname(path), ...opts.origin } };
  switch (reader) {
    case 'markdown':
    case 'text':
      return convertText(await readFile(path, 'utf8'), reader, withOrigin);
    case 'html':
      return htmlToPage(await readFile(path, 'utf8'), withOrigin);
    case 'docx': {
      const { html, warnings } = await docxToHtml(path);
      const page = await htmlToPage(html, withOrigin);
      page.warnings.unshift(...warnings);
      return page;
    }
    case 'textutil':
      return htmlToPage(await textutilToHtml(path), withOrigin);
    default:
      throw new Error(`${extname(path) || 'This kind of file'} isn't a document an import can read.`);
  }
}

/* ---------------- canvases ---------------- */

/** The drawing preferences a canvas keeps (src/lib/canvas.ts, SCENE_PREFS). */
const SCENE_PREFS = [
  'viewBackgroundColor',
  'currentItemStrokeColor',
  'currentItemBackgroundColor',
  'currentItemFillStyle',
  'currentItemStrokeWidth',
  'currentItemStrokeStyle',
  'currentItemRoughness',
  'currentItemOpacity',
  'currentItemFontFamily',
  'currentItemFontSize',
  'currentItemTextAlign',
  'currentItemRoundness',
  'currentItemArrowType',
  'currentItemStartArrowhead',
  'currentItemEndArrowhead',
  'gridSize',
  'gridStep',
  'gridModeEnabled',
  'objectsSnapModeEnabled',
];

/** An Excalidraw file as a canvas: its drawing, its preferences, and its pictures moved into the binder's uploads. */
export async function canvasFromFile(path: string, opts: Pick<ConvertOptions, 'storeImage'>) {
  let scene: { type?: string; elements?: { isDeleted?: boolean }[]; appState?: Record<string, unknown>; files?: Record<string, { mimeType?: string; dataURL?: string; created?: number }> };
  try {
    scene = JSON.parse(await readFile(path, 'utf8'));
  } catch {
    throw new Error("This .excalidraw file isn't valid JSON.");
  }
  if (scene.type !== 'excalidraw' || !Array.isArray(scene.elements)) throw new Error("This file isn't an Excalidraw drawing.");
  const warnings: string[] = [];
  const files: Record<string, { mimeType: string; url: string; created: number }> = {};
  for (const [id, f] of Object.entries(scene.files ?? {})) {
    const picture = f.dataURL ? decodeDataUrl(f.dataURL) : null;
    if (!picture || !KEPT_TYPES.has(picture.mimeType)) {
      warnings.push(`A picture on the drawing (${f.mimeType ?? 'unknown format'}) couldn't be kept.`);
      continue;
    }
    files[id] = { mimeType: picture.mimeType, url: await opts.storeImage(picture.bytes, picture.mimeType), created: f.created ?? Date.now() };
  }
  const appState = Object.fromEntries(SCENE_PREFS.filter((k) => scene.appState?.[k] !== undefined).map((k) => [k, scene.appState![k]]));
  const elements = scene.elements.filter((e) => !e.isDeleted);
  return { content: { type: 'excalidraw', version: 2, elements, appState, files }, images: Object.keys(files).length, warnings };
}
