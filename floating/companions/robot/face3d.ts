/**
 * The robot's lights for its 3D model (model.ts): the visor's face and the chest screen, drawn from the flat robot's
 * own paths (art.tsx) into canvases, and the small glows it wears (its bulb's halo, the standby light, steam, the
 * heart's halo), plus a soft studio for its metal to reflect.
 *
 * Each light is drawn twice: once in colour on the glass (the map), and once on black with its halo (the emissive
 * map), so the eyes, the smile and the heart glow on the dark glass as the flat drawing's LED filter makes them.
 */
import { C, mirror } from '../kit';
import type { Face } from '../3d/kit';
import { GLARE, ROBOT, robotEyes } from './art';

/** The part of the grid the visor's texture covers (the groove round the glass), and its pixels per unit. */
export const VISOR = { x: 19, y: 12.8, w: 26, h: 16.2, px: 22 };
/** The chest screen's texture: its groove, the dark screen and its two little lights. */
export const SCREEN = { x: 25.6, y: 33.5, w: 12.8, h: 7.1, px: 28 };

const HAPPY = new Path2D('M23.9 21.2Q26.7 17.4 29.5 21.2M34.5 21.2Q37.3 17.4 40.1 21.2');
const SHUT = new Path2D('M24 20.4Q26.7 22.6 29.4 20.4M34.6 20.4Q37.3 22.6 40 20.4');
const SMILE = new Path2D('M29.7 24.3Q32 26.2 34.3 24.3');
const GRIN = new Path2D('M29.3 23.9H34.7C34.7 25.9 33.5 27.1 32 27.1C30.5 27.1 29.3 25.9 29.3 23.9Z');
const TONGUE = new Path2D('M30.6 26.3C31.3 25.7 32.7 25.7 33.4 26.3C33 26.8 32.5 27 32 27C31.5 27 31 26.8 30.6 26.3Z');
const FROWN = new Path2D('M29.8 26Q32 24.1 34.2 26');
const GLARE_EYE = [new Path2D(GLARE.eye), new Path2D(mirror(GLARE.eye))];
const GLARE_BOX: [number, number, number, number][] = [
  [23.7, 17.6, 6, 6.2],
  [34.3, 17.6, 6, 6.2],
];
const GLARE_LID = new Path2D(`${GLARE.lid}${mirror(GLARE.lid)}`);
const REFLECTION = new Path2D('M19.8 21.4C21.6 17 25.4 14.4 30.6 13.6H24.4C21.6 14.6 19.8 17.6 19.8 21.4Z');
const SCREEN_GLINT = new Path2D('M27.2 35Q28.3 34.5 29.7 34.5');

export type Stops = [number, string][];
const EYE_STOPS: Stops = [
  [0, ROBOT.eyeLight],
  [0.5, C.marigold],
  [1, ROBOT.eyeDeep],
];
const HOT_STOPS: Stops = [
  [0, ROBOT.hotLight],
  [1, ROBOT.hot],
];
const VISOR_STOPS: Stops = [
  [0, ROBOT.visorLight],
  [0.55, ROBOT.visor],
  [1, ROBOT.visorDeep],
];

function rrect(x: number, y: number, w: number, h: number, r: number) {
  const p = new Path2D();
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
  p.lineTo(x + w, y + h - r);
  p.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  p.lineTo(x + r, y + h);
  p.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  p.lineTo(x, y + r);
  p.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  p.closePath();
  return p;
}
const GROOVE = rrect(19, 12.8, 26, 16.2, 7.4);
const GLASS = rrect(19.8, 13.6, 24.4, 14.6, 6.6);
const SCREEN_GROOVE = rrect(25.6, 33.5, 12.8, 7.1, 2.4);
const SCREEN_GLASS = rrect(26.3, 34.2, 11.4, 5.7, 1.9);

