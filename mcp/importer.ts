// Puts converted documents into the binder: finds or makes the folder they go in, decides what happens when a page
// of the same name is already there, mirrors a directory as folders, and links documents that link to each other.
import { readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, extname, join, resolve as resolvePath } from 'node:path';
import { Binder, type FullNode, type NodeKind, type TreeNode } from './binder.ts';
import { READERS, canvasFromFile, convertFile, convertText, type Format } from './convert.ts';

/** What to do when the folder already has a page (or canvas) of the same name. */
export type Existing = 'keep-both' | 'replace' | 'skip';

export interface Outcome {
  status: 'created' | 'replaced' | 'skipped' | 'failed';
  kind: NodeKind;
  title: string;
  /** Where it came from: a file, or the title given for text. */
  source: string;
  url?: string;
  /** For a replaced page: the title of its earlier version, now in Trash. */
  previous?: string;
  images?: number;
  note?: string;
  warnings: string[];
}

/** The most files one call reads, so a mistyped folder (a whole home directory) can't fill the binder. */
const MAX_FILES = 300;
const SKIP_DIRS = new Set(['node_modules', 'bower_components', 'vendor', '__pycache__', 'venv', '.venv']);
/** Kinds Claude can read itself and pass on as text, which is better than a page saying nothing. */
const READ_IT_YOURSELF: Record<string, string> = {
  '.pdf': 'PDFs',
  '.pages': 'Pages documents',
  '.key': 'Keynote files',
  '.pptx': 'slide decks',
  '.ppt': 'slide decks',
  '.xlsx': 'spreadsheets',
  '.xls': 'spreadsheets',
  '.csv': 'spreadsheets',
  '.numbers': 'spreadsheets',
};

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const pathOf = (p: string) => resolvePath(p.replace(/^~(?=$|\/)/, homedir()));

/** A file name as a title: "api-design_v2.md" reads "Api design v2". */
function titleFromName(file: string): string {
  const words = basename(file, extname(file)).replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return words ? words[0].toUpperCase() + words.slice(1) : 'Untitled';
}

/** Natural order, so "2-setup" comes before "10-faq". */
const byName = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

export class Importer {
  private tree: TreeNode[] = [];
  private readonly images = new Map<string, string>();

  readonly binder: Binder;

  private constructor(binder: Binder) {
    this.binder = binder;
  }

  static async open(): Promise<Importer> {
    const importer = new Importer(await Binder.find());
    importer.tree = await importer.binder.tree();
    return importer;
  }

  private storeImage = (bytes: Uint8Array, mimeType: string) => this.binder.upload(bytes, mimeType);

  private children(parentId: string | null) {
    return this.tree.filter((n) => n.parentId === parentId);
  }

  private remember(node: FullNode) {
    this.tree = this.tree.filter((n) => n.id !== node.id).concat({ id: node.id, parentId: node.parentId, kind: node.kind, title: node.title, position: node.position });
  }

  /** A folder's place written out, for messages: "Projects / Design docs". */
  where(parentId: string | null): string {
    const names: string[] = [];
    for (let id = parentId; id; ) {
      const node = this.tree.find((n) => n.id === id);
      if (!node) break;
      names.unshift(node.title || 'Untitled');
      id = node.parentId;
    }
    return names.length ? names.join(' / ') : 'the top of the binder';
  }

  /** The folder named by an id or a path ("Projects/Design docs"), making the folders that aren't there yet. */
  async folder(spec: string | undefined): Promise<string | null> {
    const wanted = spec?.trim();
    if (!wanted || wanted === '/') return null;
    const byId = this.tree.find((n) => n.id === wanted);
    if (byId) {
      if (byId.kind !== 'folder') throw new Error(`"${byId.title}" is a ${byId.kind}, not a folder, so nothing can go inside it.`);
      return byId.id;
    }
    let parentId: string | null = null;
    for (const name of wanted.split('/').map((s) => s.trim()).filter(Boolean)) {
      parentId = await this.subfolder(parentId, name);
    }
    return parentId;
  }

  private async subfolder(parentId: string | null, name: string): Promise<string> {
    const found = this.children(parentId).find((n) => n.kind === 'folder' && sameName(n.title, name));
    if (found) return found.id;
    const made = await this.binder.create({ kind: 'folder', parentId, title: name });
    this.remember(made);
    return made.id;
  }

