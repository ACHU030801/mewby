/**
 * Orange, the orange tabby, in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * Built here from rounded shapes, with no files, after the user's own picture: a slender, long-limbed adult cat in the
 * picture's anime painting, warm orange fur with a soft golden sheen, rust-red tabby stripes (broken dashes down its
 * flanks, bands across its legs, lines on its brow and cheeks and down the back of its head, rings down its long thin
 * tail to a dark brown tip), a cream muzzle, lower cheeks, chin, throat and chest running into a long cream belly, big
 * upright ears set a little outward with pink insides, fluffy cream tufts and fine hairs at their tips, a small pink
 * nose standing out of its muzzle, and long thin white whiskers. Its fur is painted into textures point by point (each
 * part's own map, worked out from where each texel lies on it), so the stripes and the cream run on unbroken round
 * every side. Its face is drawn into a texture and pressed onto the head: large amber-gold eyes with dark pupils, two
 * glints and a heavy dark liner flicking out at each outer corner, the picture's open grin (dark red inside, a pink
 * tongue, two small white fangs), a small closed cat smile at rest, happy, shut and cross eyes, the yawn, the frown and
 * the blush. Units are the flat drawing's 64-unit grid: x across from its middle, y up from the ground under it, z
 * toward the viewer.
 *
 * Its sizes, colours (ORANGE) and face (orangeEyes and the paths) are the flat drawing's (./art.tsx), unit for unit, so
 * at rest it sits where the flat cat sits: its head's middle 21.4 down the grid, its ear tips at 3.3.
 *
 * It is built as the other four-legged models are (the fox's plan): one rigid torso (its spine along local +y, belly
 * along +z) posed from a table per pose and blended each frame: sitting up tall facing us (the torso morphed into the
 * flat drawing's pear), standing on all fours, arched cross on four stiff legs side on (an arch morph, its fur up, its
 * tail puffed straight up), up on its hind legs to dance, the picture's leap for a jump, curled up to nap. The neck and
 * legs hang from points of the torso, turned back so their angles are written in the figure's own axes (0 = straight
 * down, + forward). Walking, it trots on ../gaits/quadruped.css's keys: the near front and far back legs together, the
 * other pair half a cycle behind, the body bobbing, the head nodding, its tail up and swaying. The tail is a chain of
 * bones laid along one curve per pose.
 */
import {
  Bone,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  Euler,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  QuadraticBezierCurve3,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  SplineCurve,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TubeGeometry,
  Uint16BufferAttribute,
  Vector2,
  Vector3,
  type Curve,
  type Material,
  type Texture,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { bubbleTexture, type Face, type Model, type ModelFactory } from '../3d/kit';
import { BEATS_DOWN, BEATS_UP, CHEER, IN, IN_OUT, JUMP_Y, LIN, OUT, approach, bezier, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { ORANGE, orangeEyes } from './art';

type V3 = [number, number, number];
type RGB = [number, number, number];

/* ---------------- its colours: the flat drawing's (./art.tsx), sampled from the picture ---------------- */

const O = ORANGE;

/* ---------------- painting, texel by texel ---------------- */

const rgb = (hex: string): RGB => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const FUR = rgb(O.fur);
const FUR_LIGHT = rgb(O.light);
const FUR_DEEP = rgb(O.deep);
const STRIPE = rgb(O.stripe);
const CREAM = rgb(O.cream);
const CREAM_MID = rgb(O.creamMid);
const TIP = rgb(O.tip);
const put = (out: RGB, c: RGB) => {
  out[0] = c[0];
  out[1] = c[1];
  out[2] = c[2];
};
const mix = (out: RGB, c: RGB, t: number) => {
  if (t <= 0) return;
  const k = Math.min(1, t);
  out[0] += (c[0] - out[0]) * k;
  out[1] += (c[1] - out[1]) * k;
  out[2] += (c[2] - out[2]) * k;
};

/** A value in 0…1 that varies smoothly (value noise); `period` makes it wrap round in x. */
function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
function noise(x: number, y: number, period = 0) {
  let x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  let x1 = x0 + 1;
  if (period) {
    x0 = ((x0 % period) + period) % period;
    x1 = ((x1 % period) + period) % period;
  }
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash(x0, y0), hash(x1, y0), u), lerp(hash(x0, y0 + 1), hash(x1, y0 + 1), u), v);
}

