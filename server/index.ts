import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  DATA_DIR,
  UPLOAD_DIR,
  createNode,
  deleteForever,
  emptyTrash,
  getNode,
  getSettings,
  listTrash,
  listTree,
  moveNode,
  restoreNode,
  search,
  seedIfEmpty,
  setSetting,
  trashNode,
  updateNode,
} from './db.ts';
import { SpeechError, speechStatus, transcribe, warmSpeech } from './speech.ts';
import { AiError, aiStatus, askClaude } from './ai.ts';
import {
  askReveal,
  createReminder,
  deleteReminder,
  dueReminders,
  getReminder,
  listReminders,
  markNotified,
  openCount,
  stamp,
  syncNotes,
  syncPage,
  takeReveal,
  updateReminder,
  type ReminderPatch,
} from './reminders.ts';
import {
  createHabit,
  declineHabit,
  deleteHabit,
  doneHabit,
  getDeclined,
  getProfile,
  habitPulse,
  habitStamp,
  laterHabit,
  listHabits,
  readSuggestions,
  restoreHabit,
  saveProfile,
  screenState,
  skipHabit,
  suggestPrompt,
  undoDone,
  updateHabit,
} from './habits.ts';
import { fallbackSuggestions, readDeclined, readPlan, readProfile, type HabitPlan } from '../src/lib/habits.ts';
import { CHAT_ID, MAX_CHAT_BYTES, chatPage, deleteChat, getChat, listChats, readSources, readTurns, saveChat } from './chats.ts';
import {
  ContextError,
  SOURCE_ID,
  addSource,
  answerMcp,
  awsProfiles,
  checkSource,
  chooseFolder,
  contextGrant,
  contextTools,
  foundRepos,
  listSources,
  removeSource,
  setContextPort,
  syncSource,
  updateSource,
} from './context.ts';
import { getVersion, keepVersion, listVersions } from './history.ts';
import { renewChipIds, type Chip } from '../src/lib/reminderDoc.ts';
import { isRepeat } from '../src/lib/repeat.ts';

seedIfEmpty();

const app = express();
const PORT = Number(process.env.PORT ?? 3001);
setContextPort(PORT);
const isProd = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '20mb' }));

const COLORS = new Set(['tomato', 'marigold', 'jade', 'cobalt', 'plum', 'slate']);

/** A canvas and a workbook are leaves: nothing can be filed inside them. */
const holdsNothing = (kind: string) => kind === 'canvas' || kind === 'workbook';

function bad(res: Response, message: string, status = 400) {
  res.status(status).json({ error: message });
}

/** Reads a saved page's reminder chips. A save never fails over its reminders; they catch up on the next one. */
function readReminders(pageId: string) {
  try {
    syncPage(pageId);
  } catch (err) {
    console.warn(`Reminders on ${pageId}: ${(err as Error).message}`);
  }
}

// Lets the Mewby app tell its own binder server apart from anything else on the port.
app.get('/api/health', (_req, res) => {
  res.json({ app: 'tabs', ok: true });
});

app.get('/api/tree', (_req, res) => {
  res.json(listTree());
});

app.get('/api/nodes/:id', (req, res) => {
  const node = getNode(req.params.id);
  if (!node) return bad(res, 'That page no longer exists.', 404);
  if (node.deletedAt) return bad(res, 'This page is in Trash.', 410);
  res.json(node);
});

// A cheap check for an open page: has it changed somewhere else since this version?
app.get('/api/nodes/:id/version', (req, res) => {
  const node = getNode(req.params.id);
  if (!node) return bad(res, 'That page no longer exists.', 404);
  if (node.deletedAt) return bad(res, 'This page is in Trash.', 410);
  res.json({ version: node.version, title: node.title });
});

