/**
 * The Gal in 3D (runs on ../3d/runtime.ts, which reads her life off the bubble's svg every frame).
 *
 * Built from rounded shapes in code, part for part as the flat drawing (art.tsx), at the Guy's scale: her big head
 * with a whole head of long wavy chestnut hair (a full crown, side-swept bangs from a part on her right with a sheen,
 * a lock framing each side of her face, and the long fall down her back and behind her shoulders, waving down to
 * curling tips), gold hoops that swing, a little nose; a camel blazer with lapels and a button, open over a white top
 * and a fine gold necklace; arms that bend at the elbow, so a hand comes up beside her head, palm out, to wave, cheer
 * and dance; slim navy trousers and brown loafers. Her face is the flat face: the same paths (brows, glowing green eyes
 * with two glints and a lash flick, happy, shut and cross eyes, smile, grin, hummed "o", yawn, frown, blush) drawn into
 * a texture and pressed onto her head. Units are the flat drawing's grid: x across from its middle, y up from the
 * ground under her, z toward the viewer.
 *
 * She rests standing, walks on two feet with a narrower stride than the shared walk (both arms swinging, her hair
 * trailing and her hoops swinging), and naps sitting on the floor hugging her knees, her head resting on them.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Euler,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  Raycaster,
  Shape,
  ShapeGeometry,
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
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type Model, type ModelFactory } from '../3d/kit';
import { IN_OUT, OUT, approach, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { GAL, galEyes } from './art';

/* ---------------- where things are, on the flat drawing's grid ---------------- */

/** Her legs swing from her hips (gy 47.6) and her torso turns about them. */
const HIP_Y = 14;
const HIP_X = 4.2;
/** Her head turns about her chin (gy 35); its middle, widest across her face, is at gy 22.3. */
const NECK_Y = 26.6;
const HEAD_Y = 39.3;
const HEAD_Z = 0.4;
/** Her shoulders (gy 38.4), out from her middle. */
const SHOULDER = { x: 8.8, y: 23.2, z: 0.2 };
/** The camera looks at this height; her face is pressed on a touch smaller about it, as it sits nearer the camera. */
const TARGET_Y = 29.6;
const FS = 0.962;
/** Where a point of the flat face lands on her head (head-local). */
const faceX = (gx: number) => (gx - 32) * FS;
const faceY = (gy: number) => TARGET_Y + (32 - gy) * FS - HEAD_Y;

/* ---------------- small helpers ---------------- */

/** A smooth curve through (x, value) keys (Catmull-Rom), held flat past its ends. */
function curveOf(table: [number, number][]) {
  const K = [...table].sort((a, b) => a[0] - b[0]);
  return (x: number) => {
    if (x <= K[0][0]) return K[0][1];
    if (x >= K[K.length - 1][0]) return K[K.length - 1][1];
    let i = 0;
    while (x > K[i + 1][0]) i++;
    const p0 = K[Math.max(0, i - 1)];
    const p1 = K[i];
    const p2 = K[i + 1];
    const p3 = K[Math.min(K.length - 1, i + 2)];
    const h = p2[0] - p1[0];
    const u = (x - p1[0]) / h;
    const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0] || 1)) * h;
    const m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0] || 1)) * h;
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p1[1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[1] + (u3 - u2) * m2;
  };
}

/** Points along an absolute SVG path of M, L, C, S and Q commands (n to a curve), on the 64-unit grid. */
function trace(d: string, n = 10): Vector2[] {
  const out: Vector2[] = [];
  let cur = new Vector2();
  let ctrl: Vector2 | null = null;
  for (const [, cmd, args] of d.matchAll(/([MLCSQZ])([^MLCSQZ]*)/g)) {
    const v = (args.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    const at = (i: number) => new Vector2(v[i], v[i + 1]);
    const cubic = (p1: Vector2, p2: Vector2, p3: Vector2) => {
      const p0 = cur;
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const u = 1 - t;
        out.push(
          new Vector2(
            u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
            u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
          ),
        );
      }
      ctrl = p2;
      cur = p3;
    };
    if (cmd === 'M' || cmd === 'L') {
      cur = at(0);
      out.push(cur.clone());
      ctrl = null;
    } else if (cmd === 'C') {
      for (let i = 0; i + 5 < v.length; i += 6) cubic(at(i), at(i + 2), at(i + 4));
    } else if (cmd === 'S') {
      for (let i = 0; i + 3 < v.length; i += 4) {
        const c1: Vector2 = ctrl ? cur.clone().multiplyScalar(2).sub(ctrl) : cur.clone();
        cubic(c1, at(i), at(i + 2));
      }
    } else if (cmd === 'Q') {
      for (let i = 0; i + 3 < v.length; i += 4) {
        const q = at(i);
        const p3 = at(i + 2);
        cubic(cur.clone().lerp(q, 2 / 3), p3.clone().lerp(q, 2 / 3), p3);
      }
    }
  }
  return out;
}

/** A lathe turned from a smooth profile of (radius, height) points given bottom to top, spaced evenly along it. */
function lathe(points: [number, number][], segments = 40, n = 40) {
  const curve = new SplineCurve(points.map(([r, y]) => new Vector2(r, y)));
  return new LatheGeometry(curve.getSpacedPoints(n), segments);
}

/* ---------------- the face, drawn as the flat Gal's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 18, y: 14.5, w: 28, h: 22, px: 16 };
const P = (d: string) => new Path2D(d);
const BROW = 'M24.3 20.2Q27 18.7 29.9 19.5';
const BROWS = [P(BROW), P(mirror(BROW))];
const HAPPY_ONE = 'M24.8 24.6Q27.3 21.6 29.8 24.6M24.8 24.6L23.9 24.05';
const SHUT_ONE = 'M24.7 23.9Q27.3 26.3 29.9 23.9M25.5 24.85L24.75 25.6';
const HAPPY = P(HAPPY_ONE + mirror(HAPPY_ONE));
const SHUT = P(SHUT_ONE + mirror(SHUT_ONE));
const GLARE = {
  eye: 'M24.55 21.7L30.05 23.55C29.95 25.75 28.8 26.95 27.3 26.95C25.6 26.95 24.55 25.45 24.55 23.6C24.55 22.95 24.55 22.3 24.55 21.7Z',
  lid: 'M23.9 21.35L30.5 23.65',
  brow: 'M23.3 19.2C25.9 19.05 28.7 20.1 30.9 21.85C30.75 22.45 30.15 22.6 29.7 22.3C27.8 21.25 25.75 20.65 23.6 20.45C22.95 20.3 22.9 19.45 23.3 19.2Z',
  crease: 'M31.15 20.7Q31.7 21.3 31.45 22.1',
};
const both = (d: string) => [P(d), P(mirror(d))];
const GLARE_EYE = both(GLARE.eye);
const GLARE_LID = both(GLARE.lid);
const GLARE_BROW = both(GLARE.brow);
const GLARE_CREASE = both(GLARE.crease);
const NOSE_LINE = P('M32.7 26.6Q33.2 27.9 32.2 28.3');
const SMILE = P('M29.8 30.6Q32 32.4 34.2 30.6');
const GRIN = P('M29.3 30.2L34.7 30.2C34.7 32.2 33.5 33.5 32 33.5C30.5 33.5 29.3 32.2 29.3 30.2Z');
const TEETH = P('M29.8 30.2L34.2 30.2C34 30.9 33.4 31.2 32 31.2C30.6 31.2 30 30.9 29.8 30.2Z');
const TONGUE = P('M30.5 32.8C31 32.1 33 32.1 33.5 32.8C33 33.3 31 33.3 30.5 32.8Z');
const FROWN = P('M30.2 31.8Q32 30.3 33.8 31.8');
/** The lower edge of her bangs, where they cast a soft shadow on her brow. */
const BANGS_EDGE = P(
  'M45.6 20.2C44.4 18.6 43.2 16.4 42.4 14C41.8 15.6 41 16.8 40 17.4C40.2 15 39.6 12.8 38.4 11.2C36.6 14.6 33 16.6 28.8 17.4L27.4 18C25.6 17.8 23.8 18.2 22.4 19.6C21 20.8 20.2 22 19.8 23.6',
);

/** What her face shows beyond the runtime's Face: brows lifted and flicked, a yawn, a hum, a grin in the jump, sleepy lids. */
interface Looks {
  lift: [number, number];
  yawn: boolean;
  hum: boolean;
  cheer: boolean;
  sleepy: boolean;
}

