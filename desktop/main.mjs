// Mewby floating notes: an always-on-top quick-note window that files notes into the Mewby binder.
// It talks only to the local notes server; when the server is not running, notes wait on disk and are
// filed automatically once it is back. Packaged as the Mewby Mac app, it also runs that server itself.

import { app, BrowserWindow, globalShortcut, ipcMain, Menu, nativeImage, Notification, powerMonitor, protocol, screen, session, shell, systemPreferences, Tray, utilityProcess } from 'electron';
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// Inside the Mac app the binder's server runs in the app, unless one already answers on the port (such as
// `npm start` from the project). TABS_URL points the window at another server and turns this off.
const EMBED = !process.env.TABS_URL && (app.isPackaged || process.env.TABS_EMBED === '1');
const PORT = Number(process.env.TABS_PORT || 3001);
let SERVER = (process.env.TABS_URL || `http://127.0.0.1:${PORT}`).replace(/\/+$/, '');
const SHORTCUT = process.env.TABS_SHORTCUT || 'Control+Alt+N';
const QUICK_ID = 'quick-notes';
const QUICK = { title: 'Quick notes', color: 'marigold' };
const COLORS = new Set(['tomato', 'marigold', 'jade', 'cobalt', 'plum', 'slate']);
// Automated tests set this so the window stays out of the way of the person using the Mac: it never takes
// keyboard focus and ignores the real mouse. Scripted input still reaches the page.
const ISOLATED = process.env.FLOAT_TEST_ISOLATE === '1';
const TAKE_FOCUS = !ISOLATED;

let ignoring = true; // whether the window currently lets the mouse through
let lent = false; // whether it stopped doing so only for a drag from another app (see watchForDrops)

/** Let clicks on the transparent margin fall through to the app underneath (hover events still arrive). */
function ignoreMouse(ignore, why = '') {
  const was = ignoring;
  ignoring = ISOLATED || ignore;
  lent = false;
  if (ignoring) win.setIgnoreMouseEvents(true, ISOLATED ? undefined : { forward: true });
  else win.setIgnoreMouseEvents(false);
  if (was !== ignoring) focusLog(`clicks ${ignoring ? 'pass through' : 'caught'}${why ? ` (${why})` : ''}; pointer ${win && open ? (overCard(screen.getCursorScreenPoint()) ? 'on card' : 'off card') : 'n/a'}`);
}

/**
 * The focus log: how the keyboard moves between the card and other apps, to find where it goes astray when the
 * card doesn't take typing. Event names, the part of the card pressed, and times only, never what's written or
 * typed. Kept in the app's folder as focus-log.txt, the last 256 KB or so (one older file beside it).
 */
let focusLogChecked = 0;
function focusLog(line) {
  if (ISOLATED) return;
  try {
    const file = path.join(app.getPath('userData'), 'focus-log.txt');
    const now = new Date();
    const stamp = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 8)}.${String(now.getMilliseconds()).padStart(3, '0')}`;
    appendFileSync(file, `${stamp} ${line}\n`);
    if (++focusLogChecked % 200 === 0 && statSync(file).size > 256 * 1024) renameSync(file, `${file}.old`);
  } catch {}
}

// Geometry (must match floating.css): bubble, card, gap between them, and a transparent margin for shadows.
// The card is the whole note, divider tab included; its size is the person's to choose, within limits. So is the
// bubble's: from the menu's sizes, or any size between by pinching over the companion.
const BUBBLE = 56;
const BUBBLE_SIZES = [
  ['Small', 44],
  ['Medium', BUBBLE],
  ['Large', 72],
  ['Extra Large', 96],
];
const MIN_BUBBLE = 40;
const MAX_BUBBLE = 128;
const CARD = { width: 380, height: 460 };
const MIN_CARD = { width: 320, height: 300 };
/**
 * A canvas tab's card: room for Excalidraw's desktop layout (it turns phone-sized under 730 wide, or under 500 tall
 * and 1000 wide). Here the drawing gets about 585px of height, so a footer that wraps doesn't tip it over, and an
 * empty canvas's welcome hints have room.
 */
const CANVAS_CARD = { width: 800, height: 720 };
/** A workbook tab's card: wide enough for seven or eight columns and the toolbar, tall enough for about twenty rows. */
const WORKBOOK_CARD = { width: 760, height: 640 };
const GAP = 14;
const MARGIN = 24;
const TAB_STRIP = 30; // the divider tab's row along the top of the note, see floating.css
const SCREEN_GAP = 8; // the card never comes closer than this to the far edges of the screen

// Images in a note stay on this Mac, served to the window as tabs-image://note/<name>, until the note is filed;
// then they are uploaded to the binder. The types and the size limit are the binder's own.
const IMAGE_SCHEME = 'tabs-image';
const IMAGE_PREFIX = `${IMAGE_SCHEME}://note/`;
// Images already in the binder, shown in a page opened in the card.
const BINDER_IMAGE_PREFIX = `${IMAGE_SCHEME}://binder/`;
const IMAGE_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif', 'image/svg+xml': 'svg' };
const IMAGE_MIME = Object.fromEntries(Object.entries(IMAGE_TYPES).map(([type, ext]) => [ext, type]));
const IMAGE_NAME = /^[0-9a-f-]{36}\.(png|jpg|gif|webp|avif|svg)$/;
const MAX_IMAGE = 25 * 1024 * 1024;
const IMAGE_GRACE = 24 * 60 * 60 * 1000; // unused images are cleared away after a day

// Dictation runs whisper.cpp in the binder's server. Inside the Mac app the program ships with the app.
const WHISPER_BIN = path.join(here, 'whisper', 'whisper-cli');
const WHISPER_SERVER_BIN = path.join(here, 'whisper', 'whisper-server');
const MIC_BLOCKED = 'Mewby isn’t allowed to use the microphone. Turn it on in System Settings › Privacy & Security › Microphone, then try again.';

// Everything lives in one folder: ~/Library/Application Support/Mewby (Binder for the notes, Floating for this
// window, Whisper for dictation's models). Until December 2026 the app was called Tabs and so was the folder: the
// first start under the new name moves it across whole, before the server or this window opens anything in it.
// A test run (its own FLOAT_USER_DATA or NOTES_DATA_DIR) never moves it. server/appFolder.ts does the same for
// `npm start`.
app.setName('Mewby');
const APP_FOLDER = path.join(app.getPath('appData'), 'Mewby');
const OLD_FOLDER = path.join(app.getPath('appData'), 'Tabs');
if (!process.env.FLOAT_USER_DATA && !process.env.NOTES_DATA_DIR && !existsSync(APP_FOLDER) && existsSync(OLD_FOLDER)) {
  try {
    renameSync(OLD_FOLDER, APP_FOLDER);
  } catch (err) {
    console.warn(`Mewby: could not move ${OLD_FOLDER} to ${APP_FOLDER}, so it is used where it is: ${err.message}`);
  }
}
const appFolder = existsSync(APP_FOLDER) || !existsSync(OLD_FOLDER) ? APP_FOLDER : OLD_FOLDER;
app.setPath('userData', process.env.FLOAT_USER_DATA || path.join(appFolder, 'Floating'));

// One bubble at a time: a second launch just opens the note in the running copy.
if (!app.requestSingleInstanceLock()) app.exit(0);

protocol.registerSchemesAsPrivileged([{ scheme: IMAGE_SCHEME, privileges: { standard: true, secure: true } }]);

/* ---------------- persisted state ---------------- */

const files = {
  state: () => path.join(app.getPath('userData'), 'state.json'),
  queue: () => path.join(app.getPath('userData'), 'queue.json'),
  failed: () => path.join(app.getPath('userData'), 'failed.json'),
  images: () => path.join(app.getPath('userData'), 'images'),
};

function readJson(file, fallback) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, 2));
  renameSync(tmp, file);
}

// The companions the bubble can show, as drawn in floating/companions/; named here for the menus.
const COMPANIONS = [
  ['cat', 'Mewby, the cat'],
  ['ginger', 'Ginger kitten'],
  ['orange', 'Orange'],
  ['rider', 'Rider'],
  ['dog', 'Dog'],
  ['princess', 'Princess'],
  ['snake', 'Snake'],
  ['owl', 'Owl'],
  ['fox', 'Fox'],
  ['bunny', 'Bunny'],
  ['sitting-panda', 'Panda'],
  ['penguin', 'Penguin'],
  ['frog', 'Frog'],
  ['dragon', 'Dragon'],
  ['bear', 'Bear'],
  ['hamster', 'Hamster'],
  ['unicorn', 'Unicorn'],
  ['robot', 'Robot'],
  ['guy', 'Guy'],
  ['gal', 'Gal'],
  ['swimmer', 'Swimmer'],
];
// Ids that no longer have a companion of their own, and the one that took their place (canonicalCompanion in
// floating/companions/index.ts): the whole cat became Mewby, and the whole panda the only panda.
const COMPANION_ALIASES = { 'sitting-cat': 'cat', panda: 'sitting-panda' };
const canonicalCompanion = (id) => COMPANION_ALIASES[id] ?? (COMPANIONS.some(([known]) => known === id) ? id : 'cat');
// The companions with a life of their own in the bubble (lively in floating/companions/): every one of them now, each
// walking its own way (on two feet, on four, hopping, waddling or slithering), so every one strolls.
const WALKERS = new Set(COMPANIONS.map(([id]) => id));
// What the menu's Actions ask of one, to try its life out (floating/Cat.tsx does them; floating/App.tsx the jump).
const ACTIONS = [
  ['hop', 'Hop'],
  ['jump', 'Jump'],
  ['dance', 'Happy Dance'],
  ['smile', 'Grin'],
  ['wave', 'Wave'],
  ['tilt', 'Tilt Head'],
  ['hum', 'Hum a Tune'],
  ['look', 'Look About'],
];
// Whether it's napping (floating/Cat.tsx says), so Actions offers to wake it.
let napping = false;

// companion: which one lives in the bubble; companionDirty: chosen here but not yet saved to the binder.
let state = { anchor: null, card: null, canvasCard: null, workbookCard: null, lastTargetId: null, targets: [], hidden: false, companion: 'cat', companionDirty: false };
/** What the card's showing tab holds: a canvas and a workbook each have a size of their own, bigger than a note's. */
let cardMode = 'note';
/** The card's sidebar, when open: the card grows by its width, and the size kept for the card never includes it. */
let sidebar = 0;
const MAX_SIDEBAR = 600; // the sidebar (220) and a docked chat (340) together
let queue = [];
let online = false;
let open = false;
let align = { h: 'right', v: 'up' };
let dragging = null;
let strollDx = 0; // how far a stroll has taken the closed window from its spot (see strolls)
let walk = null; // a stroll under way: { timer, resolve }
let resizing = false;
let geometry = { card: CARD, max: CARD };
/** The bubble's size, kept as state.bubble once chosen. */
let bubble = BUBBLE;
let bubbleSaving = 0;
let win = null;
let shortcutOk = false;
let readyAt = 0;

const saveState = () => writeJson(files.state(), state);
const saveQueue = () => writeJson(files.queue(), queue);

/* ---------------- geometry ---------------- */

/**
 * The see-through margin around the window's contents. A bigger bubble gets a wider one, in proportion, so its
 * companion's ears, crown and hop (which rise above the bubble) and its shadow keep the room they have at 56px.
 */
const margin = () => Math.max(MARGIN, Math.round((bubble * MARGIN) / BUBBLE));
/** From the bubble's centre to the window's edges beside it. */
const half = () => bubble / 2 + margin();

/** A bubble size from the menu, a pinch or the saved state, within limits; anything else gives the default. */
function bubbleSize(n) {
  return Number.isFinite(n) ? Math.round(Math.min(MAX_BUBBLE, Math.max(MIN_BUBBLE, n))) : BUBBLE;
}

function defaultAnchor() {
  const wa = screen.getPrimaryDisplay().workArea;
  return { x: wa.x + wa.width - 28 - bubble / 2, y: wa.y + wa.height - 28 - bubble / 2 };
}

/**
 * Keep the bubble on its screen. It may go right down to the screen's edges, beside the Dock (which fills only
 * part of its edge), but not under the menu bar, where macOS won't put a window.
 */
function clampAnchor(point) {
  const p = point && Number.isFinite(point.x) && Number.isFinite(point.y) ? point : defaultAnchor();
  const { bounds: sb, workArea: wa } = screen.getDisplayNearestPoint({ x: Math.round(p.x), y: Math.round(p.y) });
  const r = bubble / 2 + 6;
  return {
    x: Math.min(Math.max(p.x, sb.x + r), sb.x + sb.width - r),
    y: Math.min(Math.max(p.y, wa.y + r), sb.y + sb.height - r),
  };
}

/** The card's size by default, for what its showing tab holds. */
const defaultCard = () => (cardMode === 'canvas' ? CANVAS_CARD : cardMode === 'workbook' ? WORKBOOK_CARD : CARD);
/** Where the size chosen for the card is kept, for what its showing tab holds. */
const cardKey = () => (cardMode === 'canvas' ? 'canvasCard' : cardMode === 'workbook' ? 'workbookCard' : 'card');

/** The size chosen for the card (a canvas's and a workbook's apart from a note's), or the default; numbers outside any sensible range are ignored. */
function savedCard() {
  const c = state[cardKey()];
  const ok = (n, min) => Number.isFinite(n) && n >= min && n <= 4000;
  return c && ok(c.width, MIN_CARD.width) && ok(c.height, MIN_CARD.height) ? c : defaultCard();
}

/**
 * Window bounds for the current anchor (the bubble's centre). The card opens toward the middle of the screen,
 * at its chosen size when there is room on that side, and smaller when there isn't, so the bubble stays put.
 * `expand` sizes the window for the largest card that fits, for the length of a resize.
 */
