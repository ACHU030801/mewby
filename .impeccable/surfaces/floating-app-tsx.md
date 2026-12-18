---
version: 1
slug: "floating-app-tsx"
primary_target: "floating/App.tsx"
related_targets: ["desktop/main.mjs"]
---

# Surface: floating quick-note window (desktop)

Scope: an always-on-top capture window that floats over every app on the user's Mac and files notes into the Mewby binder. Mode: Operate.
Audience/job: the same single user, mid-task in another app, capturing a thought in seconds without switching to the binder.
Task and states: collapsed bubble; open note (title, rich body, folder choice); folder menu; saving; saved (with open-in-binder); offline (notes wait on this Mac, pending count); filed-into-Quick-notes fallback when the chosen folder is gone; error.
Constraints: user chose "over everything on my laptop", "choose the folder each time" (defaulting to the last folder, first time Quick notes), and starts the server themselves; desktop app via Electron; no Atlassian branding.
Memorable moment: the note card wears the divider tab of the folder it will be filed into, and the tab changes colour as you pick a folder.

## Direction contract

THESIS: A quick note is a fresh index card that already wears the divider tab of where it will be filed. Refuses the category default: a generic round chat bubble opening a grey sticky-note textarea.

OWN-WORLD: The Mewby binder world, unchanged: Mewby, an original ink-blue pressboard tabby cat whose inner ears are the mark's tomato and marigold tabs, a white card-stock note card with soft paper shadow, one divider tab in the destination folder's tab colour with dark tab ink, Hanken Grotesk, hairline rules, 4px grid, marigold for Quick notes.

STORY: Press Control-Option-N or click the bubble anywhere, see where the note will go, type, press Command-Return, and trust that it is filed or safely waiting.

FIRST VIEWPORT: Collapsed: Mewby, a 56px tabby-cat head at the bottom-right of the screen (it blinks, twitches an ear now and then, and hops when a note is filed), draggable anywhere, with a marigold count badge only when notes are waiting. Open: a 380 by 460 card directly above the bubble (it flips sides near screen edges); the folder tab rises from the card's top-left edge as the folder picker; icon buttons top-right; a bold title line, the rich body filling the card, and a footer with status at left and the ink Save button with its shortcut at right. The cat becomes the close control, ears up and eyes on the card.

FORM: chat-dock (a bubble that opens a note card), first on the ordered list because the user pinned it ("like a floating chat box"); the concept roll was run at finish review for the record and its dealt structures were not substituted for the brief-pinned form; seed:1909bc700bf57ec8

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
