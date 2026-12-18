---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: []
---

# Surface: notes app shell + editor

Scope: the whole binder (sidebar page tree + page editor, Home, folder pages, Trash). Mode: Operate.
Audience/job: one person writing and organising private notes in long, keyboard-heavy sessions.
Constraints: brief pins a Confluence-type editor and a folder-menu sidebar; no Atlassian/Confluence branding. The user chose the category standard for the binder: white sidebar, Confluence-like, folder colours kept, Mewby as the logo.
Memorable moment: the open page is lit in the tree by its folder's colour, and its breadcrumb carries that colour as a chip.

## Direction contract

THESIS: A white, standard document workspace, executed to the craft of the tools it sits beside, where the only colour beyond one blue is the folder's own. Refuses a costume: no pressboard, no desk, no page card.

OWN-WORLD: White sidebar with a 1px hairline, full-width white page under a 48px toolbar, Accent Blue (#2456c7) for selection and primary actions, six tab stocks only as section markers (glyph, route line, breadcrumb chip, Home card header). Hanken Grotesk, hairline rules, 4px grid, 760px measure, shadows only on floating things.

STORY: The writer finds a page in the tree or with ⌘K, sees which folder it lives in at a glance, writes with Confluence-grade blocks, and trusts the honest save state.

FIRST VIEWPORT: Left, a 272px white sidebar: the cat at 30px beside "Mewby", a search field with ⌘K, Home and New page, Recent/Starred, the Binder tree with coloured tab glyphs and the open page selected in blue, Trash at the foot. Right, the toolbar row over a white page: folder chip breadcrumb, emoji, display title, byline, 760px body; the heading outline at the right margin from 1140px.

FORM: Category standard (user-chosen at the direction round: Confluence-like, keep folder colours), position 1. seed: none (unavailable)

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Recorded adaptations

- New-folder control sits in the Binder section header, beside the tree it creates into, rather than at the sidebar foot; the foot keeps Trash alone.
- Starred appears only once something is starred; Recent lists the last five opened pages and is collapsible, as is Starred.
- At the user's request the binder seeds four empty folders and no pages: no welcome guide, no sample content.
- The toolbar drops whole groups when its room is short, at the quick note's measured widths, instead of running under the page actions.
