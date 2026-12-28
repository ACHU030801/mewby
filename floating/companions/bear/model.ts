/**
 * The Bear in 3D (runs on ../3d/runtime.ts, which reads his life off the bubble's svg every frame).
 *
 * Built here from rounded shapes, with no files: a chubby brown cub in warm fur with a soft velvety sheen, his head
 * the flat drawing's head turned round its middle, round ears with tan insides, a big tan muzzle that stands out with
 * a dark glossy nose on it, a little fluff at each cheek, a paler tummy, a stub tail, and four thick legs ending in big
 * soft paws with tan pads (four toes and a wide pad, a bear's). His face is the flat bear's own face: the same paths
 * (eyes with two glints, happy eyes, shut eyes, the cross brows, the little brow, blush), drawn into a texture and
 * pressed onto the head, and his mouth (smile, grin, yawn, the big sulky pout) drawn onto the muzzle the same way.
 * Units are the flat drawing's 64-unit grid: x across from its middle, y up from the ground under it, z toward the
 * viewer.
 *
 * He moves as the other four-legged companions do: one rigid body (spine along its local +y, tummy along +z) posed
 * from four tables (SIT, STAND, REAR for the dance, NAP), blended sit -> stand by `stand`, -> rear while he dances,
 * -> nap by `lie`. The head and the legs hang off the body, turned back so their poses are written upright. On four
 * legs he ambles exactly as ../gaits/quadruped.css and his own life.css do: each leg in turn, a quarter of a step
 * apart (near back, near front, far back, far front), his feet set down flat, the body dipping and pitching as each
 * front paw lands and rolling over the legs that carry him, his low head swinging.
 */
import {
  BufferGeometry,
  CanvasTexture,
  CubicBezierCurve3,
  Euler,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  SplineCurve,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type Model, type ModelFactory } from '../3d/kit';
import { IN, IN_OUT, LIN, OUT, approach, bezier, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { BEAR, bearEyes } from './art';

/* ---------------- the flat drawing's shapes ---------------- */

// Copied from art.tsx (which keeps them to itself): the head's outline (its right half), and the face's paths.
const HEAD_RIGHT = 'M32 7.8C41.9 7.8 49.4 13.8 49.4 22C49.4 26.8 47.4 30.4 44.2 32.8C41 35.1 36.6 36 32 36';
const BROW = 'M29.4 13.6Q32 12.2 34.6 13.6';
const HAPPY = 'M21.4 21.8Q24.4 18.2 27.4 21.8';
const SHUT = 'M21.2 21Q24.4 24.2 27.6 21';
const GLARE_EYE = 'M20.4 19.2L28.6 21.8C28.4 23.8 26.7 25.2 24.6 25.2C22 25.2 20.3 22.9 20.4 19.2Z';
const GLARE_BROW = 'M18.4 17C22.6 16.4 27 18.2 30.4 20.8C30.8 21.8 30.1 22.6 29.1 22.3C25.9 21.2 22.6 20.1 19.3 19.5C18.1 19.2 17.7 17.6 18.4 17Z';
const GLARE_RIM = 'M18.6 16.9C22.6 16.4 27 18.2 30.4 20.8';
const NOSE = 'M29.3 25.2C29.3 24.2 30.4 23.7 32 23.7C33.6 23.7 34.7 24.2 34.7 25.2C34.7 26.6 33.3 27.8 32 28C30.7 27.8 29.3 26.6 29.3 25.2Z';
const SMILE = 'M32 28v1.1m0 0c-.6 1.2-2.1 1.5-3.1.7m3.1-.7c.6 1.2 2.1 1.5 3.1.7';
const GRIN_LINE = 'M32 27.9v1.2';
const GRIN = 'M29.1 29.4h5.8c0 2.3-1.3 3.8-2.9 3.8s-2.9-1.5-2.9-3.8Z';
const TONGUE = 'M30.3 32.3c.4-.6 1-.8 1.7-.8s1.3.2 1.7.8c-.4.6-1 .9-1.7.9s-1.3-.3-1.7-.9Z';
const POUT_LINE = 'M32 28V29.4';
const POUT = 'M28.3 33.5C28.7 31 30.1 29.7 32 29.7C33.9 29.7 35.3 31 35.7 33.5C34.6 32.8 33.3 32.4 32 32.4C30.7 32.4 29.4 32.8 28.3 33.5Z';
const HEART = 'M53.8 12.6c-.4 0-3.6-2-3.6-4.3 0-1.2 1-2.1 2-2.1.7 0 1.3.3 1.6.8.3-.5.9-.8 1.6-.8 1 0 2 .9 2 2.1 0 2.3-3.2 4.3-3.6 4.3Z';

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
/** Recomputes a reshaped lathe's normals, matching them across its seam so it shows no line. */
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
/** The radius of a lathe's profile at a height. */
function radiusAt(profile: Vector2[], y: number) {
  if (y <= profile[0].y || y >= profile[profile.length - 1].y) return 0;
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1];
    const b = profile[i];
    if (y <= b.y) return lerp(a.x, b.x, (y - a.y) / (b.y - a.y || 1));
  }
  return 0;
}

/* ---------------- where things are ---------------- */

/** The middle of his head on the grid (where it is widest). */
const HEAD_MID = 22;
/** The head is a little less deep than wide. */
const HEAD_DEPTH = 0.86;
// The face sits in front of the head's outline, so it is pressed on a touch smaller and lower to come out at the flat
// face's size and place through the camera's perspective (as the panda's); the muzzle stands further out, so its
// mouth and nose a touch smaller still.
const FS = 0.955;
const FDROP = 0.4;
const MS = 0.93;
const MDROP = 0.55;
const faceX = (gx: number) => (gx - 32) * FS;
const faceY = (gy: number) => (HEAD_MID - gy) * FS + FDROP;
const muzX = (gx: number) => (gx - 32) * MS;
const muzY = (gy: number) => (HEAD_MID - gy) * MS + MDROP;

// His body: one rounded shape turned round its spine (local y, -17 at the rump to 17 at the shoulders), round from
// the front as the flat drawing's body, a little less deep than wide, a hump over the shoulders on his back.
const TRUNK: [number, number][] = [
  [0.01, -17],
  [3.4, -16.6],
  [6.8, -15.7],
  [10.6, -13.8],
  [13.7, -10.8],
  [15.3, -7],
  [15.8, -2],
  [15.1, 3.5],
  [13.4, 8.5],
  [10.6, 12.5],
  [6.8, 15.3],
  [3.2, 16.7],
  [0.01, 17],
];
const TRUNK_DEPTH = 0.76;
/** His tan: muzzle and tummy. */
const TAN = '#e8c29c';
/** Where his tummy is on his front, in the body's own frame (across, up its spine), and its half-sizes. */
const TUMMY = { y: -3, rx: 8.6, ry: 9.8 };

// Legs: shoulder -> upper -> elbow -> forearm -> paw, hip -> haunch -> hock -> shank -> paw. Each segment's length,
// its radius at the top and the bottom; each paw an oval set under its wrist or ankle, toes forward.
interface Paw {
  rx: number;
  ry: number;
  rz: number;
  y: number;
  z: number;
}
const FRONT = { L1: 6.6, L2: 6, r: [3.9, 3.7, 3.45], paw: { rx: 4.2, ry: 2.6, rz: 4.8, y: -1.7, z: 1.1 } as Paw };
const HIND = { L1: 6.4, L2: 5.2, r: [4.7, 4.3, 3.9], paw: { rx: 4.8, ry: 2.8, rz: 5.4, y: -1.8, z: 1.3 } as Paw };

