// Packages Mewby as a Mac app: release/Mewby-darwin-<arch>/Mewby.app.
// Run through `npm run app`, which first builds the binder (dist), the floating window (desktop/renderer)
// and the bundled server (desktop/server). `--install` also copies the app into /Applications.
//
// The app needs no node_modules: the server is one bundled file and runs on Electron's own Node.
import { packager } from '@electron/packager';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (...p) => path.join(root, ...p);
const pkg = JSON.parse(readFileSync(at('package.json'), 'utf8'));
const electronVersion = JSON.parse(readFileSync(at('node_modules', 'electron', 'package.json'), 'utf8')).version;

const required = ['dist/index.html', 'desktop/renderer/index.html', 'desktop/server/server.mjs', 'desktop/assets/trayTemplate.png', 'build/icon.icns'];
const missing = required.filter((f) => !existsSync(at(f)));
if (missing.length) {
  console.error(`Missing build output: ${missing.join(', ')}. Run \`npm run app\`, which builds everything first.`);
  process.exit(1);
}

// Stage only what the app runs.
const stage = at('release', '.stage');
rmSync(stage, { recursive: true, force: true });
mkdirSync(at('release'), { recursive: true });
mkdirSync(path.join(stage, 'desktop'), { recursive: true });
writeFileSync(
  path.join(stage, 'package.json'),
  JSON.stringify({ name: 'mewby', productName: 'Mewby', version: pkg.version, type: 'module', main: 'desktop/main.mjs' }, null, 2),
);
for (const f of ['main.mjs', 'preload.cjs']) cpSync(at('desktop', f), path.join(stage, 'desktop', f));
for (const d of ['renderer', 'server', 'assets']) cpSync(at('desktop', d), path.join(stage, 'desktop', d), { recursive: true });
cpSync(at('dist'), path.join(stage, 'dist'), { recursive: true });
// Dictation's speech engine (whisper.cpp), if `npm run speech:setup` has built it. The models stay in
// ~/Library/Application Support/Mewby/Whisper, so reinstalling the app never downloads them again.
const whisper = at('vendor', 'whisper', 'bin', 'whisper-cli');
if (existsSync(whisper)) cpSync(whisper, path.join(stage, 'desktop', 'whisper', 'whisper-cli'));
// Its server, which keeps the model loaded so words show as they're spoken. Older setups have only the CLI.
const whisperServer = at('vendor', 'whisper', 'bin', 'whisper-server');
if (existsSync(whisperServer)) cpSync(whisperServer, path.join(stage, 'desktop', 'whisper', 'whisper-server'));
else if (existsSync(whisper)) console.warn('No vendor/whisper/bin/whisper-server: dictation works, but words won’t show as you speak. Run `npm run speech:setup` to add it.');
else console.warn('Dictation is not set up (no vendor/whisper/bin/whisper-cli); the app will say so. Run `npm run speech:setup` first to include it.');

const [appDir] = await packager({
  dir: stage,
  out: at('release'),
  name: 'Mewby',
  platform: 'darwin',
  arch: process.arch,
  electronVersion,
  overwrite: true,
  asar: false,
  prune: false,
  icon: at('build', 'icon.icns'),
  appBundleId: 'local.mewby.app',
  appCategoryType: 'public.app-category.productivity',
  appVersion: pkg.version,
  buildVersion: pkg.version,
  appCopyright: 'Personal notes',
  // A menu bar app: no Dock icon, no app menu. The bubble and the menu bar icon are the way in.
  extendInfo: {
    LSUIElement: true,
    NSMicrophoneUsageDescription: 'Mewby listens only while you dictate a note. What you say is written down on this Mac and never leaves it.',
    // Reminders alert as alerts, which stay until dealt with and carry Done and Snooze; banners slip away.
    NSUserNotificationAlertStyle: 'alert',
  },
});
rmSync(stage, { recursive: true, force: true });

// Seal the bundle with an ad-hoc signature so macOS on Apple silicon accepts the modified Electron app.
const appPath = path.join(appDir, 'Mewby.app');
execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'inherit' });
execFileSync('codesign', ['--verify', '--deep', '--strict', appPath], { stdio: 'inherit' });
console.log(`Built ${path.relative(root, appPath)}`);

if (process.argv.includes('--install')) {
  const target = '/Applications/Mewby.app';
  // Until December 2026 the app was called Tabs. Its copy in /Applications goes to the Trash, and its folder in
  // Application Support moves across the first time Mewby starts (desktop/main.mjs), so it must have quit by then.
  const oldTarget = '/Applications/Tabs.app';
  const isRunning = (app, exe) => () => {
    try {
      execFileSync('pgrep', ['-f', `${app}/Contents/MacOS/${exe}`]);
      return true;
    } catch {
      return false;
    }
  };
  const running = isRunning(target, 'Mewby');
  const oldRunning = isRunning(oldTarget, 'Tabs');
  const waitFor = (check, ms) => {
    for (let t = 0; t < ms && !check(); t += 250) execFileSync('sleep', ['0.25']);
    return check();
  };
  const quit = (name, stillRunning) => {
    execFileSync('osascript', ['-e', `tell application "${name}" to quit`]);
    // The app is single-instance: a copy opened while the old one is still quitting exits at once.
    if (!waitFor(() => !stillRunning(), 20000)) {
      throw new Error(`${name} is still running. Quit it from the menu bar icon, then run this again.`);
    }
  };
  const wasRunning = running();
  const oldWasRunning = oldRunning();
  if (oldWasRunning) quit('Tabs', oldRunning);
  if (wasRunning) quit('Mewby', running);
  rmSync(target, { recursive: true, force: true });
  execFileSync('ditto', [appPath, target]);
  console.log(`Installed ${target}`);
  if (existsSync(oldTarget)) {
    const trash = path.join(homedir(), '.Trash');
    const moved = [path.join(trash, 'Tabs.app'), path.join(trash, `Tabs ${Date.now()}.app`)].some((to) => {
      try {
        renameSync(oldTarget, to);
        return true;
      } catch {
        return false;
      }
    });
    console.log(moved ? 'Moved the old Tabs app to the Trash.' : 'The old Tabs app is still in /Applications: drag it to the Trash.');
  }
  if (wasRunning || oldWasRunning) {
    execFileSync('open', [target]);
    console.log(waitFor(running, 10000) ? 'Opened Mewby' : 'Mewby did not open; open it from Applications.');
  }
}
