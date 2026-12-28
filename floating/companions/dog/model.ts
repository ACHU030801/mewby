/**
 * The Dog in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * Built here from rounded shapes, with no files: a navy puppy with a soft velvety sheen, big floppy ears darker than
 * its coat (soft flaps following its skull from a fold high on its crown, reaching out as far as the flat ears do, the
 * lower half hanging free), round tapering forelegs, a white muzzle that
 * stands out a little with a glossy black nose on it, a white chest (the flat bib pressed onto its body as it sits,
 * fading as it stands, when only the front of its chest is white), legs with white socks and white paws (pink pads
 * under the front ones), and a tail with a white tip (a skinned tube, so it can wag, stand up behind it and curl round
 * its side for a nap). Its face is the flat dog's own face: the same paths (blaze, tan brows,
 * eyes, happy, shut and cross eyes, blush, mouths), drawn into a texture and pressed onto the head and the muzzle.
 * Units are the flat drawing's 64-unit grid: x across from its middle, y up from the ground under it, z toward the
 * viewer.
 *
 * Its body is posed from four pose tables (SIT, STAND, REAR for the dance on its hind legs, NAP), blended each frame:
 * sit -> stand by `stand`, -> rear by `up` while it dances, -> nap by `lie`. The torso is one rigid lathe, its spine
 * along its own +y and its belly along +z; its neck, front legs and hind legs hang from points on it, turned so their
 * poses are written in the figure's own space. On four legs it trots from `gait` exactly as ../gaits/quadruped.css
 * (with the dog's numbers from its life.css) moves the flat side-on dog.
 */
import {
  Bone,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  Raycaster,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  SplineCurve,
  CatmullRomCurve3,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Uint16BufferAttribute,
  Vector2,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type LifeFrame, type Model, type ModelFactory } from '../3d/kit';
import { CHEER, IN, IN_OUT, LIN, OUT, approach, bezier, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { DOG, dogEyes } from './art';

/* ---------------- the flat drawing's shapes ---------------- */

// Copied from art.tsx (which keeps them to itself): its outlines and the paths of its face.
/** The right half of its head, top to chin. */
const HEAD = 'M32 8C40.8 8 48 13.4 48.6 21.4C49 26.6 46.8 31.2 42.6 33.6C39.6 35.3 36 35.8 32 35.8';
const EAR =
  'M25.2 10.6C23.2 8.9 19.6 8.5 16.6 9.8C12.8 11.4 10.3 15.2 9.7 19.8C9.1 24.4 9.4 29 10.9 32.2C12.1 34.6 14.6 35.5 16.6 34.2C18.4 33 18.9 30.4 18.9 27.8C18.9 24.4 19 21.2 19.8 18.6C20.8 15.4 22.8 12.7 25.2 10.6Z';
const BLAZE = 'M32 11.4C33.2 11.4 33.8 12.6 33.9 14.4L34.5 22.2C34.7 24 33.6 24.8 32 24.8C30.4 24.8 29.3 24 29.5 22.2L30.1 14.4C30.2 12.6 30.8 11.4 32 11.4Z';
const MUZZLE =
  'M32 23C34.6 23 36 24.6 37.2 25.6C40 25.8 42.2 27.8 42 30.6C41.8 33.8 38.4 35.7 32 35.7C25.6 35.7 22.2 33.8 22 30.6C21.8 27.8 24 25.8 26.8 25.6C28 24.6 29.4 23 32 23Z';
const CHIN_SHADE = 'M23.6 33.4C26 35 28.8 35.7 32 35.7C35.2 35.7 38 35 40.4 33.4C37.8 34.4 35 34.8 32 34.8C29 34.8 26.2 34.4 23.6 33.4Z';
const HAPPY = 'M21.8 23Q25.6 18.8 29.4 23';
const SHUT = 'M21.8 22.2Q25.6 25.4 29.4 22.2';
const GLARE_EYE = 'M21.4 19.8L29.8 22.6C29.6 24.6 27.9 26 25.7 26C23.1 26 21.3 23.6 21.4 19.8Z';
const GLARE_LID = 'M20.6 19.2L30.6 22.6';
const GLARE_BROW = 'M19.8 17.6C23.4 17 27.4 18.6 30.6 21C31.1 21.6 30.7 22.5 29.8 22.3C26.8 21.4 23.6 20.6 20.6 20.2C19.4 19.9 19 18 19.8 17.6Z';
const CREASES = 'M31.2 19.4L31.6 21.2M32.8 19.4L32.4 21.2';
const SMILE = 'M32 29.7V30.8M32 30.8C31.4 32.1 29.6 32.5 28.4 31.5M32 30.8C32.6 32.1 34.4 32.5 35.6 31.5';
const GRIN_LINE = 'M32 29.6V30.9';
const GRIN_MOUTH = 'M28.3 30.9C30.6 31.5 33.4 31.5 35.7 30.9C35.7 33.5 34.1 35.1 32 35.1C29.9 35.1 28.3 33.5 28.3 30.9Z';
const GRIN_TONGUE = 'M29.8 33.9C30.4 33.2 31.2 32.9 32 32.9C32.8 32.9 33.6 33.2 34.2 33.9C33.6 34.6 32.8 35 32 35C31.2 35 30.4 34.6 29.8 33.9Z';
const FROWN = 'M32 29.7V31M29.3 33.3Q32 30.6 34.7 33.3';
const CHEST = 'M32 32.2C36.6 32.2 39.8 35.4 40 40.2C40.2 45.2 37.2 50.2 32 53.8C26.8 50.2 23.8 45.2 24 40.2C24.2 35.4 27.4 32.2 32 32.2Z';
const CHEST_LINES = 'M28.6 46.2Q32 48.4 35.4 46.2M29.4 49.6Q32 51.2 34.6 49.6';
// Its tail: rising behind its right haunch as it sits; up behind it side on (the flat side figure faces right).
const TAIL: [number, number][] = [[43.2, 55.8], [51.8, 56.2], [57.8, 47.6], [53.8, 36.8]];
const SIDE_TAIL: [number, number][] = [[16.8, 40.2], [11.4, 38.4], [8, 30.6], [10.8, 22.8]];

/** Points along an absolute SVG path of M, L, C, S and Q commands (n to a curve), on the 64-unit grid. */
function trace(d: string, n = 10): Vector2[] {
  const out: Vector2[] = [];
  let cur = new Vector2();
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
      cur = p3;
    };
    if (cmd === 'M' || cmd === 'L') {
      cur = at(0);
      out.push(cur.clone());
    } else if (cmd === 'C') {
      for (let i = 0; i + 5 < v.length; i += 6) cubic(at(i), at(i + 2), at(i + 4));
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
/** A point along a cubic bezier given as four grid points. */
function bez(c: [number, number][], t: number) {
  const u = 1 - t;
  const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return new Vector2(k.reduce((s, w, i) => s + w * c[i][0], 0), k.reduce((s, w, i) => s + w * c[i][1], 0));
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
/** Where a horizontal line at grid height gy crosses a closed outline: its leftmost and rightmost x. */
function span(ring: Vector2[], gy: number): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    if ((a.y - gy) * (b.y - gy) > 0 || a.y === b.y) continue;
    const x = lerp(a.x, b.x, (gy - a.y) / (b.y - a.y));
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  if (lo > hi) {
    // At the very top or bottom: the nearest point.
    let best = ring[0];
    for (const p of ring) if (Math.abs(p.y - gy) < Math.abs(best.y - gy)) best = p;
    return [best.x, best.x];
  }
  return [lo, hi];
}

/** A decal without the triangles that face more than about 70 degrees away from where it was pressed from (so it
 *  does not smear along the sides it only grazes). */
function facing(g: BufferGeometry, toward: Vector3, min = 0.34) {
  const p = g.attributes.position;
  const keep: number[][] = [[], [], []];
  const names = ['position', 'normal', 'uv'] as const;
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    if (b.cross(c).normalize().dot(toward) < min) continue;
    names.forEach((n, k) => {
      const attr = g.attributes[n];
      for (let j = i; j < i + 3; j++) for (let e = 0; e < attr.itemSize; e++) keep[k].push(attr.array[j * attr.itemSize + e]);
    });
  }
  const out = new BufferGeometry();
  names.forEach((n, k) => out.setAttribute(n, new Float32BufferAttribute(keep[k], g.attributes[n].itemSize)));
  return out;
}

/* ---------------- where things are ---------------- */

/** The middle of its head on the grid (its widest), and how deep the head is for its width. */
const HEAD_MID = 21.4;
const HEAD_DEPTH = 0.84;
// The face sits in front of the head's outline, so it is pressed on a touch smaller (FACE_SCALE) and lower (FACE_DROP)
// to come out at the flat face's size and place through the camera's perspective (as the panda's).
const FACE_SCALE = 0.955;
const FACE_DROP = 0.4;
const faceX = (gx: number) => (gx - 32) * FACE_SCALE;
const faceY = (gy: number) => (HEAD_MID - gy) * FACE_SCALE + FACE_DROP;
/** From the neck it turns about to the middle of its head. */
const HEAD_OFF = new Vector3(0, 10.6, 3.2);
/** The torso: a lathe along its own y, wider (x) than deep (z). */
const TORSO_SX = 1.28;
/** Leg lengths: front shoulder to elbow and elbow to wrist; hind hip to hock and hock to paw. */
const FRONT = { l1: 9.4, l2: 9.0 };
const BACK = { l1: 8.0, l2: 9.0 };
/** Its nap: the whole figure turned to its right (head to our left, its back behind), as the flat drawing curls up. */
const NAP_TURN = -1.0;

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);
const DOWN = new Vector3(0, -1, 0);