/** A texture painted point by point: fn(u, v) gives each texel's colour (sRGB, 0…255), v up from the bottom. */
function painted(w: number, h: number, fn: (u: number, v: number, out: RGB) => void, anisotropy: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const out: RGB = [0, 0, 0];
  for (let j = 0; j < h; j++) {
    const v = 1 - (j + 0.5) / h;
    for (let i = 0; i < w; i++) {
      fn((i + 0.5) / w, v, out);
      const k = (j * w + i) * 4;
      d[k] = out[0];
      d[k + 1] = out[1];
      d[k + 2] = out[2];
      d[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

/**
 * A row of tabby stripes across a part: s runs along it (units), one stripe every `period`, `half` wide each side of
 * its middle; broken into dashes where the noise falls low (`gap` 0 keeps them whole). Returns how much stripe, 0…1.
 */
function stripeAt(s: number, period: number, half: number, breakAt: number, seed: number, across: number, wrap = 0) {
  const k = Math.round(s / period);
  const dist = Math.abs(s - k * period);
  const w = half * (0.72 + 0.56 * noise(across * 1.3 + k * 3.7, k * 1.9 + seed, wrap ? wrap * 1.3 : 0));
  let a = 1 - smooth(w - 0.22, w + 0.22, dist);
  if (breakAt > 0) a *= smooth(breakAt - 0.07, breakAt + 0.07, noise(across + k * 5.3, k * 2.3 + seed, wrap));
  return a;
}

/* ---------------- where things are ---------------- */

/** The grid row of its head's middle as it sits (the flat drawing's: its world centre is 61.6 - HEAD_MID up). */
const HEAD_MID = 21.4;
// The face sits in front of the head's middle, nearer the camera, so it is pressed on a touch smaller and higher to come
// out at its place on the grid through the camera's perspective.
const FACE_SCALE = 0.95;
const FACE_DROP = 0.43;
const faceX = (gx: number) => (gx - 32) * FACE_SCALE;
const faceY = (gy: number) => (HEAD_MID - gy) * FACE_SCALE + FACE_DROP;
const gridX = (x: number) => x / FACE_SCALE + 32;
const gridY = (y: number) => HEAD_MID - (y - FACE_DROP) / FACE_SCALE;

/** The skull, as the flat head: a ball a little square at the brow and full at the cheeks, with whisker pads, a chin and
 *  the bridge of its nose standing out. */
const SK = { x: 12.1, top: 10.4, bottom: 10.4, z: 10.6 };
const widen = (uy: number) => (uy > 0 ? 1 + 0.16 * uy * uy : 1 + 0.1 * uy * uy + 0.07 * Math.exp(-(((uy + 0.4) / 0.28) ** 2)));
function muzzle(x: number, y: number) {
  const gx = gridX(x);
  const gy = gridY(y);
  const lobe = (cx: number, cy: number, rx: number, ry: number, h: number) => h * Math.exp(-(((gx - cx) / rx) ** 2 + ((gy - cy) / ry) ** 2));
  return lobe(29.7, 25.3, 2.6, 1.9, 1.25) + lobe(34.3, 25.3, 2.6, 1.9, 1.25) + lobe(32, 28.5, 2.5, 1.5, 0.6) + lobe(32, 22.4, 1.6, 2, 0.5);
}
/** A point of the unit ball moved onto its head. */
function headPoint(ux: number, uy: number, uz: number): V3 {
  const y = uy * (uy > 0 ? SK.top : SK.bottom);
  const x = ux * SK.x * widen(uy);
  return [x, y, uz * SK.z * (uz > 0 ? 1 : 0.96) + (uz > 0 ? muzzle(x, y) * smooth(0.3, 0.85, uz) : 0)];
}
/** How far forward its head's front is at a point of its face (head units). */
function skullZ(x: number, y: number) {
  const uy = y / (y > 0 ? SK.top : SK.bottom);
  if (Math.abs(uy) >= 1) return 0;
  const ux = x / (SK.x * widen(uy));
  const q = 1 - ux * ux - uy * uy;
  return q > 0 ? headPoint(ux, uy, Math.sqrt(q))[2] : 0;
}

/** Its nose's middle on the grid. */
const NOSE_Y = 23.9;

/** The edge of the cream on its face (the flat CREAM: from the bridge of its nose out and down under its eyes to its
 *  cheeks), as [distance out from the middle, grid row]. */
const CREAM_EDGE: [number, number][] = [[0, 21.4], [1.2, 21.9], [2.2, 22.7], [3, 23.4], [4.6, 24.3], [7.6, 24.6], [10.4, 25.2], [12.2, 25.9], [14.4, 27.6], [18, 30.4]];
function creamFace(gx: number, gy: number) {
  const dx = Math.abs(gx - 32);
  let edge = CREAM_EDGE[CREAM_EDGE.length - 1][1];
  for (let i = 1; i < CREAM_EDGE.length; i++) {
    const [x1, y1] = CREAM_EDGE[i];
    if (dx <= x1) {
      const [x0, y0] = CREAM_EDGE[i - 1];
      edge = lerp(y0, y1, (dx - x0) / (x1 - x0));
      break;
    }
  }
  const ragged = 0.36 * (noise(gx * 2.3, gy * 2.3) - 0.5) + 0.1 * Math.sin(gx * 9 + gy * 2);
  return smooth(edge - 0.1, edge + 0.1, gy + ragged);
}
/** The short tabby marks on its brow (the flat BROW_STRIPES), as segments on the grid. */
const BROW_MARKS: [number, number, number, number][] = [
  [29, 12.3, 29.9, 14.5],
  [31.2, 11.6, 31.5, 14],
  [32.8, 11.6, 32.5, 14],
  [35, 12.3, 34.1, 14.5],
  [26.2, 12.9, 27.2, 14.3],
  [37.8, 12.9, 36.8, 14.3],
];
function browMark(gx: number, gy: number) {
  let best = 0;
  for (const [x0, y0, x1, y1] of BROW_MARKS) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const t = clamp01(((gx - x0) * dx + (gy - y0) * dy) / (dx * dx + dy * dy));
    const d = Math.hypot(gx - x0 - t * dx, gy - y0 - t * dy);
    const w = 0.46 * (0.55 + 0.45 * Math.sin(Math.PI * (0.15 + 0.7 * t)));
    best = Math.max(best, 1 - smooth(w - 0.12, w + 0.12, d));
  }
  return best;
}

/** The torso: its length along the spine and its outline turned round it ([radius, height from the rump]). */
const BODY_LEN = 30.6;
const BODY_HALF = BODY_LEN / 2;
const BODY_PROFILE: [number, number][] = [
  [0.01, 0],
  [3.4, 0.5],
  [5.5, 1.9],
  [6.5, 4.4],
  [6.8, 7.6],
  [6.6, 12],
  [6.5, 15.5],
  [6.9, 19.5],
  [7.3, 23.2],
  [7, 26.4],
  [5.4, 29],
  [2.6, 30.2],
  [0.01, BODY_LEN],
];
/** Cross, the torso bows up into an arch about a circle this big (the spine's ends drawn down toward its belly). */
const ARCH_R = 12;
function archBend(x: number, y: number, z: number, out: Vector3) {
  const phi = y / ARCH_R;
  return out.set(x, (ARCH_R - z) * Math.sin(phi), ARCH_R * (1 - Math.cos(phi)) + z * Math.cos(phi));
}
/** A point of the torso (its own space) with it arched so far. */
function torsoAt(at: Vector3, arch: number, out = new Vector3()) {
  if (arch <= 0) return out.copy(at);
  archBend(at.x, at.y, at.z, out);
  return out.lerp(at, 1 - arch);
}
// The torso's own points (spine along +y, belly along +z): the neck, the shoulders and hips (x out, up the spine, out to
// the belly per pose), the tail's root.
const NECK_AT = new Vector3(0, 12.8, 0.8);
const SHOULDER_X = 3.9;
const HIP_X = 5.4;
const TAIL_AT = new Vector3(0, -14.4, -3.2);
/** Legs: upper foreleg and forearm; thigh, shank and hind foot. A paw's sole lies this far below its wrist or ankle. */
const ARM = { a: 11.4, b: 11 };
const LEG = { c: 10, d: 9.6, e: 7.2 };
const WRIST_UP = 2.4;
const ANKLE_UP = 2.05;
/** The haunch's radii: a big round thigh as it sits (the flat seat's), slimmer on all fours. */
const HAUNCH: V3 = [4.7, 6.9, 6.5];

/** Two segments from a joint to a point dz ahead and dy below it, the middle joint bent ahead (1) or back (-1): each
 *  segment's angle from straight down, + ahead. */
function reach(dz: number, dy: number, l1: number, l2: number, bend: 1 | -1): [number, number] {
  const d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, Math.hypot(dz, dy)));
  const base = Math.atan2(dz, dy);
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const a1 = base + bend * a;
  const a2 = Math.atan2(dz - l1 * Math.sin(a1), dy - l1 * Math.cos(a1));
  return [a1, a2];
}

/* ---------------- its poses ---------------- */

interface Pose {
  /** The torso's centre in the figure (up from the ground, forward) and its tilt from upright (level at π/2). */
  c: [number, number];
  tilt: number;
  /** The torso's shape: how far into its sitting pear (wider low down) and how far arched (cross). */
  sit: number;
  arch: number;
  /** The head's centre from the neck joint, in the figure's axes (across, up, forward), and its size. */
  neck: [number, number, number];
  head: number;
  /** Where the shoulders and hips sit on the torso: up its spine, out to its front. */
  shoulder: [number, number];
  hip: [number, number];
  /** Forelegs: upper and forearm forward from straight down, and how far they splay (radians). */
  front: [number, number, number];
  /** Hind legs: thigh, shank and foot forward from straight down, and the splay. */
  hind: [number, number, number, number];
  /** How big its haunches are (1 sitting). */
  haunch: number;
}
/** A point of the torso, in the figure, with the torso posed (and arched) so. */
function onTorso(pose: { c: [number, number]; tilt: number; arch: number }, at: Vector3, out = new Vector3()) {
  const p = torsoAt(at, pose.arch, out);
  const c = Math.cos(pose.tilt);
  const s = Math.sin(pose.tilt);
  return out.set(p.x, pose.c[0] + p.y * c - p.z * s, pose.c[1] + p.y * s + p.z * c);
}
/** A pose whose legs reach the ground: each foreleg's wrist and each hind ankle put where they are asked to be (up from
 *  the ground, forward), the hind foot at its angle. */
function standOn(p: Omit<Pose, 'front' | 'hind'>, wrist: [number, number], ankle: [number, number, number], splay: [number, number]): Pose {
  const sh = onTorso(p, new Vector3(SHOULDER_X, p.shoulder[0], p.shoulder[1]));
  const hp = onTorso(p, new Vector3(HIP_X, p.hip[0], p.hip[1]));
  const [upper, fore] = reach(wrist[1] - sh.z, sh.y - wrist[0], ARM.a, ARM.b, -1);
  const foot = ankle[2];
  const hockY = ankle[0] + LEG.e * Math.cos(foot);
  const hockZ = ankle[1] - LEG.e * Math.sin(foot);
  const [thigh, shank] = reach(hockZ - hp.z, hp.y - hockY, LEG.c, LEG.d, 1);
  return { ...p, front: [upper, fore, splay[0]], hind: [thigh, shank, foot, splay[1]] };
}

// Sitting up tall facing us, as the flat drawing sits: its spine leaning a little forward, its head low on its chest,
// its long forelegs straight down close together before its cream bib, the haunches round at its sides with the hind
// paws flat beside its forepaws.
const SIT = standOn(
  { c: [17.2, -1.8], tilt: 0.34, sit: 1, arch: 0, neck: [0, 11.2, 0.4], head: 1, shoulder: [7.6, 5.8], hip: [-9.2, -0.6], haunch: 1 },
  [WRIST_UP, 6.8],
  [ANKLE_UP, 4.8, 1.6],
  [0, 0.32],
);
// On all four legs, level, its long neck up and its head held high.
const STAND = standOn(
  { c: [26, 0.4], tilt: Math.PI / 2, sit: 0, arch: 0, neck: [0, 14.6, 6.8], head: 0.96, shoulder: [9.8, 2.1], hip: [-10.2, 1.4], haunch: 0.72 },
  [WRIST_UP, 10.9],
  [ANKLE_UP, -8.4, 0.12],
  [0.03, 0.04],
);
// Cross (the flat drawing's): side on, on four stiff legs drawn in under it, its back arched high, its head ducked
// low before its chest (and turned to us).
const ARCH = (() => {
  const base = { c: [30.8, -0.6] as [number, number], tilt: Math.PI / 2, sit: 0, arch: 1, head: 0.96, shoulder: [9.8, 3.6] as [number, number], hip: [-10.2, 3] as [number, number], haunch: 0.74 };
  const sh = onTorso(base, new Vector3(SHOULDER_X, base.shoulder[0], base.shoulder[1]));
  const hp = onTorso(base, new Vector3(HIP_X, base.hip[0], base.hip[1]));
  const nk = onTorso(base, NECK_AT);
  const neck: V3 = [0, 38.2 - nk.y, 15.6 - nk.z];
  return standOn({ ...base, neck }, [WRIST_UP, sh.z - 1.5], [ANKLE_UP, hp.z + 2, 0.14], [0.02, 0.03]);
})();
// Up on its hind legs to dance, facing us (risen as the flat drawing's dance, 9.5 units).
const REAR = standOn(
  { c: [24.6, -0.8], tilt: 0.1, sit: 0.5, arch: 0, neck: [0, 11.2, 0.6], head: 1, shoulder: [8.6, 5], hip: [-9.6, 0.6], haunch: 0.86 },
  [WRIST_UP, 8],
  [ANKLE_UP, 3.2, 1.3],
  [0.04, 0.16],
);
// The picture's leap: springing up, stretched long; its legs are set one by one (LEAP_FRONT, LEAP_HIND).
const LEAP: Pose = { c: [18.4, 0.4], tilt: 0.22, sit: 0, arch: 0, neck: [0, 10.4, 1.6], head: 0.95, shoulder: [8.6, 5], hip: [-9.6, 0.4], front: [0.1, 0.1, 0.05], hind: [1.25, -0.85, 0.35, 0.08], haunch: 0.8 };
// Curled up to nap: lying on its front, its forelegs folded under its chest with the paws peeping out, its haunches
// folded at its sides, its head laid low and turned back to us (the figure turns by config.turn.nap so its flank shows).
const NAP: Pose = { c: [7.9, -3.6], tilt: Math.PI / 2, sit: 0, arch: 0, neck: [1.6, 3.4, 5.6], head: 0.92, shoulder: [9.8, 2.6], hip: [-10, 1.6], front: [-1.4, 1.62, 0.12], hind: [1.48, -1.45, 1.56, 0.36], haunch: 1.05 };
const NAP_TURN = -1.0;
const NAP_HEAD = { yaw: 0.92, roll: 0.2, pitch: 0.1 };
/** The leap's legs (left = x < 0, right): the left foreleg hanging down across its belly, the right one raised and
 *  curled beside its chest; the left hind leg dangling, the right one bent up. Directions in the figure's axes. */
const LEAP_FRONT = [
  { upper: new Vector3(0.12, -0.96, 0.26), fore: new Vector3(0.55, -0.78, 0.3), toes: new Vector3(0.25, -0.85, 0.45), sole: new Vector3(0, -0.35, -1) },
  { upper: new Vector3(0.52, -0.5, 0.69), fore: new Vector3(-0.2, 0.85, -0.25), toes: new Vector3(-0.15, -0.55, 0.8), sole: new Vector3(-0.1, -0.85, -0.5) },
];
const LEAP_HIND: [number, number, number, number][] = [
  [1.25, -0.85, 0.35, 0.08],
  [1.75, -1.2, 0.5, 0.25],
];
/** A foreleg raised (the left; the right mirrors it): to wave, up beside its cheek with the pad to us; to dance, up and
 *  out wide of its cheeks; to stretch, higher beside its ear. */
const RAISED = { upper: new Vector3(-0.82, -0.05, 0.57), fore: new Vector3(-0.2, 0.95, 0.24) };
const DANCING = { upper: new Vector3(-0.9, -0.2, 0.38), fore: new Vector3(-0.5, 0.82, 0.28) };
const STRETCHED = { upper: new Vector3(-0.75, 0.4, 0.53), fore: new Vector3(-0.45, 0.88, 0.15) };

function blend(a: Pose, b: Pose, t: number, out: Pose): Pose {
  const l = (x: number, y: number) => x + (y - x) * t;
  out.c = [l(a.c[0], b.c[0]), l(a.c[1], b.c[1])];
  out.tilt = l(a.tilt, b.tilt);
  out.sit = l(a.sit, b.sit);
  out.arch = l(a.arch, b.arch);
  out.neck = [l(a.neck[0], b.neck[0]), l(a.neck[1], b.neck[1]), l(a.neck[2], b.neck[2])];
  out.head = l(a.head, b.head);
  out.shoulder = [l(a.shoulder[0], b.shoulder[0]), l(a.shoulder[1], b.shoulder[1])];
  out.hip = [l(a.hip[0], b.hip[0]), l(a.hip[1], b.hip[1])];
  out.front = [l(a.front[0], b.front[0]), l(a.front[1], b.front[1]), l(a.front[2], b.front[2])];
  out.hind = [l(a.hind[0], b.hind[0]), l(a.hind[1], b.hind[1]), l(a.hind[2], b.hind[2]), l(a.hind[3], b.hind[3])];
  out.haunch = l(a.haunch, b.haunch);
  return out;
}

// Its tail, as a curve through the figure for each pose, kept as offsets from its root so it rides with the torso: as
// it sits, along the ground behind it and out to its right, then up its side curling in at the dark tip (the flat
// drawing's); up behind it in a hook on all fours; out to its side and curling under in the leap (as the picture's);
// down and up its right side to dance; puffed straight up when cross; wrapped round its front to nap.
const tailOf = (pose: Pose, pts: V3[]) => {
  const root = onTorso(pose, TAIL_AT);
  return [root.clone(), ...pts.map(([x, y, z]) => new Vector3(x, y, z))].map((p) => p.sub(root));
};
const TAIL_SIT = tailOf(SIT, [[5, 2.3, -11.4], [11.6, 1.7, -9.4], [16.8, 1.8, -5], [20.4, 3.4, -0.6], [22.2, 8, 1.8], [21.8, 13.6, 2.2], [19.8, 17.6, 2], [17.2, 18.6, 1.6]]);
const TAIL_STAND = tailOf(STAND, [[0, 30.6, -19], [0, 34.4, -23.4], [0, 40.6, -25.6], [0, 47, -25], [0, 52.4, -22], [0, 55.2, -17.8], [0, 55, -13.8], [0, 52.8, -11.4]]);
const TAIL_LEAP = tailOf(LEAP, [[-4.6, 7.6, -7.4], [-10.8, 7.6, -6.8], [-16.4, 5.8, -5.2], [-20.2, 2.2, -3.4], [-20.8, -2.4, -1.6], [-18.2, -5.6, -0.6], [-14.2, -6.4, 0], [-11, -4.8, 0.2]]);
const TAIL_REAR = tailOf(REAR, [[3.4, 7, -7.6], [8.4, 3.4, -8], [14, 2, -5.6], [18.4, 3.4, -1.6], [20.4, 7.6, 1], [20.6, 13, 1.8], [19.2, 17.4, 1.6], [16.8, 19, 1.2]]);
const TAIL_NAP = tailOf(NAP, [[3.4, 7.2, -21.8], [9.2, 3.4, -19.4], [12.6, 2.4, -12.6], [13.2, 2.4, -5], [12, 2.5, 1.6], [9.6, 2.8, 6.8], [6.4, 3.2, 10], [3.6, 3.6, 11.6]]);
// Cross: puffed up straight like a bottle brush (shorter than its length, so it bunches up thick).
const TAIL_PUFF = [[0, 0, 0], [0, 3.6, -2.2], [0, 8.6, -3.6], [0, 13.8, -4.2], [0, 19, -4.2], [0, 24.2, -3.6], [0, 29, -2.6], [0, 31.4, -1.8], [0, 33, -1.2]].map(([x, y, z]) => new Vector3(x, y, z));
const TAIL_BONES = 22;
const TAIL_LEN = 41;

// The trot (../gaits/quadruped.css with Orange's numbers, ./life.css): each leg planted ahead (+1), pushed back along the
// ground (to -1 at half the cycle), lifted and swung through upright (three quarters) and planted ahead again; the body
// dipping as the legs spread, the head nodding with it, the tail swinging once a step.
const GAIT = { swing: 20, swingBack: 18, lift: 2, bob: 1.2, nod: 3, tailSway: 8 };
const CSS_EASE_OUT = bezier(0, 0, 0.58, 1);
const SWING: Key[] = [[0, 1, LIN], [0.5, -1, IN], [0.75, 0, CSS_EASE_OUT], [1, 1]];
const LIFT: Key[] = [[0, 0, LIN], [0.5, 0, IN], [0.75, 1, CSS_EASE_OUT], [1, 0]];
const BOB: Key[] = [[0, 1, CSS_EASE_OUT], [0.25, 0, IN], [0.5, 1, CSS_EASE_OUT], [0.75, 0, IN], [1, 1]];
const NOD: Key[] = [[0, 1], [0.25, -0.5], [0.5, 1], [0.75, -0.5], [1, 1]];
const TAIL_SWAY: Key[] = [[0, -1], [0.5, 1], [1, -1]];
// Dozing on its feet: the head drooping, sinking slowly and jerking back up (quad-doze), or bobbing with the steps.
const DOZE: Key[] = [[0, 9], [0.7, 13], [0.8, 3], [1, 9]];
const DOZE_DROP: Key[] = [[0, 1], [0.7, 1.6], [0.8, 0], [1, 1]];
const DOZE_WALK: Key[] = [[0, 9], [0.25, 5], [0.5, 9], [0.75, 5], [1, 9]];
// Its tail sitting: swaying slowly (5.6 s), its tip curling now and then (6.4 s); a swish when an ear flicks; lashing
// when cross (3.2 s); swishing to the dance's beat. Degrees, as the flat drawing turns them (clockwise on the page).
const SWAY: Key[] = [[0, 0], [0.5, -5], [1, 0]];
const CURL: Key[] = [[0, 0], [0.7, 0], [0.8, 14], [0.88, 14], [1, 0]];
const TIP_FLICK: Key[] = [[0, 0], [0.25, 16], [0.55, -6], [0.8, 3], [1, 0]];
const LASH: Key[] = [[0, 0], [0.06, -12], [0.11, 6], [0.17, -12], [0.24, 0], [1, 0]];
const DANCE_SWISH: Key[] = [[0, 0], [0.125, -14], [0.25, 8], [0.375, -14], [0.5, 8], [0.625, -14], [0.75, 8], [0.84, -18], [1, 0]];
// The other forepaw up in the dance, a beat apart from the first (quad-dance-paw).
const DANCE_PAW_RIGHT: Key[] = [
  [0, 0],
  [0.08, 120],
  ...[...BEATS_DOWN.map((at) => [at, 112] as Key), ...BEATS_UP.map((at) => [at, 138] as Key)].sort((a, b) => a[0] - b[0]),
  [0.82, 150],
  [0.92, 150],
  [1, 0],
];
const STRETCHING: Key[] = [[0, 0], [0.35, 1], [0.65, 1], [1, 0]];

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);
const DOWN = new Vector3(0, -1, 0);
const M4 = new Matrix4();

