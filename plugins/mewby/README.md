# Mewby for Claude

Lets Claude put documents into your Mewby binder: design docs, specs, ADRs, runbooks and meeting notes, from wherever they are. Ask in plain words:

- "Import ~/work/payments/docs into Mewby under Projects/Payments"
- "Save this Confluence page to my notes"
- "Put the PDF on my desktop into Mewby as a page"
- "Re-import the design folder; the docs changed"

Or run the skill directly: `/mewby:import-docs ~/work/payments/docs`.

It has two parts:

- **An MCP server** (`server/mewby-mcp.mjs`) with three tools:
  - `list_binder` shows your folders.
  - `import_files` reads files and folders from disk itself.
  - `import_text` saves a document Claude has as text.
- **A skill** (`skills/import-docs`) that tells Claude how to use them. It covers which route suits each source, how to keep a document word for word, where pages go, and what to do when a page of the same name exists.

Everything stays on your Mac. The server talks only to your Mewby binder (`127.0.0.1:3001`, or the next port the app picked). It goes online for one thing: copying a document's pictures from the web.

## What it reads

| Source | Becomes |
|---|---|
| Markdown (`.md`, `.mdx`): frontmatter, tables, task lists, code, `> [!NOTE]` callouts, `<details>` | A page with the same structure. Callouts become coloured panels. |
| Word `.docx` (on a Mac also `.doc`, `.rtf`, `.odt`) | A page. Title, headings, lists, tables, links and pictures are kept. |
| HTML files and web pages | A page with just the document. Menus, footers, scripts and forms are left out, and Confluence, MkDocs and Docusaurus callouts become panels. |
| Plain text | Paragraphs and line breaks. |
| Excalidraw `.excalidraw` | A canvas, with its pictures. |
| PDFs, slides, spreadsheets, Confluence, Google Docs, Notion | Claude reads or fetches them and passes them on as Markdown. |

Every page goes through the same document rules as Mewby's editor. So it opens exactly as imported, and opening it changes nothing. Pictures are copied into Mewby's uploads, so they show offline. A directory becomes a folder of the same name, and links between its documents point at the new pages. Text keeps the page's own colours, as it does when you paste.

**Existing pages:** by default an import never touches an existing page. A second copy is added as "Name (2)". Ask Claude to *replace* or *update* instead, and the page keeps its place, star and links. Its earlier version goes to Trash as "Name (before import)".

## Install

**Mewby has to be running.** The Mewby app runs it, or `npm start` in the notes-app folder does.

**Claude Code.** This folder is a plugin marketplace. In Claude Code:

```
/plugin marketplace add ~/path/to/notes-app
/plugin install mewby@mewby-local
```

Use the folder you cloned the notes app into. Then restart Claude Code. To try it for one session without installing: `claude --plugin-dir ~/path/to/notes-app/plugins/mewby`.

**Claude Desktop** (the tools without the skill). Add this to `~/Library/Application Support/Claude/claude_desktop_config.json`, then restart Claude Desktop. Use the full path `which node` prints, because Claude Desktop doesn't see your shell's PATH:

```json
{
  "mcpServers": {
    "mewby": {
      "command": "/opt/homebrew/bin/node",
      "args": ["/Users/you/path/to/notes-app/plugins/mewby/server/mewby-mcp.mjs"]
    }
  }
}
```

It needs Node 20 or later. To point it at a binder somewhere else, add `"env": { "MEWBY_URL": "http://127.0.0.1:3071" }`.

## Changing it

The server's source is `mcp/` in the notes-app folder:

| File | What it does |
|---|---|
| `server.ts` | The tools |
| `importer.ts` | Folders, namesakes, links between documents |
| `convert.ts` | Documents to pages |
| `schema.ts` | The editor's document rules |
| `binder.ts` | The binder's API |

After a change, rebuild the bundle in this folder with `npm run mcp:build`, then run `npm run typecheck`.

If the editor gains a new kind of block, add it to `mcp/schema.ts` only when imports should be able to make it.
