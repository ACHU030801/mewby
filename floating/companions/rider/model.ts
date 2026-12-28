/**
 * The Rider in 3D (runs on ../3d/runtime.ts, which reads his life off the bubble's svg every frame).
 *
 * Built from rounded shapes in code, part for part as the flat drawing (art.tsx): his big head with warm brown skin,
 * short black coiled hair running down into his sideburns and a full black beard with a moustache (one shell of
 * tight coils over his skull, the back of his head included), ears and a nose that stands out a little; the black
 * leather moto jacket with its standing collar, wide lapels, silver studs, the asymmetric silver zip, the silver
 * chevrons on its chest, reflective bands at the cuffs and the belted hem with its buckle; bare hands; dark indigo
 * jeans; black riding boots with a buckled strap. Arms bend at the elbow, so a wave lifts his hand beside his head with
 * the palm out and the jump punches a fist up. His face is the flat face: the same paths (brows, eyes, happy, shut and
 * cross eyes, nose, smile, grin, yawn, frown, blush) drawn into textures pressed onto his skin and his beard. Units
 * are the flat drawing's grid: x across from its middle, y up from the ground under him, z toward the viewer.
 *
 * He rests standing and walks on two feet (legs on stride and step, both arms swinging, each against its leg); he naps
 * sitting on the ground with his boots out in front of him, soles to us, his hands in his lap and his head lolling
 * onto his shoulder.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  QuadraticBezierCurve3,
  Quaternion,
  Raycaster,
  SphereGeometry,
  SplineCurve,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type Model, type ModelFactory } from '../3d/kit';
import { IN_OUT, OUT, approach, bezier, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';

/* ---------------- the flat drawing's colours (art.tsx keeps them to itself) ---------------- */

const R = {
  skin: '#a26a45',
  skinLight: '#c88d60',
  skinShade: '#7c4a2b',
  palm: '#d29d77',
  hair: '#141317',
  lip: '#a85d4a',
  mouth: '#3b1714',
  tongue: '#d76a5c',
  teeth: '#fbf6f0',
  irisLight: '#f6c27a',
  iris: '#b06a2e',
  irisDeep: '#4f2810',
  jacket: '#25272c',
  jacketDeep: '#0e0f12',
  silver: '#e3e7ec',
  silverDeep: '#9aa2ad',
  blush: '#e0705a',
  eyeLine: '#1c1210',
};
/** His eyes, as art.tsx's riderEyes. */
const EYES = [27, 37].map((cx) => ({ cx, cy: 18.9, rx: 2.4, ry: 2.8, pupil: { rx: 1.35, ry: 1.6 }, glint: { dx: 0.8, dy: -1, r: 0.78 }, glint2: { dx: -0.8, dy: 1, r: 0.38 } }));

/* ---------------- where things are, on the flat drawing's grid ---------------- */

/** His hips (the flat drawing's torso origin and hips, gy 45.4): the body stands here, the legs hang from here. */
const HIP_Y = 16.2;
/** Shoulders (gy 34.8), out from his middle. */
const SHOULDER = { x: 8.8, y: 26.8 };
/** His head turns at the top of his neck (gy 30), and its middle is at gy 17.8, a little in front of his body. */
const NECK_Y = 31.6;
const HEAD_Y = 43.8;
const HEAD_Z = 1;
/** Arms: shoulder to elbow, elbow to wrist, wrist to the middle of the hand. Legs: hip to knee, knee to ankle. */
const UPPER = 6.3;
const FORE = 6.1;
const HAND = 1.9;
const THIGH = 6.8;
const SHIN = 6.2;
const ANKLE = HIP_Y - THIGH - SHIN;
/** The hips' height over the ground, and the knee's (both legs straight). */
const LEG = HIP_Y;
const LOW = SHIN + ANKLE;

// The camera looks at TARGET_Y from a little above. A face nearer the camera than the outline looks a touch bigger
// and lower, so the face is pressed on a touch smaller about the target (FS) and a touch higher (RAISE), to come out at
// the flat face's size and place; the jacket's front likewise (JS, JRAISE).
const TARGET_Y = 29.6;
const FS = 0.962;
const RAISE = 0.55;
const JS = 0.978;
const JRAISE = 0.4;
/** Where a point of the flat face lands on the head (head-local), and back across. */
const faceX = (gx: number) => (gx - 32) * FS;
const faceY = (gy: number) => TARGET_Y + (32 - gy) * FS + RAISE - HEAD_Y;
const flatX = (x: number) => 32 + x / FS;
/** Where a point of the flat jacket lands on his body (torso-local, from his hips). */
const coatX = (gx: number) => (gx - 32) * JS;
const coatY = (gy: number) => TARGET_Y + (32 - gy) * JS + JRAISE - HIP_Y;
/** World height to the body's own (from his hips). */
const yl = (worldY: number) => worldY - HIP_Y;

/* ---------------- his face, drawn as the flat Rider's ---------------- */

/** The part of the grid the face texture covers (skin), and the mouth's (pressed onto his beard), pixels per unit. */
const FACE = { x: 20.4, y: 9.4, w: 23.2, h: 20.6, px: 20 };
const MOUTH = { x: 27.2, y: 24.4, w: 9.6, h: 6.4, px: 24 };
const P2 = (d: string) => new Path2D(d);
const BROW = 'M23.2 15.6C24.4 14 27 13.2 29.6 13.8C30.2 14 30.3 14.8 29.8 15.2C27.6 14.8 25.4 15 23.6 16C23.3 16.1 23.1 15.8 23.2 15.6Z';
const BROWS = [
  { path: P2(BROW), cx: 26.5, cy: 14.7 },
  { path: P2(mirror(BROW)), cx: 37.5, cy: 14.7 },
];
const HAPPY = P2('M24.6 19.6Q27 16.7 29.4 19.6M34.6 19.6Q37 16.7 39.4 19.6');
const SHUT = P2('M24.6 18.8Q27 21.1 29.4 18.8M34.6 18.8Q37 21.1 39.4 18.8');
const GLARE_BROW = 'M22.8 14.6C25.4 14.4 28.4 15.4 30.8 17.4L30.2 18.6C28 17.4 25.4 16.6 23 16.4C22.4 16.2 22.3 14.8 22.8 14.6Z';
const GLARE_EYE = 'M24.6 17.4L29.4 18.9C29.3 20.7 28.3 21.6 27 21.6C25.5 21.6 24.6 20.1 24.6 17.4Z';
const GLARE_BROWS = [P2(GLARE_BROW), P2(mirror(GLARE_BROW))];
const GLARE_EYES = [P2(GLARE_EYE), P2(mirror(GLARE_EYE))];
const CREASE = P2('M31.1 16.2L31.5 17.6M32.9 16.2L32.5 17.6');
const NOSTRILS = P2('M30.5 21.6C30.6 22.6 31.2 23 32 23C32.8 23 33.4 22.6 33.5 21.6');
const SMILE = P2('M29.4 25.4Q32 27.2 34.6 25.4Q32 28.6 29.4 25.4Z');
const GRIN = P2('M28.8 25.2Q32 26.4 35.2 25.2C35 27.8 33.8 29.4 32 29.4C30.2 29.4 29 27.8 28.8 25.2Z');
const TEETH = P2('M29.3 25.5Q32 26.6 34.7 25.5L34.5 26.7Q32 27.6 29.5 26.7Z');
const TONGUE = P2('M30.2 28.4Q32 27.4 33.8 28.4Q33 29.2 32 29.2Q31 29.2 30.2 28.4Z');
const YAWN_TONGUE = P2('M30.8 28.3Q32 27.6 33.2 28.3Q32.7 29 32 29Q31.3 29 30.8 28.3Z');
const FROWN = P2('M29.6 27.6Q32 25.4 34.4 27.6');

/** What his face shows beyond the runtime's Face: brows lifted and cocked, a yawn, a grin in the jump, sleepy lids. */
interface Looks {
  lift: [number, number];
  tilt: [number, number];
  yawn: boolean;
  cheer: boolean;
  sleepy: boolean;
}

/** A canvas drawn in grid units over a box of the grid. */
function begin(ctx: CanvasRenderingContext2D, box: { x: number; y: number; px: number }) {
  const s = box.px;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -box.x * s, -box.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}
