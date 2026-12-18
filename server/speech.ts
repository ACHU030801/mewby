// Speech to English text, entirely on this Mac: whisper.cpp running a Whisper model. Whatever language is
// spoken, the note gets English. `npm run speech:setup` builds whisper.cpp and downloads the models.
//
// While someone dictates, the recording so far comes in every second or so as a draft, and the words go back to be
// shown in grey as they speak. For that the model stays loaded in whisper.cpp's own server (the engine, below),
// started when a dictation begins and stopped after a while unused. Without it (an older setup), the command-line
// program writes each finished recording down as before, and there are no drafts.

import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { appFolder } from './appFolder.ts';

/** The models, with their checksums, as published by the whisper.cpp project on Hugging Face. */
export const SPEECH_MODELS = {
  // Whisper "medium", quantised: good at turning most languages into English, and quick on Apple silicon.
  whisper: {
    file: 'ggml-medium-q5_0.bin',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium-q5_0.bin',
    sha256: '19fea4b380c3a618ec4723c3eef2eb785ffba0d0538cf43f8f235e7b3b34220f',
    bytes: 539212467,
  },
  // Silero voice activity detection: skips the silences, where Whisper would otherwise invent words.
  vad: {
    file: 'ggml-silero-v5.1.2.bin',
    url: 'https://huggingface.co/ggml-org/whisper-vad/resolve/main/ggml-silero-v5.1.2.bin',
    sha256: '29940d98d42b91fbd05ce489f3ecf7c72f0a42f027e4875919a28fb4c04ea2cf',
    bytes: 885098,
  },
} as const;

/**
 * Where the models live: beside the binder on a Mac, so every copy of Mewby shares one download. A server pointed
 * at another binder (NOTES_DATA_DIR) still uses these models, but never moves the app's folder to find them.
 */
export const speechDir = () =>
  process.env.TABS_WHISPER_DIR ??
  (process.platform === 'darwin' ? join(appFolder(!process.env.NOTES_DATA_DIR), 'Whisper') : join(process.cwd(), 'data', 'whisper'));

/** whisper.cpp's command-line program: inside the Mac app (set by the app), else built into the project. */
const binary = () => process.env.TABS_WHISPER_BIN ?? join(process.cwd(), 'vendor', 'whisper', 'bin', 'whisper-cli');
/** whisper.cpp's server, which keeps the model loaded: beside the command-line program. */
const engineBinary = () => process.env.TABS_WHISPER_SERVER_BIN ?? join(process.cwd(), 'vendor', 'whisper', 'bin', 'whisper-server');
const modelPath = (name: keyof typeof SPEECH_MODELS) => join(speechDir(), SPEECH_MODELS[name].file);

export class SpeechError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

const SETUP = 'Run `npm run speech:setup` in the Mewby project, then try again.';

/** Whether dictation can run, and whether it can show words as they're spoken (`live`). */
export function speechStatus(): { ready: true; live: boolean } | { ready: false; reason: string } {
  if (!existsSync(binary())) return { ready: false, reason: `Dictation isn’t set up on this Mac yet. ${SETUP}` };
  if (!existsSync(modelPath('whisper')) || !existsSync(modelPath('vad'))) return { ready: false, reason: `The speech model isn’t downloaded yet. ${SETUP}` };
  return { ready: true, live: existsSync(engineBinary()) };
}

/** Starts loading the model, so the first words come back quickly once someone starts to speak. */
export function warmSpeech() {
  const status = speechStatus();
  if (status.ready && status.live) startEngine().catch(() => undefined);
}

export interface Transcript {
  /** What was said, in English. */
  text: string;
  /** The language it was spoken in, as an ISO 639-1 code ("fr"), when Whisper could tell. */
  language: string | null;
}

const isWav = (b: Buffer) => b.length > 44 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WAVE';

