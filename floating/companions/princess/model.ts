/**
 * The Princess in 3D (runs on ../3d/runtime.ts, which reads her life off the bubble's svg every frame).
 *
 * She is built here from rounded shapes, with no files, part for part as her flat drawing (art.tsx): a big head of navy
 * hair (side-swept bangs over her forehead, locks beside her face to her jaw, long hair falling behind her shoulders to
 * her waist with soft waves at its ends), fair skin and a small gold crown with three pearl points, a ruby and two
 * sapphires; a plum bodice with a gold neckline, a ruby and a pointed gold waist, round puffed sleeves over bare arms;
 * a full bell skirt with soft folds, open at the front over a lavender underskirt piped in gold, its scalloped hem
 * trimmed in lavender; little gold slippers. Satin and silk are lit softly from the upper left as the flat drawing is
 * painted, with cool light from behind for a dark desktop. Her face is the flat face itself: the same paths, drawn into
 * a texture and pressed onto her head. Units are the flat drawing's 64-unit grid: x across from her middle, y up from
 * the ground under her, z toward the viewer.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  CubicBezierCurve,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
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
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type ModelFactory, type Model } from '../3d/kit';
import { CHEER, IN_OUT, OUT, STRETCH, approach, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { PRINCESS as P, princessEyes } from './art';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/* ---------------- her face, drawn as the flat princess's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 19, y: 15.5, w: 26, h: 17.5, px: 24 };
const BROWS = new Path2D('M24.9 19.4Q27 18.3 29.2 18.9M34.8 18.9Q37 18.3 39.1 19.4');
const LID = 'M24.6 22.6C24.8 20.9 25.8 20 27.2 20C28.4 20 29.3 20.7 29.6 21.8M24.8 21.4L23.7 20.7';
const LIDS = new Path2D(`${LID}${mirror(LID)}`);
const HAPPY = new Path2D('M24.7 23.6Q27.1 20.8 29.5 23.6M34.5 23.6Q36.9 20.8 39.3 23.6');
const SHUT = new Path2D('M24.6 22.8Q27.1 25.2 29.6 22.8M34.4 22.8Q36.9 25.2 39.4 22.8M24.9 23.4L23.9 24.1M39.1 23.4L40.1 24.1');
const GLARE_BROW = 'M23.8 19.2C26.2 18.2 28.8 19 30.8 20.8L30.3 21.8C28.3 20.8 26 20.4 24 20.6Z';
const GLARE_EYE = 'M24.8 21.5L29.6 22.7C29.6 24.5 28.5 25.7 27.1 25.7C25.6 25.7 24.6 24.3 24.8 21.5Z';
const GLARE_CREASE = 'M30.7 19.9C31 19.5 31.1 19 31 18.5';
const GLARE_BROWS = new Path2D(`${GLARE_BROW}${mirror(GLARE_BROW)}`);
const GLARE_EYES = [new Path2D(GLARE_EYE), new Path2D(mirror(GLARE_EYE))];
const GLARE_CREASES = new Path2D(`${GLARE_CREASE}${mirror(GLARE_CREASE)}`);
const NOSE = new Path2D('M32.3 25.6Q31.6 26.7 32.5 27');
const SMILE = new Path2D('M29.9 28.4Q32 30.2 34.1 28.4');
const GRIN = new Path2D('M29.5 28.3L34.5 28.3C34.5 30.1 33.4 31.1 32 31.1C30.6 31.1 29.5 30.1 29.5 28.3Z');
const TONGUE = new Path2D('M30.6 30.3C31 29.9 31.5 29.7 32 29.7C32.5 29.7 33 29.9 33.4 30.3C33 30.8 32.5 31 32 31C31.5 31 31 30.8 30.6 30.3Z');
const TEETH = new Path2D('M29.9 28.3L34.1 28.3L34 28.9C32.7 29.2 31.3 29.2 30 28.9Z');
const FROWN = new Path2D('M30.2 30Q32 28.6 33.8 30');
/** How far her pupils travel in their irises (the flat drawing's `travel`). */
const TRAVEL = { x: 0.85, y: 0.7 };