/** Fills a path with an SVG radial gradient in its bounding box's units (cx, cy, r of the box), as art.tsx paints. */
function fillBox(ctx: CanvasRenderingContext2D, path: Path2D, box: [number, number, number, number], cx: number, cy: number, r: number, stops: Stops) {
  const [x, y, w, h] = box;
  const ox = x + cx * w;
  const oy = y + cy * h;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(w, h);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [at, c] of stops) g.addColorStop(at, c);
  ctx.fillStyle = g;
  const p = new Path2D();
  p.addPath(path, new DOMMatrix().scale(1 / w, 1 / h).translate(-ox, -oy));
  ctx.fill(p);
  ctx.restore();
}
function ellipse(cx: number, cy: number, rx: number, ry: number) {
  const p = new Path2D();
  p.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  return p;
}
function begin(ctx: CanvasRenderingContext2D, area: { x: number; y: number; px: number }, clear: string | null) {
  const s = area.px;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  if (clear) {
    ctx.fillStyle = clear;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  } else ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -area.x * s, -area.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

/** A glow in the emissive map: what is drawn next gets a soft halo of its colour (the flat drawing's rb-led). */
function halo(ctx: CanvasRenderingContext2D, px: number, color: string, units = 0.75) {
  ctx.shadowColor = color;
  ctx.shadowBlur = units * 2 * px;
}

/** The scan line that sweeps down the visor as it boots up on waking (rb-scan): where it is (0…1), else -1. */
function scanLine(ctx: CanvasRenderingContext2D, p: number) {
  if (p < 0) return;
  const k = (a: number, b: number, v: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  const ease = (v: number) => v * v * (3 - 2 * v);
  const opacity = p < 0.15 ? ease(k(0, 0.15, p)) : p < 0.7 ? 1 : 1 - ease(k(0.7, 1, p));
  const dy = p < 0.7 ? 20 * ease(k(0, 0.7, p)) : 20 + 2 * ease(k(0.7, 1, p));
  const y = 8 + dy;
  ctx.save();
  ctx.clip(GLASS);
  const g = ctx.createLinearGradient(0, y, 0, y + 5);
  g.addColorStop(0, 'rgb(242 176 53 / 0)');
  g.addColorStop(0.8, 'rgb(242 176 53 / 0.5)');
  g.addColorStop(1, 'rgb(255 246 210 / 0.95)');
  ctx.globalAlpha = opacity;
  ctx.fillStyle = g;
  ctx.fillRect(19.8, y, 24.4, 5);
  ctx.restore();
}

/** The visor's lights for a face: eyes (open, happy, shut, cross), mouth (smile, grin, frown), each drawn as the flat. */
function lights(ctx: CanvasRenderingContext2D, f: Face, glow: boolean) {
  const px = VISOR.px;
  const squash = (cx: number, cy: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, Math.max(0.06, 1 - 0.94 * f.lid));
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };
  const stroke = (path: Path2D, color: string, width: number) => {
    ctx.save();
    if (glow) halo(ctx, px, color);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
    ctx.restore();
  };

  if (f.eyes === 'open') {
    // Each eye is a dot of light that moves whole toward the pointer, with its two sparkles.
    const dx = f.px * 1.25;
    const dy = f.py * 1.05;
    for (const e of robotEyes) {
      squash(e.cx, e.cy, () => {
        const cx = e.cx + dx;
        const cy = e.cy + dy;
        ctx.save();
        if (glow) halo(ctx, px, C.marigold);
        fillBox(ctx, ellipse(cx, cy, e.rx, e.ry), [cx - e.rx, cy - e.ry, e.rx * 2, e.ry * 2], 0.42, 0.36, 0.72, EYE_STOPS);
        ctx.restore();
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc(cx + e.glint.dx, cy + e.glint.dy, e.glint.r, 0, Math.PI * 2);
        ctx.fill();
        if (e.glint2) {
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.arc(cx + e.glint2.dx, cy + e.glint2.dy, e.glint2.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      });
    }
  } else if (f.eyes === 'glare') {
    // Cross: each eye cut flat by a lid slanting down to the middle, hot orange, a red lid line over it.
    GLARE_EYE.forEach((eye, i) => {
      const [x, y, w, h] = GLARE_BOX[i];
      squash(x + w / 2, y + h / 2, () => {
        ctx.save();
        if (glow) halo(ctx, px, ROBOT.hot);
        fillBox(ctx, eye, GLARE_BOX[i], i ? 0.58 : 0.42, 0.5, 0.7, HOT_STOPS);
        ctx.restore();
      });
    });
    stroke(GLARE_LID, C.tomato, 1.3);
  } else if (f.eyes === 'happy') stroke(HAPPY, C.marigold, 1.8);
  else stroke(SHUT, C.marigold, 1.3);

  if (f.mouth === 'grin') {
    ctx.save();
    if (glow) halo(ctx, px, C.marigold);
    fillBox(ctx, GRIN, [29.3, 23.9, 5.4, 3.2], 0.42, 0.36, 0.72, EYE_STOPS);
    ctx.restore();
    ctx.fillStyle = C.tomato;
    ctx.fill(TONGUE);
  } else stroke(f.mouth === 'frown' ? FROWN : SMILE, C.marigold, 1.2);
}

function blush(ctx: CanvasRenderingContext2D, f: Face, alpha: number) {
  for (const cx of [22.9, 41.1]) {
    ctx.save();
    ctx.translate(cx, 24.3);
    ctx.scale(2.2 * f.swell, 1.3 * f.swell);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, ROBOT.blush);
    g.addColorStop(1, 'rgb(255 138 147 / 0)');
    ctx.globalAlpha = f.blush * alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Draws the visor for a face: in `color` the groove, the dark glass with its faint reflection and the lights on it;
 * in `glow` (the emissive map) the lights alone, each with its halo. `scan` is the boot-up scan line's progress.
 */
export function drawVisor(color: CanvasRenderingContext2D, glow: CanvasRenderingContext2D, f: Face, scan: number) {
  begin(color, VISOR, null);
  color.fillStyle = ROBOT.groove;
  color.fill(GROOVE);
  fillBox(color, GLASS, [19.8, 13.6, 24.4, 14.6], 0.3, 0.18, 1, VISOR_STOPS);
  color.save();
  color.clip(GLASS);
  // The lights are black in the colour map: lit by the scene, the glass beneath would wash them blue; their colour is
  // all in the glow.
  color.filter = 'brightness(0)';
  lights(color, f, false);
  color.filter = 'none';
  blush(color, f, 1);
  color.fillStyle = ROBOT.light;
  color.globalAlpha = 0.14;
  color.fill(REFLECTION);
  color.globalAlpha = 1;
  color.restore();
  scanLine(color, scan);

  begin(glow, VISOR, '#000000');
  glow.save();
  glow.clip(GROOVE);
  lights(glow, f, true);
  blush(glow, f, 0.55);
  glow.restore();
  scanLine(glow, scan);
}

/** The chest screen: its groove, the dark screen, two little lights (marigold, jade) and a glint; the heart is a part. */
export function drawScreen(color: CanvasRenderingContext2D, glow: CanvasRenderingContext2D) {
  begin(color, SCREEN, null);
  color.fillStyle = ROBOT.groove;
  color.fill(SCREEN_GROOVE);
  fillBox(color, SCREEN_GLASS, [26.3, 34.2, 11.4, 5.7], 0.3, 0.18, 1, VISOR_STOPS);
  const dots: [number, string][] = [
    [28.4, C.marigold],
    [35.6, C.jade],
  ];
  // Black in the colour map, as the visor's lights: their colour is in the glow.
  for (const [cx] of dots) {
    color.fillStyle = '#000000';
    color.beginPath();
    color.arc(cx, 37.1, 0.6, 0, Math.PI * 2);
    color.fill();
  }
  color.strokeStyle = ROBOT.light;
  color.globalAlpha = 0.3;
  color.lineWidth = 0.45;
  color.stroke(SCREEN_GLINT);
  color.globalAlpha = 1;

  begin(glow, SCREEN, '#000000');
  for (const [cx, c] of dots) {
    glow.save();
    halo(glow, SCREEN.px, c, 0.6);
    glow.fillStyle = c;
    glow.beginPath();
    glow.arc(cx, 37.1, 0.6, 0, Math.PI * 2);
    glow.fill();
    glow.restore();
  }
}

/** A round glow fading out from its middle (the bulb's halo, the heart's, the standby light's): its gradient's stops. */
export function glowCanvas(stops: Stops): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}

/** A huff of steam from an ear piece: three puffs, as the flat drawing's rb-steam (the left one; flipped, the right). */
export function steamCanvas(flip: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  // The flat drawing's puffs at (13.4 13.6) r2, (11.6 11) r1.5, (12.6 8.6) r1, in a box 9 units square round them.
  const s = 128 / 9;
  if (flip) {
    ctx.translate(128, 0);
    ctx.scale(-1, 1);
  }
  ctx.transform(s, 0, 0, s, -(12.75 - 4.5) * s, -(11.6 - 4.5) * s);
  const puffs: [number, number, number][] = [
    [13.4, 13.6, 2],
    [11.6, 11, 1.5],
    [12.6, 8.6, 1],
  ];
  for (const [x, y, r] of puffs) {
    const g = ctx.createRadialGradient(x - r * 0.24, y - r * 0.36, 0, x, y, r * 1.1);
    g.addColorStop(0, ROBOT.light);
    g.addColorStop(0.6, ROBOT.steam);
    g.addColorStop(1, ROBOT.steamDeep);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

/**
 * A soft studio for the metal to reflect (an equirectangular picture, made into the GPU's reflections by three.js):
 * a pale sky, a cool floor, a big soft window up on the left in front (where the key light is), a fainter one at the
 * front right and a cool strip behind on the right (the rim light).
 */
export function studioCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#ffffff');
  sky.addColorStop(0.35, '#e9edf4');
  sky.addColorStop(0.5, '#b8c0d0');
  sky.addColorStop(0.62, '#7c869c');
  sky.addColorStop(1, '#3c4456');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 256);
  const soft = (x: number, y: number, rx: number, ry: number, color: string, alpha: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(0.55, color);
    g.addColorStop(1, 'rgb(255 255 255 / 0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  // u 0.75 is straight toward the viewer, 0.5 to the right, 1 to the left; v up the picture. Darker to the right
  // and behind, as the flat drawing's metal deepens away from its light.
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const side = ctx.createLinearGradient(0, 0, 512, 0);
  side.addColorStop(0, '#ffffff');
  side.addColorStop(0.25, '#9ba3b4');
  side.addColorStop(0.5, '#6d778c');
  side.addColorStop(0.68, '#c9cfdb');
  side.addColorStop(0.82, '#ffffff');
  side.addColorStop(1, '#ffffff');
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, 512, 256);
  ctx.restore();
  soft(425, 70, 70, 44, '#ffffff', 1);
  soft(470, 120, 40, 40, '#f4f7fc', 0.6);
  soft(188, 92, 34, 40, '#e6ebf7', 0.45);
  return c;
}
