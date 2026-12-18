import { Extension, type Editor } from '@tiptap/core';
import { Fragment, Slice, type Node as PMNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, TextSelection, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';

// Links to headings. Every heading can carry an anchor: a short id, kept in the page's content, given the first time
// someone copies a link to it. Because it isn't made from the words, a link keeps working when the heading is
// renamed or moved within the page. A link is the page's address plus the anchor (#/p/<page>/<anchor>, see
// src/lib/router.ts), and the binder scrolls to the heading when one is opened.
//
// Both editors carry the anchor in their schema, so neither drops it when it saves a page. Where headings can be
// linked (a page, not a note still being written), a small link button sits at the end of each heading and shows
// when the pointer is over it.
//
// Text can link to a heading of its own page too (picked in the link editor, see LinkMenu): its link is just
// `#<anchor>`, so it works in a note not yet filed, in a copy of the page, and wherever the page moves. A click on
// such a link, or on the page's full address for one of its own headings, goes to the heading rather than placing
// the cursor; Shift- or Option-click still places it, to edit the words.

export interface HeadingLinkContext {
  /** The full address of a heading on the page being edited. */
  href: (anchor: string) => string;
}

export interface HeadingLinksOptions {
  /** Where headings can be linked, how to address them; null where they can't (a note that isn't a page yet). */
  context: () => HeadingLinkContext | null;
  /** A link was made: put it on the clipboard and say so. */
  onCopy: (link: { url: string; text: string }) => void;
}

export const headingLinksKey = new PluginKey<DecorationSet>('headingLinks');
const flashKey = new PluginKey<DecorationSet>('headingLinkFlash');

/** A new anchor: short, and unlikely ever to repeat. */
export const newAnchor = () => `h-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-2)}`;

/** The heading carrying this anchor, if the page still has it. */
export function findHeading(doc: PMNode, anchor: string): { node: PMNode; pos: number } | null {
  let found: { node: PMNode; pos: number } | null = null;
  doc.descendants((node, pos) => {
    if (found) return false;
    if (node.type.name === 'heading' && node.attrs.anchor === anchor) found = { node, pos };
    return !node.isTextblock;
  });
  return found;
}

/** The headings a link can go to, in page order: those with words, as the link editor lists them. */
export function headingsOf(doc: PMNode): { pos: number; level: number; text: string; anchor: string | null }[] {
  const list: { pos: number; level: number; text: string; anchor: string | null }[] = [];
  doc.descendants((node, pos) => {
    const text = node.type.name === 'heading' ? node.textContent.trim() : '';
    if (text) list.push({ pos, level: node.attrs.level as number, text, anchor: node.attrs.anchor ?? null });
    return !node.isTextblock;
  });
  return list;
}

/**
 * The anchor of the heading on this page a link goes to: `#<anchor>`, or the page's own address for one of its
 * headings (as the heading's link button copies it). Null for a link anywhere else.
 */
export function anchorIn(href: string | null | undefined, context: HeadingLinkContext | null): string | null {
  if (!href) return null;
  const read = (s: string) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  };
  if (/^#[^/]/.test(href)) return read(href.slice(1));
  // The address of a heading here, less the heading: whole, or just its # part.
  const base = context?.href('-').slice(0, -1);
  if (!base) return null;
  for (const prefix of [base, base.slice(base.indexOf('#'))]) {
    const rest = href.startsWith(prefix) ? href.slice(prefix.length) : '';
    if (rest && !rest.includes('/')) return read(rest);
  }
  return null;
}

/**
 * The heading on this page a link goes to, if it goes to one: `found` is null once that heading is gone, and
 * `address` is its full address where the page has one (not a note still being written), to copy.
 */
export function linkedHeading(
  editor: Editor,
  href: string | null | undefined,
): { anchor: string; found: { node: PMNode; pos: number } | null; address: string | null } | null {
  const options = editor.extensionManager.extensions.find((e) => e.name === 'headingLinks')?.options as HeadingLinksOptions | undefined;
  const context = options?.context() ?? null;
  const anchor = anchorIn(href, context);
  return anchor ? { anchor, found: findHeading(editor.state.doc, anchor), address: context?.href(anchor) ?? null } : null;
}

/** Goes to the heading at `pos` from a link on the same page: the cursor to its end, the heading into view, lit. */
export function jumpToHeading(view: EditorView, pos: number) {
  const node = view.state.doc.nodeAt(pos);
  if (!node) return;
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos + 1 + node.content.size)));
  view.focus();
  revealHeading(view, pos, true);
}

const LINK_ICON =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';