app.post('/api/nodes', (req, res) => {
  const { kind, parentId, title, icon, color, content, position } = req.body ?? {};
  if (kind !== 'folder' && kind !== 'page' && kind !== 'canvas' && kind !== 'workbook') return bad(res, 'kind must be "folder", "page", "canvas" or "workbook".');
  const parent = parentId ? getNode(parentId) : null;
  if (parentId && (!parent || parent.deletedAt)) return bad(res, 'The parent folder no longer exists.', 404);
  if (parent && holdsNothing(parent.kind)) return bad(res, `A ${parent.kind} can’t hold pages or folders.`);
  if (color != null && !COLORS.has(color)) return bad(res, 'Unknown folder colour.');
  const node = createNode({ kind, parentId, title, icon, color, content, position });
  if (node.kind === 'page' && content) readReminders(node.id);
  res.status(201).json(getNode(node.id));
});

app.patch('/api/nodes/:id', (req, res) => {
  const existing = getNode(req.params.id);
  if (!existing) return bad(res, 'That page no longer exists.', 404);
  const { title, icon, color, content, starred, fullWidth, baseVersion, force, keepBefore } = req.body ?? {};
  if (color != null && !COLORS.has(color)) return bad(res, 'Unknown folder colour.');
  // The page is open in more than one place (the binder and the quick note). A save made from an older copy is
  // refused with the newer one, so the editor can bring those changes in before saving again. `force` saves it
  // anyway: a page closing with edits has no chance to bring anything in.
  const seen = typeof baseVersion === 'string' && baseVersion === existing.version;
  if (content !== undefined && typeof baseVersion === 'string' && !seen && force !== true) {
    return res.status(409).json({ error: 'This page changed somewhere else.', node: existing });
  }
  // What the page said until now is kept as a version when it's worth one (see history.ts): always when this save
  // hasn't seen it, or asks (`keepBefore`: 'restore' as an earlier version comes back over it, true otherwise).
  if (content !== undefined && existing.kind === 'page') {
    try {
      keepVersion(existing, content, { unseen: !seen, asked: keepBefore === 'restore' ? 'restore' : keepBefore === true ? 'unseen' : null });
    } catch (err) {
      // A save never fails over its history.
      console.warn(`History of ${existing.id}: ${(err as Error).message}`);
    }
  }
  const node = updateNode(req.params.id, { title, icon, color, content, starred, fullWidth });
  if (node?.kind === 'page' && (content !== undefined || title !== undefined)) readReminders(node.id);
  res.json(node);
});

// Page history: what a page said before (see history.ts). The list comes without the versions' content.
app.get('/api/nodes/:id/versions', (req, res) => {
  if (!getNode(req.params.id)) return bad(res, 'That page no longer exists.', 404);
  res.json(listVersions(req.params.id));
});

app.get('/api/nodes/:id/versions/:version', (req, res) => {
  const version = getVersion(req.params.id, req.params.version);
  if (!version) return bad(res, 'That version is no longer kept.', 404);
  res.json(version);
});

app.post('/api/nodes/:id/move', (req, res) => {
  const { parentId = null, position } = req.body ?? {};
  if (typeof position !== 'number') return bad(res, 'position must be a number.');
  const parentKind = parentId ? getNode(parentId)?.kind : undefined;
  if (parentKind && holdsNothing(parentKind)) return bad(res, `A ${parentKind} can’t hold pages or folders.`);
  try {
    res.json(moveNode(req.params.id, parentId, position));
  } catch (err) {
    bad(res, (err as Error).message);
  }
});

app.post('/api/nodes/:id/duplicate', (req, res) => {
  const source = getNode(req.params.id);
  if (!source) return bad(res, 'That page no longer exists.', 404);
  const copy = createNode({
    kind: source.kind,
    parentId: source.parentId,
    title: `${source.title || 'Untitled'} (copy)`,
    icon: source.icon,
    color: source.color,
    // The copy's reminders are its own, starting afresh.
    content: renewChipIds(source.content, randomUUID),
    position: source.position + 0.5,
  });
  if (copy.kind === 'page') readReminders(copy.id);
  res.status(201).json(copy);
});

