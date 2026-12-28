---
name: Mewby
description: A personal binder of notes in a white, standard workspace; every folder keeps its coloured divider tab.
colors:
  nav: "#ffffff"
  accent: "#2456c7"
  accent-hover: "#1c46a6"
  accent-soft: "#e9effc"
  accent-ink: "#1d4cb5"
  board: "#1d2540"
  board-deep: "#121729"
  board-mid: "#181f37"
  board-raised: "#262f4f"
  board-hover: "#222a48"
  board-line: "#313b5c"
  board-text: "#c6cce0"
  board-muted: "#949dbc"
  board-strong: "#f4f6fc"
  desk: "#eceef3"
  desk-deep: "#e3e6ed"
  sheet: "#ffffff"
  line: "#e3e6ec"
  line-strong: "#cdd2dd"
  ink: "#172033"
  ink-2: "#39435e"
  ink-muted: "#5a6380"
  ink-faint: "#6a7290"
  hover: "#f1f3f7"
  pressed: "#e6e9f0"
  link: "#2456c7"
  focus: "#3d6fe0"
  danger: "#c33d27"
  danger-soft: "#fdece8"
  tab-tomato: "#e8603f"
  tab-marigold: "#f2b035"
  tab-jade: "#36a872"
  tab-cobalt: "#4a7df0"
  tab-plum: "#a06bdb"
  tab-slate: "#8a93b0"
  tab-ink: "#121729"
  panel-info-bg: "#eaf1fe"
  panel-info-ink: "#2b63d9"
  panel-note-bg: "#f3eefc"
  panel-note-ink: "#7a45c2"
  panel-success-bg: "#e7f6ee"
  panel-success-ink: "#1f8754"
  panel-warning-bg: "#fff5d9"
  panel-warning-ink: "#a86b00"
  panel-error-bg: "#fdece8"
  panel-error-ink: "#c8412a"
  cat-stripe: "#34406b"
  cat-stripe-hover: "#3b4875"
  cat-nose: "#f0a08b"
typography:
  display:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(30px, 4.2cqw, 40px)"
    fontWeight: 750
    lineHeight: 1.18
    letterSpacing: "-0.024em"
  headline:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 750
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  subtitle:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.008em"
  body:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.7
  ui:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 600
    lineHeight: 1.45
  lozenge:
    fontFamily: "Hanken Grotesk Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11.5px"
    fontWeight: 700
    lineHeight: "20px"
    letterSpacing: "0.03em"
  code:
    fontFamily: "JetBrains Mono Variable, ui-monospace, SF Mono, Menlo, monospace"
    fontSize: "0.86em"
    fontWeight: 400
rounded:
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "12px"
  tab: "9px 9px 0 0"
  full: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  sheet: "80px"
  measure: "760px"
  chrome: "48px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "36px"
  button-secondary-hover:
    backgroundColor: "{colors.hover}"
  tool-button:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.sm}"
    size: "32px"
  tool-button-hover:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.ink}"
  field:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 10px"
    height: "36px"
  sidebar:
    backgroundColor: "{colors.nav}"
    textColor: "{colors.ink-2}"
  sidebar-row:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.sm}"
    height: "32px"
  sidebar-row-hover:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.ink}"
  sidebar-row-active:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-ink}"
  page:
    backgroundColor: "{colors.sheet}"
    padding: "40px 80px 120px"
  canvas-title:
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 8px"
    height: "32px"
  canvas-title-focus:
    backgroundColor: "{colors.sheet}"
  folder-chip:
    textColor: "{colors.ink-2}"
    rounded: "{rounded.xs}"
    padding: "3px 8px"
  folder-card:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.md}"
  panel-info:
    backgroundColor: "{colors.panel-info-bg}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "12px 18px 12px 14px"
  lozenge:
    typography: "{typography.lozenge}"
    rounded: "{rounded.xs}"
    padding: "0 6px"
  quick-bubble:
    backgroundColor: "{colors.board}"
    textColor: "{colors.sheet}"
    size: "56px"
  quick-card:
    backgroundColor: "{colors.sheet}"
    rounded: "{rounded.lg}"
    width: "380px"
    height: "460px"
  pending-badge:
    backgroundColor: "{colors.tab-marigold}"
    textColor: "{colors.tab-ink}"
    rounded: "{rounded.full}"
    height: "20px"
    padding: "0 6px"
---

# Design System: Mewby

## Overview

**Creative North Star: "A White Binder"**

At the user's request the binder (the web app) follows the standard look of a document workspace, in the manner of Confluence: a white sidebar with a page tree, separated by one hairline from a full-width white page under a fixed toolbar. Selection and primary actions use one blue. Craft lives in precision rather than in a costume: an exact 4px grid, one grotesk family, a fixed 760px reading measure and quiet states.

What the binder keeps of its own is the folder colour. Each folder has a divider-tab stock that answers "which section is this?" wherever that question comes up:
- its tab glyph in the tree, in lists and in search
- the 2px route line that draws down the tree to the open page
- the folder chip in the page's breadcrumbs
- the header of its card on Home
- the toolbar's active-button tint

Mewby, the cat from the floating window, is the app's logo in the sidebar, the favicon and the app icon.

The density is that of a calm document editor, not a dashboard. Hierarchy comes from size and weight in one grotesk family.

**Key Characteristics:**
- White sidebar (1px hairline on its right) and a full-width white page; no grey desk, no page card.
- One blue (accent) for the selected row, primary buttons and checked tasks.
- Six tab-stock colours used only to say "this section".
- One family for everything (Hanken Grotesk); JetBrains Mono for code only.
- 4px grid; 760px reading measure; heading outline in the right margin when there is room.
- Chrome dims to 30% while typing and comes back on pointer movement.

The floating quick-note window keeps its own pocket-binder design (divider tabs along the card, Mewby as the bubble), described under Components.

## Colors

Cool ink neutrals on white, one blue for selection and action, and six saturated divider-tab stocks reserved for section identity.

### Primary
- **Accent Blue** (accent, accent-hover): primary buttons, the create row in search, checked task boxes and the sidebar resize line. It is the same blue as document links.
- **Selection** (accent-soft ground, accent-ink text, 6.6:1): the selected row in the sidebar (the open page or folder, Home or Trash) and drop targets.

