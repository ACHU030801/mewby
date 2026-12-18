import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';

// Text pasted from another app comes in the page's own ink, not the colours it had there: copied from a dark theme it
// would otherwise arrive pale grey on white, or with that theme's backgrounds behind it. Bold, links, lists and the
// rest still come along, and a colour can be given afterwards like any other. Text copied from a page in Mewby (or
// the quick note) keeps the colours it was given, since someone chose those here.

/** ProseMirror marks what it puts on the clipboard; anything without the mark came from somewhere else. */
const fromAnEditorHere = (html: string) => html.includes('data-pm-slice');

export function withoutColours(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const el of Array.from(doc.body.querySelectorAll<HTMLElement>('[style], font[color], [bgcolor]'))) {
    for (const prop of ['color', 'background-color', 'background', 'caret-color']) el.style.removeProperty(prop);
    if (!el.getAttribute('style')?.trim()) el.removeAttribute('style');
    el.removeAttribute('color');
    el.removeAttribute('bgcolor');
  }
  return doc.body.innerHTML;
}

export const PasteColors = Extension.create({
  name: 'pasteColors',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('pasteColors'),
        props: {
          transformPastedHTML: (html) => (fromAnEditorHere(html) ? html : withoutColours(html)),
        },
      }),
    ];
  },
});