/* ---------------- the gait (../gaits/quadruped.css, with the bear's numbers from his life.css) ---------------- */

const CSS_OUT = bezier(0, 0, 0.58, 1);
/** One leg's step (quad-trot): +1 planted ahead, pushed back to -1 by half way, lifted and swung through. */
const SWING: Key[] = [[0, 1, LIN], [0.5, -1, IN], [0.75, 0, CSS_OUT], [1, 1]];
const LIFT: Key[] = [[0, 0, LIN], [0.5, 0, IN], [0.75, 1, CSS_OUT], [1, 0]];
/** The foot against it (br-foot): flat on the ground while planted, toes down 14 degrees as it swings through. */
const TOE: Key[] = [[0, 0, LIN], [0.5, 0, IN], [0.75, 14, CSS_OUT], [1, 0]];
const QUAD = { swing: 17, swingBack: 15, lift: 1.4, tail: 12 };
/** Each leg's start in the step (the delays of his amble): near back, near front, far back, far front. */
const PHASE = { nearBack: 0, nearFront: 0.75, farBack: 0.5, farFront: 0.25 };
/** The body over his legs (br-amble): dipping as each front paw lands, pitching onto the near one and back. */
const AMBLE_Y: Key[] = [[0, -0.2, IN], [0.25, -1.3, CSS_OUT], [0.5, -0.2, IN], [0.75, -1.3, CSS_OUT], [1, -0.2]];
const AMBLE_PITCH: Key[] = [[0, 0, IN], [0.25, 1, CSS_OUT], [0.5, 0, IN], [0.75, -0.6, CSS_OUT], [1, 0]];
/** His low head swinging down a little as each front paw lands (br-swing), degrees and units down. */
const SWING_HEAD: Key[] = [[0, 2], [0.25, 5], [0.5, 2], [0.75, 3.5], [1, 2]];
const SWING_DROP: Key[] = [[0, 0], [0.25, 0.5], [0.5, 0], [0.75, 0.4], [1, 0]];
/** His shoulder hump rising and settling on each foreleg's clock (br-hump), units down. */
const HUMP: Key[] = [[0, 0.3], [0.3, -1], [0.5, -0.7], [0.75, 0.5], [1, 0.3]];
/** Dozing on his feet (quad-doze, 3.6 s) and walking home asleep (quad-doze-walk), the head's droop in degrees. */
const DOZE: Key[] = [[0, 8], [0.7, 13], [0.8, 3], [1, 8]];
const DOZE_WALK: Key[] = [[0, 8], [0.25, 5], [0.5, 8], [0.75, 5], [1, 8]];
const TAIL: Key[] = [[0, -1], [0.5, 1], [1, -1]];

/* ---------------- his arms (./life.css) ---------------- */

const BR_WAVE: Key[] = [[0, 0], [0.16, 136], [0.28, 116], [0.4, 138], [0.52, 116], [0.64, 138], [0.8, 128], [1, 0]];
const BR_CHEER: Key[] = [[0, 0], [0.3, 132], [0.72, 132], [1, 0]];
const BR_HUG: Key[] = [[0, 0], [0.35, 98], [0.7, 98], [1, 0]];
const DOWNS = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75];
const UPS = [0.1875, 0.3125, 0.4375, 0.5625, 0.6875];
const brDance = (down: number, up: number): Key[] => [
  [0, 0],
  [0.08, 118],
  ...[...DOWNS.map((at) => [at, down] as Key), ...UPS.map((at) => [at, up] as Key)].sort((a, b) => a[0] - b[0]),
  [0.82, 96],
  [0.95, 96],
  [1, 0],
];
const BR_DANCE = brDance(134, 114);
const BR_DANCE_RIGHT = brDance(114, 134);
/** The heart that floats up under a filed note (av-love, 1.1 s): showing, rising (units) and its size. */
const LOVE_SHOW: Key[] = [[0, 0], [0.15, 1], [0.45, 1], [1, 0]];
const LOVE_RISE: Key[] = [[0, 0], [0.15, 0], [0.45, 3], [1, 9]];
const LOVE_SIZE: Key[] = [[0, 1], [0.15, 0.6], [0.45, 1.1], [1, 0.9]];

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);

/* ---------------- the face, drawn as the flat bear's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit; and the muzzle's. */
const FACE = { x: 13, y: 9, w: 38, h: 24, px: 16 };
const MUZ = { x: 23, y: 22, w: 18, h: 14, px: 24 };
const P2 = (d: string) => new Path2D(d);
const BROW_P = P2(BROW);
const HAPPY_P = [P2(HAPPY), P2(mirror(HAPPY))];
const SHUT_P = [P2(SHUT), P2(mirror(SHUT))];
const GLARE_EYE_P = [P2(GLARE_EYE), P2(mirror(GLARE_EYE))];
const GLARE_BROW_P = [P2(GLARE_BROW), P2(mirror(GLARE_BROW))];
const GLARE_RIM_P = [P2(GLARE_RIM), P2(mirror(GLARE_RIM))];

/** What his face shows beyond the shared Face: the grin on a filed note, and the yawn as he wakes. */
interface Extras {
  grin: boolean;
  yawn: boolean;
}