function boundsFor(isOpen, { expand = false } = {}) {
  const a = state.anchor;
  const m = margin();
  const h = half();
  if (!isOpen) return { x: Math.round(a.x - h + strollDx), y: Math.round(a.y - h), width: bubble + m * 2, height: bubble + m * 2 };
  const { bounds: sb, workArea: wa } = screen.getDisplayNearestPoint({ x: Math.round(a.x), y: Math.round(a.y) });
  align = { h: a.x > wa.x + wa.width / 2 ? 'right' : 'left', v: a.y > wa.y + wa.height / 2 ? 'up' : 'down' };
  // Room for the note (and, vertically, the bubble under or over it) out to the far edges of the screen. Sideways
  // and downward the window's shadow margin may run off the screen; macOS keeps windows below the menu bar, so
  // upward the window stops at the top of the work area and the note keeps its margin below it.
  const near = { x: align.h === 'right' ? a.x + bubble / 2 : a.x - bubble / 2, y: align.v === 'up' ? a.y + bubble / 2 : a.y - bubble / 2 };
  const roomW = align.h === 'right' ? near.x - (wa.x + SCREEN_GAP) : wa.x + wa.width - SCREEN_GAP - near.x;
  const roomH = align.v === 'up' ? near.y - (wa.y + m) : wa.y + wa.height - SCREEN_GAP - near.y;
  const max = {
    width: Math.max(MIN_CARD.width, Math.floor(roomW)),
    height: Math.max(MIN_CARD.height, Math.floor(roomH - GAP - bubble)),
  };
  const want = savedCard();
  const card = {
    width: Math.round(Math.max(MIN_CARD.width, Math.min(want.width + sidebar, max.width))),
    height: Math.round(Math.max(MIN_CARD.height, Math.min(want.height, max.height))),
  };
  geometry = { card, max };
  const size = expand ? max : card;
  const width = size.width + m * 2;
  const height = size.height + GAP + bubble + m * 2;
  let x = align.h === 'right' ? a.x + h - width : a.x - h;
  let y = align.v === 'up' ? a.y + h - height : a.y - h;
  // Only when even the smallest card can't fit does the window shift, and then only as far as the screen's
  // edges (the bubble may sit beside the Dock) and the menu bar.
  x = Math.min(Math.max(x, sb.x - m), sb.x + sb.width - width + m);
  y = Math.min(Math.max(y, wa.y), sb.y + sb.height - height + m);
  return { x: Math.round(x), y: Math.round(y), width, height };
}

function anchorFromWindow() {
  const b = win.getBounds();
  if (!open) return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  const h = half();
  return {
    x: align.h === 'right' ? b.x + b.width - h : b.x + h,
    y: align.v === 'up' ? b.y + b.height - h : b.y + h,
  };
}

const layout = () => ({
  open,
  h: align.h,
  v: align.v,
  card: geometry.card,
  max: geometry.max,
  companion: state.companion,
  companionName: companionName(),
  bubble,
  margin: margin(),
  stroll: state.stroll !== false,
});
const send = (channel, value) => win && !win.isDestroyed() && win.webContents.send(channel, value);

/**
 * Gives the window the keyboard: Mewby comes forward and the window becomes the one typing goes to. macOS decides
 * whether an app in the background may come forward, and it doesn't always agree at once (a click in another app
 * a moment before, say), so if the window hasn't had the keyboard since, it asks again, twice, shortly after. Once
 * it has had it, it doesn't: going to another app straight after is yours to do.
 */
let keyboardAsk = 0;
function takeKeyboard() {
  if (!TAKE_FOCUS || !win || win.isDestroyed()) return;
  const ask = () => {
    app.focus({ steal: true });
    win.focus();
  };
  const asking = ++keyboardAsk;
  let had = win.isFocused();
  const got = () => {
    had = true;
  };
  win.once('focus', got);
  focusLog(`ask for keyboard (window ${had ? 'already' : 'not'} key)`);
  ask();
  setTimeout(() => {
    if (asking === keyboardAsk && win && !win.isDestroyed()) focusLog(`after asking: window ${win.isFocused() ? 'key' : 'NOT key'}`);
  }, 400);
  for (const ms of [60, 220]) {
    setTimeout(() => {
      if (asking !== keyboardAsk || had || win?.isFocused()) return;
      if (win && !win.isDestroyed() && open && win.isVisible()) ask();
    }, ms);
  }
  setTimeout(() => win && !win.isDestroyed() && win.off('focus', got), 260);
}

function setOpen(next, { focus = next } = {}) {
  if (next !== open) focusLog(next ? 'card opens' : 'card closes');
  if (next) comeHome();
  open = next;
  resizing = false;
  if (open) {
    win.setBounds(boundsFor(true));
    send('float:layout', layout());
    if (!win.isVisible()) win.showInactive();
    if (focus) {
      takeKeyboard();
      send('float:focus');
    }
    refreshStatus();
  } else {
    if (lent) ignoreMouse(true, 'card closed');
    send('float:layout', layout());
    win.setBounds(boundsFor(false));
  }
  updateTray();
}

/**
 * Gives the bubble a new size, about its centre (kept on screen), with the card refitting around it if open.
 * A pinch sends many sizes a second, so saving and the menu bar's menu wait until it has settled.
 */
function setBubble(size) {
  const next = bubbleSize(size);
  if (!win || win.isDestroyed() || next === bubble || dragging || resizing) return;
  const growing = next > bubble;
  comeHome();
  bubble = next;
  state.bubble = next;
  state.anchor = clampAnchor(state.anchor);
  // As with opening and closing: a growing window first makes room, a shrinking one waits for the page.
  if (!growing) send('float:layout', layout());
  win.setBounds(boundsFor(open));
  if (growing) send('float:layout', layout());
  clearTimeout(bubbleSaving);
  bubbleSaving = setTimeout(() => {
    saveState();
    updateTray();
  }, 400);
}

/* ---------------- the binder's own server (inside the Mac app) ---------------- */

let server = null; // { proc, port } while the app runs the server itself
let starting = null;

async function isTabsServer(url) {
  try {
    const res = await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(1500) });
    return (await res.json())?.app === 'tabs';
  } catch {
    return false;
  }
}

/** Runs the bundled server in a utility process; resolves once it is listening, or with the reason it is not. */
function startServer(port) {
  return new Promise((resolve) => {
    const proc = utilityProcess.fork(path.join(here, 'server', 'server.mjs'), [], {
      serviceName: 'Mewby Binder',
      env: {
        ...process.env,
        PORT: String(port),
        NODE_ENV: 'production',
        TABS_DIST: path.join(here, '..', 'dist'),
        ...(existsSync(WHISPER_BIN) ? { TABS_WHISPER_BIN: WHISPER_BIN } : {}),
        ...(existsSync(WHISPER_SERVER_BIN) ? { TABS_WHISPER_SERVER_BIN: WHISPER_SERVER_BIN } : {}),
        // If the old folder couldn't be moved, the server uses it where it is too, rather than moving it itself.
        ...(appFolder === OLD_FOLDER
          ? {
              NOTES_DATA_DIR: process.env.NOTES_DATA_DIR || path.join(OLD_FOLDER, 'Binder'),
              TABS_WHISPER_DIR: process.env.TABS_WHISPER_DIR || path.join(OLD_FOLDER, 'Whisper'),
            }
          : {}),
      },
    });
    let settled = false;
    const settle = (value) => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };
    proc.on('message', (m) => {
      if (m?.type === 'ready') settle({ proc, port });
      else if (m?.type === 'error') settle({ error: m.code });
    });
    proc.on('exit', (code) => {
      if (server?.proc === proc) server = null;
      settle({ error: `exited (${code})` });
    });
  });
}

async function ensureServer() {
  if (!EMBED || server) return;
  if (starting) return starting;
  starting = (async () => {
    if (await isTabsServer(SERVER)) return; // already served, for example by `npm start`
    // If something else holds the port, fall back to a few nearby ones.
    for (const port of [PORT, PORT + 10, PORT + 11, PORT + 12]) {
      const url = `http://127.0.0.1:${port}`;
      if (port !== PORT && (await isTabsServer(url))) {
        SERVER = url;
        return;
      }
      const started = await startServer(port);
      if (started.proc) {
        server = started;
        SERVER = url;
        return;
      }
      console.warn(`Mewby: the binder server could not start on ${url}: ${started.error}`);
      if (started.error !== 'EADDRINUSE') return;
    }
  })().finally(() => {
    starting = null;
  });
  return starting;
}

/* ---------------- menus: the bubble's right-click menu and the menu bar icon ---------------- */

let tray = null;

function showBubble() {
  state.hidden = false;
  saveState();
  win.showInactive();
  updateTray();
}

function hideBubble() {
  if (open) setOpen(false);
  comeHome();
  win.hide();
  state.hidden = true;
  saveState();
  updateTray();
}

/** The tray menu, and the quick note's More menu, which passes the page or canvas open in its tab (if any). */
function menuItems(held = null) {
  const hidden = state.hidden || !win?.isVisible();
  return [
    {
      label: open ? 'Close Note' : 'New Note',
      accelerator: shortcutOk ? SHORTCUT : undefined,
      click: () => {
        if (open) return setOpen(false);
        if (hidden) showBubble();
        setOpen(true);
      },
    },
    held
      ? { label: `Open ${held.kind === 'canvas' ? 'Canvas' : held.kind === 'workbook' ? 'Workbook' : 'Page'} in Binder`, click: () => openBinder(held.id, held.kind) }
      : { label: 'Open Binder', click: () => openBinder() },
    { label: reminderPulse.open ? `Reminders (${reminderPulse.open} overdue)` : 'Reminders', click: () => openBinderAt('/#/reminders') },
    {
      // A chat with the companion itself, in the card: it says how it feels and why, and talks about your habits.
      label: `Chat with ${companionName()}`,
      click: () => {
        if (hidden) showBubble();
        if (!open) setOpen(true);
        send('float:mewby-chat', true);
      },
    },
    {
      // Opens the chat with its name ready to change (floating/MewbyChat.tsx).
      label: `Rename ${companionName()}…`,
      click: () => {
        if (hidden) showBubble();
        if (!open) setOpen(true);
        send('float:name-companion', true);
      },
    },
    { type: 'separator' },
    hidden
      ? { label: 'Show Bubble', click: showBubble }
      : { label: 'Hide Bubble', enabled: Boolean(tray) || shortcutOk, click: hideBubble },
    {
      label: 'Move Bubble to Corner',
      enabled: !hidden,
      click: () => {
        comeHome();
        state.anchor = clampAnchor(defaultAnchor());
        saveState();
        win.setBounds(boundsFor(open));
        send('float:layout', layout());
      },
    },
    {
      label: cardMode === 'canvas' ? 'Reset Canvas Size' : cardMode === 'workbook' ? 'Reset Workbook Size' : 'Reset Note Size',
      enabled: savedCard() !== defaultCard(),
      click: () => {
        state[cardKey()] = null;
        saveState();
        if (!open) return;
        win.setBounds(boundsFor(true));
        send('float:layout', layout());
      },
    },
    {
      label: 'Companion',
      submenu: [
        ...COMPANIONS.map(([id, label]) => ({
          label,
          type: 'radio',
          checked: state.companion === id,
          click: () => chooseCompanion(id),
        })),
        { type: 'separator' },
        {
          label: 'Strolls About',
          type: 'checkbox',
          checked: state.stroll !== false,
          enabled: WALKERS.has(state.companion),
          click: () => {
            state.stroll = state.stroll === false;
            saveState();
            if (!state.stroll) void walkTo(0, true);
            send('float:layout', layout());
            updateTray();
          },
        },
      ],
    },
    {
      // Ticks rather than radio buttons: a size pinched between two of these ticks none.
      label: 'Companion Size',
      submenu: [
        ...BUBBLE_SIZES.map(([label, size]) => ({
          label,
          type: 'checkbox',
          checked: bubble === size,
          click: () => {
            setBubble(size);
            updateTray();
          },
        })),
        { type: 'separator' },
        { label: 'Or pinch over the companion', enabled: false },
      ],
    },
    ...(WALKERS.has(state.companion)
      ? [
          {
            // Its life on request, to try: each does now what it would in its own time. A walk goes even with
            // strolls turned off, and a nap lasts until the pointer comes back over it.
            label: 'Actions',
            enabled: !hidden && !open,
            submenu: [
              { label: 'Walk About', click: () => send('float:act', 'stroll') },
              { label: napping ? 'Wake Up' : 'Nap', click: () => send('float:act', 'nap') },
              { type: 'separator' },
              ...ACTIONS.map(([act, label]) => ({ label, click: () => send('float:act', act) })),
              { type: 'separator' },
              { label: 'Get Cross', click: () => send('float:act', 'cross') },
            ],
          },
        ]
      : []),
    { type: 'separator' },
    { label: 'Quit Mewby', click: () => app.quit() },
  ];
}

function updateTray() {
  if (tray && win) tray.setContextMenu(Menu.buildFromTemplate(menuItems()));
}

function createTray() {
  const icon = path.join(here, 'assets', 'trayTemplate.png');
  if (!existsSync(icon)) return;
  const image = nativeImage.createFromPath(icon);
  image.setTemplateImage(true);
  tray = new Tray(image);
  tray.setToolTip('Mewby');
  updateTray();
}

/* ---------------- talking to the notes server ---------------- */

class Offline extends Error {}