/** A leg's direction: straight down turned `fwd` forward, then splayed `out` to its side. */
function dirOf(fwd: number, out: number, side: number, v = new Vector3()) {
  return v.copy(DOWN).applyAxisAngle(X_AXIS, -fwd).applyAxisAngle(Z_AXIS, side * out).applyAxisAngle(Y_AXIS, side * out);
}
/** The turn of a paw whose toes point along `toes` and whose sole faces `sole`. */
function pawTurn(toes: Vector3, sole: Vector3, q: Quaternion) {
  const y = sole.clone().normalize().negate();
  const z = toes.clone().sub(y.clone().multiplyScalar(toes.dot(y)));
  if (z.lengthSq() < 1e-6) z.set(0, 0, 1);
  z.normalize();
  const x = new Vector3().crossVectors(y, z);
  return q.setFromRotationMatrix(M4.makeBasis(x, y, z));
}
/** The turn that takes local +y to `dir` with local +z as near `face` as it can be. */
function aim(dir: Vector3, face: Vector3, q = new Quaternion()) {
  const y = dir.clone().normalize();
  const z = face.clone().sub(y.clone().multiplyScalar(face.dot(y))).normalize();
  const x = new Vector3().crossVectors(y, z);
  return q.setFromRotationMatrix(M4.makeBasis(x, y, z));
}

/* ---------------- shapes ---------------- */

