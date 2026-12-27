// Mewby's MCP server: lets Claude (Claude Code, Claude Desktop, any MCP client) put documents into the binder.
// It runs on this machine over stdio and talks only to the binder's HTTP API (binder.ts). Its stdout is the
// protocol, so anything it has to say goes to stderr.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { Binder } from './binder.ts';
import { Importer, report, type Existing } from './importer.ts';

const VERSION = '0.1.0';

const server = new McpServer(
  { name: 'mewby', title: 'Mewby', version: VERSION },
  {
    instructions: [
      "Mewby is the person's local notes app: a binder of folders, pages (rich text), canvases (Excalidraw drawings) and workbooks (spreadsheets), running on this Mac.",
      'To import documents: files and folders on disk go through import_files, which reads them itself (Markdown, HTML, Word .docx, .doc, .rtf, .odt, text, .excalidraw), so their contents never need to pass through you.',
      'Anything else (a Confluence or Google Docs page, a web page, a PDF you read, text from the conversation) goes through import_text: write it as Markdown, keeping every heading, list, table, link and image.',
      'list_binder shows the folders, to choose where documents go. The tools return links to the new pages: give them to the person.',
    ].join(' '),
  },
);

const existing = z
  .enum(['keep-both', 'replace', 'skip'])
  .default('keep-both')
  .describe(
    'When the folder already has a page of the same name: keep-both (default) adds this one as "Name (2)"; replace puts the new content into that page, keeping its place and links, with its earlier version moved to Trash; skip leaves it as it is.',
  );

const folder = z
  .string()
  .optional()
  .describe('Where it goes: a folder path such as "Projects/Design docs" (missing folders are made) or a folder id from list_binder. Leave it out for the top of the binder.');

const fail = (err: unknown) => ({ content: [{ type: 'text' as const, text: (err as Error).message }], isError: true });

server.registerTool(
  'list_binder',
  {
    title: 'List the Mewby binder',
    description:
      "Lists the folders, pages, canvases and workbooks in the person's Mewby binder, with folder ids, so you can choose where to import documents and see what is already there.",
    inputSchema: {
      folder: z.string().optional().describe('Only what is inside this folder: a path such as "Projects" or a folder id. Leave it out for the whole binder.'),
      foldersOnly: z.boolean().default(false).describe('List folders only, without their pages.'),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ folder: spec, foldersOnly }) => {
    try {
      const binder = await Binder.find();
      const tree = await binder.tree();
      let rootId: string | null = null;
      if (spec?.trim() && spec.trim() !== '/') {
        const wanted = spec.trim();
        let match = tree.find((n) => n.id === wanted && n.kind === 'folder');
        if (!match) {
          let parentId: string | null = null;
          for (const name of wanted.split('/').map((s) => s.trim()).filter(Boolean)) {
            match = tree.find((n) => n.parentId === parentId && n.kind === 'folder' && n.title.trim().toLowerCase() === name.toLowerCase());
            if (!match) return fail(new Error(`There's no folder "${wanted}" in the binder. (Importing into it would make it.)`));
            parentId = match.id;
          }
        }
        rootId = match!.id;
      }
      const lines: string[] = [];
      const counts = { folder: 0, page: 0, canvas: 0, workbook: 0 };
      const walk = (parentId: string | null, depth: number) => {
        for (const n of tree.filter((t) => t.parentId === parentId).sort((a, b) => a.position - b.position)) {
          counts[n.kind]++;
          if (n.kind === 'folder') lines.push(`${'  '.repeat(depth)}${n.title || 'Untitled'}/  (folder ${n.id})`);
          else if (!foldersOnly) lines.push(`${'  '.repeat(depth)}${n.title || 'Untitled'}${n.kind === 'canvas' || n.kind === 'workbook' ? `  (${n.kind})` : ''}`);
          if (n.kind === 'folder') walk(n.id, depth + 1);
          if (lines.length > 600) return;
        }
      };
      walk(rootId, 0);
      const head = `Mewby at ${binder.base}: ${counts.folder} folders, ${counts.page} pages, ${counts.canvas} canvases, ${counts.workbook} workbooks${rootId ? ` in "${spec}"` : ''}.`;
      const more = lines.length > 600 ? '\n… (cut short; list one folder for the rest)' : '';
      return { content: [{ type: 'text', text: [head, ...lines.slice(0, 600)].join('\n') + more }] };
    } catch (err) {
      return fail(err);
    }
  },
);