function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  const s = FACE.px;
  const b = BEAR;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -FACE.x * s, -FACE.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const iris = (x: number, y: number, r: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, b.irisLight);
    g.addColorStop(0.55, C.marigold);
    g.addColorStop(1, b.irisDeep);
    return g;
  };
  const squash = (cx: number, cy: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1 - 0.9 * f.lid);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };

  // The little brow on his forehead.
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = b.furDeep;
  ctx.lineWidth = 1.2;
  ctx.stroke(BROW_P);
  ctx.globalAlpha = 1;

  if (f.eyes === 'glare') {
    // Cross: each eye cut flat by a lid slanting down to the nose, a heavy brow pressing on it.
    [24.6, 39.4].forEach((cx, i) =>
      squash(cx, 22.4, () => {
        ctx.fillStyle = iris(cx - 0.8, 21, 4.6);
        ctx.fill(GLARE_EYE_P[i]);
        ctx.save();
        ctx.clip(GLARE_EYE_P[i]);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse((i ? 39.2 : 24.8) + f.px * 0.6, 22.6 + f.py * 0.4, 1.5, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = b.eyeRim;
        ctx.lineWidth = 0.5;
        ctx.stroke(GLARE_EYE_P[i]);
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc((i ? 38.4 : 25.6) + f.px * 0.6, 23.2 + f.py * 0.4, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }),
    );
    GLARE_BROW_P.forEach((p, i) => {
      ctx.fillStyle = b.brow;
      ctx.fill(p);
      ctx.strokeStyle = b.browRim;
      ctx.lineWidth = 0.5;
      ctx.stroke(GLARE_RIM_P[i]);
    });
  } else if (f.eyes === 'open') {
    for (const e of bearEyes) {
      squash(e.cx, e.cy + e.ry * 0.1, () => {
        // A warm glow round the eye.
        ctx.save();
        ctx.translate(e.cx, e.cy);
        ctx.scale(1, (e.ry + 1.3) / (e.rx + 1.4));
        const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, e.rx + 1.4);
        halo.addColorStop(0.6, 'rgb(244 177 61 / 0.3)');
        halo.addColorStop(1, 'rgb(244 177 61 / 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, e.rx + 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        const ring = new Path2D();
        ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = iris(e.cx - 0.16 * e.rx, e.cy - 0.32 * e.ry, 1.5 * e.ry);
        ctx.fill(ring);
        ctx.save();
        ctx.clip(ring);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse(e.cx + f.px, e.cy + f.py, e.pupil?.rx ?? 1.85, e.pupil?.ry ?? 2.05, 0, 0, Math.PI * 2);
        ctx.fill();
        // The top shaded under the lid.
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = b.furDark;
        ctx.beginPath();
        ctx.ellipse(e.cx, e.cy - e.ry * 1.05, e.rx * 1.2, e.ry * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.restore();
        ctx.strokeStyle = b.eyeRim;
        ctx.lineWidth = 0.5;
        ctx.stroke(ring);
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc(e.cx + e.glint.dx, e.cy + e.glint.dy, e.glint.r, 0, Math.PI * 2);
        ctx.fill();
        if (e.glint2) {
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(e.cx + e.glint2.dx, e.cy + e.glint2.dy, e.glint2.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      });
    }
  } else {
    ctx.strokeStyle = b.line;
    ctx.lineWidth = f.eyes === 'happy' ? 1.7 : 1.4;
    for (const p of f.eyes === 'happy' ? HAPPY_P : SHUT_P) ctx.stroke(p);
  }

  // Rosy cheeks.
  for (const cx of [19.4, 44.6]) {
    ctx.save();
    ctx.translate(cx, 28);
    ctx.scale(f.swell * 3, f.swell * 1.9);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, b.blush);
    g.addColorStop(1, 'rgb(255 138 122 / 0)');
    ctx.globalAlpha = f.blush;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** His mouth, on the muzzle: the smile, the open grin (wider still as he yawns), or the big sulky pout. */
function drawMuzzle(ctx: CanvasRenderingContext2D, f: Face, x: Extras) {
  const s = MUZ.px;
  const b = BEAR;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -MUZ.x * s, -MUZ.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = b.line;
  ctx.lineWidth = 0.85;
  if (f.mouth === 'frown') {
    ctx.stroke(P2(POUT_LINE));
    const g = ctx.createLinearGradient(0, 29.7, 0, 33.5);
    g.addColorStop(0, b.pout);
    g.addColorStop(1, b.poutLight);
    ctx.fillStyle = g;
    ctx.fill(P2(POUT));
  } else if (f.mouth === 'grin' || x.grin) {
    ctx.save();
    if (x.yawn) {
      ctx.translate(32, 27.9);
      ctx.scale(1.2, 1.45);
      ctx.translate(-32, -27.9);
    }
    ctx.stroke(P2(GRIN_LINE));
    ctx.fillStyle = b.mouth;
    ctx.fill(P2(GRIN));
    ctx.fillStyle = b.tongue;
    ctx.fill(P2(TONGUE));
    ctx.restore();
  } else {
    ctx.stroke(P2(SMILE));
  }
}

/** The tummy's texture: covering the tummy (in the body's own frame, centred on it) at px per unit. */
const TUMMY_BOX = { w: 20, h: 22, px: 16 };
/** His paler tummy as the flat drawing paints it: tan, lighter toward the upper left, deeper at its rim. */
function drawTummy(ctx: CanvasRenderingContext2D) {
  const s = TUMMY_BOX.px;
  ctx.setTransform(s, 0, 0, s, (TUMMY_BOX.w / 2) * s, (TUMMY_BOX.h / 2) * s);
  ctx.save();
  ctx.scale(TUMMY.rx, TUMMY.ry);
  const g = ctx.createRadialGradient(-0.2, -0.4, 0, -0.2, -0.4, 1.6);
  g.addColorStop(0, BEAR.tanLight);
  g.addColorStop(0.45, BEAR.tan);
  g.addColorStop(0.85, BEAR.tanDeep);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The little heart that floats up under a filed note. */
function heartTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  // The flat heart spans x 50.2…57.4, y 6.2…12.6: centred and filling most of the square.
  ctx.setTransform(8, 0, 0, 8, -(53.8 - 4) * 8, -(9.4 - 4) * 8);
  ctx.fillStyle = C.tomato;
  ctx.fill(P2(HEART));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/* ---------------- the model ---------------- */

function buildBear(faceTexture: Texture, muzzleTexture: Texture, tummyTexture: Texture) {
  const unit = new SphereGeometry(1, 36, 24);
  const furHex = '#8a5b3f';
  const sheen = { sheen: 0.6, sheenRoughness: 0.45, sheenColor: '#e8b08a' };
  const fur = new MeshPhysicalMaterial({ color: furHex, roughness: 0.82, ...sheen });
  const tuft = new MeshPhysicalMaterial({ color: BEAR.tuft, roughness: 0.85, ...sheen });
  const tan = new MeshPhysicalMaterial({ color: TAN, roughness: 0.8, sheen: 0.5, sheenRoughness: 0.5, sheenColor: '#fff2e2' });
  const earIn = new MeshPhysicalMaterial({ color: '#efc9a6', roughness: 0.85, sheen: 0.4, sheenRoughness: 0.5, sheenColor: '#fff0e0' });
  const pad = new MeshStandardMaterial({ color: BEAR.pad, roughness: 0.55 });
  const nose = new MeshPhysicalMaterial({ color: BEAR.nose, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 });
  const decal = (map: Texture) =>
    new MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.6,
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: 0.16,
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
  const scaled = (x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
    unit.clone().applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion(), new Vector3(sx, sy, sz)));

  // The figure stands on the ground at its middle. Inside it the body sways about the ground (humming, dancing) and
  // shudders when cross; the torso is posed from the tables, and carries the head and the legs.
  const fig = new Group();
  const body = new Group();
  fig.add(body);
  const torso = new Group();
  body.add(torso);
  const breath = new Group();
  torso.add(breath);

  // The body, turned round its spine; a little less deep than wide, with a hump over the shoulders on his back and his
  // paler tummy on its front.
  const trunkProfile = new SplineCurve(TRUNK.map(([r, y]) => new Vector2(r, y))).getPoints(64);
  const trunkGeo = new LatheGeometry(trunkProfile, 64, Math.PI);
  {
    const p = trunkGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      let z = p.getZ(i) * TRUNK_DEPTH;
      if (z < 0) z *= 1 + 0.16 * Math.exp(-(((y - 8.5) / 4.6) ** 2));
      p.setZ(i, z);
    }
    relight(trunkGeo, 64, 65);
  }
  const trunk = new Mesh(trunkGeo, fur);
  breath.add(trunk);
  // His paler tummy, pressed onto the front as the flat drawing paints it.
  trunk.updateMatrixWorld(true);
  const tummy = new Mesh(new DecalGeometry(trunk, new Vector3(0, TUMMY.y, 8), new Euler(), new Vector3(TUMMY_BOX.w, TUMMY_BOX.h, 16)), decal(tummyTexture));
  breath.add(tummy);
  /** How far out the body's back is (toward -z), up its spine. */
  const backAt = (y: number) => radiusAt(trunkProfile, y) * TRUNK_DEPTH;
  // A stub tail low on his rump, sticking out behind, that wags a little as he stands and walks.
  const tail = new Group();
  tail.position.set(0, -12.9, -backAt(-12.9) * 0.8);
  tail.add(ball(fur, 0, -0.8, -1.8, 2.6, 2.4, 2.6));
  breath.add(tail);

  // Legs. Each joint is a group turned about its own x (a swing forward is negative), the limb hanging down its -y.
  const limbGeo = (r1: number, r2: number, len: number) => {
    const pts: Vector2[] = [];
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + (i / n) * (Math.PI / 2);
      pts.push(new Vector2(Math.max(0.01, r2 * Math.cos(a)), -len + r2 * Math.sin(a)));
    }
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * (Math.PI / 2);
      pts.push(new Vector2(Math.max(0.01, r1 * Math.cos(a)), r1 * Math.sin(a)));
    }
    return new LatheGeometry(pts, 22);
  };
  // A paw: an oval under the wrist, four toes round its front, and on its sole a wide pad and four toe beans.
  const pawGeos = (p: Paw, front: boolean) => {
    const furParts: BufferGeometry[] = [scaled(0, p.y, p.z, p.rx, p.ry, p.rz)];
    for (const k of [-1.5, -0.5, 0.5, 1.5]) {
      const x = k * p.rx * 0.42;
      const z = p.z + p.rz * 0.8 * Math.sqrt(1 - (x / p.rx) ** 2);
      furParts.push(scaled(x, p.y + p.ry * 0.12, z, p.rx * 0.27, p.ry * 0.55, p.rx * 0.27));
    }
    const padParts: BufferGeometry[] = [];
    const onSole = (x: number, z: number, rx: number, rz: number) => {
      const r2 = (x / p.rx) ** 2 + ((z - p.z) / p.rz) ** 2;
      const y = p.y - p.ry * Math.sqrt(Math.max(0, 1 - r2)) + 0.16;
      padParts.push(scaled(x, y, z, rx, 0.5, rz));
    };
    if (front) {
      onSole(0, p.z - 0.6, 2.4, 1.8);
      [-2.5, -0.85, 0.85, 2.5].forEach((x, i) => onSole(x, p.z + (i % 3 ? 2.9 : 2.2), 0.72, 0.72));
    } else {
      onSole(0, p.z - 1, 3.3, 2.5);
      [-3.3, -1.15, 1.15, 3.3].forEach((x, i) => onSole(x, p.z + (i % 3 ? 3.7 : 3), 0.95, 1.1));
    }
    return { fur: mergeGeometries(furParts)!, pads: mergeGeometries(padParts)! };
  };
  const frontGeo = { upper: limbGeo(FRONT.r[0], FRONT.r[1], FRONT.L1), lower: limbGeo(FRONT.r[1], FRONT.r[2], FRONT.L2), paw: pawGeos(FRONT.paw, true) };
  const hindGeo = { upper: limbGeo(HIND.r[0], HIND.r[1], HIND.L1), lower: limbGeo(HIND.r[1], HIND.r[2], HIND.L2), paw: pawGeos(HIND.paw, false) };
  const leg = (front: boolean, side: -1 | 1) => {
    const spec = front ? FRONT : HIND;
    const geo = front ? frontGeo : hindGeo;
    const joint = new Group();
    // The shoulder over a foreleg, the haunch over a hind leg: rolling with it as it swings.
    const blob = front ? ball(fur, 0, -0.6, 0, 4.7, 5.4, 4.7) : ball(fur, 0, -1.6, -0.2, 5.7, 6.6, 5.5);
    joint.add(blob, new Mesh(geo.upper, fur));
    const mid = new Group();
    mid.position.y = -spec.L1;
    const lower = new Mesh(geo.lower, fur);
    mid.add(lower);
    joint.add(mid);
    const end = new Group();
    end.position.y = -spec.L2;
    const pads = new Mesh(geo.paw.pads, pad);
    end.add(new Mesh(geo.paw.fur, fur), pads);
    mid.add(end);
    torso.add(joint);
    return { joint, mid, lower, end, blob, pads, blobY: blob.position.y, blobS: blob.scale.clone(), front, side, L1: spec.L1, L2: spec.L2, ankle: -spec.paw.y + spec.paw.ry };
  };
  const legs = [leg(true, -1), leg(true, 1), leg(false, -1), leg(false, 1)];

  // The head: the flat drawing's round head turned round its middle, a little less deep than wide. It turns about its
  // neck, below it.
  const neck = new Group();
  const head = new Group();
  const headProfile = trace(HEAD_RIGHT, 16)
    .map((p) => new Vector2(Math.max(0.01, p.x - 32), HEAD_MID - p.y))
    .reverse();
  const skull = new Mesh(new LatheGeometry(new SplineCurve(headProfile).getPoints(64), 64, Math.PI), fur);
  skull.scale.z = HEAD_DEPTH;
  head.add(skull);
  const headZ = (x: number, y: number) => HEAD_DEPTH * Math.sqrt(Math.max(0, radiusAt(headProfile, y) ** 2 - x * x));

  // The big tan muzzle, standing out from the lower face.
  const MUZZLE = { y: muzY(28.8), rx: 7.2 * 0.97, ry: 5.4 * 0.97, rz: 5.2 };
  const mzz = headZ(0, MUZZLE.y) - 1.5;
  const muzzle = ball(tan, 0, MUZZLE.y, mzz, MUZZLE.rx, MUZZLE.ry, MUZZLE.rz);
  head.add(muzzle);
  const muzzleZ = (x: number, y: number) => mzz + MUZZLE.rz * Math.sqrt(Math.max(0, 1 - (x / MUZZLE.rx) ** 2 - ((y - MUZZLE.y) / MUZZLE.ry) ** 2));

  // His nose: a dome over the flat nose's outline, rising off the muzzle toward its middle, dark and glossy.
  {
    const ring = trace(NOSE, 8).map((p) => new Vector2(muzX(p.x), muzY(p.y)));
    if (ring[0].distanceTo(ring[ring.length - 1]) < 1e-3) ring.pop();
    let area = 0;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      area += a.x * b.y - b.x * a.y;
    });
    if (area < 0) ring.reverse();
    const mid = ring.reduce((m, p) => m.add(p), new Vector2()).divideScalar(ring.length);
    const top = new Vector2(muzX(32), muzY(25.1));
    const rings = 9;
    const n = ring.length;
    const height = 1.7;
    const pos: number[] = [];
    for (let k = 0; k < rings; k++) {
      const a = (k / rings) * (Math.PI / 2);
      const s = Math.cos(a);
      const cx = lerp(mid.x, top.x, 1 - s);
      const cy = lerp(mid.y, top.y, 1 - s);
      for (const p of ring) {
        const x = cx + (p.x - mid.x) * s;
        const y = cy + (p.y - mid.y) * s;
        pos.push(x, y, muzzleZ(x, y) - 0.3 + height * Math.sin(a));
      }
    }
    pos.push(top.x, top.y, muzzleZ(top.x, top.y) - 0.3 + height);
    const index: number[] = [];
    for (let k = 0; k < rings - 1; k++) {
      for (let i = 0; i < n; i++) {
        const a = k * n + i;
        const b = k * n + ((i + 1) % n);
        index.push(a, b, a + n, a + n, b, b + n);
      }
    }
    const last = (rings - 1) * n;
    for (let i = 0; i < n; i++) index.push(last + i, last + ((i + 1) % n), rings * n);
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    head.add(new Mesh(g, nose));
  }

  // A little fluff at each cheek: two tufts, tapering to points, out and down from the lower sides of the head.
  const tuftOf = (a: Vector3, c1: Vector3, c2: Vector3, b: Vector3, r: number) => {
    const curve = new CubicBezierCurve3(a, c1, c2, b);
    const g = new TubeGeometry(curve, 12, r, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = Math.floor(i / 9) / 12;
      const at = curve.getPointAt(u);
      const k = 1 - 0.92 * u;
      p.setXYZ(i, at.x + (p.getX(i) - at.x) * k, at.y + (p.getY(i) - at.y) * k, at.z + (p.getZ(i) - at.z) * k);
    }
    g.computeVertexNormals();
    return new Mesh(g, tuft);
  };
  for (const s of [-1, 1]) {
    const v = (x: number, y: number, z: number) => new Vector3(s * x, y, z);
    head.add(tuftOf(v(15.4, -4.4, 3.2), v(16.3, -5.3, 3), v(16.9, -6.2, 2.7), v(17.6, -7.2, 2.3), 1.35));
    head.add(tuftOf(v(14.8, -6.2, 4.2), v(15.3, -7.2, 4), v(15.6, -8.1, 3.7), v(15.8, -9.1, 3.3), 1.15));
  }

  // Round ears on the top corners of the head, tan inside.
  const ear = (side: -1 | 1) => {
    const pivot = new Group();
    pivot.position.set(side * 11.4, 7.4, -0.8);
    const cup = new Group();
    cup.add(ball(fur, side * 3.2, 2.8, 0, 5.6, 5.6, 2.8), ball(earIn, side * 2.7, 2.1, 1.85, 3.1, 3.1, 1.1));
    pivot.add(cup);
    head.add(pivot);
    return { pivot, cup };
  };
  const earL = ear(-1);
  const earR = ear(1);

  // The face, pressed onto the head from the front, and the mouth onto the muzzle, as the flat drawing lays them out.
  head.updateMatrixWorld(true);
  head.add(
    new Mesh(
      new DecalGeometry(skull, new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2), 11), new Euler(), new Vector3(FACE.w * FS, FACE.h * FS, 22)),
      decal(faceTexture),
    ),
  );
  head.add(
    new Mesh(
      new DecalGeometry(muzzle, new Vector3(muzX(MUZ.x + MUZ.w / 2), muzY(MUZ.y + MUZ.h / 2), mzz + 2), new Euler(), new Vector3(MUZ.w * MS, MUZ.h * MS, MUZZLE.rz * 2 + 2)),
      decal(muzzleTexture),
    ),
  );

  // Napping: a bubble that grows from his nose, off to the side as the flat one.
  const bubble = new Group();
  bubble.position.set(muzX(34.4), muzY(26.4), muzzleZ(muzX(34.4), muzY(26.4)) + 0.6);
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(2.2, 0, 1.6);
  film.scale.setScalar(5.4);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);

  neck.add(head);
  torso.add(neck);

  // The heart under a filed note, rising beside his head (it jumps with him).
  const heart = new Sprite(new SpriteMaterial({ map: heartTexture(), transparent: true, depthWrite: false }));
  heart.visible = false;
  fig.add(heart);

  return { fig, body, torso, breath, tummy, tail, legs, neck, head, earL, earR, bubble, heart };
}