/** Whisper marks sounds it heard but didn't transcribe: [BLANK_AUDIO], (music), and the like. */
const clean = (text: string) =>
  text
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\((?:[^)]*\b(?:music|silence|applause|laugh\w*|inaudible|noise|sigh\w*)\b[^)]*)\)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// One recording at a time: Whisper already uses the whole GPU.
let line: Promise<unknown> = Promise.resolve();
let busy = 0;

/**
 * Turns a recording (16 kHz mono WAV) into English text. A draft is the recording so far, while someone is still
 * speaking: it is quicker and rougher, and is skipped (null) rather than kept waiting when Whisper is busy.
 */
export function transcribe(wav: Buffer, opts: { draft: true }): Promise<Transcript | null>;
export function transcribe(wav: Buffer, opts?: { draft?: false }): Promise<Transcript>;
export function transcribe(wav: Buffer, { draft = false }: { draft?: boolean } = {}): Promise<Transcript | null> {
  const status = speechStatus();
  if (!status.ready) return Promise.reject(new SpeechError(status.reason, 409));
  if (!isWav(wav)) return Promise.reject(new SpeechError('That recording could not be read.', 400));
  if (draft) {
    if (!status.live) return Promise.reject(new SpeechError('Words can’t be shown while you speak with this setup.', 409));
    if (busy) return Promise.resolve(null);
  }
  busy++;
  // A finished recording still gets written down by the command-line program if the engine can't be used.
  const job = line.then(() => (!status.live ? runWhisper(wav) : draft ? viaEngine(wav, true) : viaEngine(wav, false).catch(() => runWhisper(wav))));
  line = job.catch(() => undefined);
  return job.finally(() => busy--);
}

async function runWhisper(wav: Buffer): Promise<Transcript> {
  const dir = await mkdtemp(join(tmpdir(), 'tabs-speech-'));
  try {
    const input = join(dir, 'speech.wav');
    const output = join(dir, 'speech');
    await writeFile(input, wav);
    // -l auto: work out the language; --translate: write it in English (English stays as it was said).
    const args = ['-m', modelPath('whisper'), '-f', input, '-l', 'auto', '--translate', '--vad', '-vm', modelPath('vad')];
    args.push('-t', String(Math.min(8, availableParallelism())), '-np', '-nt', '-oj', '-of', output);
    await run(binary(), args, 5 * 60_000);
    const result = JSON.parse(await readFile(`${output}.json`, 'utf8'));
    const segments: { text?: string }[] = Array.isArray(result?.transcription) ? result.transcription : [];
    const language = typeof result?.result?.language === 'string' ? result.result.language : null;
    return { text: clean(segments.map((s) => s.text ?? '').join(' ')), language };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function run(command: string, args: string[], timeout: number) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let log = '';
    child.stderr.on('data', (chunk) => {
      log = (log + chunk).slice(-4000);
    });
    const timer = setTimeout(() => child.kill('SIGKILL'), timeout);
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(new SpeechError(`Dictation could not start: ${err.message}`));
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (code === 0) return resolve();
      const last = log.trim().split('\n').at(-1) ?? '';
      reject(new SpeechError(signal ? 'That recording took too long to write down.' : `Dictation failed: ${last || `exit ${code}`}`));
    });
  });
}

/* ---------------- the engine: whisper.cpp's server, with the model loaded ---------------- */

/** How long the model stays loaded after the last recording, before its memory (about 800 MB) is given back.
 *  Loading it again takes about a second, so this needn't be long. */
const IDLE_MS = 5 * 60_000;

interface Engine {
  child: ChildProcess;
  url: Promise<string>;
}
let engine: Engine | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const probe = createServer();
    probe.unref();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => resolve(port));
    });
  });

function stopEngine() {
  clearTimeout(idle);
  engine?.child.kill('SIGTERM');
  engine = null;
}

/** Keeps the model loaded for a while after each use. */
function touch() {
  clearTimeout(idle);
  idle = setTimeout(stopEngine, IDLE_MS);
  idle.unref();
}

