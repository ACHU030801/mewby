/**
 * The dragon's pictures for its 3D model (model.ts): its face, drawn from the flat dragon's own paths (art.tsx) into a
 * texture pressed onto the head and snout; its striped belly, pressed onto the body; and the smoke it puffs.
 * Everything is drawn in the flat drawing's 64-unit grid, so the paths are the flat ones, unchanged.
 */
import { CanvasTexture, SRGBColorSpace } from 'three';
import { C, mirror } from '../kit';
import type { Face } from '../3d/kit';
import { DRAGON as P, DRAGON_GLARE, dragonEyes } from './art';

/** The part of the grid each texture covers, and its pixels per unit. */
export const FACE = { x: 13, y: 8, w: 38, h: 29, px: 16 };
export const BELLY = { x: 22, y: 33.5, w: 20, h: 25, px: 16 };

const HAPPY = new Path2D('M22 21.2Q25.2 17.2 28.4 21.2M35.6 21.2Q38.8 17.2 42 21.2');
const SHUT = new Path2D('M21.8 20.4Q25.2 23.6 28.6 20.4M35.4 20.4Q38.8 23.6 42.2 20.4');
const SMILE = new Path2D('M28.6 30.9Q32 33.2 35.4 30.9');
const SMILE_FANG = new Path2D('M33.3 31.95L34 33.4L34.6 31.7Z');
const GRIN = new Path2D('M28.4 30.6Q32 31.5 35.6 30.6Q35 34.4 32 34.4Q29 34.4 28.4 30.6Z');
const TONGUE = new Path2D('M30.2 33.6Q32 32.5 33.8 33.6Q33 34.3 32 34.3Q31 34.3 30.2 33.6Z');
const GRIN_FANG = new Path2D('M33.3 31.2L34 32.7L34.7 31Z');
const FROWN = new Path2D('M29.4 32.8Q32 30.8 34.6 32.8');
const FROWN_FANG = new Path2D('M33.4 32L33.8 33.3L34.4 32.4Z');
const GLARE_EYE = [DRAGON_GLARE.eye, mirror(DRAGON_GLARE.eye)].map((d) => new Path2D(d));
const GLARE_BROW = [DRAGON_GLARE.brow, mirror(DRAGON_GLARE.brow)].map((d) => new Path2D(d));
const GLARE_LINES = new Path2D(`${DRAGON_GLARE.lines}${mirror(DRAGON_GLARE.lines)}`);
const BELLY_PATH = new Path2D('M32 34.4C26.6 34.4 23 40.4 23 46.8C23 53.4 26.6 57.8 32 57.8C37.4 57.8 41 53.4 41 46.8C41 40.4 37.4 34.4 32 34.4Z');
const STRIPES = new Path2D('M25 39.8Q32 41.6 39 39.8M23.8 44Q32 46 40.2 44M23.4 48.4Q32 50.4 40.6 48.4M24.4 52.8Q32 54.6 39.6 52.8');

/** Fills a path with an SVG-style radial gradient laid over a box (objectBoundingBox units, so it may be oval). */
function boxFill(ctx: CanvasRenderingContext2D, path: Path2D, box: [number, number, number, number], at: [number, number, number], stops: [number, string][]) {
  const [x, y, w, h] = box;
  ctx.save();
  ctx.clip(path);
  ctx.translate(x, y);
  ctx.scale(w, h);
  const g = ctx.createRadialGradient(at[0], at[1], 0, at[0], at[1], at[2]);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 3, 3);
  ctx.restore();
}
const IRIS: [number, string][] = [
  [0, P.irisLight],
  [0.5, C.marigold],
  [1, P.irisDeep],
];