/** Fills a box of the grid with the flat drawing's iris gradient (radial at 0.4, 0.32, r 0.8 of the box). */
function irisIn(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  const g = ctx.createRadialGradient(0.4, 0.32, 0, 0.4, 0.32, 0.8);
  g.addColorStop(0, R.irisLight);
  g.addColorStop(0.55, R.iris);
  g.addColorStop(1, R.irisDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1, 1);
  ctx.restore();
}
/** The flat drawing's blush runs from 0.45 at rest to 0.9 happy and 1 cross; the runtime says 0.6 … 1. */
const blushAlpha = (b: number) => clamp01(0.45 + (b - 0.6) * 1.5);

function drawFace(ctx: CanvasRenderingContext2D, f: Face, look: Looks) {
  begin(ctx, FACE);
  const squash = (cx: number, cy: number, lid: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1 - 0.9 * lid);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };
  const lid = look.sleepy ? Math.max(f.lid, 0.55) : f.lid;

  // Rosy cheeks.
  for (const cx of [24.3, 39.7]) {
    ctx.save();
    ctx.translate(cx, 21.7);
    ctx.scale(2.1 * f.swell, 1.15 * f.swell);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, R.blush);
    g.addColorStop(1, 'rgb(224 112 90 / 0)');
    ctx.globalAlpha = blushAlpha(f.blush);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (f.eyes === 'glare') {
    // Cross: heavy brows slanting down to his nose, over eyes cut flat beneath; creases between them.
    ctx.fillStyle = R.hair;
    GLARE_BROWS.forEach((b) => ctx.fill(b));
    [27, 37].forEach((cx, i) =>
      squash(cx, 19.5, lid, () => {
        ctx.save();
        ctx.clip(GLARE_EYES[i]);
        irisIn(ctx, cx - 2.4, 17.4, 4.8, 4.2);
        const x = cx + (i ? -0.2 : 0.2) + f.px * 0.5;
        const y = 19.8 + f.py * 0.3;
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(x, y, 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc(x + 0.6, y - 0.4, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }),
    );
    ctx.strokeStyle = R.skinShade;
    ctx.lineWidth = 0.5;
    ctx.stroke(CREASE);
  } else {
    // His thick brows: lifting as he perks up, one cocked up now and then.
    ctx.fillStyle = R.hair;
    BROWS.forEach((b, i) => {
      ctx.save();
      ctx.translate(b.cx, b.cy - look.lift[i]);
      ctx.rotate(look.tilt[i]);
      ctx.translate(-b.cx, -b.cy);
      ctx.fill(b.path);
      ctx.restore();
    });
    if (f.eyes === 'open') {
      for (const e of EYES) {
        squash(e.cx, e.cy + e.ry * 0.1, lid, () => {
          const ring = new Path2D();
          ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
          ctx.save();
          ctx.clip(ring);
          irisIn(ctx, e.cx - e.rx, e.cy - e.ry, e.rx * 2, e.ry * 2);
          ctx.fillStyle = C.ink;
          ctx.beginPath();
          ctx.ellipse(e.cx + f.px * 0.85, e.cy + f.py, e.pupil.rx, e.pupil.ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = C.white;
          ctx.beginPath();
          ctx.arc(e.cx + e.glint.dx, e.cy + e.glint.dy, e.glint.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.8;
          ctx.beginPath();
          ctx.arc(e.cx + e.glint2.dx, e.cy + e.glint2.dy, e.glint2.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        });
      }
    } else {
      ctx.strokeStyle = R.eyeLine;
      ctx.lineWidth = f.eyes === 'happy' ? 1.45 : 1.25;
      ctx.stroke(f.eyes === 'happy' ? HAPPY : SHUT);
    }
  }

  // Under his nose (which stands out in 3D): the line of his nostrils.
  ctx.strokeStyle = R.skinShade;
  ctx.lineWidth = 0.7;
  ctx.stroke(NOSTRILS);
}

/** His mouth, pressed onto his beard: the smile, an open grin, a yawn on waking, a frown when cross. */
function drawMouth(ctx: CanvasRenderingContext2D, f: Face, look: Looks) {
  begin(ctx, MOUTH);
  if (f.eyes === 'shut' && look.yawn) {
    ctx.fillStyle = R.mouth;
    ctx.strokeStyle = R.lip;
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.ellipse(32, 27, 1.7, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = R.tongue;
    ctx.fill(YAWN_TONGUE);
  } else if (f.mouth === 'grin' || (look.cheer && f.mouth === 'smile')) {
    ctx.fillStyle = R.mouth;
    ctx.fill(GRIN);
    ctx.fillStyle = R.teeth;
    ctx.fill(TEETH);
    ctx.fillStyle = R.tongue;
    ctx.fill(TONGUE);
    ctx.strokeStyle = R.lip;
    ctx.lineWidth = 0.55;
    ctx.stroke(GRIN);
  } else if (f.mouth === 'frown') {
    ctx.strokeStyle = R.lip;
    ctx.lineWidth = 1.2;
    ctx.stroke(FROWN);
  } else {
    ctx.fillStyle = R.lip;
    ctx.fill(SMILE);
  }
}

/* ---------------- the jacket's front, drawn as the flat one ---------------- */

const JACKET = { x: 19.6, y: 30.6, w: 24.8, h: 14.4, px: 16 };
const LAPEL = 'M24 33.3L29.9 34.9L28.9 37.2L26.5 39.4C24.9 38.2 24 36.2 24 33.3Z';
const LAPEL_EDGE = 'M24.4 33.6L29.6 35M29.4 35.6L26.8 38.9';
const CHEVRONS = 'M27.3 39.9L25.8 41.15L27.3 42.4M29.1 39.9L27.6 41.15L29.1 42.4';
/** The zip, from under the collar to the belt (the flat drawing's curve). */
const ZIP: [number, number][] = [
  [30.6, 35.4],
  [31.5, 38.4],
  [33, 41.6],
  [34.4, 44.6],
];
function drawJacket(ctx: CanvasRenderingContext2D) {
  begin(ctx, JACKET);
  // A soft shade under the collar.
  ctx.save();
  ctx.filter = `blur(${0.5 * JACKET.px}px)`;
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = R.jacketDeep;
  ctx.lineWidth = 1.1;
  ctx.stroke(P2('M25.3 33.4C27.3 34.6 29.6 35.1 32 35.1C34.4 35.1 36.7 34.6 38.7 33.4'));
  ctx.restore();
  // The wide lapels, lit from the upper left, with a pale edge.
  for (const d of [LAPEL, mirror(LAPEL)]) {
    const left = d === LAPEL ? 24 : 34.1;
    const g = ctx.createLinearGradient(left, 33.3, left + 5.9, 39.4);
    g.addColorStop(0, '#62676f');
    g.addColorStop(1, R.jacket);
    ctx.fillStyle = g;
    ctx.fill(P2(d));
  }
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = C.white;
  ctx.lineWidth = 0.4;
  ctx.stroke(P2(`${LAPEL_EDGE}${mirror(LAPEL_EDGE)}`));
  ctx.globalAlpha = 1;
  // The zip's shadow (the zip itself stands out in 3D) and its pull.
  ctx.strokeStyle = R.jacketDeep;
  ctx.lineWidth = 0.7;
  ctx.stroke(P2('M31.2 35.4C32.1 38.4 33.6 41.6 35 44.6'));
  ctx.save();
  ctx.translate(31, 37);
  ctx.rotate(rad(-18));
  ctx.fillStyle = R.silver;
  ctx.beginPath();
  ctx.roundRect(-0.5, -0.9, 1, 1.8, 0.45);
  ctx.fill();
  ctx.restore();
  // The reflective chevrons on his chest.
  ctx.strokeStyle = R.silver;
  ctx.lineWidth = 0.7;
  ctx.stroke(P2(`${CHEVRONS}${mirror(CHEVRONS)}`));
}

/* ---------------- shapes ---------------- */

/** Matches a reshaped lathe's normals across its seam (where it meets itself), so it shows no line. */
function relight(g: BufferGeometry, segments: number, points: number) {
  g.computeVertexNormals();
  const n = g.attributes.normal;
  const v = new Vector3();
  for (let j = 0; j < points; j++) {
    const a = j;
    const b = segments * points + j;
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  n.needsUpdate = true;
}
/** A lathe turned from a smooth profile of (radius, height) points, bottom to top. */
function lathe(points: [number, number][], segments = 32, n = 32) {
  return new LatheGeometry(new SplineCurve(points.map(([r, y]) => new Vector2(r, y))).getSpacedPoints(n), segments);
}
/**
 * A lathe squared off a little (a superellipse) and made less deep than wide, as a jacket or jeans are: a body
 * rather than a barrel. `depth` says how deep it is at a height.
 */
function boxedLathe(points: [number, number][], segments: number, n: number, depth: (y: number) => number, square = 2.6) {
  const g = lathe(points, segments, n);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-6) continue;
    const k = 1 / (Math.abs(x / r) ** square + Math.abs(z / r) ** square) ** (1 / square);
    p.setXYZ(i, x * k, y, z * k * depth(y));
  }
  relight(g, segments, n + 1);
  return g;
}
/** A rounded box (a superellipsoid): flat-ish faces and soft edges, `n` from 2 (an ellipsoid) up (squarer). */
function roundedBox(rx: number, ry: number, rz: number, n: number, ny = n) {
  const g = new SphereGeometry(1, 32, 20);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = (Math.abs(x) ** n + Math.abs(z) ** n) ** (ny / n) + Math.abs(y) ** ny;
    const s = 1 / k ** (1 / ny);
    p.setXYZ(i, x * s * rx, y * s * ry, z * s * rz);
  }
  g.computeVertexNormals();
  return g;
}
/** A smooth curve through a table of (x, y) knots (Catmull-Rom, held flat past its ends). */
function curve(T: readonly (readonly [number, number])[], x: number) {
  if (x <= T[0][0]) return T[0][1];
  if (x >= T[T.length - 1][0]) return T[T.length - 1][1];
  let i = 0;
  while (x > T[i + 1][0]) i++;
  const p0 = T[Math.max(0, i - 1)];
  const p1 = T[i];
  const p2 = T[i + 1];
  const p3 = T[Math.min(T.length - 1, i + 2)];
  const h = p2[0] - p1[0];
  const u = (x - p1[0]) / h;
  const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0] || 1)) * h;
  const m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0] || 1)) * h;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p1[1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[1] + (u3 - u2) * m2;
}
/** A point along a cubic Bézier of the flat drawing. */
function cubicAt(c: [number, number][], t: number): [number, number] {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const d = 3 * u * t * t;
  const e = t * t * t;
  return [a * c[0][0] + b * c[1][0] + d * c[2][0] + e * c[3][0], a * c[0][1] + b * c[1][1] + d * c[2][1] + e * c[3][1]];
}