### Secondary
- **Tab Stocks** (tab-tomato, tab-marigold, tab-jade, tab-cobalt, tab-plum, tab-slate): one per folder, auto-assigned in rotation. They appear on:
  - the folder's tab glyph (tab colour, with its back panel mixed 45% into white) in the tree, lists, search and Home cards
  - the route line down the tree to the open page
  - the folder chips in breadcrumbs (14% into white; 24% on hover) and the small markers before folder paths
  - the toolbar's active-button tint (20% into white) and text selection (30% into white)
  - the floating window's divider tabs

  Labels on a full tab fill (the floating window's tabs) always use Tab Ink (tab-ink), which keeps contrast at or above 4.5:1.

### Tertiary
- **Panel Pairs** (panel-*-bg / panel-*-ink): tinted grounds with a matching icon ink for the info, note, success, warning and error panels inside documents. Their grounds never appear in the chrome. In chrome status lines (the binder's save state, the quick note's footer) only the icon takes the panel ink; the text stays on the ink ramp.
- **Link Blue** (link) and **Focus Blue** (focus): document links, and focus rings or field focus borders.
- **Pressboard Navy** (board ramp): Mewby's fur, the floating window's bubble and pills, and dark overlays (tooltips, toasts, the dictation pill). It no longer colours the binder's chrome.
- **Cat Only** (cat-stripe, cat-stripe-hover, cat-nose): Mewby's forehead stripes and nose. They never appear anywhere else.

### Neutral
- **Sheet** (sheet) and **Nav** (nav): the page, sidebar, popover and card surface, all white.
- **Desk** (desk, desk-deep): kept as tokens for the floating window; the binder no longer uses a desk ground.
- **Hairlines** (line, line-strong): 1px rules, the sidebar edge, card and table borders, and field strokes.
- **Ink ramp** (ink, ink-2, ink-muted, ink-faint): body text, sidebar rows and secondary UI text, metadata and section titles, then placeholders, hints and idle icons.
- **Hover / Pressed** (hover, pressed): row and button hover fills, and pressed or nested hover fills.

### Named Rules
**The Tab Means Section Rule.** A tab colour appears only where it answers "which folder is this?": the tab glyph, the route line, the breadcrumb chip, the toolbar's active tint and the floating window's tabs. Never use one as a generic accent, a button fill, a selected-row fill or decoration; selection is Accent Blue. One recorded exception: the floating window's pending badge is Marigold with Tab Ink, because it counts notes still waiting to be filed, not a section. A second: Mewby, the cat who is both the quick-note bubble and the app mark, wears Tomato and Marigold in its inner ears and Marigold in its eyes. These are the cat's own colours, so they are identity, not a section. The other companions (see App Mark) wear the same stocks as identity colours on the same terms: the dog's Marigold brows, the princess's Marigold crown and Plum dress, the snake's and frog's Jade, the owl's Marigold eyes and Tomato beak, the fox's Tomato coat, the penguin's Marigold beak and feet, the dragon's Plum scales and Marigold horns, the robot's Slate steel and Cobalt bolts, the hamster's apricot (a Marigold relative), the unicorn's Marigold horn, the dots on the guy's boxer shorts, the gal's Marigold hoops and necklace. The bear's cocoa is its own, the one companion colour from outside the stocks, because a bear in a tab stock reads as a toy rather than a bear. No other tab stock appears outside a section marker.

**The Dark Label Rule.** Text on a tab-stock fill is always Tab Ink, never white.

**The Live Means Red Rule.** Danger red has one meaning besides destruction: the microphone is live. While dictating, the mic button fills with danger red and a red dot leads the "Listening" label. Nothing else is red unless it deletes or fails.

**The Keep The Hue Rule.** Derive tab tints by mixing the tab toward white (`color-mix(in oklab, var(--tab) N%, white)`) or from its own hue (`oklch(from var(--tab) …)`), never toward navy or grey: a warm tab mixed into a dark neutral turns to mud.

## Typography

**Display Font:** Hanken Grotesk Variable (with ui-sans-serif, system-ui)
**Body Font:** Hanken Grotesk Variable
**Label/Mono Font:** JetBrains Mono Variable, for code blocks and inline code only. Words in a code block take bold, italic (the font's own italic), underline, strikethrough, a text colour and a highlight from the toolbar like any text (no links or inline code); a text colour shows over the syntax colours, a highlight sits under them. A code block takes one of the cell tints as its whole background, from a 28px paint-bucket button in its bar between the language and Copy (Ink Muted; a 7% ink wash on hover and while open, as the bar's other controls now have, so they read on any tint): the cell swatches in a popover under it (bottom-end), the current one outlined in Ink, No colour first. Before the tint, **Format** (ListIndentIncrease and the word, 12.5px/550 Ink Muted, like Copy, with the same wash) tidies the code with its language's own formatter, loaded the first time it's needed and run on the Mac (`format/formatters.ts`: Prettier and its plugins, sql-formatter, and ruff, gofmt, shfmt, clang-format and ktfmt as WebAssembly). It writes in only what changed (`format/edits.ts`), so marks stay on their words and ⌘Z takes it back whole; ⇧⌥F does it from the caret. It reads Formatted or Already tidy with a Check for 1.6s, and Formatting… with a spinning loader only while a formatter is still loading. A plain-text block that parses as JSON is formatted as JSON and becomes a JSON block. When the code doesn't parse, or the block is plain text, a line in Danger (12.5px/500, one line, ellipsis) beside the language says why for a few seconds. Ruby, Rust, Swift and Diff have no formatter: their Format sits at 55% and says so.

**Character:** a single warm grotesk at every size. The title and headings get their authority from weight (700–750) and tight negative tracking, not from a second face.

### Hierarchy
- **Display** (750, clamp(30px, 4.2cqw, 40px), 1.18): the page title, one per sheet.
- **Headline** (750, 28px, 1.25): document H1.
- **Title** (700, 22px, 1.3): document H2.
- **Subtitle** (700, 18px, 1.35): document H3. H4–H6 step down to 16, 14 and 13px; H6 is in ink-muted.
- **Body** (400, 16px, 1.7): document text at a 760px measure. Paragraph rhythm is 0.75–0.85em between blocks.
- **UI** (400, 14px, 1.45): chrome, menus and sidebar rows.
- **Label** (600, 12.5px): sidebar section titles, field labels, the byline (13px, tabular numerals).
- **Lozenge** (700, 11.5px, 0.03em, uppercase): status lozenges only.

### Named Rules
**The One Family Rule.** Hierarchy is scale and weight within Hanken Grotesk. Don't introduce a second display face.

**The Headings Breathe Above Rule.** Headings carry roughly three times more space above (1.3–1.7em) than below (0.5em), so each heading binds to the text it introduces.

## Layout

The shell is a three-column grid: the resizable white sidebar (220–440px, default 272px, a 1px line hairline on its right), the main column, and the Reminders panel's column (none while it is closed; clamp(340px, 27vw, 392px) while open, from 1101px up; see Reminders panel). The main column stacks a 48px toolbar row (toolbar plus page actions, hairline below) above the scrolling page.

The page is white and full-width; its text is centred at the 760px measure, held there by 80px side padding (56px under 1100px, 28px when the page column is narrower than 760px). Breadcrumbs start 40px under the toolbar. The page column is a size container named `desk`:
- **At 1140px and wider**, a third column opens for the heading outline: `minmax(28px,1fr) | page | minmax(240px,1fr)`, its top level with the breadcrumbs.
- **At 900px and narrower** (viewport), the sidebar becomes an off-canvas drawer (min(86vw, 320px)) over a scrim. The toolbar scrolls horizontally and fades at its right edge, and the full-width toggle is hidden.

The toolbar takes the room the page actions leave (the save state reserves 72px, enough for "Saving…"). When that room is narrower than the toolbar's 790px, whole groups drop out at the widths the floating window measured for the same toolbar: insert (≤790px), undo/redo (≤620), alignment (≤537), the text-style menu (≤503), numbered list (≤354), then the lists (≤320). Everything dropped is still in the + menu, the slash menu or on the keyboard. With the default sidebar the full toolbar fits from a 1280px window.

Full-width pages drop the measure and pad with clamp(32px, 6cqw, 96px).

All spacing sits on a 4px grid (4, 8, 12, 16, 24, 32, 40).

## Elevation & Depth

The binder is flat. The sidebar, the toolbar row and the page are all white and separated by 1px hairlines; nothing that is part of the layout casts a shadow. Shadows belong only to things that float over the layout: menus, popovers, the floating table, link and image toolbars, toasts, the search palette, and a folder card while it is hovered. The shadows are low, diffuse and navy-tinted.

### Shadow Vocabulary
- **Float** (`box-shadow: 0 1px 3px rgb(18 23 41 / 0.08), 0 8px 24px -6px rgb(18 23 41 / 0.2)`): the floating table, link and image toolbars, and the sidebar reveal button.
- **Card hover** (`box-shadow: 0 1px 2px rgb(18 23 41 / 0.04), 0 6px 16px -8px rgb(18 23 41 / 0.14)`): a Home folder card under the pointer, with its border stepping from line to line-strong.
- **Pop** (`box-shadow: 0 2px 6px rgb(18 23 41 / 0.07), 0 18px 44px -10px rgb(18 23 41 / 0.26)`): menus, popovers, slash and mention menus, toasts, and the floating quick-note card (with a 1px hairline ring).
- **Sheet** (`box-shadow: 0 1px 2px rgb(18 23 41 / 0.05), 0 10px 30px -14px rgb(18 23 41 / 0.16)`): kept for the floating window; the binder no longer lifts pages or lists.
- **Bubble** (`filter: drop-shadow(0 1px 1px rgb(18 23 41 / 0.3)) drop-shadow(0 8px 10px rgb(18 23 41 / 0.32))`): the floating window's cat only. It is a filter, not a box-shadow, so the shadow follows the ears and head.

### Named Rules
**The Only Floating Things Cast Shadows Rule.** If it is part of the layout (the sidebar, the toolbar row, the page, a list, a card at rest), it separates by hairline. If it floats over the layout, it takes Float, Pop or Bubble. The mobile sidebar drawer is the one layout surface that floats: it casts a shadow only while open.

## Shapes

Corners are gently rounded on a short scale: 4px for lozenges and small chips; 6px for rows, tool buttons and fields; 8px for buttons, panels and menus; 12px for sheets and cards. Count badges are pills (`--r-full`, radius half the height). The quick-note cat is the one drawn silhouette outside this scale.

The one signature silhouette is the divider tab. In the binder it is an SVG glyph (a folder back with a tab on its top-left) that marks folders in the tree, lists, search and Home cards, and lifts 1.5px when the folder is open; a folder's own page shows it at 44×40px above the title. In the floating window it is a full tab with rounded top corners only (9px 9px 0 0, `--r-tab`).

Rules are 1px hairlines. The open route in the tree is the one 2px line. Folder chips in breadcrumbs use the 4px radius; folder cards use 8px.

## Components

### Buttons
Quiet and solid.
- **Shape:** gently rounded (8px); 36px tall, or 30px for small buttons.
- **Primary:** Accent Blue fill with white text; it deepens to accent-hover on hover.
- **Secondary:** Sheet fill, 1px line-strong stroke, ink text; it turns to the hover tint on hover.
- **Quiet:** text-only in ink-2, with a hover tint.
- **Focus:** a 2px Focus Blue outline via `:focus-visible`.

### Toolbar
A row of 32px square tool buttons (6px radius) separated by hairline dividers. The active state is tinted from the current folder's tab colour (20% into white), so even the toolbar knows which section you're in. Every button has a tooltip that includes its shortcut.

**Dictate** sits just before the + menu and never folds away. Idle, it is a plain mic. Live, it fills with danger red, shows a stop square, and carries a ring that swells with the voice (a box-shadow from 1px to 6px, so nothing shifts; a fixed 2px ring under reduced motion). A navy pill (board-900, 12.5px/600, tabular figures) floats 8px under it: a red dot, "Listening 0:07" and "Esc to discard" in 62% white; then "Writing it down in English…" while Whisper works. The pill lives in `<body>` so a scrolling toolbar can't clip it, and replaces the tooltip while live. A translation ends with a toast, "Heard German, written in English."; English needs none.

**Live words.** While it listens, what Whisper has understood so far sits at the insertion point in Ink Faint (`--ink-faint`, 4.8:1 on paper), in the page's own type, so you read it as the text-to-be, not as a message. It catches up about once a second. After it pulses a 7px Accent dot (opacity 1 → 0.25 over 1.1s): a space's width after a word, hard against the caret on an empty line, and alone at first, before any words. Once you stop, the dot goes and the grey words breathe (opacity to 0.45 over 1.1s) while the whole recording is written down, then the real text replaces them in place. The words are a widget, not part of the page: no undo step, never saved, hidden from screen readers, and they hide the empty line's placeholder. Under reduced motion the dot and the words hold still.

### Inputs / Fields
- **Style:** 36px tall, Sheet fill, 1px line-strong stroke, 6px radius.
- **Focus:** the border turns Focus Blue and gains a 3px Focus Blue ring at 18%.

### Navigation (sidebar)
- **Head:** the companion at 30px (Mewby unless another was chosen), watching the pointer (see App mark), in a 40px button that opens the companion picker (hover fill, Pressed while the picker is open, its tip starting at its left edge); beside it "Mewby" (16px/700, ink), a 32px link home with its own hover fill; the collapse button on the right.
- **Search:** a 34px white field with a line-strong hairline, ink-faint text and a ⌘K key chip (hover fill, line hairline). On hover the border steps to #bac0cd.
- **Row:** 32px tall, 6px radius, ink-2 text. On hover it gets the hover fill and ink text. The selected row (the open page or folder, Home, Trash) is accent-soft with accent-ink text at 600, its file icon in accent-ink. Folders on the route to the open page show their label in ink at 600. Idle icons, carets and row actions are ink-faint; row actions hover to the pressed fill.
- **Hierarchy:** 16px indent per depth with a 1px line guide. Along the open route the guide becomes a 2px line in the folder's tab colour, drawn above row fills, that draws downward (420ms).
- **Shortcut sections:** Starred (only when something is starred) and Recent (the last five opened pages, without the open one) sit above the Binder. Both collapse. The tree alone carries the selected state; an open page listed under Starred gets only the hover fill.
- **Reminders:** under Home, a Bell row like the others, but a button: it opens and closes the Reminders panel (aria-expanded), and shows the selected fill while the panel is open or the Reminders page is. On that page it gives the keyboard to the page's composer instead. While any reminder is overdue it carries a count pill on the right (20px min, 18px tall, Danger with white 11.5px/700 tabular figures). When a reminder comes due its bell swings once (900ms, ±12° about its top, easing out; still under reduced motion).
- **Habits and Context:** plain link rows under Reminders (Sprout, then Library), with the selected fill and aria-current on their own pages.
- **Foot:** Trash alone, above a hairline.
- **Mobile:** an off-canvas drawer over a scrim; it casts its shadow only when open.

### Page
A full-width white page under the toolbar, its content at the 760px measure. In order it holds:
- breadcrumbs, where each folder is a chip in its tab colour (14% into white, ink-2 at 550, a small tab marker) and parent pages are plain links
- an emoji icon
- the display title, an auto-growing textarea
- the byline: updated time, word count and reading time
- the document
- "Pages inside", above a hairline, when the page has children

A folder's own page shows its tab glyph at 44×40px above an editable title, the tab-colour picker and the New page / Folder buttons, then its contents as a list.

**Heading links:** every heading with words in it has a 26px link button (Link icon, Ink Faint; Hover fill and Ink on hover; 22px in H4–H6) 6px after its last word. It shows only while the pointer is over the heading or the button has focus, and at 55% on touch screens. Pressing it copies the binder's address for that heading, `#/p/<page>/<anchor>`, as text and, for editors that take it, as the heading's words linked; a toast says "Link to “…” copied". The anchor is a short id saved with the heading the first time its link is copied, not made from its words, so the link survives renaming; Undo doesn't take it back, and a pasted copy of a heading on the same page doesn't inherit it. Opening a link scrolls the heading to the top and washes it in Accent Soft (a 6px spread past the words) that fades over 2.2s, static under reduced motion. If the heading has gone, the page opens at the top with a toast that says so. A link to a heading inside a page opens in place rather than in a new tab.

**Links to a heading on the same page:** the link editor (⌘K, `/link`) lists the page's headings under the address field, under a "Headings" label (12px/600, Ink Muted). Each heading is a 32px row (Hash icon in Ink Faint, 13.5px words on one line ending in …), indented 14px for each level below the page's top heading level, up to three. A row is picked with Hover fill, and the heading the link already goes to has a check in Accent. The list scrolls past 212px. Typing filters the list, any case, with exact and starts-with matches first, and picks the first match. ↑ and ↓ move through the list, and ↑ from the first row picks nothing (Enter then applies what was typed). Anything that looks like an address hides the list. The field's placeholder becomes "Paste a URL, or find a heading", and the primary button reads "Link heading" while a heading is picked. With nothing selected, the heading's words become the link's text. The link is `#<anchor>`. A heading with no anchor is given one in the same step, so one Undo takes back both. A click on such a link, or on the page's own address for one of its headings, goes there: the cursor moves to the end of the heading, and the heading glides to the top and lights up as above. The link shows a pointer. Shift- and Option-click place the cursor as usual. The link's toolbar shows the heading's words with a Hash icon instead of the address, and clicking it goes there. Copy gives the page's full address for the heading, and is hidden where there's no address (a note still being written). Once the heading is gone, the toolbar says "That heading isn’t here any more" in Ink Faint, and a click on the link just places the cursor.

**Pasting:** text pasted from another app arrives in the page's own ink. Its text and background colours (and old `<font color>`) are dropped; bold, links, lists, tables and the rest come through. Text copied from a Mewby page keeps the colours given to it here.

**Lists:** lists of a kind that touch are one list, so a numbered list never restarts at 1 under itself with a gap above. However two come to meet (Enter twice then `1. `, a paste, a block deleted between them), the second joins the first and the numbers run on; the first list's start and numbering style are kept. Bullet and checkbox lists join the same way; different kinds stay apart. Any block between two lists, an empty line included, keeps them apart, which is how a new list starts at 1. A page saved with lists touching is put right on its first edit, not by opening it.

**Chat about this page:** a column to the right of the page (clamp(320px, 30vw, 400px), white, a Line hairline on its left), entering with a 14px slide and fade (240ms ease-out, none under reduced motion); the page measures only its own column, so it reflows beside the chat (the outline drops out, the sheet's side padding steps down) rather than being covered. At 900px and below it comes over the page from the right with the pop shadow. Its toggle in the page actions is a 32px icon button (MessageCircle) that sits on Accent Soft with Accent Ink while open. A 52px header holds the icon, "Chat about this page" (14px 650) and quiet Earlier chats (History, a clock; Accent Soft while its menu is open; off while Claude answers) / New chat / Close icon buttons. Empty, it says "Ask Claude anything about this page." (15px 650) over a 13px Ink Muted line, then three suggested questions as left-aligned pills (Line border, 13px ink-2, Hover on hover); when the page has saved chats, "Earlier chats" (12px 650 Ink Muted) follows 28px below, with the latest three as full-width rows (13.5px ink-2 question cut with an ellipsis, the time or day right-aligned in 12px Ink Faint tabular figures, Hover on hover; a spinner in place of the time while one opens) and "All N chats" (12.5px 600 Accent Ink, Accent Soft on hover) when there are more. **Saved chats** (binder only, kept with the page in notes.db, named by their first question): a chat is saved each time an answer is whole, stopped or left behind; a failed answer and a question still waiting aren't, and opening a chat doesn't move it up the list. The Earlier chats menu is a 320px popover under the clock (bottom-end), "Chats about this page" as its label, then a scrolling list (up to 380px) of two-line rows: the question (13.5px Ink, one line) over "time · N questions" (12px Ink Faint); the open one sits on Accent Soft, its meta in Accent Ink beginning "Open now". A 28px trash button shows at the row's end on hover or focus (Danger on Danger Soft when pointed at); it asks first, turning the row Danger Soft with "Delete this chat?" and a solid Danger "Delete" beside a quiet "Keep" (focused). Deleting the open chat starts a new one. Empty, the menu says "No saved chats about this page yet. Each chat is kept here once Claude answers." A save that fails takes over the privacy line in Danger until the next one works. Your words sit right-aligned in an Accent Soft bubble (14px/1.5, 14px radius with a 4px corner towards you); Claude's answers have no bubble and read in the page's own type a size down (14.5px/1.6), chips and lists included. A table in an answer sits in a rounded Line frame (8px radius) with Line rules between rows only, a header row of 12.5px 650 Ink on a 4% ink wash, and 13.5px/1.5 cells (7px 12px padding) in Ink 2, the first column in Ink, figures tabular; the divider's alignments (:-: centred, --: right) carry over. Columns size to their words with a 6.5em floor; a table that can't fit even at that width gives each column up to 12em instead and scrolls sideways in its frame, with a soft shade at whichever edge has more. While Claude writes, a table's rows appear whole and the table only once its header and divider are both in, so no raw | lines show, and the pulsing dot sits in the last cell. Inserted, it becomes the page's own table. Each answer has a quiet row under it (Insert in page as a 12.5px 600 text button, Copy as a 28px icon; full strength on hover and on the latest answer, 70% otherwise; "Inserted" / "Copied" with a check for 1.8s). While Claude works: a spinner and "Claude is reading the page…" in Ink Muted, until the first words arrive; from then the answer grows in place as Claude writes it, drawn once per frame, with a 7px Accent dot pulsing (1.1s ease-in-out, opacity 1 to 0.25) after the last word, steady under reduced motion. The log follows the answer down while you're at the bottom (within 48px) and leaves you alone once you scroll up to read. Stopping keeps the words so far, with a 12px Ink Faint “Stopped” beside its actions. Leaving mid-answer (another page, or closing the panel) does the same; with no words yet, the question waits under a quiet Ink Muted "Stopped when you left the chat." with Try again. A failure is a Danger line with Try again. The composer is a 12px-radius auto-growing field (44px to 180px) with a 30px round Accent send button inside its bottom-right corner (Pressed and Ink Faint while empty), which becomes an ink Stop square while Claude works; under it, an 11.5px Ink Faint "Sent to Claude with your login · secrets stay here" ("Claude only reads the sources you attach · secrets stay here" once a source is attached). **Context in the chat:** a wrapping row (6px gaps) just above the composer. It starts with a 28px pill, "Add context" with a Library icon (Line Strong hairline, 12.5px 600 Ink 2; Hover fill on hover; Accent Soft with Accent Ink and a 38% accent hairline while its menu is open), which reads "Context" once something is attached and is off while Claude answers. Each attached source follows as a 28px Hover-grey chip: its 13px icon in Ink Muted, the name (12.5px 600 Ink 2, cut at 150px) and a 22px round × (Ink Faint; Pressed fill and Ink on hover). A source that has failed turns its chip Danger Soft with #a12f1c; one that is syncing, Accent Ink. The menu is a 320px popover above the pill (top-start), "Claude may look things up in" as its label, then the sources as menuitemcheckbox rows (7px 10px, Hover fill on hover or focus): a 16px check box (1.5px Line Strong; ticked, Accent with a white check), the source's 28px tinted tile (folders and repositories Panel Info, AWS Panel Warning, MongoDB Panel Success), the name (13.5px 600 Ink) over its detail (12px Ink Muted; "Needs a look: …" in #a12f1c). Space or Enter ticks a row and the menu stays open; a source that isn't ready can be taken out but not ticked. A separator, then "Manage context…" (or "Set up context…" with none) links to the Context page. **What Claude looked at:** while it works with sources, the steps replace the spinner line as a short list in 12.5px Ink Muted: the latest three, each with its kind's 13px icon (a spinner on the one under way), and "N things looked at before" over them when there are more; any words Claude wrote before a step are let go of. Once the answer is in, they fold into a disclosure above it: "Looked 3 things up" with a 13px chevron that turns 90° open (a 6px-radius Hover fill on hover), listing every step.

### Page history
Earlier versions of a page, kept by the server as the page is saved (`server/history.ts`), with a list beside the page and the chosen version shown in the page's place (`PageHistory.tsx`, `history.css`). Binder only, pages only.
- **Opening:** "Page history" in the page's More menu, after Duplicate (History icon; it reads "Close page history" while open). The list and the chat share the column beside the page: opening one puts the other away.
- **The list:** a column on the right of the page (clamp(280px, 24vw, 320px), Sheet, a Line hairline on its left), entering like the chat (a 14px slide and fade, 240ms ease-out, none under reduced motion); the page reflows beside it. Its 52px header is the chat's: the History icon, "Page history" (14px 650) and a quiet Close. At 900px and below it comes over the page from the right with the pop shadow, and is put away while a version is read.
- **Rows:** a listbox. "The page now" over "What you’re writing" comes first, then the versions, the latest first, under day labels (Today, Yesterday, then the date; 12px 650 Ink Muted). A row is two lines with 7px 10px padding and a 6px radius: the time (13.5px Ink, tabular figures) over one line of 12px Ink Faint that ends in … when it can't fit: the word count, then why it was kept when there was a reason ("Before a big cut", "Before a restore", "Before it was overwritten"), then "Titled “…”" when the title was different then. Hover fill on hover; the one showing sits on Accent Soft with its time at 600 and both lines in Accent Ink. A 13px spinner follows the time while a version opens.
- **Keys:** focus lands on the row that is showing. ↑ and ↓ move and show at once, Home and End go to the ends. Esc goes back to the page when a version is showing, and closes the list when none is; closing returns focus to the page.
- **Empty and failed:** with nothing kept yet, 13px Ink Muted: "No earlier versions yet. Mewby keeps one when you come back to a page and start writing, and every ten minutes while you write." A list or version that won't load is a 12.5px Danger line with "Try again" in Accent Ink. At the foot, 11.5px Ink Faint: "Kept with the page, on this Mac. Restoring one keeps the page as it is now, too."
- **A version in the page's place:** the page being written is hidden, not closed, so its cursor, scroll and unsaved words are as they were on the way back. Above the version, an Accent Soft band (at least the chrome's height, 8px 12px 8px 18px padding) holds the History icon in Accent Ink, "The page as it was **yesterday at 4:12 PM**." (14px Ink, the time at 650) and small buttons: a quiet "Back to the page" and the primary "Restore this version", with a quiet "Versions" before them at 900px and below to bring the list back. The band wraps when it runs out of room. Under it the version reads in the page's own sheet and type: its title as the display title (not a field), a byline of when it was saved and its word count, then the document, read-only: words can be selected and copied, nothing can be typed, and headings show no link buttons. The toolbar stays where it is at 35% and takes no clicks or keys.
- **Restoring:** the button shows a spinner and waits for any save under way, then the version's words and title replace the page's as one change. A toast says "Restored the page as it was yesterday at 4:12 PM." with Undo, which puts back the words and title from just before. The page as it was before the restore is kept as a version of its own.
- **What is kept:** the page as it was just before a save, when ten minutes or more have passed since the last one kept (so, coming back to a page, and every ten minutes of writing); before a save that leaves 60% or less of a page of 40 words or more; before a restore; and before a save that hadn't seen what it replaced. A save of the same words, a title-only save and a blank page keep nothing. Every version from the last day stays; for a week, the last of each hour; after that, the last of each day; 300 a page at most, the oldest going first. A save never fails because its version couldn't be kept.

### Canvas
A whiteboard that lives in the binder beside pages (`CanvasView.tsx` around the drawing in `src/canvas/CanvasBoard.tsx`, `canvas.css`), drawn with Excalidraw. The same drawing opens in a quick-note tab; see Floating Quick Note.
- **Chrome:** one 48px bar in place of the page toolbar: the folder breadcrumbs (hidden at 900px and below), a Shapes icon in Ink Faint, the title, then the page actions (save state, Star, More). The title is a bare 32px field (15px/600, ink, 6px radius) that takes the Hover fill on hover and, focused, a Sheet ground with an Accent border and a 3px Accent Soft ring. Empty, it reads "Untitled canvas" in Ink Faint.
- **Stage:** Excalidraw fills the rest, edge to edge, on white. It takes the binder's colours: Accent Blue for the chosen tool, selection and primary buttons (its own purple never shows, dialogs included), the Hover tint for its raised surfaces and the binder's UI font for its menus. Its theme toggle, AI tools and save-to-file are off.
- **Drawing defaults:** clean lines (roughness 0), Nunito for text, elbow arrows and a white background, so a diagram looks finished without changing a setting. Each canvas remembers the last style used, and each browser remembers where it was scrolled.
- **Empty canvas:** Excalidraw's welcome hints in the binder's voice: the Shapes mark in Accent, "Draw a flowchart, a diagram or a quick sketch." (17px/550, Ink Muted, UI font) and four items: Start a flowchart, Start an architecture diagram, Write it as text (Mermaid) and Help.
- **Templates:** drawn in Excalidraw's own pale palette (green to start and end, blue for steps and services, yellow for decisions and queues, red for problems, violet for stores) with ink strokes and grey labels on arrows; the architecture template marks its backend with a dashed boundary and a plain text label rather than a frame, which would clip the arrows coming in.
- **In lists:** a canvas carries the Shapes glyph (or its emoji) wherever a page carries FileText: the tree, Recent, Starred, Home, folder lists, search and Trash. Counts say "N pages and M canvases" (with workbooks, "N pages, M canvases and K workbooks"; a kind with none is left out).
- **Rules:** a canvas holds nothing, so it has no + action, no "New page inside" and is never a drop target in the tree. It can be starred, duplicated, moved and trashed like a page.

### Workbook
A spreadsheet that lives in the binder beside pages and canvases (`WorkbookView.tsx` around `src/workbook/WorkbookBoard.tsx` and `Grid.tsx`, `workbook.css`). It is an Operate surface: it should feel like the spreadsheet people already know, in the binder's colours, with nothing to learn.
- **Chrome:** the canvas's 48px bar: breadcrumbs, a Sheet icon in Ink Faint, the title field (same treatment; empty, "Untitled workbook"), then the page actions. Under it, a 44px toolbar of the page toolbar's 32px tool buttons in groups split by the usual separators: Undo, Redo | Currency (the local currency's icon), Percent, fewer and more decimals, and the "123" format menu (12.5px/650 with a ChevronDown in Ink Faint; each format shows an example as its hint) | Bold, Italic, Underline, Strikethrough | Text colour, Fill | Align left, centre, right | AutoSum (Sigma), Sort and Freeze menus. On means the toolbar's Accent Soft state. Below, a 36px formula bar: a name box (the address or range, 13px/600 tabular Ink 2, a Line hairline on its right; Ink while focused), an italic "fx" (13px/650 Ink Faint, Accent while the bar has focus) and the bar field (13.5px Ink).
- **Grid:** a white sheet, one scroll container, with sticky headers. Column and row headings are 24px tall (rows 48px wide) on the header ground, Hover mixed 62% into white, in 12px/500 Ink Muted tabular figures (row numbers 11.5px), with Line hairlines right and below. The headings of the selection take Accent Soft with Accent Ink at 650; a whole selected row or column, #d6e2fa. Cells are 24px rows of 13px/23px Ink in the UI font with tabular figures, 104px wide by default (32–800px), with Line gridlines. Numbers and dates sit right, text left, TRUE/FALSE centre; text runs on over empty cells to its right. An error shows its code (#DIV/0!, #REF!, #CYCLE!) centred in 12px/600 Danger, with what went wrong as its tooltip.
- **Selection:** the range is a 9% Accent wash with a 1px Accent edge, the active cell left unwashed inside a 2px Accent ring, and a 7px Accent fill handle with a white edge at the corner. Copied cells wear a 2px dashed Accent marquee until Esc or the next edit; a fill drag shows a 1px dashed Ink Muted outline. While a formula is being typed, each reference in it gets a 2px ring in its own colour from a six-colour set (#2b5fcc, #6e3fb5, #0e7c86, #a85a00, #1f7a4d, #c0392b). Column edges show a 3px Accent bar on hover for resizing.
- **Editing:** the cell becomes a white field in place, Ink caret, the cell's bold or italic kept. Typing a formula opens a suggestion list in the binder's popover (300–440px): the function name in 12.5px/600 mono Ink over its description in 12.5px Ink Muted, the active row on the Hover fill; inside a function's brackets a hint shows its signature in the same mono with the description in Ink Muted.
- **Fill colours and text colours:** the same soft tints and ink colours as table cells and the text-colour menu, so a workbook and a page share one palette.
- **Foot:** a 40px band with a Line hairline above: a 30px + button (Ink 2, Hover fill), then the sheet tabs (30px, 13px/500 Ink Muted, Hover fill and Ink on hover; the current one Accent Soft with Accent Ink at 650 and a 20px caret button for its menu). Renaming swaps the tab for a 30px field with an Accent border. On the right, the status line in 12.5px Ink Muted tabular figures, "Sum", "Average" and "Count" with their values in Ink at 600, shown when more than one cell is selected. Under the last row, a quiet "Add 100 more rows" button (32px, Line Strong border, 13px/600 Ink 2).
- **Menus:** right-clicking a cell, a column heading or a row heading opens the binder's context menu with what fits there (cut, copy, paste; insert or delete rows and columns; clear; sort; fit width; freeze). The sheet tab's menu offers Rename, Duplicate, Move left, Move right and Delete (Danger).
- **In lists:** a workbook carries the Sheet glyph (or its emoji) wherever a page carries FileText.
- **Rules:** a workbook holds nothing, so it has no + action and is never a drop target in the tree. It can be starred, duplicated, moved and trashed like a page. It opens in the binder and in a quick-note tab; see Floating Quick Note.
- **Narrow windows:** the toolbar scrolls sideways without a scrollbar; at 900px and below the breadcrumbs and the status line hide.

### Home
A greeting, the count of pages, canvases and workbooks across the folders, and New page / New canvas / New workbook / New folder buttons. Under **Folders**, a wrapping grid of cards (min 208px, 16px gap). Each card is white with a line hairline and 8px radius: a 46px header (the folder's tab glyph and name, a hairline below) linking to the folder, the three most recently edited pages, and a hairline footer with the item count and when the folder last changed. Below, Recently edited and Starred (or Recently opened) lists.

### Panels
Tinted ground (8px radius, 12px 18px 12px 14px padding) with a 20px masked SVG icon in the panel's ink colour, and no left border stripe. Panel types: info, note, success, warning, error.

### Tabs
A block of named tabs in a page (`extensions/Tabs.tsx`, binder and quick note): a `tabs` block holding `tab` blocks, each a title and any blocks, one showing at a time. `/tabs` (PanelsTopLeft, under Structure in the slash and + menus) puts in two, "Tab 1" and "Tab 2", the first's name selected to type over.
- **Bar:** a row of tabs over a Line hairline, 1em under what's above, scrolling sideways (no scrollbar) when there are more than fit, the one showing kept in view. Each tab is 38px, 12px either side, 14px/600 in Ink Muted, with 8px top corners that take the Hover fill (and Ink 2) when pointed at. The tab showing is in Ink with a 2px Accent line on the hairline, 8px in from each side, and a 13px ChevronDown in Ink Faint after its name. A 30px + (Ink Faint; Hover fill and Ink when pointed at or open; "Add a tab") ends the row and opens a menu of what to add (see Canvas and workbook tabs below); Text adds "Tab N" after the last, showing it with its name ready to type.
- **Showing a tab:** a click on another tab shows it and puts the cursor at the start of its content, 10px under the bar. Which tab shows belongs to the view: it isn't saved and isn't an edit to undo; a page opens on the first. The cursor going into a hidden tab (an undo, say) shows that one, so it's never lost in a hidden one.
- **Renaming:** double-click a tab, or Rename in its menu: the tab becomes a 30px field (Sheet, 14px/600 Ink, 6px radius, a Focus border and a 3px Focus ring at 20%), sized to the name, up to 60 characters. Enter or a click elsewhere keeps it, Esc leaves it as it was.
- **Menu:** a click on the tab showing, or a right-click on any tab (which shows it), opens the standard menu under it: Rename, Move left, Move right (each off at its end), Delete tab ("Delete tabs" when it's the only one; it takes the whole block), and Delete all tabs when there are more than one, the deletes in Danger. Titles, the order and adding or deleting a tab are edits, saved and undone like any other.
- **Canvas and workbook tabs (`extensions/Boards.tsx`):** a tab holds words, or one `canvasBoard` or `workbookBoard` block on its own: the drawing or the sheets kept in the page as the block's `scene` or `book`, with an `id` of its own for where you were looking and the sheet you had open. Those blocks go nowhere but a tab. The + opens a menu of Text (Type), Canvas (Shapes) and Workbook (Sheet); a canvas tab starts named "Canvas", a workbook "Workbook", its name ready to type. An empty tab's menu adds, after Rename, Turn into a canvas, Turn into a workbook, and Turn into text for an empty board; a tab with anything in it can't be turned, so nothing is lost that way. A board tab's name has a 14px Shapes or Sheet before it, in Ink Faint (Ink Muted while showing). The board sits in a frame 10px under the bar, clamp(320px, 68vh, 620px) tall: a 1px Line border, 8px radius, Sheet, clipping what's inside; the page's line height, wrapping and text styles stay out of it. Inside is the board a canvas or workbook of its own uses (compact in the quick note, Excalidraw's Library down to its icon so the top row fits a page), loaded the first time its tab shows and drawn only while it shows: a tab hidden saves what it has and lets it go. Showing a board tab selects the block whole; with the editor focused the frame takes a Focus border and a 3px Focus ring at 18%. Return puts the keyboard on the board; typing, Backspace, Delete, Tab, paste, drop and cut do nothing to it then. Its changes reach the page 150ms after they stop (and at once when the keyboard leaves it) as edits like any other, so the page's ⌘Z takes them back; a copy of the page changed elsewhere or brought back from history starts the board again from what the page holds. Esc goes to the drawing first, then hands the keyboard back with the block selected. A problem shows in a small Ink pill at the frame's bottom left (Danger for an error). Read-only, as in Page history, the frame shrinks to a line saying what it holds: "A canvas with 3 shapes", "A workbook: 1 sheet, 12 cells filled", or that it's empty.
- **Elsewhere:** Claude reads each tab as a bold "Tab: name" line over its content (not yet what a canvas or workbook tab holds); search finds a tab's name and the words in every tab, hidden or not, the words drawn on a canvas tab and a workbook tab's cells included.

### Status Lozenges & Date Chips
Status lozenges are small uppercase labels (4px radius, 11.5px/700) in neutral, blue, green, yellow, red or purple, edited in a popover. Date chips are inline atoms; inside an unchecked task they turn red once the date has passed.

**Reminder chips** are the date chip's shape (4px radius, 0.875em/550, tabular figures) with a 12px Bell before the time and, for a repeating one, an 11px Repeat mark after it at 75%. Waiting: Accent Soft with Accent Ink (hover #dce6fb). Overdue: Danger Soft with #a12f1c and a BellRing. Done: the date chip's grey with Ink Muted, a Check, and the time struck through. Clicking one opens the **time picker** (300px, 10px padding), shared with the Reminders list: a 34px field ("When? fri 5pm, in 2 hours…", focused on open), a 12.5px read-back line in Ink Muted ("Set for Tomorrow, 9:00 AM", or the typed time with "press Return", or #a12f1c "No time in that yet"), up to four (five with the line's own time) 30px pick rows (label 550 left, time 12.5px Ink Muted right; the current one on Accent Soft with its time in Accent Ink; the line's own time quoted in Accent Ink), a hairline, the Repeat select beside a Repeat icon, and a footer with the state ("Overdue" in #a12f1c, "Snoozed until…", "Done") and quiet danger Remove with a secondary Done ("Done for now" when it repeats; "Not done" once done).

### Reminders list
One column (820px max, the Home head type: 34px/750 title, 15px Ink Muted line). The companion and the composer of the Reminders panel come next (20px under the head line; the speech bubble up to 560px), answering as they do in the panel; the rows below answer with toasts. Groups (36px apart): 15px/700 Ink 2 heading with a Desk count pill; **Overdue**'s heading and pill in #a12f1c on Danger Soft; **Done** folds behind a chevron button. Each group is one white list (8px radius, Line hairline, 16px side padding) of 56px rows split by hairlines: a 20px round check (Line Strong ring; hover Accent on Accent Soft; overdue #e3a294; done filled Accent with a white tick), the words (14.5px/600, a link with an underline on hover when it has a page or note; struck through and Ink Muted when done) over a 12.5px meta line (FileText page title or NotebookPen "Quick note", Repeat and AlarmClock "Snoozed" marks), the time right-aligned in tabular figures (13.5px/600 Ink 2 over a 12px "in 2 h"; both #a12f1c with a BellRing when overdue), and three 32px icon buttons (Snooze, Change time, Delete, the last hovering to Danger on Danger Soft) at 55% until the row is hovered or one has focus. Snooze opens a 248px menu of three pick rows under "Remind me again". The empty state is the Trash one with a Bell.


### Reminders panel
A column on the right of the shell (see Layout), white with a Line hairline on its left. It opens the way the sidebar closes: the grid column widens over 260ms (ease-out) and the panel, held to the column's left edge, slides in from the window's edge while the page reflows beside it; closing runs back the same way, the panel inert as it goes. At 1100px and below it comes over the page instead (fixed to the right, min(392px, 100vw), the Pop shadow, an 18px slide with a fade over 260ms in and 180ms out), leaving the page its width. It stays open across visits (localStorage), steps aside on the Reminders page, and dims with the chrome while you type in a page, unless it has the keyboard. Esc anywhere in it (when no menu takes Esc first) closes it and gives the keyboard back to the sidebar's Reminders.
- **Head:** 48px, so its hairline continues the toolbar row's: "Reminders" (14px 650) and two quiet icon buttons in Ink Muted, Open the Reminders page (Maximize2) and Close (X).
- **Companion and speech:** the chosen companion at 64px (AppMark), its shadow on the ground under it (a navy radial ellipse at 20%, which shrinks to 72% and pales as it hops). Beside it, 14px away, what it says: the chat bubble's shape (14px radius, the 4px corner towards the companion) on Hover grey, 13.5px/1.45 Ink 2 with times in 650 Ink, tabular figures. The row keeps room for two lines (78px), so the composer never moves as the speech changes length; it stays pinned at the top when a short window scrolls the composer. Each new thing it says comes up with a 3px rise and fade over 220ms (not each keystroke of the same thought), from one live region, so screen readers hear it. What it says:
  - idle: "What should I remind you about?"; "Next up: **Call Sam**, today at 4:00 PM." (the words cut with an ellipsis); overdue, on Danger Soft in #a12f1c: "One reminder is overdue. Tick it off below, or snooze it."
  - drafting: "I'll remind you **tomorrow at 5:00 PM**, then every weekday."; without words yet "Tell me what, and I'll remind you …"; on Danger Soft: "I can't read “25pm” as a time. Try **5:30 pm**." and "That time has gone by. Pick a later one."
  - after an action, for 4.5s (7s with Undo, a 13px 650 Accent Ink text button): "Got it. I'll remind you …", "Nice, that's done.", "Done for now. Next one …", "Okay, I'll remind you again …", "Moved to …", "Deleted “…”.", and after Undo of an add, "Okay, I won't."
  - Times are said in a sentence: "today at 4:00 PM", "tomorrow at 9:00 AM", "on Friday at 9:00 AM" within the week, "on Mon 15 Jan at 9:00 AM" beyond.
- **Companion motion:** it watches the pointer as the sidebar mark does. While the composer's words have the keyboard it reads along instead: its eyes and head follow the text cursor (measured in the field's own font), its ears stay up and its pupils widen halfway. Setting a reminder or ticking one off is a cheer: the happy ^^ eyes for 1.6s, each companion's own flourish (see Companions) and the bubble's hop (520ms, up 7 units, then a small squash). While any are overdue the bubble's bell sits at its top right (the 20px Danger pill with a 2px Sheet ring), swinging once as it appears and again when another comes due. Under reduced motion only the eyes change.
- **Composer:** a white box (12px radius, Line Strong hairline, a 1px shadow; the Focus border and a 3px 16% focus ring while its words have the keyboard), 20px in from the panel's sides:
  - **Words:** a borderless 48px field, 15.5px/500 Ink, "Remind me to…" in Ink Faint. Return sets the reminder. What was typed survives closing the panel.
  - **When:** a wrapping row of 28px pick buttons (6px radius, Line Strong hairline, 13px/550 Ink 2; hover fill with #bac0cd; pressing squashes to 96%; the chosen one Accent Soft with a 38% accent hairline and Accent Ink), each with its exact time as a tip: the time found in the words, quoted (“tomorrow 5pm”), first while there is one; In an hour; This evening or Later today; Tomorrow (chosen by default); Next Monday; and Pick a day (CalendarDays), which shows the day once one is picked ("Thu, Dec 17"). A new time typed in the words becomes the choice again; the words lose that time only while it is the choice.
  - **Pick a day:** unfolds under the picks (grid rows from 0 over 260ms, with a fade), behind a hairline. A month (see the month, below), then a 30px time field (Clock icon, 112px, tabular figures, red border while it can't be read; it reads "7:30pm", "17:45", "9", "noon", and a bare 1 to 6 means the afternoon) and 26px picks for 9 AM, 12 PM, 3 PM and 6 PM. In a short window the composer scrolls so its foot shows.
  - **Foot:** behind a hairline, the Repeat menu as a quiet 32px button (Repeat icon in Ink Faint, the choice in 13px/550 Ink 2, a ChevronDown; hover fill) and **Remind me**, a 34px primary button with a Bell, Desk Deep with Ink Faint until there are words and a time still to come.
- **The month:** "December 2026" (13.5px 650) with 28px previous and next buttons (previous disabled at this month); narrow weekday initials (11.5px 600 Ink Faint, the full name as a tip), the week starting where this Mac's language starts it; six weeks always, so the box keeps its height. Days are 30px buttons (6px radius, 13px/500 Ink 2, tabular figures; hover fill): other months' days in Ink Faint, past days disabled in #b8bdcc, today in 700 Accent Ink with a 38% accent ring, the chosen day filled Accent with white 650. One day holds the keyboard: arrows move a day or a week, Page Up and Page Down a month, Home and End the week's ends, Return or Space picks.
- **List:** under a hairline, scrolling on its own (the composer keeps up to all but 168px of the panel). Groups 18px apart, each a 13px/700 Ink 2 heading with its count pill (Overdue in #a12f1c on Danger Soft), then rows split by hairlines with no box: the round check, the words (14px/600, one line), and under them the time in 600 Ink 2 with "· in 2 h" in Ink Muted (both #a12f1c with a BellRing once overdue), the page or quick note, the repeat and "Snoozed". Snooze, Change time and Delete come up over the end of the line (on a white fade) while the row is pointed at or one of them has the keyboard; on touch screens they always show. Empty, a 13px Ink Muted note: "Nothing coming up. You can also type /remind on any line of a page to be reminded about it." Last, "See all reminders" (13px 600 Accent Ink, with how many are done).
- **Ticking off** (here and on the page): the check fills Accent with a small pop (to 118%, 260ms), a 1.5px line draws through the words (280ms) as they turn Ink Muted, and the row pales to 45% before it goes, 420ms in all; a repeating one comes back with its next time. Under reduced motion it goes at once.
- **Just added:** its row arrives with a 6px drop and fade (320ms) and is washed in Accent Soft, reaching 8px past each side, fading over 2.2s (a still wash under reduced motion).

### Habits page
The companion's stage. One column (820px max, 56px 40px 96px padding) with the Home head type: "Habits" (34px/750) and "Small things for a kinder day. Keep the ones you like, and your companion nudges you through the day." (15px Ink Muted).
- **Stage:** the chosen companion at 96px (AppMark) on its ground shadow (the Reminders panel's, 12px tall), and 18px to its right what it says: the chat bubble's shape at page size (18px radius, the 6px corner towards the companion), on Hover grey, 16px/1.5 Ink 2 with names and times in 650 Ink, up to 58ch. The row keeps 124px, room for two lines and a row of buttons, so the page below never moves as the speech changes. Each new thing it says comes up with the panel's rise and fade.
  - It says, in turn: an action's answer for 4.5s (7s with Undo); "One moment…"; "Thinking about your day…" or "Picking a few for you…" with a quiet Stop; Claude's own line over the suggestions, or "Here are a few I'd start with. Keep the ones you like."; "Hi! Tell me a little about your day, and I'll suggest a few small habits to make it kinder." (on the first visit); a waiting nudge; "No habits yet. Ask me for ideas, or add your own."; "Next up: **Drink water**, at 2:00 PM." (or "after 20 more min at the screen"); "All quiet for now. I'll nudge you when it's time."
  - **A waiting nudge:** the bubble turns Accent Soft with Ink text: "Time to **drink water**." (17px) over 30px buttons, primary **Done** (Check), secondary **Later** (a 28% accent hairline) and quiet **Skip**. The companion cheers and hops, and holds up the habit's drawing: a 38px tile at its lower right with a 2.5px Sheet ring and a soft shadow, swinging up from behind it (620ms, from −16°, half size and 14px down, on an overshooting curve, after 120ms).
  - **Thinking:** while Claude works, three white bubbles with a Line Strong ring (7, 10 and 14px) rise from its head toward the speech, each pulsing from 35% and 80% size to full over 1.3s, 180ms apart. The companion takes its thinking pose (see App Mark).
  - Errors turn the bubble Danger Soft with #a12f1c text.
  - Under the stage, notes in 13px Ink Muted, lined up with the speech: why Mewby's picks came instead of Claude's, or that nudges wait while the Mac app isn't running.
- **About your day:** a white box (14px radius, Line hairline, a 1px shadow, 8px 24px 22px padding) of rows split by hairlines, each a 13px/650 Ink Muted label in a 112px column beside its controls:
  - **My day:** a sentence of two 34px selects ("from 9 AM to 6 PM": 8px radius, Line Strong hairline, 14px/600 tabular, a 12px chevron; hover fill with #bac0cd); a day that ends before it starts says so in Danger 13px/600 under it.
  - **On:** seven 34px round day buttons (12.5px/700 Ink 2, Line Strong ring; chosen, Accent with white; pressing squashes to 92%), then 28px pill sets, Weekdays and Every day (12.5px/650 Ink Muted; the matching set Accent Soft with Accent Ink).
  - **Anything else?** a 38px field, 14.5px, with the composer's focus ring. There are no areas to pick: Claude chooses the kinds of habit from these answers.
  - **Not suggesting:** only once something has been turned down. 32px pills on Hover grey (full radius, 13px/600 Ink 2): the kind's 20px drawing in a round tile and its name ("Meals"), or a habit of no kind by its name in quotes, then a 13px × in Ink Faint; hover darkens the pill and the × to Ink. Pressing one ("Suggest meals again") takes it off the list.
  - **Foot:** behind a hairline, **Suggest habits** (primary, Sparkles), **Just Mewby's picks** (secondary) and Cancel once there is something to go back to; under them a 12.5px/1.45 Ink Faint line with a Lock icon: "Claude sees only these answers and your habits' names, through your Claude login. Nothing from your notes." The box falls to 50% while suggestions are on their way.
  - Once saved, the box becomes a line on Hover grey (12px radius): the hours and days in 14px Ink 2 (times in 650 Ink), the line about the day under them in quotes (13px Ink Muted, one line, cut with an ellipsis up to 56ch), and quiet **Change** and **Suggest more** on the right.
- **Suggestions:** a heading in 15px/700, "Suggested for you" with an Accent Sparkles (or "Mewby's picks"), and a quiet **Not now** on the right. The cards are dealt in, the page's one big moment: each rises 26px from −1.4° and 97% with a fade, 600ms, 120ms after the one before. A card is white (14px radius, Line hairline, a soft 24px lift) with its 52px drawing playing beside the text: the name (16.5px/700), when it nudges you (13px Ink Muted, tabular), and why (14px/1.5 Ink 2, up to 60ch), then **Add** (primary), **Adjust** and **Not for me** (quiet) in a row. Adjust unfolds the editor in the card, behind a hairline.
  - **Added:** the card turns a green wash (#1a8f5a at 5%, a 40% green hairline), "✓ Added" in #17774a pops in (420ms, from 60%) in place of the buttons, and after 560ms the card folds away toward the list (360ms: its height to nothing, 14px down, 98%, fading) as the new row arrives below, washed in #1a8f5a at 14% fading over 1.8s.
  - **Not for me:** the card slides 36px right and tilts 1.2° as it fades, then closes up (380ms), and the companion says "Okay, I won't suggest meals again." with Undo ("Okay, I can suggest meals again."). It stays said when that was the last card. **Not now** sends the cards off the same way but remembers nothing.
- **Your habits:** a heading in 15px/700 with the Desk count pill and a secondary **Add your own** (Plus) on the right, then one white list (14px radius, Line hairline) of rows split by hairlines. A row: its 40px drawing, the name (15px/650; a 18px Accent "Now" pill while a nudge waits) over when it nudges (13px Ink Muted, tabular, "· notification too" with a 12px Bell when it does), today's dots, one for each nudge due today (8px, a Line Strong ring; done, filled #1a8f5a with a pop from 30%; "+2" in 12.5px Ink Muted for ticks beyond them), or in words where dots don't fit: "3 today", "None yet today" (screen-time habits, or more than 12 a day) and "Not today", a 32px round tick (Line Strong ring, Ink Faint check; hover green ring on a 10% green fill), Edit and Delete as faint icon buttons that brighten on hover or focus, and a switch (38×22, Line Strong, Accent when on; the white 18px knob slides 16px in 220ms). A waiting row is Accent Soft. A row switched off greys its drawing (55%) and its name, and its dots fade.
- **Editing a habit:** inline, in place of the row (or the card's foot): rows with a 72px label column. **Name** (36px field, 15px/600, up to 360px); **Picture** (the eight drawings as 40px radio tiles, the chosen one Accent Soft with a 1.5px Accent ring); **When** (a segmented control on Desk, 30px options, the chosen one a white raised chip: Every so often, After screen time, Once a day), then the minutes, the time or the window as selects; **Days** (the day buttons and sets); **Nudge** (the same control: Companion only, Notification too). The foot reads the schedule back in 13px Ink Muted ("Every hour, 9 AM – 6 PM, weekdays"), or what's wrong in Danger 600 ("That window is shorter than 4 hours. Widen it, or nudge more often."), beside Cancel and Save. Esc cancels.
- **Narrow** (the column under 600px, as with the Reminders panel open beside it): the companion at 72px; the setup's labels go above their controls; cards and rows take 44px and 36px drawings, and a row's dots move under its words.
- **Reduced motion:** no dealing, folding, sliding, hops or thinking pulse; everything appears and goes at once and the drawings rest.

### Habit drawings
Eight small drawings (`HabitArt`), one for each kind of habit, drawn for Mewby on a 48-unit grid in 2.6-unit round-capped strokes in the kind's colour, on a tile of its pale wash (30% radius; the drawing at 80% of the tile). Water #2c68d8 on #e8f0fd: a glass, half full, a wave in it and a drop falling in. Eye breaks #8549c9 on #f2ebfb: an open eye. Moving #1a8f5a on #e2f4ea: a figure, arms up, with sparks either side. Posture #b27500 on #fdf2d6: a figure on a stool, sitting tall. Focus #d0482a on #fdebe5: a target with an arrow in the gold. Meals #bd5a14 on #fcefe2: a bowl with three lines of steam. Winding down #4a4fb5 on #ebebfa: a crescent moon and two stars. Other #2f8a52 on #e5f3ea: a sprout.
- **Their moment:** each plays once, about a second, when shown with a nudge or a new card, and when the row or card it sits in is pointed at or has the keyboard: the water rises and the drop falls; the eye blinks and glances aside; the arms swing up and the sparks show; the figure sits up straight from a slump; the arrow flies in and the target shudders; the steam rises; the moon turns in and the stars twinkle; the sprout grows and unfolds its leaves. At rest each shows the moment's last frame. Under reduced motion they rest.

### Context page
One column like Habits (820px max, 56px 40px 96px padding): "Context" (34px/750) and "Repositories, folders, AWS accounts and databases Claude can look things up in when you chat about a page. …" (15px Ink Muted, 62ch).
- **Add:** three 38px buttons in a wrapping row, 24px below: Folder or repository, AWS account, MongoDB. Each is white with a Line Strong hairline (8px radius, 14px 600 Ink) and a 26px Desk tile holding its icon; Hover fill with #bac0cd on hover, 98% when pressed. The one whose form is open is Accent Soft with Accent Ink and a 38% accent hairline, its tile white.
- **The form:** the Habits setup box (white, 14px radius, Line hairline, a 1px shadow, 18px 24px 22px padding), rising 4px with a fade (240ms). A 15px/700 title ("Add a folder or repository"), then rows split by hairlines with a 112px 13px/650 Ink Muted label column, hints in 12.5px/1.45 Ink Muted (62ch). Choices are the Habits segmented control (Desk, 30px options, the chosen one a white raised chip): On this Mac / Clone a repository, and A profile on this Mac / An access key. Secrets (the secret key, the session token, the connection string) are password fields in the mono face at 13px; when editing they're empty with "Saved. Leave empty to keep it." The address, branch, region and name fields are 300px at most. Errors are 13px/600 #a12f1c; the foot, behind a hairline, holds the primary Add (Save when editing, with a spinner while it checks) and a quiet Cancel. Esc cancels. While it works, the rows fall to 60%.
- **Repositories on this Mac:** under the folder form, behind a hairline: "Repositories on this Mac" (13px/700 Ink 2) with a 200px, 30px find field on the right, then rows (48px min, 8px radius, Hover fill on hover): a FolderGit2 in Ink Faint, the name (14px 600 Ink) with "Bitbucket owner/name · branch" (12.5px Ink Muted), the path under them (12px Ink Faint), and a 26px Accent Soft "Add" pill on the right ("Added" in Ink Muted once it's a source). The first eight show, then "Show all N".
- **Sources:** "Sources" (15px/700 Ink 2) with the Desk count pill, then one white list (14px radius, Line hairline, 16px side padding) of rows split by hairlines. A row: a 40px tinted tile (10px radius; folders and repositories Panel Info, AWS Panel Warning, MongoDB Panel Success) with its icon (FolderGit2 for a repository, FolderOpen for a plain folder, Cloud, Database), the name (15px 650 Ink), the detail (13px Ink 2: "Bitbucket · team/repo · main · cloned by Mewby", "Account 1234-5678-9012 · ap-south-1", "shop on db.example.com:27017"; a path in Ink Muted) and the status (12.5px Ink Muted: "12 files · checked just now"; syncing, Accent Ink with a spinner; failed, #a12f1c with an alert icon and the reason). The actions on the right brighten on hover or focus: Check again (Update for a clone; a secondary "Try again" button on a failed row), Edit and Remove. Edit opens the form in the row's place, without its box. Remove asks first in the row ("Remove it?" with what that does, a solid Danger Remove and a focused quiet Keep). A new row is washed in Accent Soft fading over 2.2s. While anything syncs the page checks every 2s.
- **Empty:** the empty state, a Library icon over "Nothing for Claude to look in yet" and how it works.
- **Privacy line:** under everything, 12.5px/1.45 Ink Faint with a Lock icon, 68ch.
- **Narrow** (under 720px): 40px 20px 80px padding, the form's labels above their controls, 36px tiles, and a row's actions under its words.
- **Reduced motion:** no rise, wash or press.

### Floating Quick Note (desktop companion)
The binder at pocket size, in a transparent always-on-top window over every app.
- **Bubble: Mewby, the cat** (or the companion chosen instead; see Companions under App Mark). An original tabby head (`floating/Cat.tsx`), not a borrowed character: Pressboard Navy fur with three darker stripes, a white muzzle, Marigold eyes, and inner ears in Tomato (left) and Marigold (right). The same drawing is the binder's logo and the app icon. It is drawn at 8/7 of its hit area (64px over 56px by default), so the ears rise just above it, and carries the Bubble shadow plus a faint white rim so it holds on dark desktops. The hit area is the person's to size: Small 44, Medium 56 (default), Large 72 or Extra Large 96 from the menu, or anything from 40 to 128 by pinching over it. It resizes about its centre, with no animation of its own: a pinch is the motion. The window's see-through margin is 24px up to Medium and grows in proportion above it (size × 24/56), so the ears, hop and shadow keep the same room at every size. It sits bottom-right by default and drags anywhere; while the card is open it is the close control, with ears up and eyes on the card. A Marigold pill at its bottom-right counts notes waiting on the Mac.
- **Reminder bell:** while reminders are overdue, a 20px Danger pill (white BellRing 11px and the count, 11.5px/700 tabular) sits at the bubble's top right with the Board ring the pending badge has; hidden while the card is open. When one comes due the companion takes its happy hop and the bell rings once (900ms, swinging ±12° from its top; still under reduced motion).
- **Habit nudge:** when a habit comes due (see Habits page), the companion takes its happy hop and holds up the habit's drawing: a 26px tile at the bubble's top left (10px out, 8px up) with a 2px white ring and a soft shadow, swinging up from behind the head (620ms, from −16° and 40%, on an overshooting curve, after 160ms; still under reduced motion), and the bubble's name adds "Time to drink water". It stays until the nudge is answered, here or anywhere else, and hides while the card is open. In the card, a strip sits above the footer (Accent Soft, 12px radius, 8px from the card's sides) and slides up 8px with a fade (360ms): the 30px drawing playing its moment, "Time to **drink water**." (13.5px Ink, the name in 650), a 30px primary **Done**, a quiet **Later** and a × icon button, Skip this one. If an answer can't be sent, the reason takes the words' place.
- **Cat moods:** idle; *happy* when a note is filed or queued, or a reminder comes due (the eyes turn to ^^ arcs for 1.6s and it hops once: 520ms, up 7px, then a small squash); *sleepy* (eyes half shut) while the binder isn't running. At rest it blinks every 3.5–7.5s, twitches an ear every 14–30s and glances aside every 20–40s; its pupils follow a nearby pointer and settle back after 2.2s. All of it is rare and small, because it lives in peripheral vision; under reduced motion it holds still and only the eye state changes.
- **Card:** a sheet (12px, Pop shadow plus a hairline ring), 380×460 by default, that opens from the bubble toward the screen centre, flipping left or down near the edges.
- **Resizing:** the card's far edges and far corner (the side away from the cat) are invisible 8px resize strips with the matching resize cursor, so the cat never moves. The size is remembered. It runs from 320×300 up to the room on that side of the screen (8px from the far edges, or the 24px shadow margin under the menu bar); where there is less room than the chosen size, the card opens smaller rather than pushing the cat. Title and body keep the 760px reading measure however wide the card gets. Reset Note Size in the cat's menu goes back to the default.
- **Divider tabs:** a row of divider tabs along the card's top edge, one for each note being written and each page open in the card, as in a browser (from 22px in, 3px apart, scrolling sideways without a scrollbar once they no longer fit, the one in front kept in view). The tab in front is the full divider (31px, its folder's stock, Tab Ink at 13px/650, up to 200px or half the row) and runs 2px into the sheet so the two read as one piece; it shows the chevron and an always-there close ×, and is the button that opens the list of folders and pages. The others stand on the sheet's edge, 25px and paler (their stock mixed 40% into the sheet, 62% on hover, with the sheet's hairline along their foot), Tab Ink at 82% in 12.5px/600, 34–140px wide; their × appears on hover over the end of a faded name, and not at all once a tab is under 64px, so a click on a squeezed tab always brings it forward. Squeezed that narrow, a page tab shows only its icon and a note tab the start of its name (the full name is the tooltip). A page tab carries its icon (FileText at 13px, or its emoji) before the title, a canvas tab the Shapes glyph and a workbook tab the Sheet glyph; a note tab is named by its title, else its first line, else its folder. At the end, **+** is a blank sheet-coloured divider (30×23px, hairline ring, Ink Muted plus) that opens the + menu. A tab that opens or gets a new folder replays the tab rise from behind the card (480ms ease-out).
- **Picker list:** a sheet menu (min(288px, card − 28px) wide, up to 360px tall and never past the card) with a search field on top (42px, hairline below, focused on open; "Find in the binder"). Unfiltered it shows two groups: **Folders**, indented by depth with the tab glyph, and **Recent pages** (**Recent** once a canvas or workbook is among them), the five pages, canvases and workbooks changed last (plus the chosen one), each with its folder path in a 12px faint second line. Each group heading (12px/600 Ink Muted) can carry what choosing from it does on the right in Ink Faint: "Opens in a tab" on pages, and "New note" on folders while a page is in front (with a note in front, a folder is simply where it goes). A page already in a tab carries an "open" tag. The list drops from the tab in front, kept inside the card. While searching, every match shows in one flat list, title-prefix matches and folders first. Esc clears the search, then closes the list; arrows move, Enter picks.
- **A page open in the card:** the card becomes that page: its title in the title line, its body in the editor with the cursor at the end, saving as you type. The footer's status line reads "Saves as you type · Esc to close" (a spinner with "Saving…" while a save runs), beside a quiet **New note** button (36px, Ink 2 on the sheet with a Line Strong hairline, Hover fill), since there is nothing to save by hand; it opens a note tab. Changes made in the binder arrive in place, block by block, without moving the cursor and outside undo; a page in a tab behind catches up when it comes forward. While Mewby isn't running, a page tab not yet loaded reads "… opens here when Mewby is running." and loads once it is.
- **+ menu:** a small sheet menu under the + divider (196px, 6px padding, 12px radius, the picker's shadow and rise): New note (FileText, with a ⌘T key in Ink Faint 12px), New canvas (Shapes) and New workbook (Sheet), as 34px rows (14px Ink, 16px icons in Ink Muted) that take the Hover fill when pointed at or focused, with a 2px Accent Soft inset ring on keyboard focus. Arrows move, Tab, Esc or a click elsewhere closes it.
- **A canvas in the card:** in front, the card takes the canvas size, 800×720 by default, leaving the drawing about 585px tall (enough that Excalidraw keeps its desktop layout, which turns phone-sized under 730px wide or 500px tall, with room to spare for a footer that wraps and for an empty canvas's welcome hints), remembered apart from the note size, with Reset Canvas Size in the cat's menu. The head row holds the canvas title where the toolbar would be (a bare 30px field, 15px/600 Ink, with the binder canvas title's Hover fill and Accent focus ring; read-only in Ink Muted until the canvas has opened), then the binder and More buttons; there is no chat. Below a hairline, Excalidraw fills the card edge to edge down to the footer, in the binder's colours; its ☰ menu leaves out Open, Export and Save as image, which need a file dialog. While the drawing code loads or the canvas opens, the space is a faint dot grid (Line Strong dots, 22px apart, at 70%). The footer reads "Saves as you draw · Esc to close" (a spinner with "Saving…" while a save runs). Esc on the drawing goes to Excalidraw first (finishing a shape, leaving text, closing its menus and dialogs, putting a tool down), then drops the selection, then closes the card. The drawing is let go of when its tab goes behind or the card closes, and opens fresh next time.
- **A workbook in the card:** in front, the card takes the workbook size, 760×640 by default (about twenty rows of seven columns under the toolbar and formula bar), remembered apart from the note and canvas sizes, with Reset Workbook Size in the cat's menu. As with a canvas, the head row holds the workbook's title field ("Untitled workbook" when empty) where the toolbar would be, then the binder and More buttons, with no chat. Below a hairline the binder's workbook fills the card edge to edge, toolbar, formula bar, grid and sheet tabs as in Workbook above, down to the footer, which reads "Saves as you type · Esc to close". While the grid's code loads or the workbook opens, the space shows faint gridlines (Line, 24px rows and 104px columns, at 70%). The keyboard goes to the grid as it opens. Esc goes to the grid first (dropping what's typed in a cell, the copy marquee, an open menu or a sheet name being typed), then closes the card. The board's passing notes ("Press ⌘V to paste.") show in the footer's status line in plain Ink 2. The workbook is let go of when its tab goes behind or the card closes, and opens fresh next time.
- **Switching tabs:** each tab keeps its own editor state, so its text, cursor, scroll and undo come back exactly as left, and undo never reaches into another tab. Keys follow the browser: ⌘T new note (a blank note tab already open is reused), ⌘W close, ⌘⇧T reopen, ⌃Tab / ⌃⇧Tab and ⌘⇧] / ⌘⇧[ along, ⌘1–8 by place, ⌘9 the last; ← → Home End move along the tabs when one has focus. Closing a note with anything in it says "Closed “…”" with an Undo link in the footer; the last tab closed leaves a blank note. The tabs and their notes are kept on the Mac between launches.
- **Editor:** the binder's editor, shared through `coreExtensions()`, so the same slash menu (tables, code, panels, tabs, expand, status, date, emoji, links), the same marks and the table, panel, link and image menus. Links open in the default browser.
- **Secret:** an inline chip (24px, Hover fill with a Line hairline, 6px radius) holding a KeyRound icon in Ink Faint, the value as eight mono dots in Ink Muted (the value itself in mono Ink 2 while shown) and two 22×20 icon buttons, Show/Hide and Copy, whose tick turns the success panel ink for 1.6s. A shown secret hides itself after 30s. Clicking the dots opens a popover editor (300px) with a mono field that masks as you type and its own eye. Copied as text it is the dots; only its data attribute carries the value, so it survives a paste back into a page. Server search never reads it.
- **Task table:** a table kind (`kind: 'tasks'`, `data-kind` on the table) with Sl no, Title, Assignee and Status columns, offered next to Task list in the slash and + menus. Sl no is 76px wide, in Ink Muted with tabular figures; each row's status starts as a grey To do lozenge. It looks after itself: Sl no counts the body rows as they are added, deleted or moved (a cell you are typing over, or anything but a plain number, is left alone), a new row starts To do with the cursor in its title, and Tab from a row's last cell goes to the next title, skipping the count.
- **Images:** pasted, dropped or picked (toolbar, + menu, /image) like the binder, but kept on the Mac (served to the window as `tabs-image://`) until the note is filed, then uploaded; so a screenshot can go into a note while the binder isn't running. A file dropped anywhere on the card lands at the end of the note. While the note is open the window holds on to the mouse over the card, so drags from other apps can land. Unused kept images are cleared after a day.
- **Ask Claude:** the binder's box (`AskAiMenu`), the same in the card: a popover at the cursor (min(400px, card − 16px)) with a Sparkles icon and "Ask Claude" (13px, 650), "About the selection · N words" in Ink Muted when text is selected, a 2-line auto-growing field, and a footer pairing a 12px Ink Faint note ("Sent to Claude with your Claude login · ↵ to ask") with a 32px primary Ask button (Pressed fill and Ink Faint text while the field is empty). While Claude writes, the note becomes a spinner and "Claude is writing…" and the button becomes a quiet Stop. Errors sit under the field in Danger at 12.5px. In the card, every popover keeps within the card rather than the window's see-through margin.
- **Chat with Claude:** the binder's chat panel (`ChatPanel`, card variant), laid over the whole card in the note's place, with the divider tabs still on top; the note stays beneath as it was left (inert while covered), so its text, cursor and scroll are there on the way back. It comes in with a 180ms fade and 6px rise (none under reduced motion). Its toggle is a 30px icon button (MessageCircle, 16px) in the note's header, left of Open in binder. The chat's header (48px, the card's drag handle like the note's) holds a ← back button, "Chat about this note" ("page" for a page tab) at 14px 650 and New chat; there is no ×. Inside, it is the binder's chat at card size: 20px side padding, the composer 12px from the edges, and the privacy line on one line down to the smallest card. A page's tab has the page's saved chats, as in the binder (the Earlier chats clock in the header between the title and New chat, the latest three under an empty chat, the menu kept inside the card); a note tab's chat isn't saved and has no clock. Each tab keeps its own conversation and whether it was showing it; going back to the note keeps the chat mounted, so an answer still being written carries on, and **Insert in note** goes back to the note before the answer goes in at the cursor. Esc steps back one layer at a time: an open menu, then the chat (back to the note), then the card; Esc in the text closes the card unless a menu in the text (/, @) takes it first.
- **Chat with Mewby (card only):** the companion's own chat (`floating/MewbyChat.tsx`), opened by **Chat with Mewby** in the bubble's menu and the menu bar's (after Reminders; it says the companion's name once it has one), which shows the bubble and opens the card first if need be. **Rename Mewby…**, right under it, opens the same chat with its name ready to change. Laid over the card like the chat with Claude (the note inert beneath, the tabs on top); a chat with Claude that was showing is hidden beneath it, still mounted so an answer carries on, and comes back when it closes. A 58px header (the card's drag handle): the ← back button, the companion's face at 42px with its mood as in the bubble (glaring in its own cross pose when cross) and a soft drop shadow, its name (14px 650; Mewby until it's named, or its own for a companion that has one: Orange) over its mood line (12px Ink Muted, one line with an ellipsis; Panel Error ink when cross, huffy or sulking), and New chat. The name is a quiet button (tip "Rename"; Hover fill, 5px padding sideways that doesn’t move the text; an 11px Ink Faint pencil after it on hover or focus) that turns into a field in its exact place: 21px, the name's own type, a Focus hairline and 3px Focus ring, all of it selected. Enter or leaving it saves, and the keyboard goes back to the chat's box; Esc puts it back and leaves the chat open; empty gives it back its first name (the field's placeholder). The new name shows at once. Its words come from the left in a Hover-grey bubble (14px/1.5, 14px radius with a 4px corner towards the face, up to 88% wide, selectable); yours from the right as in the chat with Claude. It opens with a greeting written from the desktop app's facts, not by Claude, so the reason is exact and shows at once: a waiting habit's name and time ("Hmph. 😤 “Drink water” has been waiting since 9:20 AM…"), a sulk's habit and end, Skip's huff, the binder being away, or today's count. Under it, the fix: primary Done and quiet Later for a nudge, a secondary Open Habits when sulking. Then four suggestions as pills that wrap (Why are you cross? or How are you feeling?, How am I doing today?, What's coming up next?, Cheer me up) until you say something. While Claude writes, three Ink Faint dots breathe in its bubble (1.2s, still under reduced motion), then the answer grows in place. Talk is kept in the card's storage for six hours (40 turns); opened again, the earlier talk reads first under its time (11px 550 Ink Faint, centred, tabular figures), then the time now over a fresh greeting, which the log opens on. Composer as the chat with Claude ("Ask Mewby anything…" with its name, then "Say something…"); under it, "Sent to Claude with your login: Mewby's mood and your habits, not your notes", with its name. Esc stops an answer, or goes back to the note when the box is empty; closing the card closes it. Claude gets a Mewby persona (warm, first person, one to three sentences, never inventing reasons or habits, unable to act from the chat), no tools, and with each message the state as `<mewby_state>` (its name, which it goes by, how it feels and why, the habits with today's progress and next nudge) and the last 12 turns.
- **A chat docked beside the note (card only):** either chat can sit along the card's left or right edge instead of over the note (`floating/ChatLayout.tsx`), so the note is in view and can be written in. One choice serves both chats and is kept on this Mac. **The button:** a 32px icon button in each chat's header, after New chat, showing how the chat sits now (Maximize2 filling the card, PanelLeft, PanelRight); its tip is "Chat layout", hidden while its menu is open, and it takes the On fill then. **The menu:** a popover under it (bottom-end, at least 188px wide), "Show the chat" as its label, then three radio rows with their 16px icons: Fill the card, Dock left, Dock right, the chosen one with an Accent check at its end. Picking one closes the menu and returns the keyboard to the button. **Docked:** the chat is a 340px column the full height of the card, Sheet, with a Line hairline on the side facing the note; the card grows by 340px on the side away from the companion, as it does by the sidebar's 220px, and gives the width up as padding, so the note keeps its size. With the sidebar open, a left dock sits between the sidebar and the note, square on both sides. The header loses its ← (its first thing starts 16px in, the companion's face 12px) and ends in a × as in the binder; nothing in the note is inert. It comes in with a 180ms fade (none under reduced motion). **Keys:** Esc closes a docked chat only while the keyboard is in it; from the note it closes the card, and the chat is there when the card reopens. Insert in note leaves a docked chat open. **No room:** docking needs the smallest note (320px) beside the chat and the sidebar within the room the card has on screen; without it, and over a canvas or a workbook, the chat fills the card whatever was chosen. The menu then shows both docks at 45% and unpickable, over a 12px Ink Muted line: "There’s no room beside the note here. Move the companion nearer the screen’s edge, or try a smaller card." Over a canvas or a workbook the button isn't shown.
- **Comments (binder and quick note):** a comment is a mark on its words (`extensions/Comment.ts`) carrying its thread (each entry's words and time, and when edited), so it lives in the page: saved, merged and undone with it; comments may overlap, and typing at either end doesn't stretch one. Pasted or dropped, a comment comes as a new one. Inline code admits it (it still keeps out every other mark), and so do code blocks. Commented words wear a Marigold wash (16%) over a 2px Marigold underline (72%), cloned across line breaks; overlaps deepen to 28%, the open comment's words to 40%; the words a new comment is being written about wear 26% with a dashed underline until it's posted. Selecting words raises **Comment** beside ✦ Claude in the same bubble, as a second 30px pill (MessageSquarePlus, "Comment", a ⌘⌥M key chip; 6px apart), shown in code and without Claude too; the bubble clears while a comment is written. Comment and ⌘⌥M open `CommentsMenu`'s box under the words (bottom-start, min(320px, card − 16px), 14px radius). It is kept to what's needed: a new comment is just its field, in 8px of padding, with no header and no quote, as the words are marked on the page. Every field is a rounded well (18px radius, Hover fill, no border; Sheet with a Focus border at 55% and a 3px Focus ring at 14% while typed in) holding an auto-growing textarea (14px/1.45, up to 160px, its placeholder in Ink Faint) and, at its bottom right, a 28px round send button: Accent with a white ArrowUp (Accent Hover when pointed at), or an ArrowUp in Ink Faint on nothing while the field is empty. The new comment's field is two lines, "Add a comment…". Enter sends, in every field; ⇧Enter is a new line. Clicking commented words (a click, not a drag) opens the thread in the same box (14px 14px 12px padding) without taking the keyboard from the page. A 28px round ✓ (Check, Ink Muted; the Panel Success ground and ink when pointed at; "Resolve") sits in the top right corner, and the first entry's time keeps clear of it. The entries run 14px apart, each its time (12px Ink Faint, tabular: the time today, "Yesterday …", "21 Dec, …", the year when not this one; "· edited") over its words (14.5px/1.55 Ink, as typed, selectable); pointing at an entry shows 24px Edit and Delete icons at its time's end (Delete in Danger on Danger Soft when pointed at). Edit turns the words into a field whose send is a Check ("Save"); Esc there stops editing rather than closing the box. Under the thread, 14px below, a one-line "Reply…" field. Resolve takes the comment away (⌘Z brings it back); deleting the last entry does the same. Esc or a click elsewhere closes the box, and in the card Esc closes it before anything else. The box follows its words, and closes if they go.
- **Writing help (Ask Claude on selected text):** selecting more than a character of text (not in code) raises the ✦ Claude button 8px above the selection: a 30px pill on Sheet with a Line border, Sparkles, "Claude" and a ⌘J key chip, kept inside the card like the popovers. It and ⌘J open the same box in its edit form (min(400px, card − 16px)): the selected words keep a selection-coloured highlight while the box has the keyboard, the header reads "About the selection · N words", the field is one line, and under it sits a listbox of 32px rows (15px icon in Ink Muted, 13.5px label; the highlighted row on Hover with its icon in Ink): Improve writing, Fix spelling & grammar, Make shorter, Make longer, Use simpler words, Change tone ›, Continue writing, Summarize, Translate ›. Typing filters and highlights the first match; ↑↓ move; a › row opens its sub-list under a quiet back row (12.5px 600), and Backspace in the empty field goes back. The footer note reads "Sent to Claude with your Claude login · secrets stay here". The result replaces the list: the action as the header, Claude's version in the note's own type a size down (14.5px/1.6, headings 15.5px) on a faint Hover tint with a Line border (up to 280px or 45% of the window, scrolling), a one-line "Tell Claude what to change…" field, then Replace and Insert below (whichever fits the action is primary, with ⌘↵), a 32px ↻ icon button and a quiet Discard. While a revision runs the old version stays at 45% opacity. The box is a column that takes the room left on its side, measured at its natural height each time so it moves above the cursor when that side has more room: in a short card the list and the preview scroll (the highlighted row kept in view) while the field and buttons stay put. Both forms of the box are min(400px, card − 16px) wide.
- **Summary of the note:** with nothing selected, the Ask box lists "Summarize this note" (TextQuote icon) and "Find action items" under its field once the note passes 25 words, in the same listbox rows; `/summarize` and the binder page's More menu ("Summarize with Claude") open the box already working, at the cursor or at the top of the note. While working and with the result, the header reads "Summary of this note" and the box takes the edit form's preview, refine field and actions, with Add to top as primary (⌘↵; "Update summary" when one is there already) and a secondary Insert here only when the cursor is below the top block. In the note it is a Note panel whose first line is a bold "Summary", followed by Claude's sentence and list; that panel at the very top is what Update summary replaces and what the next summary leaves out of what it reads.
- **Action items:** the box's second suggestion, "Find action items" (ListChecks), with `/action items` and the page's More menu ("Find action items", opening the box at the end of the note). The header reads "Action items" and the preview is the note's own checklist (checkboxes inert in the preview). Add to end is primary (⌘↵; "Update action items" when the note has one), with Insert here only when the cursor sits above the last block. In the note it is an H2 "Action items" with the checklist straight under it, placed above the trailing empty line; that pair is what an update replaces, sending the current list (ticks and hand-added items) for Claude to keep and add to. When there is nothing to do, the box says "Claude found no action items in this note." under the field in Ink 2, the quiet form of the error line.
- **Draw a diagram (binder and quick note):** `/diagram` (Workflow icon, "Claude draws this page on a new canvas") and the page's More menu ("Draw as a diagram") open `DiagramMenu`, the same box: a Workflow icon and "Draw a diagram" as its header ("Of the selection · N words" beside it when text is selected), the 2-line field ("What should it show? Or press ↵ to draw the whole page"), then four listbox rows: Flowchart: steps and decisions (Workflow), Sequence: who sends what to whom (Repeat), States: how something changes (GitBranch), Entities: things and how they relate (Network). The footer note reads "Sent to Claude with your Claude login · ↵ to draw" beside a primary Draw button; while working, "Claude is drawing…" then "Putting it on a canvas…", with a quiet Stop. There is no preview: the canvas is the result. It opens with the drawing fitted between the toolbar and the zoom controls (never above 100%), in the canvas's own look like the templates: roughness 0 and Nunito labels. In the page the link is its own paragraph, "Diagram: " then the canvas title as a link. A failure is the usual Danger line under the field, in plain words, and nothing is made. A row is highlighted only by a pointer that moves (the same holds for Ask Claude's rows and the link box's headings): a box that opens under a resting pointer leaves Enter meaning what was typed. In the quick note the box says "note" for a note tab ("Or press ↵ to draw the whole note"), the canvas is made through the desktop app (in the note's folder, or in what holds the page open in the tab), and it opens in a canvas tab beside the note. Bringing another tab forward drops the request. A link to a canvas or page clicked in the card opens it in a tab. Like every pop-up on the card, the box stays inside it: where it fits neither below nor above the cursor, it moves over the lines it points at.
- **Tidy with Claude:** after a dictation lands, a compact popover chip (4px padding) just under the end of the words, without taking focus: a 28px text button (Sparkles + "Tidy with Claude", 13px 600) and a 28px Ink Faint × ("Keep as said"). Pressed, it reads "Tidying…" with a spinner and a quiet Stop; done, "✓ Tidied" with a quiet Undo, stepping back after 6s; on a problem, the message in Danger (12.5px, up to 260px) with Try again. Any other change to the note, a click elsewhere or Esc puts it away (Esc goes to the chip before the card). The tidy is its own undo step. Same in the binder and the card.
- **Dictation:** the toolbar's mic and the grey live words, as in the binder, but the live state reads in the footer status line ("Listening 0:07 · Esc to discard" with the red dot, then a spinner and "Writing it down in English…", then "Heard German, written in English." with a muted mic icon), since the floating pill would cover the title. Esc while listening discards and does not close the card; closing the card while listening still writes the words into the waiting note.
- **Heading links:** a page in a tab has the binder's heading link buttons, and its links are the binder's own addresses, so they open the page in the binder at the heading; the footer says "Link to “…” copied. It opens the page at this heading." A note still being written has none, since it has no address yet. Links to a heading of the same note (`#<anchor>`) work in both, and a click scrolls the card's text so the heading sits just under the title.
- **The keyboard:** the card always takes typing when you come back to it from another app. A first click on the card reaches it, so the cursor lands where you clicked, and Mewby asks macOS for the keyboard on every press (once more, twice, if macOS hasn't given it yet). A press on the header or on the footer's words leaves the cursor in the text. When the window gets the keyboard back with nothing on the card focused, the cursor goes back into the note where it was.
- **Page links (@):** from the page list the desktop app fetches with the folders, and keeps for when the binder isn't running. Clicking one opens that page in the binder.
- **Toolbar:** the binder's toolbar sits in the head row, after the sidebar button and left of the chat, binder and more buttons. As the card narrows it drops whole groups, in this order (widths are the toolbar's own room, 146px less than the card beside all four buttons): insert (≤790px), undo/redo (≤620), alignment (≤537), the text-style menu (≤503), numbered list (≤354), then the lists (≤320). Bold, italic, More, colour, Dictate and the + menu always stay, and everything dropped is still in the + menu, the slash menu or on the keyboard. Those six need 237px, more than a card under 388px leaves beside the four buttons (so the default 380px card too), so there the binder button folds away instead; the More menu's **Open Binder** covers for it, reading **Open Page in Binder** on a page's tab. The toolbar never scrolls sideways.
- **Sidebar (`floating/CardSidebar.tsx`):** shut by default, and kept as left while the app runs. Its toggle is the head's first item: a 30px icon button (PanelLeft, 16px, Ink Muted; Hover fill with Ink when pointed at and while open), labelled Open sidebar or Close sidebar, ⌘\\ as in the binder. Open, it runs 220px down the card's left side, full height under the divider tabs: Nav white with a 1px Line hairline on its right and the card's radius on its left corners. The card grows by those 220px (the window widens on the side away from the bubble, which stays put), so the note keeps its width; where there isn't the room, the card stops at the screen and the note narrows. The size kept for the card, and a resize made with it open, never include the sidebar. At its top, level with the head, "Binder" (12px/600, Ink Muted); under it the binder's folders, pages, canvases and workbooks in binder order with Quick notes first, as on the tab: 30px rows, indented 14px a level, each a 20px caret column (ChevronRight in Ink Faint, turned 90° open, 180ms), its glyph (the folder's TabGlyph in its colour, open while open; a page's emoji or FileText, a canvas's Shapes, a workbook's Sheet, 15px in Ink Muted) and its title (13.5px Ink 2, one line, ellipsis; the full path in its tooltip). Hover takes the Hover fill and Ink. The tab showing (its page or canvas, or the folder a note goes to) wears the Accent Soft wash in Accent Ink at 600, and the folders above it open by themselves. A folder's row folds it open and shut; a page holding pages has its caret as a button of its own, and the row itself opens the page. A page or canvas opens in a tab, or brings its tab forward. Every row has a ⋯ at its right end ("Actions for <title>", tooltip More actions). It is the binder's row action: 24px, MoreHorizontal 16px in Ink Faint, with the Pressed fill and Ink when pointed at or open, or the accent mix on the marked row. It shows only while the row is pointed at, while the keyboard is in the row, or while its menu is open, and the row keeps the Hover fill while it is. It opens the binder's menu popover to its right, held inside the card. A folder's or page's starts with New page inside (FilePlus2), New canvas inside (Shapes) and New workbook inside (Sheet), the same labels as the binder's; each makes the thing in the binder at once and opens it in a tab at the end, and a new page's title takes the keyboard. Then, for any row that's in the binder (Quick notes before its first note isn't), a separator, Rename (Pencil, with an F2 hint), Move to… (FolderInput), a separator and Move to Trash (Trash2, in Danger). Esc shuts the menu, not the card, and gives the keyboard back to the ⋯.
  - **Rename** (or F2 on a row): the title becomes a 24px field in the row (Sheet, 13.5px/500 Ink, 4px radius, a Focus border and a 3px Focus ring at 18%), the name selected. Enter or a click elsewhere keeps it, Esc puts it back without closing the card, and the keyboard returns to the row. Renaming what the tab in front holds goes through that tab, so its title line and tab change at once.
  - **Move to…:** a 248px menu popover beside the row, inside the card and scrolling within it: "Move “title” to" (12px/600 Ink Muted, one line), a 32px box to find a place by name (Line Strong stroke, 6px radius, Focus border and ring when focused; it has the keyboard, and ↓ goes into the list), then Top level (FolderInput) and the folders and pages it can go into, in binder order, indented 12px a level with their own glyphs (none inside itself, and no page for a folder). Where it is now is off, with a "Here" hint. Typing narrows the list to matching names, unindented; Enter takes the first. A move puts it last in its new place.
  - **Dragging:** a row in the binder can be dragged (it goes to 45% while dragged, and the ⋯s hide). Over another row, the top or bottom 28% shows a 2px line in that row's folder colour just above or below it, starting at its glyph; the middle of a folder or page that can hold it gives a wash of that colour at 14% with a 1.5px inset ring of it. Nothing shows where it can't go (inside itself, a folder into a page, anything into a canvas or workbook). While dragging, a "Move to the top level" strip (dashed 1.5px Line Strong, 8px radius, 12.5px Ink Muted) sits under the list, turning Accent Soft with an Accent border and Accent Ink when over it.
  - **Move to Trash:** what's inside goes too. Tabs open on any of it close (a canvas or workbook saves first), notes that would file there go to Quick notes instead, and the footer says "Moved “title” to Trash" with Undo, which brings it all back, tabs included. The list fades in from 6px left (200ms; none under reduced motion). A chat over the note covers the note's side only. Offline, it says folders and pages appear once Mewby is running.
- **Type:** the title line is the Title token (22px/700). The body is the document body (16px/1.7). In-body headings step down to 18, 16 and 14px so nothing outranks the title; filed into the binder, the same note renders at full document scale.
- **Footer:** a status line on the left (UI 12.5px in ink-2, with only its icon in the panel success or warning ink) and, for an open page or canvas, the quiet New note button on the right. A note has no button: there is no Save. Its line reads "Give it a title and it saves into <folder> · Esc to close" until it has a title, then "Saves into <folder> · Esc to close"; a spinner with "Saving into <folder>…" while it becomes a page; and, while Mewby isn't running, the CloudOff icon in the warning ink with "Mewby isn't running. This note saves once it is."
- **Title first:** a new note's text is shut until it has a title. The body's first line reads "Give it a title first" in Ink Faint (16px/1.7, where the editor's own hint sits), the toolbar rests at 40% and takes no clicks, and a click anywhere in the body, ⌘↵ or Enter in an empty title sends the keyboard to the title with a small shake (320ms, ±4px; none under reduced motion). Typing a title opens the text at once. A note written before this came in, with text and no title, stays open.
- **Becoming a page:** 1.2s after the title was last typed (at once on Enter, on leaving the title, or as its tab is left), the note is made a page in its folder and its tab turns into that page's tab in place: the same text, cursor and undo, the page glyph on the tab, saving as you type from then on. Anything written while it was being made is brought along. "Saved to <folder>" shows once, with the cat's hop. While Mewby isn't running the note stays a note, kept on this Mac, and tries again every few seconds and as soon as Mewby is back; it is never queued to be filed twice.
- **Typing:** the head row (toolbar included) and the footer hint recede to 30% while you type and return on pointer movement, as the binder's chrome does.

### App Mark, App Icon & Menu Bar Icon
All of them come from drawings that already exist; none is drawn separately.
- **App mark (binder logo) and favicon:** Mewby, drawn from the same shapes in `floating/catArt.ts` as the bubble and the app icon. `public/favicon.svg` is the cat at rest (`catMarkup()`). The sidebar shows it at 30px (`AppMark` in `src/components/AppMark.tsx`), and there it watches the pointer anywhere in the window:
  - **Eyes then head:** the pupils catch up with the pointer in about 55ms and the head in about 280ms, so the eyes lead and the head follows. The head turns about the chin (up to 5° and about a unit across), and the face slides further than the skull (1.8 units across, 1.4 down) so the move reads as a turn. Each eye aims on its own, so the eyes cross slightly when the pointer is on the nose. The pupils are clipped to the iris and travel up to 2.3 units across and 1.6 down.
  - **Interest:** within 280px the pupils widen from slits toward round, up to 1.95× as wide, and the ears perk, up to 7°. A fast flick anywhere widens them too, fading over about a second. When the pointer first arrives, the ear on its side flicks once (20°, 320ms, at most every 4s).
  - **Rest:** with no pointer, at load or 1.5s after it leaves the window, the cat looks down at the page. It blinks every 4.5–9s, but only while awake. After 40s without pointer movement it dozes: eyes close over 900ms, ears droop, chin dips. The next movement snaps the eyes open, then it blinks once.
  - **Reminders:** when a reminder comes due while the binder is open, it hops (520ms, up 7 units, then a small squash) with the happy eyes for 1.6s; under reduced motion only the eyes change. The Reminders panel shows the same drawing at 64px, which also reads along with its composer (see Reminders panel).
  - **Thinking:** while Claude works on habit suggestions (see Habits page), the companion looks up and to the right, its head tilted toward the thought bubbles, pupils narrowed and ears half up; it doesn't doze, and the pointer doesn't pull its eyes away.
  - **Off:** while the sidebar is collapsed or off-screen, nothing updates. Pressing it squashes it to 92% (120ms). Under reduced motion it is the still drawing, with no squash.
- **Companions:** the mark and the bubble show the same companion, one of twenty-one, each in its own folder in `floating/companions/` (`art.tsx` its drawing, `life.css` its own moves, `model.ts` its 3D model; `kit.tsx` holds what they share, `index.ts` the list and `README.md` the parts and the scale). Every one is drawn whole, head to toe or tail, and painted rather than flat, each in its own gradients. Light comes softly from the upper left, with a darker edge away from it and a faint rim of light on the shaded side, so it keeps its shape on a dark desktop. Each has eyes that glow with two sparkles, rosy cheeks and a soft shadow under it. The animals sit up facing us; the people, the robot, the penguin and the owl stand. The people are chibi but whole: a big head (about 28 to 32 units from the top of the hair to the chin), a neck, shoulders, arms with hands, legs and shoes. The twenty-two are:
  - **Mewby** (the default): the app's own navy tuxedo cat, with a white bib, muzzle and paws, marigold eyes with cat's pupils and whiskers. It has three faint tabby marks on the brow, as on the app icon, and a tail curling up like a question mark.
  - **Ginger**: a ginger tabby kitten with a cream blaze, big blue eyes with a lash flick and a pink collar with a gold bell. Its head is bigger and rounder than Mewby's, its tail shorter.
  - **Orange**: drawn from a picture the user gave: a slender, long-legged orange tabby in a painted anime style, with rust stripes, a cream muzzle and bib, big tufted ears, amber eyes with a dark liner flick, long white whiskers and a dark tail tip. Its grin opens wide with two small fangs, and its jump is the picture's leap. It goes by Orange until renamed.
  - **Rider**: a man in riding gear, drawn from a photo the user gave. He has warm brown skin, short coiled black hair and a full beard. He wears a black leather motorcycle jacket (studded lapels, an asymmetric zip, silver reflective chevrons), dark jeans and buckled riding boots.
  - **Dog**: a navy puppy with big floppy ears, a white blaze and muzzle, tan spots for brows and a wagging tail with a white tip.
  - **Princess**: long navy hair to her waist and a small gold crown with a red jewel. Her plum gown has puffed sleeves and a bell skirt open over a lavender underskirt; gold slippers peek out beneath.
  - **Snake**: a green snake in two coils with its head raised, darker spots, a cream belly band and a forked tongue.
  - **Owl**: a navy owl perched on marigold feet. It has ear tufts, a pale heart-shaped facial disc round huge marigold eyes, a chevroned belly and scalloped wings.
  - **Fox**: a slender red fox with a cream mask and chest, black-tipped ears and dark stockings. Its bushy tail, cream at the tip, wraps round its paws.
  - **Bunny**: navy, with long upright pink-lined ears, a puffy white muzzle with two front teeth, big hind feet and a cotton tail.
  - **Panda**: sitting up whole, with chunky navy arms and legs, pink paw pads and toe beans and a curl on the crown. It holds a bamboo stalk with three veined leaves in one paw.
  - **Penguin**: a navy coat and a heart-shaped white face running down into its tummy, a two-feather tuft, an orange beak and wide orange feet.
  - **Frog**: glossy bright green, with golden eyes up on their domes, a wide smile, a throat that gulps and webbed feet with round toe pads.
  - **Dragon**: a little plum dragon on its haunches. It has golden ridged horns, a coral crest, lilac ear-fins, bat wings, a striped lilac belly and a spade-tipped tail.
  - **Bear**: a chubby brown cub with round ears, a big tan muzzle, a glossy nose and a stub tail.
  - **Hamster**: plump and golden, with cream cheek pouches and a sunflower seed in its paws.
  - **Unicorn**: a pearly foal with an iridescent sheen, a gold spiral horn and lilac hooves. Its navy mane and tail are streaked violet and lilac.
  - **Robot**: steel-blue plates and a glass visor with its face drawn in light. It has an antenna with a red bulb, a heart glowing on its chest screen and jointed arms with mitten hands.
  - **Guy**: a man in his weekend comfies, with brown hair swept up into a quiff, light stubble and a confident smile. He wears a Tomato tee and navy boxer shorts with Marigold dots, with bare legs and cream slippers.
  - **Gal**: a woman at the guy's scale, with long wavy chestnut hair, side-swept bangs, green eyes and gold hoops. She wears a camel blazer over a white top, a fine gold necklace, slim navy trousers and brown loafers.
  - **Swimmer**: a man at the guy's scale on a beach day, with golden-tan skin, sun freckles and short damp black hair, aqua goggles pushed up on his forehead and a striped Marigold towel round his neck. He wears teal board shorts with a white wave stripe and Tomato flip-flops, naps on his towel, and now and then a drop of water falls from his hair.

  The whole cat and the panda bust of earlier builds became Mewby and Panda. A setting saved under their old ids (`sitting-cat`, `panda`) finds Mewby and Panda, and an id this build doesn't know shows Mewby. Each is built from the same named parts as before (eyes and pupils, ears, head, face, fur), mapped once in `src/styles/avatars.css`, so all of them look, blink, perk and doze, and each has touches of its own (see its day below). In the bubble each has a soft glow, not a hard rim: a blurred 30% cool white around the whole figure, so a dark desktop shows no hard line. The choice is one setting kept by the binder's server, so the sidebar and the bubble always agree.
- **Every companion in 3D (bubble only):** in the bubble each companion is a hand-built 3D model wherever WebGL works.
  - **Loading and files:** it uses three.js, loaded only once the bubble shows a companion; `floating/Companion3D.tsx` lays its canvas over the bubble. Each model lives beside its drawing as `floating/companions/<id>/model.ts`, which `floating/companions/3d/models.ts` finds by itself. What models share is in `floating/companions/3d/`: `runtime.ts` draws, `kit.ts` holds the shared pieces, `motion.ts` the timings, and `README.md` explains how to build one.
  - **Shape:** each is built from rounded shapes in code, with no model files. From the front it looks like its flat drawing: the same parts at the same sizes and places, in the same colours, built from the drawing's own coordinates. It is whole from every side, since the twirl spins it right round and walking turns it: the back of the hair, a jacket's back, wings and tails.
  - **Light:** fur and cloth have a soft sheen. It is lit like the flat painting, from the upper left, with soft cool light from behind and below, and a blurred shadow on the ground.
  - **Face:** its face is the flat face. The drawing's own paths (eyes with their sparkles, the happy and shut arcs, the glare, the smile, grin and frown, the blush) are drawn into a texture and pressed onto the head from the front, so every expression is the one drawn above. A muzzle, nose or beak stands out where the drawing shows one.
  - **Zs, notes and bubble:** these are flat pictures that always face the viewer, rising from its head as the flat drawing's do.
  - **Camera and canvas:** it is seen almost straight on, through a narrow 18° lens, at the flat drawing's size. The canvas reaches 12 units past the art box on every side (11/7 of the bubble), for jumps, the twirl and the Zs. The pointer goes through it to the bubble. A soft light rim (1px, 45% cool white) and the bubble's usual drop shadows sit around it.
  - **Following the flat drawing:** the flat drawing stays in the bubble, unseen (opacity 0, its glow and drop shadow off), and keeps the same state classes. Each frame the runtime reads them and the gaze into one set of numbers, on the flat life's own timings: standing, lying, cross, an arm raised, each leg's stride, the walk's cycle, the head's turn and the ears' perk. The model poses its parts from those numbers, so the day below holds.
  - **What depth adds:** it turns to face the way it walks or is carried: nearly side on for a gait drawn side on, a little for a waddle. When it stops it turns back to the viewer, except that one drawn side on stays side on while it stands looking about on a stroll (`turn.stand`). Its head turns toward the pointer as its eyes do. The dance's twirl is a full turn, showing its back. It naps turned so its back shows behind its head.
  - **Cost:** it draws every frame while it moves, 30 times a second while it only breathes or sleeps, and not at all when reduced motion keeps it still. At rest the panda measured about 3% of one core for the whole app, against 6–7% for its flat drawing's animations.
  - **Fallback:** if WebGL won't start or is lost, the flat drawing comes back for the rest of the session. The sidebar mark, the picker and Chat with Mewby show the flat drawing.
  - **History:** an earlier, generic 3D inflated each drawing's outlines into rounded shapes. It gave every companion the same puffy look and no back, and hand-built models replaced it. Two early pandas also strayed from the flat drawing and weren't cute (one had a snout, long thin arms and a tall body; one had a big head on a small body), so every model is checked against its drawing.
- **A companion's day (bubble only):** every companion has a life of its own, never quite still.
  - **Where it lives:** `lively` in its `art.tsx`, run by `floating/Cat.tsx`. It is drawn by `floating/companions/life.css`, its gait's file in `floating/companions/gaits/` and its own `life.css`.
  - **At rest:** it sits (the animals) or stands (the people, the robot, the penguin and the owl). It breathes, a 1–2% swell every 4.8 seconds. Something of its own stirs too: the panda's bamboo leaves, Mewby's and Ginger's tails, the dog's ears, the dragon's wings and tail, the gal's hair, the robot's heart, the hamster nibbling its seed, the frog's throat.
  - **Idle moves:** idle and awake, every 24 to 60 seconds it does one thing:
    - a stroll;
    - a hop, its shadow shrinking;
    - a grin: happy eyes, an open mouth, cheeks brighter;
    - a look about;
    - a wave: a paw, hand, wing, flipper or the snake's tail tip raised beside its head, swinging three times, with the grin;
    - a head tilt: 9° to one side for 2 seconds, ears pricked, eyes up the same way;
    - a hum: eyes closed happily, swaying ±4° twice over 2.8 seconds, two Marigold notes rising.
  - **The pointer:** over it, the pointer gets the grin, held for as long as it stays and gone 300ms after it leaves. Coming over it, at most every 6 seconds, it also does one thing: a wave hello after 45 quiet seconds, otherwise a wave, a hop, a head tilt or a hum (a wave twice as likely as each other). A napper the pointer wakes grins once its stretch is done.
  - **A stroll:** it gets up and walks 1.3 to 2.8 bubble widths along the screen at about half a bubble a second, looks about, walks back and settles. Each walks its own way (`gait` in its `art.tsx`), one cycle in 0.6 seconds, or 0.34 hurrying home:
    - **On two feet** (the panda, the people, the robot, the dragon): each leg swings from its hip, landing 17° ahead and pushing back while the other swings. The body rises over each passing leg, leans 2° into the walk and rocks 2.5°, and the arms swing against the legs.
    - **On four, turned side on** (Mewby, Ginger, Orange, the dog, the fox, the bear, the hamster, the unicorn): a trot, the near front and far back legs together, the body bobbing, the head nodding and the tail swaying. The bear ambles in four beats and the unicorn prances.
    - **Hopping, side on** (the bunny and the frog): a crouch, a spring with the hind legs stretched behind, and a landing on the front feet.
    - **Waddling, facing us** (the penguin and the owl): it rocks from foot to foot, each foot lifting in turn, wings out a little.
    - **Slithering, side on** (the snake): uncoiled, a wave runs down its body from head to tail while its head is held up and steady.

    One drawn side on keeps facing the way it went until it settles again.
  - **Moving the window:** `desktop/main.mjs` walks the window there: an offset from the bubble's spot that is never saved, kept on the screen. The pointer over it stops a stroll (it looks at you), and it heads home 2.5 seconds after the pointer goes. Opening the note, a new size, hiding the bubble, another companion or a display change bring it home at once. A drag mid-stroll makes where it's dropped its spot.
  - **Carried:** a drag on the bubble carries it (a press that moves 4px; less is a click). It gets up and walks along under the pointer in its own gait, facing the way it's carried. It turns round only after 12px the other way, so a wobble doesn't spin it. Its eyes are on the way ahead, tipped up or down with the drag. Carried faster than 0.7 px/ms (smoothed), it takes the hurrying pace until it slows under 0.45; held still for 180ms, its legs stop. Put down, it settles 240ms later with the grin, held while the pointer stays over it. A stroll under way gives up, a napper wakes, and a cross one walks cross. With the binder away or the note open, the drag just moves it.
  - **Turning strolls off:** **Strolls About** in the Companion menu does it.
  - **Naps:** after 12 quiet minutes it naps for 6 to 10, each its own way:
    - the panda on its tummy, like a baby panda, its paws hugging the bamboo;
    - Mewby, Ginger and the hamster curled in a ball, the fox in a ring, the dog with its chin on its paws;
    - the bear curled on its side, the unicorn lying with its legs folded under it;
    - the bunny and the frog flopped flat, the penguin on its tummy like a sled, the owl fluffed up on its belly;
    - the snake's coils laid low;
    - the dragon curled with its wings folded and its tail round the front;
    - the guy and the princess on their tummies, chins on their hands;
    - the gal sitting with her knees drawn up, her head on her folded arms;
    - the rider sitting with his boots out and his head lolling;
    - the robot sitting down powered low, its screen dim.

    The lying body comes in over the resting one in 200ms, which then goes, and its head settles over 1.1 seconds. Its eyes are shut as pale arcs, the cheeks are rosier and its shadow widens. Slow breaths (a 2–3.5% swell every 3.6 seconds) carry a pale blue bubble at its nose (the dragon's is a puff of smoke). There is none for the first breath; then it grows as it breathes out and shrinks as it breathes in, and every third breath it swells too far and pops. Three Slate Zs rise in turn above its head, and every 9 seconds a foot, tail tip or slipper twitches in a dream. It naps the same way while the binder is away.
  - **Asleep on its feet:** if the binder went while it was out strolling, it walks home asleep: it stays up and its head just nods.
  - **Waking:** the pointer wakes it, and it gets up with a stretch and a yawn.
  - **A jump:** a note filed or a habit done gets a jump: a crouch, 10 units up with a paw, hand or wing thrown high and the legs tucked, a squashed landing, and the grin.
  - **Cross:** a habit nudge left waiting 10 minutes (the desktop app's timer) makes it cross, each its own way:
    - arms or paws folded over its chest (the panda's drawn from a picture the user gave);
    - wings or flippers folded over its tummy;
    - Ginger and Orange side on with their backs arched;
    - the snake's tail tip held up and rattling, its coils pulled tight.

    Its eyes are cut flat by the lid under heavy brows slanting down to the nose, with the pupil pressed up under it (still following the pointer). It frowns and its cheeks are full Tomato. Every 3.2 seconds a foot stamps twice with a shudder, then it huffs (the dragon puffs smoke, the rider gives off steam).
  - **Ending cross:** Done or Later ends it. A nudge left until it gives up (45 minutes) leaves it sulking 30 more minutes, unless a habit is done; Skip gets a 4.5-second huff. Its face fills the top of the bubble, so it holds a habit's drawing up beside its left hand.
  - **Actions:** **Actions** in the bubble's menu (and the menu bar's), there for every companion while the note is closed, has it do any of this now, to try it out:
    - Walk About (a stroll, even with strolls turned off);
    - Nap or Wake Up (the label follows whether it's napping);
    - Hop, Jump, Happy Dance, Grin, Wave, Tilt Head, Hum a Tune and Look About;
    - Get Cross (the 4.5-second huff).
  - **The happy dance:** it is only ever asked for, and lasts 3.2 seconds. It gets up and bounces to a beat every 0.4 seconds for 2.4 seconds, leaning one way then the other, its head bobbing against the lean, a foot kicking out each beat. A paw or hand is up, waving twice a beat. It has happy eyes, the grin and rosy cheeks, and Marigold notes pop up by its head. Then it twirls, showing its back. It holds a ta-da with its arms high, then settles.
  - **Asleep:** an act wakes it first. Napped from the menu, it doesn't wake for the pointer still over it from the menu, only once the pointer has left it and come back.
  - **Reduced motion:** it neither strolls nor hops, waves, tilts, hums, jumps, stamps, huffs or breathes. Carried, it stands without walking, and it lies down for a nap and gets up without gliding. Its faces, its cross pose and its nap pose still show, the nose bubble held still.
- **Companion picker:** pressing the mark opens a popover (384px, the Pop sheet): "Choose your companion" (14px 650), a grid of radio buttons four across and four down, each a live 48px companion over its name (13px 600) and a line about it (11.5px Ink Muted); a companion that has been named shows the name given to it over what it is (its own name, or its line where that's the name it goes by anyway: "The cat" for Mewby, "Amber-eyed tabby" for Orange). Under the grid, past a Line hairline 10px below it, a row with "Name" (12.5px 600 Ink-2) and a 32px field for the chosen companion's name (the usual field, placeholder the name it goes by unnamed, "Mewby" or its own, 24 characters at most); choosing another companion fills it with that one's name. Enter saves and keeps the field focused; leaving it, choosing another or closing the picker with a click outside also saves (clicks inside the picker keep the focus where it is, so they don't count as leaving); Esc puts it back as the picker closes. A name is tidied (one line, no < or >, spaces collapsed), and an empty one, or the name it goes by unnamed (Mewby, or Orange for Orange, for whom Mewby is a name like any other), takes the name away. A failed save puts the name back with a toast. Last, a closing note in 12px Ink Muted, "Shows here and on the quick note's bubble, and answers to its name in chat." The chosen one sits on Accent Soft with a 38% accent hairline and an 18px Accent check badge. Hover lifts a companion 2px, and pressing squashes it to 94%. The chosen one takes the keyboard; the arrows move through the grid and choose as they go (← → along; ↑ ↓ within the column, wrapping to its other end, so a short last row is fine; Home and End). A choice takes effect at once in the sidebar and the bubble, and the picker stays open to try another. Esc, a click outside or the mark again closes it, and Esc gives the keyboard back to the mark. A failed save puts the previous companion back with a toast. The quick note's cat menu offers the same choice as a Companion submenu.
- **App icon:** Mewby, the quick-note cat, from the same shapes as the bubble (`floating/catArt.ts`), so the icon and the bubble cannot drift apart. It sits on the macOS icon grid: a paper superellipse body (824px on a 1024px canvas, near-white (#fbfbfd) at the top shading to desk-deep at the foot, a 6% ink edge), the cat at 12× its 64-unit grid set a little low so the ears have air, a soft navy lift under the cat, and the standard drop shadow. A paper ground rather than Pressboard Navy, because a navy cat on navy loses its silhouette below 64px.
- **Menu bar icon:** a template image (black, tinted by macOS): a folder silhouette in a 1.5px outline at 18pt, with two divider tabs set into the raised edge.

## Do's and Don'ts

### Do:
- **Do** give every folder a tab colour, and carry it to its glyph, the route line and its breadcrumb chip (The Tab Means Section Rule).
- **Do** use Accent Blue for selection and primary actions, and nothing else.
- **Do** use Tab Ink (#121729) for any text on a full tab-stock fill.
- **Do** keep document body text at 16px/1.7 within the 760px measure.
- **Do** separate layout surfaces with 1px hairlines, and keep shadows for things that float (The Only Floating Things Cast Shadows Rule).
- **Do** let the chrome recede while typing (opacity 0.3, 900ms after a 350ms delay) and return it on pointer movement.
- **Do** honour `prefers-reduced-motion`: the route draw, the floating window's tab rise and menu motion all collapse to instant, and the sidebar cat holds still.

### Don't:
- **Don't** use a tab colour as a generic accent, a CTA fill, a selected-row fill or decoration.
- **Don't** put white text on tab-stock fills.
- **Don't** bring back a grey desk or a lifted page card in the binder, or shadows on the sidebar and its rows.
- **Don't** add coloured side-stripe borders to panels, callouts or cards; panels are a tinted ground plus an icon.
- **Don't** use Atlassian or Confluence names, logos or marks anywhere in the product.
- **Don't** turn the quick-note cat into a generic chat blob, or swap it for a character from someone else's film, anime or game; Mewby is the product's own. The same goes for every companion: each is drawn here, never a borrowed character or a lookalike of one.
- **Don't** let the cat fidget: no idle loops, no motion more often than every few seconds, and nothing at all under reduced motion. Following the pointer is not fidgeting, because it answers the user's own movement and stops when the pointer stops.