/** Recomputes normals and evens them out where vertices share a place (a lathe's seam, a ball's poles). */
function relight(g: BufferGeometry) {
  g.computeVertexNormals();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const groups = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)} ${p.getY(i).toFixed(3)} ${p.getZ(i).toFixed(3)}`;
    const list = groups.get(k);
    if (list) list.push(i);
    else groups.set(k, [i]);
  }
  const v = new Vector3();
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    v.set(0, 0, 0);
    for (const i of ids) v.add(new Vector3(n.getX(i), n.getY(i), n.getZ(i)));
    v.normalize();
    for (const i of ids) n.setXYZ(i, v.x, v.y, v.z);
  }
  n.needsUpdate = true;
}
/** A lathe through a smooth profile of [radius, height] points, its seam at the back; its texture's v runs with height
 *  from y0 (0) to y1 (1). */
function lathe(points: [number, number][], n: number, segments: number, y0?: number, y1?: number) {
  const g = new LatheGeometry(new SplineCurve(points.map(([r, y]) => new Vector2(r, y))).getPoints(n), segments, Math.PI);
  if (y0 !== undefined && y1 !== undefined) {
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setY(i, clamp01((p.getY(i) - y0) / (y1 - y0)));
  }
  return g;
}
/** A limb: a tapered capsule hanging down its local -y from 0 to -len, radius r0 at the top and r1 at the bottom (its
 *  texture's v from 0 at the bottom to 1 at the top). */
function limb(len: number, r0: number, r1: number) {
  const pts: Vector2[] = [];
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2);
    pts.push(new Vector2(Math.max(0.01, r1 * Math.cos(a)), -len + r1 * Math.sin(a)));
  }
  for (let i = 1; i < 10; i++) pts.push(new Vector2(lerp(r1, r0, i / 10), -len * (1 - i / 10)));
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new Vector2(Math.max(0.01, r0 * Math.cos(a)), r0 * Math.sin(a)));
  }
  const g = new LatheGeometry(pts, 24, Math.PI);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setY(i, clamp01((p.getY(i) + len) / len));
  relight(g);
  return g;
}
/** A tube along a curve, tapering from r0 to r1. */
function taper(curve: Curve<Vector3>, r0: number, r1: number, segments = 14, radial = 5) {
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

/* ---------------- its fur ---------------- */

/** The torso (u round it from its spine, ½ its belly; v from its rump to its chest): orange, golden low on its flanks,
 *  a darker line down its spine, rows of broken rust stripes down its sides, and a cream belly widening to its chest. */
const CREAM_HALF: Key[] = [[0, 0], [0.08, 0], [0.16, 0.08], [0.35, 0.15], [0.55, 0.24], [0.72, 0.38], [0.86, 0.52], [1, 0.6]];
function drawTorso(u: number, v: number, out: RGB) {
  const s = v * BODY_LEN;
  const d = Math.min(u, 1 - u) * 2;
  const side = u < 0.5 ? -1 : 1;
  put(out, FUR);
  mix(out, FUR_LIGHT, 0.45 * smooth(0.4, 0.78, d));
  mix(out, FUR_DEEP, 0.3 * (1 - smooth(0.02, 0.3, d)));
  // Rows of dashes from the spine down each flank, slanting back a little as they go down, thinning toward the belly.
  const along = s - 2.2 * d;
  let a = stripeAt(along, 3.3, 0.62 * (1 - smooth(0.5, 0.82, d)), 0.36, side * 11, d * 7 + side * 20);
  a *= smooth(0.06, 0.16, v) * (1 - smooth(0.82, 0.93, v));
  mix(out, STRIPE, 0.88 * a);
  mix(out, STRIPE, 0.4 * (1 - smooth(0.025, 0.07, d)) * smooth(0.1, 0.2, v) * (1 - smooth(0.84, 0.95, v)));
  // The cream belly and chest, its edge ragged like fur.
  const ch = keys(CREAM_HALF, v, LIN);
  const edge = 1 - ch + 0.04 * (noise(v * 46, side * 7) - 0.5) + 0.014 * Math.sin(v * 300);
  mix(out, CREAM, smooth(edge - 0.012, edge + 0.012, d) * smooth(0, 0.04, ch));
  mix(out, CREAM_MID, 0.4 * smooth(0.9, 1, d) * (1 - smooth(0.55, 0.8, v)));
}
/** A leg's segment (u round it, ½ its front; v up it): orange, golden down its front, bands of rust across it that
 *  break off round its back. */
function legPainter(len: number, seed: number, plainBelow = 0) {
  return (u: number, v: number, out: RGB) => {
    const s = v * len;
    const front = 1 - Math.abs(u - 0.5) * 2;
    put(out, FUR);
    mix(out, FUR_LIGHT, 0.35 * smooth(0.35, 0.95, front));
    mix(out, FUR_DEEP, 0.2 * (1 - smooth(0, 0.3, front)));
    let a = stripeAt(s + 0.9 * (1 - front), 2.9, 0.55 * smooth(0.12, 0.42, front), 0.3, seed, u * 8, 8);
    a *= smooth(plainBelow, plainBelow + 1.4, s) * (1 - smooth(len - 1.4, len - 0.2, s));
    mix(out, STRIPE, 0.85 * a);
  };
}
/** Its haunch (a ball about the thigh: u round it, v along it): curved bands across it. */
function drawHaunch(u: number, v: number, out: RGB) {
  put(out, FUR);
  mix(out, FUR_LIGHT, 0.3 * smooth(0.3, 0.7, v));
  const a = stripeAt(v * 15 + 0.6 * Math.cos(u * Math.PI * 2), 3, 0.58, 0.32, 5, u * 9, 9) * smooth(0.12, 0.25, v) * (1 - smooth(0.82, 0.92, v));
  mix(out, STRIPE, 0.82 * a);
}
/** Its tail (u round it, its top at ¼; v from its root to its tip): rings of rust, fainter underneath, and a dark brown
 *  tip. */
function drawTail(u: number, v: number, out: RGB) {
  const s = v * TAIL_LEN;
  put(out, FUR);
  mix(out, FUR_LIGHT, 0.25 * smooth(0.3, 0.9, 0.5 + 0.5 * Math.cos((u - 0.25) * Math.PI * 2)));
  const under = 0.5 + 0.5 * Math.cos((u - 0.75) * Math.PI * 2);
  let a = stripeAt(s, 3.3, 0.72, 0, 3, u * 6, 6) * (1 - 0.8 * smooth(0.55, 0.95, under));
  a *= smooth(2.5, 4.5, s);
  mix(out, STRIPE, 0.88 * a);
  mix(out, TIP, smooth(TAIL_LEN - 7, TAIL_LEN - 4, s + 0.8 * (noise(u * 6, 3, 6) - 0.5)));
}
/** Its neck (u round it, ½ its throat; v up it): a cream throat, orange behind with stripes across its nape. */
function drawNeck(u: number, v: number, out: RGB) {
  const front = 1 - Math.abs(u - 0.5) * 2;
  put(out, FUR);
  const a = stripeAt(v * 12, 3.4, 0.6 * (1 - smooth(0.3, 0.5, front)), 0.3, 9, u * 7, 7);
  mix(out, STRIPE, 0.8 * a);
  const edge = 0.5 + 0.05 * (noise(v * 20, 2) - 0.5) + 0.02 * Math.sin(v * 90);
  mix(out, CREAM, smooth(edge - 0.03, edge + 0.03, front));
}
/** The fluffy breast at the base of its neck (a ball: front at u ¼): cream before, orange behind. */
function drawBreast(u: number, v: number, out: RGB) {
  const phi = u * Math.PI * 2;
  const front = Math.sin(phi) * Math.sin((1 - v) * Math.PI);
  put(out, FUR);
  mix(out, CREAM, smooth(-0.05, 0.05, front + 0.08 * (noise(u * 30, v * 12, 30) - 0.5) + 0.04 * Math.sin(v * 80)));
}

/** Tabby lines on its head, as polylines of (longitude, latitude) on its ball (0 longitude its face, + toward +x). */
interface Stroke {
  pts: [number, number][];
  w: number;
  a: number;
  box: [number, number, number, number];
}
function strokes(list: [[number, number][], number, number][]): Stroke[] {
  const out: Stroke[] = [];
  for (const [pts, w, a] of list) {
    const lons = pts.map((p) => p[0]);
    const lats = pts.map((p) => p[1]);
    out.push({ pts, w, a, box: [Math.min(...lons) - w * 3, Math.max(...lons) + w * 3, Math.min(...lats) - w * 3, Math.max(...lats) + w * 3] });
  }
  return out;
}
const mirrorLon = (pts: [number, number][], about = 0): [number, number][] => pts.map(([lo, la]) => [2 * about - lo, la]);
const HEAD_STROKES = (() => {
  const P = Math.PI;
  const both = (pts: [number, number][], w: number, a: number, about = 0): [[number, number][], number, number][] => [
    [pts, w, a],
    [mirrorLon(pts, about), w, a],
  ];
  return strokes([
    // Over its crown, carrying on back from the short marks on its brow (painted from the grid, browMark).
    ...both([[0.1, 0.98], [0.12, 1.18], [0.1, 1.42]], 0.04, 0.75),
    ...both([[0.42, 0.92], [0.5, 1.1], [0.56, 1.32]], 0.036, 0.7),
    ...both([[0.82, 0.86], [0.96, 1.0], [1.06, 1.14]], 0.032, 0.55),
    // Down the back of its head into its nape.
    [[[P, 1.38], [P, 0.95], [P + 0.02, 0.45], [P, -0.1]], 0.07, 0.9],
    ...both([[P + 0.28, 1.28], [P + 0.32, 0.82], [P + 0.34, 0.3], [P + 0.3, -0.15]], 0.06, 0.85, P),
    ...both([[P + 0.64, 1.02], [P + 0.72, 0.56], [P + 0.76, 0.08]], 0.055, 0.8, P),
    // The two bands on each cheek (the flat CHEEK_STRIPES), running on round its sides.
    ...both([[0.96, -0.1], [1.25, -0.05], [1.58, 0.02], [1.9, 0.06]], 0.05, 0.85),
    ...both([[0.98, -0.32], [1.3, -0.27], [1.6, -0.22], [1.88, -0.2]], 0.048, 0.8),
  ]);
})();
function strokeAt(list: Stroke[], lon: number, lat: number) {
  let best = 0;
  const cl = Math.max(0.2, Math.cos(lat));
  for (const s of list) {
    if (lon < s.box[0] || lon > s.box[1] || lat < s.box[2] || lat > s.box[3]) continue;
    const n = s.pts.length - 1;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = s.pts[i];
      const [bx, by] = s.pts[i + 1];
      const dx = (bx - ax) * cl;
      const dy = by - ay;
      const px = (lon - ax) * cl;
      const py = lat - ay;
      const t = clamp01((px * dx + py * dy) / (dx * dx + dy * dy || 1));
      const dist = Math.hypot(px - t * dx, py - t * dy);
      const along = (i + t) / n;
      const w = s.w * (0.35 + 0.65 * Math.sin(Math.PI * clamp01(along * 0.85 + 0.15)));
      best = Math.max(best, s.a * (1 - smooth(w - 0.012, w + 0.012, dist)));
    }
  }
  return best;
}
/** Its head (its ball's u and v): orange with its tabby lines, the flat drawing's cream on its muzzle and lower cheeks
 *  carried round under its jaw and into its throat. */
function headAt(u: number, v: number) {
  const phi = u * Math.PI * 2;
  const theta = (1 - v) * Math.PI;
  const sx = -Math.cos(phi) * Math.sin(theta);
  const sy = Math.cos(theta);
  const sz = Math.sin(phi) * Math.sin(theta);
  return { sx, sy, sz, p: headPoint(sx, sy, sz), lon: phi - Math.PI / 2, lat: Math.PI / 2 - theta };
}
function drawHead(u: number, v: number, out: RGB) {
  const { sy, sz, p, lon, lat } = headAt(u, v);
  const [x, y, z] = p;
  put(out, FUR);
  mix(out, FUR_LIGHT, 0.4 * smooth(0.1, 0.7, sz) * smooth(-0.6, 0.1, sy));
  mix(out, FUR_DEEP, 0.18 * smooth(0, -0.8, sz));
  mix(out, STRIPE, 0.85 * strokeAt(HEAD_STROKES, lon, lat));
  const front = smooth(-0.3 * SK.z, 0.15 * SK.z, z);
  let cream = 0;
  if (front > 0) {
    const gx = gridX(x);
    const gy = gridY(y);
    mix(out, STRIPE, 0.8 * browMark(gx, gy) * smooth(0.2, 0.45, sz));
    cream = creamFace(gx, gy) * front;
  }
  const under = smooth(-0.48, -0.74, sy) * smooth(-0.5, 0.2, sz);
  mix(out, CREAM, Math.max(cream, under));
}
/** A warm glow under its jaw (an emissive map), so the cream there doesn't go grey in the cool light from below. */
function drawHeadGlow(u: number, v: number, out: RGB) {
  const { sy, sz } = headAt(u, v);
  const k = smooth(-0.2, -0.75, sy) * smooth(-0.55, 0.25, sz);
  out[0] = CREAM[0] * k;
  out[1] = CREAM[1] * k;
  out[2] = CREAM[2] * k;
}

/* ---------------- its face, drawn into a texture ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 17, y: 12, w: 30, h: 20, px: 22 };
// The flat drawing's face (./art.tsx), unit for unit.
const P2 = (d: string) => new Path2D(d);
const NOSE_PATH = P2('M31 22.9H33C33.6 22.9 33.9 23.5 33.5 24L32.5 24.9C32.2 25.1 31.8 25.1 31.5 24.9L30.5 24C30.1 23.5 30.4 22.9 31 22.9Z');
const SMILE_PATH = P2('M32 25v.6m0 0c-.4.9-1.6 1.1-2.3.5m2.3-.5c.4.9 1.6 1.1 2.3.5');
const GRIN_MOUTH = P2('M28.2 25.6Q32 26.8 35.8 25.6C35.6 28.8 34 30.8 32 30.8C30 30.8 28.4 28.8 28.2 25.6Z');
const GRIN_TONGUE = P2('M29.4 28.9C30.2 27.8 33.8 27.8 34.6 28.9C34 30.2 33 30.8 32 30.8C31 30.8 30 30.2 29.4 28.9Z');
const GRIN_TONGUE_LINE = P2('M32 28.5V29.9');
const GRIN_FANGS = P2('M29.2 25.9L29.85 27.4L30.5 26.15ZM34.8 25.9L34.15 27.4L33.5 26.15Z');
const GRIN_LIP = P2('M32 24.9v.9M28.2 25.6Q30.4 26.4 32 25.8Q33.6 26.4 35.8 25.6');
const FROWN_PATH = P2('M32 25V25.9M30 27.6Q32 25.8 34 27.6');
const HAPPY_PATH = P2('M29.8 21Q26.8 17.2 23.4 20.2L22.2 19.4');
const SHUT_PATH = P2('M29.8 20Q26.6 22.8 23.4 20L22.3 19.3');
const GLARE_EYE = P2('M23 18.6L30.2 20.8C30 22.6 28.4 23.6 26.6 23.6C24.4 23.6 22.8 21.6 23 18.6Z');
const GLARE_BROW = P2('M21.8 17.2C25.4 16.6 28.8 18 31.4 20C31.7 20.8 31.1 21.5 30.3 21.3C27.7 20.3 25.1 19.5 22.4 19.1C21.4 18.9 21.2 17.6 21.8 17.2Z');
const GLARE_RIM = P2('M22 17.1C25.4 16.6 28.8 18 31.4 20M31.2 18.6C31.6 18 31.6 17.3 31.4 16.6');
const DOTS: [number, number][] = [[29.3, 25], [28.5, 25.6], [29.5, 25.9]];

/** An eye's parts (the flat eyeParts): its white almond, the heavy liner flicking out past its outer corner, two lashes,
 *  the lower lid and a fine brow; `out` is the side of its outer corner. */
function eyeParts(e: { cx: number; cy: number }, out: number) {
  const X = (d: number) => (e.cx + out * d).toFixed(2);
  const Y = (d: number) => (e.cy + d).toFixed(2);
  return {
    white: P2(`M${X(-3.1)} ${Y(0.5)}C${X(-2.6)} ${Y(-2.6)} ${X(2.4)} ${Y(-3.6)} ${X(3.7)} ${Y(-0.5)}C${X(3.2)} ${Y(3.2)} ${X(-2.2)} ${Y(4.4)} ${X(-3.1)} ${Y(0.5)}Z`),
    liner: P2(
      `M${X(-3.35)} ${Y(0.75)}C${X(-2.9)} ${Y(-3.1)} ${X(2.4)} ${Y(-4.7)} ${X(4.3)} ${Y(-1.6)}L${X(5.6)} ${Y(-2.7)}L${X(4.5)} ${Y(-0.3)}L${X(3.7)} ${Y(-0.5)}C${X(2.4)} ${Y(-3.6)} ${X(-2.6)} ${Y(-2.6)} ${X(-3.1)} ${Y(0.5)}Z`,
    ),
    lashes: P2(`M${X(1.3)} ${Y(-3.2)}L${X(1.7)} ${Y(-4.3)}M${X(2.6)} ${Y(-2.8)}L${X(3.3)} ${Y(-3.9)}`),
    lower: P2(`M${X(3.6)} ${Y(0)}C${X(3.1)} ${Y(2.9)} ${X(0.4)} ${Y(3.7)} ${X(-1.4)} ${Y(3.2)}`),
    brow: P2(`M${X(-2.2)} ${Y(-5)}Q${X(0.6)} ${Y(-6.1)} ${X(3.3)} ${Y(-5.1)}`),
  };
}
const EYE_PARTS = orangeEyes.map((e, i) => eyeParts(e, i ? 1 : -1));

let leapFace = false;
function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  const s = FACE.px;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -FACE.x * s, -FACE.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // The picture's leap: wide eyes and the open grin, whatever the runtime asks.
  const eyes = leapFace ? 'open' : f.eyes;
  const mouth = leapFace ? 'grin' : f.mouth;
  /** Draws a part of the left side, then the same mirrored onto the right. */
  const both = (draw: (i: number) => void) => {
    draw(0);
    ctx.save();
    ctx.translate(64, 0);
    ctx.scale(-1, 1);
    draw(1);
    ctx.restore();
  };
  const squash = (cx: number, cy: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1 - 0.92 * f.lid);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };
  const stroke = (path: Path2D, color: string, width: number, alpha = 1) => {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
    ctx.globalAlpha = 1;
  };
  const irisFill = (top: number, bottom: number) => {
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, O.irisDeep);
    g.addColorStop(0.42, O.iris);
    g.addColorStop(1, O.irisLight);
    return g;
  };

  if (eyes === 'open') {
    orangeEyes.forEach((e, i) => {
      const out = i ? 1 : -1;
      const parts = EYE_PARTS[i];
      squash(e.cx, e.cy + 0.4, () => {
        const wg = ctx.createRadialGradient(e.cx + out * 0.1, e.cy + 0.9, 0, e.cx + out * 0.1, e.cy + 0.9, 4.8);
        wg.addColorStop(0.5, O.white);
        wg.addColorStop(1, O.whiteShade);
        ctx.fillStyle = wg;
        ctx.fill(parts.white);
        ctx.save();
        ctx.clip(parts.white);
        // The iris, brown at the top and gold below, the big pupil and its two glints, following the pointer.
        ctx.save();
        ctx.translate(f.px, f.py);
        ctx.fillStyle = irisFill(e.cy - e.ry, e.cy + e.ry);
        ctx.beginPath();
        ctx.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = O.irisRim;
        ctx.lineWidth = 0.35;
        ctx.stroke();
        ctx.fillStyle = O.pupil;
        ctx.beginPath();
        ctx.ellipse(e.cx, e.cy + 0.1, e.pupil!.rx, e.pupil!.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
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
        ctx.restore();
        // The lid's shadow across the top.
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = O.irisDeep;
        ctx.beginPath();
        ctx.ellipse(e.cx, e.cy - 3.4, 4.4, 1.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.restore();
        stroke(parts.lower, O.deep, 0.35, 0.7);
        ctx.fillStyle = O.liner;
        ctx.fill(parts.liner);
        stroke(parts.lashes, O.liner, 0.4);
      });
    });
  } else if (eyes === 'glare') {
    // Narrowed eyes under heavy brows slanting down to its nose.
    both((i) => {
      const e = orangeEyes[0];
      squash(e.cx, e.cy + 1.2, () => {
        ctx.fillStyle = irisFill(18.6, 23.6);
        ctx.fill(GLARE_EYE);
        ctx.save();
        ctx.clip(GLARE_EYE);
        ctx.fillStyle = O.pupil;
        ctx.beginPath();
        ctx.ellipse(26.4 + (i ? -f.px : f.px), 21.6 + f.py, 0.95, 1.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(25.6, 21, 0.42, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = O.brow;
      ctx.fill(GLARE_BROW);
      stroke(GLARE_RIM, O.browRim, 0.45);
    });
  } else {
    // Happy (^ ^) or shut (a curve down, flicking out at its outer corner).
    const happy = eyes === 'happy';
    both(() => stroke(happy ? HAPPY_PATH : SHUT_PATH, happy ? O.happy : O.shut, happy ? 1.2 : 1.1));
  }
  // Its fine brows (not when cross).
  if (eyes !== 'glare') for (const parts of EYE_PARTS) stroke(parts.brow, O.brow, 0.38, 0.75);

  // Rosy cheeks.
  for (const cx of [22.4, 41.6]) {
    ctx.save();
    ctx.globalAlpha = 0.5 * f.blush;
    ctx.translate(cx, 25.4);
    ctx.scale(2.1 * f.swell, 1.2 * f.swell);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, O.blush);
    g.addColorStop(1, 'rgb(255 138 122 / 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Whisker dots on its pads.
  ctx.fillStyle = O.deep;
  ctx.globalAlpha = 0.5;
  for (const [x, y] of DOTS) {
    for (const gx of [x, 64 - x]) {
      ctx.beginPath();
      ctx.arc(gx, y, 0.17, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // The nose (it also stands out in 3D) and the mouth.
  {
    const g = ctx.createRadialGradient(31.5, 23.4, 0, 31.6, 23.6, 2.6);
    g.addColorStop(0, O.noseLight);
    g.addColorStop(0.5, O.nose);
    g.addColorStop(1, O.noseDeep);
    ctx.fillStyle = g;
    ctx.fill(NOSE_PATH);
  }
  if (mouth === 'grin') {
    // The picture's grin: wide open, a dark red mouth, a pink tongue and two small white fangs; opened tall to yawn.
    ctx.save();
    if (eyes === 'shut') {
      ctx.translate(32, 25.6);
      ctx.scale(1.2, 1.4);
      ctx.translate(-32, -25.6);
    }
    const g = ctx.createLinearGradient(0, 25.6, 0, 30.8);
    g.addColorStop(0, O.mouthDeep);
    g.addColorStop(0.7, O.mouth);
    ctx.fillStyle = g;
    ctx.fill(GRIN_MOUTH);
    ctx.fillStyle = O.tongue;
    ctx.fill(GRIN_TONGUE);
    stroke(GRIN_TONGUE_LINE, O.tongueDeep, 0.3);
    ctx.fillStyle = '#ffffff';
    ctx.fill(GRIN_FANGS);
    stroke(GRIN_LIP, O.line, 0.45);
    ctx.restore();
  } else if (mouth === 'frown') {
    stroke(FROWN_PATH, O.line, 0.65);
  } else {
    stroke(SMILE_PATH, O.line, 0.55);
  }
}

/* ---------------- the model ---------------- */

function buildOrange(faceTexture: Texture, anisotropy: number) {
  const unit = new SphereGeometry(1, 36, 24);
  const furOf = (map: Texture | null, color = '#ffffff') =>
    new MeshPhysicalMaterial({ color, map, roughness: 0.78, sheen: 0.6, sheenRoughness: 0.5, sheenColor: '#ffd9a8' });
  const bodyFur = furOf(painted(512, 512, drawTorso, anisotropy));
  const headFur = furOf(painted(640, 320, drawHead, anisotropy));
  headFur.emissive = new Color('#ffffff');
  headFur.emissiveMap = painted(160, 80, drawHeadGlow, anisotropy);
  headFur.emissiveIntensity = 0.32;
  const neckFur = furOf(painted(256, 128, drawNeck, anisotropy));
  const breastFur = furOf(painted(256, 128, drawBreast, anisotropy));
  const tailFur = furOf(painted(128, 512, drawTail, anisotropy));
  const haunchFur = furOf(painted(256, 256, drawHaunch, anisotropy));
  const upperFur = furOf(painted(128, 256, legPainter(ARM.a, 1), anisotropy));
  const foreFur = furOf(painted(128, 256, legPainter(ARM.b, 2, 1.5), anisotropy));
  const thighFur = furOf(painted(128, 256, legPainter(LEG.c, 3), anisotropy));
  const shankFur = furOf(painted(128, 256, legPainter(LEG.d, 4), anisotropy));
  const footFur = furOf(painted(128, 256, legPainter(LEG.e, 5, 1.4), anisotropy));
  const plain = furOf(null, O.fur);
  const pawFur = furOf(null, '#f49a4c');
  const creamFur = new MeshPhysicalMaterial({ color: O.tuft, roughness: 0.82, sheen: 0.5, sheenRoughness: 0.5, sheenColor: '#ffffff' });
  const shell = new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.78, sheen: 0.6, sheenRoughness: 0.5, sheenColor: '#ffd9a8' });
  const inner = new MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const nose = new MeshPhysicalMaterial({ color: O.nose, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.3 });
  const pad = new MeshStandardMaterial({ color: O.pad, roughness: 0.55 });
  const whisker = new MeshStandardMaterial({ color: O.whisker, roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.25 });
  const faceMat = new MeshStandardMaterial({
    map: faceTexture,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    roughness: 0.6,
    emissive: '#ffffff',
    emissiveMap: faceTexture,
    emissiveIntensity: 0.1,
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

  // The figure stands on the ground at its middle. Inside it it turns side on when cross, the body bounces in the dance
  // (and springs in the leap), sways about the ground under it (hum, dance) and shudders when cross; the torso is posed
  // from the tables, and breathes.
  const fig = new Group();
  const turn = new Group();
  fig.add(turn);
  const hop = new Group();
  turn.add(hop);
  const sway = new Group();
  hop.add(sway);
  const torso = new Group();
  sway.add(torso);
  const breath = new Group();
  torso.add(breath);

  // The torso: a slim barrel, its chest deep and its waist tucked up under it; as morph targets, the sitting pear (wider
  // low down), the cross arch, and its fur standing up along its back when cross.
  const torsoGeo = lathe(BODY_PROFILE.map(([r, y]) => [r, y - BODY_HALF] as [number, number]), 72, 56, -BODY_HALF, BODY_HALF);
  {
    const p = torsoGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const z = p.getZ(i);
      const deep = z > 0 ? lerp(0.86, 1.16, smooth(-8, 9, y)) : 0.94;
      p.setXYZ(i, p.getX(i) * 0.98, y, z * deep);
    }
    relight(torsoGeo);
    const base = p.array as Float32Array;
    const v = new Vector3();
    const shapes = [
      // Sitting: wider low down, as the flat drawing's pear of a body.
      (x: number, y: number, z: number) => {
        const s = (y + BODY_HALF) / BODY_LEN;
        return v.set(x * lerp(1.48, 1.12, smooth(0.1, 0.9, s)), y, z * (z > 0 ? 1.03 : 1.02));
      },
      // Cross: bowed up into an arch, the belly drawn up a little under it.
      (x: number, y: number, z: number) => archBend(x, y, z * (z > 0 ? 0.92 : 1.02), v),
      // Bristling: tufts standing up along its back and sides.
      (x: number, y: number, z: number) => {
        const th = Math.atan2(x, z);
        const back = smooth(-0.15, 0.7, -Math.cos(th));
        const s = (y + BODY_HALF) / BODY_LEN;
        const ends = smooth(0.03, 0.2, s) * smooth(0.03, 0.2, 1 - s);
        const tuft = (0.5 + 0.5 * Math.cos(y * 2.2 + 0.9 * Math.cos(th * 5))) ** 2 * (0.5 + 0.5 * Math.cos(th * 11)) ** 1.5;
        const k = 1 + ends * (0.07 + back * (0.12 + 0.22 * tuft));
        return v.set(x * k, y, z * k);
      },
    ];
    const morphs = shapes.map((shape) => {
      const g = torsoGeo.clone();
      const q = g.attributes.position;
      for (let i = 0; i < q.count; i++) {
        shape(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
        q.setXYZ(i, v.x, v.y, v.z);
      }
      relight(g);
      return g;
    });
    torsoGeo.morphAttributes.position = morphs.map((g) => g.attributes.position);
    torsoGeo.morphAttributes.normal = morphs.map((g) => g.attributes.normal);
  }
  const body = new Mesh(torsoGeo, bodyFur);
  body.morphTargetInfluences = [0, 0, 0];
  breath.add(body);

  // The neck: a column from the top of its chest up into its head, its throat cream, on a fluffy breast.
  const neck = new Group();
  neck.position.copy(NECK_AT);
  breath.add(neck);
  const NECK_R = 5.1;
  const neckGeo = lathe(
    [
      [NECK_R, 0],
      [NECK_R * 0.93, 0.35],
      [NECK_R * 0.86, 0.7],
      [NECK_R * 0.78, 0.92],
      [0.01, 1.04],
    ],
    24,
    32,
    0,
    1.04,
  );
  {
    const p = neckGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * 0.92);
    relight(neckGeo);
  }
  const neckMesh = new Mesh(neckGeo, neckFur);
  const breast = new Mesh(new SphereGeometry(1, 40, 28), breastFur);
  breast.scale.set(NECK_R * 1.08, NECK_R * 1.1, NECK_R * 1.02);
  breast.position.set(0, 0.4, 0.8);
  neck.add(neckMesh, breast);
  const headPivot = new Group();
  neck.add(headPivot);

  // The head, built about its middle.
  const head = new Group();
  const headGeo = new SphereGeometry(1, 96, 72);
  {
    const p = headGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...headPoint(p.getX(i), p.getY(i), p.getZ(i)));
    relight(headGeo);
  }
  const skull = new Mesh(headGeo, headFur);
  head.add(skull);

  // Its small pink nose, standing out of its muzzle (the flat NOSE: 3.8 wide, 2.2 tall).
  const noseY = faceY(NOSE_Y);
  const noseZ = skullZ(0, noseY);
  {
    const g = new SphereGeometry(1, 28, 20);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setX(i, p.getX(i) * (1 - 0.4 * Math.max(0, -y)) * (1 + 0.06 * Math.max(0, y)));
    }
    relight(g);
    const m = new Mesh(g, nose);
    m.position.set(0, noseY + 0.15, noseZ - 0.35);
    m.scale.set(1.75, 1.0, 0.85);
    m.rotation.x = -0.2;
    head.add(m);
  }

  // Fluffy cheeks: the flat drawing's two tufts each side, low on its cheeks, the upper orange and the lower cream.
  const tuftGeo = lathe(
    [
      [0.01, -1],
      [1.5, -0.6],
      [1.75, 0.6],
      [1.35, 2],
      [0.7, 3.4],
      [0.2, 4.4],
      [0.01, 4.8],
    ],
    24,
    20,
  );
  {
    const p = tuftGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * 0.6);
    relight(tuftGeo);
  }
  const tufts: Mesh[] = [];
  for (const side of [-1, 1]) {
    for (const [x, y, z, dx, dy, dz, size, cream] of [
      [11.2, -3.4, 2.4, 1, -0.32, 0.05, 0.66, 0],
      [9.4, -6.4, 2.6, 0.85, -0.5, 0.05, 0.64, 1],
      [11.4, -1.2, -1.6, 1, -0.2, -0.3, 0.58, 0],
      [8.6, -5, -3, 0.9, -0.4, -0.3, 0.55, 0],
    ]) {
      const m = new Mesh(tuftGeo, cream ? creamFur : plain);
      m.position.set(side * x, y, z);
      aim(new Vector3(side * dx, dy, dz), new Vector3(0, 0, 1), m.quaternion);
      m.scale.setScalar(size);
      m.userData.size = size;
      head.add(m);
      tufts.push(m);
    }
  }

  // Long thin white whiskers out from its muzzle past its cheeks, and two up from over each eye (the flat WHISKERS and
  // BROW_WHISKERS).
  for (const side of [-1, 1]) {
    for (const [gx0, gy0, gx1, gy1, bow] of [
      [28.4, 25, 14, 23.2, 0.3],
      [28.6, 25.8, 13.4, 26.4, 0.15],
      [28.8, 26.6, 14.6, 29.4, -0.15],
    ]) {
      const a = new Vector3(faceX(32 + side * (gx0 - 32)), faceY(gy0), 0);
      a.z = skullZ(a.x, a.y) - 0.2;
      const b = new Vector3(faceX(32 + side * (gx1 - 32)) * 1.03, faceY(gy1), 5.5);
      const m = a.clone().lerp(b, 0.5);
      m.z = Math.max(skullZ(m.x, m.y), m.z) + 1.4;
      m.y += bow;
      head.add(new Mesh(taper(new QuadraticBezierCurve3(a, m, b), 0.15, 0.05, 14, 5), whisker));
    }
    for (const [gx0, gy0, gxm, gym, gx1, gy1] of [
      [24.4, 16.4, 23.2, 14.2, 22.2, 12.4],
      [25.8, 16, 25.2, 14, 24.9, 12.2],
    ]) {
      const a = new Vector3(faceX(32 + side * (gx0 - 32)), faceY(gy0), 0);
      a.z = skullZ(a.x, a.y) - 0.15;
      const m = new Vector3(faceX(32 + side * (gxm - 32)), faceY(gym), 0);
      m.z = skullZ(m.x, m.y) + 1;
      const b = new Vector3(faceX(32 + side * (gx1 - 32)), faceY(gy1), 0);
      b.z = skullZ(b.x, b.y) + 2;
      head.add(new Mesh(taper(new QuadraticBezierCurve3(a, m, b), 0.13, 0.04, 12, 5), whisker));
    }
  }

  // Big upright pointed ears on the top corners of its head (the flat EAR: a tall cone, its outer edge running straight
  // up from its cheek, its tip leaning out): orange behind, pink inside in the cup, fluffy cream tufts at its inner base
  // and fine hairs at the tip. Built for the left ear; the right is its mirror.
  const EAR = { h: 14.8, r: 6.6 };
  const earProfile: [number, number][] = [
    [0.01, -3.2],
    [EAR.r * 0.6, -2.9],
    [EAR.r * 0.92, -1.5],
    [EAR.r, 0.4],
    [EAR.r * 0.88, 0.2 * EAR.h],
    [EAR.r * 0.66, 0.43 * EAR.h],
    [EAR.r * 0.42, 0.65 * EAR.h],
    [EAR.r * 0.2, 0.84 * EAR.h],
    [EAR.r * 0.06, 0.96 * EAR.h],
    [0.01, EAR.h],
  ];
  const earRadius = (() => {
    const pts = new SplineCurve(earProfile.map(([r, y]) => new Vector2(r, y))).getPoints(80);
    return (y: number) => {
      for (let i = 1; i < pts.length; i++) if (y <= pts[i].y) return lerp(pts[i - 1].x, pts[i].x, (y - pts[i - 1].y) / (pts[i].y - pts[i - 1].y || 1));
      return 0;
    };
  })();
  const earFront = (x: number, y: number) => {
    const r = Math.max(0.05, earRadius(y));
    const c = clamp01(Math.abs(x) / r);
    return 0.38 * r * Math.sqrt(1 - c * c) * (-0.5 + 1.5 * c * c);
  };
  const earGeo = lathe(earProfile, 48, 32);
  {
    const back = new Color(O.fur);
    const deep = new Color(O.deep);
    const light = new Color(O.light);
    const p = earGeo.attributes.position;
    const col = new Float32Array(p.count * 3);
    const c = new Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const r = Math.hypot(x, z) || 1;
      p.setZ(i, z > 0 ? 0.38 * z * (-0.5 + 1.5 * (x / r) ** 2) : z * 0.5);
      const q = clamp01(y / EAR.h);
      c.copy(back).lerp(light, 0.5 * smooth(-0.2, 0.4, z / r) * (1 - q)).lerp(deep, 0.5 * smooth(0.6, 1, q));
      col.set([c.r, c.g, c.b], i * 3);
    }
    earGeo.setAttribute('color', new Float32BufferAttribute(col, 3));
    relight(earGeo);
  }
  const innerGeo = (() => {
    const rows = 18;
    const cols = 14;
    const pos: number[] = [];
    const col: number[] = [];
    const top = new Color(O.earLight);
    const bottom = new Color(O.earDeep);
    const c = new Color();
    const y0 = 0.4;
    const h = 0.86 * EAR.h;
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const y = y0 + v * h;
      const hw = 0.8 * EAR.r * Math.pow(1 - v, 0.9) + 0.04;
      for (let i = 0; i <= cols; i++) {
        const w = (i / cols) * 2 - 1;
        const x = w * hw;
        pos.push(x, y, earFront(x, y) + 0.1 + 0.3 * (1 - w * w) * (1 - v));
        c.copy(bottom).lerp(top, smooth(0, 0.75, v) * (1 - 0.4 * Math.abs(w)));
        col.push(c.r, c.g, c.b);
      }
    }
    const index: number[] = [];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = j * (cols + 1) + i;
        index.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  })();
  /** A tuft or a hair: a thin curl tapering to a point, laid along the cup. */
  const hair = (pts: [number, number][], r: number, mat: Material, lift = 0.45) => {
    const z = (x: number, y: number) => earFront(x, y) + lift;
    const [a, b, c] = pts;
    const curve = new QuadraticBezierCurve3(new Vector3(a[0], a[1], z(...a)), new Vector3(b[0], b[1], z(...b) + 0.2), new Vector3(c[0], c[1], z(...c)));
    return new Mesh(taper(curve, r, 0.03, 10, 5), mat);
  };
  const ears = [-1, 1].map((side) => {
    const mirrorGroup = new Group();
    mirrorGroup.scale.x = -side;
    const pivot = new Group();
    pivot.position.set(-7.7, 4, 0.2);
    pivot.rotation.order = 'YXZ';
    pivot.add(new Mesh(earGeo, shell), new Mesh(innerGeo, inner));
    // Cream tufts from the inner base (toward the head's middle, +x here), and fine hairs at the tip.
    for (const t of [
      [[1.6, 0.8], [2.9, 3.7], [3.4, 7.2]],
      [[0.2, 0.6], [1.2, 4.2], [1.6, 8.2]],
      [[2.7, 1.2], [3.8, 3.4], [4.6, 5.6]],
      [[-1, 0.8], [-0.8, 3.7], [-0.3, 6.4]],
      [[1, 1.7], [2.1, 5], [2.4, 9.2]],
    ] as [number, number][][])
      pivot.add(hair(t, 0.45, creamFur));
    for (const t of [
      [[-0.1, EAR.h - 1.4], [-0.3, EAR.h + 0.2], [-0.6, EAR.h + 1.6]],
      [[0.15, EAR.h - 1.2], [0.5, EAR.h + 0.3], [0.9, EAR.h + 1.5]],
      [[0, EAR.h - 1.0], [0.1, EAR.h + 0.4], [0.2, EAR.h + 1.9]],
    ] as [number, number][][])
      pivot.add(hair(t, 0.14, creamFur, 0));
    mirrorGroup.add(pivot);
    head.add(mirrorGroup);
    return pivot;
  });

  // The face, pressed onto the head from the front, faded where the head turns away to its sides.
  head.updateMatrixWorld(true);
  {
    const projector = new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2), 9);
    const size = new Vector3(FACE.w * FACE_SCALE, FACE.h * FACE_SCALE, 20);
    const decal = new DecalGeometry(skull, projector, new Euler(), size);
    const n = decal.attributes.normal;
    const alpha = new Float32Array(n.count * 4);
    for (let i = 0; i < n.count; i++) alpha.set([1, 1, 1, smooth(0.12, 0.45, n.getZ(i))], i * 4);
    decal.setAttribute('color', new Float32BufferAttribute(alpha, 4));
    head.add(new Mesh(decal, faceMat));
  }

  // Napping: a bubble that grows from its nose.
  const bubble = new Group();
  bubble.position.set(1.4, noseY - 0.4, noseZ + 0.6);
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(2.2, -0.4, 2);
  film.scale.setScalar(4.8);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);
  headPivot.add(head);

  /* Legs. Each hangs from a point of the torso in a group turned back by the torso's tilt (so its angles are the
     figure's own), which lifts it, and inside it a chain of segments. */
  const upperGeo = limb(ARM.a, 2.85, 2.5);
  const foreGeo = limb(ARM.b, 2.5, 2.25);
  const thighGeo = limb(LEG.c, 3, 2.35);
  const shankGeo = limb(LEG.d, 2.2, 1.75);
  const footGeo = limb(LEG.e, 1.75, 1.55);
  /** A paw: a round foot with three toes in front, and pink pads underneath. */
  const paw = (parent: Group, r: V3, lift: number) => {
    const g = new Group();
    g.position.set(0, -lift, 1.1);
    g.add(ball(pawFur, 0, 0, 0, ...r));
    for (const k of [-1, 0, 1]) g.add(ball(pawFur, k * 0.42 * r[0], -0.2, r[2] * 0.8 - Math.abs(k) * 0.5, 0.36 * r[0], 0.62 * r[1], 0.36 * r[2]));
    const under = (x: number, z: number, rx: number, rz: number) => {
      const q = 1 - (x / r[0]) ** 2 - (z / r[2]) ** 2;
      g.add(ball(pad, x, -r[1] * Math.sqrt(Math.max(0, q)) + 0.1, z, rx, 0.36, rz));
    };
    under(0, -0.4, 1.3 * (r[0] / 2.5), 1.1);
    for (const k of [-1, -0.36, 0.36, 1]) under(k * 1.45 * (r[0] / 2.5), 1.7 - Math.abs(k) * 0.45, 0.55, 0.55);
    parent.add(g);
    return g;
  };
  const front = [-1, 1].map((side) => {
    const root = new Group();
    const lift = new Group();
    root.add(lift);
    const upper = new Group();
    lift.add(upper);
    upper.add(new Mesh(upperGeo, upperFur));
    const elbow = new Group();
    elbow.position.y = -ARM.a;
    upper.add(elbow);
    elbow.add(new Mesh(foreGeo, foreFur));
    const wrist = new Group();
    wrist.position.y = -ARM.b;
    elbow.add(wrist);
    const pawGroup = paw(wrist, [2.85, 1.8, 3.1], 0.6);
    breath.add(root);
    return { side, root, lift, upper, elbow, wrist, paw: pawGroup };
  });
  const hind = [-1, 1].map((side) => {
    const root = new Group();
    const lift = new Group();
    root.add(lift);
    const thigh = new Group();
    lift.add(thigh);
    thigh.add(new Mesh(thighGeo, thighFur));
    const haunch = ball(haunchFur, side * 2.6, -4.6, 0.6, ...HAUNCH);
    thigh.add(haunch);
    const knee = new Group();
    knee.position.y = -LEG.c;
    thigh.add(knee);
    knee.add(new Mesh(shankGeo, shankFur));
    const hock = new Group();
    hock.position.y = -LEG.d;
    knee.add(hock);
    hock.add(new Mesh(footGeo, footFur));
    const ankle = new Group();
    ankle.position.y = -LEG.e;
    hock.add(ankle);
    const pawGroup = paw(ankle, [2.4, 1.6, 3.2], 0.4);
    torso.add(root);
    return { side, root, lift, thigh, knee, hock, ankle, haunch, paw: pawGroup };
  });

  /* The tail: a long thin tube from a slim root, rounding to its tip, bound to a chain of bones laid along a straight
     line (posed along a curve each frame). */
  const tail = new Group();
  sway.add(tail);
  const tailGeo = (() => {
    const rings = 120;
    const around = 16;
    const prof = new SplineCurve(
      [
        [0, 0.01],
        [0.012, 1.3],
        [0.05, 1.85],
        [0.15, 1.75],
        [0.35, 1.58],
        [0.6, 1.48],
        [0.82, 1.42],
        [0.92, 1.3],
        [0.975, 1.0],
        [1, 0.01],
      ].map(([u, r]) => new Vector2(u, r)),
    );
    const pts = prof.getPoints(rings * 3);
    const radius = (u: number) => {
      for (let i = 1; i < pts.length; i++) if (u <= pts[i].x) return lerp(pts[i - 1].y, pts[i].y, (u - pts[i - 1].x) / (pts[i].x - pts[i - 1].x || 1));
      return 0.01;
    };
    const pos: number[] = [];
    const uv: number[] = [];
    const skinIndex: number[] = [];
    const skinWeight: number[] = [];
    for (let j = 0; j <= rings; j++) {
      const u = j / rings;
      const r = radius(u);
      const b = Math.min(TAIL_BONES - 1, Math.floor(u * TAIL_BONES));
      const w = clamp01(u * TAIL_BONES - b);
      for (let i = 0; i <= around; i++) {
        const a = (i / around) * Math.PI * 2;
        pos.push(Math.cos(a) * r, u * TAIL_LEN, Math.sin(a) * r);
        uv.push(i / around, u);
        skinIndex.push(b, Math.min(TAIL_BONES, b + 1), 0, 0);
        skinWeight.push(1 - w, w, 0, 0);
      }
    }
    const index: number[] = [];
    for (let j = 0; j < rings; j++) {
      for (let i = 0; i < around; i++) {
        const a = j * (around + 1) + i;
        index.push(a, a + around + 1, a + 1, a + 1, a + around + 1, a + around + 2);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setAttribute('skinIndex', new Uint16BufferAttribute(skinIndex, 4));
    g.setAttribute('skinWeight', new Float32BufferAttribute(skinWeight, 4));
    g.setIndex(index);
    relight(g);
    return g;
  })();
  const bones: Bone[] = [];
  for (let k = 0; k <= TAIL_BONES; k++) {
    const b = new Bone();
    b.position.set(0, (k / TAIL_BONES) * TAIL_LEN, 0);
    bones.push(b);
    tail.add(b);
  }
  const tailMesh = new SkinnedMesh(tailGeo, tailFur);
  tailMesh.frustumCulled = false;
  tail.add(tailMesh);
  tail.updateMatrixWorld(true);
  tailMesh.bind(new Skeleton(bones));

  return { fig, turn, hop, sway, torso, breath, body, neck, neckMesh, breast, headPivot, head, ears, tufts, front, hind, tail, bones, bubble, EAR };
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
  const p = buildOrange(faceTexture, anisotropy);

  const P: Pose = { ...SIT };
  const gaze = new Euler();
  const v1 = new Vector3();
  const v2 = new Vector3();
  const v3 = new Vector3();
  const w1 = new Vector3();
  const qa = new Quaternion();
  const qb = new Quaternion();
  const qc = new Quaternion();
  const qd = new Quaternion();
  const qLevel = [-1, 1].map((side) => pawTurn(new Vector3(side * 0.12, 0, 1), DOWN, new Quaternion()));
  const qLeap = LEAP_FRONT.map((l) => pawTurn(l.toes, l.sole, new Quaternion()));
  const qLeapHind = [-1, 1].map((side) => pawTurn(new Vector3(side * 0.1, -0.75, 0.66), new Vector3(0, -0.6, -0.8), new Quaternion()));
  const tailCurve = new CatmullRomCurve3(TAIL_SIT.map((v) => v.clone()), false, 'centripetal');
  const tailPts = Array.from({ length: TAIL_BONES + 1 }, () => new Vector3());
  const tailTan = Array.from({ length: TAIL_BONES + 1 }, () => new Vector3());
  const tailNorm = new Vector3();
  const tailRoot = new Vector3();
  const at = new Vector3();
  let doze = 0;
  let walkAmt = 0;
  let lastGait = 0;
  let lastArch = 0;
  let lastFace: Face | null = null;
  let drawnLeap = false;

  /** Sets a chain of segments from their directions in the figure's axes (each hangs along its local -y). */
  const chain = (groups: Group[], dirs: Vector3[], end: Quaternion) => {
    qd.identity();
    groups.forEach((grp, i) => {
      if (i < dirs.length) qa.setFromUnitVectors(DOWN, dirs[i]);
      else qa.copy(end);
      grp.quaternion.copy(qd).invert().multiply(qa);
      qd.copy(qa);
    });
  };
  const redraw = (face: Face) => {
    lastFace = face;
    drawnLeap = leapFace;
    drawFace(faceCtx, face);
    faceTexture.needsUpdate = true;
  };

  const model: Model = {
    root: p.fig,
    bubble: p.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [15.6 + i * 4.4, 50 + i * 4.9, 6]), size: [4.4, 5.2, 6], nap: [-16, -34, 6] },
      notes: { at: [0, 1].map((i) => [17.4 + i * 5, 49.6 + i * 5.8, 6]), size: [6.2, 5.6], danceLow: 1 },
      shadow: { w: 36, d: 9, z: 1.5, napGrow: [0.45, 0.7], napZ: 0 },
      turn: { walk: 1.3, nap: NAP_TURN, yaw: 0.38, pitch: 0.2, stand: 1.25 },
    },
    drawFace(face: Face) {
      redraw(face);
    },
    apply(f) {
      const { lie, crossed } = f;
      const g = f.gait;
      lastGait = g;
      const walking = f.walking;
      walkAmt = approach(walkAmt, walking ? 1 : 0, f.dt, 0.1);
      const dancing = f.dance >= 0;
      const rear = dancing ? f.up : 0;
      // The leap: its body follows the jump's height, its forepaws the cheer.
      const jumping = f.jump >= 0;
      const leap = jumping ? clamp01(keys(JUMP_Y, f.jump, OUT) / 10) : 0;
      const leapArms = jumping ? clamp01(keys(CHEER, f.jump, OUT) / 115) : 0;
      leapFace = jumping && f.jump > 0.12 && f.jump < 0.82;
      if (leapFace !== drawnLeap && lastFace) redraw(lastFace);
      // Cross it arches its back on four stiff legs, side on (unless it is walking home, when its back goes level and
      // only its fur stays up).
      const arch = crossed * (1 - walkAmt) * (1 - lie) * (1 - leap);
      lastArch = arch;
      const four = Math.max(f.stand, arch);
      blend(SIT, STAND, four, P);
      blend(P, ARCH, arch, P);
      blend(P, REAR, rear, P);
      blend(P, LEAP, leap, P);
      blend(P, NAP, lie, P);
      const onFour = four * (1 - lie) * (1 - leap) * (1 - rear);
      const puff = crossed * (1 - lie);

      // Side on when cross, the way it was facing (the flat figure stays side on), within the model.
      const innerTurn = arch * (f.dir * 1.3 - f.facing);
      p.turn.rotation.y = innerTurn;

      // The dance's bounce: up on the off-beats (and the last big one), squashed a little on each beat. The leap
      // springs up a little more within the jump, and draws itself in a touch so it stays in the picture.
      let up = 0;
      let squash = 1;
      if (dancing && f.up > 0.5) {
        const r = f.rise - 1;
        up = Math.max(0, r) * 8.5 * 0.8;
        squash = 1 + Math.min(0, r) * 0.12;
      }
      const small = 1 - 0.06 * leap;
      p.hop.position.y = up + 2 * leap;
      p.hop.scale.set(small, small * squash, small);
      p.sway.rotation.z = -rad(f.sway) * (walking ? 0.4 : 1);
      p.sway.position.x = f.shake;

      // The torso: posed and shaped, dipping as the legs spread in the trot, stretching up as it wakes.
      const bob = walking ? GAIT.bob * keys(BOB, g, LIN) * onFour : 0;
      p.torso.position.set(0, P.c[0] - bob, P.c[1]);
      p.torso.rotation.x = P.tilt;
      const morphs = p.body.morphTargetInfluences!;
      morphs[0] = P.sit;
      morphs[1] = P.arch;
      morphs[2] = puff;
      const stretch = f.stretch >= 0 ? keys(STRETCHING, f.stretch, IN_OUT) : 0;
      p.breath.scale.set(f.bx, f.by * (1 + 0.05 * stretch), f.bx);

      // The neck and head: the neck turned back by the torso's tilt, leaning to where the head sits; the head turned
      // toward the pointer, tipped to wonder or nodding off, nodding with the trot. Side on (on all fours, or cross) it
      // turns its head to us, three quarters toward the way it goes; napping, back to us with its cheek tipped toward
      // the ground; cross, ducked low.
      p.neck.position.copy(torsoAt(NECK_AT, P.arch, at));
      p.neck.rotation.x = -P.tilt;
      const nv = v1.set(P.neck[0], P.neck[1], P.neck[2]);
      p.headPivot.position.copy(nv);
      const len = nv.length();
      p.neckMesh.quaternion.setFromUnitVectors(Y_AXIS, v2.copy(nv).divideScalar(len));
      p.neckMesh.scale.set(1, len, 1);
      // Its breast rides up its neck as it ducks its head, cross.
      p.breast.position.set(0, 0.4, 0.8).addScaledVector(nv, 0.22 * P.arch);
      p.breast.scale.set(5.5, 5.6, 5.2).multiplyScalar(1 - 0.22 * P.arch);
      doze = approach(doze, f.asleep && !f.lying ? 1 : 0, f.dt, 0.2);
      const dozeDeg = !f.motion ? 9 : walking ? keys(DOZE_WALK, g, IN_OUT) : keys(DOZE, (f.age('is-asleep') % 3.6) / 3.6, IN_OUT);
      const dozeDrop = !f.motion || walking ? 1 : keys(DOZE_DROP, (f.age('is-asleep') % 3.6) / 3.6, IN_OUT);
      const nod = walking ? rad(GAIT.nod) * keys(NOD, g, IN_OUT) * onFour : 0;
      const view = -(f.facing + innerTurn) * 0.68 * four * (1 - lie) * (1 - leap) * (1 - rear);
      gaze.set(
        f.pitch + nod + doze * rad(dozeDeg) * 1.3 + lie * NAP_HEAD.pitch - 0.2 * stretch - 0.1 * leap + 0.12 * arch,
        f.yaw + view + lie * NAP_HEAD.yaw,
        f.roll - rad(f.headRoll) + lie * NAP_HEAD.roll,
        'YXZ',
      );
      p.head.quaternion.setFromEuler(gaze);
      p.head.scale.setScalar(P.head);
      p.headPivot.position.y -= doze * dozeDrop * 1.4;
      p.headPivot.position.z -= doze * dozeDrop * 0.6;

      // Ears: perked or drooping, a flick; laid back flat when cross. Cheek tufts fluffing up when cross.
      p.ears.forEach((ear, i) => {
        const flick = i ? f.flickR : f.flickL;
        ear.rotation.set(-0.1 - 0.06 * f.perk - 0.5 * crossed, -0.18 - 0.2 * crossed, 0.34 - 0.08 * f.perk + rad(flick) + 0.56 * crossed);
        ear.scale.y = 1 - 0.18 * crossed;
      });
      for (const m of p.tufts) m.scale.setScalar(m.userData.size * (1 + 0.3 * puff));

      // Haunches: round as it sits, slim on all fours.
      for (const leg of p.hind) leg.haunch.scale.set(...HAUNCH).multiplyScalar(P.haunch);

      // Forelegs: from the pose; swung in the trot; raised to wave, dance and stretch, up and out beside its head (the
      // pad turned to us); the near one stamping when cross; the picture's in the leap.
      const raiseL = jumping ? 0 : f.raiseL;
      const raiseR = dancing ? keys(DANCE_PAW_RIGHT, f.dance, IN_OUT) : 0;
      const stiff = crossed * walkAmt;
      p.front.forEach((leg) => {
        const side = leg.side;
        const i = side < 0 ? 0 : 1;
        const near = (side < 0) === (f.dir > 0);
        const phase = (g + (near ? 0 : 0.5)) % 1;
        const swing = walking ? rad(GAIT.swing) * keys(SWING, phase, LIN) * onFour - rad(5) * stiff : 0;
        const flex = walking ? keys(LIFT, phase, LIN) * onFour : 0;
        const stamp = near ? f.stomp * arch : 0;
        const upper = dirOf(P.front[0] + swing + 0.3 * stamp, P.front[2], side, v1);
        const fore = dirOf(P.front[1] + swing - 1.1 * flex - 0.5 * stamp, P.front[2], side, v2);
        const raise = i ? raiseR : raiseL;
        const r = clamp01(raise / 105);
        if (r > 0) {
          const to = dancing ? DANCING : f.stretch >= 0 ? STRETCHED : RAISED;
          upper.lerp(w1.copy(to.upper).setX(side * Math.abs(to.upper.x)), r).normalize();
          fore.lerp(w1.copy(to.fore).setX(side * Math.abs(to.fore.x)), r).normalize();
          if (!dancing) {
            // The wave swinging its paw side to side about its elbow.
            fore.applyAxisAngle(Z_AXIS, side * rad(Math.max(-14, Math.min(14, raise - 105))) * 1.5 * r);
          } else if (raise > 112) {
            // The whole leg swung higher on the dance's big beats.
            const lift = side * rad(raise - 112) * 0.55;
            upper.applyAxisAngle(Z_AXIS, lift);
            fore.applyAxisAngle(Z_AXIS, lift);
          }
        }
        if (leapArms > 0) {
          upper.lerp(LEAP_FRONT[i].upper, leapArms).normalize();
          fore.lerp(LEAP_FRONT[i].fore, leapArms).normalize();
        }
        // The paw: level on the ground (flipping back as it swings through), its pad to us when raised.
        const pawQ = qb.copy(qLevel[i]);
        if (flex > 0) pawQ.premultiply(qc.setFromAxisAngle(X_AXIS, 1.2 * flex));
        if (stamp > 0) pawQ.premultiply(qc.setFromAxisAngle(X_AXIS, 0.5 * stamp));
        const raised = smooth(0.3, 0.9, r);
        if (raised > 0) pawQ.slerp(pawTurn(v3.set(fore.x, fore.y, 0), Z_AXIS, qc), raised);
        if (leapArms > 0) pawQ.slerp(qLeap[i], leapArms);
        leg.root.rotation.x = -P.tilt;
        leg.root.position.copy(torsoAt(at.set(side * SHOULDER_X, P.shoulder[0], P.shoulder[1]), P.arch, at));
        leg.lift.position.y = (walking ? GAIT.lift * flex * 0.4 : 0) + 2.4 * stamp;
        chain([leg.upper, leg.elbow, leg.wrist], [upper, fore], pawQ);
      });

      // Hind legs: from the pose; swung in the trot; kicking out in the dance; dangling in the leap (one bent).
      p.hind.forEach((leg) => {
        const side = leg.side;
        const i = side < 0 ? 0 : 1;
        const near = (side < 0) === (f.dir > 0);
        const phase = (g + (near ? 0.5 : 0)) % 1;
        const swing = walking ? rad(GAIT.swingBack) * keys(SWING, phase, LIN) * onFour + rad(6) * stiff : 0;
        const flex = walking ? keys(LIFT, phase, LIN) * onFour : 0;
        const kick = i ? f.kickR : f.kickL;
        let [t, s, m, out] = P.hind;
        if (leap > 0) {
          const L = LEAP_HIND[i];
          t = lerp(t, L[0], leap);
          s = lerp(s, L[1], leap);
          m = lerp(m, L[2], leap);
          out = lerp(out, L[3], leap);
        }
        const thigh = dirOf(t + swing, out, side, v1);
        const shank = dirOf(s + swing - 0.7 * flex, out, side, v2);
        const meta = dirOf(m + swing + 0.6 * flex, out, side, v3);
        if (kick) for (const d of [thigh, shank, meta]) d.applyAxisAngle(Z_AXIS, -rad(kick) * rear);
        const pawQ = qb.copy(qLevel[i]);
        if (flex > 0) pawQ.premultiply(qc.setFromAxisAngle(X_AXIS, 0.9 * flex));
        if (leap > 0) pawQ.slerp(qLeapHind[i], leap);
        leg.root.rotation.x = -P.tilt;
        leg.root.position.copy(torsoAt(at.set(side * HIP_X, P.hip[0], P.hip[1]), P.arch, at));
        leg.lift.position.y = (walking ? GAIT.lift * flex * 0.45 : 0) + (Math.abs(kick) / 16) * 2.2 * rear;
        chain([leg.thigh, leg.knee, leg.hock, leg.ankle], [thigh, shank, meta], pawQ);
      });

      // The tail: blended from its poses, riding on the torso; swinging with the trot and swaying as it stands;
      // swishing to the dance and lashing when cross; its tip curling now and then and twitching in a dream; puffed up
      // straight and bristling when cross.
      onTorso(P, TAIL_AT, tailRoot);
      tailRoot.y -= bob;
      let swish = 0;
      if (dancing) swish = -rad(keys(DANCE_SWISH, f.dance, IN_OUT)) * rear;
      else if (f.angry && f.motion) swish = -rad(keys(LASH, (f.age('is-angry') % 3.2) / 3.2, IN_OUT)) * arch;
      const sway = walking
        ? rad(GAIT.tailSway) * keys(TAIL_SWAY, g, IN_OUT) * onFour * (1 - 0.6 * crossed)
        : f.motion && f.on('is-standing')
          ? rad(GAIT.tailSway) * keys(TAIL_SWAY, (f.t % 2.4) / 2.4, IN_OUT) * onFour * (1 - crossed)
          : 0;
      const sitSway = f.motion && !f.asleep && !f.angry ? rad(keys(SWAY, (f.t % 5.6) / 5.6, IN_OUT)) * (1 - f.stand) * (1 - lie) * (1 - leap) * (1 - rear) : 0;
      const pts = tailCurve.points;
      for (let k = 0; k < pts.length; k++) {
        const o = pts[k].copy(TAIL_SIT[k]).lerp(TAIL_STAND[k], f.stand).lerp(TAIL_PUFF[k], puff * (1 - leap)).lerp(TAIL_REAR[k], rear).lerp(TAIL_LEAP[k], leap).lerp(TAIL_NAP[k], lie);
        if (sway) o.applyAxisAngle(X_AXIS, sway);
        if (swish) o.applyAxisAngle(Z_AXIS, swish);
        if (sitSway) o.applyAxisAngle(Y_AXIS, sitSway);
        o.add(tailRoot);
      }
      tailCurve.updateArcLengths();
      for (let k = 0; k <= TAIL_BONES; k++) tailCurve.getPointAt(k / TAIL_BONES, tailPts[k]);
      // The tip curling (bending a little more at each bone).
      let curl = 0;
      const tipped = Math.max(f.once('is-twitch-right', 0.9), f.jump);
      if (tipped >= 0) curl = rad(keys(TIP_FLICK, tipped, IN_OUT));
      else if (f.motion && !f.asleep && !f.angry && !f.on('is-standing')) curl = rad(keys(CURL, (f.t % 6.4) / 6.4, IN_OUT));
      curl += -rad(f.dream) * 1.6;
      curl *= 1 - puff;
      if (Math.abs(curl) > 1e-4) {
        const from = Math.round(TAIL_BONES * 0.6);
        const n = TAIL_BONES - from;
        for (let k = from; k < TAIL_BONES; k++) {
          const dir = v1.subVectors(tailPts[k + 1], tailPts[k - 1]).normalize();
          const axis = v2.crossVectors(dir, Y_AXIS);
          if (axis.lengthSq() < 1e-4) axis.copy(Z_AXIS);
          axis.normalize();
          const step = (curl * 2 * (k - from + 1)) / (n * (n + 1));
          for (let j = k + 1; j <= TAIL_BONES; j++) tailPts[j].sub(tailPts[k]).applyAxisAngle(axis, step).add(tailPts[k]);
        }
      }
      for (let k = 0; k <= TAIL_BONES; k++) {
        const a = tailPts[Math.max(0, k - 1)];
        const b = tailPts[Math.min(TAIL_BONES, k + 1)];
        tailTan[k].subVectors(b, a).normalize();
      }
      // Bones along the curve, each turned by carrying the last one's frame along (so the tail never twists).
      tailNorm.copy(Y_AXIS).addScaledVector(tailTan[0], -tailTan[0].y);
      if (tailNorm.lengthSq() < 1e-4) tailNorm.set(0, 0, -1);
      tailNorm.normalize();
      const bristle = 1 + 0.95 * puff;
      for (let k = 0; k <= TAIL_BONES; k++) {
        if (k > 0) {
          const axis = v1.crossVectors(tailTan[k - 1], tailTan[k]);
          const sn = axis.length();
          if (sn > 1e-6) tailNorm.applyAxisAngle(axis.divideScalar(sn), Math.atan2(sn, tailTan[k - 1].dot(tailTan[k])));
        }
        const tt = tailTan[k];
        const x = v2.crossVectors(tt, tailNorm).normalize();
        const z = v3.crossVectors(x, tt);
        const b = p.bones[k];
        b.position.copy(tailPts[k]);
        b.quaternion.setFromRotationMatrix(M4.makeBasis(x, tt, z));
        const u = k / TAIL_BONES;
        const fluff = lerp(1, bristle, smooth(0.04, 0.25, u) * (1 - 0.3 * smooth(0.85, 1, u)));
        b.scale.set(fluff, 1, fluff);
      }
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      p.fig.updateWorldMatrix(true, true);
      const earTop = Math.max(...p.ears.map((e) => e.localToWorld(v1.set(0, p.EAR.h + 1.6, 0)).y));
      const toe = Math.min(...[...p.front, ...p.hind].map((l) => l.paw.localToWorld(v1.set(0, -1.7, 0)).y));
      const headY = p.head.localToWorld(v1.set(0, 0, 0)).y;
      return { gait: r(lastGait), arch: r(lastArch), tail: r(tailCurve.getLength()), earTop: r(earTop), toe: r(toe), head: r(headY) };
    },
  };
  return model;
};