app.delete('/api/nodes/:id', (req, res) => {
  if (req.query.permanent === '1') {
    deleteForever(req.params.id);
    return res.json({ ok: true });
  }
  res.json({ trashed: trashNode(req.params.id) });
});

app.post('/api/nodes/:id/restore', (req, res) => {
  restoreNode(req.params.id);
  res.json({ ok: true });
});

app.get('/api/trash', (_req, res) => res.json(listTrash()));
app.delete('/api/trash', (_req, res) => {
  emptyTrash();
  res.json({ ok: true });
});

/* ---------------- reminders ---------------- */

const MIN_TIME = Date.UTC(2000, 0, 1);
const MAX_TIME = Date.UTC(2200, 0, 1);
const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= MIN_TIME && v <= MAX_TIME;

function readChips(value: unknown): Chip[] | null {
  if (!Array.isArray(value) || value.length > 500) return null;
  const out: Chip[] = [];
  for (const c of value) {
    if (!c || typeof c !== 'object') return null;
    const { id, at, repeat, text, checked } = c as Record<string, unknown>;
    if (typeof id !== 'string' || !/^[\w-]{1,64}$/.test(id) || !isTime(at) || !isRepeat(repeat)) return null;
    out.push({ id, at, repeat, text: typeof text === 'string' ? text.slice(0, 300) : '', checked: typeof checked === 'boolean' ? checked : null });
  }
  return out;
}

app.get('/api/reminders', (_req, res) => {
  res.json({ reminders: listReminders(), stamp: stamp() });
});

// The Mewby app's look every few seconds: what is due to alert, how many are overdue, and whether anything changed.
app.get('/api/reminders/pulse', (_req, res) => {
  res.json({ stamp: stamp(), open: openCount(), due: dueReminders(), reveal: takeReveal() });
});

app.post('/api/reminders', (req, res) => {
  const { text, dueAt, repeat = 'none' } = req.body ?? {};
  if (typeof text !== 'string' || !text.trim()) return bad(res, 'Say what to be reminded of.');
  if (!isTime(dueAt)) return bad(res, 'dueAt must be a time, in milliseconds.');
  if (!isRepeat(repeat)) return bad(res, 'Unknown repeat.');
  res.status(201).json(createReminder({ text: text.trim(), dueAt, repeat }));
});

app.patch('/api/reminders/:id', (req, res) => {
  const { text, dueAt, repeat, done, snoozeUntil } = req.body ?? {};
  const patch: ReminderPatch = {};
  if (text !== undefined) {
    if (typeof text !== 'string' || !text.trim()) return bad(res, 'Say what to be reminded of.');
    patch.text = text.trim();
  }
  if (dueAt !== undefined) {
    if (!isTime(dueAt)) return bad(res, 'dueAt must be a time, in milliseconds.');
    patch.dueAt = dueAt;
  }
  if (repeat !== undefined) {
    if (!isRepeat(repeat)) return bad(res, 'Unknown repeat.');
    patch.repeat = repeat;
  }
  if (done !== undefined) {
    if (typeof done !== 'boolean') return bad(res, 'done must be true or false.');
    patch.done = done;
  }
  if (snoozeUntil !== undefined) {
    if (snoozeUntil !== null && !isTime(snoozeUntil)) return bad(res, 'snoozeUntil must be a time, or null.');
    patch.snoozeUntil = snoozeUntil;
  }
  const out = updateReminder(req.params.id, patch);
  if (!out) return bad(res, 'That reminder is gone.', 404);
  res.json(out);
});

app.delete('/api/reminders/:id', (req, res) => {
  if (!deleteReminder(req.params.id)) return bad(res, 'That reminder is gone.', 404);
  res.json({ ok: true });
});