async function call(pathname, init = {}) {
  let res;
  try {
    res = await fetch(SERVER + pathname, {
      ...init,
      headers: init.body ? { 'Content-Type': 'application/json' } : undefined,
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new Offline();
  }
  if (res.status >= 500) throw new Offline();
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* not JSON */
  }
  return { ok: res.ok, status: res.status, body };
}

/**
 * Where a note can go, in binder order: folders, which get a new page, and pages, which get the note at their end.
 * Each comes with its depth, its folder's colour and the titles above it ("Projects / Launch"). Pages can hold
 * pages, so both nest. Canvases and workbooks come too, to open in a tab; nothing is filed into one.
 */
function targetsFrom(tree) {
  const byParent = new Map();
  for (const n of tree) {
    if ((n.kind !== 'folder' && n.kind !== 'page' && n.kind !== 'canvas' && n.kind !== 'workbook') || typeof n.id !== 'string') continue;
    const key = n.parentId ?? '';
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(n);
  }
  const out = [];
  const seen = new Set();
  const walk = (parentId, depth, inherited, trail) => {
    for (const n of byParent.get(parentId) ?? []) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      const folder = n.kind === 'folder';
      const color = folder && COLORS.has(n.color) ? n.color : inherited;
      const title = String(n.title || (folder ? 'Untitled folder' : n.kind === 'canvas' ? 'Untitled canvas' : n.kind === 'workbook' ? 'Untitled workbook' : 'Untitled'));
      out.push({
        kind: n.kind,
        id: n.id,
        title,
        color,
        depth,
        icon: !folder && typeof n.icon === 'string' ? n.icon : null,
        path: trail,
        updatedAt: Number(n.updatedAt) || 0,
      });
      walk(n.id, depth + 1, color, trail ? `${trail} / ${title}` : title);
    }
  };
  walk('', 0, 'slate', '');
  return out;
}

const isQuick = (t) => t.kind === 'folder' && t.depth === 0 && t.title.trim().toLowerCase() === QUICK.title.toLowerCase();

/** The targets with Quick notes (and what is in it) first, or a stand-in for it until the first note creates it. */
function orderedTargets() {
  const all = state.targets;
  const at = all.findIndex(isQuick);
  if (at < 0) {
    return [{ kind: 'folder', id: QUICK_ID, title: QUICK.title, color: QUICK.color, depth: 0, icon: null, path: '', updatedAt: 0, isNew: true }, ...all];
  }
  let end = at + 1;
  while (end < all.length && all[end].depth > 0) end++;
  return [...all.slice(at, end), ...all.slice(0, at), ...all.slice(end)];
}

function statusPayload() {
  return {
    online,
    pending: queue.length,
    targets: orderedTargets(),
    lastTargetId: state.lastTargetId,
    shortcut: shortcutOk ? shortcutLabel(SHORTCUT) : null,
    binder: SERVER,
  };
}

async function refreshStatus() {
  try {
    const { ok, body } = await call('/api/tree');
    if (!ok || !Array.isArray(body)) throw new Offline();
    online = true;
    state.targets = targetsFrom(body);
    saveState();
    if (queue.length) flushQueue();
    syncCompanion();
  } catch {
    online = false;
  }
  const payload = statusPayload();
  send('float:status', payload);
  return payload;
}

/* ---------------- the companion, shared with the binder ---------------- */

/** Chosen from the bubble's menu: shown at once, and saved to the binder now or as soon as it's running. */
function chooseCompanion(id) {
  if (id === state.companion) return;
  if (!WALKERS.has(id)) comeHome();
  napping = false;
  state.companion = id;
  state.companionDirty = true;
  saveState();
  send('float:layout', layout());
  updateTray();
  syncCompanion();
}

/**
 * Keeps the bubble's companion and the binder's in step: a choice made here goes to the binder; otherwise the
 * binder's choice comes here. The last one chosen, in either place, wins.
 */
async function syncCompanion() {
  const asked = state.companion;
  try {
    if (state.companionDirty) {
      const { ok } = await call('/api/settings', { method: 'PUT', body: JSON.stringify({ companion: asked }) });
      if (ok && state.companion === asked) {
        state.companionDirty = false;
        saveState();
      }
      return;
    }
    const { ok, body } = await call('/api/settings');
    const companion = typeof body?.companion === 'string' ? canonicalCompanion(body.companion) : null;
    if (!ok || !companion || companion === asked) return;
    if (state.companion !== asked || state.companionDirty) return; // chosen here while asking
    if (!WALKERS.has(companion)) comeHome();
    state.companion = companion;
    saveState();
    send('float:layout', layout());
    updateTray();
  } catch {
    /* the binder isn't running: try again next time */
  }
}

async function ensureQuickFolder() {
  const { ok, body } = await call('/api/tree');
  if (!ok || !Array.isArray(body)) throw new Offline();
  const found = body.find((n) => n.kind === 'folder' && !n.parentId && (n.title || '').trim().toLowerCase() === QUICK.title.toLowerCase());
  if (found) return { id: found.id, title: found.title };
  const created = await call('/api/nodes', {
    method: 'POST',
    body: JSON.stringify({ kind: 'folder', parentId: null, title: QUICK.title, color: QUICK.color }),
  });
  if (!created.ok) throw new Error(created.body?.error ?? 'The Quick notes folder could not be created.');
  return { id: created.body.id, title: created.body.title };
}

/* ---------------- images kept on this Mac until their note is filed ---------------- */

const isLocalImage = (node) => node?.type === 'image' && typeof node.attrs?.src === 'string' && node.attrs.src.startsWith(IMAGE_PREFIX);

/** Image nodes in a note (or several) that still point at this Mac. */
function localImages(node, out = []) {
  if (isLocalImage(node)) out.push(node);
  for (const child of Array.isArray(node?.content) ? node.content : []) localImages(child, out);
  return out;
}

const imageName = (src) => {
  const name = String(src).slice(IMAGE_PREFIX.length);
  return IMAGE_NAME.test(name) ? name : null;
};

async function uploadImage(file, type) {
  return uploadBytes(await readFile(file), type);
}