/* ---------------- his poses ---------------- */

type V3 = [number, number, number];
type Q4 = [number, number, number, number];
/** A leg: its shoulder or hip on the body (the body's own frame), and its turns there, upright: splayed (yaw), out
 *  to the side (out), forward (a, negative), twisted about itself (tw); the elbow or hock (b); the paw's turn on its
 *  wrist or ankle (a quaternion, so poses blend). */
interface Leg {
  at: V3;
  yaw: number;
  out: number;
  a: number;
  tw: number;
  b: number;
  q: Q4;
}
/** A pose: the body's middle, its tilt from upright (pi/2 lying along, head forward) and roll about its spine, how
 *  flat it lies; the neck on the body and the head's middle from it (upright), the head's size and its own turn; the
 *  legs (front left, front right, hind left, hind right; left is -x). */
interface Pose {
  torso: V3;
  tilt: number;
  roll: number;
  flat: number;
  neck: V3;
  head: V3;
  hs: number;
  hy: number;
  hp: number;
  hr: number;
  legs: Leg[];
}
/** A turn about x as a quaternion's numbers. */
const aboutX = (w: number): Q4 => [Math.sin(w / 2), 0, 0, Math.cos(w / 2)];
const L = (at: V3, yaw: number, out: number, a: number, b: number, w: number, tw = 0): Leg => ({ at, yaw, out, a, tw, b, q: aboutX(w) });
const pair = (fn: (s: -1 | 1) => Leg) => [fn(-1), fn(1)];

