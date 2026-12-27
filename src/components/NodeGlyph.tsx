import { FileText, Shapes, Sheet } from 'lucide-react';
import type { NodeKind, TreeNode } from '../lib/api';

/** The mark for a page, canvas or workbook in a list: its emoji when it has one, otherwise its kind's outline. */
export function DocGlyph({ node, size = 16 }: { node: Pick<TreeNode, 'kind' | 'icon'>; size?: number }) {
  if (node.icon) return <span className="row-emoji">{node.icon}</span>;
  if (node.kind === 'canvas') return <Shapes size={size} strokeWidth={1.75} />;
  if (node.kind === 'workbook') return <Sheet size={size} strokeWidth={1.75} />;
  return <FileText size={size} strokeWidth={1.75} />;
}

/** A page, a canvas and a workbook are all documents; a folder is not. */
export const isDoc = (node: Pick<TreeNode, 'kind'>) => node.kind !== 'folder';

/** A canvas and a workbook hold nothing: no pages inside, never a drop target in the tree. */
export const holdsNothing = (node: Pick<TreeNode, 'kind'>) => node.kind === 'canvas' || node.kind === 'workbook';

/** What a node without a title is called. */
export const untitled = (kind: NodeKind) =>
  kind === 'folder' ? 'Untitled folder' : kind === 'canvas' ? 'Untitled canvas' : kind === 'workbook' ? 'Untitled workbook' : 'Untitled';
