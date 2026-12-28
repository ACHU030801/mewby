/**
 * Ginger, the blue-eyed kitten, in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * Built here from rounded shapes, with no files: a ginger tabby kitten with soft fur and a sheen, its tabby stripes
 * painted into the fur (down its back and sides, on its haunches, over its crown and in rings down its tail), a cream
 * chest and belly, cream forelegs and boots, big ears with pink insides and cream tufts, fluffy cheeks, a muzzle that
 * stands out a little with a pink nose on it, whiskers, a pink collar with a gold bell. Its face is the flat kitten's own
 * face: the same paths (the cream blaze, the big blue eyes with their glints and the lash flicking out at each corner,
 * happy, shut and cross eyes, the smile, grin, yawn and frown, the blush), drawn into a texture and pressed onto the
 * head. Units are the flat drawing's 64-unit grid: x across from its middle, y up from the ground under it, z toward
 * the viewer.
 *
 * It moves on the same plan as the other four-legged models. Each pose (SIT, STAND, ARCH for the cross, REAR for the
 * dance on its hind legs, NAP) is a plain table: where the torso is and how far it tips, where its neck, shoulders and
 * hips are, and the angles of its legs, tail and head. Each frame blends them (sit → stand by `stand`, → arch when
 * cross, → rear in the dance, → nap by `lie`). The torso is one shape whose spine runs along its local +y with the
 * belly toward +z: upright-ish sitting, lying along +z standing, bent by morph targets into the cross's arch and the
 * nap's curl. Neck, legs and tail hang from it, counter-rotated so their angles read in the figure's frame. Walking it
 * trots on ../gaits/quadruped.css's keys (with Ginger's numbers from its life.css): the near front and far back legs
 * together, the other pair half a cycle behind, the body bobbing, the head nodding, the tail and the bell swinging.
 */
import {
  Bone,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  Euler,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  QuadraticBezierCurve3,
  Quaternion,
  ShapeUtils,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  SplineCurve,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Uint16BufferAttribute,
  Vector2,
  Vector3,
  type Curve,
  type Material,
  type Texture,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type Model, type ModelFactory } from '../3d/kit';
import { IN, IN_OUT, LIN, approach, bezier, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { GINGER, gingerEyes } from './art';

type V3 = [number, number, number];
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);

/** The fur's mid tone (the lights add the flat drawing's light and deep edges), and the cream. */
const FUR = '#f29a52';
const CREAM = '#fdf3e8';

/* ---------------- the flat drawing's shapes ---------------- */

// Copied from art.tsx (which keeps them to itself).
const EAR = 'M15.4 20C14.8 14.4 15.4 9 17.2 4.8C17.8 3.4 19.4 3 20.6 3.9C23.8 6.3 26.8 9.1 29.4 12.4Z';
const EAR_IN = 'M18 16.4C17.8 12.8 18.4 9.6 19.4 7.4C19.8 6.7 20.5 6.6 21 7C23 8.6 24.9 10.4 26.6 12.6Z';
const EAR_TUFTS: [number, number][][] = [
  [[19.4, 15.6], [19.9, 12.6], [20.9, 10.4]],
  [[21.8, 15.2], [22.9, 13], [24.3, 11.7]],
  [[18.9, 12.6], [18.9, 11], [19.5, 9.6]],
];
const BLAZE =
  'M32 14.4C33.4 14.4 34.2 16.6 34.8 19.4C35.6 23.2 39.8 25.4 44 27.2C47 28.5 49.6 29.6 52 30.6L52 37L12 37L12 30.6C14.4 29.6 17 28.5 20 27.2C24.2 25.4 28.4 23.2 29.2 19.4C29.8 16.6 30.6 14.4 32 14.4Z';
const CHEEK_STRIPES = 'M14.6 20.8Q16.9 21.1 18.6 22.4M14.4 24Q16.5 24.1 18.1 25.2';
const BROW_STRIPES = 'M28.5 10.4Q29 12 29.6 13.5M32 9.8L32 12.9M35.5 10.4Q35 12 34.4 13.5';
const HAPPY = 'M21.2 24.6Q25.2 19.8 29.2 24.6';
const SHUT = 'M21.2 23.4Q25.2 27 29.2 23.4';
const GLARE_EYE = 'M20.7 21.4L29.9 24.2C29.7 26.4 27.9 28 25.4 28C22.6 28 20.6 25.4 20.7 21.4Z';
const GLARE_BROW =
  'M19 19.6C23.3 19.2 27.8 20.8 31.3 23.2C31.6 24.1 31 24.8 30.1 24.6C26.8 23.4 23.6 22.4 20.1 21.8C18.9 21.5 18.4 20.1 19 19.6Z';
const GLARE_RIM = 'M19.2 19.5C23.3 19.2 27.8 20.8 31.3 23.2M31.2 21.2C31.7 20.6 31.8 19.8 31.6 19';
const NOSE = 'M30.4 27.6H33.6C34.3 27.6 34.6 28.4 34.2 28.9L32.6 30.3C32.3 30.6 31.7 30.6 31.4 30.3L29.8 28.9C29.4 28.4 29.7 27.6 30.4 27.6Z';
const SMILE = 'M32 30.4v.8m0 0c-.5 1.1-1.9 1.4-2.8.6m2.8-.6c.5 1.1 1.9 1.4 2.8.6';
const GRIN_LINE = 'M32 30.3v.9';
const GRIN = 'M29.3 31.3h5.4c0 2.1-1.2 3.5-2.7 3.5s-2.7-1.4-2.7-3.5Z';
const TONGUE = 'M30.5 33.8c.4-.5.9-.7 1.5-.7s1.1.2 1.5.7c-.4.6-.9.9-1.5.9s-1.1-.3-1.5-.9Z';
const FROWN = 'M32 30.4V31.6M29.6 33.8Q32 31.2 34.4 33.8';
const WHISKERS: [number, number, number, number][] = [
  [25.2, 30.6, 14.6, 29.2],
  [25.4, 32.2, 15.2, 33.8],
];

/** Points along an absolute SVG path of M, L, H, V, C, S and Q commands (n to a curve), on the 64-unit grid. */
function trace(d: string, n = 10): Vector2[] {
  const out: Vector2[] = [];
  let cur = new Vector2();
  let ctrl: Vector2 | null = null;
  for (const [, cmd, args] of d.matchAll(/([MLHVCSQZ])([^MLHVCSQZ]*)/g)) {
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
    } else if (cmd === 'H') {
      cur = new Vector2(v[0], cur.y);
      out.push(cur.clone());
      ctrl = null;
    } else if (cmd === 'V') {
      cur = new Vector2(cur.x, v[0]);
      out.push(cur.clone());
      ctrl = null;
    } else if (cmd === 'C') {
      for (let i = 0; i + 5 < v.length; i += 6) cubic(at(i), at(i + 2), at(i + 4));
    } else if (cmd === 'S') {
      for (let i = 0; i + 3 < v.length; i += 4) cubic(ctrl ? cur.clone().multiplyScalar(2).sub(ctrl) : cur.clone(), at(i), at(i + 2));
    } else if (cmd === 'Q') {
      for (let i = 0; i + 3 < v.length; i += 4) {
        const q = at(i);
        const p3 = at(i + 2);
        cubic(cur.clone().lerp(q, 2 / 3), p3.clone().lerp(q, 2 / 3), p3);
      }
    }
  }
  if (out.length > 2 && out[0].distanceTo(out[out.length - 1]) < 1e-3) out.pop();
  return out;
}

/** A closed outline resampled to n points evenly along it, running counter-clockwise. */
function resample(pts: Vector2[], n: number): Vector2[] {
  const loop = ShapeUtils.isClockWise(pts) ? [...pts].reverse() : pts;
  const at = [0];
  for (let i = 1; i <= loop.length; i++) at.push(at[i - 1] + loop[i - 1].distanceTo(loop[i % loop.length]));
  const out: Vector2[] = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const d = (k / n) * at[loop.length];
    while (at[j + 1] < d) j++;
    out.push(loop[j].clone().lerp(loop[(j + 1) % loop.length], (d - at[j]) / (at[j + 1] - at[j] || 1)));
  }
  return out;
}

/** A surface over an outline (counter-clockwise) in rings shrinking to its middle, so it bends with zOf all over and
 *  not only round its edge, facing +z. With thick, a closed shell: a back the same shape thick behind it, joined round
 *  a rim rounded out by rim past the outline. */