function mix<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number') return lerp(a, b as number, t) as T;
  if (Array.isArray(a)) return a.map((v, i) => mix(v, (b as unknown[])[i], t)) as T;
  const out = {} as Record<string, unknown>;
  for (const k in a) out[k] = mix((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], t);
  return out as T;
}

// Sitting up facing us, as the flat drawing: his arms down his sides, paws resting forward on his lap; his legs out in
// front, soles to us, tipped toward the middle.
const SIT: Pose = {
  torso: [0, 17.4, -1.5],
  tilt: -0.05,
  roll: 0,
  flat: 1,
  neck: [0, 10.3, 2.8],
  head: [0, 12, 0.4],
  hs: 1,
  hy: 0,
  hp: 0,
  hr: 0,
  legs: [
    ...pair((s) => L([s * 10, 6.3, 6.4], 0, s * rad(15), -0.22, -0.95, 1.17)),
    ...pair((s) => L([s * 7.6, -11.9, 1.6], s * 0.26, -s * rad(12), -Math.PI / 2 + 0.1, 0, -0.12)),
  ],
};
// Cross: arms folded over his tummy, elbows out at his sides; his left forearm across the front with its paw on his
// right arm, the right forearm behind it with its paw tucked away, so they read as one band as in the flat drawing.
// Each is the shoulder (on the body), where the wrist goes and which way the elbow points (in the figure's frame); the
// paws lie along their forearms. His forearms are a cartoon's: a quarter longer folded, to reach across his tummy.
const CROSS_FOLD: { at: V3; wrist: V3; elbow: V3 }[] = [
  { at: [-8.8, 4.4, 5.8], wrist: [-2.4, 16.4, 12.8], elbow: [-1, -0.6, 0] },
  { at: [8.8, 4, 5.4], wrist: [1.4, 16, 10.2], elbow: [1, -0.6, 0] },
];
const CROSS_REACH = 1.25;
// On all four legs (the legs' angles come from the gait), lying along with his head forward and his head low.
const STAND: Pose = {
  torso: [0, 20.2, -3],
  tilt: Math.PI / 2,
  roll: 0,
  flat: 1,
  neck: [0, 10.5, 2],
  head: [0, 4.8, 5.8],
  hs: 0.8,
  hy: 0,
  hp: 0,
  hr: 0,
  legs: [...pair((s) => L([s * 6.6, 9.5, 4.2], 0, s * 0.03, 0, 0, 0)), ...pair((s) => L([s * 6.8, -10.5, 4.6], 0, s * 0.04, 0, 0, 0))],
};
// Up on his hind legs to dance: sitting's top half, raised onto his feet (the hind legs from the same solver).
const REAR: Pose = {
  ...SIT,
  torso: [0, 26.4, -1.5],
  tilt: -0.06,
  legs: [SIT.legs[0], SIT.legs[1], ...pair((s) => L([s * 7.4, -12.2, 1.5], 0, s * 0.04, 0, 0, 0))],
};
// Napping, curled up on his side: rolled onto his right side so his tummy shows, low on the ground and lying along,
// the figure turned by config.turn.nap so his head is to our left and his rump to our right (as the flat drawing).
// His head turns back to the viewer and rests a cheek on his front paws, tucked under his chin; his near hind foot is
// drawn up with its sole to us; the far legs tuck under him. Where each paw goes is given in the figure's frame.
const NAP_TURN = -1.35;
const NAP: Pose = {
  torso: [0, 12.2, -8.5],
  tilt: Math.PI / 2,
  roll: 0.5,
  flat: 0.88,
  neck: [0, 11, 2.5],
  head: [0, 0, 0],
  hs: 0.86,
  hy: 0,
  hp: 0.06,
  hr: 0.2,
  legs: [
    L([-6.6, 11.5, 4.2], 0, 0, 0, 0, 0),
    L([6.6, 11.5, 4.2], 0, 0, 0, 0, 0),
    L([-6.8, -10.5, 4.6], 0, 0, 0, 0, 0),
    L([6.8, -10.5, 4.6], 0, 0, 0, 0, 0),
  ],
};
const NAP_HEAD = new Vector3(3, 18.5, 12.5);
const NAP_PAWS = [new Vector3(6, 4.4, 9), new Vector3(10, 4.6, 12.5), new Vector3(4, 4.6, -11), new Vector3(12, 6.5, -16)];
/** How each nap paw lies, in the figure's frame: the front ones flat, toes forward and out; the near hind foot with
 *  its sole to the viewer, toes up. */