function drawFace(ctx: CanvasRenderingContext2D, f: Face, look: Looks) {
  const g = GAL;
  const s = FACE.px;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -FACE.x * s, -FACE.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  /** Fills with a radial gradient laid out on a box, as SVG's objectBoundingBox (her iris: lit from below). */
  const iris = (x: number, y: number, w: number, h: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, h);
    const grad = ctx.createRadialGradient(0.5, 0.75, 0, 0.5, 0.75, 0.75);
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
  const dot = (x: number, y: number, rx: number, ry = rx) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  const lid = look.sleepy ? Math.max(f.lid, 0.5) : f.lid;

  // A soft shadow from her bangs on her brow.
  ctx.save();
  ctx.filter = `blur(${0.55 * s}px)`;
  ctx.globalAlpha = 0.32;
  ctx.strokeStyle = g.skinDeep;
  ctx.lineWidth = 1.3;
  ctx.translate(0, 0.75);
  ctx.stroke(BANGS_EDGE);
  ctx.restore();

  // Rosy cheeks.
  for (const cx of [24.1, 39.9]) {
    ctx.save();
    ctx.translate(cx, 28.9);
    ctx.scale(2.3 * f.swell, 1.45 * f.swell);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, g.blush);
    grad.addColorStop(1, 'rgb(255 143 128 / 0)');
    ctx.globalAlpha = Math.min(1, (0.6 * f.blush) / 0.6);
    ctx.fillStyle = grad;
    dot(0, 0, 1);
    ctx.restore();
  }

  if (f.eyes === 'glare') {
    // Cross: a heavy brow slanting down to her nose over each eye, cut flat beneath, the pupil pressed up under the lid.
    [27.3, 36.7].forEach((cx, i) => {
      squash(cx, 24, lid, () => {
        ctx.save();
        ctx.clip(GLARE_EYE[i]);
        iris(24.55 + (i ? 9.4 - 0.9 : 0), 21.7, 5.5, 5.25);
        ctx.fillStyle = g.pupil;
        dot(cx + (i ? -0.2 : 0.2) + f.px * 0.5, 23.8 + f.py * 0.3, 1.5);
        ctx.restore();
        ctx.fillStyle = C.white;
        dot(cx + 0.8, 24.6, 0.5);
        ctx.strokeStyle = g.lash;
        ctx.lineWidth = 0.95;
        ctx.stroke(GLARE_LID[i]);
      });
      ctx.fillStyle = g.brow;
      ctx.fill(GLARE_BROW[i]);
      ctx.strokeStyle = g.skinDeep;
      ctx.lineWidth = 0.5;
      ctx.stroke(GLARE_CREASE[i]);
    });
  } else {
    // Her brows, lifting as she perks up, one flicking up now and then.
    ctx.strokeStyle = g.brow;
    ctx.lineWidth = 0.85;
    BROWS.forEach((b, i) => {
      ctx.save();
      ctx.translate(0, -look.lift[i]);
      ctx.stroke(b);
      ctx.restore();
    });
    if (f.eyes === 'open') {
      galEyes.forEach((e, i) => {
        const side = i ? 1 : -1; // toward the outer corner
        squash(e.cx, e.cy + e.ry * 0.1, lid, () => {
          const ring = new Path2D();
          ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
          ctx.save();
          ctx.clip(ring);
          iris(e.cx - e.rx, e.cy - e.ry, e.rx * 2, e.ry * 2);
          ctx.fillStyle = g.pupil;
          dot(e.cx + f.px * 0.9, e.cy + 0.1 + f.py * 0.8, e.pupil!.rx, e.pupil!.ry);
          // The lid's shadow over the top of the iris.
          ctx.globalAlpha = 0.6;
          ctx.fillStyle = g.irisDeep;
          dot(e.cx, e.cy - e.ry - 0.2, e.rx * 1.2, 1.5);
          ctx.restore();
          ctx.fillStyle = C.white;
          dot(e.cx + e.glint.dx, e.cy + e.glint.dy, e.glint.r);
          ctx.globalAlpha = 0.85;
          dot(e.cx + e.glint2!.dx, e.cy + e.glint2!.dy, e.glint2!.r);
          ctx.globalAlpha = 1;
          // Her upper lashes, hugging the top of the eye, with a flick at the outer corner.
          ctx.strokeStyle = g.lash;
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.moveTo(e.cx - side * 2.3, e.cy - 1.25);
          ctx.quadraticCurveTo(e.cx - side * 0.1, e.cy - 4.65, e.cx + side * 2.55, e.cy - 1.55);
          ctx.lineTo(e.cx + side * 3.35, e.cy - 2.35);
          ctx.stroke();
        });
      });
    } else {
      ctx.strokeStyle = g.lash;
      ctx.lineWidth = f.eyes === 'happy' ? 1.2 : 1;
      ctx.stroke(f.eyes === 'happy' ? HAPPY : SHUT);
    }
  }

  // The shading down the side of her nose (the nose itself stands out a little in 3D).
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = g.skinDeep;
  ctx.lineWidth = 0.6;
  ctx.stroke(NOSE_LINE);
  ctx.restore();

  // Her mouth: the soft smile; an open grin; a hummed "o"; a yawn on waking; a frown when cross.
  if (look.yawn && f.eyes === 'shut') {
    ctx.fillStyle = g.mouth;
    dot(32, 31.4, 1.7, 2.1);
    ctx.fillStyle = g.tongue;
    dot(32, 32.6, 1.1, 0.7);
  } else if (look.hum && f.mouth !== 'frown') {
    ctx.fillStyle = g.mouth;
    dot(32, 31, 0.95, 1.05);
  } else if (f.mouth === 'grin' || (look.cheer && f.mouth === 'smile')) {
    ctx.fillStyle = g.mouth;
    ctx.fill(GRIN);
    ctx.fillStyle = C.white;
    ctx.fill(TEETH);
    ctx.fillStyle = g.tongue;
    ctx.fill(TONGUE);
  } else if (f.mouth === 'frown') {
    ctx.strokeStyle = g.lipDeep;
    ctx.lineWidth = 1;
    ctx.stroke(FROWN);
  } else {
    ctx.strokeStyle = g.lip;
    ctx.lineWidth = 1;
    ctx.stroke(SMILE);
  }
}

/* ---------------- her blazer's front, drawn as the flat drawing's ---------------- */