/* ---------------- its poses ---------------- */

/** A leg's pose: the upper bone's swing (+ back), the lower bone's bend from it (+ back), out to the side and turned
 *  out (radians, for the leg on its right, -x; mirrored for the other), and the paw's tilt (+ sole turning back). */
interface LegPose {
  a1: number;
  a2: number;
  splay: number;
  yaw: number;
  tilt: number;
}
/** One pose of the whole body, in the figure's own space (facing +z, before it turns). Points are for its right
 *  side (-x) and are mirrored for its left; the tail runs from its root through these points. */
interface PoseSpec {
  at: [number, number, number];
  tilt: number;
  roll?: number;
  neck: [number, number, number];
  shoulder: [number, number, number];
  hip: [number, number, number];
  front: LegPose;
  back: LegPose;
  pitch: number;
  tail: [number, number, number][];
}
/** Where the tail leaves its body, in the torso's own space (low on its back, at the rump). */
const TAIL_ROOT = new Vector3(0, -13, -4.5);

const SIT: PoseSpec = {
  at: [0, 17.4, -2.5],
  tilt: 0.5,
  neck: [0, 29.6, 1.2],
  shoulder: [-7.1, 21.2, 8.2],
  hip: [-10.4, 9.8, -6.2],
  front: { a1: 0, a2: 0, splay: 0.02, yaw: 0, tilt: 0 },
  back: { a1: -1.32, a2: 0.34, splay: 0.05, yaw: 0.42, tilt: 0 },
  pitch: 0,
  // Out from behind its right haunch along the ground and curling up (the flat TAIL), a little behind it.
  tail: [
    [5.5, 5.4, -12.6],
    ...[0, 0.2, 0.4, 0.6, 0.8, 1].map((t, i): [number, number, number] => {
      const p = bez(TAIL, t);
      return [p.x - 32, 61.6 - p.y, -10.6 + i * 1.6];
    }),
  ],
};
const STAND: PoseSpec = {
  at: [0, 18.4, -1.4],
  tilt: Math.PI / 2,
  neck: [0, 24.6, 11.6],
  shoulder: [-5.8, 20.9, 9.2],
  hip: [-6.3, 19.2, -12.6],
  front: { a1: 0, a2: 0, splay: 0.03, yaw: 0, tilt: 0 },
  back: { a1: -0.16, a2: 0.32, splay: 0.03, yaw: 0, tilt: 0 },
  pitch: -0.05,
  // Up behind it (the flat SIDE_TAIL, its x along the body).
  tail: [0.12, 0.3, 0.5, 0.7, 0.86, 1].map((t): [number, number, number] => {
    const p = bez(SIDE_TAIL, t);
    return [0, 61.6 - p.y, p.x - 32];
  }),
};
const REAR: PoseSpec = {
  at: [0, 26, -3],
  tilt: 0.15,
  neck: [0, 38.7, -3],
  shoulder: [-7.1, 33.2, 5.7],
  hip: [-6.6, 19.6, -4],
  front: { a1: -0.9, a2: 1.1, splay: 0.05, yaw: 0, tilt: 0 },
  back: { a1: -0.12, a2: 0.24, splay: 0.06, yaw: 0.12, tilt: 0 },
  pitch: 0,
  tail: [],
};
const NAP: PoseSpec = {
  at: [0, 9.4, -10],
  tilt: Math.PI / 2 + 0.04,
  roll: 0.45,
  neck: [0, 7.4, 4.5],
  shoulder: [-5, 9.6, 2.8],
  hip: [-7, 8.2, -20],
  front: { a1: 0.62, a2: -2.2, splay: 0.04, yaw: 0.06, tilt: 0 },
  back: { a1: -1.5, a2: 2.7, splay: 0.12, yaw: 0.22, tilt: 0 },
  pitch: 0.16,
  // Down from its rump and round its left side (toward the viewer as it lies turned), the white tip curling up.
  tail: [
    [5, 8, -25],
    [10.5, 3.2, -21],
    [13.4, 2.6, -13],
    [13.6, 2.8, -5],
    [12.6, 3.6, 0.6],
    [11.8, 7.6, 2.6],
  ],
};

/** A pose made ready: its points in the torso's own space. */
interface Pose {
  at: Vector3;
  tilt: number;
  roll: number;
  neck: Vector3;
  shoulder: Vector3;
  hip: Vector3;
  front: LegPose;
  back: LegPose;
  pitch: number;
}
/** The torso's turn for a tilt (about x) and a roll about its own spine. */
const torsoTurn = (out: Quaternion, tilt: number, roll: number) => out.setFromAxisAngle(X_AXIS, tilt).multiply(new Quaternion().setFromAxisAngle(Y_AXIS, roll));
function ready(p: PoseSpec): Pose {
  const at = new Vector3(...p.at);
  const back = torsoTurn(new Quaternion(), p.tilt, p.roll ?? 0).invert();
  const local = (v: [number, number, number]) => new Vector3(...v).sub(at).applyQuaternion(back);
  return { at, tilt: p.tilt, roll: p.roll ?? 0, neck: local(p.neck), shoulder: local(p.shoulder), hip: local(p.hip), front: { ...p.front }, back: { ...p.back }, pitch: p.pitch };
}
/** The tail's line in the torso's own space for a pose: from its root, through the pose's points. */
function tailLine(p: PoseSpec) {
  const at = new Vector3(...p.at);
  const back = torsoTurn(new Quaternion(), p.tilt, p.roll ?? 0).invert();
  return [TAIL_ROOT.clone(), ...p.tail.map((v) => new Vector3(...v).sub(at).applyQuaternion(back))];
}
const mixLeg = (o: LegPose, a: LegPose, b: LegPose, t: number) => {
  o.a1 = lerp(a.a1, b.a1, t);
  o.a2 = lerp(a.a2, b.a2, t);
  o.splay = lerp(a.splay, b.splay, t);
  o.yaw = lerp(a.yaw, b.yaw, t);
  o.tilt = lerp(a.tilt, b.tilt, t);
};
function mix(o: Pose, a: Pose, b: Pose, t: number) {
  o.at.lerpVectors(a.at, b.at, t);
  o.tilt = lerp(a.tilt, b.tilt, t);
  o.roll = lerp(a.roll, b.roll, t);
  o.neck.lerpVectors(a.neck, b.neck, t);
  o.shoulder.lerpVectors(a.shoulder, b.shoulder, t);
  o.hip.lerpVectors(a.hip, b.hip, t);
  mixLeg(o.front, a.front, b.front, t);
  mixLeg(o.back, a.back, b.back, t);
  o.pitch = lerp(a.pitch, b.pitch, t);
}
/** Which way a bone points (from down), swung by a1 about x, out by splay about z, turned by yaw about y. */
const legDir = (out: Vector3, a1: number, splay: number, yaw: number) =>
  out.copy(DOWN).applyAxisAngle(X_AXIS, a1).applyAxisAngle(Z_AXIS, splay).applyAxisAngle(Y_AXIS, yaw);