  /**
   * Saves one page or canvas into a folder, minding a namesake already there. A replaced page keeps its place, its
   * star and every link to it; its earlier version goes to Trash, so a replace can be undone.
   */
  private async save(parentId: string | null, kind: 'page' | 'canvas', title: string, content: unknown, existing: Existing) {
    const namesake = this.children(parentId).find((n) => n.kind === kind && sameName(n.title, title));
    if (namesake && existing === 'skip') return { node: namesake, status: 'skipped' as const };
    if (namesake && existing === 'replace') {
      const old = await this.binder.get(namesake.id);
      const previous = `${old.title || 'Untitled'} (before import)`;
      const backup = await this.binder.create({ kind, parentId, title: previous, content: old.content, position: old.position + 0.5 });
      await this.binder.trash(backup.id);
      const node = await this.binder.update(namesake.id, { title, content });
      this.remember(node);
      return { node, status: 'replaced' as const, previous };
    }
    let name = title;
    for (let n = 2; namesake && this.children(parentId).some((c) => c.kind === kind && sameName(c.title, name)); n++) name = `${title} (${n})`;
    const node = await this.binder.create({ kind, parentId, title: name, content });
    this.remember(node);
    return { node, status: 'created' as const };
  }

  /** Text Claude already has (from Confluence, a web page, a PDF it read, the conversation). */
  async importText(input: { title: string; text: string; format: Format; folder?: string; existing: Existing; origin?: { dir?: string; url?: string } }): Promise<Outcome> {
    const parentId = await this.folder(input.folder);
    const page = await convertText(input.text, input.format, { storeImage: this.storeImage, imageCache: this.images, origin: input.origin, title: input.title });
    const title = input.title.trim() || page.title || 'Untitled';
    const saved = await this.save(parentId, 'page', title, page.doc, input.existing);
    return {
      status: saved.status,
      kind: 'page',
      title: saved.node.title,
      source: input.title,
      url: this.binder.link(saved.node),
      previous: saved.previous,
      images: saved.status === 'skipped' ? 0 : page.images,
      note: saved.status === 'skipped' ? 'a page with this name is already there' : undefined,
      warnings: saved.status === 'skipped' ? [] : page.warnings,
    };
  }

