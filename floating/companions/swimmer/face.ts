/**
 * The Swimmer's face, for his 3D model (model.ts): the flat drawing's own face (art.tsx), drawn on its grid into a
 * canvas that is pressed onto his head. Warm brown eyes with two sparkles, friendly brows, a few soft freckles across
 * his nose and cheeks, rosy cheeks and a bright open smile; happy and shut eyes, a cross glare, an open grin, a sleepy
 * smile, a yawn and a frown; and the soft shadow his goggles cast on his brow.
 */
import { C, mirror } from '../kit';
import type { Face } from '../3d/kit';
import { SWIMMER, swimmerEyes } from './art';

/** The part of the grid the face texture covers, and its pixels per unit. */
export const FACE = { x: 15.5, y: 12.5, w: 33, h: 25, px: 16 };

const P = (d: string) => new Path2D(d);
const BROW_L = 'M23.6 20.6Q26.4 18.9 29.6 20';
const BROW = [
  { path: P(BROW_L), cx: 26.6, cy: 19.7 },
  { path: P(mirror(BROW_L)), cx: 37.4, cy: 19.7 },
];
const HAPPY = P('M24.3 25Q26.7 22.4 29.1 25M34.9 25Q37.3 22.4 39.7 25');
const SHUT = P('M24.3 24Q26.7 26.2 29.1 24M34.9 24Q37.3 26.2 39.7 24');
const GLARE_BROW = 'M22.4 18.9Q26.6 18.7 30.8 21.6L30.2 22.9Q26.4 21 22.5 20.9Z';
const GLARE_EYE = 'M24.3 22.2L29.1 23.8C29.1 25.6 28.1 26.8 26.7 26.8C25.3 26.8 24.3 25.4 24.3 22.2Z';
const GLARE_BROWS = [P(GLARE_BROW), P(mirror(GLARE_BROW))];
const GLARE_EYES = [P(GLARE_EYE), P(mirror(GLARE_EYE))];
const CREASE = P('M31.3 20.4Q31.6 21.4 31.2 22.2M32.7 20.4Q32.4 21.4 32.8 22.2');
const NOSE = P('M32.3 25.6q-1 2.5.4 3');
const NOSE_LIGHT = P('M31.8 26.4q-.2.8 0 1.4');
/** The goggles' soft shadow on his brow. */
const GOGGLE_SHADE = P('M23.6 17.4Q32 15.5 40.4 17.4');
/** At rest: a bright open smile, the upper teeth showing. */
const SMILE = P('M28.7 30.3Q32 31.5 35.3 30.3Q34.7 33.2 32 33.3Q29.3 33.2 28.7 30.3Z');
const SMILE_TEETH = P('M29.1 30.6Q32 31.7 34.9 30.6L34.75 31.35Q32 32.4 29.25 31.35Z');
const SMILE_TONGUE = P('M30.5 32.7Q32 32 33.5 32.7Q32.9 33.3 32 33.3Q31.1 33.3 30.5 32.7Z');
const SMILE_CORNERS = P('M28.55 30.25L28.1 29.85M35.45 30.25L35.9 29.85');
/** Beaming: wider and deeper. */
const GRIN = P('M28 29.9Q32 31.3 36 29.9Q35.5 34.7 32 34.8Q28.5 34.7 28 29.9Z');
const TEETH = P('M28.5 30.25Q32 31.55 35.5 30.25L35.35 31.35Q32 32.6 28.75 31.35Z');
const TONGUE = P('M29.9 33.8Q32 32.6 34.1 33.6Q33.4 34.75 32 34.8Q30.6 34.75 29.9 33.8Z');
const SLEEP_SMILE = P('M29.4 31Q32 33 34.6 31');
const FROWN = P('M29.3 33Q32 30.9 34.7 32.8');
/** Freckles from the sun: beside the bridge of his nose and across the tops of his cheeks. */
const FRECKLES: [number, number, number][] = [
  [30.5, 26.7, 0.3],
  [33.6, 26.5, 0.3],
  [24, 27.6, 0.34],
  [25.4, 28.2, 0.3],
  [23.7, 29, 0.28],
  [40, 27.6, 0.34],
  [38.6, 28.2, 0.3],
  [40.3, 29, 0.28],
];

/** What the face shows beyond the runtime's Face: brows lifted and flicked, a yawn, a grin in the jump, sleepy lids. */
export interface Looks {
  lift: [number, number];
  tilt: [number, number];
  yawn: boolean;
  cheer: boolean;
  sleepy: boolean;
}