// Cross: forelegs folded over its chest, elbows out past its sides, white paws tucked in: each upper leg out and
// down to its elbow, each forearm across its chest (the one from our left higher and in front), in the figure's space.
const CROSS = {
  upper: [new Vector3(-0.72, -0.64, 0.28).normalize(), new Vector3(0.62, -0.78, 0.12).normalize()],
  fore: [new Vector3(1, 0.02, 0.14).normalize(), new Vector3(-1, -0.11, 0.12).normalize()],
};

/* ---------------- motion, from its flat life ---------------- */

const CSS_OUT = bezier(0, 0, 0.58, 1);
// The trot (../gaits/quadruped.css): a leg planted ahead (+1) pushed back along the ground (to -1, linear), lifted and
// swung through (ease-in, then ease-out); the body lowest as each pair plants, the head nodding with it.
const SWING: Key[] = [[0, 1, LIN], [0.5, -1, IN], [0.75, 0, CSS_OUT], [1, 1]];
const LIFT: Key[] = [[0, 0, LIN], [0.5, 0, IN], [0.75, 1, CSS_OUT], [1, 0]];
const BOB: Key[] = [[0, 1, CSS_OUT], [0.25, 0, IN], [0.5, 1, CSS_OUT], [0.75, 0, IN], [1, 1]];
const NOD: Key[] = [[0, 1], [0.25, -0.5], [0.5, 1], [0.75, -0.5], [1, 1]];
/** The dog's numbers for it (its life.css): swings, lift, bob and nod. */
const TROT = { front: rad(24), back: rad(21), lift: 2, bob: 1, nod: 3 };
// Its tail (dog/life.css): a wag about its root sitting (dg-wag), side on twice a step (dg-side-wag).
const WAG: Key[] = [[0, -9], [0.5, 9], [1, -9]];
const SIDE_WAG: Key[] = [[0, -12], [0.25, 10], [0.5, -12], [0.75, 10], [1, -12]];
// Its ears (dog/life.css): flying up in the jump, flopping to the dance's beat, bouncing as it trots.
const EAR_JUMP: Key[] = [[0, 0], [0.16, -6], [0.46, 30], [0.62, 30], [0.86, -8], [1, 0]];
const FLOP: Key[] = [[0, 16], [0.5, -4], [1, 16]];
const BOUNCE: Key[] = [[0, -3], [0.25, 14], [0.5, -3], [0.75, 14], [1, -3]];
// The other front paw up in the dance (quad-dance-paw), its pad showing.
const DANCE_PAW_R: Key[] = [
  [0, 0],
  [0.08, 120],
  ...[0.125, 0.25, 0.375, 0.5, 0.625, 0.75].map((at): Key => [at, 112]),
  ...[0.1875, 0.3125, 0.4375, 0.5625, 0.6875].map((at): Key => [at, 138]),
  [0.82, 150],
  [0.92, 150],
  [1, 0],
].sort((a, b) => a[0] - b[0]) as Key[];
// Dozing on its feet (quad-doze, quad-doze-walk): its head sinking and jerking back up.
const DOZE: Key[] = [[0, 9], [0.7, 13], [0.8, 3], [1, 9]];
const DOZE_WALK: Key[] = [[0, 9], [0.25, 5], [0.5, 9], [0.75, 5], [1, 9]];
// Panting, its tongue bobs (dg-pant); waking, it stretches up tall.
const PANT: Key[] = [[0, 1], [0.5, 1.14], [1, 1]];
const STRETCHING: Key[] = [[0, 0], [0.35, 1], [0.65, 1], [1, 0]];
/** How far a front leg swings out to the side for an arm raised this far (the flat dog's own: a wave to 146°). */
const raiseAngle = (deg: number) => {
  const a = deg * 1.28;
  return rad(a < 148 ? a : 148 + (a - 148) * 0.25);
};

/* ---------------- the face, drawn as the flat dog's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 14, y: 8, w: 36, h: 30, px: 16 };
const P2 = (d: string) => new Path2D(d);
const PATH = {
  blaze: P2(BLAZE),
  muzzle: P2(MUZZLE),
  chin: P2(CHIN_SHADE),
  happy: [P2(HAPPY), P2(mirror(HAPPY))],
  shut: [P2(SHUT), P2(mirror(SHUT))],
  glareEye: [P2(GLARE_EYE), P2(mirror(GLARE_EYE))],
  glareLid: [P2(GLARE_LID), P2(mirror(GLARE_LID))],
  glareBrow: [P2(GLARE_BROW), P2(mirror(GLARE_BROW))],
  creases: P2(CREASES),
  smile: P2(SMILE),
  grinLine: P2(GRIN_LINE),
  grin: P2(GRIN_MOUTH),
  grinTongue: P2(GRIN_TONGUE),
  frown: P2(FROWN),
};

function drawFace(ctx: CanvasRenderingContext2D, f: Face, perk: number) {
  const s = FACE.px;
  const d = DOG;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -FACE.x * s, -FACE.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const radial = (x: number, y: number, r: number, stops: [number, string][]) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [at, c] of stops) g.addColorStop(at, c);
    return g;
  };
  const white = (x: number, y: number, r: number) =>
    radial(x, y, r, [
      [0, d.light],
      [0.6, d.fur],
      [1, d.furShade],
    ]);
  const tan = (x: number, y: number, r: number) =>
    radial(x, y, r, [
      [0, d.tanLight],
      [0.55, d.tan],
      [1, d.tanDeep],
    ]);
  const iris = (x: number, y: number, r: number) =>
    radial(x, y, r, [
      [0, d.irisLight],
      [0.55, C.marigold],
      [1, d.irisDeep],
    ]);
  const ellipse = (x: number, y: number, rx: number, ry: number, rot = 0) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  };
  const squash = (cx: number, cy: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1 - 0.9 * f.lid);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };

  // The white blaze down its forehead into the muzzle (which stands out from the face, white of its own).
  ctx.fillStyle = white(31.2, 13.6, 13);
  ctx.fill(PATH.blaze);
  ctx.fillStyle = white(29.4, 26.4, 14);
  ctx.fill(PATH.muzzle);
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = d.furShade;
  ctx.fill(PATH.chin);
  ctx.globalAlpha = 1;

  if (f.eyes === 'glare') {
    // Cross: each eye cut flat by a lid slanting down to its nose, its tan brow knitted down hard on it.
    [25.8, 38.2].forEach((cx, i) =>
      squash(cx, 23, () => {
        ctx.fillStyle = iris(cx + (i ? 0.6 : -0.6), 21.6, 5);
        ctx.fill(PATH.glareEye[i]);
        ctx.save();
        ctx.clip(PATH.glareEye[i]);
        ctx.fillStyle = C.ink;
        ellipse(cx + f.px * 0.6, 23.4 + f.py * 0.4, 1.25, 2.3);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = C.white;
        ellipse(i ? 37.1 : 26.9, 24, 0.5, 0.5);
        ctx.fill();
      }),
    );
    for (const i of [0, 1]) {
      ctx.strokeStyle = d.brow;
      ctx.lineWidth = 1.3;
      ctx.stroke(PATH.glareLid[i]);
      ctx.fillStyle = tan(i ? 38.6 : 25.4, 18.6, 6.5);
      ctx.fill(PATH.glareBrow[i]);
    }
    ctx.strokeStyle = d.furShade;
    ctx.lineWidth = 0.55;
    ctx.stroke(PATH.creases);
  } else {
    // Tan brow spots, lifting as it perks up.
    for (const [cx, rot] of [
      [24.8, -10],
      [39.2, 10],
    ]) {
      const cy = 15.8 - perk * 1.2;
      ctx.fillStyle = tan(cx - 0.5, cy - 0.5, 2.6);
      ellipse(cx, cy, 2.35, 1.5, rad(rot));
      ctx.fill();
    }
    if (f.eyes === 'open') {
      for (const e of dogEyes) {
        // A warm glow round each eye.
        ctx.fillStyle = radial(e.cx, e.cy, e.ry + 1.4, [
          [0.6, 'rgb(242 176 53 / 0.3)'],
          [1, 'rgb(242 176 53 / 0)'],
        ]);
        ellipse(e.cx, e.cy, e.rx + 1.5, e.ry + 1.4);
        ctx.fill();
        squash(e.cx, e.cy + e.ry * 0.1, () => {
          const ring = new Path2D();
          ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
          ctx.fillStyle = iris(e.cx - 0.3, e.cy - 0.6, e.ry * 1.6);
          ctx.fill(ring);
          ctx.save();
          ctx.clip(ring);
          ctx.fillStyle = C.ink;
          ellipse(e.cx + f.px * 1.3, e.cy + f.py, e.pupil!.rx, e.pupil!.ry);
          ctx.fill();
          // The top of the iris shaded under its lid.
          ctx.globalAlpha = 0.3;
          ctx.fillStyle = d.navyDeep;
          ellipse(e.cx, e.cy - e.ry * 1.05, e.rx * 1.2, e.ry * 0.6);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.restore();
          ctx.fillStyle = C.white;
          ellipse(e.cx + e.glint.dx, e.cy + e.glint.dy, e.glint.r, e.glint.r);
          ctx.fill();
          if (e.glint2) {
            ctx.globalAlpha = 0.85;
            ellipse(e.cx + e.glint2.dx, e.cy + e.glint2.dy, e.glint2.r, e.glint2.r);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        });
      }
    } else {
      const happy = f.eyes === 'happy';
      ctx.strokeStyle = happy ? C.marigold : C.smoke;
      ctx.lineWidth = happy ? 1.9 : 1.5;
      for (const p of happy ? PATH.happy : PATH.shut) ctx.stroke(p);
    }
  }

  // Rosy cheeks.
  for (const cx of [20.6, 43.4]) {
    ctx.save();
    ctx.translate(cx, 29.6);
    ctx.scale(f.swell * 2.8, f.swell * 1.75);
    ctx.globalAlpha = f.blush;
    ctx.fillStyle = radial(0, 0, 1, [
      [0, d.blush],
      [1, 'rgb(255 138 164 / 0)'],
    ]);
    ellipse(0, 0, 1, 1);
    ctx.fill();
    ctx.restore();
  }

  // Its mouth: the resting smile, an open grin with its tongue (a wide yawn as it wakes), or a frown.
  if (f.mouth === 'grin') {
    ctx.save();
    if (f.eyes === 'shut') {
      ctx.translate(32, 29.6);
      ctx.scale(1.25, 1.5);
      ctx.translate(-32, -29.6);
    }
    ctx.strokeStyle = d.line;
    ctx.lineWidth = 0.85;
    ctx.stroke(PATH.grinLine);
    ctx.fillStyle = d.mouth;
    ctx.fill(PATH.grin);
    ctx.fillStyle = radial(31.6, 33.4, 2.2, [
      [0, d.tongueLight],
      [0.55, d.tongue],
      [1, d.tongueDeep],
    ]);
    ctx.fill(PATH.grinTongue);
    ctx.restore();
  } else {
    ctx.strokeStyle = d.line;
    ctx.lineWidth = f.mouth === 'frown' ? 0.95 : 0.85;
    ctx.stroke(f.mouth === 'frown' ? PATH.frown : PATH.smile);
  }
}

/** Its white chest, as the flat drawing paints it, with soft fur lines and a shadow under its chin. */
const CHEST_BOX = { x: 22, y: 30, w: 20, h: 26, px: 14 };
function drawChest(ctx: CanvasRenderingContext2D) {
  const s = CHEST_BOX.px;
  const d = DOG;
  ctx.setTransform(s, 0, 0, s, -CHEST_BOX.x * s, -CHEST_BOX.y * s);
  const g = ctx.createRadialGradient(29.6, 37.6, 0, 29.6, 37.6, 19);
  g.addColorStop(0, d.light);
  g.addColorStop(0.6, d.fur);
  g.addColorStop(1, d.furShade);
  ctx.fillStyle = g;
  ctx.fill(P2(CHEST));
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = d.furShade;
  ctx.lineWidth = 0.7;
  ctx.stroke(P2(CHEST_LINES));
  ctx.globalAlpha = 1;
}