function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  const s = FACE.px;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -FACE.x * s, -FACE.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const iris = (cx: number, cy: number, r: number) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, P.irisLight);
    g.addColorStop(0.5, P.iris);
    g.addColorStop(1, P.irisDeep);
    return g;
  };
  const squash = (cx: number, cy: number, k: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, k);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };
  const px = f.px * TRAVEL.x;
  const py = f.py * TRAVEL.y;

  if (f.eyes === 'glare') {
    // Cross: flat-cut glaring eyes, the pupils pressed up under heavy brows slanting down to her nose, and creases.
    [27.1, 36.9].forEach((cx, i) =>
      squash(cx, 23.4, 1 - 0.9 * f.lid, () => {
        ctx.fillStyle = P.light;
        ctx.fill(GLARE_EYES[i]);
        ctx.save();
        ctx.clip(GLARE_EYES[i]);
        ctx.fillStyle = iris(cx - 0.3 + px * 0.6, 22.5 + py * 0.4, 2.2);
        ctx.beginPath();
        ctx.arc(cx + px * 0.6, 22.9 + py * 0.4, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(cx + px * 0.6, 22.9 + py * 0.4, 1.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = P.light;
        ctx.beginPath();
        ctx.arc(cx + 0.6 + px * 0.6, 22.3 + py * 0.4, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }),
    );
    ctx.fillStyle = P.hair;
    ctx.fill(GLARE_BROWS);
    ctx.strokeStyle = P.skinDeep;
    ctx.lineWidth = 0.45;
    ctx.stroke(GLARE_CREASES);
  } else {
    ctx.strokeStyle = P.hair;
    ctx.lineWidth = 0.7;
    ctx.stroke(BROWS);
    if (f.eyes === 'open') {
      for (const e of princessEyes) {
        squash(e.cx, e.cy + e.ry * 0.1, 1 - 0.9 * f.lid, () => {
          const ring = new Path2D();
          ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
          ctx.fillStyle = iris(e.cx - 0.2 * e.rx, e.cy - 0.4 * e.ry, 1.7 * e.ry);
          ctx.fill(ring);
          ctx.save();
          ctx.clip(ring);
          ctx.fillStyle = C.ink;
          ctx.beginPath();
          ctx.ellipse(e.cx + px, e.cy + py, e.pupil?.rx ?? 1.3, e.pupil?.ry ?? 1.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = P.light;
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
      // Her lash lines, closing down to a shut eye's lashes as she blinks.
      ctx.save();
      ctx.translate(0, 20 + 2.75 * f.lid);
      ctx.scale(1, 1 - 0.55 * f.lid);
      ctx.translate(0, -20);
      ctx.strokeStyle = P.lash;
      ctx.lineWidth = 0.8;
      ctx.stroke(LIDS);
      ctx.restore();
    } else {
      ctx.strokeStyle = P.lash;
      ctx.lineWidth = f.eyes === 'happy' ? 1.25 : 1;
      ctx.stroke(f.eyes === 'happy' ? HAPPY : SHUT);
    }
  }

  // Rosy cheeks.
  for (const cx of [23.6, 40.4]) {
    ctx.save();
    ctx.translate(cx, 27.2);
    ctx.scale(2.5 * f.swell, 1.5 * f.swell);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, P.blush);
    g.addColorStop(1, 'rgb(255 130 136 / 0)');
    ctx.globalAlpha = f.blush;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = P.skinDeep;
  ctx.lineWidth = 0.65;
  ctx.stroke(NOSE);
  ctx.globalAlpha = 1;

  if (f.eyes === 'shut' && f.mouth === 'grin') {
    // Waking: a yawn rather than a grin.
    ctx.fillStyle = P.mouth;
    ctx.beginPath();
    ctx.ellipse(32, 29.4, 1.25, 1.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.tongue;
    ctx.beginPath();
    ctx.ellipse(32, 30.2, 0.8, 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.mouth === 'grin') {
    ctx.fillStyle = P.mouth;
    ctx.fill(GRIN);
    ctx.fillStyle = P.tongue;
    ctx.fill(TONGUE);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = P.light;
    ctx.fill(TEETH);
    ctx.globalAlpha = 1;
  } else {
    ctx.strokeStyle = P.lip;
    ctx.lineWidth = 0.9;
    ctx.stroke(f.mouth === 'frown' ? FROWN : SMILE);
  }
}

/* ---------------- shapes ---------------- */

/** A small seeded random, so her hair's strands are the same every time. */
function seeded(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A surface from a grid of points: `at(u, v)` for u across (cols) and v down (rows), both 0…1. Its faces turn away from
 * `inside`; a `closed` one (round, u's two ends meeting) gets one smooth normal along its seam.
 */
function surface(cols: number, rows: number, at: (u: number, v: number) => Vector3, opts: { inside: Vector3; closed?: boolean }) {
  const pos: number[] = [];
  const uv: number[] = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const p = at(i / cols, j / rows);
      pos.push(p.x, p.y, p.z);
      uv.push(i / cols, 1 - j / rows);
    }
  }
  const w = cols + 1;
  const index: number[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * w + i;
      index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  let out = 0;
  for (let k = 0; k < n.count; k++) {
    out += n.getX(k) * (pos[k * 3] - opts.inside.x) + n.getY(k) * (pos[k * 3 + 1] - opts.inside.y) + n.getZ(k) * (pos[k * 3 + 2] - opts.inside.z);
  }
  if (out < 0) {
    for (let k = 0; k < index.length; k += 3) [index[k + 1], index[k + 2]] = [index[k + 2], index[k + 1]];
    g.setIndex(index);
    g.computeVertexNormals();
  }
  if (opts.closed) {
    const m = g.attributes.normal;
    const v = new Vector3();
    for (let j = 0; j <= rows; j++) {
      const a = j * w;
      const b = a + cols;
      v.set(m.getX(a) + m.getX(b), m.getY(a) + m.getY(b), m.getZ(a) + m.getZ(b)).normalize();
      m.setXYZ(a, v.x, v.y, v.z);
      m.setXYZ(b, v.x, v.y, v.z);
    }
  }
  return g;
}

/** Shapes a geometry may bend into (the gown spread out to nap, the skirt flaring): its morph targets. */
function morphs(g: BufferGeometry, bends: ((p: Vector3, k: number) => void)[]) {
  const p = g.attributes.position;
  g.morphAttributes.position = [];
  g.morphAttributes.normal = [];
  const v = new Vector3();
  for (const bend of bends) {
    const arr = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k);
      bend(v, k);
      arr[k * 3] = v.x;
      arr[k * 3 + 1] = v.y;
      arr[k * 3 + 2] = v.z;
    }
    const shape = new BufferGeometry();
    shape.setAttribute('position', new BufferAttribute(arr, 3));
    shape.setIndex(g.index);
    shape.computeVertexNormals();
    g.morphAttributes.position.push(new BufferAttribute(arr, 3));
    g.morphAttributes.normal.push(shape.attributes.normal);
  }
  return g;
}

/** How far along a direction from the head's middle an ellipsoid's surface lies. */
function rayTo(d: Vector3, c: { x: number; y: number; z: number }, r: { x: number; y: number; z: number }) {
  const dx = d.x / r.x;
  const dy = d.y / r.y;
  const dz = d.z / r.z;
  const cx = c.x / r.x;
  const cy = c.y / r.y;
  const cz = c.z / r.z;
  const a = dx * dx + dy * dy + dz * dz;
  const b = -2 * (dx * cx + dy * cy + dz * cz);
  const k = cx * cx + cy * cy + cz * cz - 1;
  return (-b + Math.sqrt(Math.max(0, b * b - 4 * a * k))) / (2 * a);
}

/** y as a function of a curve's other coordinate, read off a curve that runs one way in y. */
function byY(curve: { getPoint(t: number): Vector2 }) {
  const pts = Array.from({ length: 65 }, (_, i) => curve.getPoint(i / 64));
  return (y: number) => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      if ((y <= a.y && y >= b.y) || (y >= a.y && y <= b.y)) return lerp(a.x, b.x, (y - a.y) / (b.y - a.y || 1));
    }
    return Math.abs(y - pts[0].y) < Math.abs(y - pts[pts.length - 1].y) ? pts[0].x : pts[pts.length - 1].x;
  };
}

/** Her hair's silk: strands of light and shade along it, for a texture's v running down the hair. */
function strandsTexture(seed: number, w: number, h: number, anisotropy: number, extra?: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = P.hair;
  ctx.fillRect(0, 0, w, h);
  const r = seeded(seed);
  ctx.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const x = r() * w;
    const bend = (r() - 0.5) * w * 0.03;
    ctx.strokeStyle = r() < 0.55 ? P.hairLight : P.hairDeep;
    ctx.globalAlpha = 0.05 + r() * 0.15;
    ctx.lineWidth = 1 + r() * 3.5;
    for (const dx of [-w, 0, w]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, -4);
      ctx.bezierCurveTo(x + dx + bend, h * 0.35, x + dx - bend, h * 0.7, x + dx + bend * 0.5, h + 4);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  extra?.(ctx);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

/** The sparkle that catches her crown: the flat drawing's four-pointed star. */
function sparkleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgb(255 241 184 / 0.55)');
  g.addColorStop(1, 'rgb(255 241 184 / 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  ctx.translate(32, 32);
  ctx.scale(9, 9);
  ctx.translate(-44.2, -5.4);
  ctx.fillStyle = P.goldLight;
  ctx.fill(new Path2D('M44.2 2.4l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z'));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/* ---------------- her build ---------------- */

// Her face sits in front of her head's outline, so it is pressed on a touch smaller (FS) and lower (FD) to come out at
// the flat face's size and place through the camera's perspective; her bangs' hairline follows it.
const FS = 0.955;
const FD = 0.45;
/** Where a point of the flat drawing's face lands on her head, from the head's middle. */
const hx = (gx: number) => (gx - 32) * FS;
const hy = (gy: number) => (21.5 - gy) * FS + FD;
/** Her head: its middle (world), where it turns about her neck (world), and its skin's radii. */
const HEAD = new Vector3(0, 40.1, 1.6);
const NECK = new Vector3(0, 29.6, 0.5);
const SKULL = { x: 11.3, y: 10.9, z: 10.6 };
/** The hair on her head, from the head's middle: wider than her face, fuller on top and behind. */
const CAP = { x: 15.2, y: 13.7, z: 13.4, cy: 0.6, cz: -3.8 };
const CAP_C = { x: 0, y: CAP.cy, z: CAP.cz };
/** The crown, from the head's middle: where its band sits, its radii, and how far it tips forward. */
const CROWN = { y: 12.4, z: 0.6, band: 2.4, back: 2.0, tilt: 0.3 };
/** The skirt turns about her waist (the flat drawing's 32 44). */
const WAIST = 17.6;
/** Her hips, and the length of her thigh and shin. */
const HIP = { x: 2.9, y: 15.6, z: 0.6, thigh: 7.2, shin: 7.0 };
/** Her shoulders (each puff's middle), and her upper arm and forearm. */
const SHOULDER = { x: 7.4, y: 25.8, z: 0, upper: 5.9, fore: 5.0 };

// Where her arms rest (hanging a little away from her gown), fold when cross (forearms across her bodice, the left
// on top) and lie when she naps (forearms forward on the ground, hands folded under her chin); for the left arm (the
// right is its mirror): the shoulder's turn forward (sx) and out (sz), the elbow's bend (ex), its swing across (ey) and
// out (ez).
const ARM = {
  rest: { sx: -0.08, sz: 0.24, ex: -0.16, ey: 0, ez: 0.06 },
  cross: { sx: -0.42, sz: -0.12, ex: -1.5, ey: 1.25, ez: 0 },
  crossR: { sx: -0.5, sz: -0.1, ex: -1.3, ey: 1.2, ez: 0 },
  nap: { sx: -2.3, sz: -0.05, ex: -0.9, ey: 0.75, ez: 0 },
};
// Napping on her tummy: the body tips forward onto the ground, lifted to rest on it and drawn back so she lies about
// the middle; she lies turned a little to her right so her gown spreads behind her, her head turned back to the viewer.
const NAP = { pitch: 1.5, lift: 3.6, back: 23, turn: -0.95 };
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);

// Her crown tipping and the sparkle catching it (av-crown, av-sparkle).
const CROWN_TIP: Key[] = [[0, 0], [0.3, -6], [0.65, 3], [1, 0]];
const SPARK_SIZE: Key[] = [[0, 0], [0.35, 1.15], [1, 0]];
const SPARK_SHOW: Key[] = [[0, 0], [0.35, 1], [1, 0]];
// Her skirt billowing in the jump (pr-billow), and flaring out in the dance's twirl (pr-dance-skirt).
const BILLOW: Key[] = [[0, 0], [0.16, 0.4], [0.46, 1], [0.62, 1], [0.86, 0.3], [1, 0]];
const TWIRL_FLARE: Key[] = [[0, 0], [0.76, 0], [0.8, 1], [0.88, 1], [0.92, 0.35], [1, 0]];
// Her right hand holding her skirt out in the dance (pr-dance-skirt-hand), in degrees out from her side.
const SKIRT_HAND: Key[] = [
  [0, 0],
  [0.08, 26],
  ...[0.125, 0.25, 0.375, 0.5, 0.625, 0.75].map((at) => [at, 36] as Key),
  ...[0.1875, 0.3125, 0.4375, 0.5625, 0.6875].map((at) => [at, 26] as Key),
  [0.8, 60],
  [0.88, 60],
  [1, 0],
].sort((a, b) => a[0] - b[0]) as Key[];

function buildPrincess(faceTexture: Texture, anisotropy: number) {
  const unit = new SphereGeometry(1, 36, 24);
  const skin = new MeshPhysicalMaterial({ color: '#f9d4bb', roughness: 0.62, sheen: 0.35, sheenRoughness: 0.5, sheenColor: '#fff0e6', emissive: '#f09a78', emissiveIntensity: 0.07 });
  const gown = new MeshPhysicalMaterial({ color: '#8e58d0', roughness: 0.5, sheen: 0.7, sheenRoughness: 0.35, sheenColor: P.gownLight, side: DoubleSide });
  const under = new MeshPhysicalMaterial({ color: P.under, roughness: 0.6, sheen: 0.6, sheenRoughness: 0.4, sheenColor: '#ffffff', side: DoubleSide });
  const gold = new MeshStandardMaterial({ color: P.gold, roughness: 0.3, metalness: 0.4, emissive: '#8a5a10', emissiveIntensity: 0.18, side: DoubleSide });
  const pearl = new MeshPhysicalMaterial({ color: '#ffdc80', roughness: 0.25, metalness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.2, emissive: '#8a5a10', emissiveIntensity: 0.12 });
  const ruby = new MeshPhysicalMaterial({ color: P.ruby, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
  const sapphire = new MeshPhysicalMaterial({ color: P.sapphire, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
  const hairBase = { color: '#ffffff', roughness: 0.44, sheen: 0.7, sheenRoughness: 0.4, sheenColor: P.hairLight, clearcoat: 0.15, clearcoatRoughness: 0.4, side: DoubleSide };
  const hair = new MeshPhysicalMaterial({ ...hairBase, map: strandsTexture(7, 1024, 256, anisotropy) });
  const face = new MeshStandardMaterial({
    map: faceTexture,
    transparent: true,
    depthWrite: false,
    roughness: 0.6,
    emissive: '#ffffff',
    emissiveMap: faceTexture,
    emissiveIntensity: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

  const ball = (mat: Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => {
    const m = new Mesh(unit, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  };

  // The figure, standing on the ground at its middle; the torso turns low, near the ground (the flat's 32 60). Inside
  // it, `body` and `legs` are drawn in world units.
  const fig = new Group();
  const torso = new Group();
  torso.position.y = 1.6;
  fig.add(torso);
  const breath = new Group();
  torso.add(breath);
  const body = new Group();
  body.position.y = -1.6;
  breath.add(body);
  const legs = new Group();
  legs.position.y = -1.6;
  torso.add(legs);

  /* The skirt: a bell from her waist to the ground, as wide as the flat drawing's, deeper behind than in front, in soft
     folds that hang to a scalloped hem, open at the front over the lavender underskirt. */
  const profile: Vector2[] = [new Vector2(4.3, 20.4), new Vector2(4.45, 19.3)];
  profile.push(...new CubicBezierCurve(new Vector2(4.6, 18.2), new Vector2(6.2, 16), new Vector2(9.4, 13), new Vector2(11.4, 9.8)).getSpacedPoints(14));
  profile.push(...new CubicBezierCurve(new Vector2(11.4, 9.8), new Vector2(13.2, 7), new Vector2(15, 5.2), new Vector2(15.6, 4)).getSpacedPoints(10).slice(1));
  const RIM = profile.length; // then a rounded rim and the hem itself
  const SCALLOPS = 13;
  const opening = byY(new CubicBezierCurve(new Vector2(0, 16.2), new Vector2(0.8, 12), new Vector2(2.2, 7), new Vector2(3.25, 2.9)));
  const edgeAt = (y: number) => (y > 16.2 ? 0 : y < 2.9 ? 3.25 : opening(y));
  const OPEN = Math.asin(3.25 / 15.6);
  const SPACING = (Math.PI * 2 - OPEN * 2) / SCALLOPS;
  const phaseOf = (th: number) => (th - OPEN) / SPACING;
  const hemY = (th: number) => 2.35 + 0.72 * (1 - Math.abs(Math.sin(Math.PI * phaseOf(th)))) ** 1.6;
  const skirtZ = (hw: number) => -0.34 * (hw - 4.6);
  const DZ = 0.68;
  const skirtPoint = (hw: number, y: number, th: number, fold: number) => {
    const k = 1 - fold * Math.cos(Math.PI * 2 * phaseOf(th));
    return new Vector3(hw * k * Math.sin(th), y, skirtZ(hw) + hw * DZ * k * Math.cos(th));
  };
  const foldAt = (y: number) => 0.058 * smooth(17.5, 5, y);
  const rowOf = (j: number, th: number) => {
    if (j < RIM) return { hw: profile[j].x, y: profile[j].y };
    if (j === RIM) return { hw: 15.85, y: hemY(th) + 0.6 };
    return { hw: 15.55, y: hemY(th) };
  };
  const SKIRT_COLS = 156;
  const SKIRT_ROWS = RIM + 1;
  const skirtAt = (u: number, v: number, folds = 1) => {
    const j = Math.round(v * SKIRT_ROWS);
    const y0 = j < RIM ? profile[j].y : 3;
    const hw0 = j < RIM ? profile[j].x : 15.6;
    const open = Math.asin(Math.min(0.999, edgeAt(y0) / hw0)) + 0.002;
    const th = open + (Math.PI * 2 - open * 2) * u;
    const { hw, y } = rowOf(j, th);
    return skirtPoint(hw, y, th, foldAt(y) * folds);
  };
  // Napping, the gown lies spread out behind her: flattened against the ground under her (her front), heaped softly
  // above, highest over her knees and lower toward its hem, a little wider and longer, its folds smoothed out. In the
  // twirl and the jump it flares, its hem lifting as it swings out.
  const spread = (p: Vector3) => {
    const t = clamp01((WAIST - p.y) / 15);
    const w = smooth(0, 0.35, t);
    const z = p.z > 0 ? 4.6 * Math.tanh(p.z / 4.6) : p.z * lerp(0.62, 0.36, smooth(0.45, 1, t));
    p.z = lerp(p.z, z, w);
    p.x *= 1 + 0.14 * t;
    p.y = WAIST - (WAIST - p.y) * 1.08;
  };
  const flare = (p: Vector3) => {
    const t = clamp01((WAIST - p.y) / 15);
    const k = 1 + 0.24 * t * t;
    p.x *= k;
    p.z = -2 + (p.z + 2) * k;
    p.y += 1.8 * t * t;
  };
  const skirtPivot = new Group();
  skirtPivot.position.y = WAIST;
  const skirtInner = new Group();
  skirtInner.position.y = -WAIST;
  skirtPivot.add(skirtInner);
  body.add(skirtPivot);
  const inSkirt = new Vector3(0, 12, -2);
  const skirtMeshes: Mesh[] = [];
  const skirtPart = (g: BufferGeometry, mat: Material, nap: (p: Vector3, k: number) => void = spread) => {
    const m = new Mesh(morphs(g, [nap, flare]), mat);
    skirtInner.add(m);
    skirtMeshes.push(m);
    return m;
  };
  {
    const smoothed = surface(SKIRT_COLS, SKIRT_ROWS, (u, v) => skirtAt(u, v, 0.25), { inside: inSkirt }).attributes.position;
    skirtPart(surface(SKIRT_COLS, SKIRT_ROWS, (u, v) => skirtAt(u, v), { inside: inSkirt }), gown, (p, k) => spread(p.fromBufferAttribute(smoothed, k)));
  }
  // The underskirt, showing through the opening, with two soft tiers and a scalloped hem of its own.
  skirtPart(
    surface(
      24,
      30,
      (u, v) => {
        const th = (u - 0.5) * 1.1;
        const y0 = lerp(16.8, 3.2, v);
        const hem = 2.3 + 0.75 * (1 - Math.cos(clamp(th / OPEN, -1.4, 1.4) * (Math.PI / 2)));
        const y = v < 1 ? lerp(16.8, Math.max(hem + 0.5, 3.2), v) : hem;
        const hw0 = byProfile(y0);
        const tier = 0.22 * (Math.exp(-(((y - 10) / 0.45) ** 2)) + Math.exp(-(((y - 6.7) / 0.45) ** 2)));
        const hw = hw0 * 0.935 + tier;
        return new Vector3(hw * Math.sin(th), y, skirtZ(hw0) + hw * DZ * Math.cos(th));
      },
      { inside: inSkirt },
    ),
    under,
  );
  function byProfile(y: number) {
    for (let j = 1; j < RIM; j++) {
      const a = profile[j - 1];
      const b = profile[j];
      if (y <= a.y && y >= b.y) return lerp(a.x, b.x, (y - a.y) / (b.y - a.y || 1));
    }
    return y > profile[0].y ? profile[0].x : 15.6;
  }
  // Gold piping down both edges of the opening, and the lavender trim along the scalloped hem.
  for (const side of [0, 1]) {
    const pts: Vector3[] = [];
    for (let j = 0; j <= RIM + 1; j++) {
      const y0 = j < RIM ? profile[j].y : 3;
      if (y0 > 16.4) continue;
      const hw0 = j < RIM ? profile[j].x : 15.6;
      const open = Math.asin(Math.min(0.999, edgeAt(y0) / hw0)) + 0.002;
      const th = side ? Math.PI * 2 - open : open;
      const { hw, y } = rowOf(j, th);
      const p = skirtPoint(hw + 0.12, y, th, foldAt(y));
      pts.push(p);
    }
    skirtPart(new TubeGeometry(new CatmullRomCurve3(pts), 48, 0.32, 6), gold);
  }
  {
    const pts: Vector3[] = [];
    for (let i = 0; i <= 260; i++) {
      const th = OPEN + (Math.PI * 2 - OPEN * 2) * (i / 260);
      const y = hemY(th) + 0.12;
      pts.push(skirtPoint(15.62, y, th, foldAt(y)));
    }
    skirtPart(new TubeGeometry(new CatmullRomCurve3(pts), 400, 0.42, 6), under);
  }

  /* The bodice: fitted, pointed at the waist, its neckline scooped low in front and trimmed in gold, a ruby below it. */
  const BODICE = [
    [14.6, 4.7],
    [15.2, 4.9],
    [17.4, 5.25],
    [19, 5.7],
    [21.2, 6.35],
    [23, 6.85],
    [25, 7.1],
    [26, 6.95],
    [26.8, 6.4],
    [27.6, 5.3],
  ];
  const bodiceW = byY(new SplineCurve(BODICE.map(([y, w]) => new Vector2(w, y))));
  const bodiceD = (y: number) => 0.62 + 0.08 * smooth(17, 22, y);
  const bodiceBottom = (th: number) => (Math.cos(th) > 0 ? 15.2 + 2.2 * Math.abs(Math.sin(th)) : 17.4 + 0.5 * Math.cos(th));
  const bodiceTop = (th: number) => {
    if (Math.cos(th) < 0) return 27.4 - 1.5 * Math.cos(th) ** 2;
    const x = Math.abs(7 * Math.sin(th)) / 3.9;
    return x < 1 ? 24.3 + 2.2 * x ** 1.7 : 26.5 + 0.9 * smooth(1, 1.5, x);
  };
  const bodicePoint = (y: number, th: number, inset = 0) => {
    const w = bodiceW(y) - inset;
    return new Vector3(w * Math.sin(th), y, 0.2 + w * bodiceD(y) * Math.cos(th));
  };
  body.add(
    new Mesh(
      surface(
        96,
        28,
        (u, v) => {
          const th = Math.PI + u * Math.PI * 2;
          const y = lerp(bodiceBottom(th), bodiceTop(th), v);
          return bodicePoint(y, th, 0.9 * smooth(0.82, 1, v));
        },
        { inside: new Vector3(0, 21, 0), closed: true },
      ),
      gown,
    ),
  );
  const trim = (at: (th: number) => number, r: number, out: number) => {
    const pts: Vector3[] = [];
    for (let i = 0; i < 96; i++) {
      const th = Math.PI + (i / 96) * Math.PI * 2;
      const y = at(th);
      const inset = at === bodiceTop ? 0.9 : 0;
      pts.push(bodicePoint(y, th, inset - out));
    }
    body.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(pts, true), 160, r, 8, true), gold));
  };
  trim(bodiceTop, 0.4, 0.1);
  trim(bodiceBottom, 0.5, 0.15);
  {
    const at = bodicePoint(23.6, 0);
    body.add(ball(ruby, 0, 23.6, at.z + 0.15, 0.62, 0.62, 0.45));
  }
  // Her chest and shoulders above the neckline, and her neck.
  body.add(ball(skin, 0, 24.3, 0.1, 6.1, 3.6, 4.7));
  {
    const neck = new Mesh(new CylinderGeometry(2.05, 2.2, 7.6, 20), skin);
    neck.position.set(0, 28.3, 0.3);
    body.add(neck);
  }

  /* Her long hair, falling from her head behind her shoulders to her waist, its outline in soft waves as the flat
     drawing's, its ends in rounded locks. It is part of her body, behind her arms; only the hair on her head turns with
     it. Each row: height, half-width, depth, and how far back its middle is. */
  const LOCKS = 15;
  const HAIR_ROWS = [
    [47.5, 8, 7, -3],
    [45, 12.4, 11, -2.8],
    [41, 14, 12.2, -3],
    [37, 14.8, 11, -4],
    [33.6, 15.2, 9.4, -5.2],
    [30, 15.6, 7.8, -6.4],
    [26.6, 16.1, 7, -7.2],
    [23.5, 15.7, 6.7, -7.6],
    [20.4, 15.4, 6.6, -7.8],
    [17.8, 15.8, 6.5, -7.9],
    [15.2, 16.7, 6.3, -7.9],
    [13.6, 16.5, 5.9, -7.9],
    [12.7, 15.9, 5.3, -7.9],
    [12.25, 14.9, 4.3, -7.9],
    [12.5, 13.4, 3, -7.9],
  ];
  const hairRow = byY(new SplineCurve(HAIR_ROWS.slice(0, 12).map(([y, w]) => new Vector2(w, y))));
  // Napping, it lies over her back: flatter, and tucked in under her head where it meets it.
  const hairAt = (u: number, v: number, nap = false) => {
          const f = v * (HAIR_ROWS.length - 1);
          const j = Math.min(HAIR_ROWS.length - 2, Math.floor(f));
          const k = f - j;
          const a = HAIR_ROWS[j];
          const b = HAIR_ROWS[j + 1];
          // Smooth between rows: the outline from its spline where it can be, the rest straight between rows.
          let y = lerp(a[0], b[0], k);
          const w0 = y > 13.6 ? hairRow(y) : lerp(a[1], b[1], k);
          const d = lerp(a[2], b[2], k);
          const zc = lerp(a[3], b[3], k);
          const th = u * Math.PI * 2; // 0 at the front (inside her), round by her side to the back
          // Locks: the strands bunching into soft ridges that deepen toward the ends, which part into rounded tips.
          const ends = smooth(28, 13, y);
          const ridge = 1 + 0.022 * ends * Math.cos(th * LOCKS * 2);
          const tip = smooth(13.9, 12.4, y) * Math.abs(Math.sin(th * LOCKS * 0.5)) ** 0.5;
          y -= tip * 1.2 + (y < 13.6 ? 0.3 : 0);
          const p = new Vector3(w0 * ridge * Math.sin(th), y, zc + d * ridge * Math.cos(th));
          if (nap) {
            p.y = p.y > 29 ? 29 - (p.y - 29) * 0.12 : 29 - (29 - p.y) * 0.7;
            p.z *= 0.42;
          }
          return p;
  };
  const backHair = new Group();
  body.add(backHair);
  {
    const ROWS = (HAIR_ROWS.length - 1) * 3;
    const inside = new Vector3(0, 28, -7);
    const lying = surface(120, ROWS, (u, v) => hairAt(u, v, true), { inside, closed: true }).attributes.position;
    const g = morphs(surface(120, ROWS, (u, v) => hairAt(u, v), { inside, closed: true }), [(p, k) => p.fromBufferAttribute(lying, k)]);
    backHair.add(new Mesh(g, hair));
  }

  /* Her arms: a round puffed sleeve with a lavender cuff, the bare arm, and a hand that opens to wave. Each shoulder
     turns about the puff's middle (so the arm can swing or rise without a gap), each elbow bends, and inside the
     forearm a twist turns the palm to the front. */
  const puffGeo = new SphereGeometry(1, 32, 20);
  {
    const p = puffGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const around = Math.atan2(z, x);
      const k = 1 + 0.06 * Math.cos(around * 9) * (1 - y * y);
      p.setXYZ(i, x * k, y * 0.97, z * k);
    }
    puffGeo.computeVertexNormals();
  }
  const upperGeo = new CapsuleGeometry(1.38, 4.2, 6, 16);
  const foreGeo = new CapsuleGeometry(1.22, 3.8, 6, 16);
  const fingerGeo = new CapsuleGeometry(0.32, 0.9, 4, 8);
  const arm = (side: -1 | 1) => {
    const shoulder = new Group();
    shoulder.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
    const puff = new Mesh(puffGeo, gown);
    puff.scale.setScalar(3.05);
    const cuff = new Mesh(new TorusGeometry(1.72, 0.4, 10, 28), under);
    cuff.position.y = -2.4;
    cuff.rotation.x = Math.PI / 2;
    const upper = new Mesh(upperGeo, skin);
    upper.position.y = -3.4;
    const elbow = new Group();
    elbow.position.y = -SHOULDER.upper;
    elbow.rotation.order = 'YXZ';
    const fore = new Mesh(foreGeo, skin);
    fore.position.y = -2.3;
    const twist = new Group();
    twist.position.y = -SHOULDER.fore;
    // The hand: a soft mitten with its thumb to the front and inside; raised, its fingers open.
    const hand = ball(skin, 0, -1.5, 0.05, 1.34, 1.8, 1.08);
    const thumb = ball(skin, -side * 0.95, -1.0, 0.6, 0.46, 0.84, 0.5);
    thumb.rotation.z = -side * 0.45;
    const fingers = new Group();
    for (const z of [-0.85, -0.28, 0.28, 0.85]) {
      const f = new Mesh(fingerGeo, skin);
      f.position.set(0, -3.2 + Math.abs(z) * 0.35, z);
      f.rotation.x = z * 0.35;
      fingers.add(f);
    }
    fingers.visible = false;
    twist.add(hand, thumb, fingers);
    elbow.add(fore, twist);
    shoulder.add(puff, cuff, upper, elbow);
    body.add(shoulder);
    return { shoulder, elbow, twist, fingers };
  };
  const armL = arm(-1);
  const armR = arm(1);

  /* Her legs under the gown, each a step from its hip, with a little gold slipper that peeks out at the hem. */
  const thighGeo = new CapsuleGeometry(1.3, 5.2, 6, 14);
  const shinGeo = new CapsuleGeometry(1.12, 5.4, 6, 14);
  const LEG_TILT = 0.22;
  const leg = (side: -1 | 1) => {
    const hip = new Group();
    hip.position.set(side * HIP.x, HIP.y, HIP.z);
    hip.rotation.order = 'YXZ';
    const thigh = new Mesh(thighGeo, skin);
    thigh.position.y = -HIP.thigh / 2;
    const knee = new Group();
    knee.position.y = -HIP.thigh;
    const shin = new Mesh(shinGeo, skin);
    shin.position.y = -HIP.shin / 2;
    const foot = new Group();
    foot.position.y = -HIP.shin;
    const slipper = ball(gold, 0, 0.2, 1.05, 2.25, 1.35, 2.7);
    foot.add(slipper);
    knee.add(shin, foot);
    hip.add(thigh, knee);
    legs.add(hip);
    return { hip, knee, foot };
  };
  const legL = leg(-1);
  const legR = leg(1);

  /* Her head: fair skin, her face pressed on from the front, the hair on her head, her bangs and her crown. */
  const neck = new Group();
  neck.position.copy(NECK);
  neck.rotation.order = 'YXZ';
  const head = new Group();
  const skullGeo = new SphereGeometry(1, 64, 44);
  const skull = new Mesh(skullGeo, skin);
  skull.scale.set(SKULL.x, SKULL.y, SKULL.z);
  head.add(skull);

  /** How far forward her face is at a point of it seen from the front (0 outside its outline). */
  const skullZ = (x: number, y: number) => SKULL.z * Math.sqrt(Math.max(0, 1 - (x / SKULL.x) ** 2 - (y / SKULL.y) ** 2));

  // The hair on her head: round over the top and behind, down beside her face to her jaw; inside her face's outline it
  // is tucked just behind her skin, so her face shows whole and the hair frames it.
  {
    const bottom = Math.acos(-9.6 / CAP.y);
    const g = new SphereGeometry(1, 72, 40, 0, Math.PI * 2, 0, bottom);
    const p = g.attributes.position;
    const v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      v.set(v.x * CAP.x, CAP.cy + v.y * CAP.y, CAP.cz + v.z * CAP.z);
      const q = (v.x / SKULL.x) ** 2 + (v.y / SKULL.y) ** 2;
      const w = smooth(1.04, 0.95, q);
      if (w > 0) v.z = lerp(v.z, Math.min(v.z, skullZ(v.x, v.y) - 0.5), w);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    head.add(new Mesh(g, hair));
  }

  // Her side-swept bangs: from her crown down over her forehead to the flat drawing's hairline, which sweeps from a
  // part on her left down across her forehead to her right temple. A soft volume, thickest near its edge, which curls
  // under to her skin.
  const HAIRLINE: [number, number][] = [
    [20.3, 25],
    [20.5, 24.2],
    [21.2, 21.8],
    [22.4, 19.8],
    [23.6, 18.4],
    [27, 17.9],
    [30.5, 17.1],
    [33.5, 15.3],
    [35.5, 13.8],
    [36.6, 13.1],
    [38.2, 13.7],
    [39.6, 14.9],
    [40.4, 16.2],
    [41.6, 18.1],
    [42.6, 20.4],
    [43.5, 22.8],
    [43.7, 23.6],
  ];
  const hairline = new SplineCurve(
    HAIRLINE.map(([gx, gy]) => {
      const y = hy(gy);
      const el = Math.asin(clamp(y / SKULL.y, -1, 1));
      const az = Math.asin(clamp(hx(gx) / (SKULL.x * Math.cos(el)), -1, 1));
      return new Vector2(az, el);
    }),
  );
  let partU = 0;
  {
    let best = Infinity;
    for (let i = 0; i <= 200; i++) {
      const pt = hairline.getPointAt(i / 200);
      const y = Math.sin(pt.y);
      if (-y < best) {
        best = -y;
        partU = i / 200;
      }
    }
  }
  const EL_TOP = rad(80);
  const MAIN = 26;
  const bangsTexture = strandsTexture(11, 512, 256, anisotropy, (ctx) => {
    // Strands fanning from her part, and the band of sheen across them (the flat drawing's halo).
    const r = seeded(5);
    ctx.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const to = r();
      ctx.strokeStyle = r() < 0.6 ? P.hairLight : P.hairDeep;
      ctx.globalAlpha = 0.12 + r() * 0.22;
      ctx.lineWidth = 1.5 + r() * 3;
      ctx.beginPath();
      ctx.moveTo(partU * 512 + (r() - 0.5) * 30, 0);
      ctx.quadraticCurveTo(lerp(partU * 512, to * 512, 0.4), 140, to * 512, 256);
      ctx.stroke();
    }
    const g = ctx.createLinearGradient(60, 0, 330, 0);
    g.addColorStop(0, 'rgb(169 182 242 / 0)');
    g.addColorStop(0.45, 'rgb(169 182 242 / 0.75)');
    g.addColorStop(1, 'rgb(169 182 242 / 0)');
    ctx.globalAlpha = 1;
    ctx.strokeStyle = g;
    ctx.filter = 'blur(5px)';
    for (const [w, a] of [
      [34, 0.5],
      [14, 1],
    ]) {
      ctx.globalAlpha = a;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(70, 188);
      ctx.quadraticCurveTo(150, 96, 320, 70);
      ctx.stroke();
    }
    ctx.filter = 'none';
    ctx.globalAlpha = 1;
  });
  const bangsMat = new MeshPhysicalMaterial({ ...hairBase, map: bangsTexture });
  head.add(
    new Mesh(
      surface(
        110,
        MAIN + 2,
        (u, v) => {
          const j = Math.round(v * (MAIN + 2));
          const h = hairline.getPointAt(u);
          const t = Math.min(1, j / MAIN);
          const el = lerp(EL_TOP, h.y, t ** 0.85) - (j > MAIN ? rad(0.6) * (j - MAIN) : 0);
          const az = h.x;
          const s = new Vector3(SKULL.x * Math.cos(el) * Math.sin(az), SKULL.y * Math.sin(el), SKULL.z * Math.cos(el) * Math.cos(az));
          const ls = s.length();
          const d = s.clone().divideScalar(ls);
          const lc = rayTo(d, CAP_C, CAP);
          const top = Math.max(ls, lc);
          let r: number;
          if (j > MAIN) r = ls + (j === MAIN + 1 ? 0.5 : -0.25);
          else r = lerp(top - 0.4, top + 0.25, smooth(0, 0.08, t)) + 0.8 * smooth(0.2, 0.85, t) * (1 - smooth(0.95, 1, t) * 0.15);
          if (j <= MAIN && t > 0.3) r = Math.max(r, ls + 0.35 + 0.75 * smooth(0.3, 0.85, t));
          return d.multiplyScalar(r);
        },
        { inside: new Vector3(0, 0, 0) },
      ),
      bangsMat,
    ),
  );

  // The crown, on top of her head: a gold band with three points in front, as the flat drawing's (a tall one in the
  // middle and one at each side, flaring out), each tipped with a pearl; a ruby in its band at the front and a sapphire
  // each side. It tips and a sparkle catches it on a flick.
  const crownPivot = new Group();
  crownPivot.position.set(0, CROWN.y, CROWN.z);
  crownPivot.rotation.x = CROWN.tilt;
  const crown = new Group();
  crownPivot.add(crown);
  {
    // Like the flat drawing's crown, it is all front: a band that runs from one side of her head to the other and dives
    // into her hair behind the side points, so no back band shows across the top of her head.
    const SIDE = 1.3; // the side points' azimuth, at the edges of the crown as the flat drawing has them
    const VALLEY = 0.72; // between the middle point and a side one
    const END = 1.85; // where the band goes into her hair
    const tipOf = (th: number) => {
      const a = Math.abs(th);
      if (a < VALLEY) return 4.3 * (1 - a / VALLEY) ** 1.1;
      if (a < SIDE) return 2.7 * ((a - VALLEY) / (SIDE - VALLEY)) ** 1.25;
      if (a < SIDE + 0.24) return 2.7 * (1 - (a - SIDE) / 0.24) ** 0.8;
      return 0;
    };
    // Seated on her hair: round each way from its middle, the band's foot lies just clear of the hair under it.
    const tilt = new Euler(CROWN.tilt, 0, 0);
    const seat = (th: number) => {
      const at = new Vector3();
      let lo = 1;
      let hi = 16;
      for (let i = 0; i < 30; i++) {
        const r = (lo + hi) / 2;
        at.set(r * Math.sin(th), 0, r * Math.cos(th)).applyEuler(tilt).add(new Vector3(0, CROWN.y, CROWN.z));
        const q = ((at.x - CAP_C.x) / CAP.x) ** 2 + ((at.y - CAP_C.y) / CAP.y) ** 2 + ((at.z - CAP_C.z) / CAP.z) ** 2;
        if (q < 1) lo = r;
        else hi = r;
      }
      // Toward its ends it sinks into her hair.
      return lo + 0.5 - 1.1 * smooth(SIDE + 0.2, END, Math.abs(th));
    };
    const SEAT = Array.from({ length: 73 }, (_, i) => seat(((i / 72) * 2 - 1) * Math.PI));
    const seatAt = (th: number) => {
      const f = ((th / Math.PI + 1) / 2) * 72;
      const i = Math.min(71, Math.max(0, Math.floor(f)));
      return lerp(SEAT[i], SEAT[i + 1], f - i);
    };
    const ring = (th: number, y: number, out = 0) => {
      const r = seatAt(th) * (1 + 0.022 * y + out);
      return new Vector3(r * Math.sin(th), y, r * Math.cos(th));
    };
    const bandOf = (th: number) => lerp(CROWN.band, CROWN.back, smooth(0, SIDE, Math.abs(th))) * (1 - smooth(SIDE + 0.15, END, Math.abs(th)) * 0.7);
    crown.add(
      new Mesh(
        surface(200, 12, (u, v) => {
          const th = (u * 2 - 1) * END;
          return ring(th, v * (bandOf(th) + tipOf(th)));
        }, { inside: new Vector3(0, 1, 0) }),
        gold,
      ),
    );
    // A raised rim along the band's top and its foot.
    for (const [top, r] of [
      [true, 0.2],
      [false, 0.3],
    ] as const) {
      const pts = Array.from({ length: 49 }, (_, i) => {
        const th = ((i / 48) * 2 - 1) * (END - 0.05);
        return ring(th, top ? bandOf(th) - 0.1 : 0.14, 0.02);
      });
      crown.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), 96, r, 6, false), gold));
    }
    for (const th of [0, -SIDE, SIDE]) {
      const y = bandOf(th) + tipOf(th);
      const at = ring(th, y + 0.5);
      crown.add(ball(pearl, at.x, at.y, at.z, th ? 0.85 : 0.95));
    }
    const r = ring(0, CROWN.band * 0.55, 0.07);
    crown.add(ball(ruby, r.x, r.y, r.z, 1.2, 1.35, 0.75));
    for (const side of [-1, 1]) {
      const th = side * 0.62;
      const at = ring(th, CROWN.band * 0.45, 0.06);
      const gem = ball(sapphire, at.x, at.y, at.z, 0.62, 0.62, 0.4);
      gem.rotation.y = th;
      crown.add(gem);
    }
  }
  head.add(crownPivot);
  const sparkle = new Sprite(new SpriteMaterial({ map: sparkleTexture(), transparent: true, depthWrite: false }));
  sparkle.position.set(hx(44.2), hy(5.4), 4);
  sparkle.visible = false;
  head.add(sparkle);

  // Her face, pressed onto her head from the front, as the flat drawing lays it out.
  head.updateMatrixWorld(true);
  const projector = new Vector3(0, hy(FACE.y + FACE.h / 2), 11);
  const size = new Vector3(FACE.w * FS, FACE.h * FS, 22);
  head.add(new Mesh(new DecalGeometry(skull, projector, new Euler(), size), face));

  // Napping: a bubble that grows from her nose.
  const noseY = hy(26.3);
  const bubble = new Group();
  bubble.position.set(hx(32.4), noseY, skullZ(hx(32.4), noseY) + 0.3);
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(2.8, -1.1, 2.6);
  film.scale.setScalar(4.8);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);

  head.position.copy(HEAD).sub(NECK);
  neck.add(head);
  body.add(neck);

  return { fig, torso, breath, body, legs, skirtPivot, skirtMeshes, backHair, armL, armR, legL, legR, neck, head, crown, sparkle, bubble, LEG_TILT };
}

/* ---------------- her life ---------------- */

export const model: ModelFactory = ({ anisotropy }) => {
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = FACE.w * FACE.px;
  faceCanvas.height = FACE.h * FACE.px;
  const faceCtx = faceCanvas.getContext('2d')!;
  const faceTexture = new CanvasTexture(faceCanvas);
  faceTexture.colorSpace = SRGBColorSpace;
  faceTexture.anisotropy = anisotropy;
  const p = buildPrincess(faceTexture, anisotropy);
  const gaze = new Euler();
  const turn = new Quaternion();
  const turn2 = new Quaternion();
  const turn3 = new Quaternion();
  let raiseR = 0;

  const model: Model = {
    root: p.fig,
    bubble: p.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [15.9 + i * 4.4, 50.5 + i * 4.8, 6]), size: [2.6, 3.2, 3.8].map((w) => w * 1.35), nap: [-8, -22, 10] },
      notes: { at: [0, 1].map((i) => [20.4 + i * 5, 46.6 + i * 5.8, 6]), size: [3.4, 3].map((w) => w * 1.8), danceLow: 4 },
      shadow: { w: 38, d: 11, z: -1.5, napGrow: [0.55, 0.9], napZ: 3 },
      turn: { walk: 0.95, nap: NAP.turn, yaw: 0.38, pitch: 0.2 },
    },
    drawFace(f: Face) {
      drawFace(faceCtx, f);
      faceTexture.needsUpdate = true;
    },
    apply(f) {
      const { lie, crossed } = f;
      const dancing = f.dance >= 0;
      // Her body bobs about her standing height as she walks and dances (skipping off the ground in the dance), sways,
      // leans into a walk, shudders when cross, and tips forward to lie on her tummy.
      const bob = f.bob * 0.9;
      const skip = dancing ? Math.max(0, bob) : 0;
      p.torso.position.set(f.shake, 1.6 + bob + lie * NAP.lift, -lie * NAP.back);
      p.torso.rotation.set(f.forward + lie * NAP.pitch, 0, -rad(f.sway));
      p.breath.scale.set(f.bx, f.by, f.bx);

      // Her head: toward the pointer, tipped to wonder or to nod off, bobbing in the dance; lying down, lifted upright
      // to rest on her hands and turned back toward the viewer.
      gaze.set(f.pitch, f.yaw, f.roll - rad(f.headRoll) + lie * rad(-8), 'YXZ');
      p.neck.quaternion
        .setFromAxisAngle(X_AXIS, -lie * NAP.pitch)
        .multiply(turn.setFromAxisAngle(Y_AXIS, -lie * NAP.turn * 0.75))
        .multiply(turn2.setFromAxisAngle(X_AXIS, lie * 0.08))
        .multiply(turn3.setFromEuler(gaze));

      // Her crown tips on a flick, and a sparkle catches it (on a filed note too).
      const tipL = f.once('is-twitch-left', 0.56);
      const tipR = f.once('is-twitch-right', 0.56);
      const tip = tipL >= 0 ? keys(CROWN_TIP, tipL, OUT) : tipR >= 0 ? -keys(CROWN_TIP, tipR, OUT) : 0;
      p.crown.rotation.z = -rad(tip);
      const spark = Math.max(f.once('is-twitch-left', 0.8), f.once('is-twitch-right', 0.8), f.once('is-happy', 0.8));
      p.sparkle.visible = spark >= 0;
      if (spark >= 0) {
        p.sparkle.scale.setScalar(Math.max(0.01, 6.4 * keys(SPARK_SIZE, spark, OUT)));
        const m = p.sparkle.material as SpriteMaterial;
        m.opacity = keys(SPARK_SHOW, spark, OUT);
        m.rotation = -rad(45 + 45 * spark);
      }

      // Her skirt: swishing side to side with each step and trailing as each foot lands; swaying against her in the
      // dance and flaring out in the twirl; billowing in the jump; hopping up on the side she stamps; spread out behind
      // her as she naps.
      const g = f.gait;
      const walk = f.walking ? 1 : 0;
      const danceSwish = dancing ? -rad(f.sway) * 0.8 : 0;
      p.skirtPivot.rotation.set(walk * 0.05 * Math.cos(Math.PI * 4 * g), 0, walk * -0.045 * Math.sin(Math.PI * 2 * g) + danceSwish - 0.05 * f.stomp * (1 - walk));
      const billow = f.jump >= 0 ? keys(BILLOW, f.jump, OUT) : 0;
      const twirl = dancing ? keys(TWIRL_FLARE, f.dance, IN_OUT) : 0;
      p.skirtPivot.scale.set(1 + 0.05 * billow, 1 - 0.04 * billow, 1 + 0.05 * billow);
      for (const m of p.skirtMeshes) {
        m.morphTargetInfluences![0] = lie;
        m.morphTargetInfluences![1] = Math.max(twirl, billow * 0.55);
      }
      (p.backHair.children[0] as Mesh).morphTargetInfluences![0] = lie;

      // Her arms: hanging at rest, swinging against her steps, folded when cross, raised to wave (palm out, fingers
      // open), both up in the jump and the wake-up stretch, the left up and the right holding her skirt out in the
      // dance, forward under her chin to nap.
      const swing = f.swing * 0.85 * (1 - crossed);
      let ownR = 0;
      if (f.jump >= 0) ownR += keys(CHEER, f.jump, OUT);
      if (f.stretch >= 0) ownR += keys(STRETCH, f.stretch, OUT);
      if (dancing) ownR += keys(SKIRT_HAND, f.dance, IN_OUT);
      raiseR = approach(raiseR, ownR, f.dt, 0.045);
      const pose = (a: typeof p.armL, side: -1 | 1, raise: number, sw: number, cross: typeof ARM.cross) => {
        const up = clamp01(raise / 100);
        const rest = ARM.rest;
        const nap = ARM.nap;
        const sx = lerp(lerp(rest.sx, cross.sx, crossed) + 0.3 * up + sw, nap.sx, lie);
        const sz = lerp(lerp(rest.sz, cross.sz, crossed) + rad(raise), nap.sz, lie);
        a.shoulder.rotation.set(sx, 0, side * sz);
        const ex = lerp(lerp(rest.ex, cross.ex, crossed) + 0.1 * up, nap.ex, lie);
        const ey = lerp(lerp(rest.ey, cross.ey, crossed), nap.ey, lie);
        const ez = lerp(lerp(rest.ez, cross.ez, crossed) + 0.4 * up, nap.ez, lie);
        a.elbow.rotation.set(ex, -side * ey, side * ez);
        a.twist.rotation.y = side * (Math.PI / 2) * up * (1 - lie);
        a.fingers.visible = up > 0.3 && lie < 0.5;
      };
      pose(p.armL, -1, f.raiseL * 1.14, swing, ARM.cross);
      pose(p.armR, 1, raiseR, -swing, ARM.crossR);

      // Her legs: under her as she stands, small steps that show her slippers in turn at the hem, kicks in the dance,
      // tucked up in the jump, the left stamping when cross; lying, stretched out behind, the right bent up at the
      // knee with its slipper in the air, twitching in a dream.
      [p.legL, p.legR].forEach((l, i) => {
        const side = i ? 1 : -1;
        const kick = i ? f.kickR : f.kickL;
        const stamp = i === 0 ? f.stomp : 0;
        const stride = f.stride[i] * 0.55;
        const step = f.step[i] * 0.42;
        const stand = 1 - lie;
        l.hip.position.y = HIP.y - bob + skip + (step + stamp * 1.6 + f.tuck * 2) * stand + lie * (i ? -4.5 : 2);
        l.hip.position.x = side * HIP.x + side * stamp * 0.5;
        l.hip.rotation.x = lerp(-p.LEG_TILT + stride - Math.abs(kick) * 0.018 - stamp * 0.3, i ? 0.05 : -0.05, lie);
        l.hip.rotation.z = lerp(side * 0.03 - rad(kick) * 0.6 + side * stamp * 0.12, side * 0.08, lie);
        l.knee.rotation.x = lerp(step * 0.12 + f.tuck * 0.8, i ? 1.5 + rad(f.dream) * 2 : 0.05, lie);
        l.foot.rotation.x = lerp(p.LEG_TILT - stride * 0.6 - step * 0.12 - f.tuck * 0.5, i ? -0.6 : 0.6, lie);
      });
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return { body: r(p.torso.position.y - 1.6), armL: r(p.armL.shoulder.rotation.z), armR: r(p.armR.shoulder.rotation.z), headYaw: r(p.neck.rotation.y) };
    },
  };
  return model;
};