function rings(outline: Vector2[], zOf: (x: number, y: number) => number, n = 7, thick = 0, rim = 0, round = 4): BufferGeometry {
  const count = outline.length;
  const mid = outline.reduce((s, q) => s.add(q), new Vector2()).divideScalar(count);
  const out = outline.map((_, i) => {
    const a = outline[(i + count - 1) % count];
    const b = outline[(i + 1) % count];
    return new Vector2(b.y - a.y, a.x - b.x).normalize();
  });
  const pos: number[] = [];
  const starts: number[] = [];
  const put = (x: number, y: number, z: number) => pos.push(x, y, z) / 3 - 1;
  const loop = (f: (i: number) => V3) => {
    starts.push(pos.length / 3);
    for (let i = 0; i < count; i++) put(...f(i));
  };
  const face = (s: number, side: number) =>
    loop((i) => {
      const x = lerp(mid.x, outline[i].x, s);
      const y = lerp(mid.y, outline[i].y, s);
      return [x, y, zOf(x, y) + (side * thick) / 2];
    });
  const front = put(mid.x, mid.y, zOf(mid.x, mid.y) + thick / 2);
  for (let k = 1; k <= n; k++) face(k / n, 1);
  if (thick) {
    for (let r = 1; r < round; r++) {
      const a = (r / round) * Math.PI;
      loop((i) => [
        outline[i].x + out[i].x * rim * Math.sin(a),
        outline[i].y + out[i].y * rim * Math.sin(a),
        zOf(outline[i].x, outline[i].y) + (thick / 2) * Math.cos(a),
      ]);
    }
    for (let k = n; k >= 1; k--) face(k / n, -1);
  }
  const idx: number[] = [];
  for (let i = 0; i < count; i++) idx.push(front, starts[0] + i, starts[0] + ((i + 1) % count));
  for (let j = 0; j + 1 < starts.length; j++) {
    const A = starts[j];
    const B = starts[j + 1];
    for (let i = 0; i < count; i++) {
      const i1 = (i + 1) % count;
      idx.push(A + i, B + i, A + i1, A + i1, B + i, B + i1);
    }
  }
  if (thick) {
    const back = put(mid.x, mid.y, zOf(mid.x, mid.y) - thick / 2);
    const A = starts[starts.length - 1];
    for (let i = 0; i < count; i++) idx.push(A + i, back, A + ((i + 1) % count));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------------- where things are ---------------- */

/** The collar's size, and how far up the neck from its turning point it sits. */
const COLLAR_R = 8;
const COLLAR_UP = 3.4;

/** The middle of its head on the grid, the head's half-sizes, and how its cheeks fill out low down. */
const HEAD_MID = 22;
const HEAD_R = { x: 17.2, y: 13.6, z: 14.4 };
const cheekOf = (uy: number) => Math.exp(-(((uy + 0.55) / 0.38) ** 2));
// The face sits in front of the head's outline, so it is pressed on a touch smaller (FACE_SCALE) and lower (FACE_DROP)
// to come out at the flat face's size and place through the camera's perspective (as the panda's).
const FACE_SCALE = 0.955;
const FACE_DROP = 0.4;
const faceX = (gx: number) => (gx - 32) * FACE_SCALE;
const faceY = (gy: number) => (HEAD_MID - gy) * FACE_SCALE + FACE_DROP;
/** Its muzzle standing out of the face: two whisker pads, the bridge of its nose and its chin (head units). */
function muzzle(x: number, y: number) {
  const gx = x / FACE_SCALE + 32;
  const gy = HEAD_MID - (y - FACE_DROP) / FACE_SCALE;
  const lobe = (cx: number, cy: number, rx: number, ry: number, h: number) => h * Math.exp(-(((gx - cx) / rx) ** 2 + ((gy - cy) / ry) ** 2));
  return lobe(29.4, 31.1, 3.1, 2.3, 1.45) + lobe(34.6, 31.1, 3.1, 2.3, 1.45) + lobe(32, 33.7, 2.6, 1.6, 0.75) + lobe(32, 28.4, 2.2, 2.6, 0.75);
}
/** A point of the unit sphere moved onto its head: widened low for its fluffy cheeks, the muzzle standing out. */
function headPoint(ux: number, uy: number, uz: number): V3 {
  const ch = cheekOf(uy);
  const x = ux * HEAD_R.x * (1 + 0.13 * ch);
  const y = uy * HEAD_R.y;
  return [x, y, uz * HEAD_R.z * (1 + 0.05 * ch) + smooth(0.3, 0.85, uz) * muzzle(x, y)];
}
/** How far forward its head's front is at a point of its face (head units), 0 off its outline. */
function headZ(x: number, y: number) {
  const uy = y / HEAD_R.y;
  if (Math.abs(uy) >= 1) return 0;
  const ux = x / (HEAD_R.x * (1 + 0.13 * cheekOf(uy)));
  const q = 1 - ux * ux - uy * uy;
  return q > 0 ? headPoint(ux, uy, Math.sqrt(q))[2] : 0;
}

/** The torso: its length along the spine and its outline turned round it (radius, height from the rump). */
const BODY_LEN = 31;
const BODY_ROWS = 72;
const BODY_SEG = 56;
const BODY_PROFILE = new SplineCurve(
  [
    [0.01, 0],
    [3.6, 0.45],
    [5.7, 1.9],
    [6.8, 4.4],
    [7.25, 8],
    [7.3, 14],
    [7.35, 20],
    [7.2, 24],
    [6.5, 27],
    [4.9, 29.3],
    [2.6, 30.6],
    [0.01, 31],
  ].map(([r, y]) => new Vector2(r, y)),
).getSpacedPoints(BODY_ROWS);
/** The torso's radius at a height along its spine (from -15.5 at the rump to 15.5 at the chest). */
function bodyR(y: number) {
  const h = y + BODY_LEN / 2;
  for (let i = 1; i < BODY_PROFILE.length; i++) {
    const a = BODY_PROFILE[i - 1];
    const b = BODY_PROFILE[i];
    if (h <= b.y) return lerp(a.x, b.x, clamp01((h - a.y) / (b.y - a.y || 1)));
  }
  return 0.01;
}
/** A shape of the torso: where the point at radius r, height y along the spine and angle th round it (0 the belly,
 *  π the back, π/2 its right side) lies in the torso's own space. */
type BodyShape = (r: number, y: number, th: number) => V3;
// Level, as it stands and walks: a little wider than deep, the belly fuller than the back.
const levelShape: BodyShape = (r, y, th) => {
  const c = Math.cos(th);
  return [r * 1.12 * Math.sin(th), y, r * c * (c > 0 ? 1.06 : 1)];
};
// Sitting: shorter and fuller, widest low down, as the flat drawing's pear of a body.
const sitShape: BodyShape = (r, y, th) => {
  const c = Math.cos(th);
  const s = (y + BODY_LEN / 2) / BODY_LEN;
  return [r * lerp(1.6, 1.34, s) * Math.sin(th), y * 0.86, r * c * (c > 0 ? 1.14 : 1.02)];
};
// Cross: the spine bowed up into an arch, the belly drawn up under it.
const ARCH_R = 15.5;
const archShape: BodyShape = (r, y, th) => {
  const c = Math.cos(th);
  const x = r * 1.08 * Math.sin(th);
  const z = r * c * (c > 0 ? 0.9 : 1.04);
  const phi = y / ARCH_R;
  return [x, ARCH_R * Math.sin(phi) - z * Math.sin(phi), ARCH_R * (1 - Math.cos(phi)) + z * Math.cos(phi)];
};
// Napping: a long loaf curled round a little toward us at both ends, rounder and fluffier.
const CURL_R = 20;
const curlShape: BodyShape = (r, y, th) => {
  const c = Math.cos(th);
  const x = r * 1.34 * Math.sin(th);
  const z = r * c * (c > 0 ? 1.4 : 1.52);
  const phi = y / CURL_R;
  return [CURL_R * (1 - Math.cos(phi)) + x * Math.cos(phi), CURL_R * Math.sin(phi) - x * Math.sin(phi), z];
};
// Bristling when cross: its fur standing up in tufts along its back and sides.
const puffShape: BodyShape = (r, y, th) => {
  const [x, yy, z] = levelShape(r, y, th);
  const back = smooth(-0.15, 0.7, -Math.cos(th));
  const s = (y + BODY_LEN / 2) / BODY_LEN;
  const ends = smooth(0.03, 0.2, s) * smooth(0.03, 0.2, 1 - s);
  const tuft = (0.5 + 0.5 * Math.cos(y * 2.2 + 0.9 * Math.cos(th * 5))) ** 2 * (0.5 + 0.5 * Math.cos(th * 11)) ** 1.5;
  const k = 1 + back * ends * (0.1 + 0.17 * tuft);
  return [x * k, yy, z * k];
};
/** A point of the torso in one of its shapes: at height y along the spine, angle th round it, k of the way out. */
const bodyAt = (shape: BodyShape, y: number, th: number, k: number) => new Vector3(...shape(bodyR(y) * k, y, th));

/* Legs: the foreleg's upper and lower lengths and where its paw sits from its wrist; the hind leg's haunch and shank
   and where its paw sits from its ankle. */
const ARM = { a: 8, b: 7.6, paw: new Vector3(0, -1.45, 1.2) };
const LEG = { a: 7, b: 9.4, paw: new Vector3(0, -0.3, 1.5) };
/** Its tail: its length and the bones it bends on. */
const TAIL_LEN = 31;
const TAIL_N = 8;

/** Two segments from a joint to a point (dz ahead of it, dy below), the middle joint bent back (-1) or ahead (1):
 *  each segment's angle from straight down, + ahead. */
function reach(dz: number, dy: number, l1: number, l2: number, bend: 1 | -1): [number, number] {
  const d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, Math.hypot(dz, dy)));
  const base = Math.atan2(dz, dy);
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const a1 = base + bend * a;
  const a2 = Math.atan2(dz - l1 * Math.sin(a1), dy - l1 * Math.cos(a1));
  return [a1, a2];
}

/* ---------------- its poses ---------------- */

/**
 * One pose, as a plain table, in the figure's frame (x across, y up, z the way it faces): the torso's centre and tilt
 * (0 its spine straight up, π/2 lying along +z) and its shape (sit, arch, curl morphs); the neck, shoulders and hips
 * (each side its own, for the curled nap) and the legs' angles from straight down (+ ahead: the upper leg, forearm and
 * paw; the haunch, shank and hind paw), each leg turned about the vertical (yaw, plus a splay mirrored side to side)
 * and out to the side; the thigh's middle from the hip, its size and tip; where the head turns from the neck and how;
 * the collar's tilt; the tail's root and its bones' turns (from a curve through points).
 */
interface Pose {
  at: number[];
  tilt: number;
  sit: number;
  arch: number;
  curl: number;
  neck: number[];
  head: number[];
  headPitch: number;
  headYaw: number;
  headRoll: number;
  headScale: number;
  collar: number;
  collarYaw: number;
  shoulderL: number[];
  shoulderR: number[];
  frontYaw: number;
  frontSplay: number;
  frontOut: number;
  upper: number;
  fore: number;
  paw: number;
  hipL: number[];
  hipR: number[];
  hindYaw: number;
  hindSplay: number;
  hindOut: number;
  haunch: number;
  shank: number;
  hpaw: number;
  thighL: number[];
  thighR: number[];
  thighScale: number[];
  thighPitch: number;
  thighRoll: number;
  tailRoot: number[];
  tail: number[];
}
type PoseIn = Omit<Pose, 'shoulderL' | 'shoulderR' | 'hipL' | 'hipR' | 'thighL' | 'thighR' | 'tail'> & {
  shoulder?: V3;
  hip?: V3;
  thigh?: V3;
  shoulderL?: V3;
  shoulderR?: V3;
  hipL?: V3;
  hipR?: V3;
  thighL?: V3;
  thighR?: V3;
  tailCurve: V3[];
};
const mirrorX = (v: V3): V3 => [-v[0], v[1], v[2]];