/* ---------------- the model ---------------- */

/** A leg: a root at its shoulder or hip, the lower bone from its elbow or hock, the paw at its wrist. */
interface Leg {
  root: Group;
  knee: Group;
  lower: Group;
  wrist: Group;
  pads: Group | null;
  l1: number;
  l2: number;
}

function buildDog(faceTexture: Texture, chestTexture: Texture) {
  const unit = new SphereGeometry(1, 36, 24);
  const NAVY = '#232c52';
  const WHITE = '#f2f4f9';
  const coat = new MeshPhysicalMaterial({ color: NAVY, roughness: 0.6, sheen: 0.9, sheenRoughness: 0.36, sheenColor: '#5d6dc6' });
  const earCoat = new MeshPhysicalMaterial({ color: '#151b35', roughness: 0.55, sheen: 1, sheenRoughness: 0.34, sheenColor: '#46549c' });
  const white = new MeshPhysicalMaterial({ color: WHITE, roughness: 0.8, sheen: 0.5, sheenRoughness: 0.5, sheenColor: '#ffffff' });
  const pad = new MeshStandardMaterial({ color: '#f6b2c4', roughness: 0.55 });
  const noseMat = new MeshPhysicalMaterial({ color: '#171b2e', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 });
  const tongueMat = new MeshPhysicalMaterial({ color: '#ff8094', roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  // Socks, boots and the tail's tip: the coat with white painted on by vertex.
  const painted = coat.clone();
  painted.color.set('#ffffff');
  painted.vertexColors = true;
  const navyColor = new Color(NAVY);
  const whiteColor = new Color(WHITE);
  const decal = (map: Texture) =>
    new MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.72,
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: 0.14,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
  const faceMat = decal(faceTexture);
  // Its bib, fading as it stands (on four legs only the front of its chest is white).
  const chestMat = decal(chestTexture);

  const ball = (mat: Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => {
    const m = new Mesh(unit, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  };
  /** A limb bone: a lathe down its own -y from a profile of [radius, y], white below `whiteBelow`. */
  /** (Its sock's top rises a little at the front, as the flat drawing's, so it reads wrapping round the leg.) */
  const limb = (profile: [number, number][], whiteBelow: number | null) => {
    const pts = new SplineCurve(profile.map(([r, y]) => new Vector2(r, y)).reverse()).getSpacedPoints(96);
    const g = new LatheGeometry(pts, 32, Math.PI);
    relight(g, 32, pts.length);
    if (whiteBelow === null) return new Mesh(g, coat);
    const p = g.attributes.position;
    const colors: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getZ(i)) || 1;
      const top = whiteBelow + 1.0 * Math.max(0, p.getZ(i) / r) ** 1.5;
      const c = navyColor.clone().lerp(whiteColor, smooth(top + 0.45, top - 0.45, p.getY(i)));
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    return new Mesh(g, painted);
  };

  // The figure stands on the ground at its middle. Inside it the body sways and shakes about the ground; the torso
  // inside that is posed from the pose tables, and everything else hangs from it.
  const fig = new Group();
  const sway = new Group();
  fig.add(sway);
  const torso = new Group();
  sway.add(torso);

  // The body: a lathe along the torso's own y, rump (-y) to chest (+y), breathing about its rump.
  const breath = new Group();
  breath.position.y = -15;
  torso.add(breath);
  const bodyProfile = new SplineCurve(
    [
      [0.01, -17.6],
      [5, -16.6],
      [7.9, -14.6],
      [9.4, -11.4],
      [9.7, -7.6],
      [9.2, -2.6],
      [8.6, 2.4],
      [8.5, 7.4],
      [8.6, 11],
      [8, 14.2],
      [5.8, 16.6],
      [0.01, 17.6],
    ].map(([r, y]) => new Vector2(r, y)),
  ).getPoints(56);
  const bodyGeo = new LatheGeometry(bodyProfile, 56, Math.PI);
  relight(bodyGeo, 56, bodyProfile.length);
  // The front of its chest is white too, painted on by vertex: what shows under its chin when it stands.
  {
    const p = bodyGeo.attributes.position;
    const toward = new Vector3(0, 0.85, 0.53).normalize();
    const q = new Vector3();
    const colors: number[] = [];
    for (let i = 0; i < p.count; i++) {
      q.set(p.getX(i) * 2.2, p.getY(i) - 4, p.getZ(i)).normalize();
      const c = navyColor.clone().lerp(whiteColor, smooth(0.6, 0.78, q.dot(toward)));
      colors.push(c.r, c.g, c.b);
    }
    bodyGeo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  }
  const body = new Mesh(bodyGeo, painted);
  body.scale.x = TORSO_SX;
  body.position.y = 15;
  breath.add(body);
  // Its white chest, pressed on from the front as it sits (as the flat drawing paints it).
  {
    // Worked out in the breath group's space (the body's own matrix), projected along the figure's +z as it sits.
    body.updateMatrix();
    body.matrixWorld.copy(body.matrix);
    const sit = ready(SIT);
    const b = CHEST_BOX;
    const mid = new Vector3(0, 61.6 - (b.y + b.h / 2), SIT.at[2] + 9).sub(sit.at).applyQuaternion(new Quaternion().setFromAxisAngle(X_AXIS, -SIT.tilt));
    mid.y += 15;
    const from = new Euler(-SIT.tilt, 0, 0);
    const pressed = new DecalGeometry(body, mid, from, new Vector3(b.w, b.h, 18));
    breath.add(new Mesh(facing(pressed, new Vector3(0, 0, 1).applyEuler(from), 0.4), chestMat));
  }

  // Legs. Each hangs from a point on the torso (a root turned to undo the torso's tilt, so its pose is written in the
  // figure's space): the upper bone, a joint, the lower bone (which may stretch to fold across its chest when cross),
  // and the paw at the wrist, kept level or turned pad forward when raised.
  const leg = (front: boolean): Leg => {
    const { l1, l2 } = front ? FRONT : BACK;
    const root = new Group();
    const knee = new Group();
    knee.position.y = -l1;
    root.add(knee);
    const lower = new Group();
    knee.add(lower);
    const wrist = new Group();
    wrist.position.y = -l2;
    knee.add(wrist);
    let pads: Group | null = null;
    if (front) {
      // Round, softly tapering: full at its shoulder, narrowing to its elbow, where the forearm carries on at the same
      // girth and tapers to a slim wrist, its white sock wrapping round.
      root.add(
        limb(
          [
            [0.01, 3.0],
            [2.9, 2.5],
            [4.0, 1.0],
            [4.15, -0.8],
            [3.95, -3.6],
            [3.6, -6.4],
            [3.3, -8.6],
            [3.15, -9.6],
            [2.6, -10.8],
            [1.3, -11.4],
            [0.01, -11.6],
          ],
          null,
        ),
      );
      lower.add(
        limb(
          [
            [0.01, 2.6],
            [2.2, 2.2],
            [3.05, 1.0],
            [3.15, -0.2],
            [3.0, -2.6],
            [2.75, -5.0],
            [2.6, -6.8],
            [2.62, -8.0],
            [2.45, -9.2],
            [1.6, -10.0],
            [0.01, -10.2],
          ],
          -5.6,
        ),
      );
    } else {
      // The haunch: a big round thigh, blending into its body when it stands.
      root.add(ball(coat, 0, -3.6, 0, 6.2, 7.8, 7.4));
      lower.add(
        limb(
          [
            [0.01, 1.6],
            [2.2, 1.2],
            [2.85, -0.4],
            [2.65, -4],
            [2.5, -7.4],
            [1.8, -8.7],
            [0.01, -9.1],
          ],
          -5.4,
        ),
      );
    }
    // The paw: white, three toes at its front; under the front ones, a pink pad and three beans.
    const paw = new Group();
    paw.position.set(0, -0.5, 0.9);
    wrist.add(paw);
    const r = front ? [3.7, 2.4, 4.2] : [3.4, 2.2, 4.0];
    paw.add(ball(white, 0, 0, 0, r[0], r[1], r[2]));
    for (const k of [-1, 0, 1]) paw.add(ball(white, k * 1.55, -0.55, r[2] - 0.9 - Math.abs(k) * 0.35, 1.25, 1.15, 1.2));
    if (front) {
      pads = new Group();
      pads.add(ball(pad, 0, -r[1] + 0.25, -0.2, 1.75, 0.45, 1.5));
      for (const k of [-1, 0, 1]) pads.add(ball(pad, k * 1.6, -r[1] + 0.55, 2.9 - Math.abs(k) * 0.45, 0.72, 0.4, 0.72));
      pads.visible = false;
      paw.add(pads);
    }
    torso.add(root);
    return { root, knee, lower, wrist, pads, l1, l2 };
  };
  const frontL = leg(true);
  const frontR = leg(true);
  const backL = leg(false);
  const backR = leg(false);

  // The tail: a skinned tube, so it bends as one, navy with a white tip.
  const tail = tailRig(painted, white, navyColor, whiteColor);
  torso.add(tail.mesh);

  // The head: the flat drawing's head turned round its middle, a little less deep than wide. It turns about its neck.
  const neck = new Group();
  neck.rotation.order = 'YXZ';
  torso.add(neck);
  // A ruff of coat under the head, so no gap shows as it lifts and turns.
  neck.add(ball(coat, 0, 3.2, 0.2, 7.4, 7.2, 7.2));
  const head = new Group();
  head.position.copy(HEAD_OFF);
  neck.add(head);
  const headProfile = trace(HEAD, 16).map((p) => new Vector2(Math.max(0.01, p.x - 32), HEAD_MID - p.y)).reverse();
  const headGeo = new LatheGeometry(new SplineCurve(headProfile).getPoints(64), 64, Math.PI);
  relight(headGeo, 64, 65);
  const skull = new Mesh(headGeo, coat);
  skull.scale.z = HEAD_DEPTH;
  head.add(skull);
  /** How far forward the head's surface is, at a point of its front (head units). */
  const headZ = (x: number, y: number) => HEAD_DEPTH * Math.sqrt(Math.max(0, radiusAt(headProfile, y) ** 2 - x * x));

  // Its muzzle: a dome over the flat muzzle's outline, rising off the face toward its nose.
  const dome = (d: string, tip: [number, number], height: number, surface: (x: number, y: number) => number, sink = 0.5, rings = 9) => {
    const ring = trace(d, 8).map((p) => new Vector2(faceX(p.x), faceY(p.y)));
    if (ring[0].distanceTo(ring[ring.length - 1]) < 1e-3) ring.pop();
    let area = 0;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      area += a.x * b.y - b.x * a.y;
    });
    if (area < 0) ring.reverse();
    const mid = ring.reduce((m, p) => m.add(p), new Vector2()).divideScalar(ring.length);
    const top = new Vector2(faceX(tip[0]), faceY(tip[1]));
    const n = ring.length;
    const pos: number[] = [];
    for (let k = 0; k < rings; k++) {
      const a = (k / rings) * (Math.PI / 2);
      const s = Math.cos(a);
      const cx = lerp(mid.x, top.x, 1 - s);
      const cy = lerp(mid.y, top.y, 1 - s);
      for (const p of ring) {
        const x = cx + (p.x - mid.x) * s;
        const y = cy + (p.y - mid.y) * s;
        pos.push(x, y, surface(x, y) - sink + height * Math.sin(a));
      }
    }
    pos.push(top.x, top.y, surface(top.x, top.y) - sink + height);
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
  };
  const muzzle = new Mesh(dome(MUZZLE, [32, 28.4], 4.2, headZ), white);
  head.add(muzzle);
  const ray = new Raycaster();
  /** How far forward the muzzle (or the face around it) is at a point. */
  const frontZ = (x: number, y: number) => {
    ray.set(new Vector3(x, y, 60), new Vector3(0, 0, -1));
    const hit = ray.intersectObject(muzzle, false)[0];
    return hit ? hit.point.z : headZ(x, y);
  };
  // Its nose: a glossy black rounded triangle standing out from the muzzle, the flat nose's size.
  const noseGeo = new SphereGeometry(1, 28, 18);
  {
    const p = noseGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setX(i, p.getX(i) * (1 - 0.32 * Math.max(0, -y)) * (1 + 0.06 * Math.max(0, y)));
    }
    noseGeo.computeVertexNormals();
  }
  const noseAt = new Vector3(faceX(32), faceY(27.5), 0);
  noseAt.z = frontZ(noseAt.x, noseAt.y) + 0.2;
  const nose = new Mesh(noseGeo, noseMat);
  nose.position.copy(noseAt);
  nose.scale.set(3.3 * FACE_SCALE, 2.15, 1.9);
  nose.rotation.x = -0.18;
  head.add(nose);
  // The shine on it, where the flat drawing paints it (up and to the left of its middle).
  const shine = new Mesh(unit, new MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.6, transparent: true, opacity: 0.7, roughness: 0.4 }));
  shine.position.set(-0.33, 0.47, 0.8);
  shine.scale.set(0.36, 0.2, 0.12);
  shine.rotation.set(-0.5, -0.35, 0.1);
  nose.add(shine);
  // The face, pressed onto the head, the muzzle and the nose (its shine) from the front.
  head.updateMatrixWorld(true);
  const decalOn = (mesh: Mesh, z: number, depth: number) => {
    mesh.updateMatrix();
    mesh.matrixWorld.copy(mesh.matrix);
    const at = new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2), z);
    return new Mesh(new DecalGeometry(mesh, at, new Euler(), new Vector3(FACE.w * FACE_SCALE, FACE.h * FACE_SCALE, depth)), faceMat);
  };
  head.add(decalOn(skull, 9, 18), decalOn(muzzle, 15, 22));
  // Its tongue, out to pant: hanging from its mouth over its chin.
  const tongue = new Group();
  {
    const y = faceY(32.3);
    tongue.position.set(0, y, frontZ(0, y) - 0.7);
    tongue.rotation.x = 0.22;
    const lick = ball(tongueMat, 0, -2.7, 0, 1.95, 2.9, 0.75);
    const groove = ball(new MeshStandardMaterial({ color: DOG.tongueDeep, roughness: 0.5 }), 0, -2.4, 0.55, 0.16, 1.6, 0.3);
    tongue.add(lick, groove);
    tongue.visible = false;
    head.add(tongue);
  }

  // Floppy ears, darker than its coat. Each is a soft flap that follows its skull: a thick fold high on its crown (the
  // root), then the flap hanging close along the side of its head, its front edge lying on the skull behind its eye
  // and cheek, curving round over the side and back, thinner toward its edges and tip; below the widest of its head
  // the lower half hangs free. Seen from the front each row reaches out as far as the flat ear does, so it keeps the
  // flat ear's outline. Each swings about its root.
  const earRing = trace(EAR, 12);
  interface EarRow {
    v: number;
    y: number;
    R: number;
    T: number;
    out: number;
    att: number;
    front: number;
    phi1: number;
    phi2: number;
  }
  const earRows: EarRow[] = (() => {
    const ys = earRing.map((p) => p.y);
    const y0 = Math.min(...ys);
    const y1 = Math.max(...ys);
    const RN = 44;
    return Array.from({ length: RN + 1 }, (_, j) => {
      const v = j / RN;
      const gy = lerp(y0, y1, (1 - Math.cos(Math.PI * v)) / 2);
      const [a, b] = span(earRing, gy);
      const y = HEAD_MID - gy;
      // The skull it lies on (below the widest of its head it hangs straight down, clear of its jaw).
      const R = Math.max(4, radiusAt(headProfile, Math.max(0, y)));
      // Its thickness, thinning to its tip; how far its middle stands from the skull at its side (as far out as the
      // flat ear reaches); how much of it is still the fold on its crown; how close its front edge lies.
      const T = lerp(3.8, 2.2, v) * Math.sqrt(Math.sin(Math.PI * Math.min(1, v * 1.02)) + 0.04);
      // (rounded over at its top, where the fold rises off its crown)
      const cap = Math.sqrt(1 - (1 - Math.min(1, (gy - y0) / 5)) ** 2);
      const out = Math.max(0.6, (32 - a - R) * cap - T / 2);
      const att = 1 - smooth(0.1, 0.4, v);
      const front = lerp(0.35, out * 0.6, smooth(0.5, 0.95, v));
      // Round the side of its head: as wide (in arc) as the flat ear is, narrower toward its root.
      const k = lerp(0.35, 1.6, smooth(0, 0.55, v));
      const dphi = (k * (b - a)) / (R + out * 0.6);
      const mid = lerp(1.25, 1.5, v);
      return { v, y, R, T, out, att, front, phi1: mid - dphi / 2, phi2: mid + dphi / 2 };
    });
  })();
  /** A point of the left ear's flap: `s` across it from its front edge (0) to its back edge (1), on its outer face or
   *  its inner one (head units). */
  const earPoint = (r: EarRow, s: number, outer: boolean, to: Vector3) => {
    const w = smooth(0, 0.5, s) * (1 - r.att * smooth(0.55, 1, s));
    const m = lerp(r.front, r.out, w);
    const h = (r.T / 2) * Math.sin(Math.PI * s) ** 0.6;
    const off = outer ? m + h : lerp(m - h, -0.6, r.att * Math.sin(Math.PI * s) ** 0.3);
    const phi = lerp(r.phi1, r.phi2, s);
    return to.set(-(r.R + off) * Math.sin(phi), r.y, (r.R * HEAD_DEPTH + off) * Math.cos(phi));
  };
  const earGeo = (() => {
    const N = 32;
    const pos: number[] = [];
    const p = new Vector3();
    for (const r of earRows) {
      for (let k = 0; k < N; k++) {
        const th = (k / N) * Math.PI * 2;
        earPoint(r, (1 - Math.cos(th)) / 2, Math.sin(th) >= 0, p);
        pos.push(p.x, p.y, p.z);
      }
    }
    const index: number[] = [];
    for (let j = 0; j < earRows.length - 1; j++) {
      for (let k = 0; k < N; k++) {
        const a = j * N + k;
        const b = j * N + ((k + 1) % N);
        index.push(a, a + N, b, b, a + N, b + N);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  })();
  // Its root: the middle of the fold on its crown.
  const earRoot = earPoint(earRows[Math.round(earRows.length * 0.12)], 0.5, false, new Vector3());
  const ear = (side: -1 | 1) => {
    const pivot = new Group();
    pivot.position.set(side < 0 ? earRoot.x : -earRoot.x, earRoot.y, earRoot.z);
    const flap = new Mesh(earGeo, earCoat);
    flap.position.copy(earRoot).negate();
    const holder = new Group();
    holder.add(flap);
    if (side > 0) holder.scale.x = -1;
    pivot.add(holder);
    head.add(pivot);
    return pivot;
  };
  const earL = ear(-1);
  const earR = ear(1);

  // Napping: a bubble that grows from its nose.
  const bubble = new Group();
  bubble.position.set(noseAt.x + 1.6, noseAt.y, noseAt.z + 1);
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(3.2, -0.4, 2.2);
  film.scale.setScalar(5.6);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);

  return { fig, sway, torso, breath, chestMat, frontL, frontR, backL, backR, tail, neck, head, earL, earR, tongue, bubble };
}