const NAP_PAW_TURN = [
  new Quaternion().setFromAxisAngle(Y_AXIS, 0.9),
  new Quaternion().setFromAxisAngle(Y_AXIS, 0.6),
  new Quaternion().setFromAxisAngle(Y_AXIS, 0.5),
  new Quaternion()
    .setFromAxisAngle(Y_AXIS, -0.22)
    .multiply(new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(0, 0, -1), new Vector3(-1, 0, 0), new Vector3(0, 1, 0)))),
];

/* ---------------- his life ---------------- */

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
  const muzzle = canvasOf(MUZ);
  const tummy = canvasOf(TUMMY_BOX);
  drawTummy(tummy.ctx);
  tummy.t.needsUpdate = true;
  const b = buildBear(face.t, muzzle.t, tummy.t);

  const qTilt = new Quaternion();
  const qInv = new Quaternion();
  const qa = new Quaternion();
  const qb = new Quaternion();
  const qc = new Quaternion();
  const qr = new Quaternion();
  const qw = new Quaternion();
  const hg = new Euler();
  const hp = new Euler();
  const v = new Vector3();
  const P = new Vector3();
  const T = new Vector3();
  /** The paw turned palm out to us, toes along the arm (for waving, cheering, hugging and dancing). */
  const PALM = new Quaternion().setFromAxisAngle(Z_AXIS, Math.PI).multiply(new Quaternion().setFromAxisAngle(X_AXIS, -Math.PI / 2));
  const DREAM_AXIS = new Vector3(1, 0, 0);
  const extras: Extras = { grin: false, yawn: false };
  let lastFace: Face | null = null;
  let extraKey = '';
  let armL = 0;
  let armR = 0;
  let doze = 0;
  let lastGait = 0;

  const redraw = () => {
    if (!lastFace) return;
    drawFace(face.ctx, lastFace);
    face.t.needsUpdate = true;
    drawMuzzle(muzzle.ctx, lastFace, extras);
    muzzle.t.needsUpdate = true;
  };

  /** The torso's turn for a pose: tilted from upright, then rolled about its own spine. */
  const torsoQuat = (out: Quaternion, tilt: number, roll: number) => out.setFromAxisAngle(X_AXIS, tilt).multiply(qc.setFromAxisAngle(Y_AXIS, roll));
  /** Where a point on the body is in the figure's frame, for a pose's body. */
  const onBody = (out: Vector3, at: V3, centre: V3, tilt: number, roll: number) => out.set(...at).applyQuaternion(torsoQuat(qa, tilt, roll)).add(v.set(...centre));

  /**
   * Turns a leg so its wrist or ankle reaches `target` (in the figure's frame), the knee bent forward (hind) or the
   * elbow back (front). The paw is set level with its toes tipped down `paw` degrees, or turned as `paw` says (in the
   * figure's frame). With `free` the leg also turns out to the side to reach it; else it keeps its own `out`.
   */
  const solve = (leg: Leg, centre: V3, tilt: number, roll: number, target: Vector3, L1: number, L2: number, front: boolean, paw: number | Quaternion, free = false) => {
    onBody(P, leg.at, centre, tilt, roll);
    // The leg's upright frame rolls with the body about its spine.
    qr.setFromAxisAngle(X_AXIS, tilt).multiply(qb.setFromAxisAngle(Y_AXIS, roll)).multiply(qc.setFromAxisAngle(X_AXIS, -tilt));
    v.copy(target).sub(P).applyQuaternion(qInv.copy(qr).invert());
    if (free) leg.out = Math.atan2(v.x, -v.y);
    v.applyAxisAngle(Z_AXIS, -leg.out);
    const d = Math.min(L1 + L2 - 1e-3, Math.max(Math.abs(L1 - L2) + 0.01, Math.hypot(v.y, v.z)));
    const phi = Math.atan2(v.z, -v.y);
    const g = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
    const bend = Math.PI - Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2))));
    leg.a = front ? -(phi - g) : -(phi + g);
    leg.b = front ? -bend : bend;
    if (typeof paw === 'number') leg.q = aboutX(-(leg.a + leg.b) + rad(paw));
    else {
      // The paw's turn on the wrist: what the leg's chain hasn't already turned it.
      qw.setFromAxisAngle(Z_AXIS, leg.out).multiply(qa.setFromAxisAngle(X_AXIS, leg.a + leg.b)).invert().multiply(qInv).multiply(paw);
      if (qw.w < 0) qw.set(-qw.x, -qw.y, -qw.z, -qw.w);
      leg.q = [qw.x, qw.y, qw.z, qw.w];
    }
  };

  /** A front leg folded so its wrist reaches `wrist` with the elbow toward `elbow` (from sitting's shoulder), the paw
   *  along the forearm with its back to us. */
  const fold = ({ at, wrist, elbow }: (typeof CROSS_FOLD)[number], L1: number, L2: number): Leg => {
    const S = onBody(new Vector3(), at, SIT.torso, SIT.tilt, SIT.roll);
    const d = new Vector3(...wrist).sub(S);
    const dist = Math.min(L1 + L2 - 0.05, Math.max(Math.abs(L1 - L2) + 0.05, d.length()));
    const u = d.normalize();
    const pole = new Vector3(...elbow);
    const n = pole.sub(u.clone().multiplyScalar(pole.dot(u))).normalize();
    const x = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist);
    const E = S.clone().addScaledVector(u, x).addScaledVector(n, Math.sqrt(Math.max(0, L1 * L1 - x * x)));
    const W = S.clone().addScaledVector(u, dist);
    // The upper arm runs down its -y; the forearm bends forward of it, in its y-z plane.
    const Y = S.clone().sub(E).normalize();
    const fd = W.clone().sub(E).normalize();
    const Z = fd.clone().sub(Y.clone().multiplyScalar(fd.dot(Y))).normalize();
    const R = new Matrix4().makeBasis(new Vector3().crossVectors(Y, Z), Y, Z);
    const e = new Euler().setFromRotationMatrix(R, 'ZXY');
    const bend = Math.atan2(-fd.dot(Z), -fd.dot(Y));
    // The paw: toes along the forearm, its back to us.
    const pz = fd.clone();
    const py = new Vector3(0, 0, 1).sub(pz.clone().multiplyScalar(pz.z)).normalize();
    const pawTurn = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(py, pz), py, pz));
    const q = new Quaternion().setFromRotationMatrix(R).multiply(qa.setFromAxisAngle(X_AXIS, bend)).invert().multiply(pawTurn);
    if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
    return { at, yaw: 0, out: e.z, a: e.x, tw: e.y, b: bend, q: [q.x, q.y, q.z, q.w] };
  };
  const CROSS_ARMS = CROSS_FOLD.map((c, i) => fold(c, b.legs[i].L1, b.legs[i].L2 * CROSS_REACH));

  // The nap's head: its middle where it rests on his paws.
  const napNeck = onBody(new Vector3(), NAP.neck, NAP.torso, NAP.tilt, NAP.roll);
  NAP.head = NAP_HEAD.clone().sub(napNeck).toArray() as V3;

  const model: Model = {
    root: b.fig,
    bubble: b.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [15.9 + i * 4.5, 50.4 + i * 4.8, 6]), size: [1.6, 1.8, 2].map((w) => w * 2.4), nap: [-14, -16, 12] },
      notes: { at: [0, 1].map((i) => [20.4 + i * 5, 47.4 + i * 5.8, 6]), size: [3.4, 3].map((w) => w * 1.9) },
      shadow: { w: 36, d: 7.5, z: 2, napGrow: [0.5, 0.5], napZ: 2 },
      turn: { walk: 1.3, nap: NAP_TURN, yaw: 0.38, pitch: 0.2, stand: 0.9 },
    },
    drawFace(f: Face) {
      lastFace = f;
      redraw();
    },
    apply(f) {
      const { lie, motion } = f;
      const walking = f.walking;
      const g = f.gait;
      lastGait = g;

      // His own touches on the face: a grin when a note is filed, the grin wide as he yawns awake.
      extras.grin = f.on('is-happy');
      extras.yawn = f.on('is-waking');
      const ek = `${extras.grin}${extras.yawn}`;
      if (ek !== extraKey) {
        extraKey = ek;
        redraw();
      }

      // How much of him is in each pose: on four legs, up on his hind legs for the dance, lying down.
      const four = f.stand * (1 - lie);
      const rearW = f.dance >= 0 ? smooth(0, 0.75, f.rise) : 0;
      const bounce = f.dance >= 0 ? (f.rise - 1) * 8.5 : 0;

      // His arms (./life.css): waving, cheering in the jump, open wide to stretch awake and for the ta-da, dancing.
      let wantL = 0;
      let wantR = 0;
      if (f.wave >= 0) wantL += keys(BR_WAVE, f.wave, OUT);
      if (f.jump >= 0) {
        const c = keys(BR_CHEER, f.jump, OUT);
        wantL += c;
        wantR += c;
      }
      if (f.stretch >= 0) {
        const h = keys(BR_HUG, f.stretch, OUT);
        wantL += h;
        wantR += h;
      }
      if (f.dance >= 0) {
        wantL += keys(BR_DANCE, f.dance, IN_OUT);
        wantR += keys(BR_DANCE_RIGHT, f.dance, IN_OUT);
      }
      armL = approach(armL, wantL, f.dt, 0.045);
      armR = approach(armR, wantR, f.dt, 0.045);

      // The amble: the body dipping, pitching and rolling over the legs that carry him.
      const amble = walking ? four : 0;
      const bob = amble * keys(AMBLE_Y, g, LIN);
      const pitch = amble * rad(keys(AMBLE_PITCH, g, LIN));
      const roll = amble * f.dir * rad(2.6) * Math.sin(Math.PI * 2 * (g - 0.125));

      // Sitting: arms folded when cross, legs tucked in the jump, his left foot stamping when cross.
      const sit = mix(SIT, SIT, 0);
      sit.legs[0] = mix(sit.legs[0], CROSS_ARMS[0], f.crossed);
      sit.legs[1] = mix(sit.legs[1], CROSS_ARMS[1], f.crossed);
      for (const i of [2, 3]) {
        sit.legs[i].a -= f.tuck * 0.35;
        sit.legs[i].at[2] += f.tuck * 0.6;
      }
      sit.legs[2].a -= f.stomp * 0.3;
      sit.legs[2].out += f.stomp * rad(14);
      sit.legs[2].at[1] += f.stomp * 0.6;

      // On four legs: each leg in its quarter of the step, swinging from +1 ahead to -1 behind, lifting as it swings
      // through, the paw flat on the ground until it lifts, toes down in the air. Standing still, legs straight under
      // him, a front paw stamping when he's cross.
      const stand = mix(STAND, STAND, 0);
      stand.torso[1] += bob;
      const near = -f.dir;
      const humps = [0, 0];
      for (let i = 0; i < 4; i++) {
        const lg = b.legs[i];
        const isNear = lg.side === near;
        const front = lg.front;
        let swing = 0;
        let lift = 0;
        let toe = 0;
        if (walking) {
          const ph = (g + (front ? (isNear ? PHASE.nearFront : PHASE.farFront) : isNear ? PHASE.nearBack : PHASE.farBack)) % 1;
          swing = keys(SWING, ph, LIN) * rad(front ? QUAD.swing : QUAD.swingBack);
          lift = keys(LIFT, ph, LIN) * QUAD.lift * 1.5;
          toe = keys(TOE, ph, LIN);
          if (front) humps[i] = keys(HUMP, ph, LIN);
        } else if (front && isNear && f.angry) {
          lift = f.stomp * 3;
          toe = f.stomp * 10;
        }
        const leg = stand.legs[i];
        onBody(P, leg.at, stand.torso, STAND.tilt + pitch, roll);
        const reach = P.y + 2;
        T.set(P.x * 1.04, lg.ankle + lift, P.z + reach * Math.sin(swing));
        solve(leg, stand.torso, STAND.tilt + pitch, roll, T, lg.L1, lg.L2, front, toe);
      }

      // Up on his hind legs: the bounce of the dance, kicking his feet out to the sides.
      const rear = mix(REAR, REAR, 0);
      rear.torso[1] += bounce;
      for (const i of [2, 3]) {
        const lg = b.legs[i];
        const leg = rear.legs[i];
        onBody(P, leg.at, rear.torso, REAR.tilt, 0);
        T.set(P.x, lg.ankle, P.z + 0.6);
        solve(leg, rear.torso, REAR.tilt, 0, T, lg.L1, lg.L2, false, 0);
        leg.out -= rad(i === 2 ? f.kickL : f.kickR);
      }

      // Napping: each paw where it lies, his near hind foot twitching in a dream.
      const nap = mix(NAP, NAP, 0);
      for (let i = 0; i < 4; i++) {
        const lg = b.legs[i];
        const turn = i === 3 ? qb.setFromAxisAngle(DREAM_AXIS, rad(f.dream) * 2.5).multiply(NAP_PAW_TURN[3]) : NAP_PAW_TURN[i];
        solve(nap.legs[i], NAP.torso, NAP.tilt, NAP.roll, NAP_PAWS[i], lg.L1, lg.L2, lg.front, turn.clone(), true);
      }

      let p = mix(sit, stand, f.stand);
      p = mix(p, rear, rearW);
      p = mix(p, nap, lie);

      // Arms raised (sitting or up on his hind legs): out to the side about the shoulder, a little forward so a paw
      // shows in front of his cheek, its pad turned to us.
      const arms = (1 - f.stand) * (1 - lie) * (1 - f.crossed);
      const raise = [armL * arms, armR * arms];
      for (const i of [0, 1]) {
        const leg = p.legs[i];
        const s = i ? 1 : -1;
        const r = raise[i];
        const k = smooth(0, 90, r);
        leg.out += s * rad(r);
        leg.a = lerp(leg.a, -0.34, k);
        leg.b = lerp(leg.b, -0.32, k);
      }

      // The body: swaying about the ground, shuddering when cross, breathing (flattened lying down).
      const seated = 1 - four;
      b.body.position.set(f.shake, 0, 0);
      b.body.rotation.z = -rad(f.sway) * seated;
      b.torso.position.set(...p.torso);
      qTilt.setFromAxisAngle(X_AXIS, p.tilt + pitch);
      b.torso.quaternion.copy(qTilt).multiply(qa.setFromAxisAngle(Y_AXIS, p.roll + roll));
      b.breath.scale.set(f.bx * p.flat, lerp(f.by, 1, four), lerp(f.bx, f.by, four));
      // On four legs his tummy is under him, out of sight (only a pale sliver of it would show at his side).
      (b.tummy.material as MeshStandardMaterial).opacity = 1 - smooth(0.3, 0.9, four);
      b.tummy.visible = four < 0.9;

      // His stub tail wags slowly as he stands, once a step as he walks.
      const wag = four * (motion ? keys(TAIL, walking ? g : (f.t % 2.4) / 2.4, IN_OUT) : 0);
      b.tail.rotation.z = rad(QUAD.tail) * wag;

      // Legs: each joint turned back by the torso's tilt, so its pose is upright (it still rolls with the body).
      qInv.copy(qTilt).invert();
      b.legs.forEach((lg, i) => {
        const leg = p.legs[i];
        lg.joint.position.set(...leg.at);
        lg.joint.quaternion
          .copy(qInv)
          .multiply(qa.setFromAxisAngle(Y_AXIS, leg.yaw))
          .multiply(qb.setFromAxisAngle(Z_AXIS, leg.out))
          .multiply(qc.setFromAxisAngle(X_AXIS, leg.a))
          .multiply(qa.setFromAxisAngle(Y_AXIS, leg.tw));
        lg.mid.rotation.set(leg.b, 0, 0);
        lg.end.quaternion.set(...leg.q).normalize();
        // The shoulders and haunches fill out on four legs, where they carry him.
        lg.blob.scale.copy(lg.blobS).multiplyScalar(lerp(lg.front ? 0.8 : 0.9, 1, four));
        if (i < 2) {
          // Folded when cross, the forearm reaches across him.
          const reach = 1 + (CROSS_REACH - 1) * f.crossed * seated;
          lg.lower.scale.y = reach;
          lg.end.position.y = -lg.L2 * reach;
          // A raised paw turns its pad to us (its pads show only then).
          const palm = smooth(50, 100, raise[i]);
          if (palm > 0) lg.end.quaternion.slerp(PALM, palm);
          lg.pads.visible = palm > 0.05;
          lg.blob.position.y = lg.blobY - humps[i] * amble;
        } else {
          // The soles show sitting, and the near one napping; not under him on four legs.
          lg.pads.visible = lie > 0.5 ? i === 3 : f.stand < 0.5;
        }
      });

      // The head: toward the pointer, tipped to wonder, nodding about the neck (held low and swinging as he walks,
      // drooping as he dozes on his feet); and turned on itself as the pose has it: on four legs back toward the viewer
      // as the flat side head is, lying down back to the viewer with a cheek tipped onto his paws.
      doze = approach(doze, f.asleep && !f.lying ? 1 : 0, f.dt, 0.2);
      let nod = 0;
      let drop = 0;
      if (walking) {
        nod = lerp(keys(SWING_HEAD, g, IN_OUT), keys(DOZE_WALK, g, IN_OUT), doze);
        drop = lerp(keys(SWING_DROP, g, IN_OUT), 1, doze);
      } else if (doze > 0) {
        nod = doze * (motion ? keys(DOZE, (Math.max(0, f.age('is-asleep')) % 3.6) / 3.6, IN_OUT) : 8);
        drop = doze * 1.2;
      }
      hg.set(f.pitch + rad(nod) * four, f.yaw, f.roll + rad(7) * doze - rad(f.headRoll), 'YXZ');
      b.neck.position.set(...p.neck);
      b.neck.quaternion.copy(b.torso.quaternion).invert().multiply(qa.setFromEuler(hg));
      hp.set(p.hp, p.hy - f.facing * (0.55 * four + 0.85 * lie), p.hr, 'YXZ');
      b.head.quaternion.setFromEuler(hp);
      b.head.position.set(p.head[0], p.head[1] - drop * four, p.head[2]);
      b.head.scale.setScalar(p.hs);

      // Ears: perked or drooping, flicking; laid back when he's cross.
      const back = f.crossed;
      b.earL.pivot.rotation.set(-0.4 * back, 0, rad(f.perk * 7 + f.flickL) + rad(24) * back);
      b.earR.pivot.rotation.set(-0.4 * back, 0, -rad(f.perk * 7 + f.flickR) - rad(24) * back);
      b.earL.cup.scale.y = b.earR.cup.scale.y = 1 - 0.14 * back;

      // The heart floating up under a filed note.
      const love = f.once('is-happy', 1.1);
      b.heart.visible = love >= 0;
      if (love >= 0) {
        const s = keys(LOVE_SIZE, love, CSS_OUT);
        b.heart.position.set(21.8, 49 + keys(LOVE_RISE, love, CSS_OUT) + 3.4 * s, 6);
        b.heart.scale.setScalar(7.4 * s);
        (b.heart.material as SpriteMaterial).opacity = keys(LOVE_SHOW, love, CSS_OUT);
      }
    },
    state() {
      const r = (n: number) => Math.round(n * 100) / 100;
      return { gait: r(lastGait), armL: r(armL), armR: r(armR), tilt: r(b.torso.rotation.x), doze: r(doze) };
    },
  };
  return model;
};