function startEngine(): Promise<string> {
  touch();
  if (engine) return engine.url;
  const args = ['-m', modelPath('whisper'), '-t', String(Math.min(8, availableParallelism())), '-l', 'auto', '--translate'];
  args.push('--vad', '-vm', modelPath('vad'), '-nt', '--host', '127.0.0.1');
  // whisper.cpp's server doesn't stop when this server does. It runs under a small shell that holds this server's
  // end of a pipe: if this server goes away for any reason, the pipe closes and the shell stops the engine.
  const watch = 'trap \'kill "$c" 2>/dev/null; exit\' TERM INT HUP; "$@" </dev/null & c=$!; read -r _; kill "$c" 2>/dev/null; wait "$c"';
  let log = '';
  const url = freePort().then(
    (port) =>
      new Promise<string>((resolve, reject) => {
        const child = spawn('/bin/sh', ['-c', watch, 'whisper-engine', engineBinary(), ...args, '--port', String(port)], {
          stdio: ['pipe', 'ignore', 'pipe'],
        });
        current.child = child;
        child.stderr?.on('data', (chunk) => {
          log = (log + chunk).slice(-4000);
        });
        const base = `http://127.0.0.1:${port}`;
        const started = Date.now();
        const poll = async () => {
          if (engine !== current) return reject(new SpeechError('Dictation stopped.'));
          try {
            const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(1000) });
            if (res.ok) return resolve(base);
          } catch {
            // still loading
          }
          if (Date.now() - started > 60_000) {
            stopEngine();
            return reject(new SpeechError('The speech model took too long to load.'));
          }
          setTimeout(poll, 150);
        };
        child.on('exit', () => {
          if (engine === current) engine = null;
          const last = log.trim().split('\n').at(-1) ?? '';
          reject(new SpeechError(`Dictation could not start${last ? `: ${last}` : '.'}`));
        });
        child.on('error', (err) => reject(new SpeechError(`Dictation could not start: ${err.message}`)));
        poll();
      }),
  );
  const current: Engine = { child: undefined as unknown as ChildProcess, url };
  engine = current;
  url.catch(() => {
    if (engine === current) engine = null;
  });
  return url;
}

/** whisper.cpp's language names ("french") for the codes ("fr") the rest of Mewby uses. */
function languageCode(result: { language_probabilities?: Record<string, number> }): string | null {
  const probs = result.language_probabilities;
  if (!probs) return null;
  let best: string | null = null;
  for (const [code, p] of Object.entries(probs)) if (best === null || p > probs[best]) best = code;
  return best;
}

async function viaEngine(wav: Buffer, draft: boolean): Promise<Transcript> {
  const post = async () => {
    const base = await startEngine();
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(wav)], { type: 'audio/wav' }), 'speech.wav');
    form.append('response_format', 'verbose_json');
    form.append('language', 'auto');
    form.append('translate', 'true');
    if (draft) {
      // A draft looks at only as much of Whisper's 30-second window as the recording fills, which is quicker.
      const seconds = (wav.length - 44) / 32000;
      form.append('audio_ctx', String(Math.min(1500, Math.max(384, Math.ceil(seconds * 50) + 128))));
    }
    const res = await fetch(`${base}/inference`, { method: 'POST', body: form, signal: AbortSignal.timeout(5 * 60_000) });
    if (!res.ok) throw new SpeechError(`Dictation failed (${res.status}).`);
    return res.json();
  };
  let result;
  try {
    result = await post();
  } catch (err) {
    if (err instanceof SpeechError) throw err;
    // The engine went away (it crashed, or was stopped while idle): start it again, once.
    stopEngine();
    result = await post();
  } finally {
    touch();
  }
  if (result?.error) throw new SpeechError(`Dictation failed: ${result.error}`);
  return { text: clean(String(result?.text ?? '')), language: languageCode(result) };
}