/* ---------------- the tail ---------------- */

const TAIL_N = 12;
const tailRadius = (u: number) => 2.85 - 1.3 * u ** 0.85;

function tailRig(mat: Material, tipMat: Material, navy: Color, white: Color) {
  const length = new CatmullRomCurve3(tailLine(SIT)).getLength();
  const seg = length / TAIL_N;
  const geo = new CylinderGeometry(1, 1, length, 16, TAIL_N * 5, true);
  geo.translate(0, length / 2, 0);
  const p = geo.attributes.position;
  const index: number[] = [];
  const weight: number[] = [];
  const colors: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const u = y / length;
    const r = tailRadius(u);
    p.setX(i, p.getX(i) * r);
    p.setZ(i, p.getZ(i) * r);
    const s = Math.min(TAIL_N - 1e-4, Math.max(0, y / seg));
    const b = Math.floor(s);
    const w = s - b;
    index.push(b, b + 1, 0, 0);
    weight.push(1 - w, w, 0, 0);
    const c = navy.clone().lerp(white, smooth(0.77, 0.81, u));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('skinIndex', new Uint16BufferAttribute(index, 4));
  geo.setAttribute('skinWeight', new Float32BufferAttribute(weight, 4));
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const bones: Bone[] = [];
  for (let i = 0; i <= TAIL_N; i++) {
    const b = new Bone();
    if (i) {
      b.position.y = seg;
      bones[i - 1].add(b);
    }
    bones.push(b);
  }
  const mesh = new SkinnedMesh(geo, mat);
  mesh.add(bones[0]);
  mesh.bind(new Skeleton(bones));
  mesh.position.copy(TAIL_ROOT);
  mesh.frustumCulled = false;
  // Round ends: at its root (inside the body) and its white tip.
  bones[0].add(new Mesh(new SphereGeometry(tailRadius(0) * 0.96, 16, 12), mat));
  bones[TAIL_N].add(new Mesh(new SphereGeometry(tailRadius(1) * 1.02, 14, 10), tipMat));

  /** Each bone's turn (from its parent) to lie along a line, and how far apart the bones must be to reach its end. */
  const pose = (pts: Vector3[]) => {
    const curve = new CatmullRomCurve3(pts);
    const len = curve.getLength();
    const at = Array.from({ length: TAIL_N + 1 }, (_, i) => curve.getPointAt(i / TAIL_N));
    const q: Quaternion[] = [];
    let prev = new Quaternion();
    let dir = Y_AXIS.clone();
    for (let i = 0; i < TAIL_N; i++) {
      const d = at[i + 1].clone().sub(at[i]).normalize();
      const world = new Quaternion().setFromUnitVectors(dir, d).multiply(prev);
      q.push(prev.clone().invert().multiply(world));
      prev = world;
      dir = d;
    }
    q.push(new Quaternion());
    return { q, stretch: len / length };
  };
  return { mesh, bones, seg, pose };
}