/** The tail's bones turned along a curve through points (the figure's frame), from its root. */
function tailTurns(points: V3[]): number[] {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal');
  const pts = curve.getSpacedPoints(TAIL_N);
  const out: number[] = [];
  const q = new Quaternion();
  for (let i = 0; i < TAIL_N; i++) {
    q.setFromUnitVectors(Y_AXIS, pts[i + 1].clone().sub(pts[i]).normalize());
    out.push(q.x, q.y, q.z, q.w);
  }
  return out;
}
/** A pose from its table: both sides filled in (mirrored where only the left is given), its tail's turns found. */
function pose(p: PoseIn): Pose {
  const { shoulder, hip, thigh, tailCurve, ...rest } = p;
  const shoulderL = p.shoulderL ?? mirrorX(shoulder!);
  const hipL = p.hipL ?? mirrorX(hip!);
  const thighL = p.thighL ?? mirrorX(thigh!);
  return {
    ...rest,
    shoulderL,
    shoulderR: p.shoulderR ?? mirrorX(shoulderL),
    hipL,
    hipR: p.hipR ?? mirrorX(hipL),
    thighL,
    thighR: p.thighR ?? mirrorX(thighL),
    tail: tailTurns(tailCurve),
  };
}

// Sitting up facing us, as the flat drawing: its spine leaning forward, forelegs straight down before its chest, the
// haunches folded beside it with the hind paws peeping out in front, its tail round its right side and curling up.
const SIT = pose({
  at: [0, 13.1, -4.2],
  tilt: 0.5,
  sit: 1,
  arch: 0,
  curl: 0,
  neck: [0, 25.4, 0.4],
  head: [0, 9.1, 0.6],
  headPitch: 0,
  headYaw: 0,
  headRoll: 0,
  headScale: 1,
  collar: 0.5,
  collarYaw: 0,
  shoulder: [6.2, 19.4, 4.6],
  frontYaw: 0,
  frontSplay: 0,
  frontOut: 0,
  upper: 0,
  fore: 0,
  paw: 0,
  hip: [9, 6.6, -2.6],
  hindYaw: 0,
  hindSplay: 0.5,
  hindOut: 0,
  haunch: rad(-52),
  shank: rad(90),
  hpaw: 0,
  thigh: [2.2, 1.6, -1.5],
  thighScale: [5.3, 6.9, 8.4],
  thighPitch: -0.32,
  thighRoll: 0.22,
  tailRoot: [7.5, 3.2, -9],
  tailCurve: [
    [7.5, 3.2, -9],
    [12.5, 2.5, -8.8],
    [18, 2.7, -6],
    [22, 4.6, -1.8],
    [23.2, 10, 0],
    [22.6, 16, 0.3],
    [20.6, 19.4, 0.6],
    [17.9, 19.1, 1],
  ],
});

// On all four legs, side on to the way it faces (+z): its body level, the legs straight down under it, its tail up
// behind it with a curl at the tip, its head up and a touch smaller, as the flat side figure's.
const STAND_HIP: V3 = [4.9, 19.4, -11.4];
const STAND_HIND = reach(0.5, 19.4 - 2.4 - LEG.paw.y * -1 - 0.1, LEG.a, LEG.b, -1);
const STAND = pose({
  at: [0, 17.9, -1.5],
  tilt: Math.PI / 2,
  sit: 0,
  arch: 0,
  curl: 0,
  neck: [0, 23.2, 11.2],
  head: [0, 7.4, 0.6],
  headPitch: 0,
  headYaw: 0,
  headRoll: 0,
  headScale: 0.92,
  collar: 0.5,
  collarYaw: 0,
  shoulder: [3.5, 19.6, 8.9],
  frontYaw: 0,
  frontSplay: 0,
  frontOut: 0,
  upper: 0,
  fore: 0,
  paw: 0,
  hip: STAND_HIP,
  hindYaw: 0,
  hindSplay: 0,
  hindOut: 0,
  haunch: STAND_HIND[0],
  shank: STAND_HIND[1],
  hpaw: 0,
  thigh: [0.9, -2.4, 0.5],
  thighScale: [4.6, 7.6, 6.4],
  thighPitch: 0.12,
  thighRoll: 0,
  tailRoot: [0, 20.6, -14.6],
  tailCurve: [
    [0, 20.6, -14.6],
    [0, 23, -19.6],
    [0, 29.8, -22.6],
    [0, 35.8, -20.6],
    [0, 37.2, -17.4],
    [0, 35.8, -15],
    [0, 33.4, -15.2],
  ],
});

// Cross: still side on, on four stiff legs drawn in under it, its back arched high (and its fur up, a morph of its
// own), its tail puffed straight up like a bottle brush, its head ducked and turned to us.
const ARCH = (() => {
  const at = new Vector3(0, 24, -1.5);
  const q = new Quaternion().setFromAxisAngle(X_AXIS, Math.PI / 2);
  const fig = (v: Vector3): V3 => v.applyQuaternion(q).add(at).toArray() as V3;
  const shoulder = fig(bodyAt(archShape, 10.2, 0.95, 0.55));
  const hip = fig(bodyAt(archShape, -10.6, 0.95, 0.55));
  const neck = fig(bodyAt(archShape, 13.6, Math.PI, 0.25));
  const root = fig(bodyAt(archShape, -13.4, Math.PI, 0.5));
  const front = reach(-1.6, shoulder[1] - 0.1 + ARM.paw.y - 2.25, ARM.a, ARM.b, -1);
  const hind = reach(1.8, hip[1] - 0.1 + LEG.paw.y - 2.05, LEG.a, LEG.b, -1);
  const head = new Vector3(0, 31.4, 14.2).sub(new Vector3(...neck)).sub(new Vector3(0, 5, 2).multiplyScalar(0.92));
  return pose({
    at: at.toArray(),
    tilt: Math.PI / 2,
    sit: 0,
    arch: 1,
    curl: 0,
    neck,
    head: head.toArray(),
    headPitch: 0.08,
    headYaw: 0,
    headRoll: 0,
    headScale: 0.92,
    collar: 0.55,
    collarYaw: 0,
    shoulder: [Math.abs(shoulder[0]), shoulder[1], shoulder[2]],
    frontYaw: 0,
    frontSplay: 0,
    frontOut: 0.04,
    upper: front[0],
    fore: front[1],
    paw: 0,
    hip: [Math.abs(hip[0]), hip[1], hip[2]],
    hindYaw: 0,
    hindSplay: 0,
    hindOut: 0.04,
    haunch: hind[0],
    shank: hind[1],
    hpaw: 0,
    thigh: [0.9, -2.2, 0.9],
    thighScale: [4.7, 7.6, 6.4],
    thighPitch: -0.1,
    thighRoll: 0,
    tailRoot: root,
    tailCurve: [root, [0, root[1] + 8, root[2] - 1.6], [0, root[1] + 16, root[2] - 2.6], [0, root[1] + 24, root[2] - 2.2], [0, root[1] + 30, root[2] - 0.8]],
  });
})();

// The dance: up on its hind legs facing us (the sitting body lifted as the flat one's 8.5 units), both forepaws up
// (from raiseL), its tail down to the ground and curling up its right side.
const REAR_HIP: V3 = [6.4, 12.4, -2.2];
const REAR_HIND = reach(1.4, 12.4 - 0.1 + LEG.paw.y - 2.05, LEG.a, LEG.b, 1);
const REAR = pose({
  at: [0, 21.6, -2.6],
  tilt: 0.14,
  sit: 1,
  arch: 0,
  curl: 0,
  neck: [0, 33.9, 0.6],
  head: [0, 9.1, 0.6],
  headPitch: 0,
  headYaw: 0,
  headRoll: 0,
  headScale: 1,
  collar: 0.22,
  collarYaw: 0,
  shoulder: [6.2, 27.8, 3.6],
  frontYaw: 0,
  frontSplay: 0,
  frontOut: 0.1,
  upper: 0.25,
  fore: 0.55,
  paw: 0.4,
  hip: REAR_HIP,
  hindYaw: 0,
  hindSplay: 0.14,
  hindOut: 0.02,
  haunch: REAR_HIND[0],
  shank: REAR_HIND[1],
  hpaw: 0,
  thigh: [0.4, -1.4, 1.4],
  thighScale: [4.9, 6.2, 6.4],
  thighPitch: 0.45,
  thighRoll: 0.1,
  tailRoot: [6, 10.6, -8.4],
  tailCurve: [
    [6, 10.6, -8.4],
    [11, 6.6, -8.2],
    [17.4, 3.6, -5.6],
    [21.8, 5.4, -1.6],
    [23.2, 11, 0],
    [22.6, 17, 0.3],
    [20.6, 20.4, 0.6],
    [17.9, 20.1, 1],
  ],
});

// Napping, curled up in a ball. The runtime turns the whole figure a quarter to its right (config.turn.nap), so this
// table is written as it is seen: `view` puts a point of that view (x across, z toward us) into the figure's frame. Its
// body curls round to its left, so its back makes the far side of the ball, its rump the right and its chest the left
// front, where its head rests turned to us with its chin on its paws; its tail wraps round the front under its chin.
const NAP_TURN = -Math.PI / 2;
const view = (x: number, y: number, z: number): V3 => [z, y, -x];
const NAP = pose({
  at: view(6, 10.6, -6),
  tilt: Math.PI / 2,
  sit: 0,
  arch: 0,
  curl: 1,
  neck: view(-9, 9.4, 3.5),
  head: view(-3, 2.2, 4),
  headPitch: 0.12,
  headYaw: Math.PI / 2 + 0.1,
  headRoll: -0.16,
  headScale: 0.76,
  collar: 1.15,
  collarYaw: Math.PI / 2,
  shoulderL: view(-16, 8.8, -1.4),
  shoulderR: view(-8.5, 8.8, -0.6),
  frontYaw: Math.PI / 2,
  frontSplay: 0,
  frontOut: 0,
  upper: rad(42),
  fore: rad(98),
  paw: 0,
  hipL: view(15.5, 6.6, -0.6),
  hipR: view(12, 6.6, -9),
  hindYaw: 0.45,
  hindSplay: 0,
  hindOut: 0,
  haunch: rad(70),
  shank: rad(100),
  hpaw: 0,
  thighL: view(1, 1.6, 1.4),
  thighR: view(0.6, 1.8, -1),
  thighScale: [5.6, 7, 8.2],
  thighPitch: 0,
  thighRoll: 0,
  tailRoot: view(19, 5.2, 1),
  tailCurve: [view(19, 5.2, 1), view(22, 3.9, 6.5), view(17, 3.9, 11.5), view(7, 3.9, 13), view(-4, 3.9, 14), view(-12, 4.5, 13)],
});
// Its tail fluffs out longer and thicker as it naps, to wrap all along the front of it.
const NAP_TAIL = 1.3;