server.registerTool(
  'import_files',
  {
    title: 'Import files into Mewby',
    description: [
      'Imports documents from disk into Mewby as pages, reading the files itself.',
      'Reads Markdown (.md, .mdx), HTML, Word (.docx; on a Mac also .doc, .rtf, .odt), plain text, and Excalidraw drawings (.excalidraw, imported as canvases).',
      "A directory becomes a folder of the same name, with its subdirectories as folders inside it; hidden files and node_modules are left out. Up to 300 documents a call.",
      "Pictures are copied into Mewby, so pages show them offline. A link from one imported document to another points at that page. A document's first heading or frontmatter title becomes the page title, otherwise its file name.",
      "PDFs, slides and spreadsheets aren't read here: read them yourself and use import_text.",
    ].join(' '),
    inputSchema: {
      paths: z.array(z.string().min(1)).min(1).max(100).describe('Absolute paths of files or directories (~ is allowed).'),
      folder,
      existing,
      recursive: z.boolean().default(true).describe('Include subdirectories of the directories given.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
  async ({ paths, folder: spec, existing: when, recursive }) => {
    try {
      const importer = await Importer.open();
      const { outcomes, folders } = await importer.importFiles({ paths, folder: spec, existing: when as Existing, recursive });
      const base = await importer.folder(spec);
      const where = base ? `"${importer.where(base)}" (${importer.binder.link({ id: base, kind: 'folder' })})` : 'the top of the binder';
      const text = report(outcomes, where) + (folders.length ? `\nFolders made for the directories: ${folders.join(', ')}` : '');
      return { content: [{ type: 'text', text }], isError: outcomes.length > 0 && outcomes.every((o) => o.status === 'failed') };
    } catch (err) {
      return fail(err);
    }
  },
);

server.registerTool(
  'import_text',
  {
    title: 'Import a document into Mewby',
    description: [
      'Saves a document you have as text (from Confluence, Google Docs, Notion, a web page, a PDF you read, or the conversation) as a Mewby page.',
      'Give the whole document, not a summary. Markdown is best: GitHub-style, with tables, task lists (- [ ]), fenced code (```mermaid stays a code block),',
      '<details><summary> for collapsible sections, and callouts as > [!NOTE], > [!TIP], > [!IMPORTANT], > [!WARNING] or > [!CAUTION] (they become coloured panels).',
      'Images as ![alt](url) are copied into Mewby: web addresses, data: URLs, or local paths (relative ones need baseDir).',
      "Leave the title out of the text (or as its first # heading, which is then dropped).",
    ].join(' '),
    inputSchema: {
      title: z.string().min(1).describe('The page title.'),
      text: z.string().min(1).describe('The whole document.'),
      format: z.enum(['markdown', 'html', 'text']).default('markdown').describe('markdown (default), html, or text (plain).'),
      folder,
      existing,
      sourceUrl: z.string().url().optional().describe('The web address the document came from, so its relative links and images work.'),
      baseDir: z.string().optional().describe('The folder on disk that relative image paths in the text start from.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  },
  async ({ title, text, format, folder: spec, existing: when, sourceUrl, baseDir }) => {
    try {
      const importer = await Importer.open();
      const outcome = await importer.importText({ title, text, format, folder: spec, existing: when as Existing, origin: { url: sourceUrl, dir: baseDir } });
      const base = await importer.folder(spec);
      const where = base ? `"${importer.where(base)}"` : 'the top of the binder';
      return { content: [{ type: 'text', text: report([outcome], where) }] };
    } catch (err) {
      return fail(err);
    }
  },
);

await server.connect(new StdioServerTransport());
console.error(`Mewby MCP server ${VERSION} ready.`);
