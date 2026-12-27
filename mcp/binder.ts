// Talks to the binder's own HTTP API (server/index.ts), the same one the binder page and the Mewby app use.
// Nothing here touches the database directly, so an import is saved, searched and counted like any page.

export type NodeKind = 'folder' | 'page' | 'canvas' | 'workbook';

export interface TreeNode {
  id: string;
  parentId: string | null;
  kind: NodeKind;
  title: string;
  position: number;
}

export interface FullNode extends TreeNode {
  content: unknown;
  version: string;
}

export class BinderError extends Error {}

/** The Mewby app runs its binder on 3001, or on one of the next free ports it tries (desktop/main.mjs). */
const PORTS = [3001, 3011, 3012, 3013];

async function isBinder(base: string): Promise<boolean> {
  try {
    const res = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(1500) });
    // The binder still answers to its first name.
    return res.ok && (await res.json())?.app === 'tabs';
  } catch {
    return false;
  }
}

export class Binder {
  readonly base: string;

  private constructor(base: string) {
    this.base = base;
  }

  /** Finds the running binder: MEWBY_URL when set, otherwise the ports the Mewby app uses. */
  static async find(): Promise<Binder> {
    const wanted = process.env.MEWBY_URL?.replace(/\/+$/, '');
    if (wanted) {
      if (await isBinder(wanted)) return new Binder(wanted);
      throw new BinderError(`Mewby isn't answering at ${wanted} (set by MEWBY_URL). Check that it's running there.`);
    }
    for (const port of PORTS) {
      const base = `http://127.0.0.1:${port}`;
      if (await isBinder(base)) return new Binder(base);
    }
    throw new BinderError(
      "Mewby isn't running, so there's nowhere to import to. Open the Mewby app (or run `npm start` in the notes-app folder), then try again.",
    );
  }

  /** Where a node opens in the binder. */
  link(node: Pick<TreeNode, 'id' | 'kind'>): string {
    const route = node.kind === 'folder' ? 'f' : node.kind === 'canvas' ? 'c' : node.kind === 'workbook' ? 'w' : 'p';
    return `${this.base}/#/${route}/${node.id}`;
  }

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${this.base}${path}`, {
        method,
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
    } catch (err) {
      throw new BinderError(`Mewby stopped answering (${(err as Error).message}). Is it still running?`);
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new BinderError((data as { error?: string } | null)?.error ?? `Mewby answered ${res.status}.`);
    return data as T;
  }

  tree = () => this.call<TreeNode[]>('GET', '/api/tree');
  get = (id: string) => this.call<FullNode>('GET', `/api/nodes/${id}`);
  create = (input: { kind: NodeKind; parentId: string | null; title: string; content?: unknown; position?: number }) =>
    this.call<FullNode>('POST', '/api/nodes', input);
  update = (id: string, patch: { title?: string; content?: unknown }) => this.call<FullNode>('PATCH', `/api/nodes/${id}`, patch);
  trash = (id: string) => this.call<{ trashed: string[] }>('DELETE', `/api/nodes/${id}`);

  /** Keeps an image in the binder's uploads and returns the address pages show it from. */
  async upload(bytes: Uint8Array, mimeType: string): Promise<string> {
    let res: Response;
    try {
      res = await fetch(`${this.base}/api/uploads`, {
        method: 'POST',
        headers: { 'Content-Type': mimeType },
        body: bytes as unknown as BodyInit,
        signal: AbortSignal.timeout(60_000),
      });
    } catch (err) {
      throw new BinderError(`Mewby stopped answering (${(err as Error).message}).`);
    }
    const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
    if (!res.ok || !data?.url) throw new BinderError(data?.error ?? `Mewby answered ${res.status}.`);
    return data.url;
  }
}
