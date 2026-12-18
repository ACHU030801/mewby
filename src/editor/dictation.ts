import { NodeSelection } from '@tiptap/pm/state';
import type { Editor } from '@tiptap/react';
import { useSyncExternalStore } from 'react';
import { clearDictationDraft, dictationDraftRange, startDictationDraft, updateDictationDraft } from './extensions/DictationDraft';

/**
 * Dictation, shared by the binder and the quick note: speak in any language and the note gets English text.
 * This file records and hands over a 16 kHz mono WAV; each surface says how to turn that into text (the
 * binder asks its server, the quick note goes through the desktop app) and how to show the outcome.
 *
 * While someone speaks, the recording so far is written down roughly every second as a draft and shown in grey
 * where the words will go (extensions/DictationDraft.ts), so it's plain what has been understood. The finished
 * recording is then written down whole, which is better than the drafts, and replaces them.
 */

export interface Transcript {
  text: string;
  /** The language it was spoken in ("fr"), when the model could tell. */
  language: string | null;
}

export type DictationOutcome =
  | { kind: 'done'; transcript: Transcript }
  | { kind: 'empty' }
  | { kind: 'error'; message: string };

export interface DictationService {
  /** Why dictation can't run right now (not set up, server not running), or null when it can. */
  check(): Promise<string | null>;
  transcribe(wav: ArrayBuffer): Promise<Transcript>;
  /** Writes the recording so far down roughly, while still listening; null when skipped. Throws if it can't. */
  draft?(wav: ArrayBuffer): Promise<string | null>;
  report(outcome: DictationOutcome): void;
  /** What to say when the microphone is blocked: where to allow it differs between the app and a browser. */
  micBlocked: string;
}

export type DictationPhase = 'idle' | 'starting' | 'listening' | 'working';

export interface DictationState {
  phase: DictationPhase;
  /** When listening started (ms), for the running time. */
  since: number;
  /** Whether this editor surface can write speech down at all. */
  available: boolean;
}

const MAX_SECONDS = 5 * 60;
const RATE = 16000;
/** How often a draft is written while listening, at most. */
const DRAFT_EVERY = 900;
/** Drafts look at no more than this much of the recording; earlier words keep what the last draft made of them. */
const DRAFT_WINDOW = 20;
/** Loud enough to count as someone speaking, on the level meter's scale. */
const SPEAKING = 0.06;

let service: DictationService | null = null;
let state: DictationState = { phase: 'idle', since: 0, available: false };
const listeners = new Set<() => void>();
const levelListeners = new Set<(level: number) => void>();

