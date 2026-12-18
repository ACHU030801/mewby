// Renders the Mewby Mac app icon (Mewby, the quick-note cat, from floating/catArt.ts) and the menu bar
// icon (from the app mark, public/favicon.svg).
// Run with the project's Electron: `npx electron build/make-icons.mjs`. It writes:
//   build/icon.svg, build/icon.icns            the app icon (macOS icon grid: 824px body on a 1024px canvas)
//   desktop/assets/trayTemplate.png, @2x       the menu bar icon (a template image; macOS tints it)
import { app, BrowserWindow } from 'electron';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { catMarkup } from '../floating/catArt.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = (...p) => path.join(root, ...p);

/** The macOS icon silhouette: a superellipse (n = 5) filling the 824px body of the 1024px grid. */
function squircle(cx, cy, r, n = 5, steps = 360) {
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const x = cx + r * Math.sign(c) * Math.abs(c) ** (2 / n);
    const y = cy + r * Math.sign(s) * Math.abs(s) ** (2 / n);
    pts.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}

// Mewby on a sheet of paper: the cat at 12x its 64-unit grid, set a little low so the ears have air.
const CAT_SCALE = 12;
const catAt = `translate(${512 - 32 * CAT_SCALE} ${528 - 32.75 * CAT_SCALE}) scale(${CAT_SCALE})`;
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="paper" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fbfbfd"/>
      <stop offset="1" stop-color="#e3e6ed"/>
    </linearGradient>
    <filter id="drop" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000" flood-opacity="0.28"/>
    </filter>
    <filter id="lift" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="1.1" stdDeviation="1.2" flood-color="#121729" flood-opacity="0.3"/>
    </filter>
    <clipPath id="body"><path d="${squircle(512, 512, 412)}"/></clipPath>
  </defs>
  <path d="${squircle(512, 512, 412)}" fill="url(#paper)" filter="url(#drop)"/>
  <g clip-path="url(#body)">
    <g transform="${catAt}" filter="url(#lift)">${catMarkup()}</g>
    <path d="${squircle(512, 512, 412)}" fill="none" stroke="#121729" stroke-opacity="0.06" stroke-width="6"/>
  </g>
</svg>`;

// The menu bar icon: the mark's folder silhouette in outline, its two divider tabs set into the raised edge.
// Black on transparent: macOS tints template images for light and dark menu bars.
const traySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" fill="#000">
  <path d="M2.25 6.6a1.1 1.1 0 0 1 1.1-1.1h2.3l.95-1.6a1.1 1.1 0 0 1 .95-.55h7.1a1.1 1.1 0 0 1 1.1 1.1V14.6a1.1 1.1 0 0 1-1.1 1.1H3.35a1.1 1.1 0 0 1-1.1-1.1Z" fill="none" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M7.6 3.35h3.1l-.75 2.4H6.85Z"/>
  <path d="M11.25 3.35h3.1l-.75 2.4H10.5Z"/>
</svg>`;

async function render(win, svg, size) {
  const html = `<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style></head><body>${svg}</body></html>`;
  win.setContentSize(size, size);
  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  await new Promise((r) => setTimeout(r, 150));
  const image = await win.webContents.capturePage({ x: 0, y: 0, width: size, height: size });
  return image.resize({ width: size, height: size, quality: 'best' }).toPNG();
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    useContentSize: true,
    webPreferences: { offscreen: true },
  });
  win.webContents.setFrameRate(60);

  writeFileSync(out('build', 'icon.svg'), iconSvg);
  writeFileSync(out('build', 'tray.svg'), traySvg);

  const iconset = out('build', 'icon.iconset');
  rmSync(iconset, { recursive: true, force: true });
  mkdirSync(iconset, { recursive: true });
  for (const base of [16, 32, 128, 256, 512]) {
    writeFileSync(path.join(iconset, `icon_${base}x${base}.png`), await render(win, iconSvg, base));
    writeFileSync(path.join(iconset, `icon_${base}x${base}@2x.png`), await render(win, iconSvg, base * 2));
  }
  execFileSync('iconutil', ['-c', 'icns', iconset, '-o', out('build', 'icon.icns')]);
  writeFileSync(out('build', 'icon-1024.png'), await render(win, iconSvg, 1024));
  rmSync(iconset, { recursive: true, force: true });

  mkdirSync(out('desktop', 'assets'), { recursive: true });
  writeFileSync(out('desktop', 'assets', 'trayTemplate.png'), await render(win, traySvg, 18));
  writeFileSync(out('desktop', 'assets', 'trayTemplate@2x.png'), await render(win, traySvg, 36));

  console.log('Wrote build/icon.icns, build/icon-1024.png and desktop/assets/trayTemplate(@2x).png');
  app.quit();
});
