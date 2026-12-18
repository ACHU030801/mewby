// Context: what Claude may look things up in while you chat about a page, besides the page itself. Folders (a
// repository already on this Mac, or one Mewby clones for you), AWS accounts and MongoDB databases. You add them
// once on the Context page and attach the ones a chat needs. Claude only ever reads them.
//
// Shared by the binder and the server (server/context.ts), so nothing here may touch the browser or Node.

export type SourceKind = 'folder' | 'aws' | 'mongo';
/** `syncing`: a repository being cloned or updated. `failed`: the last clone, update or check went wrong (see note). */
export type SourceState = 'ready' | 'syncing' | 'failed';

/** Where a folder's repository lives, read from its git remote. */
export interface RepoInfo {
  /** The remote's address, without any password in it. */
  url: string;
  host: string;
  /** owner/name, such as acme/notes. */
  slug: string;
  branch?: string | null;
}

export interface FolderInfo {
  path: string;
  repo?: RepoInfo | null;
  /** Mewby cloned it, into its own folder: Mewby may update it, and deletes it with the source. */
  cloned?: boolean;
  /** When Mewby last cloned or updated it. */
  syncedAt?: number | null;
}

export interface AwsInfo {
  /** `profile`: one from ~/.aws, whose keys stay there. `keys`: an access key kept by Mewby. */
  auth: 'profile' | 'keys';
  profile?: string | null;
  /** The access key's id, shortened (AKIA…WXYZ): the key itself never leaves the server. */
  keyHint?: string | null;
  region: string;
  /** Learnt by checking. */
  account?: string | null;
  who?: string | null;
}

export interface MongoInfo {
  /** The server's address, without the user or password. */
  host: string;
  database?: string | null;
}

interface SourceBase {
  id: string;
  name: string;
  state: SourceState;
  /** What the last check found, or what went wrong. */
  note: string | null;
  checkedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export type Source =
  | (SourceBase & { kind: 'folder'; folder: FolderInfo })
  | (SourceBase & { kind: 'aws'; aws: AwsInfo })
  | (SourceBase & { kind: 'mongo'; mongo: MongoInfo });

/** A new source, as the Context page sends it. A `repo` is cloned by Mewby and becomes a folder. */
export type SourceInput =
  | { kind: 'folder'; name?: string; path: string }
  | { kind: 'repo'; name?: string; url: string; branch?: string }
  | { kind: 'aws'; name?: string; region: string; auth: 'profile'; profile: string }
  | { kind: 'aws'; name?: string; region: string; auth: 'keys'; accessKeyId: string; secretAccessKey: string; sessionToken?: string }
  | { kind: 'mongo'; name?: string; uri: string; database?: string };

/** A change to a source. A secret left out (or empty) stays as it is. */
export interface SourcePatch {
  name?: string;
  region?: string;
  auth?: 'profile' | 'keys';
  profile?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  sessionToken?: string;
  uri?: string;
  database?: string;
}

/** A repository found on this Mac, offered on the Context page. */
export interface FoundRepo {
  path: string;
  name: string;
  repo: RepoInfo | null;
  changedAt: number;
}

export interface AwsProfile {
  name: string;
  sso: boolean;
  /** Its region, when ~/.aws/config gives one. */
  region?: string | null;
}

/** What the server can do on this Mac: each kind needs its tool installed. */
export interface ContextTools {
  git: boolean;
  aws: boolean;
  mongosh: boolean;
}

/** One thing Claude looked at while answering, as the chat shows it. */
export interface ChatStep {
  kind: SourceKind | 'other';
  label: string;
}

export const KIND_NAMES: Record<SourceKind, string> = { folder: 'Folder', aws: 'AWS account', mongo: 'MongoDB' };

/** A host's everyday name. */
export function hostName(host: string) {
  const known: Record<string, string> = { 'bitbucket.org': 'Bitbucket', 'github.com': 'GitHub', 'gitlab.com': 'GitLab' };
  return known[host.toLowerCase()] ?? host;
}

/** A path with the home folder written as ~. */
export function shortPath(path: string, home?: string | null) {
  const h = home ?? (/^\/Users\/[^/]+/.exec(path)?.[0] || null);
  return h && (path === h || path.startsWith(`${h}/`)) ? `~${path.slice(h.length)}` : path;
}

/** An AWS account number as AWS writes it, in fours. */
export const accountNumber = (account: string) => account.replace(/^(\d{4})(\d{4})(\d{4})$/, '$1-$2-$3');

/** The line under a source's name: where it is. */
export function sourceDetail(s: Source): string {
  if (s.kind === 'folder') {
    const r = s.folder.repo;
    if (r) return `${hostName(r.host)} · ${r.slug}${r.branch ? ` · ${r.branch}` : ''}`;
    return shortPath(s.folder.path);
  }
  if (s.kind === 'aws') {
    const who = s.aws.account ? `Account ${accountNumber(s.aws.account)}` : s.aws.auth === 'profile' ? `Profile ${s.aws.profile}` : `Key ${s.aws.keyHint ?? ''}`.trim();
    return `${who} · ${s.aws.region}`;
  }
  return s.mongo.database ? `${s.mongo.database} on ${s.mongo.host}` : s.mongo.host;
}

/**
 * Parses a git remote: git@host:owner/name.git, ssh://git@host[:port]/owner/name.git or https://[user@]host/owner/name.
 * A password in it is left out. A web address of a repository's page (…/src/main/) gives the repository.
 */
export function parseRemote(raw: string): RepoInfo | null {
  const url = raw.trim();
  let host: string;
  let path: string;
  let clean: string;
  let m = /^([\w.-]+)@([\w.-]+):(?!\/)([\w./~-]+)$/.exec(url);
  if (m) {
    [, , host, path] = m;
    clean = url;
  } else if ((m = /^ssh:\/\/(?:[\w.-]+@)?([\w.-]+)(?::\d+)?\/([\w./~-]+)$/.exec(url))) {
    [, host, path] = m;
    clean = url;
  } else if ((m = /^(https?):\/\/(?:[^@/\s]+@)?([\w.-]+(?::\d+)?)\/([\w./~-]+?)\/?$/.exec(url))) {
    const [, scheme, at, rest] = m;
    host = at.replace(/:\d+$/, '');
    path = rest;
    const parts = path.replace(/\.git$/, '').split('/');
    // A repository's page on Bitbucket, GitHub or GitLab: owner/name and then where in it.
    if (/^(bitbucket\.org|github\.com|gitlab\.com)$/i.test(host) && parts.length > 2) path = parts.slice(0, 2).join('/');
    // Without a user: one written into an https address may be a token, which would then show and be kept everywhere.
    clean = `${scheme}://${at}/${path}`;
  } else return null;
  const slug = path.replace(/\.git$/, '').replace(/^\/+|\/+$/g, '');
  if (!slug || slug.split('/').some((p) => !p || p === '.' || p === '..')) return null;
  return { url: clean, host: host.toLowerCase(), slug };
}