/* ---------------- its life ---------------- */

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
  const chest = canvasOf(CHEST_BOX);
  drawChest(chest.ctx);
  chest.t.needsUpdate = true;
  const d = buildDog(face.t, chest.t);

  const poses = { sit: ready(SIT), stand: ready(STAND), rear: ready(REAR), nap: ready(NAP) };
  const P = ready(SIT);
  const tails = { sit: d.tail.pose(tailLine(SIT)), stand: d.tail.pose(tailLine(STAND)), nap: d.tail.pose(tailLine(NAP)) };

  const torsoQ = new Quaternion();
  const torsoBack = new Quaternion();
  const qa = new Quaternion();
  const qb = new Quaternion();
  const qc = new Quaternion();
  const qd = new Quaternion();
  const d1 = new Vector3();
  const d2 = new Vector3();
  const v = new Vector3();
  const up = new Vector3();
  const tq = new Quaternion();
  let walkAmt = 0;
  let tongueOut = 0;
  let doze = 0;
  let lastFace: Face | null = null;
  let lastPerk = 0;
  let lastGait = 0;

  /** Poses one leg: its root at a point on the torso (lifted `lift` in the figure), its bones along d1 and d2 (the
   *  lower stretched), its paw turned to `paw` (in the figure). */
  const place = (lg: Leg, at: Vector3, lift: number, a: Vector3, b: Vector3, paw: Quaternion, stretch: number) => {
    lg.root.position.copy(at).addScaledVector(up, lift);
    qa.setFromUnitVectors(DOWN, a);
    lg.root.quaternion.copy(torsoBack).multiply(qa);
    qb.setFromUnitVectors(DOWN, b);
    lg.knee.quaternion.copy(qa).invert().multiply(qb);
    lg.lower.scale.y = stretch;
    lg.wrist.position.y = -lg.l2 * stretch;
    lg.wrist.quaternion.copy(qb).invert().multiply(paw);
  };

  const redraw = (f: Face, perk: number) => {
    drawFace(face.ctx, f, perk);
    face.t.needsUpdate = true;
    lastFace = f;
    lastPerk = perk;
  };

  const model: Model = {
    root: d.fig,
    bubble: d.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [16 + i * 4.4, 50.4 + i * 4.9, 6]), size: [4.2, 5, 5.8], nap: [-12, -22, 12] },
      notes: { at: [0, 1].map((i) => [20.4 + i * 5, 47.4 + i * 5.8, 6]), size: [6.2, 5.4] },
      shadow: { w: 38, d: 8.5, z: 2, napGrow: [0.35, 0.9], napZ: 2 },
      turn: { walk: 1.3, nap: NAP_TURN, yaw: 0.38, pitch: 0.2, stand: 1.15 },
    },
    drawFace(f: Face) {
      redraw(f, lastPerk);
    },
    apply(f: LifeFrame) {
      const { lie, crossed, t, motion } = f;
      const dancing = f.dance >= 0;
      const stand = f.stand;
      const rear = dancing ? f.up : 0;
      const g = f.gait;
      lastGait = g;
      walkAmt = approach(walkAmt, f.walking ? 1 : 0, f.dt, 0.06);
      const trot = walkAmt * stand;
      const angry = f.angry;
      const asleep = f.asleep;

      // Its ears' and brows' perk (sleepy, they droop a little); the brows are in the face, so it is redrawn as they move.
      const perk = f.on('is-sleepy') ? Math.min(f.perk, -0.4) : f.perk;
      if (lastFace && Math.abs(perk - lastPerk) > 0.02) redraw(lastFace, perk);

      // The body's pose: sitting, standing on four legs, up on its hind legs to dance, curled up for a nap.
      mix(P, poses.sit, poses.stand, stand);
      if (rear > 0) mix(P, P, poses.rear, rear);
      if (lie > 0) mix(P, P, poses.nap, lie);
      // Dancing, it bounces above its hind legs between the beats.
      const hopUp = dancing && f.bob > 0 ? f.bob * 0.7 : 0;
      // Waking, it stretches up tall.
      const stretch = f.stretch >= 0 ? keys(STRETCHING, f.stretch, IN_OUT) : 0;

      d.sway.rotation.z = -rad(f.sway) * (1 - stand) * (1 - lie);
      d.sway.position.set(f.shake, hopUp, 0);
      torsoTurn(torsoQ, P.tilt - stretch * 0.06, P.roll);
      torsoBack.copy(torsoQ).invert();
      d.torso.quaternion.copy(torsoQ);
      d.torso.position.copy(P.at);
      d.torso.position.y -= keys(BOB, g, LIN) * TROT.bob * trot;
      // Curled up for a nap it is rounder, its back higher.
      const curl = 1 + 0.14 * lie;
      d.torso.position.y += 1.3 * lie;
      d.breath.scale.set(f.bx * curl, f.by * (1 + 0.03 * stretch), f.bx * curl);
      d.chestMat.opacity = 1 - stand * (1 - rear);
      up.copy(Y_AXIS).applyQuaternion(torsoBack);

      // Legs: near front and far back together, the other pair half a step behind. Walking right its right side (-x)
      // is toward the viewer; walking left, its left.
      const near = -f.dir;
      const raiseL = f.raiseL;
      const raiseR = f.jump >= 0 ? keys(CHEER, f.jump, OUT) : dancing ? keys(DANCE_PAW_R, f.dance, IN_OUT) : 0;
      // Cross, it folds its forelegs only sitting (on four legs it stomps off with its tail stiff instead).
      const folded = crossed * (1 - lie) * (1 - stand);
      const legs = [d.frontL, d.frontR];
      legs.forEach((lg, i) => {
        const side = i ? 1 : -1;
        const ph = side === near ? g : (g + 0.5) % 1;
        const raise = i ? raiseR : raiseL;
        const k = clamp01(raise / 50);
        const lift = trot ? keys(LIFT, ph, LIN) * trot : 0;
        let a1 = P.front.a1 - keys(SWING, ph, LIN) * TROT.front * trot;
        let a2 = P.front.a2 + lift * 0.95;
        a1 = lerp(a1, -0.32, k);
        a2 = lerp(a2, -0.22, k);
        const splay = side * (P.front.splay + raiseAngle(raise));
        const yaw = side * P.front.yaw * (1 - k);
        legDir(d1, a1, splay, yaw);
        legDir(d2, a1 + a2, splay, yaw);
        let stretchBy = 1;
        if (folded > 0) {
          d1.lerp(CROSS.upper[i], folded).normalize();
          d2.lerp(CROSS.fore[i], folded).normalize();
          stretchBy = 1 + 0.95 * folded;
        }
        // The paw: level (its sole tilting back as it lifts), pad to the front when raised, tucked in when cross.
        qc.setFromAxisAngle(Y_AXIS, yaw).multiply(qd.setFromAxisAngle(X_AXIS, lift * 0.8 + P.front.tilt));
        qd.setFromAxisAngle(Z_AXIS, side * 0.3).multiply(tq.setFromAxisAngle(X_AXIS, -Math.PI / 2));
        qc.slerp(qd, smooth(0.2, 0.9, k));
        if (folded > 0) {
          qd.setFromUnitVectors(DOWN, d2).multiply(tq.setFromAxisAngle(X_AXIS, Math.PI / 2));
          qc.slerp(qd, folded);
        }
        place(lg, v.copy(P.shoulder).setX(side * Math.abs(P.shoulder.x)), lift * 0.7, d1, d2, qc, stretchBy);
        if (lg.pads) lg.pads.visible = k > 0.3;
      });
      [d.backL, d.backR].forEach((lg, i) => {
        const side = i ? 1 : -1;
        const ph = side === near ? (g + 0.5) % 1 : g;
        const lift = trot ? keys(LIFT, ph, LIN) * trot : 0;
        const kick = (i ? f.kickR : f.kickL) * rear;
        const stamp = i === 0 ? f.stomp * (1 - stand) * (1 - lie) : 0;
        const seated = (1 - stand) * (1 - rear) * (1 - lie);
        let a1 = P.back.a1 - keys(SWING, ph, LIN) * TROT.back * trot;
        let a2 = P.back.a2 + lift * 0.9 + (Math.abs(kick) / 16) * 0.5;
        a1 -= f.tuck * 0.3 * (1 - stand) + stamp * 0.32;
        a2 += f.tuck * 0.5 * (1 - stand);
        const splay = side * P.back.splay - rad(kick);
        const yaw = side * P.back.yaw;
        legDir(d1, a1, splay, yaw);
        legDir(d2, a1 + a2, splay, yaw);
        qc.setFromAxisAngle(Y_AXIS, yaw).multiply(qd.setFromAxisAngle(X_AXIS, lift * 0.7 + P.back.tilt - stamp * 0.25));
        place(lg, v.copy(P.hip).setX(side * Math.abs(P.hip.x)), lift * 0.5 + stamp * 2.4 + f.tuck * 1.2 * seated, d1, d2, qc, 1);
      });

      // The tail: curling up beside it as it sits, up behind it standing, curled round its side to nap. It wags about
      // its root: lazily sitting, quicker when it's pleased, fastest as it jumps and dances; side on, twice a step as
      // it trots and slowly as it stands; held low and stiff when cross; its white tip twitching in a dream.
      const tb = d.tail.bones;
      let stretchT = lerp(tails.sit.stretch, tails.stand.stretch, stand);
      stretchT = lerp(stretchT, tails.nap.stretch, lie);
      for (let i = 0; i < tb.length; i++) {
        tb[i].quaternion.slerpQuaternions(tails.sit.q[i], tails.stand.q[i], stand);
        if (lie > 0) tb[i].quaternion.slerp(tails.nap.q[i], lie);
        if (i) tb[i].position.y = d.tail.seg * stretchT;
      }
      let wagSit = 0;
      let wagSide = 0;
      if (motion && !asleep && !angry) {
        if (stand > 0.5) {
          wagSide = f.walking ? keys(SIDE_WAG, g, IN_OUT) : keys(SIDE_WAG, (t % 1.2) / 1.2, IN_OUT);
        } else {
          const period = f.on('is-happy') || dancing ? 0.26 : ['is-smile', 'is-wave', 'is-hum', 'is-open', 'is-tilt'].some((c) => f.on(c)) ? 0.5 : 1.6;
          wagSit = keys(WAG, (t % period) / period, IN_OUT);
        }
      }
      const sitTurn = -rad(wagSit * 1.4 + 14 * crossed) * (1 - stand) * (1 - lie);
      const sideTurn = rad(wagSide) * stand * (1 - crossed);
      const stiff = -rad(34) * crossed * stand;
      // About the figure's own axes, brought into the torso's space.
      tq.setFromAxisAngle(v.copy(Z_AXIS).applyQuaternion(torsoBack), sitTurn);
      tq.multiply(qa.setFromAxisAngle(v.copy(Y_AXIS).applyQuaternion(torsoBack), sideTurn * 1.5));
      tq.multiply(qa.setFromAxisAngle(v.copy(X_AXIS).applyQuaternion(torsoBack), sideTurn * 0.5 + stiff));
      tb[0].quaternion.premultiply(tq);
      const dream = rad(f.dream) * 2.4;
      for (let i = TAIL_N - 3; i < TAIL_N; i++) tb[i].quaternion.multiply(qa.setFromAxisAngle(X_AXIS, dream));

      // The head: turned toward the viewer while on four legs (as the flat side head is), toward the pointer, tipped
      // to wonder, nodding with the trot, drooping as it dozes on its feet, bobbing in the dance; lying down, turned
      // back toward the viewer with its chin on its paws.
      const onFour = stand * (1 - lie);
      doze = approach(doze, asleep && !f.lying ? 1 : 0, f.dt, 0.2);
      const dozeDeg = asleep && !f.lying && motion ? keys(f.walking ? DOZE_WALK : DOZE, f.walking ? g : (f.age('is-asleep') % 3.6) / 3.6, IN_OUT) : 9;
      const nod = rad(TROT.nod) * keys(NOD, g, IN_OUT) * trot;
      const yaw = f.yaw - 0.72 * f.facing * onFour - lie * NAP_TURN * 0.8;
      const pitch = P.pitch + f.pitch + nod + rad(dozeDeg) * doze * 1.4 - stretch * 0.25;
      const roll = f.roll - rad(f.headRoll) + lie * 0.14;
      qa.setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'));
      d.neck.quaternion.copy(torsoBack).multiply(qa);
      d.neck.position.copy(P.neck).addScaledVector(up, -doze * 1.2);
      d.head.scale.setScalar(lerp(1, 0.9, onFour) * lerp(1, 0.84, lie));

      // Ears: perked out or drooping, a flick; flying up in the jump, flopping to the dance's beat, bouncing as it
      // trots; pulled back when cross.
      let earL = perk * 7 + f.flickL;
      let earR = perk * 7 + f.flickR;
      if (motion && f.jump >= 0 && stand < 0.5) earL = earR = keys(EAR_JUMP, f.jump, OUT);
      if (motion && dancing) earL = earR = keys(FLOP, (f.age('is-dance') % 0.4) / 0.4, IN_OUT);
      if (motion && f.walking && !asleep && !angry) {
        const b = keys(BOUNCE, g, IN_OUT);
        earL = lerp(earL, b, walkAmt);
        earR = lerp(earR, b, walkAmt);
      }
      // Cross, its ears go out and back in a huff (sitting; stomping home on four legs they only lift a little).
      const huff = crossed * (1 - 0.75 * stand);
      earL = lerp(earL, 14, huff);
      earR = lerp(earR, 14, huff);
      d.earL.rotation.set(huff * 0.28, 0, -rad(earL));
      d.earR.rotation.set(huff * 0.28, 0, rad(earR));
      d.earL.scale.y = d.earR.scale.y = 1 - 0.24 * huff;

      // Its tongue: out to pant when the note opens, when it grins, jumps or dances; bobbing as it pants.
      const tongueOn = (f.on('is-open') || f.on('is-happy') || f.on('is-smile') || dancing) && !(angry || asleep || f.on('is-waking'));
      tongueOut = approach(tongueOut, tongueOn ? 1 : 0, f.dt, 0.07);
      const panting = motion && (f.on('is-smile') || f.on('is-happy') || dancing) && tongueOn;
      const pant = panting ? keys(PANT, (t % 0.42) / 0.42, IN_OUT) : 1;
      d.tongue.visible = tongueOut > 0.02;
      d.tongue.scale.set(1, Math.max(0.01, tongueOut * pant), 1);
    },
    state() {
      const r = (n: number) => Math.round(n * 100) / 100;
      return { gait: r(lastGait), walk: r(walkAmt), tongue: r(tongueOut), doze: r(doze), tilt: r(d.torso.rotation.x) };
    },
  };
  return model;
};
