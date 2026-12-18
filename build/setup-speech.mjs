// Sets up dictation for Mewby (speech in any language, written in English), all on this Mac:
//   1. builds whisper.cpp's command-line program and its server into vendor/whisper/bin (Metal, no extra libraries);
//      the server keeps the model loaded while you dictate, so words show as they're spoken
//   2. downloads the Whisper and voice-detection models into ~/Library/Application Support/Mewby/Whisper
// Run with `npm run speech:setup`. Safe to run again: anything already in place is kept.
// Needs git and Apple's command line tools. If cmake isn't installed, a private copy goes into vendor/whisper/tools.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync, cpSync } from 'node:fs';
import { cpus } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPEECH_MODELS, speechDir } from '../server/speech.ts';

const WHISPER_REPO = 'https://github.com/ggml-org/whisper.cpp';
const WHISPER_TAG = 'v1.9.6';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vendor = path.join(root, 'vendor', 'whisper');
const src = path.join(vendor, 'src');
const out = path.join(vendor, 'build');
const bin = path.join(vendor, 'bin', 'whisper-cli');
const serverBin = path.join(vendor, 'bin', 'whisper-server');
const stamp = path.join(vendor, 'bin', 'version');
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...opts });
const has = (cmd) => {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};

/* ---------------- whisper.cpp ---------------- */

function cmake() {
  if (has('cmake')) return 'cmake';
  const tools = path.join(vendor, 'tools');
  const local = path.join(tools, 'bin', 'cmake');
  if (!existsSync(local)) {
    console.log('cmake is not installed; putting a private copy in vendor/whisper/tools.');
    run('python3', ['-m', 'venv', tools]);
    run(path.join(tools, 'bin', 'pip'), ['install', '--quiet', 'cmake']);
  }
  return local;
}

function buildWhisper() {
  if (existsSync(bin) && existsSync(serverBin) && existsSync(stamp) && readFileSync(stamp, 'utf8').trim() === WHISPER_TAG) {
    console.log(`whisper.cpp ${WHISPER_TAG} is already built.`);
    return;
  }
  if (!existsSync(path.join(src, '.git')) || execFileSync('git', ['-C', src, 'describe', '--tags'], { encoding: 'utf8' }).trim() !== WHISPER_TAG) {
    rmSync(src, { recursive: true, force: true });
    console.log(`Downloading whisper.cpp ${WHISPER_TAG}…`);
    run('git', ['-c', 'advice.detachedHead=false', 'clone', '--quiet', '--depth', '1', '--branch', WHISPER_TAG, WHISPER_REPO, src]);
  }
  const make = cmake();
  console.log('Building whisper.cpp (a few minutes)…');
  rmSync(out, { recursive: true, force: true });
  // One self-contained program: static libraries, Metal for the GPU with its shaders built in, and code that
  // runs on any Apple silicon Mac rather than only this one.
  run(make, [
    '-S', src, '-B', out,
    '-DCMAKE_BUILD_TYPE=Release',
    '-DBUILD_SHARED_LIBS=OFF',
    '-DGGML_NATIVE=OFF',
    '-DGGML_METAL=ON',
    '-DGGML_METAL_EMBED_LIBRARY=ON',
    '-DWHISPER_BUILD_TESTS=OFF',
    '-DWHISPER_BUILD_SERVER=ON',
    '-DWHISPER_SDL2=OFF',
  ], { stdio: ['ignore', 'ignore', 'inherit'] });
  run(make, ['--build', out, '--config', 'Release', '--target', 'whisper-cli', 'whisper-server', '-j', String(cpus().length)], { stdio: ['ignore', 'ignore', 'inherit'] });
  mkdirSync(path.dirname(bin), { recursive: true });
  cpSync(path.join(out, 'bin', 'whisper-cli'), bin);
  cpSync(path.join(out, 'bin', 'whisper-server'), serverBin);
  writeFileSync(stamp, `${WHISPER_TAG}\n`);
  console.log(`Built ${path.relative(root, bin)}`);
}

/* ---------------- models ---------------- */

async function sha256(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

async function download(model) {
  const dir = speechDir();
  const file = path.join(dir, model.file);
  if (existsSync(file) && statSync(file).size === model.bytes) {
    console.log(`${model.file} is already downloaded.`);
    return;
  }
  mkdirSync(dir, { recursive: true });
  const part = `${file}.part`;
  console.log(`Downloading ${model.file} (${Math.round(model.bytes / 1e6)} MB)…`);
  const res = await fetch(model.url);
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status} ${res.statusText}`);
  const sink = createWriteStream(part);
  let got = 0;
  let shown = 0;
  for await (const chunk of res.body) {
    got += chunk.length;
    if (!sink.write(chunk)) await new Promise((r) => sink.once('drain', r));
    const pct = Math.floor((got / model.bytes) * 10) * 10;
    if (pct > shown && model.bytes > 10e6) {
      shown = pct;
      process.stdout.write(`  ${pct}%\n`);
    }
  }
  await new Promise((resolve, reject) => sink.end((err) => (err ? reject(err) : resolve())));
  const digest = await sha256(part);
  if (digest !== model.sha256) {
    rmSync(part, { force: true });
    throw new Error(`${model.file} did not download correctly (checksum mismatch). Run this again.`);
  }
  renameSync(part, file);
  console.log(`Saved ${file}`);
}

buildWhisper();
await download(SPEECH_MODELS.vad);
await download(SPEECH_MODELS.whisper);
console.log('Dictation is ready. Restart the Mewby server (or the Mewby app) if it was running.');