function set(next: Partial<DictationState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useDictation = () => useSyncExternalStore(subscribe, () => state);
export const dictationAvailable = () => state.available;
export const dictationPhase = () => state.phase;

/** Where a dictation was just written, so the surface can offer to tidy it. */
export type Dictated = { editor: Editor; from: number; to: number };
const dictatedListeners = new Set<(written: Dictated) => void>();
export function onDictated(fn: (written: Dictated) => void) {
  dictatedListeners.add(fn);
  return () => void dictatedListeners.delete(fn);
}

/** The microphone's loudness (0 to 1), about 60 times a second while listening. Kept out of React state. */
export function onDictationLevel(fn: (level: number) => void) {
  levelListeners.add(fn);
  return () => void levelListeners.delete(fn);
}

/** Each editor surface provides its way of writing speech down; returns a function that takes it back. */
export function provideDictation(next: DictationService) {
  service = next;
  set({ available: true });
  return () => {
    if (service !== next) return;
    cancelDictation();
    service = null;
    set({ available: false });
  };
}

/* ---------------- a recording ---------------- */

interface Session {
  editor: Editor;
  stream: MediaStream;
  recorder: MediaRecorder;
  chunks: Blob[];
  audio: AudioContext;
  frame: number;
  limit: ReturnType<typeof setTimeout>;
  onKey: (e: KeyboardEvent) => void;
  /** Something was said since the last draft. */
  heard: boolean;
  /** Drafts: the words before the window, where the window starts (seconds), and the last draft of the window. */
  settled: string;
  windowFrom: number;
  lastDraft: { text: string; until: number } | null;
}

let session: Session | null = null;

/** Starts listening, or, while listening, stops and writes down what was said. */
export function toggleDictation(editor: Editor) {
  if (state.phase === 'listening') return finishDictation();
  if (state.phase === 'idle') return startDictation(editor);
}

async function startDictation(editor: Editor) {
  const svc = service;
  if (!svc) return;
  set({ phase: 'starting' });
  const problem = await svc.check().catch((err: Error) => err.message);
  if (problem) {
    set({ phase: 'idle' });
    return svc.report({ kind: 'error', message: problem });
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (err) {
    set({ phase: 'idle' });
    const name = (err as DOMException).name;
    const message =
      name === 'NotAllowedError' || name === 'SecurityError'
        ? svc.micBlocked
        : name === 'NotFoundError' || name === 'OverconstrainedError'
          ? 'No microphone was found. Connect one, then try again.'
          : `The microphone could not start: ${(err as Error).message}`;
    return svc.report({ kind: 'error', message });
  }

  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  recorder.start(250);

  // A level meter, so it's plain the microphone is hearing something.
  const audio = new AudioContext();
  const analyser = audio.createAnalyser();
  analyser.fftSize = 1024;
  audio.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  let level = 0;
  const tick = () => {
    analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const s of samples) sum += s * s;
    const loud = Math.min(1, Math.sqrt(sum / samples.length) * 5);
    level = loud > level ? loud : level * 0.85 + loud * 0.15;
    levelListeners.forEach((fn) => fn(level));
    if (session && loud > SPEAKING) session.heard = true;
    if (session) session.frame = requestAnimationFrame(tick);
  };

  // Esc while listening throws the recording away (and doesn't close anything else).
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    cancelDictation();
  };
  window.addEventListener('keydown', onKey, true);

  session = {
    editor,
    stream,
    recorder,
    chunks,
    audio,
    frame: requestAnimationFrame(tick),
    limit: setTimeout(() => finishDictation(), MAX_SECONDS * 1000),
    onKey,
    heard: false,
    settled: '',
    windowFrom: 0,
    lastDraft: null,
  };
  set({ phase: 'listening', since: Date.now() });
  startDictationDraft(editor);
  if (svc.draft) void drafts(session, svc.draft);
}

const join = (a: string, b: string) => (a && b ? `${a} ${b}` : a || b);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Writes the recording so far down every second or so while it goes on, and shows it. Only what was said lately is
 * sent each time (the last 20 seconds or so), so a long dictation stays as quick as a short one. Best effort: if a
 * draft can't be written, the drafts stop and the finished recording is written down as usual.
 */
async function drafts(s: Session, draft: (wav: ArrayBuffer) => Promise<string | null>) {
  while (session === s) {
    const started = Date.now();
    if (s.heard) {
      s.heard = false;
      try {
        const decoded = await decode(new Blob(s.chunks, { type: s.recorder.mimeType }));
        if (session !== s) return;
        if (decoded && s.lastDraft && decoded.duration - s.windowFrom > DRAFT_WINDOW) {
          s.settled = join(s.settled, s.lastDraft.text);
          s.windowFrom = s.lastDraft.until;
          s.lastDraft = null;
        }
        const wav = decoded && decoded.duration - s.windowFrom >= 0.5 ? await encode(decoded, s.windowFrom) : null;
        const text = wav && session === s ? await draft(wav) : null;
        if (session !== s) return;
        if (text !== null && decoded) {
          s.lastDraft = { text, until: decoded.duration };
          updateDictationDraft(s.editor, { text: join(s.settled, text) });
        }
      } catch {
        return;
      }
    }
    await wait(Math.max(150, DRAFT_EVERY - (Date.now() - started)));
  }
}

/** Stops the microphone; returns what was recorded. */
async function stop(s: Session): Promise<Blob> {
  window.removeEventListener('keydown', s.onKey, true);
  clearTimeout(s.limit);
  cancelAnimationFrame(s.frame);
  levelListeners.forEach((fn) => fn(0));
  const stopped = new Promise<void>((resolve) => {
    s.recorder.onstop = () => resolve();
  });
  if (s.recorder.state !== 'inactive') s.recorder.stop();
  await stopped;
  s.stream.getTracks().forEach((t) => t.stop());
  s.audio.close().catch(() => undefined);
  return new Blob(s.chunks, { type: s.recorder.mimeType });
}

