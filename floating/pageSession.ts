import type { JSONContent } from '@tiptap/react';
import { bridge, type PageData } from './bridge';

/*
 * A page opened in the card: it saves as you type, as the binder does. The same page can be open in the binder,
 * so each content save says which version it was edited from. When the binder saved in the meantime the save is
 * refused with the newer page; `merge` brings that into the card and the combined page is saved straight away.
 */

export type PageSync =
  | { kind: 'opening' }
  | { kind: 'saved' }
  | { kind: 'saving' }
  /** Mewby isn't running: the edits wait here and are retried. */
  | { kind: 'offline' }
  | { kind: 'error'; message: string };

type Edits = { content?: JSONContent; title?: string };

export interface PageHooks {
  /** Brings a newer copy of the page into the card; returns the card's content after, or null if it can't. */
  merge(base: JSONContent | null, newer: PageData): JSONContent | null;
  /** The page was renamed in the binder. */
  retitle(title: string): void;
  /** The page was deleted while edits were waiting to be saved. */
  lost(message: string): void;
  state(sync: PageSync): void;
}

// Edits that haven't reached the binder yet, kept on this Mac in case Mewby quits first. One entry per page.
const STASH = 'tabs.float.unsaved-page.';
type Stash = { version: string; base: JSONContent | null } & Edits;

function readStash(id: string): Stash | null {
  try {
    const s = JSON.parse(localStorage.getItem(STASH + id) ?? 'null');
    return s && typeof s.version === 'string' ? s : null;
  } catch {
    return null;
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class PageSession {
  readonly id: string;
  private hooks: PageHooks;
  // The binder's copy the card last matched: its version, and its content to tell their changes from ours.
  private version = '';
  private base: JSONContent | null = null;
  private pending: Edits = {};
  private timer: number | undefined;
  private inflight = false;
  private attempts = 0;
  /** The card has moved on. Edits left over still save; nothing comes back into the card. */
  private closed = false;

  constructor(id: string, hooks: (self: PageSession) => PageHooks) {
    this.id = id;
    this.hooks = hooks(this);
  }

  private say(sync: PageSync) {
    if (!this.closed) this.hooks.state(sync);
  }

  busy() {
    return this.inflight || this.pending.content !== undefined || this.pending.title !== undefined;
  }

  async open(): Promise<{ page: PageData } | { error: string; gone?: boolean; offline?: boolean }> {
    this.say({ kind: 'opening' });
    const res = await bridge.openPage(this.id);
    if ('error' in res) return res;
    let page = res.page;
    this.version = page.version;
    this.base = page.content;
    // Edits from last time that never reached the binder (Mewby quit first) come back, and are saved now.
    const stash = readStash(this.id);
    if (stash && (stash.content || stash.title !== undefined)) {
      if (stash.content) {
        this.version = stash.version;
        this.base = stash.base;
        this.pending.content = stash.content;
      }
      if (stash.title !== undefined) this.pending.title = stash.title;
      page = { ...page, content: stash.content ?? page.content, title: stash.title ?? page.title };
      this.schedule(0);
      this.say({ kind: 'saving' });
    } else this.say({ kind: 'saved' });
    return { page };
  }

  edit(edits: Edits, delay = 700) {
    Object.assign(this.pending, edits);
    this.keep();
    this.say({ kind: 'saving' });
    this.schedule(delay);
  }

  private keep() {
    try {
      if (this.pending.content === undefined && this.pending.title === undefined) localStorage.removeItem(STASH + this.id);
      else localStorage.setItem(STASH + this.id, JSON.stringify({ version: this.version, base: this.base, ...this.pending }));
    } catch {
      /* storage full: the edits are still saved while Mewby runs */
    }
  }

  private schedule(delay: number) {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.flush(), delay);
  }

  async flush(): Promise<void> {
    window.clearTimeout(this.timer);
    if (this.inflight) return this.schedule(300);
    const body = this.pending;
    if (body.content === undefined && body.title === undefined) return;
    this.pending = {};
    this.inflight = true;
    let res;
    try {
      res = await bridge.savePage(this.id, body.content ? { ...body, baseVersion: this.version } : body);
    } catch (err) {
      res = { error: String((err as Error)?.message ?? err) };
    } finally {
      this.inflight = false;
    }
    if ('saved' in res) {
      this.attempts = 0;
      if (body.content) {
        this.version = res.saved.version;
        this.base = body.content;
      }
      this.keep();
      if (!this.busy()) this.say({ kind: 'saved' });
      return;
    }
    if ('conflict' in res) {
      // Saved in the binder since: bring that in, then save the two together straight away. Once the card has
      // moved on there is nothing to bring it into, so the edits made here are saved over it.
      const theirs = res.conflict;
      const merged = this.closed ? null : this.hooks.merge(this.base, theirs);
      this.version = theirs.version;
      this.base = theirs.content;
      this.pending = { ...body, ...this.pending, ...(merged ? { content: merged } : {}) };
      this.keep();
      return this.schedule(0);
    }
    if (res.gone) {
      this.pending = {};
      this.keep();
      if (!this.closed) this.hooks.lost(res.error);
      this.closed = true;
      return;
    }
    // Not saved this time: keep the edits (newer ones win) and try again, waiting longer each time.
    this.pending = { ...body, ...this.pending };
    this.keep();
    this.attempts += 1;
    this.say(res.offline ? { kind: 'offline' } : { kind: 'error', message: res.error });
    this.schedule(Math.min(30000, 1000 * 2 ** this.attempts));
  }

  /** Brings in what was changed in the binder, when nothing here is waiting to be saved. */
  async refresh(): Promise<void> {
    if (this.closed || this.busy()) return;
    const from = this.version;
    const stale = () => this.closed || this.busy() || this.version !== from;
    const latest = await bridge.pageVersion(this.id);
    if (stale() || 'error' in latest) return;
    if (latest.version !== from) {
      const res = await bridge.openPage(this.id);
      if (stale() || 'error' in res) return;
      this.hooks.merge(this.base, res.page);
      this.version = res.page.version;
      this.base = res.page.content;
    }
    this.hooks.retitle(latest.title);
  }

  /**
   * Saves what is waiting, then lets go. It waits a few seconds at most, and not at all once a save has failed;
   * either way, the edits keep being retried in the background.
   */
  async close(): Promise<void> {
    await this.settle();
    this.closed = true;
  }

  /** Saves what is waiting now, waiting a few seconds at most, and not at all once a save has failed. */
  async settle(): Promise<void> {
    const until = Date.now() + 4000;
    while (this.busy() && Date.now() < until && this.attempts === 0 && !this.closed) {
      if (this.inflight) await sleep(50);
      else await this.flush();
      if (this.pending.content !== undefined || this.pending.title !== undefined) await sleep(50);
    }
  }
}