function begin(ctx: CanvasRenderingContext2D, area: typeof FACE) {
  const s = area.px;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -area.x * s, -area.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

export function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  begin(ctx, FACE);
  const squash = (cx: number, cy: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1 - 0.9 * f.lid);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };

  if (f.eyes === 'glare') {
    // Cross: the golden eyes cut flat under heavy brows slanting down to the snout, a crease between them.
    GLARE_EYE.forEach((eye, i) =>
      squash(i ? 38.2 : 25.8, 21.8, () => {
        boxFill(ctx, eye, [i ? 34.2 : 21.6, 18.8, 8.2, 6], [0.4, 0.3, 0.8], IRIS);
        ctx.save();
        ctx.clip(eye);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse((i ? 38.2 : 25.8) + f.px * 0.6, 21.8 + f.py * 0.4, 1.6, 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = P.light;
        ctx.beginPath();
        ctx.arc((i ? 38.8 : 26.4) + f.px * 0.6, 21.4 + f.py * 0.4, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = P.scaleDeeper;
        ctx.lineWidth = 0.8;
        ctx.stroke(eye);
      }),
    );
    ctx.fillStyle = P.scaleDeeper;
    for (const b of GLARE_BROW) ctx.fill(b);
    ctx.strokeStyle = P.scaleDeeper;
    ctx.lineWidth = 0.55;
    ctx.stroke(GLARE_LINES);
  } else if (f.eyes === 'open') {
    // Soft shadows round the eyes (gone in a blink), then the eyes with their rings and two sparkles.
    ctx.globalAlpha = 0.28 * (1 - f.lid);
    ctx.fillStyle = P.scaleDeep;
    for (const cx of [25.2, 38.8]) {
      ctx.beginPath();
      ctx.ellipse(cx, 20.4, 4.7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const e of dragonEyes) {
      squash(e.cx, e.cy + e.ry * 0.1, () => {
        const ring = new Path2D();
        ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
        boxFill(ctx, ring, [e.cx - e.rx, e.cy - e.ry, 2 * e.rx, 2 * e.ry], [0.4, 0.3, 0.8], IRIS);
        ctx.save();
        ctx.clip(ring);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse(e.cx + f.px * 1.1, e.cy + f.py, e.pupil!.rx, e.pupil!.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = P.scaleDeeper;
        ctx.lineWidth = 0.9;
        ctx.stroke(ring);
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc(e.cx + e.glint.dx, e.cy + e.glint.dy, e.glint.r, 0, Math.PI * 2);
        ctx.fill();
        if (e.glint2) {
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.arc(e.cx + e.glint2.dx, e.cy + e.glint2.dy, e.glint2.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      });
    }
  } else {
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = f.eyes === 'happy' ? 1.7 : 1.4;
    ctx.stroke(f.eyes === 'happy' ? HAPPY : SHUT);
  }

  // Rosy cheeks.
  for (const cx of [20.2, 43.8]) {
    ctx.save();
    ctx.translate(cx, 26.4);
    ctx.scale(f.swell * 2.8, f.swell * 1.75);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, P.blush);
    g.addColorStop(1, 'rgb(255 141 180 / 0)');
    ctx.globalAlpha = f.blush;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // A gleam on the snout (its nostrils stand out from it in 3D).
  ctx.save();
  ctx.translate(30.4, 25.6);
  ctx.scale(1.6, 0.5);
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = P.light;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // The mouth, its little fang always showing.
  ctx.fillStyle = P.light;
  if (f.mouth === 'grin') {
    ctx.fillStyle = P.ink;
    ctx.fill(GRIN);
    ctx.fillStyle = P.tongue;
    ctx.fill(TONGUE);
    ctx.fillStyle = P.light;
    ctx.fill(GRIN_FANG);
  } else {
    ctx.strokeStyle = P.ink;
    ctx.lineWidth = f.mouth === 'frown' ? 1 : 0.9;
    ctx.stroke(f.mouth === 'frown' ? FROWN : SMILE);
    ctx.fill(f.mouth === 'frown' ? FROWN_FANG : SMILE_FANG);
  }
}

/** Its pale belly crossed with stripes, as the flat drawing paints it (the light from the model does the rest). */
export function drawBelly(ctx: CanvasRenderingContext2D) {
  begin(ctx, BELLY);
  boxFill(ctx, BELLY_PATH, [23, 34.4, 18, 23.4], [0.4, 0.28, 0.85], [
    [0, P.bellyLight],
    [0.55, P.belly],
    [1, P.bellyShade],
  ]);
  ctx.strokeStyle = P.stripe;
  ctx.lineWidth = 0.75;
  ctx.stroke(STRIPES);
}

export function canvasTexture(area: typeof FACE, anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = area.w * area.px;
  c.height = area.h * area.px;
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = anisotropy;
  return { ctx: c.getContext('2d')!, texture: t };
}

/** A little cloud of smoke: round puffs (in a 16-unit box) shaded white to a soft lilac grey, as the flat smoke. */
export function smokeTexture(puffs: [number, number, number][]) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.scale(8, 8);
  for (const [x, y, r] of puffs) {
    const g = ctx.createRadialGradient(x - 0.24 * r, y - 0.32 * r, 0, x - 0.24 * r, y - 0.32 * r, 1.5 * r);
    g.addColorStop(0, C.white);
    g.addColorStop(0.6, P.smoke);
    g.addColorStop(1, P.smokeRim);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** A smoke ring, blown while it hums. */
export function ringTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.strokeStyle = P.smoke;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(32, 32, 22, 17, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = C.white;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(32, 32, 22, 17, 0, Math.PI * 1.05, Math.PI * 1.45);
  ctx.stroke();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