/** A random number for a cell of space, the same every time. */
function hash(i: number, j: number, k: number, seed: number) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683) ^ Math.imul(seed, 2654435761);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** The nearest of a scatter of points through space, `cell` apart: its offset from a point, in cells (reused). */
const near = { d2: 0, dx: 0, dy: 0, dz: 0 };
function nearest(x: number, y: number, z: number, cell: number, seed: number) {
  const fx = x / cell;
  const fy = y / cell;
  const fz = z / cell;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const iz = Math.floor(fz);
  near.d2 = 9;
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      for (let c = -1; c <= 1; c++) {
        const cx = ix + a;
        const cy = iy + b;
        const cz = iz + c;
        const dx = cx + hash(cx, cy, cz, seed) - fx;
        const dy = cy + hash(cx, cy, cz, seed + 1) - fy;
        const dz = cz + hash(cx, cy, cz, seed + 2) - fz;
        const d = dx * dx + dy * dy + dz * dz;
        if (d < near.d2) {
          near.d2 = d;
          near.dx = dx;
          near.dy = dy;
          near.dz = dz;
        }
      }
    }
  }
  return near;
}
/** Tight coils: a little dome over each of a scatter of points (0 … 1). */
const coils = (x: number, y: number, z: number, cell: number, seed: number) => Math.max(0, 1 - nearest(x, y, z, cell, seed).d2 / 0.42);

/* ---------------- his head ---------------- */

// His skull: as wide as the flat face (less the sideburns over its sides), its crown and chin where the flat face
// has them, a little squarer than an ellipse at the temples and jaw (as the flat outline is).
const SKULL = { x: 10.6, up: 11.2, down: 12.8, front: 10.2, back: 10.7 };
const skullRadii = (d: Vector3) => [SKULL.x, lerp(SKULL.down, SKULL.up, smooth(-0.15, 0.15, d.y)), lerp(SKULL.back, SKULL.front, smooth(-0.15, 0.15, d.z))];
function skullPoint(d: Vector3, out = new Vector3()) {
  const [rx, ry, rz] = skullRadii(d);
  const push = 1 + 0.05 * Math.abs(d.x * d.y) + 0.04 * Math.abs(d.z * d.y);
  return out.set(d.x * rx * push, d.y * ry * push, d.z * rz * push);
}

// His hairline across his brow, as the flat drawing draws it: how far down the hair comes (gy) at a distance across
// from his middle, round into his temples. Round the sides and back of his head, its height (head-local y) at an angle
// from the front (degrees): just over his ears, down to his nape.
const HAIR_FRONT = [[0, 10.8], [3.6, 10.85], [6, 11.3], [8.8, 12.6], [9.6, 13.6], [10.2, 14.9], [10.6, 16.6], [13, 16.6]] as const;
const HAIR_BACK = [[80, 1.3], [100, 1.2], [110, -0.6], [125, -3.8], [145, -7.2], [165, -8.9], [180, -9.3]] as const;
// The top of his beard: the moustache across his upper lip, rising at the corners of his mouth to the inside of his
// sideburns, which run up beside his eyes to his temples (gy, at a distance across from his middle).
const BEARD_FRONT = [[0, 23.2], [1.5, 23.45], [2.8, 23.6], [5, 23.45], [7.2, 23.2], [8.1, 22.5], [8.6, 21.4], [8.95, 19.4], [9.1, 17.4], [9.25, 16.2], [13, 16.2]] as const;

/** His hair and beard over his skull, in a direction from its middle: the outer surface, its facing (the skull's),
 *  how much is there (0 bare skin … 1), how much of it is hair rather than beard, and its coils (reused). */
const FUR = { p: new Vector3(), n: new Vector3(), m: 0, wHair: 0, bump: 0, d: new Vector3() };
const MOUSTACHE = faceY(23.2);
const SIDEBURN_FOOT = faceY(20.2);
const JAW = faceY(26.4);
function furAt(phi: number, theta: number) {
  const { p, n, d } = FUR;
  const around = (Math.abs(phi) * 180) / Math.PI;
  d.set(Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi));
  skullPoint(d, p);
  const [rx, ry, rz] = skullRadii(d);
  n.set(p.x / (rx * rx), p.y / (ry * ry), p.z / (rz * rz)).normalize();
  const across = Math.abs(flatX(p.x) - 32);
  // Hair: above the hairline (the flat one across his brow, the table round the back).
  const hairY = lerp(faceY(curve(HAIR_FRONT, across)), curve(HAIR_BACK, around), smooth(80, 100, around));
  const hair = smooth(hairY - 0.2, hairY + 0.2, p.y);
  // Beard: under the moustache and the sideburns' inside edge, as far back as the front of his ears, then round his
  // jaw to under his chin.
  const top = faceY(curve(BEARD_FRONT, across));
  const reach = lerp(90, 116, smooth(SIDEBURN_FOOT, JAW, p.y));
  const beard = (1 - smooth(top - 0.2, top + 0.2, p.y)) * (1 - smooth(reach - 3, reach + 3, around));
  const m = Math.max(hair, beard);
  const wHair = hair / (hair + beard + 1e-6);
  // How thick: the hair from close at the sides to full on top, rounding down to a fine edge at the hairline; the
  // beard from thin sideburns to a full chin, the moustache a little fuller over his lip.
  const edge = smooth(0, 2.4, p.y - hairY);
  const tHair = 0.3 + (0.2 + 1.55 * smooth(0.3, 1, d.y)) * edge;
  const lip = Math.exp(-(((p.y - MOUSTACHE + 0.9) / 1.1) ** 2)) * Math.max(0, d.z) ** 4;
  const tBeard = 0.22 + 0.85 * smooth(-0.3, -1, d.y) + 0.3 * lip;
  let t = lerp(tBeard, tHair, wHair);
  let bump = 0;
  if (m > 0.3) {
    const inside = smooth(0.55, 1, m);
    bump = coils(p.x, p.y, p.z, lerp(0.72, 0.85, wHair), 11);
    const lump = coils(p.x, p.y, p.z, 3.1, 5);
    t += (lerp(0.05, 0.08, wHair) * (bump - 0.45) + 0.24 * wHair * smooth(0.3, 1, d.y) * (lump - 0.4)) * inside;
  }
  p.addScaledVector(n, m * (t + 0.3) - 0.3);
  FUR.m = m;
  FUR.wHair = wHair;
  FUR.bump = bump;
  return FUR;
}