/** Stops listening and throws the recording away. */
export function cancelDictation() {
  const s = session;
  if (!s) return;
  session = null;
  set({ phase: 'idle' });
  clearDictationDraft(s.editor);
  void stop(s);
}

/** Stops listening and writes down what was said, in English, where the cursor is. */
export async function finishDictation() {
  const s = session;
  const svc = service;
  if (!s || !svc) return;
  session = null;
  set({ phase: 'working' });
  updateDictationDraft(s.editor, { phase: 'working' });
  try {
    const recording = await stop(s);
    const decoded = await decode(recording);
    const wav = decoded && decoded.duration >= 0.3 ? await encode(decoded, 0) : null;
    if (!wav) return svc.report({ kind: 'empty' });
    const transcript = await svc.transcribe(wav);
    if (!transcript.text) return svc.report({ kind: 'empty' });
    const at = dictationDraftRange(s.editor);
    clearDictationDraft(s.editor);
    const written = s.editor.isDestroyed ? null : write(s.editor, transcript.text, at);
    svc.report({ kind: 'done', transcript });
    if (written) dictatedListeners.forEach((fn) => fn({ editor: s.editor, ...written }));
  } catch (err) {
    svc.report({ kind: 'error', message: (err as Error).message });
  } finally {
    clearDictationDraft(s.editor);
    set({ phase: 'idle' });
  }
}

/**
 * Puts the text where the dictation started (`at`, which followed any changes to the page meanwhile), or at the
 * cursor, with a space before it when it follows a word; after a selected block, never over it. Returns where the
 * words went (the space before them left out), or null if they didn't land as written.
 */
function write(editor: Editor, text: string, at: { from: number; to: number } | null): { from: number; to: number } | null {
  // Where the grey words were, unless the cursor is still on what was selected when it started.
  if (at && (editor.state.selection.from !== at.from || editor.state.selection.to !== at.to)) editor.commands.setTextSelection(at.to);
  const { selection, doc } = editor.state;
  if (selection instanceof NodeSelection) {
    editor.chain().focus().insertContentAt(selection.to, { type: 'paragraph', content: [{ type: 'text', text }] }).run();
  } else {
    const before = doc.textBetween(Math.max(selection.from - 1, selection.$from.start()), selection.from);
    const lead = before && !/\s/.test(before) ? ' ' : '';
    editor.chain().focus().insertContent({ type: 'text', text: lead + text }).run();
  }
  // Either way the cursor ends just after the words.
  const to = editor.state.selection.from;
  const from = to - text.length;
  return from >= 0 && editor.state.doc.textBetween(from, to) === text ? { from, to } : null;
}

/* ---------------- audio: whatever the browser recorded, as 16 kHz mono 16-bit WAV ---------------- */

/** The recording so far (or whole), as audio. A recording still going decodes up to its last whole piece. */
async function decode(recording: Blob): Promise<AudioBuffer | null> {
  if (!recording.size) return null;
  const decoder = new AudioContext();
  try {
    return await decoder.decodeAudioData(await recording.arrayBuffer());
  } finally {
    decoder.close().catch(() => undefined);
  }
}

/** The audio from `from` seconds on, as 16 kHz mono WAV. */
async function encode(decoded: AudioBuffer, from: number): Promise<ArrayBuffer> {
  const duration = Math.max(0, decoded.duration - from);
  const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(duration * RATE)), RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start(0, from);
  const pcm = (await offline.startRendering()).getChannelData(0);

  const wav = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const ascii = (at: number, s: string) => [...s].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)));
  ascii(0, 'RIFF');
  wav.setUint32(4, 36 + pcm.length * 2, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  wav.setUint32(16, 16, true); // fmt chunk size
  wav.setUint16(20, 1, true); // PCM
  wav.setUint16(22, 1, true); // mono
  wav.setUint32(24, RATE, true);
  wav.setUint32(28, RATE * 2, true); // bytes per second
  wav.setUint16(32, 2, true); // bytes per frame
  wav.setUint16(34, 16, true); // bits per sample
  ascii(36, 'data');
  wav.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    wav.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return wav.buffer;
}

/** "fr" → "French", for saying what language was heard. */
export function languageName(code: string | null): string | null {
  if (!code) return null;
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? null;
  } catch {
    return null;
  }
}