export function drawFace(ctx: CanvasRenderingContext2D, f: Face, look: Looks) {
  const g = SWIMMER;
  const s = FACE.px;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -FACE.x * s, -FACE.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const iris = (x: number, y: number, w: number, h: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, h);
    const grad = ctx.createRadialGradient(0.4, 0.3, 0, 0.4, 0.3, 0.8);
    grad.addColorStop(0, g.irisLight);
    grad.addColorStop(0.5, g.iris);
    grad.addColorStop(1, g.irisDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1, 1);
    ctx.restore();
  };
  const squash = (cx: number, cy: number, lid: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1 - 0.9 * lid);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };
  const lid = look.sleepy ? Math.max(f.lid, 0.55) : f.lid;

  // A soft shadow under his goggles on his brow.
  ctx.save();
  ctx.filter = `blur(${0.45 * s}px)`;
  ctx.globalAlpha = 0.3;
  ctx.strokeStyle = g.skinShade;
  ctx.lineWidth = 1.6;
  ctx.stroke(GOGGLE_SHADE);
  ctx.restore();

  // Rosy cheeks, a little rosy even at rest.
  for (const cx of [22.9, 41.1]) {
    ctx.save();
    ctx.translate(cx, 28.7);
    ctx.scale(2.5 * f.swell, 1.45 * f.swell);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, g.blush);
    grad.addColorStop(1, 'rgb(255 138 114 / 0)');
    ctx.globalAlpha = Math.min(1, 0.15 + 0.7 * f.blush);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // His freckles, soft-edged.
  ctx.save();
  ctx.filter = `blur(${0.08 * s}px)`;
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = g.freckle;
  for (const [x, y, r] of FRECKLES) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (f.eyes === 'glare') {
    // Cross: heavy brows slanting down to his nose, eyes cut flat beneath, a crease between.
    ctx.fillStyle = g.brow;
    GLARE_BROWS.forEach((b) => ctx.fill(b));
    [26.7, 37.3].forEach((cx, i) =>
      squash(cx, 24.5, lid, () => {
        ctx.save();
        ctx.clip(GLARE_EYES[i]);
        iris(cx - 2.4, 22.2, 4.8, 4.6);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(cx + (i ? -0.3 : 0.3) + f.px * 0.5, 24.8 + f.py * 0.3, 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc(cx + (i ? 0.5 : 1.1) + f.px * 0.5, 24.3 + f.py * 0.3, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }),
    );
    ctx.strokeStyle = g.skinDeep;
    ctx.lineWidth = 0.5;
    ctx.stroke(CREASE);
  } else {
    // Friendly brows, lifting as he perks up, one flicking up now and then.
    ctx.strokeStyle = g.brow;
    ctx.lineWidth = 1.45;
    BROW.forEach((b, i) => {
      ctx.save();
      ctx.translate(b.cx, b.cy - look.lift[i]);
      ctx.rotate(look.tilt[i]);
      ctx.translate(-b.cx, -b.cy);
      ctx.stroke(b.path);
      ctx.restore();
    });
    if (f.eyes === 'open') {
      for (const e of swimmerEyes) {
        squash(e.cx, e.cy + e.ry * 0.1, lid, () => {
          const ring = new Path2D();
          ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
          ctx.save();
          ctx.clip(ring);
          iris(e.cx - e.rx, e.cy - e.ry, e.rx * 2, e.ry * 2);
          ctx.fillStyle = C.ink;
          ctx.beginPath();
          ctx.ellipse(e.cx + f.px * 0.9, e.cy + f.py * 0.85, e.pupil?.rx ?? 1.38, e.pupil?.ry ?? 1.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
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
      ctx.strokeStyle = g.brow;
      ctx.lineWidth = f.eyes === 'happy' ? 1.5 : 1.35;
      ctx.stroke(f.eyes === 'happy' ? HAPPY : SHUT);
    }
  }

  // The shading line down the side of his nose, and a touch of light on it (the nose itself stands out in 3D).
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = g.skinShade;
  ctx.lineWidth = 0.8;
  ctx.stroke(NOSE);
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = C.white;
  ctx.lineWidth = 0.45;
  ctx.stroke(NOSE_LIGHT);
  ctx.restore();

  // His mouth: a bright open smile; beaming wider; a soft smile asleep; a yawn on waking; a frown when cross.
  const open = (shape: Path2D, teeth: Path2D, tongue: Path2D, lip: number) => {
    ctx.fillStyle = g.mouth;
    ctx.fill(shape);
    ctx.save();
    ctx.clip(shape);
    ctx.fillStyle = g.teeth;
    ctx.fill(teeth);
    ctx.fillStyle = g.tongue;
    ctx.fill(tongue);
    ctx.restore();
    ctx.strokeStyle = g.lip;
    ctx.lineWidth = lip;
    ctx.stroke(shape);
  };
  if (f.eyes === 'shut' && look.yawn) {
    ctx.fillStyle = g.mouth;
    ctx.strokeStyle = g.lip;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.ellipse(32, 32, 1.9, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = g.tongue;
    ctx.beginPath();
    ctx.ellipse(32, 33.3, 1.2, 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.mouth === 'grin' || (look.cheer && f.mouth === 'smile')) {
    open(GRIN, TEETH, TONGUE, 0.7);
  } else if (f.mouth === 'frown') {
    ctx.strokeStyle = g.lip;
    ctx.lineWidth = 1.1;
    ctx.stroke(FROWN);
  } else if (f.eyes === 'shut') {
    ctx.strokeStyle = g.lip;
    ctx.lineWidth = 1;
    ctx.stroke(SLEEP_SMILE);
  } else {
    open(SMILE, SMILE_TEETH, SMILE_TONGUE, 0.55);
    ctx.lineWidth = 0.6;
    ctx.stroke(SMILE_CORNERS);
  }
}