/**
 * His hair and beard: one shell over his skull, from the crown down to his hairline all the way round, and from his
 * sideburns round his jaw and under his chin. Thick on top, close at the sides and back, a full beard thickest at the
 * chin; finely coiled, the hair in bigger lumps too, so its outline is the flat drawing's bumpy one. Where there is
 * none, it tucks just under the skin, so it meets his face with no gap.
 */
function furGeometry() {
  const S = 288;
  const RINGS = 176;
  const pos = new Float32Array((S + 1) * (RINGS + 1) * 3);
  const col = new Float32Array((S + 1) * (RINGS + 1) * 3);
  const c = new Color();
  const deep = new Color();
  const base = new Color();
  const crest = new Color();
  const HAIR = [new Color('#09080b'), new Color('#19171c'), new Color('#3a3640')];
  const BEARD = [new Color('#0b0a0b'), new Color('#1d1a1b'), new Color('#383234')];
  let k = 0;
  for (let j = 0; j <= S; j++) {
    const phi = -Math.PI + (2 * Math.PI * j) / S;
    for (let i = 0; i <= RINGS; i++) {
      const { p, m, wHair, bump } = furAt(phi, (Math.PI * i) / RINGS);
      pos.set([p.x, p.y, p.z], k * 3);
      deep.copy(BEARD[0]).lerp(HAIR[0], wHair);
      base.copy(BEARD[1]).lerp(HAIR[1], wHair);
      crest.copy(BEARD[2]).lerp(HAIR[2], wHair);
      c.copy(deep)
        .lerp(base, 0.55 + 0.45 * smooth(0, 0.4, bump))
        .lerp(crest, 0.3 * smooth(0.5, 1, bump))
        .lerp(deep, 0.5 * (1 - smooth(0.6, 1, m)));
      col.set([c.r, c.g, c.b], k * 3);
      k++;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < RINGS; i++) {
      const a = j * (RINGS + 1) + i;
      const b = (j + 1) * (RINGS + 1) + i;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('color', new BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Smooth the seam at the back and the crown, where the grid meets itself.
  const nrm = geo.attributes.normal;
  const sum = new Vector3();
  const tmp = new Vector3();
  for (let i = 0; i <= RINGS; i++) {
    const a = i;
    const b = S * (RINGS + 1) + i;
    sum.fromBufferAttribute(nrm, a).add(tmp.fromBufferAttribute(nrm, b)).normalize();
    nrm.setXYZ(a, sum.x, sum.y, sum.z);
    nrm.setXYZ(b, sum.x, sum.y, sum.z);
  }
  sum.set(0, 0, 0);
  for (let j = 0; j <= S; j++) sum.add(tmp.fromBufferAttribute(nrm, j * (RINGS + 1)));
  sum.normalize();
  for (let j = 0; j <= S; j++) nrm.setXYZ(j * (RINGS + 1), sum.x, sum.y, sum.z);
  return geo;
}

/**
 * The flat drawing's coil marks: short arcs of light scattered evenly over his hair, each over the top of a coil (as
 * seen standing up), and a few under the coils low on his beard. Little tubes lying on the fur, as one geometry for
 * the hair and one for the beard.
 */
function furMarks() {
  const hair: BufferGeometry[] = [];
  const beard: BufferGeometry[] = [];
  const N = 230;
  const golden = Math.PI * (3 - Math.sqrt(5));
  const up = new Vector3();
  const right = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const ctl = new Vector3();
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N;
    const ring = Math.sqrt(1 - y * y);
    const spin = golden * i + (hash(i, 3, 7, 1) - 0.5) * 0.5;
    const theta = Math.acos(y);
    const phi = Math.atan2(ring * Math.cos(spin), ring * Math.sin(spin));
    const { p, n, m, wHair, d } = furAt(phi, theta);
    if (m < 0.97) continue;
    const isHair = wHair > 0.9;
    if (!isHair && (wHair > 0.1 || d.y > -0.62 || d.z < -0.2 || hash(i, 5, 2, 9) < 0.55)) continue;
    // "Up" on the surface (seen from the front at the crown), and across.
    up.set(0, 1, 0).addScaledVector(n, -n.y);
    if (up.lengthSq() < 0.09) up.set(0, 0, -1).addScaledVector(n, -n.z);
    up.normalize();
    right.crossVectors(up, n).normalize();
    const tilt = (hash(i, 1, 1, 4) - 0.5) * 0.7;
    const r2 = right.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(up, Math.sin(tilt));
    const u2 = up.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(right, -Math.sin(tilt));
    const w = isHair ? 0.55 : 0.62;
    const bow = (isHair ? 0.5 : -0.45) * (0.8 + 0.4 * hash(i, 2, 8, 3));
    const lift = 0.0;
    a.copy(p).addScaledVector(r2, -w).addScaledVector(n, lift);
    b.copy(p).addScaledVector(r2, w).addScaledVector(n, lift);
    ctl.copy(p).addScaledVector(u2, bow).addScaledVector(n, lift + 0.08);
    const q = new QuadraticBezierCurve3(a.clone(), ctl.clone(), b.clone());
    (isHair ? hair : beard).push(new TubeGeometry(q, 8, isHair ? 0.18 : 0.16, 5));
  }
  return { hair: mergeGeometries(hair), beard: mergeGeometries(beard) };
}

/* ---------------- poses ---------------- */

// Arms are posed by where they point, in the torso's frame (x across, y up, z toward the viewer): the upper arm and the
// forearm, each turned there from hanging straight down, and poses blend by slerp. Awake they hang leaned out 12° as
// the flat drawing draws them, the forearm back near upright, a touch forward at the elbow; the acts swing them out
// and up in the frontal plane (`a` the upper arm, `b` the forearm beyond it), as the flat life does.
const DOWN = new Vector3(0, -1, 0);
const ARM_LEAN = rad(12);
const FORE_REST = rad(-10);
const ELBOW_REST = 0.14;
// The flat life's own keyframes for his forearms (rd-wave-elbow, rd-cheer-elbow, rd-stretch-*, rd-dance-elbow), and
// his right arm stretching up on waking.
const WAVE_B: Key[] = [[0, 0], [0.16, 58], [0.28, 46], [0.4, 72], [0.52, 46], [0.64, 72], [0.8, 58], [1, 0]];
const CHEER_B: Key[] = [[0, 0], [0.3, 45], [0.72, 45], [1, 0]];
const STRETCH_A: Key[] = [[0, 0], [0.35, 120], [0.65, 120], [1, 0]];
const STRETCH_B: Key[] = [[0, 0], [0.35, 48], [0.65, 48], [1, 0]];
const DANCE_B: Key[] = [
  [0, 0], [0.08, 24], [0.125, 14], [0.1875, 38], [0.25, 14], [0.3125, 38], [0.375, 14], [0.4375, 38], [0.5, 14],
  [0.5625, 38], [0.625, 14], [0.6875, 38], [0.75, 14], [0.82, 24], [0.92, 24], [1, 0],
];
// Steam from his nose as he huffs (rd-huff): two puffs out to the sides and down a little, growing and fading.
const CSS_OUT = bezier(0, 0, 0.58, 1);
const PUFF_SHOW: Key[] = [[0, 0], [0.52, 0], [0.58, 1], [0.7, 1], [0.8, 0], [1, 0]];
const PUFF_X: Key[] = [[0, 0], [0.52, 0], [0.58, 1], [0.7, 3], [0.8, 4.4], [1, 4.4]];
const PUFF_Y: Key[] = [[0, 0], [0.52, 0], [0.58, 0.3], [0.7, 1.2], [0.8, 1.8], [1, 1.8]];
const PUFF_S: Key[] = [[0, 0.3], [0.52, 0.3], [0.58, 0.8], [0.7, 1.2], [0.8, 1.5], [1, 1.5]];

// Napping he sits down on the ground: his hips lowered onto it (the flat drawing's body drops 11.6), leaning back a
// touch, his legs out in front of him a little apart with the knees soft, so his boots stand up at the end of them
// with their soles to us; turned a little to our right, his head turned back to us and lolling onto his shoulder.
const NAP = { y: 4.5, z: -1.2, lean: -0.1, hip: -1.42, splay: 0.36, knee: 0.24, roll: rad(16), nod: 0.2 };
const NAP_TURN = 0.32;
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);

/** Bends his knees to lower his hips by `drop` with his feet flat where they stand: the thigh's and shin's angles. */
function crouch(drop: number): [number, number] {
  if (drop <= 1e-3) return [0, 0];
  const want = THIGH + LOW - drop;
  let lo = 0;
  let hi = 1.3;
  for (let i = 0; i < 18; i++) {
    const a = (lo + hi) / 2;
    const b = Math.asin(Math.min(1, (THIGH * Math.sin(a)) / LOW));
    if (THIGH * Math.cos(a) + LOW * Math.cos(b) > want) lo = a;
    else hi = a;
  }
  const a = (lo + hi) / 2;
  return [a, Math.asin(Math.min(1, (THIGH * Math.sin(a)) / LOW))];
}

/* ---------------- the model ---------------- */

function buildRider(faceTexture: Texture, mouthTexture: Texture, coatTexture: Texture) {
  const unit = new SphereGeometry(1, 32, 22);
  const skin = new MeshPhysicalMaterial({ color: '#a56c47', roughness: 0.56, sheen: 0.3, sheenRoughness: 0.5, sheenColor: '#f0b892', emissive: '#5a2410', emissiveIntensity: 0.12 });
  const skinShade = new MeshStandardMaterial({ color: '#7e4c2e', roughness: 0.7 });
  const earInner = new MeshStandardMaterial({ color: '#83492b', roughness: 0.7 });
  const palm = new MeshPhysicalMaterial({ color: '#cf9a73', roughness: 0.6, sheen: 0.3, sheenColor: '#ffd2b0', emissive: '#5a2410', emissiveIntensity: 0.08 });
  const fur = new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.6, sheen: 0.8, sheenRoughness: 0.45, sheenColor: '#6f6878', clearcoat: 0.12, clearcoatRoughness: 0.5 });
  const leatherLook = { roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.28, sheen: 0.35, sheenRoughness: 0.4, sheenColor: '#8d96ab' };
  const leather = new MeshPhysicalMaterial({ color: '#2a2c32', ...leatherLook });
  const leatherDeep = new MeshPhysicalMaterial({ color: '#141519', ...leatherLook });
  const collarLeather = new MeshPhysicalMaterial({ color: '#3a3e45', ...leatherLook, side: DoubleSide });
  const silver = new MeshStandardMaterial({ color: R.silver, roughness: 0.22, metalness: 0.3, emissive: R.silverDeep, emissiveIntensity: 0.25 });
  const reflective = new MeshStandardMaterial({ color: '#f1f3f7', roughness: 0.35, emissive: '#c9cfd9', emissiveIntensity: 0.4 });
  const denim = new MeshPhysicalMaterial({ color: '#24335a', roughness: 0.8, sheen: 0.55, sheenRoughness: 0.5, sheenColor: '#8ea3d6' });
  const boot = new MeshPhysicalMaterial({ color: '#242122', roughness: 0.34, clearcoat: 0.75, clearcoatRoughness: 0.22, sheen: 0.2, sheenColor: '#8a8486' });
  const bootRim = new MeshPhysicalMaterial({ color: '#57524f', roughness: 0.4, clearcoat: 0.5 });
  const strap = new MeshPhysicalMaterial({ color: '#3a3638', roughness: 0.45, clearcoat: 0.4 });
  const sole = new MeshStandardMaterial({ color: '#4a4446', roughness: 0.7 });
  const tread = new MeshStandardMaterial({ color: '#6d6566', roughness: 0.8 });
  const steam = new MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.4, roughness: 0.9, transparent: true, depthWrite: false });
  const decal = (map: Texture, roughness: number, extra = {}) => {
    const m = new MeshPhysicalMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness,
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      ...extra,
    });
    return m;
  };

  const ball = (mat: Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => {
    const m = new Mesh(unit, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  };
  const ray = new Raycaster();
  /** Where a point seen from the front lies on a mesh (in the mesh's own space, which here is its parent's), and the
   *  surface's facing there. */
  const onFront = (mesh: Mesh, x: number, y: number) => {
    ray.set(new Vector3(x, y, 60), new Vector3(0, 0, -1));
    const hit = ray.intersectObject(mesh)[0];
    return hit ? { at: hit.point.clone(), n: hit.face!.normal.clone() } : { at: new Vector3(x, y, 6), n: new Vector3(0, 0, 1) };
  };
  /** A small square buckle frame, facing +z. */
  const buckle = (w: number, h: number, tube: number) => {
    const g = new TorusGeometry((w / 2) * Math.SQRT2, tube, 6, 4);
    g.rotateZ(Math.PI / 4);
    g.scale(1, h / w, 1);
    return new Mesh(g, silver);
  };

  // The figure stands on the ground at its middle. `body` is at his hips: it lowers to sit for a nap; the legs hang
  // from it and the torso rises from it, swaying and breathing above the legs.
  const fig = new Group();
  const body = new Group();
  body.position.y = HIP_Y;
  fig.add(body);
  const torso = new Group();
  body.add(torso);
  const breath = new Group();
  torso.add(breath);

  // The jacket: boxy, squared shoulders under the collar, as wide as the flat drawing's between his sleeves.
  const coatDepth = (y: number) => lerp(0.66, 0.84, smooth(yl(26.5), yl(30.6), y));
  const jacket = new Mesh(
    boxedLathe(
      [
        [7.9, yl(15.7)],
        [8.6, yl(15.75)],
        [8.85, yl(16.1)],
        [8.9, yl(17.2)],
        [8.95, yl(19.5)],
        [9.08, yl(23)],
        [9.15, yl(25.6)],
        [9.0, yl(27.2)],
        [8.4, yl(28.3)],
        [7.3, yl(29.3)],
        [5.6, yl(30.1)],
        [3.8, yl(30.5)],
        [2.6, yl(30.65)],
      ],
      64,
      56,
      coatDepth,
    ),
    leather,
  );
  breath.add(jacket);
  jacket.updateMatrixWorld(true);
  // Its front as the flat drawing paints it: lapels, the zip's shadow, the chevrons.
  {
    const b = JACKET;
    const projector = new Vector3(coatX(b.x + b.w / 2), coatY(b.y + b.h / 2), 10);
    const size = new Vector3(b.w * JS, b.h * JS, 18);
    breath.add(new Mesh(new DecalGeometry(jacket, projector, new Euler(), size), decal(coatTexture, 0.42, { clearcoat: 0.5, clearcoatRoughness: 0.3 })));
  }
  // The asymmetric zip, standing out a little, and two studs on the lapels.
  {
    const pts: Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const [gx, gy] = cubicAt(ZIP, i / 20);
      const s = onFront(jacket, coatX(gx), coatY(gy));
      pts.push(s.at.addScaledVector(s.n, 0.1));
    }
    breath.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 40, 0.24, 8), silver));
    for (const gx of [26.4, 37.6]) {
      const s = onFront(jacket, coatX(gx), coatY(38.5));
      const stud = ball(silver, 0, 0, 0, 0.5, 0.5, 0.32);
      stud.position.copy(s.at);
      stud.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), s.n);
      breath.add(stud);
    }
  }
  // The belted hem, all the way round, and its buckle.
  {
    const belt = new Mesh(
      boxedLathe(
        [
          [8.6, yl(15.35)],
          [9.1, yl(15.45)],
          [9.24, yl(15.85)],
          [9.24, yl(17.05)],
          [9.12, yl(17.4)],
          [8.8, yl(17.5)],
        ],
        64,
        14,
        () => 0.66,
      ),
      leatherDeep,
    );
    breath.add(belt);
    belt.updateMatrixWorld(true);
    const s = onFront(belt, coatX(36.55), coatY(45.5));
    const frame = buckle(1.9, 1.5, 0.21);
    frame.position.copy(s.at).addScaledVector(s.n, 0.12);
    frame.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), s.n);
    breath.add(frame);
  }
  // The standing collar round his neck, low in front.
  {
    const g = new LatheGeometry(
      new SplineCurve(
        [
          [7.5, -1.3],
          [6.8, 0.2],
          [6.2, 1.5],
          [5.8, 1.8],
          [5.45, 1.45],
          [5.7, 0.4],
          [6.2, -1.4],
        ].map(([r, y]) => new Vector2(r, y)),
      ).getPoints(28),
      48,
    );
    relight(g, 48, 29);
    const collar = new Mesh(g, collarLeather);
    collar.position.set(0, yl(29.4), -0.4);
    collar.rotation.x = 0.5;
    collar.scale.set(1, 1, 0.78);
    breath.add(collar);
    // His neck, in the shade under his beard.
    const neck = new Mesh(new CylinderGeometry(3.15, 3.4, 10, 28), skinShade);
    neck.position.set(0, yl(32.2), -0.4);
    breath.add(neck);
  }

  // The seat of his jeans, under the jacket's hem, from which his legs come.
  {
    const seat = new Mesh(
      boxedLathe(
        [
          [0.01, yl(11.9)],
          [3.5, yl(12.0)],
          [6.4, yl(12.7)],
          [7.9, yl(14.0)],
          [8.45, yl(15.6)],
          [8.45, yl(18.5)],
        ],
        48,
        24,
        () => 0.66,
      ),
      denim,
    );
    body.add(seat);
  }

  // Arms: a sleeve with a round shoulder, an elbow, the forearm and its cuff (dark, zipped, a reflective band above
  // it) and a bare hand. The upper sleeve and forearm stretch when folded (as the flat drawing draws them).
  const capGeo = new SphereGeometry(1, 28, 20);
  const upperGeo = lathe(
    [
      [2.3, -UPPER - 0.9],
      [2.6, -UPPER - 0.2],
      [2.68, -UPPER + 1],
      [2.85, -3],
      [2.95, -0.6],
      [2.9, 0.4],
    ],
    28,
    20,
  );
  const foreGeo = lathe(
    [
      [2.38, -FORE - 0.2],
      [2.45, -FORE + 1.5],
      [2.55, -2],
      [2.6, -0.4],
      [2.5, 0.6],
    ],
    24,
    16,
  );
  const cuffGeo = lathe(
    [
      [1.6, -0.25],
      [2.3, -0.2],
      [2.52, 0.15],
      [2.55, 1.2],
      [2.52, 2.05],
      [2.42, 2.15],
    ],
    24,
    16,
  );
  const bandGeo = new TorusGeometry(2.53, 0.26, 8, 28);
  const fingerGeo = new CapsuleGeometry(0.5, 1.5, 4, 10);
  const arm = (side: -1 | 1) => {
    const shoulder = new Group();
    shoulder.position.set(side * SHOULDER.x, yl(SHOULDER.y), 0);
    const cap = new Mesh(capGeo, leather);
    cap.scale.set(2.95, 3.05, 2.85);
    shoulder.add(cap);
    const upper = new Mesh(upperGeo, leather);
    shoulder.add(upper);
    const elbow = new Group();
    elbow.position.y = -UPPER;
    shoulder.add(elbow);
    elbow.add(ball(leather, 0, 0, 0, 2.62));
    const fore = new Mesh(foreGeo, leather);
    elbow.add(fore);
    const wrist = new Group();
    wrist.position.y = -FORE;
    elbow.add(wrist);
    wrist.add(new Mesh(cuffGeo, leatherDeep));
    const band = new Mesh(bandGeo, reflective);
    band.position.y = 2.75;
    band.rotation.x = Math.PI / 2;
    wrist.add(band);
    // The cuff's zip, on its inside front.
    const zip = new Mesh(fingerGeo, silver);
    zip.scale.set(0.3, 0.55, 0.3);
    zip.position.set(-side * 1.4, 0.95, 2.05);
    wrist.add(zip);
    // A relaxed hand, its thumb forward on the inside.
    const hand = new Group();
    wrist.add(hand);
    const mitt = new Group();
    mitt.add(ball(skin, 0, -HAND, 0, 2.2, 2.12, 1.85), ball(skin, -side * 1.5, -1.35, 0.95, 0.75, 1.15, 0.8));
    hand.add(mitt);
    // For the left: an open hand, palm out, to wave and dance (drawn hanging, so its fingers point up when raised
    // and its thumb in toward his head), and a fist, to punch the air in the jump.
    const open = new Group();
    const fist = new Group();
    if (side === -1) {
      open.add(ball(skin, 0, -1.6, 0, 2.05, 1.8, 0.95), ball(palm, 0, -1.7, 0.7, 1.7, 1.4, 0.32));
      [-1.5, -0.5, 0.5, 1.5].forEach((x, i) => {
        const f = new Mesh(fingerGeo, palm);
        const len = i === 0 || i === 3 ? 0.85 : 1;
        f.position.set(x, -3.3 - 1.05 * len, 0.1);
        f.scale.set(1, len, 0.9);
        f.rotation.z = x * 0.06;
        open.add(f);
      });
      const thumb = new Mesh(fingerGeo, palm);
      thumb.position.set(side * 2.3, -1.1, 0.25);
      thumb.rotation.z = side * 0.85;
      open.add(thumb);
      open.visible = false;
      hand.add(open);
      fist.add(ball(skin, 0, -HAND, 0, 2.25, 2.1, 2.0));
      const curl = new Mesh(fingerGeo, skin);
      curl.position.set(0, -2.6, 1.55);
      curl.rotation.z = Math.PI / 2;
      curl.scale.set(1.45, 1.15, 1.2);
      fist.add(curl);
      const thumb2 = new Mesh(fingerGeo, skin);
      thumb2.position.set(0.5, -1.5, 1.85);
      thumb2.rotation.z = Math.PI / 2 - 0.3;
      thumb2.scale.set(1.05, 0.75, 1);
      fist.add(thumb2);
      fist.visible = false;
      hand.add(fist);
    }
    breath.add(shoulder);
    return { shoulder, upper, elbow, fore, wrist, hand, mitt, open, fist };
  };
  const armL = arm(-1);
  const armR = arm(1);

  // Legs: his jeans from under the jacket to a soft knee, the shin into the boot; a black riding boot with a pale rim,
  // a buckled strap round the shaft, a round toe and a sole with its tread.
  const thighGeo = lathe(
    [
      [3.3, -THIGH - 0.6],
      [3.38, -THIGH],
      [3.5, -4.6],
      [3.85, -2],
      [4.05, 0],
      [4.0, 2.4],
    ],
    32,
    20,
  );
  const shinGeo = lathe(
    [
      [3.18, -SHIN + 2],
      [3.24, -3.4],
      [3.3, -1],
      [3.36, 0.4],
    ],
    28,
    10,
  );
  const shaftGeo = lathe(
    [
      [3.3, -SHIN - 0.6],
      [3.4, -SHIN + 0.6],
      [3.36, -3],
      [3.36, -2.05],
      [3.1, -1.95],
    ],
    32,
    14,
  );
  const toeGeo = roundedBox(4.15, 1.95, 5.0, 2.6, 2.3);
  const heelGeo = roundedBox(3.4, 1.9, 3.2, 2.6, 2.3);
  const soleGeo = roundedBox(4.35, 0.75, 5.55, 3.2, 3.5);
  const leg = (side: -1 | 1) => {
    const hip = new Group();
    hip.position.set(side * 4.0, 0, 0);
    hip.rotation.order = 'YXZ';
    hip.add(new Mesh(thighGeo, denim));
    const knee = new Group();
    knee.position.y = -THIGH;
    hip.add(knee);
    knee.add(ball(denim, 0, 0, 0, 3.38));
    knee.add(new Mesh(shinGeo, denim));
    knee.add(new Mesh(shaftGeo, boot));
    const rim = new Mesh(new TorusGeometry(3.25, 0.3, 8, 28), bootRim);
    rim.position.y = -2.05;
    rim.rotation.x = Math.PI / 2;
    knee.add(rim);
    const band = new Mesh(new CylinderGeometry(3.55, 3.55, 0.9, 32), strap);
    band.position.y = 4.55 - (HIP_Y - THIGH);
    knee.add(band);
    const frame = buckle(1.2, 1.2, 0.16);
    const turn = side * rad(42);
    frame.position.set(Math.sin(turn) * 3.66, band.position.y, Math.cos(turn) * 3.66);
    frame.rotation.y = turn;
    knee.add(frame);
    // The foot, flexing at the ankle: toe, heel and sole.
    const foot = new Group();
    foot.position.y = -SHIN;
    knee.add(foot);
    const toe = new Mesh(toeGeo, boot);
    toe.position.set(0, -1.3, 1.6);
    const heel = new Mesh(heelGeo, boot);
    heel.position.set(0, -1.25, -0.5);
    const tread0 = new Mesh(soleGeo, sole);
    tread0.position.set(0, -2.5, 1.35);
    foot.add(toe, heel, tread0);
    // Its tread, seen when the sole turns up (napping, a stride).
    for (const z of [5.0, 3.0, -1.6]) {
      const g = ball(tread, 0, -3.22, z, 3.0, 0.12, 0.3);
      foot.add(g);
    }
    body.add(hip);
    return { hip, knee, foot };
  };
  const legL = leg(-1);
  const legR = leg(1);

  // The head: built about its middle, turned at the top of his neck.
  const neckPivot = new Group();
  neckPivot.position.set(0, yl(NECK_Y), -0.2);
  neckPivot.rotation.order = 'YXZ';
  const head = new Group();
  let headGeo: BufferGeometry = new SphereGeometry(1, 96, 64);
  headGeo.deleteAttribute('uv');
  headGeo.deleteAttribute('normal');
  headGeo = mergeVertices(headGeo);
  {
    const p = headGeo.attributes.position;
    const d = new Vector3();
    const out = new Vector3();
    for (let i = 0; i < p.count; i++) {
      d.fromBufferAttribute(p, i).normalize();
      skullPoint(d, out);
      p.setXYZ(i, out.x, out.y, out.z);
    }
    headGeo.computeVertexNormals();
  }
  const skull = new Mesh(headGeo, skin);
  head.add(skull);
  const hair = new Mesh(furGeometry(), fur);
  head.add(hair);
  {
    const marks = furMarks();
    const markLook = { roughness: 0.5, sheen: 0.6, sheenRoughness: 0.45, sheenColor: '#8a8496' };
    head.add(new Mesh(marks.hair, new MeshPhysicalMaterial({ color: '#56505e', ...markLook })));
    head.add(new Mesh(marks.beard, new MeshPhysicalMaterial({ color: '#4a4245', ...markLook })));
  }
  head.updateMatrixWorld(true);
  /** Where a point of the flat face lies on his skin (head-local), seen from the front. */
  const onFace = (gx: number, gy: number) => onFront(skull, faceX(gx), faceY(gy)).at;

  // The face, pressed onto his skin from the front, and his mouth pressed onto his beard.
  {
    const projector = new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2), 12);
    const size = new Vector3(FACE.w * FS, FACE.h * FS, 22);
    head.add(new Mesh(new DecalGeometry(skull, projector, new Euler(), size), decal(faceTexture, 0.6)));
    const mProjector = new Vector3(faceX(MOUTH.x + MOUTH.w / 2), faceY(MOUTH.y + MOUTH.h / 2), 12);
    const mSize = new Vector3(MOUTH.w * FS, MOUTH.h * FS, 14);
    head.add(new Mesh(new DecalGeometry(hair, mProjector, new Euler(), mSize), decal(mouthTexture, 0.5)));
  }

  // Ears, where the flat drawing has them, a little behind the middle of his head, with a soft fold inside.
  for (const side of [-1, 1]) {
    const ear = new Group();
    ear.position.set(side * 10.5, faceY(19.4), -0.9);
    ear.rotation.y = side * 0.35;
    ear.add(ball(skin, side * 0.7, 0, 0, 1.45, 2.75, 2.05), ball(earInner, side * 1.35, -0.1, 0.4, 0.55, 1.7, 1.15));
    head.add(ear);
  }
  // His nose, standing out a little over the moustache.
  {
    const at = onFace(32, 21.1);
    const nose = ball(skin, at.x, at.y, at.z - 0.5, 1.3, 1.2, 1.0);
    nose.rotation.x = -0.25;
    head.add(nose);
    head.add(ball(skin, at.x, at.y + 1.5, at.z - 0.6, 0.7, 1.5, 0.6));
  }

  // Napping: a bubble from his nose.
  const bubble = new Group();
  {
    const at = onFace(33.4, 23);
    bubble.position.set(at.x, at.y, at.z + 1.4);
    const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
    film.position.set(1.6, -0.9, 1.0);
    film.scale.setScalar(4.6);
    bubble.add(film);
    bubble.visible = false;
    head.add(bubble);
  }
  // Cross: a puff of steam from each nostril as he huffs.
  const puffs = [-1, 1].map((side) => {
    const at = onFace(32 + side * 2.6, 24.6);
    const puff = new Group();
    puff.position.set(at.x, at.y, at.z + 1.6);
    puff.userData.base = puff.position.clone();
    puff.add(ball(steam, side * 0.4, 0.5, 0, 0.95), ball(steam, side * -0.6, 0, 0.1, 0.8), ball(steam, side * 0.1, -0.6, 0.15, 0.7));
    puff.visible = false;
    head.add(puff);
    return puff;
  });

  head.position.set(0, HEAD_Y - NECK_Y, HEAD_Z + 0.2);
  neckPivot.add(head);
  breath.add(neckPivot);

  return { fig, body, torso, breath, neckPivot, head, armL, armR, legL, legR, bubble, puffs, steam };
}