/** Its poses' points (necks, shoulders, hips, tail roots), put into the torso's own space so they ride with it. */
function intoBody(p: Pose) {
  const q = new Quaternion().setFromAxisAngle(X_AXIS, p.tilt).invert();
  const at = new Vector3(...(p.at as V3));
  for (const k of ['neck', 'shoulderL', 'shoulderR', 'hipL', 'hipR', 'tailRoot'] as const) {
    p[k] = new Vector3(...(p[k] as V3)).sub(at).applyQuaternion(q).toArray();
  }
}
const POSES = [SIT, STAND, ARCH, REAR, NAP];
POSES.forEach(intoBody);
// Each tail bone's turn kept on the sitting pose's side of the sphere, so blends between poses go the short way.
for (const p of POSES) {
  for (let i = 0; i < TAIL_N * 4; i += 4) {
    const dot = p.tail[i] * SIT.tail[i] + p.tail[i + 1] * SIT.tail[i + 1] + p.tail[i + 2] * SIT.tail[i + 2] + p.tail[i + 3] * SIT.tail[i + 3];
    if (dot < 0) for (let j = 0; j < 4; j++) p.tail[i + j] *= -1;
  }
}
/** out = a + (b - a) t, field by field (out may be a). */
function blend(out: Pose, a: Pose, b: Pose, t: number) {
  const o = out as unknown as Record<string, number | number[]>;
  const x = a as unknown as Record<string, number | number[]>;
  const y = b as unknown as Record<string, number | number[]>;
  for (const k in o) {
    const ov = o[k];
    if (typeof ov === 'number') o[k] = lerp(x[k] as number, y[k] as number, t);
    else {
      const xa = x[k] as number[];
      const ya = y[k] as number[];
      for (let i = 0; i < ov.length; i++) ov[i] = lerp(xa[i], ya[i], t);
    }
  }
}
const clonePose = (p: Pose): Pose => JSON.parse(JSON.stringify(p)) as Pose;

/* ---------------- its motion, from ../gaits/quadruped.css, ./life.css and the shared life ---------------- */

const CSS_EASE_OUT = bezier(0, 0, 0.58, 1);
// Ginger's numbers for the trot (its life.css): each leg's swing either side of upright (front, back), a paw's lift,
// the body's dip, the head's nod, the tail's swing.
const GAIT = { swing: rad(24), swingBack: rad(21), lift: 1.8, bob: 1.1, nod: rad(3), tail: rad(9) };
// quad-trot: planted ahead (+1), pushed back along the ground (-1 at half), lifted and swung through upright (3/4),
// planted ahead again. quad-bob: lowest as each pair plants with the legs spread. quad-nod, quad-tail.
const TROT_SWING: Key[] = [[0, 1, LIN], [0.5, -1, IN], [0.75, 0, CSS_EASE_OUT], [1, 1]];
const TROT_LIFT: Key[] = [[0, 0, LIN], [0.5, 0, IN], [0.75, 1, CSS_EASE_OUT], [1, 0]];
const QUAD_BOB: Key[] = [[0, 1, CSS_EASE_OUT], [0.25, 0, IN], [0.5, 1, CSS_EASE_OUT], [0.75, 0, IN], [1, 1]];
const QUAD_NOD: Key[] = [[0, 1], [0.25, -0.5], [0.5, 1], [0.75, -0.5], [1, 1]];
const QUAD_TAIL: Key[] = [[0, -1], [0.5, 1], [1, -1]];
// Its tail sitting (gn-sway, 5.6 s), its swish (av-tail, 1 s), its lash when cross (gn-lash, 3.2 s), in degrees.
const SWAY: Key[] = [[0, 0], [0.5, -4], [1, 0]];
const SWISH: Key[] = [[0, 0], [0.25, -14], [0.55, 8], [0.8, -3], [1, 0]];
const LASH: Key[] = [[0, 0], [0.06, -8], [0.11, 5], [0.17, -8], [0.24, 0], [1, 0]];
// Its bell: a jingle in a hop or jump (gn-jingle), rung on every beat of the dance (gn-ring), swinging as it trots.
const JINGLE: Key[] = [[0, 0], [0.2, 24], [0.42, -20], [0.62, 12], [0.82, -5], [1, 0]];
const RING: Key[] = [[0, -16], [0.5, 16], [1, -16]];
const BELL_SWING: Key[] = [[0, -9], [0.5, 9], [1, -9]];
// Dozing on its feet (quad-doze with its --quad-doze-head), and walking home asleep (quad-doze-walk).
const DOZE: Key[] = [[0, 9], [0.7, 13], [0.8, 3], [1, 9]];
const DOZE_WALK: Key[] = [[0, 9], [0.25, 5], [0.5, 9], [0.75, 5], [1, 9]];
// Waking, a stretch: drawn up tall and leaning back a little, the left paw raised high (raiseL), for a moment.
const STRETCHING: Key[] = [[0, 0], [0.35, 1], [0.65, 1], [1, 0]];

/* ---------------- its face and fur, drawn as the flat kitten's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 12, y: 7, w: 40, h: 31, px: 16 };
const P2 = (d: string) => new Path2D(d);
const PATHS = {
  blaze: P2(BLAZE),
  cheeks: P2(CHEEK_STRIPES + mirror(CHEEK_STRIPES)),
  brow: P2(BROW_STRIPES),
  happy: P2(HAPPY + mirror(HAPPY)),
  shut: P2(SHUT + mirror(SHUT)),
  glareEye: [P2(GLARE_EYE), P2(mirror(GLARE_EYE))],
  glareBrow: [P2(GLARE_BROW), P2(mirror(GLARE_BROW))],
  glareRim: P2(GLARE_RIM + mirror(GLARE_RIM)),
  nose: P2(NOSE),
  smile: P2(SMILE),
  grinLine: P2(GRIN_LINE),
  grin: P2(GRIN),
  tongue: P2(TONGUE),
  frown: P2(FROWN),
};

function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  const g = GINGER;
  const s = FACE.px;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -FACE.x * s, -FACE.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const radial = (x: number, y: number, r: number, stops: [number, string][]) => {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, c] of stops) grad.addColorStop(at, c);
    return grad;
  };
  const iris = (x: number, y: number, r: number) =>
    radial(x, y, r, [
      [0, g.irisLight],
      [0.5, g.iris],
      [1, g.irisDeep],
    ]);
  const squash = (cx: number, cy: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1 - 0.92 * f.lid);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };

  // The cream blaze down between its eyes into its muzzle, cheeks and chin, its edge soft like fur.
  ctx.save();
  ctx.filter = `blur(${0.22 * s}px)`;
  ctx.fillStyle = radial(28, 22, 20, [
    [0, g.cream],
    [0.7, CREAM],
    [1, g.creamMid],
  ]);
  ctx.fill(PATHS.blaze);
  ctx.restore();
  // Tabby stripes on its brow and cheeks.
  ctx.strokeStyle = g.stripe;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 1.2;
  ctx.stroke(PATHS.brow);
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 1.15;
  ctx.stroke(PATHS.cheeks);
  ctx.globalAlpha = 1;

  if (f.eyes === 'glare') {
    // Cross: each eye cut flat by a lid slanting down to its nose, the pupil narrowed, a heavy brow pressing on it.
    [25.6, 38.4].forEach((cx, i) =>
      squash(cx, 24.6, () => {
        const eye = PATHS.glareEye[i];
        ctx.fillStyle = iris(cx - 0.6, 23.6, 5.6);
        ctx.fill(eye);
        ctx.save();
        ctx.clip(eye);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse(cx + f.px * 0.6, 24.8 + f.py * 0.4, 1.25, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc(i ? 37.3 : 26.7, 25.6, 0.55, 0, Math.PI * 2);
        ctx.fill();
      }),
    );
    PATHS.glareBrow.forEach((b) => {
      ctx.fillStyle = g.brow;
      ctx.fill(b);
    });
    ctx.strokeStyle = g.browRim;
    ctx.lineWidth = 0.55;
    ctx.stroke(PATHS.glareRim);
  } else if (f.eyes === 'open') {
    gingerEyes.forEach((e, i) => {
      const out = i ? 1 : -1; // its outer corner's side
      squash(e.cx, e.cy + e.ry * 0.1, () => {
        const ring = new Path2D();
        ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = g.ring;
        ctx.beginPath();
        ctx.ellipse(e.cx, e.cy, e.rx + 0.45, e.ry + 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = iris(e.cx - 0.2 * e.rx, e.cy - 0.28 * e.ry, 1.5 * e.rx);
        ctx.fill(ring);
        ctx.save();
        ctx.clip(ring);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse(e.cx + f.px, e.cy + f.py, e.pupil!.rx, e.pupil!.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = g.irisDeep;
        ctx.beginPath();
        ctx.ellipse(e.cx, e.cy - e.ry * 1.08, e.rx * 1.2, e.ry * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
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
        // The fine lash over the eye, flicking out at its outer corner.
        ctx.strokeStyle = g.lash;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(e.cx - out * 3.6, e.cy - 2.9);
        ctx.quadraticCurveTo(e.cx, e.cy - 7.3, e.cx + out * 4.3, e.cy - 1.7);
        ctx.lineTo(e.cx + out * 5.5, e.cy - 2.9);
        ctx.stroke();
      });
    });
  } else {
    ctx.strokeStyle = f.eyes === 'happy' ? g.happy : g.shut;
    ctx.lineWidth = f.eyes === 'happy' ? 1.8 : 1.5;
    ctx.stroke(f.eyes === 'happy' ? PATHS.happy : PATHS.shut);
  }

  // Rosy cheeks.
  for (const cx of [19.8, 44.2]) {
    ctx.save();
    ctx.translate(cx, 29.6);
    ctx.scale(2.9 * f.swell, 1.8 * f.swell);
    ctx.globalAlpha = f.blush;
    ctx.fillStyle = radial(0, 0, 1, [
      [0, g.blush],
      [1, 'rgb(255 138 132 / 0)'],
    ]);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Its nose (it also stands out, a little dome over the same outline), and its mouth on its muzzle.
  ctx.fillStyle = radial(31.4, 28.2, 3.2, [
    [0, g.noseLight],
    [0.5, g.nose],
    [1, g.noseDeep],
  ]);
  ctx.fill(PATHS.nose);
  ctx.strokeStyle = g.line;
  if (f.mouth === 'grin') {
    ctx.lineWidth = 0.8;
    ctx.stroke(PATHS.grinLine);
    ctx.save();
    // Shut eyes and a grin: a yawn, the mouth opened wide (./life.css's yawn).
    if (f.eyes === 'shut') {
      ctx.translate(32, 30.3);
      ctx.scale(1.25, 1.5);
      ctx.translate(-32, -30.3);
    }
    ctx.fillStyle = g.mouth;
    ctx.fill(PATHS.grin);
    ctx.fillStyle = g.tongue;
    ctx.fill(PATHS.tongue);
    ctx.restore();
  } else {
    ctx.lineWidth = f.mouth === 'frown' ? 0.9 : 0.8;
    ctx.stroke(f.mouth === 'frown' ? PATHS.frown : PATHS.smile);
  }
}

/** Soft-edged strokes of a tabby stripe: a band across u (0…1) at v, tapering to its ends. */
function band(ctx: CanvasRenderingContext2D, w: number, h: number, u0: number, u1: number, v: (u: number) => number, half: (k: number) => number) {
  const n = 24;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const u = lerp(u0, u1, i / n);
    const k = Math.abs(i / n - 0.5) * 2;
    ctx.lineTo(u * w, (1 - (v(u) + half(k))) * h);
  }
  for (let i = n; i >= 0; i--) {
    const u = lerp(u0, u1, i / n);
    const k = Math.abs(i / n - 0.5) * 2;
    ctx.lineTo(u * w, (1 - (v(u) - half(k))) * h);
  }
  ctx.closePath();
  ctx.fill();
}
function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