app.post('/api/reminders/:id/notified', (req, res) => {
  const { at } = req.body ?? {};
  if (!isTime(at)) return bad(res, 'at must be a time, in milliseconds.');
  markNotified(req.params.id, at);
  res.json({ ok: true });
});

// Opening a quick note's reminder from the binder: the app picks it up and shows the note.
app.post('/api/reminders/:id/reveal', (req, res) => {
  const r = getReminder(req.params.id);
  if (!r) return bad(res, 'That reminder is gone.', 404);
  askReveal(r.id);
  res.json({ ok: true });
});

// The quick note's notes and the chips in them, all at once. Answers with what to change in each note.
app.put('/api/reminders/notes', (req, res) => {
  const { notes } = req.body ?? {};
  if (!Array.isArray(notes) || notes.length > 200) return bad(res, 'notes must be a list.');
  const read: { id: string; title: string; chips: Chip[] }[] = [];
  for (const n of notes) {
    const chips = readChips(n?.chips);
    if (!n || typeof n.id !== 'string' || !/^[\w-]{1,64}$/.test(n.id) || !chips) return bad(res, 'Each note needs an id and its chips.');
    read.push({ id: n.id, title: typeof n.title === 'string' ? n.title.slice(0, 200) : '', chips });
  }
  const corrections = syncNotes(read);
  res.json({ corrections, stamp: stamp() });
});

app.get('/api/search', (req, res) => {
  res.json(search(String(req.query.q ?? '')));
});

const IMAGE_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
};

app.post('/api/uploads', express.raw({ type: 'image/*', limit: '25mb' }), (req, res) => {
  const type = (req.headers['content-type'] ?? '').split(';')[0];
  const ext = IMAGE_TYPES[type];
  if (!ext) return bad(res, 'Only PNG, JPEG, GIF, WebP, AVIF or SVG images can be uploaded.');
  if (!Buffer.isBuffer(req.body) || !req.body.length) return bad(res, 'The image was empty.');
  const name = `${randomUUID()}.${ext}`;
  writeFileSync(join(UPLOAD_DIR, name), req.body);
  res.status(201).json({ url: `/uploads/${name}` });
});

// Dictation: a recording in any language comes back as English text. Everything runs on this machine.
// Asking is how a dictation starts, so it also starts loading the model.
app.get('/api/speech', (_req, res) => {
  res.json(speechStatus());
  warmSpeech();
});

app.post('/api/transcribe', express.raw({ type: ['audio/wav', 'audio/wave', 'audio/x-wav'], limit: '25mb' }), async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) return bad(res, 'The recording was empty.');
  try {
    // ?draft=1: the recording so far, while someone is still speaking; null when Whisper is busy with another.
    res.json(req.query.draft ? await transcribe(req.body, { draft: true }) : await transcribe(req.body));
  } catch (err) {
    bad(res, (err as Error).message, err instanceof SpeechError ? err.status : 500);
  }
});

