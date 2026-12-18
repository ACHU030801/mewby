import type { JSONContent } from '@tiptap/react';
import { api } from './api';
import type { ChatStep } from './context';

/** One thing said in a chat with Claude about a page or note (see ChatPanel). */
export interface ChatTurn {
  id: string;
  who: 'you' | 'claude';
  /** What was said. Claude's as Markdown with placeholders written out, ready to be sent back as the conversation. */
  text: string;
  /** Claude's answer as the note's own blocks (lists, chips, tables), to show and to insert. */
  nodes?: JSONContent[];
  error?: boolean;
  /** Not a failure: an answer that didn't come because you moved on. */
  quiet?: boolean;
  /** Stopped while Claude was still writing: what it had written so far. */
  stopped?: boolean;
  /** What Claude looked at in the chat's sources while answering. */
  steps?: ChatStep[];
}

/** A saved chat as the history lists it: named by its first question. */
export interface ChatSummary {
  id: string;
  pageId: string;
  title: string;
  /** How many questions were asked in it. */
  questions: number;
  /** The context sources attached to it (ids). */
  sources?: string[];
  createdAt: number;
  updatedAt: number;
}

export interface SavedChat extends ChatSummary {
  turns: ChatTurn[];
}

/** Where a surface keeps its chats. The binder keeps them with each page, on the notes server. */
export interface ChatHistory {
  list(pageId: string): Promise<ChatSummary[]>;
  load(id: string): Promise<SavedChat>;
  /** `sources`: the context sources attached to it, where the window can attach them. */
  save(id: string, pageId: string, turns: ChatTurn[], sources?: string[]): Promise<ChatSummary>;
  remove(id: string): Promise<void>;
}

export const binderChats: ChatHistory = {
  list: (pageId) => api.chats(pageId),
  load: (id) => api.chat(id),
  save: (id, pageId, turns, sources) => api.saveChat(id, { pageId, turns, sources }),
  remove: (id) => api.deleteChat(id),
};

/**
 * What of a conversation is worth keeping: what was said and answered. A failed answer isn't part of it, nor is a
 * last question still waiting for its answer.
 */
export function keepable(turns: ChatTurn[]): ChatTurn[] {
  const kept = turns
    .filter((t) => !t.error)
    .map(({ id, who, text, nodes, stopped, steps }) => ({ id, who, text, ...(nodes ? { nodes } : {}), ...(stopped ? { stopped } : {}), ...(steps?.length ? { steps } : {}) }));
  if (kept.at(-1)?.who === 'you') kept.pop();
  return kept;
}

/** When a chat was last added to: the time today, "Yesterday", the weekday this week, then the date. */
export function chatWhen(ts: number, now = Date.now()): string {
  const at = new Date(ts);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const days = Math.round((today.getTime() - new Date(at).setHours(0, 0, 0, 0)) / 86_400_000);
  const time = at.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (days <= 0) return time;
  if (days === 1) return 'Yesterday';
  if (days < 7) return at.toLocaleDateString(undefined, { weekday: 'long' });
  return at.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(at.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}) });
}
