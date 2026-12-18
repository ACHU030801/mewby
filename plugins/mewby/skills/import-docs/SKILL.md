---
name: import-docs
description: Import documents into Mewby, the person's local notes binder. Covers design docs, specs, RFCs, ADRs, READMEs, runbooks and meeting notes, from files or folders on disk (Markdown, Word, HTML, text, .excalidraw), PDFs, web pages, Confluence, Google Docs, Notion, or text in the conversation. Use when the person asks to import, save, copy, move, file or bring documents into Mewby, "my notes" or "the binder". Load it before listing or reading the documents, since its tools read files and folders themselves.
---

# Import documents into Mewby

Mewby is the person's notes app on this Mac. It holds a binder of folders, pages (rich text) and canvases (Excalidraw drawings). Its `mewby` MCP server provides three tools:

- `list_binder`: lists the folders and pages, with folder ids. Use it to choose a destination and to see what's already there.
- `import_files`: imports files and directories from disk. The server reads them itself, so their contents never pass through you.
- `import_text`: saves a document you have as text, preferably Markdown.

## Files and folders on disk: call `import_files` straight away

For anything on disk, the first and usually only step is one `import_files` call. Pass the paths the person gave, and their folder if they named one.

Don't list, `cat`, `find` or open the files beforehand. The tool handles all of it:

- It walks directories itself and skips hidden files and `node_modules`.
- It reads every supported format and copies the pictures.
- It reports anything it couldn't import, and why.

Looking first only costs time and puts the documents' contents through the conversation for nothing. Afterwards, act on what its report says, such as PDFs to read yourself.

## 1. Work out the source and the destination

**The source.** Pick the route by where the document is:

| Where it is | What to do |
|---|---|
| Files or folders on disk: `.md`, `.mdx`, `.html`, `.docx`, `.doc`, `.rtf`, `.odt`, `.txt`, `.excalidraw` | `import_files` with absolute paths, without reading the files first (see above). A directory becomes a folder, and its subdirectories become folders inside it. |
| PDFs, slides, spreadsheets, scans | Read them yourself (every page of a PDF), write each document out as Markdown, then use `import_text` once per document. |
| Confluence (Atlassian tools) | Fetch the page body, as Markdown if the tool offers it, otherwise as HTML (then pass `format: "html"`). Write Confluence info, note, warning and tip panels as callouts (below). For a page tree, import each page, and mirror the tree with folder paths such as `"Payments/Architecture"`. |
| Google Docs, Notion and other connected tools | Export as Markdown or HTML and use `import_text`. If you can save the file to disk instead (`.docx`, `.md`), `import_files` keeps more, including pictures. |
| A web page | Fetch it and pass the HTML with `format: "html"` and `sourceUrl`, so its relative links and images work. |
| Text in the conversation | `import_text` with Markdown. |

**The destination.** If the person names a folder, pass it as a path such as `"Projects/Design docs"`. Missing folders are created. If they don't, call `list_binder` with `foldersOnly: true`:

- If one folder clearly fits (a project folder with the doc's name, say), use it.
- If nothing clearly fits, leave `folder` out, which imports to the top of the binder, and say where the pages went.

Don't invent folder structures the person didn't ask for. A directory import brings its own folder anyway.

**Pages that already exist.** If a page of the same name is already in the folder, `existing` decides what happens:

- `keep-both` (the default) adds the new one as "Name (2)".
- `replace` updates the existing page in place: same place, star and links. Its earlier version goes to Trash. Use it when the person says update, sync, refresh or re-import.
- `skip` leaves the existing page alone.

If you're unsure whether they want an update or a copy, and `list_binder` shows a page of the same name, ask.

## 2. Writing Markdown for `import_text`

This applies whenever you write out a document yourself, from a PDF, Confluence, a web page or the conversation.

- **The whole document, word for word.** Never summarise, shorten, reorder or "clean up" the content. Don't add your own commentary, introductions or conclusions. Fix nothing except obvious conversion artefacts, such as broken line wraps in PDFs, page numbers, and running headers and footers.
- **The title** goes in `title`, not the text. If the text starts with a `#` heading that matches the title, that heading is dropped.
- **Keep the structure:** heading levels, numbered and bulleted lists (nested ones too), tables (GitHub tables), links, **bold**, *italic*, ~~strikethrough~~ and `code`.
- **Tasks** as `- [ ]` and `- [x]`.
- **Code** in fenced blocks with the language: ```` ```ts ````. Keep diagrams as code too: ```` ```mermaid ```` stays a code block, which a Mewby canvas can draw through its "Write it as text (Mermaid)" option.
- **Callouts** become Mewby's coloured panels. Write them as GitHub alerts:
  - `> [!NOTE]` for information (blue)
  - `> [!TIP]` for success or a tip (green)
  - `> [!IMPORTANT]` for a note (purple)
  - `> [!WARNING]` for a warning (yellow)
  - `> [!CAUTION]` for an error or danger (red)

  Put the callout's text on the following `>` lines. Confluence's Info, Tip and Warning panels map to NOTE, TIP and CAUTION. Its Note panel maps to WARNING, because it's yellow.
- **Collapsible sections** (Confluence "expand", toggles) as `<details><summary>Title</summary>` with the content inside and a blank line after `<summary>`.
- **Images** as `![alt](address)`. Web addresses and `data:` URLs are copied into Mewby. Relative paths need `baseDir` (a folder) or `sourceUrl` (a web page). You can't extract pictures from a PDF: keep each figure's caption as text, and tell the person the figures weren't brought over.

## 3. Afterwards

The tools return what happened, with links. Tell the person, briefly:

- Each page created or replaced, with its link. For many pages, list the folder link and the count.
- Anything that needs their attention: files that weren't imported and why, images that stayed web addresses or went missing, links that were dropped. Skip routine detail.

Don't re-read the imported pages to check them. The import already runs the content through the editor's own document rules.

## When something goes wrong

- **"Mewby isn't running"**: ask the person to open the Mewby app (or run `npm start` in the notes-app folder), then retry. Don't try to start it yourself.
- **"more than 300 documents"**: confirm the folder with the person, then import subfolders one at a time.
- **A file kind that can't be imported** (`.pdf`, `.pages`, `.pptx`, `.xlsx`): read it yourself and use `import_text`, as the tool's message says.
- **An image that needs a sign-in to download** (Confluence or Google attachments): it keeps its web address, so it may not show in Mewby. Say so.