async function uploadBytes(bytes, type) {
  let res;
  try {
    res = await fetch(`${SERVER}/api/uploads`, {
      method: 'POST',
      headers: { 'Content-Type': type },
      body: bytes,
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new Offline();
  }
  if (res.status >= 500) throw new Offline();
  const body = await res.json().catch(() => null);
  if (!res.ok || typeof body?.url !== 'string') throw new Error(body?.error ?? `The binder did not accept an image (${res.status}).`);
  return body.url;
}

/**
 * Uploads a note's images to the binder and points the note at them. Progress is kept as it goes, so a note that
 * goes offline halfway never sends the same image twice. An image no longer on this Mac becomes an empty line.
 */
async function sendImages(item) {
  for (const node of localImages(item.content)) {
    const name = imageName(node.attrs.src);
    const file = name && path.join(files.images(), name);
    if (!file || !existsSync(file)) {
      node.type = 'paragraph';
      delete node.attrs;
      continue;
    }
    node.attrs = { ...node.attrs, src: await uploadImage(file, IMAGE_MIME[path.extname(name).slice(1)]) };
    if (queue.includes(item)) saveQueue();
  }
}

/** Binary data from the window (an ArrayBuffer, or a typed array), as bytes. */
const bytesOf = (data) =>
  data instanceof ArrayBuffer ? new Uint8Array(data) : ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : null;

/**
 * Keeps an image sent from the window; returns the address the note shows it from. An image for a page open in the
 * card goes straight to the binder instead, since the page saves as you type.
 */
async function keepImage(image, toBinder = false) {
  const ext = IMAGE_TYPES[image?.type];
  if (!ext) return { error: 'Use a PNG, JPEG, GIF or WebP image.' };
  const bytes = bytesOf(image.data);
  if (!bytes?.byteLength) return { error: 'The image was empty.' };
  if (bytes.byteLength > MAX_IMAGE) return { error: 'Images can be up to 25 MB.' };
  if (toBinder) {
    try {
      const url = await uploadBytes(bytes, image.type);
      const name = UPLOADED.exec(url)?.[1];
      return name && IMAGE_NAME.test(name) ? { src: BINDER_IMAGE_PREFIX + name } : { error: 'The binder did not accept the image.' };
    } catch (err) {
      return { error: err instanceof Offline ? 'Images go straight into the binder, so they need Mewby running.' : String(err.message || err) };
    }
  }
  const name = `${randomUUID()}.${ext}`;
  mkdirSync(files.images(), { recursive: true });
  await writeFile(path.join(files.images(), name), bytes);
  return { src: IMAGE_PREFIX + name };
}

/**
 * Clears away kept images that nothing uses: not the card (`keep`), not a note waiting to be filed, not a note
 * the binder refused. Anything newer than a day stays too, so an image copied from an earlier note can still be
 * pasted into the next one.
 */
async function tidyImages(keep) {
  const dir = files.images();
  if (!existsSync(dir)) return;
  const failed = readJson(files.failed(), []);
  const used = new Set(
    [...keep, ...localImages({ content: [...queue, ...(Array.isArray(failed) ? failed : [])].map((item) => item?.content) }).map((n) => n.attrs.src)]
      .map(imageName)
      .filter(Boolean),
  );
  for (const name of await readdir(dir)) {
    if (!IMAGE_NAME.test(name) || used.has(name)) continue;
    const file = path.join(dir, name);
    try {
      if (Date.now() - (await stat(file)).mtimeMs > IMAGE_GRACE) await unlink(file);
    } catch {
      /* already gone */
    }
  }
}

/** Serves kept images to the window, and the binder's images for a page open in it; nothing else. */
async function serveImage(request) {
  const { host, pathname } = new URL(request.url);
  const name = pathname.slice(1);
  if (!IMAGE_NAME.test(name)) return new Response(null, { status: 404 });
  if (host === 'binder') {
    try {
      const res = await fetch(`${SERVER}/uploads/${name}`, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) return new Response(null, { status: 404 });
      return new Response(await res.arrayBuffer(), {
        headers: {
          'Content-Type': IMAGE_MIME[path.extname(name).slice(1)],
          'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
        },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  }
  if (host !== 'note') return new Response(null, { status: 404 });
  try {
    const data = await readFile(path.join(files.images(), name));
    return new Response(data, {
      headers: {
        'Content-Type': IMAGE_MIME[path.extname(name).slice(1)],
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

/* ---------------- dictation ---------------- */

const SPEECH_OFFLINE = 'Dictation needs the Mewby binder server, which isn’t running.';

/** Whether dictation can run: set up and served, then the microphone allowed (macOS asks the first time). */
async function speechStatus() {
  let status;
  try {
    const res = await fetch(`${SERVER}/api/speech`, { signal: AbortSignal.timeout(3000) });
    status = await res.json();
  } catch {
    return { ready: false, reason: SPEECH_OFFLINE };
  }
  if (!status?.ready) return { ready: false, reason: String(status?.reason ?? 'Dictation isn’t available.') };
  // Tests feed a recording in place of the microphone, and must never put a permission prompt on the screen.
  if (process.platform === 'darwin' && !ISOLATED) {
    const mic = systemPreferences.getMediaAccessStatus('microphone');
    if (mic === 'denied' || mic === 'restricted') return { ready: false, reason: MIC_BLOCKED };
    if (mic !== 'granted' && !(await systemPreferences.askForMediaAccess('microphone'))) return { ready: false, reason: MIC_BLOCKED };
  }
  return { ready: true };
}

/** Writes a recording down; a draft is the recording so far, while still listening ({ skipped } when Whisper is busy). */
async function transcribeSpeech(wav, draft = false) {
  const bytes = bytesOf(wav);
  if (!bytes?.byteLength) return { error: 'The recording was empty.' };
  if (bytes.byteLength > 25 * 1024 * 1024) return { error: 'That recording is too long. Try a shorter one.' };
  let res;
  try {
    res = await fetch(`${SERVER}/api/transcribe${draft ? '?draft=1' : ''}`, {
      method: 'POST',
      headers: { 'Content-Type': 'audio/wav' },
      body: bytes,
      signal: AbortSignal.timeout(6 * 60_000),
    });
  } catch {
    return { error: SPEECH_OFFLINE };
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) return { error: String(body?.error ?? `Dictation failed (${res.status}).`) };
  if (draft && body === null) return { skipped: true };
  return { text: String(body?.text ?? ''), language: typeof body?.language === 'string' ? body.language : null };
}

/* ---------------- Ask Claude ---------------- */

const AI_OFFLINE = 'Ask Claude needs the Mewby binder server, which isn’t running.';
const asking = new Map(); // request id -> AbortController, so Stop in the card stops the Claude CLI

async function aiStatus() {
  try {
    const res = await fetch(`${SERVER}/api/ai`, { signal: AbortSignal.timeout(3000) });
    const status = await res.json();
    return status?.ready ? { ready: true } : { ready: false, reason: String(status?.reason ?? 'Ask Claude isn’t available.') };
  } catch {
    return { ready: false, reason: AI_OFFLINE };
  }
}

/**
 * Asks Claude through the binder's server. With `onText` the answer comes as Claude writes it: each piece goes to
 * `onText` as it arrives, and the whole answer is returned at the end.
 */
async function askClaude(id, request, onText) {
  const prompt = typeof request?.prompt === 'string' ? request.prompt : '';
  const context = typeof request?.context === 'string' ? request.context : '';
  const task = ['tidy', 'chat', 'diagram', 'mewby'].includes(request?.task) ? request.task : undefined;
  const tidy = task === 'tidy';
  if (tidy ? !context.trim() : !prompt.trim()) return { error: tidy ? 'There’s nothing to tidy.' : 'Ask Claude something first.' };
  const stop = new AbortController();
  asking.get(id)?.abort();
  asking.set(id, stop);
  try {
    const res = await fetch(`${SERVER}/api/ai${onText ? '/stream' : ''}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, context, task }),
      signal: AbortSignal.any([stop.signal, AbortSignal.timeout(4 * 60_000)]),
    });
    if (!onText || !res.ok || !res.body) {
      const body = await res.json().catch(() => null);
      if (!res.ok) return { error: String(body?.error ?? `Claude couldn’t answer (${res.status}).`) };
      return { text: String(body?.text ?? '') };
    }
    // One JSON object a line: {text} as Claude writes, then {done, text} with the whole answer, or {error}.
    const decoder = new TextDecoder();
    let pending = '';
    const read = (line) => {
      if (!line.trim()) return null;
      const event = JSON.parse(line);
      if (typeof event?.error === 'string') return { error: event.error };
      if (event?.done) return { text: String(event.text ?? '') };
      if (typeof event?.text === 'string' && event.text) onText(event.text);
      return null;
    };
    for await (const chunk of res.body) {
      pending += decoder.decode(chunk, { stream: true });
      let end;
      while ((end = pending.indexOf('\n')) >= 0) {
        const result = read(pending.slice(0, end));
        pending = pending.slice(end + 1);
        if (result) return result;
      }
    }
    return read(pending + decoder.decode()) ?? { error: 'Claude stopped before finishing. Try again.' };
  } catch {
    return { error: stop.signal.aborted ? 'Stopped.' : AI_OFFLINE };
  } finally {
    if (asking.get(id) === stop) asking.delete(id);
  }
}

/** Where a note goes. Notes kept by an earlier version of the app name only a folder. */
const targetOf = (item) => item.target ?? { kind: 'folder', id: item.folderId, title: item.folderTitle };

function newPage(parentId, item) {
  // A note can hold images shown from the binder (what was on a page that was deleted while open in the card).
  const content = forBinder(item.content);
  return call('/api/nodes', { method: 'POST', body: JSON.stringify({ kind: 'page', parentId, title: item.title, content }) });
}

/** Files one note as a new page in its folder. Falls back to Quick notes when that folder has been deleted. */
async function deliver(item) {
  const target = targetOf(item);
  let folder = target.id === QUICK_ID ? await ensureQuickFolder() : { id: target.id, title: target.title };
  await sendImages(item);
  let res = await newPage(folder.id, item);
  let fellBack = false;
  if (res.status === 404) {
    folder = await ensureQuickFolder();
    res = await newPage(folder.id, item);
    fellBack = true;
  }
  if (!res.ok || !res.body?.id) throw new Error(res.body?.error ?? `The binder did not accept the note (${res.status}).`);
  return { pageId: res.body.id, target: { kind: 'folder', ...folder }, fellBack };
}

/* ---------------- a page open in the quick note ---------------- */

// A page picked on the tab opens in the card itself and saves as you type, through the binder's server. Its
// images are shown through the tabs-image scheme as tabs-image://binder/<name>, and stored as /uploads/<name>.
const PAGE_ID = /^[\w-]{1,64}$/;
const PAGE_OFFLINE = 'Mewby isn’t running, so the page can’t be reached.';

/** A copy of a document with each image address passed through `change` (which returns null to keep it). */
function mapImages(node, change) {
  if (Array.isArray(node)) return node.map((n) => mapImages(n, change));
  if (!node || typeof node !== 'object') return node;
  const out = { ...node };
  if (node.type === 'image' && typeof node.attrs?.src === 'string') {
    const src = change(node.attrs.src);
    if (src) out.attrs = { ...node.attrs, src };
  }
  if (Array.isArray(node.content)) out.content = node.content.map((n) => mapImages(n, change));
  return out;
}
const UPLOADED = /^\/uploads\/([^/?#]+)$/;
const forWindow = (doc) =>
  mapImages(doc, (src) => {
    const name = UPLOADED.exec(src)?.[1];
    return name && IMAGE_NAME.test(name) ? BINDER_IMAGE_PREFIX + name : null;
  });
const forBinder = (doc) =>
  mapImages(doc, (src) => {
    const name = src.startsWith(BINDER_IMAGE_PREFIX) ? src.slice(BINDER_IMAGE_PREFIX.length) : '';
    return IMAGE_NAME.test(name) ? `/uploads/${name}` : null;
  });

const pageFor = (node) => ({
  id: String(node.id),
  title: String(node.title ?? ''),
  icon: typeof node.icon === 'string' ? node.icon : null,
  content: node.content && typeof node.content === 'object' ? forWindow(node.content) : null,
  version: String(node.version ?? ''),
});

const gone = (status) =>
  status === 404 ? { error: 'This page no longer exists.', gone: true } : status === 410 ? { error: 'This page is in Trash.', gone: true } : null;

/** Runs a request for the open page; a binder that can't be reached comes back as { offline }, not a throw. */
async function forPage(run) {
  try {
    return await run();
  } catch (err) {
    if (err instanceof Offline) return { error: PAGE_OFFLINE, offline: true };
    return { error: String(err?.message || err) };
  }
}

const openPage = (id) =>
  forPage(async () => {
    if (typeof id !== 'string' || !PAGE_ID.test(id)) return { error: 'That page can’t be opened.' };
    const res = await call(`/api/nodes/${id}`);
    if (gone(res.status)) return gone(res.status);
    if (!res.ok || res.body?.kind !== 'page') return { error: res.body?.error ?? `The page could not be opened (${res.status}).` };
    return { page: pageFor(res.body) };
  });

/**
 * A new, empty page in a folder or page, made in the binder straight away (the sidebar's New page inside). Quick
 * notes, made if need be, takes it when none is given or that one has gone.
 */
const makePage = (parentId) =>
  forPage(async () => {
    const create = (parent) => call('/api/nodes', { method: 'POST', body: JSON.stringify({ kind: 'page', parentId: parent, title: '' }) });
    const given = typeof parentId === 'string' && parentId !== QUICK_ID && PAGE_ID.test(parentId) ? parentId : null;
    let res = await create(given ?? (await ensureQuickFolder()).id);
    if (given && res.status === 404) res = await create((await ensureQuickFolder()).id);
    if (!res.ok || res.body?.kind !== 'page') return { error: res.body?.error ?? `The page could not be made (${res.status}).` };
    online = true;
    void refreshStatus();
    return { page: pageFor(res.body) };
  });

/* ---------------- the card sidebar's row menu: rename, move, Trash ---------------- */

const NODE_KINDS = new Set(['folder', 'page', 'canvas', 'workbook']);
const nodeGone = (status) => (status === 404 ? { error: 'That’s no longer in the binder.', gone: true } : null);

/** Renames a folder, page, canvas or workbook. */
const renameNode = (id, title) =>
  forPage(async () => {
    if (typeof id !== 'string' || !PAGE_ID.test(id) || typeof title !== 'string') return { error: 'That can’t be renamed.' };
    const res = await call(`/api/nodes/${id}`, { method: 'PATCH', body: JSON.stringify({ title: title.trim().slice(0, 200) }) });
    if (nodeGone(res.status)) return nodeGone(res.status);
    if (!res.ok) return { error: res.body?.error ?? `It couldn’t be renamed (${res.status}).` };
    online = true;
    void refreshStatus();
    return { ok: true };
  });

/**
 * Moves a folder, page, canvas or workbook, as the binder's sidebar does: `into` a folder or page (last in it; null is
 * the top level), or just `before` or `after` another one, beside it. A folder holds anything, a page holds pages,
 * canvases and workbooks, and a canvas or a workbook holds nothing.
 */
const moveNodeTo = (id, to) =>
  forPage(async () => {
    if (typeof id !== 'string' || !PAGE_ID.test(id) || !to || typeof to !== 'object') return { error: 'That can’t be moved.' };
    const res = await call('/api/tree');
    if (!res.ok || !Array.isArray(res.body)) return { error: `The binder couldn’t be read (${res.status}).` };
    const tree = res.body.filter((n) => n && typeof n.id === 'string' && NODE_KINDS.has(n.kind));
    const node = tree.find((n) => n.id === id);
    if (!node) return { error: 'That’s no longer in the binder.', gone: true };
    const kids = (parentId) => tree.filter((n) => (n.parentId ?? null) === parentId && n.id !== id).sort((a, b) => a.position - b.position);
    const holds = (parent) => !parent || parent.kind === 'folder' || (parent.kind === 'page' && node.kind !== 'folder');
    let parentId;
    let position;
    if ('into' in to) {
      parentId = to.into === null ? null : typeof to.into === 'string' && PAGE_ID.test(to.into) ? to.into : undefined;
      if (parentId === undefined) return { error: 'That can’t be moved there.' };
      const parent = parentId ? tree.find((n) => n.id === parentId) : null;
      if (parentId && !parent) return { error: 'Where it was going is no longer in the binder.' };
      if (!holds(parent)) return { error: parent.kind === 'page' ? 'A page can’t hold a folder.' : `A ${parent.kind} can’t hold anything.` };
      position = Math.max(0, ...kids(parentId).map((n) => n.position)) + 1;
    } else {
      const besideId = 'before' in to ? to.before : to.after;
      const beside = typeof besideId === 'string' ? tree.find((n) => n.id === besideId) : null;
      if (!beside || beside.id === id) return { error: 'That can’t be moved there.' };
      parentId = beside.parentId ?? null;
      const parent = parentId ? tree.find((n) => n.id === parentId) : null;
      if (!holds(parent)) return { error: 'A page can’t hold a folder.' };
      const siblings = kids(parentId);
      const i = siblings.findIndex((n) => n.id === beside.id);
      const neighbour = 'before' in to ? siblings[i - 1] : siblings[i + 1];
      position = neighbour ? (neighbour.position + beside.position) / 2 : beside.position + ('before' in to ? -1 : 1);
    }
    if (parentId === id) return { error: 'Nothing can be moved inside itself.' };
    const moved = await call(`/api/nodes/${id}/move`, { method: 'POST', body: JSON.stringify({ parentId, position }) });
    if (!moved.ok) return { error: moved.body?.error ?? `It couldn’t be moved (${moved.status}).` };
    online = true;
    void refreshStatus();
    return { ok: true };
  });

/** Moves a folder, page, canvas or workbook to the binder's Trash, with everything in it; `ids` is all that went. */
const trashNodeById = (id) =>
  forPage(async () => {
    if (typeof id !== 'string' || !PAGE_ID.test(id)) return { error: 'That can’t be moved to Trash.' };
    const res = await call(`/api/nodes/${id}`, { method: 'DELETE' });
    if (!res.ok) return { error: res.body?.error ?? `It couldn’t be moved to Trash (${res.status}).` };
    online = true;
    void refreshStatus();
    return { ids: Array.isArray(res.body?.trashed) ? res.body.trashed.filter((x) => typeof x === 'string') : [id] };
  });

/** Brings one back out of Trash (Undo). */
const restoreNodeById = (id) =>
  forPage(async () => {
    if (typeof id !== 'string' || !PAGE_ID.test(id)) return { error: 'That can’t be brought back.' };
    const res = await call(`/api/nodes/${id}/restore`, { method: 'POST' });
    if (!res.ok) return { error: res.body?.error ?? `It couldn’t be brought back (${res.status}).` };
    online = true;
    void refreshStatus();
    return { ok: true };
  });

let statusTimer = null;
/** The tab's list shows recent pages: refresh it a little after the open page is saved. */
function refreshStatusSoon() {
  clearTimeout(statusTimer);
  statusTimer = setTimeout(refreshStatus, 2500);
}

const savePage = (id, patch) =>
  forPage(async () => {
    if (typeof id !== 'string' || !PAGE_ID.test(id) || !patch || typeof patch !== 'object') return { error: 'Not allowed.' };
    const body = {};
    if (typeof patch.title === 'string') body.title = patch.title.slice(0, 300);
    if (patch.content !== undefined) {
      const { content } = patch;
      if (!content || typeof content !== 'object' || content.type !== 'doc' || JSON.stringify(content).length > 4_000_000) {
        return { error: 'This page could not be read. Copy its text somewhere safe.' };
      }
      body.content = forBinder(content);
      if (typeof patch.baseVersion === 'string') body.baseVersion = patch.baseVersion;
    }
    if (!Object.keys(body).length) return { error: 'Nothing to save.' };
    const res = await call(`/api/nodes/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    if (res.status === 409 && res.body?.node) return { conflict: pageFor(res.body.node) };
    if (res.status === 404) return gone(404);
    if (!res.ok) return { error: res.body?.error ?? `The page could not be saved (${res.status}).` };
    online = true;
    refreshStatusSoon();
    return { saved: { version: String(res.body.version ?? ''), title: String(res.body.title ?? '') } };
  });

const pageVersion = (id) =>
  forPage(async () => {
    if (typeof id !== 'string' || !PAGE_ID.test(id)) return { error: 'Not allowed.' };
    const res = await call(`/api/nodes/${id}/version`);
    if (gone(res.status)) return gone(res.status);
    if (!res.ok) return { error: res.body?.error ?? `The page could not be checked (${res.status}).` };
    return { version: String(res.body.version ?? ''), title: String(res.body.title ?? '') };
  });

/* ---------------- the companion's name ---------------- */

// The names given to companions (src/lib/companionNames.ts keeps the same rules for the binder): the server's `names`
// setting, JSON from a companion's id to its name. A companion without one is Mewby, or goes by its own (OWN_NAMES).
// The bubble keeps them in state.json too (state.names), so the menu and the chat know them with the binder closed,
// and keeps a name given here in state.namesPending ({ id: name, or null to take it away }) until the binder has it.
// Sending only those, laid over the binder's latest, means a name given in the binder meanwhile isn't lost.
const DEFAULT_COMPANION_NAME = 'Mewby';
// The companions with a name of their own, gone by until they're given another: the Avatar's ownName in
// floating/companions (this process can't import those). Called Mewby, one of these keeps that as its name.
const OWN_NAMES = { orange: 'Orange' };
const NAME_MAX = 24;
const COMPANION_ID = /^[a-z][a-z-]{0,23}$/;

/** What a companion goes by until it's given a name: its own, or Mewby. */
const defaultName = (id) => OWN_NAMES[canonicalCompanion(id)] ?? DEFAULT_COMPANION_NAME;

/** A name as typed, tidied: one line, no markup characters, at most 24 characters. Null when nothing is left. */
function cleanName(text) {
  if (typeof text !== 'string') return null;
  const name = text
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Counted in characters (code points), as the server counts them, so an emoji is never cut in half.
  return Array.from(name).slice(0, NAME_MAX).join('').trim() || null;
}

/** The setting as stored, read: anything that isn't a name for an id is left out, and so is a companion's default. */
function readNames(value) {
  let parsed = value;
  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch {
      return {};
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const names = {};
  for (const [id, name] of Object.entries(parsed)) {
    const clean = cleanName(name);
    if (COMPANION_ID.test(id) && clean && clean !== defaultName(id)) names[id] = clean;
  }
  return names;
}

/** What the companion in the bubble (or another) is called. */
const companionName = (id = state.companion) => readNames(state.names)[canonicalCompanion(id)] ?? defaultName(id);

/** The names with the pending ones laid over them. */
function withPending(names, pending) {
  const next = { ...names };
  for (const [id, name] of Object.entries(pending ?? {})) {
    if (!COMPANION_ID.test(id)) continue;
    const clean = cleanName(name);
    if (clean && clean !== defaultName(id)) next[id] = clean;
    else delete next[id];
  }
  return next;
}

/** Everything that shows the name: the card (the chat's header, the bubble's label) and the menus. */
function nameChanged() {
  send('float:layout', layout());
  updateTray();
}

/** Names the companion in the bubble, or with an empty name gives it back its default. Returns what it's called. */
function nameCompanion(name) {
  const id = canonicalCompanion(state.companion);
  const clean = cleanName(name);
  const given = clean && clean !== defaultName(id) ? clean : null;
  if ((readNames(state.names)[id] ?? null) === given) return companionName();
  state.namesPending = { ...(state.namesPending ?? {}), [id]: given };
  state.names = withPending(readNames(state.names), { [id]: given });
  saveState();
  nameChanged();
  void syncNames();
  return companionName();
}

let syncingNames = false;
/** Keeps the names in step with the binder's: names given here go to it, and its names come here. */
async function syncNames() {
  if (syncingNames) return;
  syncingNames = true;
  try {
    const { ok, body } = await call('/api/settings');
    if (!ok) return;
    const pending = { ...(state.namesPending ?? {}) };
    const sending = Object.keys(pending).length > 0;
    const theirs = readNames(body?.names ?? {});
    let names = theirs;
    if (sending) {
      names = withPending(theirs, pending);
      const saved = await call('/api/settings', { method: 'PUT', body: JSON.stringify({ names: JSON.stringify(names) }) });
      if (!saved.ok) return;
      // Named again while sending: that one goes next time.
      for (const [id, name] of Object.entries(pending)) if (state.namesPending?.[id] === name) delete state.namesPending[id];
      names = withPending(names, state.namesPending);
    }
    if (JSON.stringify(names) === JSON.stringify(readNames(state.names))) {
      if (sending) saveState();
      return;
    }
    state.names = names;
    saveState();
    nameChanged();
  } catch {
    /* the binder isn't running: try again next time */
  } finally {
    syncingNames = false;
  }
}

/* ---------------- a canvas open in the quick note ---------------- */

// A canvas opens in the card like a page and saves as you draw, through the binder's server. Its pictures are
// shown as tabs-image://binder/<name> and stored as /uploads/<name>, as a page's are.
const isScene = (v) => !!v && typeof v === 'object' && v.type === 'excalidraw' && Array.isArray(v.elements) && !!v.files && typeof v.files === 'object';
const MAX_SCENE = 8_000_000;

/** A copy of a scene with each picture's address passed through `change` (null drops the picture). */
function mapSceneFiles(scene, change) {
  const files = {};
  for (const [id, f] of Object.entries(scene.files)) {
    const url = f && typeof f.url === 'string' ? change(f.url) : null;
    if (url) files[id] = { mimeType: String(f.mimeType ?? ''), url, created: Number(f.created) || 0 };
  }
  return { ...scene, files };
}
const sceneForWindow = (scene) =>
  mapSceneFiles(scene, (url) => {
    const name = UPLOADED.exec(url)?.[1];
    return name && IMAGE_NAME.test(name) ? BINDER_IMAGE_PREFIX + name : null;
  });
const sceneForBinder = (scene) =>
  mapSceneFiles(scene, (url) => {
    const name = url.startsWith(BINDER_IMAGE_PREFIX) ? url.slice(BINDER_IMAGE_PREFIX.length) : '';
    return IMAGE_NAME.test(name) ? `/uploads/${name}` : null;
  });

const canvasFor = (node) => ({
  id: String(node.id),
  title: String(node.title ?? ''),
  content: isScene(node.content) ? sceneForWindow(node.content) : null,
  version: String(node.version ?? ''),
});

const canvasGone = (status) =>
  status === 404 ? { error: 'This canvas no longer exists.', gone: true } : status === 410 ? { error: 'This canvas is in Trash.', gone: true } : null;

const openCanvas = (id) =>
  forPage(async () => {
    if (typeof id !== 'string' || !PAGE_ID.test(id)) return { error: 'That canvas can’t be opened.' };
    const res = await call(`/api/nodes/${id}`);
    if (canvasGone(res.status)) return canvasGone(res.status);
    if (!res.ok || res.body?.kind !== 'canvas') return { error: res.body?.error ?? `The canvas could not be opened (${res.status}).` };
    return { canvas: canvasFor(res.body) };
  });

const saveCanvas = (id, patch) =>
  forPage(async () => {
    if (typeof id !== 'string' || !PAGE_ID.test(id) || !patch || typeof patch !== 'object') return { error: 'Not allowed.' };
    const body = {};
    if (typeof patch.title === 'string') body.title = patch.title.slice(0, 300);
    if (patch.content !== undefined) {
      if (!isScene(patch.content) || JSON.stringify(patch.content).length > MAX_SCENE) return { error: 'This canvas could not be read, so it wasn’t saved.' };
      body.content = sceneForBinder(patch.content);
      if (typeof patch.baseVersion === 'string') body.baseVersion = patch.baseVersion;
    }
    if (!Object.keys(body).length) return { error: 'Nothing to save.' };
    const res = await call(`/api/nodes/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    if (res.status === 409 && res.body?.node) return { conflict: canvasFor(res.body.node) };
    if (res.status === 404) return canvasGone(404);
    if (!res.ok) return { error: res.body?.error ?? `The canvas could not be saved (${res.status}).` };
    online = true;
    refreshStatusSoon();
    return { saved: { version: String(res.body.version ?? ''), title: String(res.body.title ?? ''), updatedAt: Number(res.body.updatedAt) || 0 } };
  });

/**
 * A new, empty canvas in a folder or page (Quick notes, made if need be, when none is given or it has gone), named
 * `title` when given (a diagram's canvas is).
 */
const newCanvas = (folderId, title) =>
  forPage(async () => {
    const name = typeof title === 'string' ? title.trim().slice(0, 200) : '';
    const create = (parentId) => call('/api/nodes', { method: 'POST', body: JSON.stringify({ kind: 'canvas', parentId, title: name }) });
    const given = typeof folderId === 'string' && folderId !== QUICK_ID && PAGE_ID.test(folderId) ? folderId : null;
    let res = await create(given ?? (await ensureQuickFolder()).id);
    if (given && res.status === 404) res = await create((await ensureQuickFolder()).id);
    if (!res.ok || res.body?.kind !== 'canvas') return { error: res.body?.error ?? `The canvas could not be made (${res.status}).` };
    online = true;
    void refreshStatus();
    return { canvas: canvasFor(res.body) };
  });

/** A picture on an open canvas, as bytes for Excalidraw to draw (the window itself can't fetch). */
async function canvasImage(src) {
  const name = typeof src === 'string' && src.startsWith(BINDER_IMAGE_PREFIX) ? src.slice(BINDER_IMAGE_PREFIX.length) : '';
  if (!IMAGE_NAME.test(name)) return { error: 'Not allowed.' };
  try {
    const res = await fetch(`${SERVER}/uploads/${name}`, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) return { error: 'The picture is missing.' };
    return { type: IMAGE_MIME[path.extname(name).slice(1)], data: await res.arrayBuffer() };
  } catch {
    return { error: 'The picture could not be loaded.', offline: true };
  }
}

/* ---------------- a workbook open in the quick note ---------------- */

// A workbook opens in the card like a canvas and saves as you type, through the binder's server. The card checks
// its cells; here only its shape and size are, as the binder's own server does.
const isWorkbook = (v) => !!v && typeof v === 'object' && v.type === 'workbook' && Array.isArray(v.sheets);
const MAX_WORKBOOK = 15_000_000;

const workbookFor = (node) => ({
  id: String(node.id),
  title: String(node.title ?? ''),
  content: isWorkbook(node.content) ? node.content : null,
  version: String(node.version ?? ''),
});

const workbookGone = (status) =>
  status === 404 ? { error: 'This workbook no longer exists.', gone: true } : status === 410 ? { error: 'This workbook is in Trash.', gone: true } : null;

const openWorkbook = (id) =>
  forPage(async () => {
    if (typeof id !== 'string' || !PAGE_ID.test(id)) return { error: 'That workbook can’t be opened.' };
    const res = await call(`/api/nodes/${id}`);
    if (workbookGone(res.status)) return workbookGone(res.status);
    if (!res.ok || res.body?.kind !== 'workbook') return { error: res.body?.error ?? `The workbook could not be opened (${res.status}).` };
    return { workbook: workbookFor(res.body) };
  });

const saveWorkbook = (id, patch) =>
  forPage(async () => {
    if (typeof id !== 'string' || !PAGE_ID.test(id) || !patch || typeof patch !== 'object') return { error: 'Not allowed.' };
    const body = {};
    if (typeof patch.title === 'string') body.title = patch.title.slice(0, 300);
    if (patch.content !== undefined) {
      if (!isWorkbook(patch.content) || JSON.stringify(patch.content).length > MAX_WORKBOOK) return { error: 'This workbook could not be read, so it wasn’t saved.' };
      body.content = patch.content;
      if (typeof patch.baseVersion === 'string') body.baseVersion = patch.baseVersion;
    }
    if (!Object.keys(body).length) return { error: 'Nothing to save.' };
    const res = await call(`/api/nodes/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
    if (res.status === 409 && res.body?.node) return { conflict: workbookFor(res.body.node) };
    if (workbookGone(res.status)) return workbookGone(res.status);
    if (!res.ok) return { error: res.body?.error ?? `The workbook could not be saved (${res.status}).` };
    online = true;
    refreshStatusSoon();
    return { saved: { version: String(res.body.version ?? ''), title: String(res.body.title ?? '') } };
  });

/** A new, empty workbook in a folder or page (Quick notes, made if need be, when none is given or it has gone). */
const newWorkbook = (folderId) =>
  forPage(async () => {
    const create = (parentId) => call('/api/nodes', { method: 'POST', body: JSON.stringify({ kind: 'workbook', parentId, title: '' }) });
    const given = typeof folderId === 'string' && folderId !== QUICK_ID && PAGE_ID.test(folderId) ? folderId : null;
    let res = await create(given ?? (await ensureQuickFolder()).id);
    if (given && res.status === 404) res = await create((await ensureQuickFolder()).id);
    if (!res.ok || res.body?.kind !== 'workbook') return { error: res.body?.error ?? `The workbook could not be made (${res.status}).` };
    online = true;
    void refreshStatus();
    return { workbook: workbookFor(res.body) };
  });

let flushing = false;
let flushTimer = null;

function scheduleFlush() {
  if (!flushTimer) flushTimer = setInterval(flushQueue, 15000);
}

async function flushQueue() {
  if (flushing || !queue.length) return;
  flushing = true;
  try {
    while (queue.length) {
      const item = queue[0];
      try {
        await deliver(item);
        online = true;
      } catch (err) {
        if (err instanceof Offline) {
          online = false;
          break;
        }
        // The server refused this note for good: keep it aside rather than lose it.
        const failed = readJson(files.failed(), []);
        writeJson(files.failed(), [...(Array.isArray(failed) ? failed : []), { ...item, error: String(err.message) }]);
      }
      queue.shift();
      saveQueue();
    }
  } finally {
    flushing = false;
    if (!queue.length && flushTimer) {
      clearInterval(flushTimer);
      flushTimer = null;
    }
    send('float:status', statusPayload());
  }
}

/** Validates a note arriving from the window. */
function readNote(note) {
  if (!note || typeof note !== 'object') return null;
  const { title, content, target } = note;
  if (typeof title !== 'string' || !target || typeof target !== 'object' || target.kind !== 'folder') return null;
  if (typeof target.id !== 'string' || !/^[\w-]{1,64}$/.test(target.id) || typeof target.title !== 'string') return null;
  if (!content || typeof content !== 'object' || content.type !== 'doc') return null;
  if (JSON.stringify(content).length > 2_000_000) return null;
  return {
    id: randomUUID(),
    title: title.slice(0, 300),
    content,
    target: { kind: target.kind, id: target.id, title: target.title.slice(0, 200) },
    createdAt: Date.now(),
  };
}

/* ---------------- window ---------------- */

function createWindow() {
  const closed = boundsFor(false);
  win = new BrowserWindow({
    ...closed,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    // Without this, macOS pushes the window inside the usable screen each time it is shown, which keeps the
    // bubble off the strip beside the Dock and moves it back on every launch. clampAnchor() and boundsFor()
    // keep it on screen and below the menu bar instead.
    enableLargerThanScreen: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hiddenInMissionControl: true,
    show: false,
    title: 'Quick note',
    // An ordinary window, not a macOS panel. A panel is made to take typing without bringing its app forward, and
    // macOS then keeps the keyboard with it after you go to another app; coming back, the click doesn't count as
    // coming back, Mewby isn't made the active app (and macOS refuses to make it so when asked), and Chromium
    // draws no cursor though keys arrive. An ordinary window brings Mewby forward on a click, as any app's does.
    // It still floats over full-screen apps (setVisibleOnAllWorkspaces below).
    //
    // A click on the card while another app is in front reaches the card, rather than only bringing the window
    // forward: the cursor goes where you clicked, and the card asks for the keyboard (float:take-focus).
    acceptFirstMouse: true,
    webPreferences: {
      preload: path.join(here, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  });
  win.setAlwaysOnTop(true, 'floating');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  // The window shows only its own bundled page. Links in a note (web and mail only) open in the default apps.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?:|mailto:)/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event) => event.preventDefault());

  if (ISOLATED) ignoreMouse(true);
  // The page's first frame draws the bubble at its size, before the layout arrives (see firstBubble in App.tsx).
  win.loadFile(path.join(here, 'renderer', 'index.html'), {
    query: { bubble: String(bubble), margin: String(margin()), ...(ISOLATED ? { test: '1' } : {}) },
  });
  win.once('ready-to-show', () => {
    if (!state.hidden) win.showInactive();
  });
  // The window only goes when Mewby quits. ⌘W closes a tab in the note; were it to reach the standard Close Window
  // menu item instead, the window would go and Mewby would quit without saving what was typed.
  win.on('close', (event) => {
    if (!quitting) event.preventDefault();
  });
  // A move whose release never arrived (focus went to another app mid-press) ends here; left going, it would keep
  // the window from letting clicks through to the app underneath, and from taking them back.
  win.on('blur', endDrag);
  win.on('focus', () => focusLog('window key'));
  win.on('blur', () => focusLog('window not key'));
  win.on('closed', () => {
    win = null;
  });
}

const fromWindow = (event) => win && event.sender === win.webContents;

ipcMain.handle('float:layout', (event) => (fromWindow(event) ? layout() : null));
ipcMain.handle('float:status', (event, refresh) => {
  if (!fromWindow(event)) return null;
  return refresh ? refreshStatus() : statusPayload();
});

ipcMain.handle('float:save', async (event, note) => {
  if (!fromWindow(event)) return { status: 'error', message: 'Not allowed.' };
  const item = readNote(note);
  if (!item) return { status: 'error', message: 'This note could not be read. Copy its text somewhere safe and try again.' };
  state.lastTargetId = item.target.id;
  saveState();
  try {
    const result = await deliver(item);
    online = true;
    state.lastTargetId = result.target.id;
    saveState();
    refreshStatus();
    return { status: 'saved', ...result };
  } catch (err) {
    if (err instanceof Offline) {
      online = false;
      // The card's note waits in its tab and tries again itself (see floating/App.tsx): nothing to keep here.
      if (note?.noQueue === true) {
        send('float:status', statusPayload());
        return { status: 'offline' };
      }
      queue.push(item);
      saveQueue();
      scheduleFlush();
      send('float:status', statusPayload());
      return { status: 'queued', pending: queue.length, target: item.target };
    }
    return { status: 'error', message: String(err.message || err) };
  }
});

ipcMain.handle('float:image', (event, image, options) => {
  if (!fromWindow(event)) return { error: 'Not allowed.' };
  return keepImage(image, options?.toBinder === true).catch((err) => ({ error: `The image could not be kept: ${err.message}` }));
});

ipcMain.handle('float:page-open', (event, id) => (fromWindow(event) ? openPage(id) : { error: 'Not allowed.' }));
ipcMain.handle('float:page-save', (event, id, patch) => (fromWindow(event) ? savePage(id, patch) : { error: 'Not allowed.' }));
ipcMain.handle('float:page-version', (event, id) => (fromWindow(event) ? pageVersion(id) : { error: 'Not allowed.' }));
ipcMain.handle('float:page-new', (event, parentId) => (fromWindow(event) ? makePage(parentId) : { error: 'Not allowed.' }));
ipcMain.handle('float:node-rename', (event, id, title) => (fromWindow(event) ? renameNode(id, title) : { error: 'Not allowed.' }));
ipcMain.handle('float:node-move', (event, id, to) => (fromWindow(event) ? moveNodeTo(id, to) : { error: 'Not allowed.' }));
ipcMain.handle('float:node-trash', (event, id) => (fromWindow(event) ? trashNodeById(id) : { error: 'Not allowed.' }));
ipcMain.handle('float:node-restore', (event, id) => (fromWindow(event) ? restoreNodeById(id) : { error: 'Not allowed.' }));
ipcMain.handle('float:companion-name', (event, name) => (fromWindow(event) ? { name: nameCompanion(name) } : { error: 'Not allowed.' }));
ipcMain.handle('float:canvas-open', (event, id) => (fromWindow(event) ? openCanvas(id) : { error: 'Not allowed.' }));
ipcMain.handle('float:canvas-save', (event, id, patch) => (fromWindow(event) ? saveCanvas(id, patch) : { error: 'Not allowed.' }));
ipcMain.handle('float:canvas-new', (event, folderId, title) => (fromWindow(event) ? newCanvas(folderId, title) : { error: 'Not allowed.' }));
ipcMain.handle('float:canvas-image', (event, src) => (fromWindow(event) ? canvasImage(src) : { error: 'Not allowed.' }));
ipcMain.handle('float:workbook-open', (event, id) => (fromWindow(event) ? openWorkbook(id) : { error: 'Not allowed.' }));
ipcMain.handle('float:workbook-save', (event, id, patch) => (fromWindow(event) ? saveWorkbook(id, patch) : { error: 'Not allowed.' }));
ipcMain.handle('float:workbook-new', (event, folderId) => (fromWindow(event) ? newWorkbook(folderId) : { error: 'Not allowed.' }));

// The folder or page picked on the tab is where the card starts next time.
ipcMain.on('float:target', (event, id) => {
  if (!fromWindow(event) || typeof id !== 'string' || !PAGE_ID.test(id) || state.lastTargetId === id) return;
  state.lastTargetId = id;
  saveState();
});

ipcMain.handle('float:speech', (event) => (fromWindow(event) ? speechStatus() : { ready: false, reason: 'Not allowed.' }));
ipcMain.handle('float:transcribe', (event, wav, draft) => (fromWindow(event) ? transcribeSpeech(wav, draft === true) : { error: 'Not allowed.' }));
ipcMain.handle('float:ai', (event) => (fromWindow(event) ? aiStatus() : { ready: false, reason: 'Not allowed.' }));
ipcMain.handle('float:ask', (event, id, request) => (fromWindow(event) && typeof id === 'string' ? askClaude(id, request) : { error: 'Not allowed.' }));
// The same, with the answer sent to the window piece by piece as Claude writes it.
ipcMain.handle('float:ask-stream', (event, id, request) => {
  if (!fromWindow(event) || typeof id !== 'string') return { error: 'Not allowed.' };
  const to = event.sender;
  return askClaude(id, request, (text) => {
    if (!to.isDestroyed()) to.send('float:ask-text', id, text);
  });
});
ipcMain.on('float:ask-stop', (event, id) => {
  if (fromWindow(event)) asking.get(String(id))?.abort();
});

// Saved chats about a binder page, for a page tab's chat: kept with the page by the notes server (server/chats.ts),
// which checks what is said in them.
async function chatCall(pathname, init) {
  try {
    const res = await call(pathname, init);
    if (!res.ok) return { error: res.body?.error ?? 'That didn’t work.', gone: res.status === 404 };
    return res.body;
  } catch {
    return { error: 'Mewby’s binder isn’t running just now.' };
  }
}
const okChat = (id) => typeof id === 'string' && PAGE_ID.test(id);
ipcMain.handle('float:chats', (event, pageId) =>
  fromWindow(event) && okChat(pageId) ? chatCall(`/api/chats?page=${encodeURIComponent(pageId)}`) : { error: 'Not allowed.' },
);
ipcMain.handle('float:chat', (event, id) => (fromWindow(event) && okChat(id) ? chatCall(`/api/chats/${encodeURIComponent(id)}`) : { error: 'Not allowed.' }));
ipcMain.handle('float:chat-save', (event, id, pageId, turns) => {
  if (!fromWindow(event) || !okChat(id) || !okChat(pageId) || !Array.isArray(turns) || turns.length > 600) return { error: 'Not allowed.' };
  return chatCall(`/api/chats/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ pageId, turns }) });
});
ipcMain.handle('float:chat-delete', (event, id) =>
  fromWindow(event) && okChat(id) ? chatCall(`/api/chats/${encodeURIComponent(id)}`, { method: 'DELETE' }) : { error: 'Not allowed.' },
);

ipcMain.on('float:tidy-images', (event, keep) => {
  if (fromWindow(event) && Array.isArray(keep)) tidyImages(keep.filter((k) => typeof k === 'string')).catch(() => {});
});

ipcMain.on('float:open', (event, next) => {
  if (fromWindow(event)) setOpen(Boolean(next));
});

// A click on the card should give the floating window the keyboard while another app is in front; in case macOS
// hasn't (it's slow to, now and then), the card asks for it on every press too.
ipcMain.on('float:take-focus', (event) => {
  if (!fromWindow(event) || !open) return;
  takeKeyboard();
});

ipcMain.on('float:drag', (event, phase) => {
  if (!fromWindow(event)) return;
  const cursor = screen.getCursorScreenPoint();
  if (phase === 'start') {
    endWalk(false);
    const [x, y] = win.getPosition();
    dragging = { dx: cursor.x - x, dy: cursor.y - y };
    ignoreMouse(false, 'move starts');
  } else if (phase === 'move' && dragging) {
    win.setPosition(Math.round(cursor.x - dragging.dx), Math.round(cursor.y - dragging.dy));
  } else if (phase === 'end') endDrag();
});

/** A move of the window ends: where it was left is kept, and the card fits the room there. */
function endDrag() {
  if (!dragging || !win || win.isDestroyed()) return;
  dragging = null;
  // Dropped mid-stroll, where it was left is its new spot.
  state.anchor = clampAnchor(anchorFromWindow());
  strollDx = 0;
  saveState();
  // Open, the card re-fits to the room where it was dropped (and turns toward the middle of the screen).
  win.setBounds(boundsFor(open));
  if (open) send('float:layout', layout());
}

// Resizing: the window grows to the room available once, the card follows the pointer inside it (no window
// moves mid-gesture, so nothing jitters), and the window shrinks back around the card's new size at the end.
ipcMain.on('float:resize', (event, phase, size) => {
  if (!fromWindow(event) || !open) return;
  if (phase === 'start' && !resizing) {
    resizing = true;
    ignoreMouse(false, 'resize starts');
    win.setBounds(boundsFor(true, { expand: true }));
  } else if (phase === 'end' && resizing) {
    resizing = false;
    const { max } = geometry;
    if (size && Number.isFinite(size.width) && Number.isFinite(size.height)) {
      state[cardKey()] = {
        width: Math.round(Math.max(MIN_CARD.width, Math.min(size.width, max.width) - sidebar)),
        height: Math.round(Math.max(MIN_CARD.height, Math.min(size.height, max.height))),
      };
      saveState();
    }
    win.setBounds(boundsFor(true));
    send('float:layout', layout());
  }
});

/**
 * A file dragged in from another app (a screenshot thumbnail, a photo from Finder) brings no mouse moves with it,
 * so a window letting the mouse through would never see it arrive. While the note is open, the window watches the
 * pointer itself and holds on to the mouse whenever it is over the card, so a drop lands in the note. The first
 * ordinary mouse move hands control back to the window's own hover tracking.
 */
function overCard(point) {
  const b = win.getBounds();
  const { card } = geometry;
  const m = margin();
  const top = (align.v === 'up' ? b.y + m : b.y + b.height - m - card.height) + TAB_STRIP;
  const bottom = align.v === 'up' ? b.y + m + card.height : b.y + b.height - m;
  return point.x >= b.x + m && point.x < b.x + b.width - m && point.y >= top && point.y < bottom;
}

function watchForDrops() {
  setInterval(() => {
    if (!win || !open || ISOLATED || dragging || resizing || !win.isVisible()) return;
    const over = overCard(screen.getCursorScreenPoint());
    if (over && ignoring) {
      ignoreMouse(false, 'pointer resting on card');
      lent = true;
    } else if (!over && lent) ignoreMouse(true, 'pointer left card');
  }, 150);
}

// The showing tab changed between a note or page, a canvas and a workbook: the card takes that kind's size.
ipcMain.on('float:mode', (event, mode) => {
  if (!fromWindow(event)) return;
  const next = mode === 'canvas' || mode === 'workbook' ? mode : 'note';
  if (next === cardMode) return;
  cardMode = next;
  if (!open || resizing) return;
  win.setBounds(boundsFor(true));
  send('float:layout', layout());
});

// The card's sidebar opened (its width) or closed (0): the card grows or shrinks by it, on the side away from the
// bubble, so the note stays where it was.
ipcMain.on('float:sidebar', (event, width) => {
  if (!fromWindow(event)) return;
  const next = Number.isFinite(width) ? Math.round(Math.min(MAX_SIDEBAR, Math.max(0, width))) : 0;
  if (next === sidebar) return;
  sidebar = next;
  if (!open || resizing) return;
  win.setBounds(boundsFor(true));
  send('float:layout', layout());
});

ipcMain.on('float:diag', (event, line) => {
  if (fromWindow(event) && typeof line === 'string') focusLog(`card: ${line.slice(0, 200)}`);
});

ipcMain.on('float:passthrough', (event, ignore) => {
  if (!fromWindow(event) || dragging || resizing) return;
  ignoreMouse(Boolean(ignore), 'card says');
});

// A pinch over the companion: the size it has reached (see setBubble).
ipcMain.on('float:bubble', (event, size) => {
  if (fromWindow(event) && Number.isFinite(size)) setBubble(size);
});

/** What the card says it holds, as one of the kinds the binder opens. */
function heldKind(kind) {
  return kind === 'canvas' || kind === 'workbook' ? kind : 'page';
}

/** Opens the binder in the browser, at a page, canvas or workbook when given one. */
function openBinder(id, kind = 'page') {
  const at = typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id) ? `/#/${kind === 'canvas' ? 'c' : kind === 'workbook' ? 'w' : 'p'}/${id}` : '/';
  shell.openExternal(SERVER + at);
}

ipcMain.on('float:binder', (event, id, kind) => {
  if (fromWindow(event)) openBinder(id, heldKind(kind));
});

/** Opens the binder in the browser at one of its own addresses, such as /#/reminders. */
function openBinderAt(at) {
  shell.openExternal(SERVER + at);
}

/* ---------------- reminders ---------------- */

// Every few seconds the app asks the binder's server what is due, alerts for it, and tells the card how many are
// overdue (the bell on the companion). TABS_REMINDER_POLL sets how often, for tests.
const REMINDER_POLL = Math.max(300, Number(process.env.TABS_REMINDER_POLL) || 3000);
// In tests (FLOAT_TEST_ISOLATE) notifications are written down instead of shown: to this file, when given.
const NOTIFY_LOG = process.env.TABS_TEST_NOTIFY_LOG || '';
// More than this many due at once (after a sleep, say) come as one notification.
const GROUP_OVER = 2;
const REMINDER_ID = /^[\w-]{1,64}$/;
let reminderPulse = { stamp: '', open: 0 };
let checkingReminders = false;
/** Notifications showing, kept so their clicks and buttons still arrive (and, in tests, what they would show). */
const notices = new Map();

function reminderWhen(r) {
  const at = new Date(r.alertAt);
  const time = at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const today = new Date();
  const sameDay = at.toDateString() === today.toDateString();
  const day = sameDay ? '' : `${at.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}, `;
  // Late by more than a few minutes (the Mac was asleep, say): say when it was for.
  return Date.now() - r.alertAt > 10 * 60_000 ? `Was due ${day}${time}` : `${day}${time}`;
}

function reminderWhere(r) {
  if (r.pageId) return r.sourceTitle || 'Untitled';
  if (r.noteId) return r.sourceTitle && r.sourceTitle !== 'Quick note' ? `Quick note · ${r.sourceTitle}` : 'Quick note';
  return '';
}

function notify(key, { title, body, onClick, reminder = null, habit = null }) {
  const actions = reminder
    ? [{ type: 'button', text: 'Done' }, { type: 'button', text: 'Snooze 10 min' }]
    : habit
      ? [{ type: 'button', text: 'Done' }, { type: 'button', text: 'Later' }]
      : [];
  const onAction = (index) => {
    if (habit) return void answerHabit(habit.id, index === 0 ? 'done' : 'later');
    if (!reminder) return;
    if (index === 0) void changeReminder(reminder.id, { done: true });
    else void changeReminder(reminder.id, { snoozeUntil: Date.now() + 10 * 60_000 });
  };
  notices.get(key)?.close?.();
  if (ISOLATED) {
    notices.set(key, { title, body, actions: actions.map((a) => a.text), click: onClick, action: onAction });
    if (NOTIFY_LOG) appendFileSync(NOTIFY_LOG, JSON.stringify({ key, title, body, actions: actions.map((a) => a.text), at: Date.now() }) + '\n');
    return;
  }
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, actions, silent: false });
  n.on('click', () => onClick());
  n.on('action', (_event, index) => onAction(index));
  n.on('close', () => notices.get(key) === n && notices.delete(key));
  notices.set(key, n);
  n.show();
}

async function changeReminder(id, patch) {
  try {
    await call(`/api/reminders/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) });
  } catch {
    /* the server went away; the reminder alerts again once it is back */
  }
  void checkReminders();
}

function alertReminders(due) {
  if (due.length > GROUP_OVER) {
    const names = due.slice(0, 3).map((r) => r.text);
    notify('group', {
      title: `${due.length} reminders are due`,
      body: names.join(' · ') + (due.length > 3 ? ` and ${due.length - 3} more` : ''),
      onClick: () => openBinderAt('/#/reminders'),
    });
    return;
  }
  for (const r of due) {
    notify(r.id, {
      title: r.text || 'Reminder',
      body: [reminderWhere(r), reminderWhen(r)].filter(Boolean).join(' · '),
      onClick: () => revealReminder(r),
      reminder: r,
    });
  }
}

/** Shows where a reminder is: its page in the binder, at its line; its note in the card; or the Reminders list. */
async function revealReminder(r) {
  if (typeof r === 'string') {
    const res = await call('/api/reminders').catch(() => null);
    r = res?.body?.reminders?.find((x) => x.id === r);
    if (!r) return;
  }
  if (r.pageId) return openBinderAt(`/#/p/${r.pageId}/${encodeURIComponent(r.id)}`);
  if (r.noteId && win) {
    if (state.hidden || !win.isVisible()) showBubble();
    if (!open) setOpen(true);
    send('float:reveal-reminder', { noteId: r.noteId, id: r.id });
    return;
  }
  openBinderAt('/#/reminders');
}

async function checkReminders() {
  if (checkingReminders) return;
  checkingReminders = true;
  try {
    const res = await call('/api/reminders/pulse');
    const pulse = res.ok ? res.body : null;
    if (!pulse || typeof pulse.stamp !== 'string') return;
    const due = Array.isArray(pulse.due) ? pulse.due.filter((r) => r && REMINDER_ID.test(r.id)) : [];
    const changed = pulse.stamp !== reminderPulse.stamp || pulse.open !== reminderPulse.open;
    reminderPulse = { stamp: pulse.stamp, open: Number(pulse.open) || 0 };
    if (due.length) {
      alertReminders(due);
      for (const r of due) await call(`/api/reminders/${encodeURIComponent(r.id)}/notified`, { method: 'POST', body: JSON.stringify({ at: r.alertAt }) });
    }
    if (changed || due.length) {
      send('float:reminders', { ...reminderPulse, nudge: due.length > 0 });
      updateTray();
    }
    if (typeof pulse.reveal === 'string') void revealReminder(pulse.reveal);
  } catch {
    /* the server isn't there just now: next time */
  } finally {
    checkingReminders = false;
  }
}

// The card's own reminders: the list for its chips, changes from a chip, and the chips in its notes.
const okId = (id) => typeof id === 'string' && REMINDER_ID.test(id);
function readPatch(patch) {
  if (!patch || typeof patch !== 'object') return null;
  const out = {};
  for (const key of ['text', 'dueAt', 'repeat', 'done', 'snoozeUntil']) if (key in patch) out[key] = patch[key];
  return out;
}
async function reminderCall(pathname, init) {
  try {
    const res = await call(pathname, init);
    if (!res.ok) return { error: res.body?.error ?? 'That didn’t work.' };
    return res.body;
  } catch {
    return { error: 'Mewby’s binder isn’t running just now.' };
  }
}
ipcMain.handle('float:reminders-list', (event) => (fromWindow(event) ? reminderCall('/api/reminders') : { error: 'Not allowed.' }));
ipcMain.handle('float:reminders-pulse', (event) => (fromWindow(event) ? reminderPulse : null));
ipcMain.handle('float:reminder-update', async (event, id, patch) => {
  if (!fromWindow(event) || !okId(id) || !readPatch(patch)) return { error: 'Not allowed.' };
  const out = await reminderCall(`/api/reminders/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(readPatch(patch)) });
  void checkReminders();
  return out;
});
ipcMain.handle('float:reminder-delete', async (event, id) => {
  if (!fromWindow(event) || !okId(id)) return { error: 'Not allowed.' };
  const out = await reminderCall(`/api/reminders/${encodeURIComponent(id)}`, { method: 'DELETE' });
  void checkReminders();
  return out;
});
ipcMain.handle('float:reminders-notes', async (event, notes) => {
  if (!fromWindow(event) || !Array.isArray(notes) || notes.length > 200) return { error: 'Not allowed.' };
  const out = await reminderCall('/api/reminders/notes', { method: 'PUT', body: JSON.stringify({ notes }) });
  void checkReminders();
  return out;
});
ipcMain.on('float:reminders-open', (event) => {
  if (fromWindow(event)) openBinderAt('/#/reminders');
});

/* ---------------- strolls: a lively companion walks a little way from its spot and back ---------------- */

// While the note is closed the window is the bubble and its margin, so a stroll moves the window: an offset from
// the anchor that is never saved. The renderer (floating/Cat.tsx) says when; this walks the window there at a
// walking pace and says when it starts and stops moving. Opening the note, a new size, hiding the bubble or another
// companion bring it home at once; a drag mid-stroll makes where it is dropped its new spot.
const STROLL_PACE = 0.55; // bubble widths a second; hurrying home, 2.4 times that

function endWalk(ok) {
  if (!walk) return;
  clearInterval(walk.timer);
  const { resolve } = walk;
  walk = null;
  send('float:walk', null);
  resolve({ ok, away: strollDx !== 0 });
}

/** Back on its spot without walking. */
function comeHome() {
  endWalk(false);
  if (!strollDx) return;
  strollDx = 0;
  if (win && !win.isDestroyed() && !open) win.setBounds(boundsFor(false));
}

/** How far it may go each way from its spot and stay on the screen. */
function strollRoom() {
  const a = state.anchor;
  const { bounds: sb } = screen.getDisplayNearestPoint({ x: Math.round(a.x), y: Math.round(a.y) });
  const r = bubble / 2 + 6;
  return { left: Math.max(0, a.x - (sb.x + r)), right: Math.max(0, sb.x + sb.width - r - a.x) };
}

/** Walks the window to `target` px from its spot; the answer comes when it gets there, or is stopped. */
function walkTo(target, hurry = false) {
  endWalk(false);
  if (!win || win.isDestroyed() || open || dragging || resizing || state.hidden || !win.isVisible() || !state.anchor) {
    return Promise.resolve({ ok: false, away: strollDx !== 0 });
  }
  const room = strollRoom();
  const to = Math.round(Math.min(room.right, Math.max(-room.left, target)));
  if (Math.abs(to - strollDx) < 1) {
    strollDx = to;
    return Promise.resolve({ ok: true, away: strollDx !== 0 });
  }
  const a = { ...state.anchor };
  const pace = bubble * STROLL_PACE * (hurry ? 2.4 : 1);
  send('float:walk', { dir: to < strollDx ? 'left' : 'right', hurry });
  return new Promise((resolve) => {
    let last = Date.now();
    const timer = setInterval(() => {
      if (!win || win.isDestroyed()) return endWalk(false);
      const now = Date.now();
      const step = (pace * (now - last)) / 1000;
      last = now;
      const left = to - strollDx;
      strollDx = Math.abs(left) <= step ? to : strollDx + Math.sign(left) * step;
      const h = half();
      win.setPosition(Math.round(a.x - h + strollDx), Math.round(a.y - h));
      if (strollDx === to) endWalk(true);
    }, 16);
    walk = { timer, resolve };
  });
}

ipcMain.handle('float:stroll', (event, to) => {
  if (!fromWindow(event)) return { ok: false, away: strollDx !== 0 };
  if (to === 'stop') {
    endWalk(false);
    return { ok: true, away: strollDx !== 0 };
  }
  if (to === 'home' || to === 'hurry') return walkTo(0, to === 'hurry');
  // 'go' is a walk asked for from the menu's Actions, so it goes even with strolls turned off.
  const asked = to === 'go';
  if ((to !== 'away' && !asked) || (state.stroll === false && !asked) || !WALKERS.has(state.companion) || strollDx !== 0) {
    return { ok: false, away: strollDx !== 0 };
  }
  // A little way, toward whichever side has room (either, when both do).
  const want = bubble * (1.3 + Math.random() * 1.5);
  const room = strollRoom();
  const side = room.left >= want && room.right >= want ? (Math.random() < 0.5 ? -1 : 1) : room.left > room.right ? -1 : 1;
  const far = Math.min(want, side < 0 ? room.left : room.right);
  if (far < bubble / 2) return { ok: false, away: false };
  return walkTo(side * far);
});

/* ---------------- habits ---------------- */

// With each look for reminders, the app tells the binder's server whether you're at the Mac and since when (how
// screen-time habits count), and the server answers with the habits to nudge for now. The companion nudges: it hops
// and holds up the habit's drawing, and the card shows it with Done and Later. A habit set to notify sends a
// notification as well, and so does every habit while the companion is hidden. How long the Mac has been idle comes
// from macOS (powerMonitor), which needs no permission; nothing else about what you do is looked at.
const AWAY_AFTER = 5 * 60; // seconds idle: stepped away, so screen time starts again
const HERE_WITHIN = 2 * 60; // seconds idle: still at the Mac, so the companion may nudge
// A nudge nobody answers stops waiting (as on the server); one left a while makes the companion cross, and one left
// until it stops waiting keeps it cross (sulking) a while longer. Tests shorten these.
const testMs = (name, fallback) => (ISOLATED && Number(process.env[name]) > 0 ? Number(process.env[name]) : fallback);
const HABIT_WAITS = testMs('FLOAT_TEST_HABIT_WAITS_MS', 45 * 60_000);
const CROSS_AFTER = testMs('FLOAT_TEST_CROSS_MS', 10 * 60_000);
const SULK_FOR = testMs('FLOAT_TEST_SULK_MS', 30 * 60_000);
const HABIT_ID = /^[0-9a-f-]{36}$/i;
const HABIT_KINDS = new Set(['water', 'eyes', 'move', 'posture', 'focus', 'meal', 'winddown', 'other']);
let activeSince = null;
let screenLocked = false;
/** The habit waiting on you, as the card and the bubble show it. */
let habitNudge = null;
let habitStamp = '';
let checkingHabits = false;
let crossTimer = null;
let sulkUntil = 0;
/** The nudge a sulk is about: the one left until it gave up. */
let sulkAbout = null;

const idleSeconds = () => {
  if (ISOLATED && typeof globalThis.__mewbyIdle === 'number') return globalThis.__mewbyIdle;
  try {
    return powerMonitor.getSystemIdleTime();
  } catch {
    return 0;
  }
};

function showHabit(next) {
  clearTimeout(crossTimer);
  habitNudge = next;
  send('float:habit', next);
  if (!next || next.cross) return;
  crossTimer = setTimeout(
    () => {
      if (habitNudge !== next) return;
      habitNudge = { ...next, cross: true };
      send('float:habit', habitNudge);
    },
    Math.max(0, next.at + CROSS_AFTER - Date.now()),
  );
}

/** Cross for a while after a nudge was left until it gave up; a habit done puts that right (0). */
function sulk(until, about = null) {
  sulkUntil = until;
  sulkAbout = until ? about : null;
  send('float:sulk', until);
}

function nudgeHabit(h) {
  const kind = HABIT_KINDS.has(h.kind) ? h.kind : 'other';
  const title = String(h.title ?? '').slice(0, 60) || 'Habit';
  showHabit({ id: h.id, kind, title, at: Date.now() });
  if (h.nudge === 'notify' || state.hidden) {
    notify(`habit-${h.id}`, {
      title,
      body: typeof h.why === 'string' && h.why ? h.why.slice(0, 160) : 'A nudge from Mewby.',
      onClick: () => openBinderAt('/#/habits'),
      habit: { id: h.id },
    });
  }
}

/** Done, Later or Skip, from the card or a notification; the nudge is answered everywhere it shows. */
async function answerHabit(id, answer, minutes) {
  if (!HABIT_ID.test(id) || !['done', 'later', 'skip'].includes(answer)) return { error: 'Not allowed.' };
  notices.get(`habit-${id}`)?.close?.();
  notices.delete(`habit-${id}`);
  if (habitNudge?.id === id) showHabit(null);
  if (answer === 'done' && sulkUntil) sulk(0);
  try {
    const res = await call(`/api/habits/${encodeURIComponent(id)}/${answer}`, { method: 'POST', body: JSON.stringify(answer === 'later' && minutes ? { minutes } : {}) });
    if (!res.ok) return { error: res.body?.error ?? 'That didn’t work.' };
    return res.body;
  } catch {
    return { error: 'Mewby’s binder isn’t running just now.' };
  }
}

async function checkHabits() {
  if (checkingHabits) return;
  checkingHabits = true;
  try {
    const idle = idleSeconds();
    const now = Date.now();
    if (screenLocked || idle >= AWAY_AFTER) activeSince = null;
    else if (activeSince == null) activeSince = now - idle * 1000;
    if (ISOLATED && typeof globalThis.__mewbyActiveSince === 'number') activeSince = globalThis.__mewbyActiveSince;
    const res = await call('/api/habits/pulse', { method: 'POST', body: JSON.stringify({ activeSince, active: !screenLocked && idle < HERE_WITHIN }) });
    if (!res.ok || !res.body) return;
    const nudge = Array.isArray(res.body.nudge) ? res.body.nudge.filter((h) => h && typeof h.id === 'string' && HABIT_ID.test(h.id)) : [];
    for (const h of nudge) nudgeHabit(h);
    // Answered somewhere else (the Habits page), or left too long: the companion puts it down.
    const stamp = typeof res.body.stamp === 'string' ? res.body.stamp : '';
    if (habitNudge && !nudge.length && (stamp !== habitStamp || now - habitNudge.at > HABIT_WAITS)) {
      const missed = now - habitNudge.at > HABIT_WAITS;
      const list = missed ? null : await call('/api/habits');
      const still = list?.body?.habits?.find?.((h) => h.id === habitNudge?.id);
      if (!still?.due) {
        if (missed) sulk(now + SULK_FOR, { title: habitNudge.title, at: habitNudge.at });
        showHabit(null);
      }
    }
    habitStamp = stamp;
  } catch {
    /* the server isn't there just now: next time */
  } finally {
    checkingHabits = false;
  }
}

ipcMain.handle('float:habit-current', (event) => (fromWindow(event) ? habitNudge : null));

/**
 * What the companion knows about itself and your day, for a chat with it (floating/MewbyChat.tsx): what it looks like,
 * whether it's napping, the nudge waiting on you or the one it's sulking about, the overdue reminders (a count) and
 * the habits with today's progress (from the binder, when it's running). Nothing from your notes.
 */
ipcMain.handle('float:mewby-facts', async (event) => {
  if (!fromWindow(event)) return null;
  const now = Date.now();
  const facts = {
    now,
    companion: COMPANIONS.find(([id]) => id === state.companion)?.[1] ?? 'Mewby',
    name: companionName(),
    napping,
    nudge: habitNudge ? { title: habitNudge.title, at: habitNudge.at, cross: Boolean(habitNudge.cross) } : null,
    sulk: sulkUntil > now ? { until: sulkUntil, title: sulkAbout?.title ?? null, at: sulkAbout?.at ?? null } : null,
    crossAfter: CROSS_AFTER,
    waits: HABIT_WAITS,
    overdue: reminderPulse.open,
    binder: false,
    habits: [],
  };
  try {
    const res = await call('/api/habits');
    if (res.ok && Array.isArray(res.body?.habits)) {
      facts.binder = true;
      facts.habits = res.body.habits
        .filter((h) => h && h.enabled !== false && typeof h.title === 'string')
        .slice(0, 40)
        .map((h) => ({
          title: h.title.slice(0, 60),
          cadence: h.cadence,
          minutes: Number(h.minutes) || 0,
          at: Number(h.at) || 0,
          start: Number(h.start) || 0,
          end: Number(h.end) || 0,
          days: Number(h.days) || 0,
          due: Boolean(h.due),
          done: Number(h.today?.done) || 0,
          of: typeof h.today?.of === 'number' ? h.today.of : null,
          lastDoneAt: typeof h.lastDoneAt === 'number' ? h.lastDoneAt : null,
          nextAt: typeof h.nextAt === 'number' ? h.nextAt : null,
          snoozedUntil: typeof h.snoozedUntil === 'number' && h.snoozedUntil > now ? h.snoozedUntil : null,
        }));
    }
  } catch {
    /* the binder isn't running: it knows that much */
  }
  return facts;
});
ipcMain.handle('float:sulk-current', (event) => (fromWindow(event) ? sulkUntil : 0));
ipcMain.handle('float:habit-answer', (event, id, answer) => {
  if (!fromWindow(event) || typeof id !== 'string') return { error: 'Not allowed.' };
  return answerHabit(id, answer);
});
ipcMain.on('float:habits-open', (event) => {
  if (fromWindow(event)) openBinderAt('/#/habits');
});

// Tests reach the notifications that would have shown, to click them or press their buttons.
if (ISOLATED) {
  globalThis.__mewbyNotices = {
    list: () => [...notices.entries()].map(([key, n]) => ({ key, title: n.title, body: n.body, actions: n.actions })),
    click: (key) => notices.get(key)?.click(),
    action: (key, index) => notices.get(key)?.action(index),
    check: () => checkReminders(),
  };
  // And the habits: the look, and what the card is showing. Idle time and screen time are set with __mewbyIdle and
  // __mewbyActiveSince.
  globalThis.__mewbyHabits = { check: () => checkHabits(), current: () => habitNudge };
}

ipcMain.on('float:life', (event, asleep) => {
  if (!fromWindow(event) || Boolean(asleep) === napping) return;
  napping = Boolean(asleep);
  updateTray();
});

// Tests reach the bubble's menu: its labels, and clicking an item by its path (['Actions', 'Nap']).
if (ISOLATED) {
  globalThis.__mewbyMenu = {
    labels: (...path) => {
      let items = menuItems();
      for (const label of path) items = items.find((i) => i.label === label)?.submenu ?? [];
      return items.map((i) => (i.type === 'separator' ? '-' : `${i.label}${i.enabled === false ? ' (off)' : ''}`));
    },
    click: (...path) => {
      let items = menuItems();
      let item = null;
      for (const label of path) {
        item = items.find((i) => i.label === label && i.enabled !== false);
        if (!item) return false;
        items = item.submenu ?? [];
      }
      item.click?.();
      return true;
    },
  };
}

ipcMain.on('float:menu', (event, id, kind) => {
  if (!fromWindow(event)) return;
  const held = typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id) ? { id, kind: heldKind(kind) } : null;
  Menu.buildFromTemplate(menuItems(held)).popup({ window: win });
});

/* ---------------- global shortcut ---------------- */

function shortcutLabel(accelerator) {
  if (process.platform !== 'darwin') return accelerator.replace(/CommandOrControl|CmdOrCtrl/g, 'Ctrl');
  const symbols = { Control: '⌃', Ctrl: '⌃', Alt: '⌥', Option: '⌥', Shift: '⇧', Command: '⌘', Cmd: '⌘', CommandOrControl: '⌘', CmdOrCtrl: '⌘', Super: '⌘', Meta: '⌘' };
  return accelerator
    .split('+')
    .map((key) => symbols[key] ?? key.toUpperCase())
    .join('');
}

function onShortcut() {
  if (!win) return;
  if (!win.isVisible() || state.hidden) showBubble();
  if (!open) setOpen(true);
  else if (win.isFocused()) setOpen(false);
  else {
    takeKeyboard();
    send('float:focus');
  }
}

/* ---------------- lifecycle ---------------- */

app.on('did-become-active', () => focusLog('Mewby active'));
app.on('did-resign-active', () => focusLog('Mewby not active'));

app.whenReady().then(() => {
  if (process.platform === 'darwin') app.dock?.hide();

  state = { ...state, ...readJson(files.state(), {}) };
  state.companion = canonicalCompanion(state.companion);
  // Kept by an earlier version: folders only, and the last folder used.
  if (!Array.isArray(state.targets)) {
    state.targets = Array.isArray(state.folders) ? state.folders.map((f) => ({ kind: 'folder', icon: null, path: '', updatedAt: 0, ...f })) : [];
  }
  state.lastTargetId ??= state.lastFolderId ?? null;
  delete state.folders;
  delete state.pages;
  delete state.lastFolderId;
  bubble = bubbleSize(state.bubble);
  state.anchor = clampAnchor(state.anchor);
  const saved = readJson(files.queue(), []);
  queue = Array.isArray(saved) ? saved : [];

  protocol.handle(IMAGE_SCHEME, serveImage);
  // The window may use the microphone, for dictation, and nothing else that needs permission.
  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
    const audioOnly = Array.isArray(details?.mediaTypes) && details.mediaTypes.length > 0 && details.mediaTypes.every((t) => t === 'audio');
    const ours = Boolean(win) && contents === win.webContents;
    // The microphone for dictation, and writing to the clipboard (never reading it) for a secret's Copy button.
    callback(ours && ((permission === 'media' && audioOnly) || permission === 'clipboard-sanitized-write'));
  });
  createWindow();

  try {
    shortcutOk = globalShortcut.register(SHORTCUT, onShortcut);
  } catch {
    shortcutOk = false;
  }
  if (!shortcutOk) console.warn(`Floating notes: the shortcut ${SHORTCUT} is taken by another app. Set TABS_SHORTCUT to choose another.`);
  createTray();
  watchForDrops();
  readyAt = Date.now();

  ensureServer().finally(() => {
    refreshStatus();
    // Reminders that came due while Mewby wasn't running alert now, grouped when there are several.
    void checkReminders();
  });
  setInterval(checkReminders, REMINDER_POLL);
  setInterval(checkHabits, REMINDER_POLL);
  // After a sleep, what came due meanwhile alerts as soon as the binder's server answers again.
  powerMonitor.on('resume', () => setTimeout(checkReminders, 2500));
  // Asleep or locked is away: screen time starts again from when you're back.
  powerMonitor.on('suspend', () => (activeSince = null));
  powerMonitor.on('lock-screen', () => {
    screenLocked = true;
    activeSince = null;
  });
  powerMonitor.on('unlock-screen', () => (screenLocked = false));
  if (queue.length) scheduleFlush();
  setInterval(() => {
    if (open) refreshStatus();
  }, 20000);
  // A companion chosen in the binder reaches the bubble within a few seconds, open or not.
  setInterval(syncCompanion, 8000);
  // And so does a name given there (and one given here goes there).
  state.names = readNames(state.names);
  state.namesPending ??= {};
  void syncNames();
  setInterval(syncNames, 8000);
  // If the server it was using goes away (say `npm start` was stopped), the app takes over within seconds.
  if (EMBED) {
    setInterval(async () => {
      if (server || starting) return;
      await ensureServer();
      if (server) refreshStatus();
    }, 10000);
  }

  const reflow = () => {
    comeHome();
    state.anchor = clampAnchor(state.anchor);
    if (win) win.setBounds(boundsFor(open));
    send('float:layout', layout());
  };
  screen.on('display-removed', reflow);
  screen.on('display-metrics-changed', reflow);
});

app.on('second-instance', () => {
  if (!win) return;
  showBubble();
  setOpen(true);
});

// Opening Mewby again while it runs (from Finder, Launchpad or Spotlight) brings up a new note.
app.on('activate', () => {
  if (!win || !readyAt || Date.now() - readyAt < 1500) return;
  showBubble();
  setOpen(true);
});

// Before quitting, the window gets a moment to save a page open in the card and the note being written, and the
// little it keeps on this Mac is written to disk, so nothing typed just before is lost.
let quitting = false;
app.on('before-quit', (event) => {
  if (quitting || !win || win.isDestroyed()) return;
  quitting = true;
  event.preventDefault();
  let timer = null;
  const onReady = (e) => {
    if (fromWindow(e)) finish();
  };
  const finish = () => {
    clearTimeout(timer);
    ipcMain.removeListener('float:quit-ready', onReady);
    session.defaultSession.flushStorageData();
    app.quit();
  };
  timer = setTimeout(finish, 3000);
  ipcMain.on('float:quit-ready', onReady);
  win.webContents.send('float:quitting');
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  server?.proc.kill();
});
app.on('window-all-closed', () => app.quit());
