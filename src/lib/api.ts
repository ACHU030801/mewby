import type { JSONContent } from '@tiptap/react';
import type { CanvasScene } from './canvas';
import type { Workbook } from './workbook';
import type { Reminder, ReminderPatch } from './reminders';
import type { Repeat } from './repeat';
import type { Declined, Habit, HabitPlan, HabitProfile, HabitSource } from './habits';
import type { ChatSummary, ChatTurn, SavedChat } from './chats';
import type { AwsProfile, ChatStep, ContextTools, FoundRepo, Source, SourceInput, SourcePatch } from './context';
import type { PageVersion, VersionSummary } from './history';

export type NodeKind = 'folder' | 'page' | 'canvas' | 'workbook';
export type TabColor = 'tomato' | 'marigold' | 'jade' | 'cobalt' | 'plum' | 'slate';

export interface TreeNode {
  id: string;
  parentId: string | null;
  kind: NodeKind;
  title: string;
  icon: string | null;
  color: TabColor | null;
  position: number;
  starred: boolean;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface FullNode extends TreeNode {
  /** A page's document; a canvas's content is its scene (see isCanvasScene), a workbook's its sheets (see isWorkbook). */
  content: JSONContent | null;
  fullWidth: boolean;
  wordCount: number;
  /** Changes whenever the content does. */
  version: string;
}

export interface SearchHit {
  id: string;
  title: string;
  icon: string | null;
  parentId: string | null;
  kind: NodeKind;
  snippet: string;
  updatedAt: number;
}

export class ApiError extends Error {
  status: number;
  /** The server's answer, when it sent one: a refused save (409) carries the page as it is now. */
  body: unknown;
  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: init.body && !(init.body instanceof Blob) ? { 'Content-Type': 'application/json', ...init.headers } : init.headers,
    });
  } catch {
    throw new ApiError('The notes server is not reachable. Is it running?', 0);
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let body: unknown;
    try {
      body = await res.json();
      const error = (body as { error?: unknown } | null)?.error;
      if (typeof error === 'string' && error) message = error;
    } catch {
      /* not JSON */
    }
    throw new ApiError(message, res.status, body);
  }
  return res.json() as Promise<T>;
}

type AskBody = { prompt: string; context?: string; task?: 'tidy' | 'chat' | 'diagram'; sources?: string[] };

/**
 * Asks Claude and hears the answer as it is written: `onText` gets each new piece, and the promise resolves with
 * the whole answer. The server sends one JSON object a line (see /api/ai/stream). In a chat with context sources,
 * `onStep` hears each thing Claude looks at.
 */