/** Its body's fur, round it (u: 0 its belly, ½ its back) and along it (v: 0 its rump, 1 its chest): ginger with a
 *  cream belly widening to its chest, a dark line down its spine and tabby stripes down its back and sides. */
function drawBody(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = FUR;
  ctx.fillRect(0, 0, w, h);
  // The cream belly and chest, its edge a little ragged like fur.
  const creamHalf = (v: number) => keys([[0, 0], [0.14, 0], [0.24, 0.05], [0.45, 0.085], [0.62, 0.1], [0.76, 0.13], [0.88, 0.19], [1, 0.3]], v, LIN);
  ctx.save();
  ctx.filter = 'blur(3px)';
  ctx.fillStyle = CREAM;
  for (const mid of [0, 1]) {
    ctx.beginPath();
    const n = 90;
    for (let i = 0; i <= n; i++) {
      const v = i / n;
      const jag = (i % 2 ? 1 : -1) * 0.006;
      ctx.lineTo((mid - (mid ? 1 : -1) * (creamHalf(v) + jag)) * w, (1 - v) * h);
    }
    ctx.lineTo(mid * w, 0);
    ctx.lineTo(mid * w, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // The blur fades it at the canvas's edges, where its two halves meet down its front: fill them in again there.
  ctx.fillStyle = CREAM;
  for (const mid of [0, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= 90; i++) {
      const v = i / 90;
      ctx.lineTo((mid - (mid ? 1 : -1) * Math.min(0.02, Math.max(0, creamHalf(v) - 0.015))) * w, (1 - v) * h);
    }
    ctx.lineTo(mid * w, 0);
    ctx.closePath();
    ctx.fill();
  }
  // Its stripes: bands from the spine down each side, a touch chevroned, and a darker line along the spine.
  ctx.save();
  ctx.filter = 'blur(1.6px)';
  ctx.fillStyle = GINGER.stripe;
  ctx.globalAlpha = 0.6;
  for (const [v, span, wide] of [
    [0.13, 0.17, 0.02],
    [0.24, 0.24, 0.026],
    [0.36, 0.27, 0.028],
    [0.48, 0.28, 0.028],
    [0.6, 0.27, 0.027],
    [0.71, 0.24, 0.025],
    [0.81, 0.18, 0.02],
  ]) {
    band(
      ctx,
      w,
      h,
      0.5 - span,
      0.5 + span,
      (u) => v + 0.035 * (1 - Math.abs(u - 0.5) / span),
      (k) => wide * (1 - k * k) ** 0.6 + 0.002,
    );
  }
  ctx.globalAlpha = 0.35;
  band(ctx, w, h, 0.485, 0.515, () => 0.5, () => 0.4);
  ctx.restore();
}
/** The fur on the back of its head (sphere uv: u ¼ its face, ¾ its back; v 1 its crown): stripes over its crown and
 *  down the back of its head, leaving its face (the face texture's) clear. */
function drawCrown(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = FUR;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.filter = 'blur(1.5px)';
  ctx.fillStyle = GINGER.stripe;
  ctx.globalAlpha = 0.55;
  for (const [u, v0, v1, wide] of [
    [0.75, 0.56, 0.99, 0.012],
    [0.69, 0.6, 0.98, 0.011],
    [0.81, 0.6, 0.98, 0.011],
    [0.63, 0.66, 0.96, 0.009],
    [0.87, 0.66, 0.96, 0.009],
    [0.22, 0.88, 0.985, 0.008],
    [0.25, 0.87, 0.99, 0.009],
    [0.28, 0.88, 0.985, 0.008],
  ]) {
    ctx.beginPath();
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const half = wide * (1 - (2 * t - 1) ** 2) ** 0.5 + 0.001;
      ctx.lineTo((u - half) * w, (1 - lerp(v0, v1, t)) * h);
    }
    for (let i = n; i >= 0; i--) {
      const t = i / n;
      const half = wide * (1 - (2 * t - 1) ** 2) ** 0.5 + 0.001;
      ctx.lineTo((u + half) * w, (1 - lerp(v0, v1, t)) * h);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
/** Its tail (u round it, v from root to tip): rings down its length and a darker tip, as the flat tail's. */
function drawTail(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = FUR;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.filter = 'blur(2px)';
  ctx.fillStyle = GINGER.stripe;
  ctx.globalAlpha = 0.55;
  for (let k = 1; k <= 8; k++) {
    const v = 0.04 + k * 0.106;
    if (v > 0.9) break;
    ctx.fillRect(0, (1 - v - 0.019) * h, w, 0.038 * h);
  }
  ctx.globalAlpha = 0.8;
  ctx.fillRect(0, 0, w, 0.075 * h);
  ctx.restore();
}
/** Its haunch (sphere uv, its outer side at u 0): curved stripes across its outer side, as the flat haunch's. */
function drawThigh(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = FUR;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.filter = 'blur(1.5px)';
  ctx.fillStyle = GINGER.stripe;
  ctx.globalAlpha = 0.55;
  for (const v of [0.64, 0.5, 0.36]) {
    for (const off of [0, 1]) band(ctx, w, h, off - 0.2, off + 0.2, (u) => v + 0.03 * (1 - Math.abs(u - off) / 0.2), (k) => 0.028 * (1 - k * k) ** 0.6);
  }
  ctx.restore();
}

/* ---------------- shapes ---------------- */

/** Recomputes a grid surface's normals, matching them across its seam and closing its poles, so it shows no line. */
function relight(g: BufferGeometry, rows: number, cols: number) {
  g.computeVertexNormals();
  const n = g.attributes.normal;
  const v = new Vector3();
  for (let j = 0; j < rows; j++) {
    const a = j * cols;
    const b = a + cols - 1;
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  for (const j of [0, rows - 1]) {
    v.set(0, 0, 0);
    for (let i = 0; i < cols; i++) v.add(new Vector3(n.getX(j * cols + i), n.getY(j * cols + i), n.getZ(j * cols + i)));
    v.normalize();
    for (let i = 0; i < cols; i++) n.setXYZ(j * cols + i, v.x, v.y, v.z);
  }
  n.needsUpdate = true;
}

/** The torso: its level shape, and as morph targets its sitting, arched, curled and bristling shapes. */
function bodyGeometry() {
  const shapes = [levelShape, sitShape, archShape, curlShape, puffShape];
  const cols = BODY_SEG + 1;
  const rows = BODY_PROFILE.length;
  const positions = shapes.map(() => new Float32Array(rows * cols * 3));
  const uv = new Float32Array(rows * cols * 2);
  BODY_PROFILE.forEach((p, j) => {
    const y = p.y - BODY_LEN / 2;
    for (let i = 0; i < cols; i++) {
      const th = (i / BODY_SEG) * Math.PI * 2;
      const k = j * cols + i;
      shapes.forEach((sh, m) => positions[m].set(sh(p.x, y, th), k * 3));
      uv[k * 2] = i / BODY_SEG;
      uv[k * 2 + 1] = j / (rows - 1);
    }
  });
  const index: number[] = [];
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < BODY_SEG; i++) {
      const a = j * cols + i;
      index.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
    }
  }
  const shaped = (pos: Float32Array) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    relight(g, rows, cols);
    return g;
  };
  const base = shaped(positions[0]);
  base.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  const morphs = positions.slice(1).map(shaped);
  base.morphAttributes.position = morphs.map((g) => g.attributes.position);
  base.morphAttributes.normal = morphs.map((g) => g.attributes.normal);
  return base;
}

/** The head: a sphere widened low for its fluffy cheeks, its muzzle standing out a little. */
function headGeometry() {
  const W = 72;
  const H = 54;
  const g = new SphereGeometry(1, W, H);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...headPoint(p.getX(i), p.getY(i), p.getZ(i)));
  relight(g, H + 1, W + 1);
  return g;
}

/** A tube along a curve, tapering from r0 to r1. */
function taper(curve: Curve<Vector3>, r0: number, r1: number, segments = 16, radial = 8) {
  const geo = new TubeGeometry(curve, segments, 1, radial);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = Math.floor(i / (radial + 1)) / segments;
    const at = curve.getPointAt(u);
    const r = lerp(r0, r1, u);
    p.setXYZ(i, at.x + (p.getX(i) - at.x) * r, at.y + (p.getY(i) - at.y) * r, at.z + (p.getZ(i) - at.z) * r);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A soft spike of fur, along +y from its root. */
const TUFT = new LatheGeometry(
  new SplineCurve([[0.01, -0.6], [1.5, -0.2], [1.65, 0.9], [1.15, 2.4], [0.55, 3.6], [0.01, 4.5]].map(([r, y]) => new Vector2(r, y))).getPoints(16),
  12,
);

/** A dome over one of the flat face's outlines, rising off the head's surface toward a tip (its nose). */
function dome(d: string, tip: [number, number], height: number, sink = 0.35, rings = 8) {
  const ring = trace(d, 8).map((q) => new Vector2(faceX(q.x), faceY(q.y)));
  let area = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    area += a.x * b.y - b.x * a.y;
  });
  if (area < 0) ring.reverse();
  const mid = ring.reduce((m, q) => m.add(q), new Vector2()).divideScalar(ring.length);
  const top = new Vector2(faceX(tip[0]), faceY(tip[1]));
  const n = ring.length;
  const pos: number[] = [];
  for (let k = 0; k < rings; k++) {
    const a = (k / rings) * (Math.PI / 2);
    const s = Math.cos(a);
    const cx = lerp(mid.x, top.x, 1 - s);
    const cy = lerp(mid.y, top.y, 1 - s);
    for (const q of ring) {
      const x = cx + (q.x - mid.x) * s;
      const y = cy + (q.y - mid.y) * s;
      pos.push(x, y, headZ(x, y) - sink + height * Math.sin(a));
    }
  }
  pos.push(top.x, top.y, headZ(top.x, top.y) - sink + height);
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
  return g;
}