// Ask Claude: a request goes to the Claude CLI on this Mac (see ai.ts). Only this machine's own pages may ask:
// each request spends the person's Claude usage, so a website open in the browser must not be able to.
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const fromThisMac = (req: Request) => {
  const origin = req.get('origin');
  if (origin && origin !== 'null' && !LOCAL.test(origin.replace(/^https?:\/\//, ''))) return false;
  return LOCAL.test(req.get('host') ?? '');
};

// Preferences the binder and the quick note share, each with a test its value must pass: the companion in the sidebar
// and the bubble (an id from floating/avatars.tsx; a window that doesn't know an id shows Mewby), and the names
// given to companions, as JSON from id to name (one without a name goes by its own). Only this Mac's own pages and
// the app may change them.
const COMPANION_ID = /^[a-z][a-z-]{0,23}$/;
/** A companion's name: 1 to 24 characters on one line, nothing that reads as markup (it goes to Claude in the chat). */
const COMPANION_NAME = /^[^\u0000-\u001f\u007f<>]{1,24}$/u;
const SETTINGS: Record<string, (value: string) => boolean> = {
  companion: (value) => COMPANION_ID.test(value),
  names: (value) => {
    let names: unknown;
    try {
      names = JSON.parse(value);
    } catch {
      return false;
    }
    if (!names || typeof names !== 'object' || Array.isArray(names)) return false;
    const entries = Object.entries(names);
    return (
      entries.length <= 60 &&
      entries.every(([id, name]) => COMPANION_ID.test(id) && typeof name === 'string' && name === name.trim() && COMPANION_NAME.test(name))
    );
  },
};

app.get('/api/settings', (_req, res) => {
  res.json(getSettings());
});

app.put('/api/settings', (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Settings can only be changed from this Mac.', 403);
  const changes = Object.entries((req.body ?? {}) as Record<string, unknown>);
  if (!changes.length) return bad(res, 'Nothing to change.');
  for (const [key, value] of changes) {
    if (!Object.hasOwn(SETTINGS, key)) return bad(res, `There is no setting called “${key}”.`);
    if (typeof value !== 'string' || !SETTINGS[key](value)) return bad(res, `That isn’t a value “${key}” can take.`);
  }
  for (const [key, value] of changes) setSetting(key, value as string);
  res.json(getSettings());
});

app.get('/api/ai', (_req, res) => {
  res.json(aiStatus());
});

/** A request to Claude, checked: from a page on this Mac, with something to ask, and not too much of it. */
function readAsk(req: Request, res: Response) {
  if (!fromThisMac(req)) return void bad(res, 'Not allowed.', 403);
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  const context = typeof req.body?.context === 'string' ? req.body.context : '';
  const asked = req.body?.task;
  const task: 'write' | 'tidy' | 'chat' | 'diagram' | 'mewby' = asked === 'tidy' || asked === 'chat' || asked === 'diagram' || asked === 'mewby' ? asked : 'write';
  if (task === 'tidy' ? !context.trim() : !prompt) return void bad(res, task === 'tidy' ? 'There’s nothing to tidy.' : 'Ask Claude something first.');
  if (prompt.length + context.length > 200_000)
    return void bad(res, task === 'chat' || task === 'diagram' ? 'This page is too long to send to Claude in one go.' : 'That’s too much text to send at once. Select less and try again.');
  // A chat may look things up in the context sources attached to it (see context.ts).
  const attached = req.body?.sources;
  if (attached !== undefined && (task !== 'chat' || !Array.isArray(attached) || attached.length > 12 || attached.some((s) => typeof s !== 'string' || !SOURCE_ID.test(s))))
    return void bad(res, 'sources should be a list of up to 12 source ids, for a chat.');
  const sources = Array.isArray(attached) && attached.length ? [...new Set(attached as string[])] : undefined;
  return { prompt, context, task, sources };
}

/** Closing the request (Stop, or the page going away) stops the CLI too. */
function stopOnClose(res: Response) {
  const stop = new AbortController();
  res.on('close', () => !res.writableFinished && stop.abort());
  return stop;
}

app.post('/api/ai', async (req, res) => {
  const ask = readAsk(req, res);
  if (!ask) return;
  const stop = stopOnClose(res);
  try {
    res.json(await askClaude(ask, stop.signal));
  } catch (err) {
    if (stop.signal.aborted) return;
    bad(res, (err as Error).message, err instanceof AiError ? err.status : 500);
  }
});

// The same, with the answer as it is written: one JSON object a line, {"text"} for each piece, then {"done", "text"}
// with the whole answer, or {"error"} (the status is already sent by then).
app.post('/api/ai/stream', async (req, res) => {
  const ask = readAsk(req, res);
  if (!ask) return;
  const stop = stopOnClose(res);
  res.status(200).set({ 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.flushHeaders();
  const line = (value: object) => res.write(`${JSON.stringify(value)}\n`);
  try {
    // {"step"}: something Claude looked at in the chat's sources, as it does.
    const answer = await askClaude(ask, stop.signal, (text) => line({ text }), (step) => line({ step }));
    line({ done: true, text: answer.text });
  } catch (err) {
    if (!stop.signal.aborted) line({ error: (err as Error).message, status: err instanceof AiError ? err.status : 500 });
  }
  res.end();
});

/* ---------------- chats ---------------- */

// Saved conversations with Claude about a page (see chats.ts). They hold what was said, so only this Mac's own
// pages and the app may read or change them.
app.get('/api/chats', (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  const page = typeof req.query.page === 'string' ? req.query.page : '';
  if (!page) return bad(res, 'Which page’s chats? Add ?page=.');
  res.json(listChats(page));
});

app.get('/api/chats/:id', (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  const chat = getChat(req.params.id);
  if (!chat) return bad(res, 'That chat was deleted.', 404);
  res.json(chat);
});

app.put('/api/chats/:id', (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  const { id } = req.params;
  if (!CHAT_ID.test(id)) return bad(res, 'That isn’t a chat id.');
  const pageId = req.body?.pageId;
  const page = typeof pageId === 'string' ? getNode(pageId) : null;
  if (!page || page.kind !== 'page') return bad(res, 'That page no longer exists.', 404);
  const owner = chatPage(id);
  if (owner && owner !== page.id) return bad(res, 'That chat belongs to another page.', 409);
  const turns = readTurns(req.body?.turns);
  if (!turns) return bad(res, 'A chat needs what was said in it.');
  const sources = req.body?.sources === undefined ? null : readSources(req.body.sources);
  if (req.body?.sources !== undefined && !sources) return bad(res, 'sources should be a list of source ids.');
  const json = JSON.stringify(turns);
  if (json.length > MAX_CHAT_BYTES) return bad(res, 'This chat is too long to save. Start a new chat to keep going.', 413);
  res.json(saveChat(id, page.id, turns, json, sources));
});

app.delete('/api/chats/:id', (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  deleteChat(req.params.id);
  res.json({ ok: true });
});

/* ---------------- context ---------------- */

// The sources Claude may read in a chat (see context.ts). They hold where your work is and how to reach it, so only
// this Mac's own pages may see or change them. Secrets go in and are never sent back out.
const contextError = (res: Response, err: unknown) => bad(res, (err as Error).message, err instanceof ContextError ? err.status : 500);
const onlyHere = (req: Request, res: Response) => (fromThisMac(req) ? true : (bad(res, 'Not allowed.', 403), false));

app.get('/api/context', (req, res) => {
  if (!onlyHere(req, res)) return;
  res.json({ sources: listSources(), tools: contextTools() });
});

app.post('/api/context/sources', async (req, res) => {
  if (!onlyHere(req, res)) return;
  try {
    res.status(201).json(await addSource(req.body));
  } catch (err) {
    contextError(res, err);
  }
});

app.patch('/api/context/sources/:id', async (req, res) => {
  if (!onlyHere(req, res)) return;
  try {
    res.json(await updateSource(req.params.id, req.body));
  } catch (err) {
    contextError(res, err);
  }
});

app.delete('/api/context/sources/:id', (req, res) => {
  if (!onlyHere(req, res)) return;
  removeSource(req.params.id);
  res.json({ ok: true });
});

// Check: look again (the folder is there, AWS and MongoDB answer). Sync: clone a repository again, or update it.
app.post('/api/context/sources/:id/check', async (req, res) => {
  if (!onlyHere(req, res)) return;
  try {
    res.json(await checkSource(req.params.id));
  } catch (err) {
    contextError(res, err);
  }
});

app.post('/api/context/sources/:id/sync', async (req, res) => {
  if (!onlyHere(req, res)) return;
  try {
    res.json(await syncSource(req.params.id));
  } catch (err) {
    contextError(res, err);
  }
});

app.get('/api/context/found', async (req, res) => {
  if (!onlyHere(req, res)) return;
  try {
    res.json(await foundRepos());
  } catch (err) {
    contextError(res, err);
  }
});

app.get('/api/context/aws-profiles', (req, res) => {
  if (!onlyHere(req, res)) return;
  res.json(awsProfiles());
});

app.post('/api/context/choose-folder', async (req, res) => {
  if (!onlyHere(req, res)) return;
  try {
    res.json({ path: await chooseFolder() });
  } catch (err) {
    contextError(res, err);
  }
});

// The Claude CLI's way in to a chat's sources, while it answers: MCP over HTTP (JSON answers, no event stream),
// opened by the token that answer was given. Nothing else on this Mac has that token.
app.post('/mcp/context', async (req, res) => {
  // The CLI sends no Origin; a page in a browser always does (a sandboxed one says null), so any Origin is turned away.
  if (req.get('origin') !== undefined || !fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  const grant = contextGrant(req.get('authorization'));
  if (!grant) return bad(res, 'Not allowed.', 401);
  try {
    const reply = await answerMcp(grant, req.body);
    if (reply === null) return void res.status(202).end();
    res.json(reply);
  } catch (err) {
    bad(res, (err as Error).message, 500);
  }
});
app.all('/mcp/context', (_req, res) => {
  res.status(405).set('Allow', 'POST').end();
});

/* ---------------- habits ---------------- */

// The Habits page and the quick note read the lot; only this Mac's own pages and the app may change anything.
app.get('/api/habits', (_req, res) => {
  res.json({ habits: listHabits(), ...getProfile(), declined: getDeclined(), screen: screenState(), stamp: habitStamp() });
});

// The Mewby app's look every few seconds: whether the person is at the Mac (and since when), answered with the
// habits to nudge for now.
app.post('/api/habits/pulse', (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  const { activeSince = null, active } = req.body ?? {};
  if (activeSince !== null && !isTime(activeSince)) return bad(res, 'activeSince must be a time, or null.');
  if (typeof active !== 'boolean') return bad(res, 'active must be true or false.');
  res.json({ nudge: habitPulse({ activeSince, active }), stamp: habitStamp() });
});

app.put('/api/habits/profile', (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  res.json(saveProfile(readProfile(req.body)));
});

// "Not for me" on a suggestion: { kind, title }, or with undo: true to take it back.
app.post('/api/habits/declined', (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  const d = readDeclined(req.body);
  if (!d) return bad(res, 'Which suggestion? Send its kind and name.');
  res.json({ declined: declineHabit(d, req.body?.undo === true) });
});

app.post('/api/habits', (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  const plan = readPlan(req.body?.plan, getProfile().profile);
  if (!plan) return bad(res, 'A habit needs a name and a schedule.');
  const asked = req.body?.source;
  res.status(201).json(createHabit(plan, asked === 'ai' || asked === 'mewby' ? asked : 'you'));
});

app.patch('/api/habits/:id', (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  const { plan, enabled } = req.body ?? {};
  const input: { plan?: HabitPlan; enabled?: boolean } = {};
  if (plan !== undefined) {
    const read = readPlan(plan, getProfile().profile);
    if (!read) return bad(res, 'A habit needs a name and a schedule.');
    input.plan = read;
  }
  if (enabled !== undefined) {
    if (typeof enabled !== 'boolean') return bad(res, 'enabled must be true or false.');
    input.enabled = enabled;
  }
  const out = updateHabit(req.params.id, input);
  if (!out) return bad(res, 'That habit is gone.', 404);
  res.json(out);
});

app.delete('/api/habits/:id', (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  if (!deleteHabit(req.params.id)) return bad(res, 'That habit is gone.', 404);
  res.json({ ok: true });
});

app.post('/api/habits/:id/restore', (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  const out = restoreHabit(req.params.id);
  if (!out) return bad(res, 'That habit is gone.', 404);
  res.json(out);
});

// Done, Later and Skip: from the Habits page, the quick note's companion or a notification. {"undo": true} takes
// back a Done.
app.post('/api/habits/:id/:answer', (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  const { id, answer } = req.params;
  if (answer !== 'done' && answer !== 'later' && answer !== 'skip') return bad(res, 'Not found.', 404);
  let out;
  if (answer === 'done') out = req.body?.undo === true ? undoDone(id) : doneHabit(id);
  else if (answer === 'skip') out = skipHabit(id);
  else {
    const minutes = req.body?.minutes ?? 10;
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) return bad(res, 'minutes must be from 1 to 240.');
    out = laterHabit(id, minutes);
  }
  if (!out) return bad(res, 'That habit is gone.', 404);
  res.json(out);
});

// Suggestions: Claude's when it's set up and asked for (only the profile and the habits already kept go to it),
// otherwise Mewby's own. Claude failing falls back to Mewby's, with a word on why.
app.post('/api/habits/suggest', async (req, res) => {
  if (!fromThisMac(req)) return bad(res, 'Not allowed.', 403);
  const profile = saveProfile(readProfile(req.body?.profile));
  const have = listHabits();
  const declined = getDeclined();
  // Mewby's own picks skip kinds already kept or turned down.
  const own = () => fallbackSuggestions(profile, [...have.map((h) => h.kind), ...declined.map((d) => d.kind)]);
  if (req.body?.ai === false) return res.json({ suggestions: own(), source: 'mewby', say: '' });
  const status = aiStatus();
  if (!status.ready) return res.json({ suggestions: own(), source: 'mewby', say: '', note: 'Claude isn’t set up on this Mac, so these are Mewby’s own picks.' });
  const stop = stopOnClose(res);
  try {
    const answer = await askClaude({ prompt: suggestPrompt(profile, have, declined), task: 'habits' }, stop.signal);
    const read = readSuggestions(answer.text, profile, have, declined);
    if (!read.suggestions.length) throw new Error('Claude’s answer had no habits in it.');
    res.json({ ...read, source: 'ai' });
  } catch (err) {
    if (stop.signal.aborted) return;
    const why = (err as Error).message.replace(/\.?$/, '.');
    res.json({ suggestions: own(), source: 'mewby', say: '', note: `${why} These are Mewby’s own picks instead.` });
  }
});

app.use(
  '/uploads',
  express.static(UPLOAD_DIR, {
    maxAge: '1y',
    immutable: true,
    setHeaders: (res) => res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'"),
  }),
);

// Serve the built binder whenever a build exists, so links from the floating notes window always open it.
const dist = process.env.TABS_DIST ?? join(process.cwd(), 'dist');
const hasBuild = existsSync(join(dist, 'index.html'));
if (hasBuild) {
  app.use(express.static(dist));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(join(dist, 'index.html')));
}

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the notes server. Your last change may not be saved.' });
});

// Inside the Mewby Mac app this server runs as a utility process and reports back to the app over parentPort.
const parent = (process as NodeJS.Process & { parentPort?: { postMessage(message: unknown): void } }).parentPort;

app.listen(PORT, '127.0.0.1', (err?: Error) => {
  if (err) {
    const code = (err as NodeJS.ErrnoException).code ?? 'UNKNOWN';
    parent?.postMessage({ type: 'error', code, message: err.message });
    console.error(`Notes server could not start on 127.0.0.1:${PORT}: ${err.message}`);
    process.exit(1);
  }
  parent?.postMessage({ type: 'ready', port: PORT });
  const note = isProd ? '' : hasBuild ? ' (API plus the last build; for live editing open the Vite URL)' : ' (API only; open the Vite URL)';
  console.log(`Notes server ready on http://127.0.0.1:${PORT}${note}. Data: ${DATA_DIR}`);
});