async function askStream(body: AskBody, onText: (text: string) => void, signal?: AbortSignal, onStep?: (step: ChatStep) => void): Promise<{ text: string }> {
  let res: Response;
  try {
    res = await fetch('/api/ai/stream', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ApiError('The notes server is not reachable. Is it running?', 0);
  }
  if (!res.ok || !res.body) {
    const error = await res
      .json()
      .then((b: { error?: unknown }) => (typeof b?.error === 'string' ? b.error : null))
      .catch(() => null);
    throw new ApiError(error ?? `Request failed (${res.status})`, res.status);
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '';
  const read = (line: string): string | null => {
    if (!line.trim()) return null;
    const event = JSON.parse(line) as { text?: string; done?: boolean; error?: string; status?: number; step?: ChatStep };
    if (event.error) throw new ApiError(event.error, event.status ?? 500);
    if (event.done) return event.text ?? '';
    if (event.text) onText(event.text);
    if (event.step) onStep?.(event.step);
    return null;
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    pending += value;
    let end: number;
    while ((end = pending.indexOf('\n')) >= 0) {
      const whole = read(pending.slice(0, end));
      pending = pending.slice(end + 1);
      if (whole !== null) return { text: whole };
    }
  }
  const whole = read(pending);
  if (whole !== null) return { text: whole };
  throw new ApiError('Claude stopped before finishing. Try again.', 502);
}

export const api = {
  tree: () => request<TreeNode[]>('/api/tree'),
  get: (id: string) => request<FullNode>(`/api/nodes/${id}`),
  version: (id: string) => request<{ version: string; title: string }>(`/api/nodes/${id}/version`),
  create: (body: {
    kind: NodeKind;
    parentId?: string | null;
    title?: string;
    icon?: string | null;
    color?: TabColor | null;
    content?: JSONContent | CanvasScene | Workbook;
    position?: number;
  }) => request<FullNode>('/api/nodes', { method: 'POST', body: JSON.stringify(body) }),
  update: (
    id: string,
    body: Partial<{
      title: string;
      icon: string | null;
      color: TabColor | null;
      content: JSONContent | CanvasScene | Workbook;
      starred: boolean;
      fullWidth: boolean;
      /** The version the content was edited from. A save from an older version is refused (409) with the newer page. */
      baseVersion: string;
      /** Saves over a newer version rather than being refused: a page closing has no chance to bring it in. */
      force: boolean;
      /** Keeps what the page says now in its history, whatever the time: 'restore' as an earlier version comes back. */
      keepBefore: true | 'restore';
    }>,
    opts: { keepalive?: boolean } = {},
  ) => request<FullNode>(`/api/nodes/${id}`, { method: 'PATCH', body: JSON.stringify(body), keepalive: opts.keepalive }),
  move: (id: string, parentId: string | null, position: number) =>
    request<FullNode>(`/api/nodes/${id}/move`, { method: 'POST', body: JSON.stringify({ parentId, position }) }),
  duplicate: (id: string) => request<FullNode>(`/api/nodes/${id}/duplicate`, { method: 'POST' }),
  /** A page's earlier versions, the latest first, without what they say. */
  versions: (id: string) => request<VersionSummary[]>(`/api/nodes/${id}/versions`),
  pageVersion: (id: string, version: string) => request<PageVersion>(`/api/nodes/${id}/versions/${encodeURIComponent(version)}`),
  trash: (id: string) => request<{ trashed: string[] }>(`/api/nodes/${id}`, { method: 'DELETE' }),
  restore: (id: string) => request<{ ok: true }>(`/api/nodes/${id}/restore`, { method: 'POST' }),
  deleteForever: (id: string) => request<{ ok: true }>(`/api/nodes/${id}?permanent=1`, { method: 'DELETE' }),
  listTrash: () => request<TreeNode[]>('/api/trash'),
  emptyTrash: () => request<{ ok: true }>('/api/trash', { method: 'DELETE' }),
  search: (q: string) => request<SearchHit[]>(`/api/search?q=${encodeURIComponent(q)}`),
  upload: (file: File) =>
    request<{ url: string }>('/api/uploads', { method: 'POST', body: file, headers: { 'Content-Type': file.type } }),
  /** Preferences shared with the quick note, such as the chosen companion. */
  settings: () => request<Record<string, string>>('/api/settings'),
  saveSettings: (body: Record<string, string>) => request<Record<string, string>>('/api/settings', { method: 'PUT', body: JSON.stringify(body) }),
  reminders: () => request<{ reminders: Reminder[]; stamp: string }>('/api/reminders'),
  addReminder: (body: { text: string; dueAt: number; repeat?: Repeat }) => request<Reminder>('/api/reminders', { method: 'POST', body: JSON.stringify(body) }),
  updateReminder: (id: string, patch: ReminderPatch) => request<Reminder>(`/api/reminders/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteReminder: (id: string) => request<{ ok: true }>(`/api/reminders/${encodeURIComponent(id)}`, { method: 'DELETE' }).then(() => undefined),
  /** Asks the Mewby app to show a quick note's reminder, which only it can reach. */
  revealReminder: (id: string) => request<{ ok: true }>(`/api/reminders/${encodeURIComponent(id)}/reveal`, { method: 'POST' }).then(() => undefined),
  /** Habits, what the page was told about your day (`saved` once it has been), the suggestions turned down, and
   *  whether the Mewby app is watching screen time. */
  habits: () =>
    request<{
      habits: Habit[];
      profile: HabitProfile;
      saved: boolean;
      declined: Declined[];
      screen: { known: boolean; activeSince: number | null };
      stamp: string;
    }>('/api/habits'),
  /** "Not for me" on a suggestion, or with `undo` taking it back; answers with the list. */
  declineHabit: (d: Declined, undo = false) =>
    request<{ declined: Declined[] }>('/api/habits/declined', { method: 'POST', body: JSON.stringify({ ...d, undo }) }).then((r) => r.declined),
  /** Suggestions for the profile (which is saved): Claude's, or Mewby's own with `ai: false` or when Claude can't. */
  suggestHabits: (body: { profile: HabitProfile; ai?: boolean }, signal?: AbortSignal) =>
    request<{ suggestions: HabitPlan[]; source: HabitSource; say: string; note?: string }>('/api/habits/suggest', { method: 'POST', body: JSON.stringify(body), signal }),
  addHabit: (plan: HabitPlan, source: HabitSource) => request<Habit>('/api/habits', { method: 'POST', body: JSON.stringify({ plan, source }) }),
  updateHabit: (id: string, body: { plan?: HabitPlan; enabled?: boolean }) =>
    request<Habit>(`/api/habits/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteHabit: (id: string) => request<{ ok: true }>(`/api/habits/${encodeURIComponent(id)}`, { method: 'DELETE' }).then(() => undefined),
  restoreHabit: (id: string) => request<Habit>(`/api/habits/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
  /** Done (or `undo` a Done), Later (in `minutes`, ten unless said) or Skip. */
  answerHabit: (id: string, answer: 'done' | 'later' | 'skip', body?: { undo?: boolean; minutes?: number }) =>
    request<Habit>(`/api/habits/${encodeURIComponent(id)}/${answer}`, { method: 'POST', body: JSON.stringify(body ?? {}) }),
  speech: () => request<{ ready: boolean; reason?: string; live?: boolean }>('/api/speech'),
  ai: () => request<{ ready: boolean; reason?: string }>('/api/ai'),
  ask: (body: AskBody, signal?: AbortSignal) => request<{ text: string }>('/api/ai', { method: 'POST', body: JSON.stringify(body), signal }),
  askStream,
  transcribe: (wav: ArrayBuffer) =>
    request<{ text: string; language: string | null }>('/api/transcribe', {
      method: 'POST',
      body: new Blob([wav], { type: 'audio/wav' }),
      headers: { 'Content-Type': 'audio/wav' },
    }),
  /** The recording so far, while still listening: rough words, or null when Whisper is busy. */
  transcribeDraft: (wav: ArrayBuffer) =>
    request<{ text: string; language: string | null } | null>('/api/transcribe?draft=1', {
      method: 'POST',
      body: new Blob([wav], { type: 'audio/wav' }),
      headers: { 'Content-Type': 'audio/wav' },
    }).then((r) => r?.text ?? null),
  chats: (pageId: string) => request<ChatSummary[]>(`/api/chats?page=${encodeURIComponent(pageId)}`),
  chat: (id: string) => request<SavedChat>(`/api/chats/${encodeURIComponent(id)}`),
  saveChat: (id: string, body: { pageId: string; turns: ChatTurn[]; sources?: string[] }) =>
    request<ChatSummary>(`/api/chats/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteChat: (id: string) => request<{ ok: true }>(`/api/chats/${encodeURIComponent(id)}`, { method: 'DELETE' }).then(() => undefined),
  /** The context sources Claude may read in a chat, and which kinds this Mac has the tools for. */
  context: () => request<{ sources: Source[]; tools: ContextTools }>('/api/context'),
  addSource: (input: SourceInput) => request<Source>('/api/context/sources', { method: 'POST', body: JSON.stringify(input) }),
  updateSource: (id: string, patch: SourcePatch) => request<Source>(`/api/context/sources/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  removeSource: (id: string) => request<{ ok: true }>(`/api/context/sources/${encodeURIComponent(id)}`, { method: 'DELETE' }).then(() => undefined),
  checkSource: (id: string) => request<Source>(`/api/context/sources/${encodeURIComponent(id)}/check`, { method: 'POST' }),
  /** Clones a repository again or fetches its latest; checks any other source again. */
  syncSource: (id: string) => request<Source>(`/api/context/sources/${encodeURIComponent(id)}/sync`, { method: 'POST' }),
  foundRepos: () => request<FoundRepo[]>('/api/context/found'),
  awsProfiles: () => request<AwsProfile[]>('/api/context/aws-profiles'),
  /** Opens the Mac's folder picker; null when it was cancelled. */
  chooseFolder: () => request<{ path: string | null }>('/api/context/choose-folder', { method: 'POST' }).then((r) => r.path),
};