/* ---------------- the model ---------------- */

function buildGinger(faceTexture: Texture, anisotropy: number) {
  const g = GINGER;
  const unit = new SphereGeometry(1, 36, 24);
  const furOf = (map?: Texture) =>
    new MeshPhysicalMaterial({
      color: map ? '#ffffff' : FUR,
      map: map ?? null,
      roughness: 0.82,
      sheen: 0.75,
      sheenRoughness: 0.45,
      sheenColor: '#ffd2a1',
    });
  const bodyTex = canvasTexture(1024, 512, drawBody, anisotropy);
  const fur = furOf();
  const bodyFur = furOf(bodyTex);
  const headFur = furOf(canvasTexture(512, 256, drawCrown, anisotropy));
  const thighFur = furOf(canvasTexture(256, 256, drawThigh, anisotropy));
  const tailFur = furOf(canvasTexture(128, 512, drawTail, anisotropy));
  const cream = new MeshPhysicalMaterial({ color: CREAM, roughness: 0.85, sheen: 0.6, sheenRoughness: 0.5, sheenColor: '#ffffff' });
  const pad = new MeshPhysicalMaterial({ color: '#f9b7c4', roughness: 0.5, clearcoat: 0.25 });
  const inner = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const nose = new MeshPhysicalMaterial({ color: g.nose, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.3 });
  const collarMat = new MeshPhysicalMaterial({ color: g.collar, roughness: 0.42, sheen: 0.5, sheenColor: g.collarLight, clearcoat: 0.35 });
  const gold = new MeshPhysicalMaterial({ color: g.gold, metalness: 0.55, roughness: 0.26, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const goldDeep = new MeshStandardMaterial({ color: g.goldDeep, metalness: 0.4, roughness: 0.4 });
  const whisker = new MeshStandardMaterial({ color: g.whisker, roughness: 0.6 });
  const faceMat = new MeshStandardMaterial({
    map: faceTexture,
    transparent: true,
    depthWrite: false,
    roughness: 0.62,
    emissive: '#ffffff',
    emissiveMap: faceTexture,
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

  // The figure: standing on the ground at its middle. Inside it a group the model turns (side on when cross) and
  // breathes, and in that the torso, which carries everything else.
  const fig = new Group();
  const turn = new Group();
  fig.add(turn);
  const torso = new Group();
  turn.add(torso);
  const body = new Mesh(bodyGeometry(), bodyFur);
  body.morphTargetInfluences = [1, 0, 0, 0];
  torso.add(body);

  /** A group hung from the torso and counter-turned by its tilt each frame, so what is in it is posed in the
   *  figure's frame. */
  const hung = () => {
    const h = new Group();
    torso.add(h);
    return h;
  };

  // Forelegs: cream all the way down, a shoulder that swings and raises, an elbow, a wrist that keeps the paw level
  // (or turns its pink pad to the front when raised), and a round paw with three toes and pads beneath.
  const upperGeo = new CapsuleGeometry(2.85, ARM.a, 6, 16);
  upperGeo.translate(0, -ARM.a / 2, 0);
  const foreGeo = new CapsuleGeometry(2.6, ARM.b, 6, 16);
  foreGeo.translate(0, -ARM.b / 2, 0);
  const pawOn = (parent: Group, at: Vector3, r: [number, number, number], mat: Material, pads: boolean) => {
    const paw = new Group();
    paw.position.copy(at);
    paw.add(ball(mat, 0, 0, 0, ...r));
    for (const k of [-1, 0, 1]) paw.add(ball(mat, k * 1.45 * (r[0] / 3.5), -0.35, r[2] * 0.82 - Math.abs(k) * 0.55, 1.15, 1.05, 1.25));
    if (pads) {
      const under = (x: number, z: number, rx: number, rz: number) => {
        const q = 1 - (x / r[0]) ** 2 - (z / r[2]) ** 2;
        paw.add(ball(pad, x, -r[1] * Math.sqrt(Math.max(0, q)) + 0.12, z, rx, 0.42, rz));
      };
      under(0, -0.4, 1.85, 1.5);
      for (const k of [-1, -0.36, 0.36, 1]) under(k * 1.95, 2.1 - Math.abs(k) * 0.55, 0.72, 0.72);
    }
    parent.add(paw);
    return paw;
  };
  const foreleg = () => {
    const base = hung();
    const arm = new Group();
    base.add(arm);
    arm.add(new Mesh(upperGeo, cream));
    const elbow = new Group();
    elbow.position.y = -ARM.a;
    arm.add(elbow);
    elbow.add(new Mesh(foreGeo, cream));
    const wrist = new Group();
    wrist.position.y = -ARM.b;
    elbow.add(wrist);
    pawOn(wrist, ARM.paw, [3.5, 2.25, 4], cream, true);
    return { base, arm, elbow, wrist };
  };
  const frontL = foreleg();
  const frontR = foreleg();

  // Hind legs: a big striped haunch (posed on its own), the leg from the hip to the hock, a ginger shank with a cream
  // boot, and a cream paw.
  const haunchGeo = new CapsuleGeometry(2.7, LEG.a, 6, 16);
  haunchGeo.translate(0, -LEG.a / 2, 0);
  const shankGeo = new CapsuleGeometry(2.2, LEG.b, 6, 16);
  shankGeo.translate(0, -LEG.b / 2, 0);
  const bootGeo = new CapsuleGeometry(2.32, 3.2, 6, 16);
  bootGeo.translate(0, -LEG.b + 1.9, 0);
  const hindleg = (side: -1 | 1) => {
    const base = hung();
    const swing = new Group(); // the thigh swings with the leg as it trots
    base.add(swing);
    const thigh = new Mesh(unit, thighFur);
    if (side > 0) thigh.rotation.order = 'XZY';
    swing.add(thigh);
    const hip = new Group();
    base.add(hip);
    hip.add(new Mesh(haunchGeo, fur));
    const hock = new Group();
    hock.position.y = -LEG.a;
    hip.add(hock);
    hock.add(new Mesh(shankGeo, fur), new Mesh(bootGeo, cream));
    const ankle = new Group();
    ankle.position.y = -LEG.b;
    hock.add(ankle);
    pawOn(ankle, LEG.paw, [3.2, 2.05, 3.9], cream, true);
    return { base, swing, thigh, hip, hock, ankle };
  };
  const hindL = hindleg(-1);
  const hindR = hindleg(1);

  // Its tail: fluffy and striped, bending on a chain of bones, puffing up like a bottle brush when cross (a morph).
  const tailBase = hung();
  const tailProfile = new SplineCurve(
    [
      [0.01, -1],
      [2.05, -0.4],
      [2.35, 2],
      [2.6, 8],
      [2.75, 15],
      [2.7, 22],
      [2.4, 26.6],
      [1.6, 29.4],
      [0.01, TAIL_LEN],
    ].map(([r, y]) => new Vector2(r, y)),
  ).getSpacedPoints(64);
  const tailGeo = new LatheGeometry(tailProfile, 20);
  {
    const seg = TAIL_LEN / TAIL_N;
    const p = tailGeo.attributes.position;
    const idx: number[] = [];
    const wts: number[] = [];
    const puffed = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const t = Math.min(TAIL_N - 1, Math.max(0, y / seg - 0.5));
      const i0 = Math.floor(t);
      const w = t - i0;
      idx.push(i0, Math.min(TAIL_N - 1, i0 + 1), 0, 0);
      wts.push(1 - w, w, 0, 0);
      const x = p.getX(i);
      const z = p.getZ(i);
      const a = Math.atan2(x, z);
      const u = clamp01(y / TAIL_LEN);
      const k = 1 + smooth(0, 0.2, u) * (0.45 + 0.28 * (0.5 + 0.5 * Math.cos(a * 7 + y * 1.4)) ** 2);
      puffed.set([x * k, y, z * k], i * 3);
    }
    tailGeo.setAttribute('skinIndex', new Uint16BufferAttribute(idx, 4));
    tailGeo.setAttribute('skinWeight', new Float32BufferAttribute(wts, 4));
    const pg = new BufferGeometry();
    pg.setAttribute('position', new Float32BufferAttribute(puffed, 3));
    pg.setIndex(tailGeo.index);
    pg.computeVertexNormals();
    tailGeo.morphAttributes.position = [pg.attributes.position];
    tailGeo.morphAttributes.normal = [pg.attributes.normal];
  }
  const tail = new SkinnedMesh(tailGeo, tailFur);
  tail.frustumCulled = false;
  const bones: Bone[] = [];
  for (let i = 0; i < TAIL_N; i++) {
    const b = new Bone();
    b.position.y = i ? TAIL_LEN / TAIL_N : 0;
    (i ? bones[i - 1] : tail).add(b);
    bones.push(b);
  }
  tail.updateMatrixWorld(true);
  tail.bind(new Skeleton(bones));
  tail.morphTargetInfluences = [0];
  tailBase.add(tail);

  // The neck: where the head turns, its collar and bell.
  const neck = hung();
  const collar = new Group();
  neck.add(collar);
  // It sits round the bottom of its head, tipped down at the front, so only the band under its chin shows (as the
  // flat one), round a throat that fills the neck when its head is up and away from its body.
  const ring = new Mesh(new TorusGeometry(COLLAR_R, 1.05, 12, 64), collarMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = COLLAR_UP;
  collar.add(ring, ball(fur, 0, COLLAR_UP, 0, 6.8, 4.4, 6.8), ball(cream, 0, COLLAR_UP - 0.6, 1.5, 5.4, 3.9, 5.8));
  const bell = new Group(); // hangs from the collar's front, swinging
  bell.position.set(0, COLLAR_UP - 0.45, COLLAR_R + 0.35);
  collar.add(bell);
  {
    const loop = new Mesh(new TorusGeometry(0.62, 0.24, 8, 16), goldDeep);
    loop.position.y = -0.5;
    bell.add(loop);
    bell.add(ball(gold, 0, -2.7, 0, 1.85));
    const slit = new Mesh(new TorusGeometry(1.79, 0.16, 6, 28), goldDeep);
    slit.rotation.x = Math.PI / 2;
    slit.position.y = -3.15;
    bell.add(slit);
    bell.add(ball(goldDeep, 0, -3.95, 1.3, 0.34));
  }

  const headPivot = new Group();
  neck.add(headPivot);
  headPivot.rotation.order = 'YXZ';
  const head = new Group(); // placed above its pivot once its face is pressed on
  headPivot.add(head);
  const skull = new Mesh(headGeometry(), headFur);
  head.add(skull);

  // Its nose: the flat drawing's rounded heart, standing out of its muzzle.
  head.add(new Mesh(dome(NOSE, [31.6, 28.4], 1.05), nose));

  // Fluffy cheeks: the flat drawing's two tufts each side, and a ruff that bristles out round them when cross.
  const tufts: Mesh[] = [];
  const ruffs: Mesh[] = [];
  const tuftAt = (list: Mesh[], gx: number, gy: number, z: number, dir: Vector3, size: number) => {
    const m = new Mesh(TUFT, fur);
    m.position.set(gx - 32, HEAD_MID - gy, z);
    m.quaternion.setFromUnitVectors(Y_AXIS, dir.normalize());
    m.scale.setScalar(size);
    m.userData.size = size;
    head.add(m);
    list.push(m);
  };
  for (const side of [-1, 1]) {
    const gx = (x: number) => 32 + side * (x - 32);
    tuftAt(tufts, gx(16.4), 25.4, 4.6, new Vector3(-side * 1, -0.28, -0.12), 0.95);
    tuftAt(tufts, gx(17.2), 29.2, 4.2, new Vector3(-side * 0.9, -0.55, -0.1), 0.85);
    tuftAt(tufts, gx(15.6), 25.6, -1.4, new Vector3(-side * 1, -0.35, -0.35), 0.9);
    for (const a of [148, 164.6, 181, 197.4, 213.8]) {
      const c = Math.cos(rad(a));
      const s = Math.sin(rad(a));
      tuftAt(ruffs, gx(32 + c * 16.2), 24.4 + s * 11.6, 2.6, new Vector3(side * c, -s, -0.15), 1);
    }
  }

  // Whiskers, from its muzzle out over its cheeks, standing off them.
  for (const side of [-1, 1]) {
    for (const [x0, y0, x1, y1] of WHISKERS) {
      const a = new Vector3(faceX(32 + side * (x0 - 32)), faceY(y0), 0);
      a.z = headZ(a.x, a.y) - 0.25;
      const b = new Vector3(faceX(32 + side * (x1 - 32)) * 1.04, faceY(y1), 0);
      b.z = Math.max(headZ(b.x, b.y), 3) + 1.2;
      const m = a.clone().lerp(b, 0.5);
      m.z = headZ(m.x, m.y) + 1.4;
      head.add(new Mesh(taper(new QuadraticBezierCurve3(a, m, b), 0.3, 0.1, 12, 5), whisker));
    }
  }

  // Big ears: the flat drawing's outline, rounded and cupped, turned out a little and tipped back; pink inside, with
  // cream tufts. Each turns at the middle of its base to perk, flick and lay back.
  const earOf = (side: -1 | 1) => {
    const sx = (x: number) => (side < 0 ? x : 64 - x);
    const base = new Vector2(sx(22.4), 16.2);
    const tip = new Vector2(sx(18.6), 3.3);
    const local = (q: Vector2) => new Vector2(q.x - base.x, base.y - q.y);
    const axis = local(tip).normalize();
    const cup = (x: number, y: number) => 0.045 * (axis.x * y - axis.y * x) ** 2;
    const pivot = new Group();
    pivot.position.set(base.x - 32, HEAD_MID - base.y, 1.6);
    pivot.rotation.order = 'YXZ';
    pivot.rotation.set(-0.22, side * 0.38, 0);
    const flex = new Group();
    flex.rotation.order = 'ZXY';
    pivot.add(flex);
    const outline = resample(trace(side < 0 ? EAR : mirror(EAR), 10).map(local), 56);
    flex.add(new Mesh(rings(outline, cup, 8, 1.5, 0.42), fur));
    const inside = rings(resample(trace(side < 0 ? EAR_IN : mirror(EAR_IN), 10).map(local), 44), (x, y) => 0.83 + cup(x, y), 7);
    {
      const p = inside.attributes.position;
      const colors: number[] = [];
      const light = new Color(g.earLight);
      const deep = new Color(g.earDeep);
      for (let i = 0; i < p.count; i++) {
        const c = deep.clone().lerp(light, clamp01(p.getY(i) / 9));
        colors.push(c.r, c.g, c.b);
      }
      inside.setAttribute('color', new Float32BufferAttribute(colors, 3));
    }
    flex.add(new Mesh(inside, inner));
    for (const t of EAR_TUFTS) {
      const pts = t.map(([x, y], i) => {
        const q = local(new Vector2(sx(x), y));
        return new Vector3(q.x, q.y, 0.95 + cup(q.x, q.y) + i * 0.35);
      });
      flex.add(new Mesh(taper(new QuadraticBezierCurve3(pts[0], pts[1], pts[2]), 0.42, 0.06, 10, 6), cream));
    }
    head.add(pivot);
    return { pivot, flex };
  };
  const earL = earOf(-1);
  const earR = earOf(1);

  // The face, pressed onto the head from the front, as the flat drawing lays it out.
  head.updateMatrixWorld(true);
  const projector = new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2), 12);
  const size = new Vector3(FACE.w * FACE_SCALE, FACE.h * FACE_SCALE, 24);
  head.add(new Mesh(new DecalGeometry(skull, projector, new Euler(), size), faceMat));
  head.position.set(0, 5, 2);

  // Napping: a bubble that grows from its nose, off to its right as the flat one's.
  const bubble = new Group();
  bubble.position.set(faceX(34), faceY(28.6), headZ(faceX(34), faceY(28.6)) + 0.6);
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(2.6, -0.4, 1.4);
  film.scale.setScalar(5.6);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);

  return { fig, turn, torso, body, frontL, frontR, hindL, hindR, tailBase, tail, bones, neck, collar, bell, headPivot, head, earL, earR, tufts, ruffs, bubble };
}

/* ---------------- its life ---------------- */

export const model: ModelFactory = ({ anisotropy }) => {
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = FACE.w * FACE.px;
  faceCanvas.height = FACE.h * FACE.px;
  const faceCtx = faceCanvas.getContext('2d')!;
  const faceTexture = new CanvasTexture(faceCanvas);
  faceTexture.colorSpace = SRGBColorSpace;
  faceTexture.anisotropy = anisotropy;
  const p = buildGinger(faceTexture, anisotropy);

  const P = clonePose(SIT);
  const qTilt = new Quaternion();
  const qBack = new Quaternion();
  const qa = new Quaternion();
  const qb = new Quaternion();
  const tq = Array.from({ length: TAIL_N }, () => new Quaternion());
  const prev = new Quaternion();
  const lift = new Vector3();
  const gaze = new Euler(0, 0, 0, 'YXZ');
  let walkAmt = 0;
  let doze = 0;
  let lastArch = 0;

  /** Puts a point of the figure's frame (a lift, a nudge) into the torso's space. */
  const nudge = (out: Vector3, x: number, y: number, z: number) => out.set(x, y, z).applyQuaternion(qBack);

  const model: Model = {
    root: p.fig,
    bubble: p.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [16 + i * 4.4, 49.6 + i * 5, 6]), size: [4.4, 5.2, 6], nap: [-11, -21, 10] },
      notes: { at: [0, 1].map((i) => [20.4 + i * 5, 47.4 + i * 5.8, 6]), size: [6, 5.4] },
      shadow: { w: 35, d: 8, z: 2, napGrow: [0.32, 0.9], napZ: 1 },
      turn: { walk: 1.3, nap: NAP_TURN, yaw: 0.38, pitch: 0.2, stand: 0.9 },
    },
    drawFace(f: Face) {
      drawFace(faceCtx, f);
      faceTexture.needsUpdate = true;
    },
    apply(f) {
      const { lie, dt, motion, t } = f;
      const g = f.gait;
      walkAmt = approach(walkAmt, f.walking ? 1 : 0, dt, 0.1);

      // Which poses, and how far: on four legs standing (or arched when cross, unless walking home), up on its hind
      // legs in the dance, curled up asleep.
      const arch = f.crossed * (1 - walkAmt) * (1 - lie);
      lastArch = arch;
      const four = Math.max(f.stand, arch);
      const dancing = f.dance >= 0;
      const rear = dancing ? f.up : 0;
      blend(P, SIT, STAND, four);
      blend(P, P, ARCH, arch);
      blend(P, P, REAR, rear);
      blend(P, P, NAP, lie);

      // The trot, and which side is near (the near side is -x walking right, as the flat figure faces right).
      const trot = walkAmt * four;
      const nearX = -f.dir;
      const bob = -GAIT.bob * keys(QUAD_BOB, g, LIN) * trot;
      // In the dance it bobs above its standing height on the up beats (its legs bend on the down beats, as the pose
      // blends back toward sitting).
      const danceLift = dancing ? Math.max(0, f.rise - 1) * 8.5 : 0;
      // Waking, a stretch: up tall, leaning back.
      const stretch = f.stretch >= 0 ? keys(STRETCHING, f.stretch, IN_OUT) : 0;

      // Cross it turns side on the way it was facing (the flat figure stays side on), within the model.
      const innerTurn = arch * (f.dir * 1.3 - f.facing);
      p.turn.rotation.y = innerTurn;
      p.turn.scale.set(f.bx, f.by, f.bx);

      // The torso: its pose's place and tilt, the shudder of a cross stamp along its length, swaying as it hums or
      // dances (about the ground, as the flat torso turns).
      const roll = -rad(f.sway) * (1 - four) * (1 - lie);
      p.torso.position.set(P.at[0], P.at[1] + bob + danceLift + stretch * 0.7, P.at[2] + f.shake);
      if (roll) p.torso.position.applyAxisAngle(Z_AXIS, roll);
      qTilt.setFromAxisAngle(X_AXIS, P.tilt - stretch * 0.1);
      p.torso.quaternion.setFromAxisAngle(Z_AXIS, roll).multiply(qTilt);
      qBack.copy(qTilt).invert();
      const morphs = p.body.morphTargetInfluences!;
      morphs[0] = P.sit;
      morphs[1] = P.arch;
      morphs[2] = P.curl;
      morphs[3] = f.crossed;

      // The head: its pose's place and turn, toward the viewer on four legs (as the flat side head is turned three
      // quarters to us), toward the pointer, tipped to wonder, nodding as it trots, drooping as it dozes on its feet,
      // bobbing in the dance.
      doze = approach(doze, f.asleep && !f.lying ? 1 : 0, dt, 0.25);
      const asleepFor = f.age('is-asleep');
      const dozeDeg = !motion ? 9 : f.walking ? keys(DOZE_WALK, g, IN_OUT) : keys(DOZE, asleepFor >= 0 ? (asleepFor % 3.6) / 3.6 : 0, IN_OUT);
      const nod = GAIT.nod * keys(QUAD_NOD, g, IN_OUT) * trot;
      const toViewer = -(f.facing + innerTurn) * 0.62 * four * (1 - lie);
      p.neck.position.fromArray(P.neck);
      p.neck.quaternion.copy(qBack);
      p.headPivot.position.fromArray(P.head);
      gaze.set(
        P.headPitch + f.pitch + nod + rad(dozeDeg) * doze - stretch * 0.12,
        P.headYaw + toViewer + f.yaw * (1 - lie),
        P.headRoll + f.roll - rad(f.headRoll),
        'YXZ',
      );
      p.headPivot.rotation.copy(gaze);
      p.head.scale.setScalar(P.headScale);
      // Ears: perked, flicked, laid back when cross.
      const laid = f.crossed;
      [p.earL, p.earR].forEach((ear, i) => {
        const side = i ? 1 : -1;
        const flick = i ? f.flickR : f.flickL;
        ear.flex.rotation.z = -side * (rad(flick) + laid * rad(30) - rad(6) * f.perk);
        ear.flex.rotation.x = -laid * 0.75 + 0.06 * f.perk;
        ear.flex.scale.y = 1 - 0.18 * laid;
      });
      // Cheek tufts fluff up and the ruff bristles out when cross.
      p.tufts.forEach((m) => m.scale.setScalar(m.userData.size * (1 + 0.35 * f.crossed)));
      p.ruffs.forEach((m) => {
        m.visible = f.crossed > 0.02;
        m.scale.setScalar(Math.max(1e-3, f.crossed));
      });

      // The collar, and its bell: hanging from the front, jingling in a hop or a jump, rung on the dance's beats,
      // swinging as it trots.
      p.collar.quaternion.setFromAxisAngle(Y_AXIS, P.collarYaw).multiply(qa.setFromAxisAngle(X_AXIS, P.collar));
      let bellSide = 0;
      let bellFore = 0;
      const hopJ = f.once('is-hop', 0.56);
      if (hopJ >= 0) bellSide -= rad(keys(JINGLE, hopJ, CSS_EASE_OUT));
      if (f.jump >= 0) bellSide -= rad(keys(JINGLE, f.once('is-happy', 0.78), CSS_EASE_OUT));
      if (dancing) bellSide -= rad(keys(RING, (f.age('is-dance') % 0.4) / 0.4, IN_OUT));
      bellFore += rad(keys(BELL_SWING, g, IN_OUT)) * trot;
      p.bell.rotation.set(-P.collar + bellFore, 0, bellSide);

      // Forelegs: straight down sitting and standing, swinging in the trot (the paw lifting and the forearm folding
      // back as it swings through), stamping when cross (the near one), raised to wave, cheer, stretch and dance
      // (both in the jump and the dance) with the pink pad turned to the front, folded under its chin to nap.
      const raiseScale = dancing ? 1 : f.stretch >= 0 ? 1.2 : 1.3;
      const bothUp = dancing || f.jump >= 0;
      [p.frontL, p.frontR].forEach((leg, i) => {
        const side = i ? 1 : -1;
        const near = side === nearX;
        const ph = near ? g : (g + 0.5) % 1;
        const swing = GAIT.swing * keys(TROT_SWING, ph, LIN) * trot;
        const up = GAIT.lift * keys(TROT_LIFT, ph, LIN) * trot;
        const stamp = near && !f.walking ? f.stomp * arch : 0;
        const raise = rad((i === 0 || bothUp ? f.raiseL : 0) * raiseScale) * (1 - 0.7 * four) * (1 - lie);
        const padT = smooth(0.6, 1.8, raise);
        leg.base.position.fromArray(i ? P.shoulderR : P.shoulderL).add(nudge(lift, 0, up * 0.35 + stamp * 3.4 - stretch * 0.7, 0));
        leg.base.quaternion.copy(qBack);
        const upper = P.upper + swing + stamp * rad(14) + padT * 0.32;
        qa.setFromAxisAngle(Y_AXIS, P.frontYaw + side * P.frontSplay);
        qa.multiply(qb.setFromAxisAngle(Z_AXIS, side * (P.frontOut + raise)));
        qa.multiply(qb.setFromAxisAngle(X_AXIS, -upper));
        qa.multiply(qb.setFromAxisAngle(Y_AXIS, side * Math.PI * padT));
        leg.arm.quaternion.copy(qa);
        // (the paw lifts mostly by the forearm folding back: the shoulder lifted far would show through its chest)
        const fore = lerp(P.fore + swing - (up / GAIT.lift) * 0.95 * trot, upper, padT);
        leg.elbow.rotation.set(-(fore - upper), 0, 0);
        leg.wrist.rotation.set(lerp(-(P.paw - fore), Math.PI / 2, padT), 0, 0);
      });

      // Hind legs: folded sitting, straight under it standing, swinging in the trot (the hock flexing as the paw lifts
      // through), crouched to dance and kicking out on the beats, tucked up in the jump, tucked in to nap.
      [p.hindL, p.hindR].forEach((leg, i) => {
        const side = i ? 1 : -1;
        const near = side === nearX;
        const ph = near ? (g + 0.5) % 1 : g;
        const swing = GAIT.swingBack * keys(TROT_SWING, ph, LIN) * trot;
        const up = GAIT.lift * keys(TROT_LIFT, ph, LIN) * trot;
        const kick = rad(i ? f.kickR : f.kickL) * rear;
        leg.base.position.fromArray(i ? P.hipR : P.hipL).add(nudge(lift, 0, up + f.tuck * 1.5 * (1 - four) - stretch * 0.7, 0));
        leg.base.quaternion.copy(qBack);
        leg.swing.rotation.set(-swing, 0, -kick);
        const th = i ? P.thighR : P.thighL;
        leg.thigh.position.fromArray(th);
        leg.thigh.scale.set(P.thighScale[0], P.thighScale[1] * (1 - 0.12 * f.tuck), P.thighScale[2]);
        leg.thigh.rotation.set(-P.thighPitch, side > 0 ? Math.PI : 0, side * P.thighRoll);
        qa.setFromAxisAngle(Y_AXIS, P.hindYaw + side * P.hindSplay);
        qa.multiply(qb.setFromAxisAngle(Z_AXIS, side * P.hindOut - kick));
        qa.multiply(qb.setFromAxisAngle(X_AXIS, -(P.haunch + swing)));
        leg.hip.quaternion.copy(qa);
        const shank = P.shank + swing - (up / GAIT.lift) * 0.55 * trot;
        leg.hock.rotation.set(-(shank - (P.haunch + swing)), 0, 0);
        leg.ankle.rotation.set(-(P.hpaw - shank) + (up / GAIT.lift) * 0.4 * trot, 0, 0);
      });

      // The tail: its pose's curve, swaying slowly as it sits, swishing when an ear flicks or it jumps, swinging as it
      // stands and trots, lashing when cross, its tip twitching in a dream; puffed up when cross.
      for (let i = 0; i < TAIL_N; i++) tq[i].fromArray(P.tail, i * 4).normalize();
      let side = 0; // degrees in the front view (the flat drawing's, + clockwise)
      let fore = 0; // degrees in the side view (the flat side figure's, + clockwise facing right)
      const sitting = (1 - four) * (1 - lie) * (1 - rear);
      if (motion && !f.asleep && !f.angry) side += keys(SWAY, (t % 5.6) / 5.6, IN_OUT) * sitting * (1 - f.stand);
      const swish = Math.max(f.once('is-twitch-right', 1), f.jump >= 0 ? f.once('is-happy', 1) : -1);
      if (swish >= 0) {
        const d = keys(SWISH, swish, IN_OUT);
        side += d * (1 - four);
        fore += d * four;
      }
      if (motion) fore += 9 * keys(QUAD_TAIL, (t % 2.4) / 2.4, IN_OUT) * f.stand * (1 - walkAmt) * (1 - arch);
      fore += (GAIT.tail * 180) / Math.PI * keys(QUAD_TAIL, g, IN_OUT) * trot;
      if (motion && arch > 0) fore += keys(LASH, (Math.max(0, f.age('is-angry')) % 3.2) / 3.2, IN_OUT) * arch;
      for (let i = 0; i < TAIL_N; i++) {
        const w = 0.5 + (0.5 * i) / (TAIL_N - 1);
        qa.setFromAxisAngle(Z_AXIS, -rad(side) * w).multiply(qb.setFromAxisAngle(X_AXIS, rad(fore) * w));
        if (i >= TAIL_N - 3 && f.dream) qa.multiply(qb.setFromAxisAngle(Y_AXIS, rad(f.dream) * 1.6));
        tq[i].premultiply(qa);
      }
      p.tailBase.position.fromArray(P.tailRoot);
      p.tailBase.quaternion.copy(qBack);
      p.tailBase.scale.setScalar(lerp(1, NAP_TAIL, lie));
      prev.identity();
      p.bones.forEach((b, i) => {
        b.quaternion.copy(prev).invert().multiply(tq[i]);
        prev.copy(tq[i]);
      });
      p.tail.morphTargetInfluences![0] = f.crossed;
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return {
        arch: r(lastArch),
        walk: r(walkAmt),
        tilt: r(P.tilt),
        headYaw: r(p.headPivot.rotation.y),
        frontL: r(p.frontL.arm.rotation.x),
      };
    },
  };
  return model;
};