  /**
   * Files and directories from disk. Each directory becomes a folder (its subdirectories too, when recursive), and
   * a link from one imported document to another points at that page in the binder.
   */
  async importFiles(input: { paths: string[]; folder?: string; existing: Existing; recursive: boolean }): Promise<{ outcomes: Outcome[]; folders: string[] }> {
    const outcomes: Outcome[] = [];
    type Planned = { path: string; parentDirs: string[] };
    const planned: Planned[] = [];
    const roots: string[] = [];

    const walk = async (dir: string, parents: string[]) => {
      const entries = (await readdir(dir, { withFileTypes: true })).sort((a, b) => byName(a.name, b.name));
      for (const e of entries) {
        if (e.name.startsWith('.')) continue;
        const full = join(dir, e.name);
        if (e.isDirectory()) {
          if (input.recursive && !SKIP_DIRS.has(e.name)) await walk(full, [...parents, e.name]);
        } else if (e.isFile()) {
          const ext = extname(e.name).toLowerCase();
          if (READERS[ext]) planned.push({ path: full, parentDirs: parents });
          else if (READ_IT_YOURSELF[ext]) outcomes.push(this.cantRead(full));
        }
        if (planned.length > MAX_FILES) throw new Error(`That's more than ${MAX_FILES} documents. Import a smaller folder, or a few at a time.`);
      }
    };

    for (const raw of input.paths) {
      const path = pathOf(raw);
      let info;
      try {
        info = await stat(path);
      } catch {
        outcomes.push({ status: 'failed', kind: 'page', title: basename(path), source: path, note: "it wasn't found", warnings: [] });
        continue;
      }
      if (info.isDirectory()) {
        roots.push(path);
        await walk(path, [basename(path)]);
      } else {
        const ext = extname(path).toLowerCase();
        if (READERS[ext]) planned.push({ path, parentDirs: [] });
        else if (READ_IT_YOURSELF[ext]) outcomes.push(this.cantRead(path));
        else outcomes.push({ status: 'failed', kind: 'page', title: basename(path), source: path, note: `${ext || 'files without an extension'} can't be imported`, warnings: [] });
      }
    }

    const base = await this.folder(input.folder);
    // Links between the documents first point at a stand-in (a binder-style address, which the editor's link rules
    // accept), and at the page itself once every page exists.
    const PLACEHOLDER = '#/mewby-import/';
    const addresses = new Map<string, string>(); // file -> its page's address
    const wanted = new Set(planned.map((p) => p.path));
    const linkToFile = (file: string) => {
      const target = [file, `${file}.md`].find((f) => wanted.has(f));
      return target ? `${PLACEHOLDER}${encodeURIComponent(target)}` : null;
    };
    const linksOut: { node: FullNode; outcome: Outcome }[] = [];

    for (const item of planned) {
      let parentId = base;
      for (const dir of item.parentDirs) {
        parentId = await this.subfolder(parentId, dir);
      }
      const ext = extname(item.path).toLowerCase();
      try {
        if (READERS[ext] === 'excalidraw') {
          const canvas = await canvasFromFile(item.path, { storeImage: this.storeImage });
          const saved = await this.save(parentId, 'canvas', titleFromName(item.path), canvas.content, input.existing);
          addresses.set(item.path, `#/c/${saved.node.id}`);
          outcomes.push({ status: saved.status, kind: 'canvas', title: saved.node.title, source: item.path, url: this.binder.link(saved.node), previous: saved.previous, images: canvas.images, warnings: canvas.warnings, note: saved.status === 'skipped' ? 'a canvas with this name is already there' : undefined });
          continue;
        }
        const page = await convertFile(item.path, { storeImage: this.storeImage, imageCache: this.images, linkToFile });
        const saved = await this.save(parentId, 'page', page.title || titleFromName(item.path), page.doc, input.existing);
        const outcome: Outcome = {
          status: saved.status,
          kind: 'page',
          title: saved.node.title,
          source: item.path,
          url: this.binder.link(saved.node),
          previous: saved.previous,
          images: saved.status === 'skipped' ? 0 : page.images,
          note: saved.status === 'skipped' ? 'a page with this name is already there' : undefined,
          warnings: saved.status === 'skipped' ? [] : page.warnings,
        };
        addresses.set(item.path, `#/p/${saved.node.id}`);
        outcomes.push(outcome);
        if (saved.status !== 'skipped' && JSON.stringify(page.doc).includes(PLACEHOLDER)) linksOut.push({ node: { ...saved.node, content: page.doc }, outcome });
      } catch (err) {
        outcomes.push({ status: 'failed', kind: ext === '.excalidraw' ? 'canvas' : 'page', title: basename(item.path), source: item.path, note: (err as Error).message, warnings: [] });
      }
    }

    // Now every page has an address, the links between them can point there.
    for (const { node, outcome } of linksOut) {
      let unresolved = 0;
      type Json = { marks?: { type: string; attrs?: { href?: string } }[]; content?: Json[] };
      const fix = (n: Json): Json => {
        if (n.marks) {
          n.marks = n.marks.filter((m) => {
            const href = m.attrs?.href;
            if (m.type !== 'link' || !href?.startsWith(PLACEHOLDER)) return true;
            const to = addresses.get(decodeURIComponent(href.slice(PLACEHOLDER.length)));
            if (to) m.attrs!.href = to;
            else unresolved++;
            return !!to;
          });
          if (!n.marks.length) delete n.marks;
        }
        n.content?.forEach(fix);
        return n;
      };
      try {
        await this.binder.update(node.id, { content: fix(node.content as Json) });
        if (unresolved) outcome.warnings.push(`${unresolved} link${unresolved === 1 ? '' : 's'} to a document that failed to import kept their words but not the link.`);
      } catch (err) {
        outcome.warnings.push(`Its links to the other imported documents couldn't be set: ${(err as Error).message}`);
      }
    }

    // The folders made for the directories given, so the summary can link them.
    const folders = roots
      .map((root) => this.children(base).find((n) => n.kind === 'folder' && sameName(n.title, basename(root))))
      .filter((n): n is TreeNode => !!n)
      .map((n) => `"${n.title}": ${this.binder.link(n)}`);
    return { outcomes, folders };
  }

  private cantRead(path: string): Outcome {
    const what = READ_IT_YOURSELF[extname(path).toLowerCase()];
    return {
      status: 'failed',
      kind: 'page',
      title: basename(path),
      source: path,
      note: `${what} can't be read here. Read the file yourself, write it out as Markdown (keeping every heading, list and table), and import that with import_text.`,
      warnings: [],
    };
  }
}

/** A summary Claude can relay: what went where, with links, and anything that needs the person's attention. */
export function report(outcomes: Outcome[], parentNote: string): string {
  const done = outcomes.filter((o) => o.status === 'created' || o.status === 'replaced');
  const lines = [`${done.length} of ${outcomes.length} imported into ${parentNote}.`];
  for (const o of outcomes) {
    const what = o.kind === 'canvas' ? 'canvas' : 'page';
    const pics = o.images ? `, ${o.images} image${o.images === 1 ? '' : 's'}` : '';
    if (o.status === 'created') lines.push(`- Created ${what} "${o.title}"${pics}: ${o.url}`);
    else if (o.status === 'replaced') lines.push(`- Replaced ${what} "${o.title}"${pics}: ${o.url} (its earlier version is in Trash as "${o.previous}")`);
    else if (o.status === 'skipped') lines.push(`- Skipped "${o.title}": ${o.note}. ${o.url}`);
    else lines.push(`- Not imported: ${o.source}: ${o.note}`);
    for (const w of o.warnings) lines.push(`    - ${w}`);
  }
  return lines.join('\n');
}
