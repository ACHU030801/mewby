import { FileText, Shapes } from 'lucide-react';
import type { TreeNode } from '../lib/api';

/** The mark for a page or canvas in a list: its emoji when it has one, otherwise a page or a canvas outline. */
export function DocGlyph({ node, size = 16 }: { node: Pick<TreeNode, 'kind' | 'icon'>; size?: number }) {
  if (node.icon) return <span className="row-emoji">{node.icon}</span>;
  return node.kind === 'canvas' ? <Shapes size={size} strokeWidth={1.75} /> : <FileText size={size} strokeWidth={1.75} />;
}

/** A page and a canvas are both documents; a folder is not. */
export const isDoc = (node: Pick<TreeNode, 'kind'>) => node.kind !== 'folder';