export const HeadingLinks = Extension.create<HeadingLinksOptions>({
  name: 'headingLinks',

  addOptions() {
    return { context: () => null, onCopy: () => {} };
  },

  addGlobalAttributes() {
    return [
      {
        types: ['heading'],
        attributes: {
          anchor: {
            default: null,
            // Splitting a heading makes a new one, which gets its own anchor if it is ever linked.
            keepOnSplit: false,
            parseHTML: (el: HTMLElement) => el.getAttribute('data-anchor'),
            renderHTML: (attrs: { anchor?: string | null }) => (attrs.anchor ? { 'data-anchor': attrs.anchor } : {}),
          },
        },
      },
    ];
  },

  addProseMirrorPlugins() {
    const { context, onCopy } = this.options;

    const copy = (view: EditorView, getPos: () => number | undefined) => {
      const at = getPos();
      if (at == null) return;
      const $pos = view.state.doc.resolve(at);
      const heading = $pos.parent;
      const ctx = context();
      if (heading.type.name !== 'heading' || !ctx) return;
      let anchor = heading.attrs.anchor as string | null;
      if (!anchor && !view.editable) return;
      if (!anchor) {
        anchor = newAnchor();
        // Saved with the page like any change, but not something Undo should take back.
        view.dispatch(view.state.tr.setNodeAttribute($pos.before(), 'anchor', anchor).setMeta('addToHistory', false));
      }
      onCopy({ url: ctx.href(anchor), text: heading.textContent.trim() });
    };

    const build = (state: EditorState) => {
      if (!context()) return DecorationSet.empty;
      const widgets: Decoration[] = [];
      state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading' && node.textContent.trim()) {
          widgets.push(
            Decoration.widget(
              pos + 1 + node.content.size,
              (view, getPos) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'heading-link';
                button.contentEditable = 'false';
                button.setAttribute('aria-label', 'Copy link to this heading');
                button.dataset.tip = 'Copy link to heading';
                button.innerHTML = LINK_ICON;
                // Keep the text cursor where it was.
                button.addEventListener('mousedown', (e) => e.preventDefault());
                button.addEventListener('click', (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  copy(view, getPos);
                });
                return button;
              },
              { side: 1, key: `heading-link-${pos}`, ignoreSelection: true, stopEvent: () => true },
            ),
          );
        }
        return !node.isTextblock;
      });
      return DecorationSet.create(state.doc, widgets);
    };

    return [
      new Plugin<DecorationSet>({
        key: headingLinksKey,
        state: {
          init: (_, state) => build(state),
          // `refresh` (from setMeta) rebuilds them when the page being edited changes without the text changing.
          apply: (tr, old, _before, state) => (tr.docChanged || tr.getMeta(headingLinksKey) === 'refresh' ? build(state) : old),
        },
        props: {
          decorations: (state) => headingLinksKey.getState(state),
          // A link to a heading of this page goes there. Shift and Option keep the usual click, to edit its words;
          // a heading that's gone leaves the click alone too, and the link's toolbar says so.
          handleClick: (view, _pos, event) => {
            if (event.button !== 0 || event.shiftKey || event.altKey) return false;
            const a = (event.target as Element | null)?.closest?.('a[href]');
            if (!a || !view.dom.contains(a)) return false;
            const anchor = anchorIn(a.getAttribute('href'), context());
            const found = anchor ? findHeading(view.state.doc, anchor) : null;
            if (!found) return false;
            jumpToHeading(view, found.pos);
            return true;
          },
          handleDOMEvents: {
            // Such a link never opens a window of its own, where the page can't be read (a page that's read-only).
            click: (view, event) => {
              const a = (event.target as Element | null)?.closest?.('a[href]');
              if (a && view.dom.contains(a) && anchorIn(a.getAttribute('href'), context())) event.preventDefault();
              return false;
            },
          },
          // A pasted heading keeps its anchor only if this page doesn't already have one like it, so that a copy of
          // a heading never takes over its links.
          transformPasted: (slice, view) => {
            const taken = new Set<string>();
            view.state.doc.descendants((node) => {
              if (node.type.name === 'heading' && node.attrs.anchor) taken.add(node.attrs.anchor);
              return !node.isTextblock;
            });
            if (!taken.size) return slice;
            const strip = (fragment: Fragment): Fragment => {
              const nodes: PMNode[] = [];
              fragment.forEach((node) => {
                if (node.type.name === 'heading' && taken.has(node.attrs.anchor)) nodes.push(node.type.create({ ...node.attrs, anchor: null }, node.content, node.marks));
                else if (!node.isText && node.content.size) nodes.push(node.copy(strip(node.content)));
                else nodes.push(node);
              });
              return Fragment.from(nodes);
            };
            return new Slice(strip(slice.content), slice.openStart, slice.openEnd);
          },
        },
      }),
      // The heading a link just opened, lit for a moment (revealHeading).
      new Plugin<DecorationSet>({
        key: flashKey,
        state: {
          init: () => DecorationSet.empty,
          apply: (tr, set) => {
            const meta = tr.getMeta(flashKey) as number | 'clear' | undefined;
            if (meta === 'clear') return DecorationSet.empty;
            if (typeof meta === 'number') {
              const node = tr.doc.nodeAt(meta);
              return node ? DecorationSet.create(tr.doc, [Decoration.node(meta, meta + node.nodeSize, { class: 'is-link-target' })]) : set;
            }
            return set.map(tr.mapping, tr.doc);
          },
        },
        props: { decorations: (state) => flashKey.getState(state) },
      }),
    ];
  },
});

/** Scrolls to the heading at `pos` and lights it up for a moment, as a link to it opens. */
export function revealHeading(view: EditorView, pos: number, smooth: boolean) {
  const dom = view.nodeDOM(pos);
  if (dom instanceof HTMLElement) dom.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
  view.dispatch(view.state.tr.setMeta(flashKey, pos));
  window.setTimeout(() => !view.isDestroyed && view.dispatch(view.state.tr.setMeta(flashKey, 'clear')), 2200);
}

/** Puts a link on the clipboard as the address and, for editors that take it, as the heading's words linked. */
export async function copyLinkToClipboard(url: string, text: string): Promise<void> {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/plain': new Blob([url], { type: 'text/plain' }),
        'text/html': new Blob([`<a href="${esc(url)}">${esc(text || url)}</a>`], { type: 'text/html' }),
      }),
    ]);
  } catch {
    await navigator.clipboard.writeText(url);
  }
}