/** The part of the grid the blazer's front texture covers, and its pixels per unit. */
const FRONT = { x: 20, y: 34, w: 24, h: 18.4, px: 20 };
const LAPEL = 'M28.4 35L32 45.8L30.5 43C29.2 41.4 27.4 40 25.7 38.85L27.05 37.85L26.1 36.2Z';
const FOLD = 'M32 45.8L30.5 43C29.2 41.4 27.4 40 25.7 38.85L27.05 37.85L26.1 36.2';
const POCKET = 'M23.5 47.5L27.9 47.85';
function drawFront(ctx: CanvasRenderingContext2D) {
  const g = GAL;
  const s = FRONT.px;
  ctx.setTransform(s, 0, 0, s, -FRONT.x * s, -FRONT.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const V = P('M28.4 34.2L35.6 34.2L35.6 35L32 45.8L28.4 35Z');
  // The white top in the V of her blazer, and in the little opening under the button.
  const top = ctx.createLinearGradient(30, 36, 34, 46);
  top.addColorStop(0, g.topLight);
  top.addColorStop(1, g.topShade);
  ctx.fillStyle = top;
  ctx.fill(V);
  ctx.fill(P('M31.3 52L32 45.8L32.7 52Z'));
  // Skin above the top's neckline, shaded under her chin.
  ctx.save();
  ctx.clip(V);
  const neck = ctx.createLinearGradient(0, 34.2, 0, 37.8);
  neck.addColorStop(0, g.skinShade);
  neck.addColorStop(1, g.skin);
  ctx.fillStyle = neck;
  ctx.fill(P('M26 34L38 34L36.8 36C35 38.2 29 38.2 27.2 36Z'));
  // A soft shadow along the blazer's edges on the top.
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = g.topShade;
  ctx.lineWidth = 1.2;
  ctx.stroke(P('M28.4 35L32 45.8L35.6 35'));
  ctx.restore();
  // The fine gold necklace, with a little pendant.
  const gold = ctx.createLinearGradient(29.6, 36.9, 34.4, 38.6);
  gold.addColorStop(0, g.goldLight);
  gold.addColorStop(0.45, C.marigold);
  gold.addColorStop(1, g.goldDeep);
  ctx.strokeStyle = gold;
  ctx.lineWidth = 0.4;
  ctx.stroke(P('M29.6 36.9C30.8 38.7 33.2 38.7 34.4 36.9'));
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.arc(32, 38.55, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = g.goldLight;
  ctx.beginPath();
  ctx.arc(31.85, 38.4, 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Her lapels, catching the light, each with its notch and fold.
  for (const flip of [(d: string) => d, mirror]) {
    const lapel = ctx.createLinearGradient(26, 36, 31, 44);
    lapel.addColorStop(0, g.blazerLight);
    lapel.addColorStop(1, g.lapel);
    ctx.fillStyle = lapel;
    ctx.fill(P(flip(LAPEL)));
    ctx.strokeStyle = g.blazerDeep;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 0.4;
    ctx.stroke(P(flip(FOLD)));
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 0.55;
    ctx.stroke(P(flip(POCKET)));
    ctx.globalAlpha = 1;
  }
  // Where her blazer's fronts meet below the button.
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = g.blazerDeep;
  ctx.lineWidth = 0.35;
  ctx.stroke(P('M31.3 52L32 45.8L32.7 52'));
  ctx.globalAlpha = 1;
}

/* ---------------- her head and hair ---------------- */

// Her skull: as wide as the flat face, its chin where the flat face's is, a little rounder than an ellipse at the
// cheeks and temples (the flat outline is), and taller above her brow, under her hair.
const SKULL = { x: 11.6, up: 14, down: 12.7, z: 11 };
function skullPoint(d: Vector3, out = new Vector3()) {
  const ry = d.y >= 0 ? SKULL.up : SKULL.down;
  const push = 1 + 0.12 * Math.abs(d.x * d.y) + 0.07 * Math.abs(d.z * d.y);
  return out.set(d.x * SKULL.x * push, d.y * ry * push, d.z * SKULL.z * push);
}

// Her hairline all the way round: how far down from her crown the hair of her crown comes (degrees from the top), by
// the angle round her head (from the front, + to our right). Over her brow it stops under her bangs; at the sides it
// comes down past her temples; at the back her long hair takes over.
const hairlineAt = curveOf([
  [-180, 130],
  [-140, 128],
  [-110, 122],
  [-90, 114],
  [-75, 104],
  [-62, 88],
  [-45, 63],
  [-22, 47],
  [0, 43],
  [22, 44],
  [45, 61],
  [62, 88],
  [75, 104],
  [90, 114],
  [110, 122],
  [140, 128],
  [180, 130],
]);

/** How thick her crown's hair is over a point of her skull (its direction from the head's middle, and the point). */
function capThickness(d: Vector3, p: Vector3) {
  const thin = 0.35 + 0.4 * smooth(0.1, 0.6, d.y);
  const over = hairOuter(d) - p.length();
  return (thin + over + Math.sqrt((thin - over) ** 2 + 0.9)) / 2;
}

/** The outside of her hair: a rounded volume (a superellipsoid) fitted to the flat drawing's, full and round. */
const HAIR = { y: 2.9, z: -1.2, side: 16.6, up: 16.6, down: 17, front: 13.2, back: 13.9, n: 2.05 };
function hairOuter(d: Vector3) {
  const f = (k: number) => {
    const x = k * d.x;
    const y = k * d.y - HAIR.y;
    const z = k * d.z - HAIR.z;
    const n = HAIR.n;
    return Math.abs(x / HAIR.side) ** n + Math.abs(y / (y > 0 ? HAIR.up : HAIR.down)) ** n + Math.abs(z / (z > 0 ? HAIR.front : HAIR.back)) ** n;
  };
  let lo = 0;
  let hi = 40;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < 1) lo = mid;
    else hi = mid;
  }
  return lo;
}

const HAIR_BASE = new Color(GAL.hair);
const HAIR_LIGHT = new Color(GAL.hairLight);
const HAIR_DEEP = new Color(GAL.hairDeep);
const HAIR_SHEEN = new Color(GAL.hairSheen);
/** Where the light falls most on her hair (head-local, toward the upper left and front). */
const SHEEN_DIR = new Vector3(-0.42, 0.78, 0.46).normalize();

/**
 * The hair of her crown: a shell over the top of her skull, from her crown down to the hairline all the way round,
 * swelling out to the full round volume of her hair, with fine strands combed back from the front, lighter along their
 * tops, and a band of sheen where the light falls. Its edge tucks just under her skin.
 */
function capGeometry() {
  const S = 180;
  const R = 44;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const d = new Vector3();
  const p = new Vector3();
  const n = new Vector3();
  const c = new Color();
  for (let j = 0; j <= S; j++) {
    const phi = -Math.PI + (2 * Math.PI * j) / S;
    const edge = rad(hairlineAt((phi * 180) / Math.PI));
    for (let i = 0; i <= R; i++) {
      const s = i / R;
      const theta = s * edge;
      d.set(Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi));
      skullPoint(d, p);
      n.set(p.x / SKULL.x ** 2, p.y / (d.y >= 0 ? SKULL.up : SKULL.down) ** 2, p.z / SKULL.z ** 2).normalize();
      const body = capThickness(d, p);
      const inside = clamp01((edge - theta) / 0.34);
      const crown = clamp01((s - 0.05) / 0.25);
      const fall = 1 - (1 - inside) ** 4;
      // Soft strands, combed from the front over the top and down the back and sides.
      const phase = 34 * phi + 2.5 * theta + 0.6 * Math.sin(9 * phi);
      const ridge = 0.018 * Math.sin(phase) * crown * inside;
      const t = -0.2 + (body + 0.2) * fall + ridge;
      p.addScaledVector(n, t);
      pos.push(p.x, p.y, p.z);
      const crest = (0.5 + 0.5 * Math.sin(phase - 0.4)) ** 6 * crown * inside * (0.6 + 0.4 * Math.sin(5 * phi + 1));
      const band = Math.exp(-(((theta - 0.62) / 0.22) ** 2)) * Math.max(0, d.dot(SHEEN_DIR) + 0.25);
      c.copy(HAIR_BASE)
        .lerp(HAIR_LIGHT, 0.16 * crest + 0.25 * Math.max(0, d.dot(SHEEN_DIR)))
        .lerp(HAIR_SHEEN, 0.42 * band)
        .lerp(HAIR_DEEP, 0.3 * (1 - inside) ** 2);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < R; i++) {
      const a = j * (R + 1) + i;
      const b = (j + 1) * (R + 1) + i;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Smooth the seam at the back and the crown, where the grid meets itself.
  const nrm = geo.attributes.normal;
  const sum = new Vector3();
  const tmp = new Vector3();
  for (let i = 0; i <= R; i++) {
    const a = i;
    const b = S * (R + 1) + i;
    sum.fromBufferAttribute(nrm, a).add(tmp.fromBufferAttribute(nrm, b)).normalize();
    nrm.setXYZ(a, sum.x, sum.y, sum.z);
    nrm.setXYZ(b, sum.x, sum.y, sum.z);
  }
  sum.set(0, 0, 0);
  for (let j = 0; j <= S; j++) sum.add(tmp.fromBufferAttribute(nrm, j * (R + 1)));
  sum.normalize();
  for (let j = 0; j <= S; j++) nrm.setXYZ(j * (R + 1), sum.x, sum.y, sum.z);
  return geo;
}

/**
 * Her long hair, as the flat drawing's: a thick curtain hanging from under her crown, round the back and sides of her
 * head and down behind her shoulders, flaring out over them and waving down to curling tips. Its shape is given in
 * the world's units at rest (up from the ground), by height: how far out to the sides, how far back, how thick, how
 * far round toward the front. It is made in locks that wave out of step and end in tips, lighter along their crests.
 */
const FALL = {
  top: 49,
  side: curveOf([[49, 14.9], [47.5, 15.65], [46, 16.15], [44, 16.65], [42, 16.95], [40, 17.05], [38, 17], [35, 17.05], [31.5, 17.4], [28.5, 18.5], [25.5, 19.3], [22.5, 19.1], [19.5, 17.9], [16.5, 17.3], [13, 16.9]]),
  back: curveOf([[49, -13.1], [47.5, -13.8], [46, -14.27], [44, -14.84], [42, -15.13], [40, -15.25], [36, -15], [32, -13.9], [28, -12.3], [24, -11.1], [20, -10.4], [16, -10.2], [13, -10.4]]),
  mid: curveOf([[49, -1.4], [42, -1.1], [36, -1.3], [30, -2.3], [25, -2.9], [13, -3.1]]),
  thick: curveOf([[49, 3], [42, 4.4], [36, 4.1], [31, 3.3], [26, 2.8], [13, 2.5]]),
  reach: curveOf([[49, 1.86], [40, 1.8], [33, 1.7], [27, 1.62], [13, 1.58]]),
  locks: 16,
};
const fallBottom = (phi: number) => 13.3 - 1.4 * Math.max(0, Math.cos(FALL.locks * phi)) ** 1.5;

function fallGeometry() {
  const NS = 104;
  const NT = 76;
  const outer: number[] = [];
  const inner: number[] = [];
  const colOut: number[] = [];
  const colIn: number[] = [];
  const c = new Color();
  for (let j = 0; j <= NT; j++) {
    const t = 0.5 - 0.5 * Math.cos((Math.PI * j) / NT);
    for (let i = 0; i <= NS; i++) {
      const s = -Math.cos((Math.PI * i) / NS);
      let phi = s * FALL.reach(FALL.top);
      let y = lerp(FALL.top, fallBottom(phi), t);
      phi = s * FALL.reach(y);
      y = lerp(FALL.top, fallBottom(phi), t);
      const T0 = FALL.thick(y) * (1 - 0.15 * Math.abs(Math.sin(phi)));
      const A = FALL.side(y) - T0 / 2;
      const zc = FALL.mid(y);
      const B = zc - FALL.back(y) - T0 / 2;
      const nx = Math.sin(phi) / A;
      const nz = -Math.cos(phi) / B;
      const nl = Math.hypot(nx, nz);
      // Locks that snake from side to side in soft S-waves, roughly in step across her back, a little out and in.
      const down = smooth(0.12, 0.45, t);
      const waving = smooth(0.15, 0.45, t);
      const phase = (2 * Math.PI * (FALL.top - y)) / 10.5 + 0.9 * Math.sin(3.1 * phi + 0.6);
      const lock = Math.cos(FALL.locks * (phi + 0.07 * waving * Math.sin(phase)));
      const ridge = 0.42 * lock * down;
      const wave = 0.32 * Math.cos(phase) * waving;
      const flip = 1.6 * smooth(0.8, 1, t) ** 2;
      const off = ridge + wave + flip;
      const rimS = Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 10));
      // Rounded at the tips and the front edges; at the top only its inside closes up, so that its outside runs on
      // smooth from under her crown.
      const rimT = Math.sqrt(Math.max(0, 1 - Math.abs(2 * t - 1) ** 10));
      const T = T0 * rimS * (t < 0.5 ? 1 : rimT);
      const Tin = T * (t < 0.5 ? rimT : 1);
      const ex = A * Math.sin(phi) + (nx / nl) * off;
      const ez = zc - B * Math.cos(phi) + (nz / nl) * off;
      const yl = y - HEAD_Y;
      outer.push(ex + (nx / nl) * (T / 2), yl, ez + (nz / nl) * (T / 2) - HEAD_Z);
      inner.push(ex + (nx / nl) * (T / 2 - Tin), yl, ez + (nz / nl) * (T / 2 - Tin) - HEAD_Z);
      const crest = Math.max(0, lock) ** 3 * down;
      c.copy(HAIR_BASE)
        .lerp(HAIR_LIGHT, 0.42 * crest + 0.18 * (1 - t) * smooth(0, 0.25, t))
        .lerp(HAIR_DEEP, 0.2 * Math.max(0, -lock) * down + 0.18 * t * t);
      colOut.push(c.r, c.g, c.b);
      c.lerp(HAIR_DEEP, 0.5 * (Tin / (T0 || 1)));
      colIn.push(c.r, c.g, c.b);
    }
  }
  const W = NS + 1;
  const count = W * (NT + 1);
  // The outside and the inside meet at the edges but keep their own vertices, so each is shaded as its own surface.
  const O = (i: number, j: number) => j * W + i;
  const I = (i: number, j: number) => count + j * W + i;
  const idx: number[] = [];
  for (let j = 0; j < NT; j++) {
    for (let i = 0; i < NS; i++) {
      idx.push(O(i, j), O(i + 1, j), O(i, j + 1), O(i + 1, j), O(i + 1, j + 1), O(i, j + 1));
      idx.push(I(i, j), I(i, j + 1), I(i + 1, j), I(i + 1, j), I(i, j + 1), I(i + 1, j + 1));
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array([...outer, ...inner]), 3));
  geo.setAttribute('color', new BufferAttribute(new Float32Array([...colOut, ...colIn]), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Her bangs, as the flat drawing's: swept across her brow from a part on her right. */
const BANGS =
  'M18.8 22.4C17.6 15.6 21.6 9.8 28 8.4C33.6 7.2 39.6 8 43.2 11.4C45.4 13.6 46 16.8 45.6 20.2C44.4 18.6 43.2 16.4 42.4 14C41.8 15.6 41 16.8 40 17.4C40.2 15 39.6 12.8 38.4 11.2C36.6 14.6 33 16.6 28.8 17.4L27.4 18C25.6 17.8 23.8 18.2 22.4 19.6C21 20.8 20.2 22 19.8 23.6Z';
/** Where they sway from (the flat drawing's, near the part). */
const BANGS_PIVOT = { gx: 40.3, gy: 7.2 };
/**
 * Her bangs: the flat drawing's outline laid over her brow and pressed onto her skull from the front, thick where they
 * come out of her crown and rounding down to a soft edge on her forehead, combed in arcs from the part, with the
 * flat drawing's sheen along the upper arc.
 */
function bangsGeometry(skull: Mesh) {
  const outline = trace(BANGS, 12);
  if (outline[0].distanceTo(outline[outline.length - 1]) < 1e-3) outline.pop();
  let geo: BufferGeometry = new ShapeGeometry(new Shape(outline.map((q) => new Vector2(faceX(q.x), faceY(q.y)))));
  geo = new TessellateModifier(0.5, 10).modify(geo);
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  geo = mergeVertices(geo);
  const p = geo.attributes.position;
  const ray = new Raycaster();
  const from = new Vector3();
  const back = new Vector3(0, 0, -1);
  const out = new Vector3();
  const nrm = new Vector3();
  const dir = new Vector3();
  const col: number[] = [];
  const c = new Color();
  const near = (gx: number, gy: number) => {
    let best = Infinity;
    for (let k = 0; k < outline.length; k++) {
      const a = outline[k];
      const b = outline[(k + 1) % outline.length];
      const abx = b.x - a.x;
      const aby = b.y - a.y;
      const u = clamp01(((gx - a.x) * abx + (gy - a.y) * aby) / (abx * abx + aby * aby || 1));
      best = Math.min(best, Math.hypot(a.x + abx * u - gx, a.y + aby * u - gy));
    }
    return best;
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const gx = x / FS + 32;
    const gy = 32 - (y + HEAD_Y - TARGET_Y) / FS;
    ray.set(from.set(x, y, 40), back);
    const hit = ray.intersectObject(skull)[0];
    if (hit && hit.face) {
      out.copy(hit.point);
      nrm.copy(hit.face.normal);
    } else {
      out.set(x, y, 2.5);
      nrm.set(Math.sign(x) * 0.8, 0, 0.6).normalize();
    }
    const u = clamp01(near(gx, gy) / 0.9);
    // As thick as her crown where they come out from under it, so they grow out of it with no ledge.
    const crownThick = hit ? capThickness(dir.copy(out).normalize(), out) - 0.3 : 2.5;
    const thick = lerp(Math.min(crownThick, 4.5), 1.35, smooth(10, 17.5, gy)) * Math.sqrt(u * (2 - u));
    out.addScaledVector(nrm, thick + 0.03);
    p.setXYZ(i, out.x, out.y, out.z);
    // Combed in arcs from the part toward her left temple; the sheen along the upper arc, brightest to our left.
    const r = Math.hypot(gx - 31.5, gy - 25);
    const strand = 0.5 + 0.5 * Math.sin(r * 2.7);
    const sheen = Math.exp(-(((r - 14.3) / 1.2) ** 2)) * lerp(1, 0.45, clamp01((gx - 22) / 22));
    c.copy(HAIR_BASE)
      .lerp(HAIR_LIGHT, 0.18 * strand + 0.12)
      .lerp(HAIR_SHEEN, 0.6 * sheen)
      .lerp(HAIR_DEEP, 0.2 * smooth(15, 21, gy));
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  geo.computeVertexNormals();
  return geo;
}

/** A lock of hair: a flattened tube along points, its broad side turned toward `face`, its width and depth tapering. */
function lockGeometry(points: Vector3[], width: (u: number) => number, depth: (u: number) => number, face: Vector3, seg = 30, around = 14) {
  const curve = new CatmullRomCurve3(points);
  const pos: number[] = [];
  const idx: number[] = [];
  const c = new Vector3();
  const T = new Vector3();
  const F = new Vector3();
  const B = new Vector3();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    curve.getPointAt(u, c);
    curve.getTangentAt(u, T);
    F.copy(face).addScaledVector(T, -face.dot(T)).normalize();
    B.crossVectors(T, F).normalize();
    const w = width(u) / 2;
    const d = depth(u) / 2;
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2;
      pos.push(
        c.x + B.x * Math.cos(a) * w + F.x * Math.sin(a) * d,
        c.y + B.y * Math.cos(a) * w + F.y * Math.sin(a) * d,
        c.z + B.z * Math.cos(a) * w + F.z * Math.sin(a) * d,
      );
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * around + j;
      const b = i * around + ((j + 1) % around);
      idx.push(a, a + around, b, b, a + around, b + around);
    }
  }
  // Close both ends with a point each.
  const start = curve.getPointAt(0);
  const end = curve.getPointAt(1);
  const s0 = pos.length / 3;
  pos.push(start.x, start.y, start.z, end.x, end.y, end.z);
  const last = seg * around;
  for (let j = 0; j < around; j++) {
    idx.push(s0, j, (j + 1) % around);
    idx.push(s0 + 1, last + ((j + 1) % around), last + j);
  }
  // Lighter down its front, deeper behind and toward the tip.
  const col: number[] = [];
  const tint = new Color();
  for (let i = 0; i <= seg; i++) {
    for (let j = 0; j < around; j++) {
      const front = Math.sin((j / around) * Math.PI * 2);
      tint
        .copy(HAIR_BASE)
        .lerp(HAIR_LIGHT, 0.28 * Math.max(0, front) * (1 - i / seg))
        .lerp(HAIR_DEEP, 0.3 * Math.max(0, -front) + 0.2 * (i / seg));
      col.push(tint.r, tint.g, tint.b);
    }
  }
  tint.copy(HAIR_BASE);
  col.push(tint.r, tint.g, tint.b, tint.r, tint.g, tint.b);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ---------------- the model ---------------- */

// Arms are posed by where they point, in the torso's frame (x across, y up, z toward the viewer): the upper arm (U)
// and the forearm (F), each turned there from hanging straight down, and poses blend by slerp. Awake, they hang leaned
// out 14° as the flat drawing draws them, a touch forward at the elbow, and the acts swing them out and up in the
// frontal plane (`a` the upper arm, `b` the forearm beyond it), as her flat life does. [left, right]: her left arm (as
// we see her) is on our left, its inside toward +x.
interface ArmAim {
  U: Vector3;
  F: Vector3;
  /** The forearm drawn out longer (folded across her, as the flat drawing draws it). */
  stretch: number;
}
const DOWN = new Vector3(0, -1, 0);
const ARM_LEAN = rad(14);
const ELBOW_REST = 0.14;
const UPPER = 5.46;
const FORE = 4.0;
// Folded when cross: elbows out and forward, the forearms across her chest, the right on top with its hand on her
// left arm, the left tucked under her right sleeve.
const ARM_CROSS: [ArmAim, ArmAim] = [
  { U: new Vector3(0.14, -0.72, 0.68), F: new Vector3(1, 0.05, 0.2), stretch: 1.75 },
  { U: new Vector3(-0.12, -0.6, 0.79), F: new Vector3(-1, 0.12, 0.06), stretch: 1.75 },
];
// Napping, sitting with her knees drawn up: her arms down round her shins, the hands meeting in front of them
// (given upright; turned into her leaning torso where they're aimed).
const ARM_NAP: [ArmAim, ArmAim] = [
  { U: new Vector3(-0.12, -0.66, 0.74), F: new Vector3(0.88, -0.2, 0.43), stretch: 1.8 },
  { U: new Vector3(0.12, -0.66, 0.74), F: new Vector3(-0.88, -0.2, 0.43), stretch: 1.8 },
];
// Her flat life's own keyframes for her arms (degrees out from the rest lean): the upper arm (A) and the forearm (B).
const WAVE_A: Key[] = [[0, 0], [0.14, 88], [0.5, 84], [0.84, 88], [1, 0]];
const WAVE_B: Key[] = [[0, 0], [0.14, 80], [0.26, 62], [0.38, 98], [0.5, 62], [0.62, 98], [0.74, 76], [0.84, 80], [1, 0]];
const CHEER_A: Key[] = [[0, 0], [0.3, 110], [0.72, 110], [1, 0]];
const CHEER_B: Key[] = [[0, 0], [0.3, 40], [0.72, 40], [1, 0]];
const CHEER_RA: Key[] = [[0, 0], [0.3, 38], [0.72, 38], [1, 0]];
const STRETCH_A: Key[] = [[0, 0], [0.35, 126], [0.65, 126], [1, 0]];
const STRETCH_B: Key[] = [[0, 0], [0.35, -8], [0.65, -8], [1, 0]];
const UPS = [0.08, 0.1875, 0.3125, 0.4375, 0.5625, 0.6875];
const DOWNS = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75];
const onBeats = (up: number, down: number[], end: number): Key[] =>
  [
    [0, 0] as Key,
    ...UPS.map((at) => [at, up] as Key),
    ...DOWNS.map((at, i) => [at, down[i % down.length]] as Key),
    [0.82, end] as Key,
    [0.92, end] as Key,
    [1, 0] as Key,
  ].sort((a, b) => a[0] - b[0]);
const DANCE_A = onBeats(80, [90], 112);
const DANCE_B = onBeats(76, [58, 94], 36);
const DANCE_RA: Key[] = [[0, 0], [0.125, 30], [0.25, 8], [0.375, 30], [0.5, 8], [0.625, 30], [0.75, 8], [0.82, 112], [0.92, 112], [1, 0]];
const DANCE_RB: Key[] = [[0, 0], [0.125, 24], [0.25, 10], [0.375, 24], [0.5, 10], [0.625, 24], [0.75, 10], [0.82, 36], [0.92, 36], [1, 0]];
// Her hoops swinging (gl-swing), her bangs swaying (gl-bangs), a brow lifting (gl-brow), her hair in the dance
// (gl-hair-dance) and as she walks (gl-hair-walk).
const HOOP_SWING: Key[] = [[0, 0], [0.25, 30], [0.55, -20], [0.8, 8], [1, 0]];
const BANGS_SWAY: Key[] = [[0, 0], [0.3, 4], [0.65, -2], [1, 0]];
const BROW_LIFT: Key[] = [[0, 0], [0.35, 1.4], [1, 0]];
const HAIR_DANCE: Key[] = [
  [0, 0], [0.08, 0], [0.125, -5], [0.25, 5], [0.375, -5], [0.5, 5], [0.625, -5], [0.75, 5], [0.8, 0], [1, 0],
];
const STEPS: Key[] = [[0, 0], [0.25, 1], [0.5, 0], [0.75, 1], [1, 0]];

// Napping she sits on the floor hugging her knees, turned a little to her right, her head resting on her knees and
// turned back to the viewer, her cheek tipped down onto them.
const NAP_TURN = -0.42;
// Her thighs and shins are drawn out a little, as the flat nap draws them, so her knees come up under her chin.
const NAP = {
  hipY: 3.2,
  hipZ: -4.2,
  lean: 0.2,
  thigh: -2.27,
  knee: 2.36,
  thighLen: 1.45,
  shinLen: 1.3,
  neckY: -1.4,
  neckZ: 5,
  pitch: 0.2,
  roll: 0.17,
  head: 0.9,
  drape: 0.12,
  unturn: 0.5,
  fall: 1,
};
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);

function buildGal(faceTexture: Texture, frontTexture: Texture) {
  const g = GAL;
  const unit = new SphereGeometry(1, 36, 24);
  const skin = new MeshPhysicalMaterial({ color: '#f8d0b4', roughness: 0.6, sheen: 0.3, sheenRoughness: 0.5, sheenColor: '#ffe6d6', emissive: '#b8664a', emissiveIntensity: 0.08 });
  const skinShade = new MeshStandardMaterial({ color: '#e9b493', roughness: 0.7 });
  const hairLook = { roughness: 0.46, sheen: 0.45, sheenRoughness: 0.38, sheenColor: '#b07a55', clearcoat: 0.25, clearcoatRoughness: 0.38 };
  const hair = new MeshPhysicalMaterial({ color: '#a39a96', vertexColors: true, ...hairLook });
  const blazer = new MeshPhysicalMaterial({ color: '#b07650', roughness: 0.8, sheen: 0.55, sheenRoughness: 0.5, sheenColor: '#f0c896' });
  const blazerDeep = new MeshPhysicalMaterial({ color: '#8a5530', roughness: 0.8, sheen: 0.4, sheenRoughness: 0.5, sheenColor: '#d8a878' });
  const trousers = new MeshPhysicalMaterial({ color: '#2d3556', roughness: 0.72, sheen: 0.6, sheenRoughness: 0.45, sheenColor: '#6474b8' });
  const trouserDeep = new MeshStandardMaterial({ color: g.navyDeep, roughness: 0.8 });
  const shoe = new MeshPhysicalMaterial({ color: '#6e3a26', roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const shoeDeep = new MeshStandardMaterial({ color: g.shoeDeep, roughness: 0.6 });
  const gold = new MeshPhysicalMaterial({ color: '#f3bb48', metalness: 0.55, roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.2, emissive: '#7a4a00', emissiveIntensity: 0.25 });
  const decal = (map: Texture, roughness: number) =>
    new MeshStandardMaterial({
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
    });

  const ball = (mat: Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => {
    const m = new Mesh(unit, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  };

  // The figure stands on the ground at its middle. `body` is at her hips: the legs hang from it and the torso rises
  // from it, bobbing and swaying over her legs; napping, it sits down on the floor.
  const fig = new Group();
  const body = new Group();
  body.position.y = HIP_Y;
  fig.add(body);
  const torso = new Group();
  body.add(torso);
  const breath = new Group();
  torso.add(breath);
  const y0 = (worldY: number) => worldY - HIP_Y;

  // Her blazer: the flat drawing's, turned round her middle, a little flared at the hem, shoulders rounding into the
  // sleeves, a little less deep than wide; its front (lapels, the white top, the necklace) pressed on as the flat
  // drawing paints it. Built at the origin so its front can be pressed on, then moved to her hips.
  const shell = new Group();
  const trunkGeo = lathe(
    [
      [0.01, 10.1],
      [8.4, 10.25],
      [9.55, 10.8],
      [9.7, 11.7],
      [9.25, 13.6],
      [8.85, 16],
      [8.8, 19],
      [9.05, 21.5],
      [9.35, 23.2],
      [9.15, 24.4],
      [8.2, 25.3],
      [6.4, 25.95],
      [4.6, 26.35],
      [3.3, 26.6],
    ].map(([r, y]) => [r, y0(y)] as [number, number]),
    64,
    56,
  );
  {
    const p = trunkGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + HIP_Y;
      const z = p.getZ(i);
      // Flatter through the body, rounder toward the shoulders and neck.
      const k = lerp(0.66, 0.8, smooth(23.5, 26.4, y)) * (z > 0 ? 1 : 0.96);
      p.setZ(i, z * k);
    }
    trunkGeo.computeVertexNormals();
  }
  const trunk = new Mesh(trunkGeo, blazer);
  shell.add(trunk);
  shell.updateMatrixWorld(true);
  {
    const midX = FRONT.x + FRONT.w / 2 - 32;
    const midY = y0(61.6 - (FRONT.y + FRONT.h / 2));
    shell.add(new Mesh(new DecalGeometry(trunk, new Vector3(midX, midY, 10), new Euler(), new Vector3(FRONT.w, FRONT.h, 18)), decal(frontTexture, 0.8)));
  }
  const ray = new Raycaster();
  /** Where her blazer's front is, at a point of the front view (torso-local). */
  const onFront = (x: number, y: number) => {
    ray.set(new Vector3(x, y, 30), new Vector3(0, 0, -1));
    const hit = ray.intersectObject(trunk)[0];
    return hit ? hit.point.clone() : new Vector3(x, y, 6);
  };
  // The button, where her blazer closes.
  {
    const at = onFront(0, y0(15.2));
    shell.add(ball(blazerDeep, at.x, at.y, at.z + 0.05, 0.66, 0.66, 0.32));
  }
  // Her blazer's collar, standing round the back of her neck down to the lapels.
  {
    const collar = new Mesh(new TorusGeometry(3.75, 0.72, 10, 40, Math.PI * 1.36), blazer);
    collar.position.set(0, y0(26.05), -0.3);
    collar.rotation.set(Math.PI / 2 - 0.32, 0, Math.PI / 2 + Math.PI * 0.18 + Math.PI);
    collar.rotation.order = 'XYZ';
    collar.scale.set(1, 0.86, 1);
    shell.add(collar);
  }
  // Her neck, in the shade under her chin.
  {
    const neckMesh = new Mesh(new CylinderGeometry(2.6, 2.85, 7.6, 24), skinShade);
    neckMesh.position.set(0, y0(26.8), -0.2);
    shell.add(neckMesh);
    shell.userData.neck = neckMesh;
  }
  breath.add(shell);

  // Arms: a blazer sleeve from a rounded shoulder to the elbow, the forearm to a cuff, and a hand.
  const upperGeo = lathe(
    [
      [0.01, -UPPER - 0.45],
      [1.5, -UPPER - 0.35],
      [2.05, -UPPER],
      [2.2, -2.6],
      [2.35, -0.4],
      [2.25, 0.9],
      [1.6, 1.95],
      [0.01, 2.35],
    ],
    28,
    28,
  );
  const elbowGeo = new SphereGeometry(2.07, 20, 14);
  const foreGeo = lathe(
    [
      [0.01, -FORE - 0.25],
      [1.5, -FORE - 0.2],
      [1.86, -FORE + 0.1],
      [1.95, -2],
      [2.05, -0.3],
      [1.55, 1.1],
      [0.01, 1.5],
    ],
    24,
    24,
  );
  const cuffGeo = new TorusGeometry(1.86, 0.2, 8, 24);
  const fingerGeo = new CapsuleGeometry(0.4, 1.25, 4, 10);
  const arm = (side: -1 | 1) => {
    const shoulder = new Group();
    shoulder.position.set(side * SHOULDER.x, y0(SHOULDER.y), SHOULDER.z);
    shoulder.add(new Mesh(upperGeo, blazer));
    const elbow = new Group();
    elbow.position.y = -UPPER;
    elbow.add(new Mesh(elbowGeo, blazer));
    shoulder.add(elbow);
    const fore = new Group();
    fore.add(new Mesh(foreGeo, blazer));
    const cuff = new Mesh(cuffGeo, blazerDeep);
    cuff.position.y = -FORE + 0.25;
    cuff.rotation.x = Math.PI / 2;
    fore.add(cuff);
    elbow.add(fore);
    const hand = new Group();
    hand.position.y = -FORE;
    elbow.add(hand);
    // A relaxed hand, the thumb forward on the inside.
    const mitt = new Group();
    mitt.add(ball(skin, 0, -1.7, 0.05, 1.5, 1.85, 1.2), ball(skin, -side * 0.75, -1.25, 0.95, 0.55, 0.95, 0.55));
    hand.add(mitt);
    // For the left: an open hand, palm out, to wave, cheer and dance (drawn hanging, so its fingers point up when
    // raised and its thumb in toward her head).
    const palm = new Group();
    if (side === -1) {
      palm.add(ball(skin, 0, -1.55, 0, 1.6, 1.55, 0.75));
      [-1.15, -0.39, 0.39, 1.15].forEach((x, i) => {
        const f = new Mesh(fingerGeo, skin);
        const len = i === 0 || i === 3 ? 0.86 : 1;
        f.position.set(x, -3.35 * (0.85 + 0.15 * len), 0.05);
        f.scale.set(1, len, 0.85);
        f.rotation.z = x * 0.08;
        palm.add(f);
      });
      const thumb = new Mesh(fingerGeo, skin);
      thumb.position.set(side * 1.75, -1.15, 0.2);
      thumb.rotation.z = side * 0.75;
      palm.add(thumb);
      palm.visible = false;
      hand.add(palm);
    }
    breath.add(shoulder);
    return { shoulder, elbow, fore, hand, mitt, palm };
  };
  const armL = arm(-1);
  const armR = arm(1);

  // Legs: slim navy trousers from under her blazer to a bent knee and down to the hem, a glimpse of ankle and a
  // loafer: rounded, with a saddle strap across its vamp, a darker sole and a little heel.
  const thighGeo = lathe(
    [
      [0.01, -7.6],
      [3.0, -7.5],
      [3.4, -6.4],
      [3.8, -3.6],
      [4.25, -0.4],
      [4.15, 1.4],
      [3.6, 3.2],
      [2.5, 4.3],
      [0.01, 4.7],
    ],
    32,
    30,
  );
  const thighLowGeo = lathe(
    [
      [0.01, -7.6],
      [2.9, -7.5],
      [3.3, -6.4],
      [3.7, -3.6],
      [4.12, -0.4],
      [0.01, -0.4],
    ],
    32,
    20,
  );
  const kneeGeo = new SphereGeometry(3.35, 24, 16);
  const shinGeo = lathe(
    [
      [2.5, -4.5],
      [2.74, -4.4],
      [2.85, -3.8],
      [3.1, -2.2],
      [3.33, -0.2],
      [2.6, 1.6],
      [0.01, 2.2],
    ],
    32,
    24,
  );
  const hemGeo = new TorusGeometry(2.7, 0.2, 8, 28);
  const ankleGeo = new CylinderGeometry(1.7, 1.6, 2.4, 18);
  const domeGeo = new SphereGeometry(1, 36, 22);
  {
    const p = domeGeo.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.25);
    domeGeo.computeVertexNormals();
  }
  const SHOE = { y: 0.15, z: 1.3, r: [3.45, 2.3, 4.85] as const };
  const strapGeo = (() => {
    const zs = SHOE.z + 2.1;
    const pts: Vector3[] = [];
    for (let k = 0; k <= 12; k++) {
      const x = -2.9 + (5.8 * k) / 12;
      const v = 1 - (x / SHOE.r[0]) ** 2 - ((zs - SHOE.z) / SHOE.r[2]) ** 2;
      pts.push(new Vector3(x, SHOE.y + SHOE.r[1] * Math.sqrt(Math.max(0, v)) + 0.05, zs));
    }
    return new TubeGeometry(new CatmullRomCurve3(pts), 24, 0.24, 8);
  })();
  const leg = (side: -1 | 1) => {
    const hip = new Group();
    hip.position.set(side * HIP_X, 0, 0);
    hip.rotation.order = 'XYZ';
    const seat = new Mesh(thighGeo, trousers);
    hip.add(seat);
    // The thigh drawn out for the nap: its lower half, a hair slimmer, stretched from the hip.
    const thigh = new Mesh(thighLowGeo, trousers);
    thigh.visible = false;
    hip.add(thigh);
    const shin = new Mesh(shinGeo, trousers);
    const knee = new Group();
    knee.position.set(0, -7, 0.1);
    hip.add(knee);
    knee.add(new Mesh(kneeGeo, trousers));
    knee.add(shin);
    const hem = new Mesh(hemGeo, trouserDeep);
    hem.position.y = -4.35;
    hem.rotation.x = Math.PI / 2;
    knee.add(hem);
    const ankle = new Mesh(ankleGeo, skin);
    ankle.position.y = -5.4;
    knee.add(ankle);
    const foot = new Group();
    foot.position.set(0, -7, 0);
    knee.add(foot);
    const dome = new Mesh(domeGeo, shoe);
    dome.position.set(0, SHOE.y, SHOE.z);
    dome.scale.set(...SHOE.r);
    foot.add(dome);
    foot.add(ball(shoeDeep, 0, 0.05, SHOE.z, SHOE.r[0] + 0.12, 0.4, SHOE.r[2] + 0.12));
    foot.add(ball(shoe, 0, 0.6, -2.2, 2.6, 1.2, 1.7));
    foot.add(ball(shoeDeep, 0, SHOE.y + 1.95, -0.7, 1.95, 0.4, 2.1));
    foot.add(new Mesh(strapGeo, shoeDeep));
    body.add(hip);
    return { hip, seat, thigh, knee, shin, hem, ankle, foot };
  };
  const legL = leg(-1);
  const legR = leg(1);

  // The head: built about its middle, turned at her chin.
  const neck = new Group();
  neck.position.set(0, y0(NECK_Y), 0);
  neck.rotation.order = 'YXZ';
  const head = new Group();
  let headGeo: BufferGeometry = new SphereGeometry(1, 72, 52);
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
  head.updateMatrixWorld(true);
  /** Where a point of the flat face lies on her skull (head-local), from the front. */
  const onFace = (gx: number, gy: number) => {
    ray.set(new Vector3(faceX(gx), faceY(gy), 40), new Vector3(0, 0, -1));
    const hit = ray.intersectObject(skull)[0];
    return hit ? hit.point.clone() : new Vector3(faceX(gx), faceY(gy), SKULL.z);
  };

  // Her face, pressed onto her head from the front, as the flat drawing lays it out.
  {
    const projector = new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2), 8);
    head.add(new Mesh(new DecalGeometry(skull, projector, new Euler(), new Vector3(FACE.w * FS, FACE.h * FS, 26)), decal(faceTexture, 0.6)));
  }
  // A little nose standing out from her face.
  {
    const at = onFace(32.45, 27.5);
    const nose = ball(skin, at.x, at.y, at.z - 0.35, 0.72, 0.95, 0.85);
    nose.rotation.x = -0.25;
    head.add(nose);
  }

  // Her hair: the crown, her bangs (swaying from near the part), a lock framing each side of her face, and the long
  // fall down her back (which trails, bounces, swings and flares).
  head.add(new Mesh(capGeometry(), hair));
  const bangs = new Group();
  bangs.position.set(faceX(BANGS_PIVOT.gx), faceY(BANGS_PIVOT.gy), 4);
  {
    const geo = bangsGeometry(skull);
    geo.translate(-bangs.position.x, -bangs.position.y, -bangs.position.z);
    bangs.add(new Mesh(geo, hair));
  }
  head.add(bangs);
  // Each lock, from under her crown at the temple down beside her cheek to a tip that curls out below her jaw (the
  // flat drawing's, at the side of her face); the right is the mirror of the left.
  const LOCK: [number, number, number][] = [
    [-9.6, 9.2, 4.6],
    [-11.4, 5.6, 4.2],
    [-12.2, 0.8, 3.7],
    [-12.1, -3.6, 3.4],
    [-11.4, -7.4, 3.2],
    [-11.5, -10.2, 2.9],
    [-12.8, -12.2, 2.4],
  ];
  const lockWidth = curveOf([[0, 2.6], [0.25, 3.6], [0.55, 3.7], [0.8, 2.9], [1, 0.5]]);
  const lockDepth = curveOf([[0, 2.2], [0.5, 2], [0.85, 1.5], [1, 0.4]]);
  for (const side of [-1, 1]) {
    const pts = LOCK.map(([x, y, z]) => new Vector3(side * x, y, z));
    const geo = lockGeometry(pts, lockWidth, lockDepth, new Vector3(side * -0.55, 0, 0.84));
    head.add(new Mesh(geo, hair));
  }
  const fallRoot = new Group();
  const FALL_PIVOT = new Vector3(0, 9.5, -2.5);
  fallRoot.position.copy(FALL_PIVOT);
  fallRoot.rotation.order = 'YXZ';
  {
    const geo = fallGeometry();
    geo.translate(-FALL_PIVOT.x, -FALL_PIVOT.y, -FALL_PIVOT.z);
    fallRoot.add(new Mesh(geo, hair));
  }
  head.add(fallRoot);

  // Gold hoops, hanging below her locks from where her ears would be; each swings.
  const hoopGeo = new TorusGeometry(1.0, 0.27, 12, 40);
  const hoops = [-1, 1].map((side) => {
    const pivot = new Group();
    pivot.position.set(side * 11.8, 61.6 - 27.8 - HEAD_Y, 4.6);
    pivot.rotation.order = 'YXZ';
    const ring = new Mesh(hoopGeo, gold);
    ring.position.y = -1.85;
    ring.scale.set(1.45, 1.75, 1.4);
    ring.rotation.y = side * 0.25;
    pivot.add(ring);
    head.add(pivot);
    return pivot;
  });

  // Napping: a bubble from her nose.
  const bubble = new Group();
  {
    const at = onFace(34.8, 29);
    bubble.position.set(at.x, at.y, at.z + 1);
    const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
    film.position.set(1.3, -0.3, 1.3);
    film.scale.setScalar(4.6);
    bubble.add(film);
    bubble.visible = false;
    head.add(bubble);
  }

  head.position.set(0, HEAD_Y - NECK_Y, HEAD_Z);
  neck.add(head);
  breath.add(neck);

  return { fig, body, torso, breath, shell, neck, head, bangs, fallRoot, hoops, armL, armR, legL, legR, bubble };
}

/* ---------------- her life ---------------- */

export const model: ModelFactory = ({ anisotropy }) => {
  const canvasOf = (box: { w: number; h: number; px: number }) => {
    const c = document.createElement('canvas');
    c.width = box.w * box.px;
    c.height = box.h * box.px;
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = anisotropy;
    return { ctx: c.getContext('2d')!, t };
  };
  const face = canvasOf(FACE);
  const front = canvasOf(FRONT);
  drawFront(front.ctx);
  front.t.needsUpdate = true;
  const p = buildGal(face.t, front.t);
  const neckMesh = p.shell.userData.neck as Mesh;

  const gaze = new Euler();
  const qa = new Quaternion();
  const qb = new Quaternion();
  const qc = new Quaternion();
  const qd = new Quaternion();
  // Her arms' acts, eased so one cut short settles instead of snapping; her dozing nod.
  const A = { aL: 0, bL: 0, aR: 0, bR: 0, doze: 0 };
  const look: Looks = { lift: [0, 0], yawn: false, hum: false, cheer: false, sleepy: false };
  let lastFace: Face | null = null;
  let lookKey = '';
  const redraw = () => {
    if (!lastFace) return;
    drawFace(face.ctx, lastFace, look);
    face.t.needsUpdate = true;
  };

  // An arm's aim as two turns: the shoulder's, and the elbow's within it.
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
  const cross = ARM_CROSS.map((q) => aim(q.U, q.F, turns()));
  const nap = ARM_NAP.map((q) => aim(q.U.clone().applyAxisAngle(X_AXIS, -NAP.lean), q.F.clone().applyAxisAngle(X_AXIS, -NAP.lean), turns()));
  const awake = turns();
  const swingQ = new Quaternion();
  const uv = new Vector3();
  const wv = new Vector3();

  const model: Model = {
    root: p.fig,
    bubble: p.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [16.4 + i * 4.2, 50 + i * 5, 6]), size: [1.6, 1.8, 2].map((w) => w * 2.4), nap: [-4, -16, 10] },
      notes: { at: [0, 1].map((i) => [20.4 + i * 5, 47 + i * 5.8, 6]), size: [3.4, 3].map((w) => w * 1.9), danceLow: 6 },
      shadow: { w: 28, d: 7, z: 1.5, napGrow: [0.4, 0.9], napZ: 1.5 },
      turn: { walk: 0.95, nap: NAP_TURN, yaw: 0.38, pitch: 0.2 },
    },
    drawFace(f: Face) {
      lastFace = f;
      redraw();
    },
    apply(f) {
      const { lie, dt, motion } = f;
      const up = 1 - lie;
      const g = f.gait;

      // The face's own touches: brows up as she perks up or flicks one, a yawn on waking, a hum, a grin in the jump,
      // and sleepy lids while the binder is closed. Redrawn here when they change (the runtime redraws for the rest).
      const browL = f.once('is-twitch-left', 0.52);
      const browR = f.once('is-twitch-right', 0.52);
      look.lift = [
        f.perk * 0.8 + (browL >= 0 ? keys(BROW_LIFT, browL, OUT) : 0),
        f.perk * 0.8 + (browR >= 0 ? keys(BROW_LIFT, browR, OUT) : 0),
      ];
      look.yawn = f.on('is-waking');
      look.hum = f.on('is-hum');
      look.cheer = f.on('is-happy');
      look.sleepy = f.on('is-sleepy') && !f.asleep;
      const key = `${look.lift.map((v) => v.toFixed(2))}${look.yawn}${look.hum}${look.cheer}${look.sleepy}`;
      if (key !== lookKey) {
        lookKey = key;
        redraw();
      }

      // Her body stands at her hips, or sits down on the floor to nap, leaning over her knees. Her torso bobs over
      // her legs as she walks and dances, sways, leans into the walk and shudders when cross.
      p.body.position.set(0, lerp(HIP_Y, NAP.hipY, lie), lie * NAP.hipZ);
      p.torso.position.set(f.shake, f.bob * up, 0);
      p.torso.rotation.set(f.forward + lie * NAP.lean, 0, -rad(f.sway));
      p.breath.scale.set(f.bx, f.by, f.bx);
      neckMesh.visible = lie < 0.5;

      // Her head: toward the pointer, tipped to wonder, nodding as she dozes on her feet, bobbing in the dance.
      // Napping, the torso's lean is undone and her head turned back to the viewer, resting on her knees.
      A.doze = approach(A.doze, f.asleep && !f.lying ? 0.14 : 0, dt, 0.25);
      gaze.set(f.pitch + A.doze, f.yaw, f.roll - rad(f.headRoll) + lie * NAP.roll, 'YXZ');
      p.neck.quaternion
        .setFromAxisAngle(X_AXIS, -lie * NAP.lean)
        .multiply(qa.setFromAxisAngle(Y_AXIS, -lie * NAP_TURN * 0.85))
        .multiply(qb.setFromAxisAngle(X_AXIS, lie * NAP.pitch))
        .multiply(qc.setFromEuler(gaze));
      p.neck.position.set(0, NECK_Y - HIP_Y + lie * NAP.neckY, lie * NAP.neckZ);
      p.head.scale.setScalar(lerp(1, NAP.head, lie));

      // Her long hair: trailing as she walks with a bounce at each step, swinging against her sway in the dance and
      // flaring out as she twirls, lifting as she jumps; napping, it falls down her back to the floor.
      let hairX = 0;
      let hairZ = 0;
      let hairY = 0;
      let flare = 0;
      if (f.walking) {
        const b = keys(STEPS, g, IN_OUT);
        hairX = rad(5 + 3 * b);
        hairZ = -f.dir * rad(2.5 + 1.5 * b) * 0.6;
      }
      if (f.dance >= 0) {
        hairZ += -rad(keys(HAIR_DANCE, f.dance, IN_OUT));
        const spin = clamp01((f.dance - 0.76) / 0.16);
        flare = Math.sin(Math.PI * spin) ** 1.5;
        hairY = -0.45 * flare;
      }
      if (f.jump >= 0) hairX += -rad(6) * Math.sin(Math.PI * clamp01((f.jump - 0.3) / 0.6));
      if (lie > 0) {
        // Undo some of the head's nap turns so her hair falls down over her back to the floor.
        qd.copy(p.neck.quaternion).invert();
        p.fallRoot.quaternion.setFromEuler(gaze.set(hairX + lie * NAP.drape, hairY, hairZ, 'YXZ'));
        qa.identity().slerp(qd, lie * NAP.unturn);
        p.fallRoot.quaternion.premultiply(qa);
      } else {
        p.fallRoot.rotation.set(hairX, hairY, hairZ, 'YXZ');
      }
      p.fallRoot.scale.set(1 + 0.18 * flare, (1 - 0.04 * flare) * lerp(1, NAP.fall, lie), 1 + 0.18 * flare);

      // Her bangs sway at a flick, a jump and in the dance.
      const twitch = Math.max(f.once('is-twitch-left', 0.8), f.once('is-twitch-right', 0.8), f.once('is-happy', 0.8));
      const sway = f.dance >= 0 && f.dance < 1 ? ((f.dance * 3.2) % 0.8) / 0.8 : twitch;
      p.bangs.rotation.z = sway >= 0 ? -rad(keys(BANGS_SWAY, sway, IN_OUT)) : 0;

      // Her hoops: one swings at a flick, both when she jumps and in the dance, and they swing back as she walks.
      p.hoops.forEach((hoop, i) => {
        const flick = f.once(i ? 'is-twitch-right' : 'is-twitch-left', 0.9);
        const happy = f.once('is-happy', 0.9);
        const beat = f.dance >= 0 ? ((f.dance * 3.2) % 0.8) / 0.8 : -1;
        const c = Math.max(flick, happy, beat);
        let swing = c >= 0 ? keys(HOOP_SWING, c, IN_OUT) : 0;
        let back = 0;
        if (f.walking) {
          swing += f.dir * lerp(14, 4, keys([[0, 0], [0.5, 1], [1, 0]], g, IN_OUT)) * 0.6;
          back = rad(18);
        }
        hoop.rotation.set(back * up, 0, -rad(swing) * up);
      });

      // Arms: her own keyframes for each act, as the flat life's (the upper arm out, the forearm up beside her head).
      let aL = 0;
      let bL = 0;
      let aR = 0;
      let bR = 0;
      if (f.wave >= 0) {
        aL += keys(WAVE_A, f.wave, OUT);
        bL += keys(WAVE_B, f.wave, OUT);
      }
      if (f.jump >= 0) {
        aL += keys(CHEER_A, f.jump, OUT);
        bL += keys(CHEER_B, f.jump, OUT);
        aR += keys(CHEER_RA, f.jump, OUT);
      }
      if (f.stretch >= 0) {
        const s = keys(STRETCH_A, f.stretch, OUT);
        const b = keys(STRETCH_B, f.stretch, OUT);
        aL += s;
        aR += s;
        bL += b;
        bR += b;
      }
      if (f.dance >= 0) {
        aL += keys(DANCE_A, f.dance, IN_OUT);
        bL += keys(DANCE_B, f.dance, IN_OUT);
        aR += keys(DANCE_RA, f.dance, IN_OUT);
        bR += keys(DANCE_RB, f.dance, IN_OUT);
      }
      A.aL = approach(A.aL, rad(aL), dt, 0.03);
      A.bL = approach(A.bL, rad(bL), dt, 0.03);
      A.aR = approach(A.aR, rad(aR), dt, 0.03);
      A.bR = approach(A.bR, rad(bR), dt, 0.03);
      ([
        [-1, p.armL, A.aL, A.bL, f.swing],
        [1, p.armR, A.aR, A.bR, -f.swing],
      ] as const).forEach(([side, arm, a, b, swing], i) => {
        // Awake: out by the lean and the act in the frontal plane, the elbow a touch forward until the arm is raised,
        // and a raised arm brought a little forward, clear of her hair.
        const out = ARM_LEAN + a;
        const fore = out + b;
        const bend = ELBOW_REST * (1 - clamp01(a / rad(50)));
        const fwd = 0.32 * smooth(rad(25), rad(80), a);
        uv.set(side * Math.sin(out), -Math.cos(out), fwd).normalize();
        wv.set(side * Math.sin(fore) * Math.cos(bend), -Math.cos(fore) * Math.cos(bend), Math.sin(bend) + fwd).normalize();
        aim(uv, wv, awake);
        awake.s.premultiply(swingQ.setFromAxisAngle(X_AXIS, swing * up * 0.85));
        arm.shoulder.quaternion.slerpQuaternions(awake.s, cross[i].s, f.crossed * up).slerp(nap[i].s, lie);
        arm.elbow.quaternion.slerpQuaternions(awake.e, cross[i].e, f.crossed * up).slerp(nap[i].e, lie);
        const stretch = lerp(lerp(1, ARM_CROSS[i].stretch, f.crossed), ARM_NAP[i].stretch, lie);
        arm.fore.scale.y = stretch;
        arm.hand.position.y = -FORE * stretch;
      });
      // Her left hand opens, palm out, as it comes up to wave, cheer and dance.
      const open = (f.wave >= 0 || f.dance >= 0 || f.jump >= 0) && A.aL > rad(35);
      p.armL.palm.visible = open;
      p.armL.mitt.visible = !open;

      // Legs: striding a little narrower than the shared walk, kicking in the dance, tucked in the jump, her left
      // stamping when cross; napping, drawn up with her knees under her chin, a loafer twitching in a dream.
      [p.legL, p.legR].forEach((leg, i) => {
        const side = i ? 1 : -1;
        const kick = i ? f.kickR : f.kickL;
        const stamp = i === 0 && !f.walking ? f.stomp : 0;
        const stride = f.stride[i] * 0.72 * up;
        const step = f.step[i] * 0.87;
        leg.hip.rotation.x = lerp(stride, NAP.thigh, lie);
        leg.hip.rotation.y = lie * side * 0.08;
        leg.hip.rotation.z = (-rad(kick) + side * (rad(10) * f.tuck + rad(5) * stamp)) * up;
        leg.hip.position.set(side * HIP_X, (step + 1 * f.tuck + 2.6 * stamp) * up, 0);
        const bend = f.step[i] * 0.22 + f.tuck * 0.4 + stamp * 0.3;
        leg.knee.rotation.x = lerp(bend, NAP.knee, lie);
        const tl = lerp(1, NAP.thighLen, lie);
        const sl = lerp(1, NAP.shinLen, lie);
        leg.seat.visible = lie < 0.5;
        leg.thigh.scale.y = tl;
        leg.thigh.visible = lie > 0.01;
        leg.knee.position.y = -7 * tl;
        leg.shin.scale.y = sl;
        leg.hem.position.y = -4.35 * sl;
        leg.ankle.position.y = -5.4 * sl;
        leg.ankle.scale.y = sl;
        leg.foot.position.y = -7 * sl;
        leg.foot.rotation.x = lerp(-stride * 0.5 - bend * 0.55, -(NAP.thigh + NAP.knee) - (i ? rad(f.dream) * 1.5 : 0), lie);
      });
      void motion;
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return { armL: r(p.armL.shoulder.rotation.z), headYaw: r(p.neck.rotation.y), sit: r(p.body.position.y), hair: r(p.fallRoot.rotation.x) };
    },
  };
  return model;
};
