import { Cloud, Database, FolderGit2, FolderOpen } from 'lucide-react';
import type { Source, SourceKind } from '../lib/context';

/** A context source's icon: a repository, a plain folder, an AWS account or a database. */
export function SourceIcon({ source, kind, size = 18 }: { source?: Source; kind?: SourceKind | 'other'; size?: number }) {
  const k = source?.kind ?? kind;
  if (k === 'aws') return <Cloud size={size} aria-hidden />;
  if (k === 'mongo') return <Database size={size} aria-hidden />;
  // A step names only its kind, so it gets the plain folder: the repository mark is for a source known to be one.
  if (source?.kind === 'folder' && source.folder.repo) return <FolderGit2 size={size} aria-hidden />;
  return <FolderOpen size={size} aria-hidden />;
}
