import type { Extensions } from '@tiptap/core';
import type { TreeNode } from '../../lib/api';
import { hrefFor, navigate } from '../../lib/router';
import { ancestors, useStore } from '../../store';
import { imageBlock } from '../images';
import { coreExtensions } from './core';
import { pageMention, type PageSource } from './PageMention';
import { copyLinkToClipboard } from './HeadingLinks';

export { coreExtensions } from './core';

const toRef = (n: TreeNode) => ({ id: n.id, title: n.title, icon: n.icon });

/** The binder's pages, straight from its tree. */
const binderPages: PageSource = {
  usePage: (id) => {
    const node = useStore((s) => s.tree.find((n) => n.id === id));
    return node && toRef(node);
  },
  search: (query) => {
    const q = query.toLowerCase();
    const { tree } = useStore.getState();
    return tree
      .filter((n) => n.kind === 'page' && (n.title || 'untitled').toLowerCase().includes(q))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 8)
      .map((n) => ({
        ...toRef(n),
        path: ancestors(tree, n.id)
          .map((a) => a.title || 'Untitled')
          .join(' / '),
      }));
  },
  open: (id) => navigate({ name: 'page', id }),
};

/**
 * The binder's page editor: the shared core plus uploaded images and links to other pages. A heading's link is the
 * binder's own address for it, which opens the page scrolled to the heading from anywhere this Mac can reach.
 */
export function buildExtensions({ pageId }: { pageId: string }): Extensions {
  return [
    ...coreExtensions({
      placeholder: ({ editor }) =>
        editor.isEmpty ? 'Start writing, or type / to insert tables, panels, tasks and more' : 'Type / to insert a block, or @ to link a page',
      headingLinks: {
        context: () => ({ href: (anchor) => `${location.origin}${location.pathname}${hrefFor({ name: 'page', id: pageId, heading: anchor })}` }),
        onCopy: ({ url, text }) => {
          copyLinkToClipboard(url, text).then(
            () => useStore.getState().toast({ message: `Link to “${text}” copied` }),
            () => useStore.getState().toast({ message: 'Couldn’t copy the link.', tone: 'error' }),
          );
        },
      },
    }),
    imageBlock(),
    pageMention(binderPages),
  ];
}