/* ---------------- his life ---------------- */

export const model: ModelFactory = ({ anisotropy }) => {
  const canvasOf = (box: { w: number; h: number; px: number }) => {
    const c = document.createElement('canvas');
    c.width = Math.round(box.w * box.px);
    c.height = Math.round(box.h * box.px);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = anisotropy;
    return { ctx: c.getContext('2d')!, t };
  };
  const face = canvasOf(FACE);
  const mouth = canvasOf(MOUTH);
  const coat = canvasOf(JACKET);
  drawJacket(coat.ctx);
  coat.t.needsUpdate = true;
  const p = buildRider(face.t, mouth.t, coat.t);

  const gaze = new Euler();
  const turn = new Quaternion();
  const turn3 = new Quaternion();
  // His forearms' and right arm's acts, eased so one cut short settles instead of snapping; his dozing nod.
  const A = { bL: 0, aR: 0, bR: 0, doze: 0 };
  const look: Looks = { lift: [0, 0], tilt: [0, 0], yawn: false, cheer: false, sleepy: false };
  let lastFace: Face | null = null;
  let lookKey = '';
  const redraw = () => {
    if (!lastFace) return;
    drawFace(face.ctx, lastFace, look);
    drawMouth(mouth.ctx, lastFace, look);
    face.t.needsUpdate = true;
    mouth.t.needsUpdate = true;
  };

  // An arm's aim as two turns: the shoulder's, and the elbow's within it; and the folded and napping poses, from
  // where the elbow and the hand go (the sleeves stretching to reach, as the flat drawing's do).
  type Turns = { s: Quaternion; e: Quaternion };
  const turns = (): Turns => ({ s: new Quaternion(), e: new Quaternion() });
  const inv = new Quaternion();
  const fv = new Vector3();
  const aim = (U: Vector3, F: Vector3, out: Turns) => {
    out.s.setFromUnitVectors(DOWN, fv.copy(U).normalize());
    inv.copy(out.s).invert();
    out.e.setFromUnitVectors(DOWN, fv.copy(F).normalize().applyQuaternion(inv));
    return out;
  };
  const poseTo = (S: Vector3, E: Vector3, H: Vector3) => {
    const U = E.clone().sub(S);
    const F = H.clone().sub(E);
    return { t: aim(U, F, turns()), upper: U.length() / UPPER, fore: (F.length() - HAND) / FORE };
  };
  /** Folded when cross: elbows forward, the forearms across his tummy, the right on top with its hand on his left arm,
   *  the left beneath it with its hand on his right arm. The shoulders come forward a little. */
  const CROSS_Z = 1.5;
  const cross = [
    poseTo(new Vector3(-SHOULDER.x, yl(SHOULDER.y), CROSS_Z), new Vector3(-8.7, 4.6, 5.0), new Vector3(6.2, 5.0, 8.9)),
    poseTo(new Vector3(SHOULDER.x, yl(SHOULDER.y), CROSS_Z), new Vector3(8.7, 4.2, 6.0), new Vector3(-6.0, 4.1, 10.6)),
  ];
  /** Napping: hanging a little forward, the forearms in to his lap, the hands meeting there. */
  const nap = [
    poseTo(new Vector3(-SHOULDER.x, yl(SHOULDER.y), 0), new Vector3(-8.4, 4.6, 3.0), new Vector3(-1.8, 3.6, 8.6)),
    poseTo(new Vector3(SHOULDER.x, yl(SHOULDER.y), 0), new Vector3(8.4, 4.6, 3.0), new Vector3(1.8, 3.6, 8.6)),
  ];
  const awake = turns();
  const swingQ = new Quaternion();
  const uv = new Vector3();
  const wv = new Vector3();

  const model: Model = {
    root: p.fig,
    bubble: p.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [15.4 + i * 4.4, 50.2 + i * 4.8, 6]), size: [4.4, 5.2, 6], nap: [-4, -11, 6] },
      notes: { at: [0, 1].map((i) => [21.2 + i * 5, 48.2 + i * 5.8, 6]), size: [6, 5.4] },
      shadow: { w: 30, d: 7, z: 1.5, napGrow: [0.45, 1.1], napZ: 4 },
      turn: { walk: 0.95, nap: NAP_TURN, yaw: 0.38, pitch: 0.2 },
    },
    drawFace(f: Face) {
      lastFace = f;
      redraw();
    },
    apply(f) {
      const { lie, dt } = f;
      const up = 1 - lie;
      // The face's own touches: brows up as he perks up or cocks one, a yawn on waking, a grin in the jump, and sleepy
      // lids while the binder is closed. Redrawn here when they change (the runtime redraws for the rest).
      const flickL = f.flickL / 20;
      const flickR = f.flickR / 20;
      look.lift = [f.perk * 0.9 + flickL * 1.8, f.perk * 0.9 + flickR * 1.8];
      look.tilt = [rad(10) * flickL, -rad(10) * flickR];
      look.yawn = f.on('is-waking');
      look.cheer = f.on('is-happy');
      look.sleepy = f.on('is-sleepy') && !f.asleep;
      const key = `${look.lift.map((v) => v.toFixed(2))}${look.tilt.map((v) => v.toFixed(3))}${look.yawn}${look.cheer}${look.sleepy}`;
      if (key !== lookKey) {
        lookKey = key;
        redraw();
      }

      // His hips: dipping as his feet land apart in the walk (as low as his legs, straight, let them come), bending
      // his knees and springing up on the dance's beats; down onto the ground to sit for a nap.
      let drop = 0;
      let spring = 0;
      if (f.walking) {
        const s = Math.min(Math.abs(f.stride[0]), Math.abs(f.stride[1]));
        drop = LEG * (1 - Math.cos(s));
      } else if (f.dance >= 0) {
        drop = Math.max(0, -f.bob) * 0.6;
        spring = Math.max(0, f.bob) * 0.45;
      }
      const [bendA, bendB] = f.walking ? [0, 0] : crouch(drop);
      p.body.position.set(0, lerp(HIP_Y - drop + spring, NAP.y, lie), lerp(0, NAP.z, lie));
      // The torso sways, leans into the walk, shudders when cross; leans back a touch sitting.
      p.torso.position.set(f.shake, 0, 0);
      p.torso.rotation.set(f.forward * up + NAP.lean * lie, 0, -rad(f.sway));
      p.breath.scale.set(f.bx, f.by, f.bx);

      // The head: toward the pointer, tipped to wonder, nodding as he dozes on his feet, bobbing in the dance;
      // napping, turned back toward us, chin down and lolling onto his shoulder.
      A.doze = approach(A.doze, f.asleep && !f.lying ? 0.16 : 0, dt, 0.25);
      gaze.set(f.pitch + A.doze + lie * NAP.nod, f.yaw, f.roll - rad(f.headRoll) + lie * NAP.roll, 'YXZ');
      p.neckPivot.quaternion
        .setFromAxisAngle(X_AXIS, -lie * NAP.lean)
        .multiply(turn.setFromAxisAngle(Y_AXIS, -lie * NAP_TURN * 0.7))
        .multiply(turn3.setFromEuler(gaze));

      // Arms: the shared raise for his left (a wave, a fist, the stretch, the dance), with his own forearm keyframes;
      // both up to stretch on waking; his right swinging out in the dance. Folded when cross, in his lap napping.
      let bL = 0;
      let aR = -f.raiseR;
      let bR = 0;
      if (f.wave >= 0) bL += keys(WAVE_B, f.wave, OUT);
      if (f.jump >= 0) bL += keys(CHEER_B, f.jump, OUT);
      if (f.stretch >= 0) {
        bL += keys(STRETCH_B, f.stretch, OUT);
        aR += keys(STRETCH_A, f.stretch, OUT);
        bR += keys(STRETCH_B, f.stretch, OUT);
      }
      if (f.dance >= 0) bL += keys(DANCE_B, f.dance, IN_OUT);
      A.bL = approach(A.bL, rad(bL), dt, 0.04);
      A.aR = approach(A.aR, rad(aR), dt, 0.04);
      A.bR = approach(A.bR, rad(bR), dt, 0.04);
      const aL = rad(f.raiseL);
      const crossed = f.crossed * up;
      ([
        [-1, p.armL, aL, A.bL, f.swing],
        [1, p.armR, A.aR, A.bR, -f.swing],
      ] as const).forEach(([side, arm, a, b, swing], i) => {
        // Awake: out by the lean and the act in the frontal plane, the elbow a touch forward until the arm is raised.
        const out = ARM_LEAN + a;
        const fore = out + b + FORE_REST * (1 - clamp01(a / rad(40)));
        const bend = ELBOW_REST * (1 - clamp01(a / rad(50)));
        uv.set(side * Math.sin(out), -Math.cos(out), 0);
        wv.set(side * Math.sin(fore) * Math.cos(bend), -Math.cos(fore) * Math.cos(bend), Math.sin(bend));
        aim(uv, wv, awake);
        awake.s.premultiply(swingQ.setFromAxisAngle(X_AXIS, swing * up));
        arm.shoulder.position.z = CROSS_Z * crossed;
        arm.shoulder.quaternion.slerpQuaternions(awake.s, cross[i].t.s, f.crossed).slerp(nap[i].t.s, lie);
        arm.elbow.quaternion.slerpQuaternions(awake.e, cross[i].t.e, f.crossed).slerp(nap[i].t.e, lie);
        const sU = lerp(lerp(1, cross[i].upper, f.crossed), nap[i].upper, lie);
        const sF = lerp(lerp(1, cross[i].fore, f.crossed), nap[i].fore, lie);
        arm.upper.scale.y = sU;
        arm.elbow.position.y = -UPPER * sU;
        arm.fore.scale.y = sF;
        arm.wrist.position.y = -FORE * sF;
      });
      // His left hand opens to wave and dance, and makes a fist to cheer.
      const raised = aL > rad(35) && f.motion;
      const open = raised && (f.wave >= 0 || f.dance >= 0 || f.stretch >= 0) && f.jump < 0;
      const fist = raised && f.jump >= 0;
      p.armL.open.visible = open;
      p.armL.fist.visible = fist;
      p.armL.mitt.visible = !open && !fist;

      // Legs: striding (the swinging foot lifted by its knee), bending to dip and kicking out in the dance, tucked in
      // the jump, his left stamping when cross; out in front of him sitting for a nap, a boot twitching in a dream.
      [p.legL, p.legR].forEach((leg, i) => {
        const side = i ? 1 : -1;
        const kick = i ? f.kickR : f.kickL;
        const stamp = i === 0 && !f.walking ? f.stomp : 0;
        const stride = f.stride[i] * up;
        const step = f.step[i] * up;
        const tuck = f.tuck * up;
        const lift = step * 0.3 + tuck * 1.1 + stamp * 0.75;
        leg.hip.rotation.x = lerp(stride - step * 0.12 - tuck * 0.55 - stamp * 0.38 - bendA, NAP.hip, lie);
        leg.hip.rotation.y = side * NAP.splay * lie;
        leg.hip.rotation.z = lerp(-rad(kick) + side * 0.05, 0, lie);
        leg.knee.rotation.x = lerp(lift + bendA + bendB, NAP.knee, lie);
        leg.foot.rotation.x = lerp(-stride * 0.35 - step * 0.1 - tuck * 0.35 - stamp * 0.3 - bendB, i ? -rad(f.dream) * 2.2 : 0, lie);
      });

      // Cross and not walking: a puff of steam from each nostril as he breathes out.
      const huff = f.angry && !f.walking && f.motion ? (f.age('is-angry') % 3.2) / 3.2 : -1;
      const show = huff >= 0 ? keys(PUFF_SHOW, huff, CSS_OUT) : 0;
      p.steam.opacity = show;
      p.puffs.forEach((puff, i) => {
        puff.visible = show > 0.01;
        if (!puff.visible) return;
        const side = i ? 1 : -1;
        const base = puff.userData.base as Vector3;
        puff.position.set(base.x + side * keys(PUFF_X, huff, CSS_OUT), base.y - keys(PUFF_Y, huff, CSS_OUT), base.z);
        puff.scale.setScalar(keys(PUFF_S, huff, CSS_OUT));
      });
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return { armL: r(p.armL.shoulder.rotation.z), elbowL: r(p.armL.elbow.rotation.z), headYaw: r(p.neckPivot.rotation.y), hips: r(p.body.position.y) };
    },
  };
  return model;
};
