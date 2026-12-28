/**
 * The fox in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * Built here from rounded shapes, with no files: a slender red fox in warm red-orange fur with a soft sheen, a cream
 * mask (cheeks flaring into ruffs, a pointed chin) with the orange running down the bridge to a small black nose on a
 * muzzle that stands out a little, a fluffy cream chest, big pointed ears with black tips and pale tufted insides,
 * dark stockings on its legs and paws, and a big bushy tail with a cream tip. Its face is the flat fox's own face: the
 * same paths, drawn into a texture and pressed onto the head. Units are the flat drawing's 64-unit grid: x across
 * from its middle, y up from the ground under it, z toward the viewer.
 *
 * It is built as all the four-legged models are: one rigid torso (its spine along local +y, belly along +z) posed from
 * a table per pose (sitting, standing on all fours, up on its hind legs to dance, curled up to nap) and blended each
 * frame; the neck and legs hang from points of the torso, turned back so their angles are written in the figure's own
 * axes (0 = straight down, + forward). It rests sitting facing us with its tail wrapped round in front of its paws;
 * standing it gets onto all four legs, and walking it trots on ../gaits/quadruped.css's keys with the fox's numbers
 * from its life.css, its tail streaming out behind. The tail is a chain of bones posed along one curve per pose.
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
  type Material,
  type Texture,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type Model, type ModelFactory } from '../3d/kit';
import { BEATS_DOWN, BEATS_UP, CHEER, IN, IN_OUT, LIN, OUT, STRETCH, approach, bezier, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { FOX, foxEyes } from './art';

/* ---------------- the flat drawing's shapes ---------------- */

// Copied from art.tsx (which keeps them to itself): the head's outline, the mask and chest, and the paths of its face.
const HEAD =
  'M32 9.6C23.6 9.6 17.6 14.4 16.8 20.8C16.4 23.6 14.8 25.8 12.2 27.6C14 28.2 15.4 28.6 16.4 29.2C15.6 30.2 14.8 30.8 13.6 31.4C18.4 34.8 25 36.4 32 36.4C39 36.4 45.6 34.8 50.4 31.4C49.2 30.8 48.4 30.2 47.6 29.2C48.6 28.6 50 28.2 51.8 27.6C49.2 25.8 47.6 23.6 47.2 20.8C46.4 14.4 40.4 9.6 32 9.6Z';
const MASK =
  'M6 25.2C10.4 25.6 14.6 27.6 18.6 27.8C22.8 28 26.6 25.6 28.8 23.2C29.8 24.8 30.6 26.4 31.2 27.6L32.8 27.6C33.4 26.4 34.2 24.8 35.2 23.2C37.4 25.6 41.2 28 45.4 27.8C49.4 27.6 53.6 25.6 58 25.2L58 44L6 44Z';
const CHEST = 'M32 31.6C35.6 31.6 38.4 34.4 38.8 38.6C39.2 43.2 37.2 47.8 33.4 51.8L32 50.6L30.6 51.8C26.8 47.8 24.8 43.2 25.2 38.6C25.6 34.4 28.4 31.6 32 31.6Z';
const HAPPY = 'M21.4 23Q25.2 18.6 29 23';
const SHUT = 'M21.4 22.2Q25.2 25.6 29 22.2';
const GLARE_EYE = 'M21 20.6L29.4 23.4C29.2 25.4 27.5 26.8 25.3 26.8C22.7 26.8 20.9 24.4 21 20.6Z';
const GLARE_BROW = 'M19.2 18.6C23.2 18.2 27.6 19.8 30.9 22.2C31.2 23.1 30.6 23.8 29.7 23.6C26.6 22.5 23.6 21.5 20.1 20.9C19 20.6 18.6 19.2 19.2 18.6Z';
const GLARE_RIM = 'M19.4 18.5C23.4 18.2 27.6 19.8 30.9 22.2';
const SMILE = 'M32 30.3L32 31.1M32 31.1C31.5 32.2 30.1 32.5 29.2 31.7M32 31.1C32.5 32.2 33.9 32.5 34.8 31.7';
const GRIN_LINE = 'M32 30.2L32 31.1';
const GRIN = 'M29.3 31.2L34.7 31.2C34.7 33.3 33.5 34.7 32 34.7C30.5 34.7 29.3 33.3 29.3 31.2Z';
const TONGUE = 'M30.5 33.7C30.9 33.2 31.4 33 32 33C32.6 33 33.1 33.2 33.5 33.7C33.1 34.3 32.6 34.6 32 34.6C31.4 34.6 30.9 34.3 30.5 33.7Z';
const FROWN = 'M32 30.3L32 31.5M29.6 33.6Q32 31 34.4 33.6';
const BROW_MARK = 'M29 12.6Q32 15 35 12.6';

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
      for (let i = 0; i + 3 < v.length; i += 4) cubic(ctrl ? cur.clone().multiplyScalar(2).sub(ctrl) : cur.clone(), at(i), at(i + 2));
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

/** How far inside a closed outline a point is, 0 outside … 1 inside, softened over `soft` units either side of its edge
 *  (or of a line `bias` units in from it). */
function inside(poly: Vector2[], x: number, y: number, soft: number, bias = 0) {
  let isIn = false;
  let d2 = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) isIn = !isIn;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = clamp01(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1));
    const ex = a.x + t * dx - x;
    const ey = a.y + t * dy - y;
    d2 = Math.min(d2, ex * ex + ey * ey);
  }
  return smooth(bias - soft, bias + soft, Math.sqrt(d2) * (isIn ? 1 : -1));
}
const MASK_POLY = trace(MASK, 12);
const CHEST_POLY = trace(CHEST, 12);

/** Recomputes normals and evens them out where vertices share a place (a lathe's seam, a sphere's poles). */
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

/** A colour ramp: stops (0…1, hex), sampled in linear light. */
function ramp(stops: [number, string][]) {
  const cs = stops.map(([t, c]) => [t, new Color(c)] as const);
  return (t: number, out = new Color()) => {
    if (t <= cs[0][0]) return out.copy(cs[0][1]);
    for (let i = 1; i < cs.length; i++) {
      if (t <= cs[i][0]) {
        const [a, ca] = cs[i - 1];
        const [b, cb] = cs[i];
        return out.copy(ca).lerp(cb, (t - a) / (b - a || 1));
      }
    }
    return out.copy(cs[cs.length - 1][1]);
  };
}
/** Paints a geometry vertex by vertex. */
function paint(g: BufferGeometry, color: (x: number, y: number, z: number, out: Color) => Color) {
  const p = g.attributes.position;
  const c = new Color();
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    color(p.getX(i), p.getY(i), p.getZ(i), c);
    out.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new Float32BufferAttribute(out, 3));
  return g;
}
/** A lathe through a smooth profile of [radius, height] points, its seam at the back. */
function lathe(points: [number, number][], n = 48, segments = 40) {
  return new LatheGeometry(new SplineCurve(points.map(([r, y]) => new Vector2(r, y))).getPoints(n), segments, Math.PI);
}
/** A limb: a tapered capsule hanging down its local -y from 0 to -len, radius r0 at the top and r1 at the bottom. */
function limb(len: number, r0: number, r1: number) {
  const pts: Vector2[] = [];
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2);
    pts.push(new Vector2(Math.max(0.01, r1 * Math.cos(a)), -len + r1 * Math.sin(a)));
  }
  for (let i = 1; i < 6; i++) pts.push(new Vector2(lerp(r1, r0, i / 6), -len * (1 - i / 6)));
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new Vector2(Math.max(0.01, r0 * Math.cos(a)), r0 * Math.sin(a)));
  }
  const g = new LatheGeometry(pts, 20, Math.PI);
  relight(g);
  return g;
}
/** The turn that takes local +y to `dir` with local +z as near `face` as it can be. */
function aim(dir: Vector3, face: Vector3, q = new Quaternion()) {
  const y = dir.clone().normalize();
  const z = face.clone().sub(y.clone().multiplyScalar(face.dot(y))).normalize();
  const x = new Vector3().crossVectors(y, z);
  return q.setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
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
const M4 = new Matrix4();

/* ---------------- where things are ---------------- */

/** The middle of its head on the grid (the head's world centre sits 61.6 - HEAD_MID up, as it sits). */
const HEAD_MID = 23;
// The face sits in front of the head's outline, so it is pressed on a touch smaller to come out at the flat face's size
// through the camera's perspective (as the panda's).
const FACE_SCALE = 0.95;
const FACE_DROP = 0.2;
const faceX = (gx: number) => (gx - 32) * FACE_SCALE;
const faceY = (gy: number) => (HEAD_MID - gy) * FACE_SCALE + FACE_DROP;
/** Back from the head to the grid: where a point of the head lands on the flat face, seen from the front. */
const gridX = (x: number) => x / FACE_SCALE + 32;
const gridY = (y: number) => HEAD_MID - (y - FACE_DROP) / FACE_SCALE;

/** The skull: a ball wider low down for its cheeks, with a muzzle standing out a little down its middle. */
const SKULL = { x: 14.9, top: 12.7, bottom: 13.2, z: 12.4 };
const MUZZLE = { y: faceY(28.2), h: 3.7, sx: 3.3, sy: 3.8 };
const cheek = (y: number) => (y < 0 ? 1 + 0.62 * (y / SKULL.bottom) ** 2 : 1);
const jaw = (y: number) => (y < 0 ? 1 + 0.1 * (y / SKULL.bottom) ** 2 : 1);
const muzzle = (x: number, y: number) => MUZZLE.h * Math.exp(-(x * x) / (2 * MUZZLE.sx ** 2) - ((y - MUZZLE.y) ** 2) / (2 * MUZZLE.sy ** 2));
/** How far forward the head's surface is at a point of its front. */
function skullZ(x: number, y: number) {
  const uy = y / (y > 0 ? SKULL.top : SKULL.bottom);
  const ux = x / (SKULL.x * cheek(y));
  const z = Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy));
  return z * SKULL.z * jaw(y) + muzzle(x, y) * smooth(0.25, 0.85, z);
}

// The torso's own points (its spine along +y, belly along +z): the neck, the shoulders, the hips and the tail's root.
const NECK_AT = new Vector3(0, 12.5, -0.4);
const SHOULDER_X = 5.2;
const HIP = new Vector3(7.6, -9.5, -0.8);
const TAIL_AT = new Vector3(0, -14.5, -5);
// Leg lengths: upper arm and forearm; thigh, shank and hind foot. A paw's sole lies this far below its wrist or ankle.
const ARM = { a: 7.2, b: 8.2 };
const LEG = { c: 8.5, d: 7.5, e: 6 };
/** The haunch's radii (a big round thigh). On all fours its legs and haunches slim down, as the flat side view's. */
const HAUNCH: [number, number, number] = [6, 7.4, 7.2];
const SLIM = { legs: 0.2, haunch: 0.14 };

interface Pose {
  /** The torso's centre in the figure: up from the ground, and forward. */
  c: [number, number];
  /** The torso's tilt from upright: sitting about 0.5, level (head forward) at pi/2. */
  tilt: number;
  /** The head's centre from the neck joint, in the figure's axes (across, up, forward), and its size. */
  neck: [number, number, number];
  head: number;
  /** Front legs: where the shoulders sit on the torso (up its spine, out to its front: the shoulder blades slide), the
   *  upper arm and forearm forward from straight down, and how far they splay out (radians). */
  shoulder: [number, number];
  front: [number, number, number];
  /** Hind legs: thigh, shank and foot, forward from straight down, and the splay. */
  hind: [number, number, number, number];
}
/** Sitting up facing us, as the flat drawing: front legs straight down to its paws resting on its wrapped tail, the
 *  haunches folded at its sides with the hind feet flat on the ground beside them. */
const SIT: Pose = { c: [16.5, -2], tilt: 0.5, neck: [0, 11.9, -1.8], head: 1, shoulder: [5.6, 6.1], front: [0.47, 0.47, 0], hind: [1.4, -0.8, Math.PI / 2, 0.12] };
/** On all four legs, level, its head up and forward; the head a little smaller, as the flat side view draws it. */
const STAND: Pose = { c: [21.7, 4], tilt: Math.PI / 2, neck: [0, 15.2, 4.2], head: 0.82, shoulder: [12, 4.2], front: [0, 0, 0.02], hind: [0.3, -0.56, 0.06, 0.04] };
/** Up on its hind legs to dance, facing us (the flat drawing's dance, risen 8.5). */
const REAR: Pose = { c: [25, 0], tilt: 0.14, neck: [0, 9.8, 0.3], head: 1, shoulder: [11, 5], front: [0.3, 0.3, 0.05], hind: [1.04, -1.05, 0.25, 0.1] };
/** Curled up to nap: lying on its front, its haunches folded at its sides, its front paws tucked forward and its head
 *  laid over them, turned back to us (the figure turns by config.turn.nap so its flank shows). */
const NAP: Pose = { c: [8.6, -6], tilt: Math.PI / 2, neck: [2, 9.4, 7], head: 0.84, shoulder: [12, 4.2], front: [1.3, 1.62, 0.1], hind: [1.45, -0.45, Math.PI / 2, 0.3] };
const NAP_TURN = -1.1;
/** The head napping: turned to face us, its cheek tipped toward the ground, its chin down a touch. */
const NAP_HEAD = { yaw: 0.85, roll: 0.22, pitch: 0.12 };
/** Folded over its chest when cross: each upper arm out to its side, the forearm across, the left in front. */
const CROSS = {
  upper: [new Vector3(-0.55, -0.78, 0.32), new Vector3(0.55, -0.78, 0.24)],
  fore: [new Vector3(0.95, -0.04, 0.32), new Vector3(-0.95, 0.07, 0.15)],
  stretch: 1.6,
};

function blend(a: Pose, b: Pose, t: number, out: Pose): Pose {
  const l = (x: number, y: number) => x + (y - x) * t;
  out.c = [l(a.c[0], b.c[0]), l(a.c[1], b.c[1])];
  out.tilt = l(a.tilt, b.tilt);
  out.neck = [l(a.neck[0], b.neck[0]), l(a.neck[1], b.neck[1]), l(a.neck[2], b.neck[2])];
  out.head = l(a.head, b.head);
  out.shoulder = [l(a.shoulder[0], b.shoulder[0]), l(a.shoulder[1], b.shoulder[1])];
  out.front = [l(a.front[0], b.front[0]), l(a.front[1], b.front[1]), l(a.front[2], b.front[2])];
  out.hind = [l(a.hind[0], b.hind[0]), l(a.hind[1], b.hind[1]), l(a.hind[2], b.hind[2]), l(a.hind[3], b.hind[3])];
  return out;
}
/** A point of the torso, in the figure, with the torso posed so. */
function onTorso(pose: Pose, at: Vector3, out = new Vector3()) {
  const c = Math.cos(pose.tilt);
  const s = Math.sin(pose.tilt);
  return out.set(at.x, pose.c[0] + at.y * c - at.z * s, pose.c[1] + at.y * s + at.z * c);
}

// Its tail, as a curve through the figure for each pose (the flat drawing's tails): wrapped round before its paws as it
// sits, from behind its right haunch round to the cream tip at its left; streaming out behind on all fours; held up
// behind it to dance and when cross, its tip curling in; and laid round its front and over its nose to nap. Each is
// kept as offsets from the tail's root, so the tail rides with the torso.
const tailOf = (pose: Pose, pts: [number, number, number][]) => {
  const root = onTorso(pose, TAIL_AT);
  return [root.clone(), ...pts.map(([x, y, z]) => new Vector3(x, y, z))].map((p) => p.sub(root));
};
const TAIL_SIT = tailOf(SIT, [[6.4, 6.4, -16.4], [15.8, 7, -10], [19.4, 6.2, -0.5], [12.4, 4.6, 7.8], [-1.6, 4.6, 8.2], [-14, 4.7, 8], [-21.2, 5, 5.6]]);
const TAIL_STAND = tailOf(STAND, [[0, 27, -13.8], [0, 27.2, -18.2], [0, 26.8, -23], [0, 25.9, -27.8], [0, 24.7, -32.4], [0, 23.3, -36.6]]);
const TAIL_SWISH = tailOf(SIT, [[8, 4.6, -17], [19, 7.5, -17.2], [24.5, 15.5, -15.6], [25, 24.6, -13.6], [22.4, 31.2, -12], [16.8, 33.4, -11]]);
const TAIL_NAP = tailOf(NAP, [[7, 8.4, -24], [15, 4.4, -15], [17.2, 4.4, 0], [13.2, 4.8, 12.6], [4.4, 7.6, 19.6], [-5.6, 11.6, 22]]);
// The poses with fewer points get one more in their middle, so every tail has as many.
for (const t of [TAIL_STAND, TAIL_SWISH, TAIL_NAP]) while (t.length < TAIL_SIT.length) t.splice(t.length - 1, 0, t[t.length - 2].clone().lerp(t[t.length - 1], 0.5));
/** The tail's cross-section in each pose (across, up): lying on the ground it spreads flat; on all fours, tall. */
const TAIL_SHAPE = { sit: [0.88, 0.8], stand: [0.86, 1], swish: [0.92, 0.92], nap: [0.95, 0.74] } as const;
const TAIL_BONES = 18;
/** The tail's length as it is bound to its bones (posed, the rings fall between the bones wherever they are). */
const TAIL_BIND = 30;

// The trot (../gaits/quadruped.css with the fox's numbers from its life.css): each leg planted ahead (+1), pushed back
// along the ground (to -1 at half the cycle), lifted and swung through upright (three quarters) and planted ahead
// again; the body dipping as the legs spread, the head nodding with it, the tail swinging once a step. The side view
// is drawn a little smaller than this model, so its distances are scaled up by SIDE.
const SIDE = 1.1;
const QUAD = { swing: 26, swingBack: 23, lift: 2.2 * SIDE, bob: 1 * SIDE, nod: 3, tailSway: 7 };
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
// Its tail (life.css): swishing to the dance's beat (fx-swish), lashing when cross (fx-lash), its tip curling now and
// then as it sits (fx-curl) and when an ear flicks or a note is filed (fx-tip), fluffing up in a jump (fx-fluff). In
// degrees as the flat drawing turns them (clockwise on the page).
const FX_SWISH: Key[] = [[0, 0], [0.125, -16], [0.25, 8], [0.375, -16], [0.5, 8], [0.625, -16], [0.75, 8], [0.84, -22], [1, 0]];
const FX_LASH: Key[] = [[0, 0], [0.06, -14], [0.11, 7], [0.17, -14], [0.24, 0], [1, 0]];
const FX_CURL: Key[] = [[0, 0], [0.7, 0], [0.8, 12], [0.88, 12], [1, 0]];
const FX_TIP: Key[] = [[0, 0], [0.25, 14], [0.55, -5], [0.8, 3], [1, 0]];
const FX_FLUFF: Key[] = [[0, 0], [0.3, 1], [0.7, 1], [1, 0]];
// The other front paw up in the dance, a beat apart from the first (quad-dance-paw).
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

/** A leg's direction: straight down turned `fwd` forward, then splayed `out` to its side. */
function dirOf(fwd: number, out: number, side: number, v = new Vector3()) {
  return v.copy(DOWN).applyAxisAngle(X_AXIS, -fwd).applyAxisAngle(Z_AXIS, side * out).applyAxisAngle(Y_AXIS, side * out);
}

/* ---------------- the face, drawn as the flat fox's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 12, y: 8, w: 40, h: 30, px: 16 };
const P2 = (d: string) => new Path2D(d);
const MASK_PATH = P2(MASK);
const HEAD_PATH = P2(HEAD);
const HAPPY_PATH = P2(`${HAPPY}${mirror(HAPPY)}`);
const SHUT_PATH = P2(`${SHUT}${mirror(SHUT)}`);
const GLARE_EYES = [P2(GLARE_EYE), P2(mirror(GLARE_EYE))];
const GLARE_BROWS = [P2(GLARE_BROW), P2(mirror(GLARE_BROW))];
const GLARE_RIMS = [P2(GLARE_RIM), P2(mirror(GLARE_RIM))];
const hexA = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16} ${(n >> 8) & 255} ${n & 255} / ${a})`;
};

function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  const s = FACE.px;
  const x = FOX;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -FACE.x * s, -FACE.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  /** A radial gradient over the unit circle, drawn into an ellipse. */
  const oval = (cx: number, cy: number, rx: number, ry: number, stops: [number, string][], gx = 0, gy = 0, gr = 1) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    for (const [at, c] of stops) g.addColorStop(at, c);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const squash = (cx: number, cy: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1 - 0.9 * f.lid);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };
  const irisFill = (cx: number, cy: number, rx: number, ry: number) => {
    const g = ctx.createRadialGradient(cx - 0.16 * rx, cy - 0.32 * ry, 0, cx - 0.16 * rx, cy - 0.32 * ry, 1.5 * Math.max(rx, ry));
    g.addColorStop(0, x.irisLight);
    g.addColorStop(0.55, x.iris);
    g.addColorStop(1, x.irisDeep);
    return g;
  };

  // The cream mask, crisp across the face (the head's own colours carry it on round its cheeks), the orange running
  // down the bridge between the eyes to the nose.
  {
    ctx.save();
    ctx.clip(HEAD_PATH);
    const g = ctx.createRadialGradient(30, 29, 0, 30, 29, 12);
    g.addColorStop(0, '#fffaf4');
    g.addColorStop(1, x.cream);
    ctx.fillStyle = g;
    ctx.fill(MASK_PATH);
    ctx.restore();
    ctx.globalCompositeOperation = 'destination-in';
    const fade = ctx.createLinearGradient(FACE.x, 0, FACE.x + FACE.w, 0);
    fade.addColorStop(0, 'rgb(0 0 0 / 0)');
    fade.addColorStop(0.06, 'rgb(0 0 0 / 1)');
    fade.addColorStop(0.94, 'rgb(0 0 0 / 1)');
    fade.addColorStop(1, 'rgb(0 0 0 / 0)');
    ctx.fillStyle = fade;
    ctx.fillRect(FACE.x, FACE.y, FACE.w, FACE.h);
    ctx.globalCompositeOperation = 'source-over';
  }
  // The little furrow on its brow.
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = x.furDeep;
  ctx.lineWidth = 1;
  ctx.stroke(P2(BROW_MARK));
  ctx.globalAlpha = 1;

  if (f.eyes === 'glare') {
    // Cross: each eye cut flat by a lid slanting down to the nose, the pupil narrowed, a heavy brow pressing on it.
    [25.6, 38.4].forEach((px, i) =>
      squash(i ? 38.6 : 25.4, 23.6, () => {
        ctx.fillStyle = irisFill(i ? 38.6 : 25.4, 23.6, 4.2, 3.2);
        ctx.fill(GLARE_EYES[i]);
        ctx.save();
        ctx.clip(GLARE_EYES[i]);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse(px + f.px * 0.6, 24.3 + f.py * 0.4, 1.15, 2.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc(i ? 37.4 : 26.6, 25, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }),
    );
    GLARE_BROWS.forEach((b) => {
      ctx.fillStyle = x.brow;
      ctx.fill(b);
    });
    ctx.strokeStyle = x.browRim;
    ctx.lineWidth = 0.55;
    GLARE_RIMS.forEach((r) => ctx.stroke(r));
  } else if (f.eyes === 'open') {
    foxEyes.forEach((e, i) => {
      const o = i ? 1 : -1; // the outer corner's side
      squash(e.cx, e.cy + e.ry * 0.1, () => {
        // A warm glow round the eye, the amber iris, the pupil, the top of the iris shaded under the lid.
        oval(e.cx, e.cy, e.rx + 1.5, e.ry + 1.4, [
          [0.6, hexA(x.irisLight, 0.4)],
          [1, hexA(x.irisLight, 0)],
        ]);
        const ring = new Path2D();
        ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = irisFill(e.cx, e.cy, e.rx, e.ry);
        ctx.fill(ring);
        ctx.save();
        ctx.clip(ring);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse(e.cx + f.px * 1.2, e.cy + f.py * 0.9, e.pupil!.rx, e.pupil!.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = x.furDeep;
        ctx.beginPath();
        ctx.ellipse(e.cx, e.cy - e.ry * 1.05, e.rx * 1.2, e.ry * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.restore();
        // The dark line along the lid, flicking out at the outer corner.
        ctx.strokeStyle = x.sock;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(e.cx - o * e.rx * 0.85, e.cy - e.ry * 0.62);
        ctx.quadraticCurveTo(e.cx, e.cy - e.ry * 1.42, e.cx + o * e.rx * 1.02, e.cy - e.ry * 0.18);
        ctx.lineTo(e.cx + o * (e.rx * 1.02 + 1.2), e.cy - e.ry * 0.5);
        ctx.stroke();
        // Two glints.
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc(e.cx + e.glint.dx * (e.rx / 3.6), e.cy + e.glint.dy, e.glint.r, 0, Math.PI * 2);
        ctx.fill();
        if (e.glint2) {
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(e.cx + e.glint2.dx * (e.rx / 3.6), e.cy + e.glint2.dy, e.glint2.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      });
    });
  } else {
    ctx.strokeStyle = x.sock;
    ctx.lineWidth = f.eyes === 'happy' ? 1.8 : 1.5;
    ctx.stroke(f.eyes === 'happy' ? HAPPY_PATH : SHUT_PATH);
  }

  // Rosy cheeks.
  for (const cx of [19.6, 44.4]) {
    ctx.globalAlpha = f.blush;
    oval(cx, 29.8, 2.8 * f.swell, 1.7 * f.swell, [
      [0, x.blush],
      [1, hexA(x.blush, 0)],
    ]);
    ctx.globalAlpha = 1;
  }

  // Its mouth, under the nose that stands out from the muzzle: a smile, a grin (stretched wide in a yawn), a frown.
  ctx.strokeStyle = x.line;
  if (f.mouth === 'grin') {
    ctx.lineWidth = 0.8;
    ctx.stroke(P2(GRIN_LINE));
    ctx.save();
    if (f.eyes === 'shut') {
      ctx.translate(32, 31.2);
      ctx.scale(1.25, 1.5);
      ctx.translate(-32, -31.2);
    }
    ctx.fillStyle = x.mouth;
    ctx.fill(P2(GRIN));
    ctx.fillStyle = x.tongue;
    ctx.fill(P2(TONGUE));
    ctx.restore();
  } else {
    ctx.lineWidth = f.mouth === 'frown' ? 0.9 : 0.8;
    ctx.stroke(P2(f.mouth === 'frown' ? FROWN : SMILE));
  }
}

/* ---------------- the model ---------------- */

function buildFox(faceTexture: Texture) {
  const f = FOX;
  const unit = new SphereGeometry(1, 36, 24);
  const fur = new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.74, sheen: 0.55, sheenRoughness: 0.5, sheenColor: '#ffd0a6' });
  const furPlain = new MeshPhysicalMaterial({ color: f.fur, roughness: 0.74, sheen: 0.55, sheenRoughness: 0.5, sheenColor: '#ffd0a6' });
  const sock = new MeshPhysicalMaterial({ color: f.sock, roughness: 0.62, sheen: 0.5, sheenRoughness: 0.45, sheenColor: '#a07a7c' });
  const cream = new MeshStandardMaterial({ color: f.cream, roughness: 0.8 });
  const inner = new MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.8 });
  const nose = new MeshPhysicalMaterial({ color: f.nose, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  const pad = new MeshStandardMaterial({ color: f.pad, roughness: 0.55 });
  const face = new MeshPhysicalMaterial({
    map: faceTexture,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    roughness: 0.74,
    sheen: 0.55,
    sheenRoughness: 0.5,
    sheenColor: '#ffd0a6',
    emissive: '#ffffff',
    emissiveMap: faceTexture,
    emissiveIntensity: 0.05,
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
  const FUR = new Color(f.fur);
  const CREAM = new Color(f.cream);
  const CHIN = new Color(f.creamShade);
  /** Cream where the flat mask is, seen from the front, on the head (local) or anything on it. The face texture draws
   *  its edge crisp across the face, so the head's own colours keep a little inside it (never bleeding past it). */
  const maskAt = (x: number, y: number, bias = 0.9, soft = 0.7) => inside(MASK_POLY, gridX(x), gridY(y), soft, bias);

  // The figure stands on the ground at its middle. Inside it the body sways about the ground under it (hum, dance) and
  // shudders when cross; the torso is posed from the tables, and breathes. The tail rides beside the torso.
  const fig = new Group();
  const hop = new Group(); // the dance's bounce
  fig.add(hop);
  const sway = new Group();
  hop.add(sway);
  const torso = new Group();
  sway.add(torso);
  const breath = new Group();
  torso.add(breath);

  // The torso: an egg, fuller toward its hips, a little deeper at the chest than the back. Its chest is the flat
  // drawing's cream chest, laid on as it sits facing us; its belly is pale.
  const torsoGeo = lathe(
    [
      [0.01, -16.6],
      [5.4, -15.8],
      [8.8, -13.8],
      [10.8, -10.6],
      [11.6, -6.6],
      [11.4, -1.6],
      [10.6, 3.4],
      [9.4, 8],
      [7.8, 12],
      [5.6, 15],
      [0.01, 16.8],
    ],
    56,
    48,
  );
  {
    const p = torsoGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (p.getZ(i) > 0 ? 0.74 : 0.68));
    relight(torsoGeo);
    const sit = new Vector3();
    const belly = new Color(f.furLight);
    paint(torsoGeo, (bx, by, bz, out) => {
      onTorso(SIT, sit.set(bx, by, bz), sit);
      const front = smooth(0.5, 3.5, bz);
      const chest = inside(CHEST_POLY, sit.x + 32, 61.6 - sit.y, 0.9) * front;
      // The throat's cream carried on down the top of its chest (seen standing, under its chin).
      const throat = smooth(9, 13.5, by) * smooth(0.25, 0.7, bz / (Math.hypot(bx, bz) || 1));
      const pale = 0.3 * smooth(3, 6, bz) * smooth(-14, -9, by) * (1 - smooth(0, 5, by));
      return out.copy(FUR).lerp(belly, pale).lerp(CREAM, Math.max(chest, throat));
    });
  }
  breath.add(new Mesh(torsoGeo, fur));

  // The neck: a thick column from the top of the chest up into the head, its throat cream, on a round cream breast
  // (which stands out before it when it is on all fours, as the flat side view's chest).
  const neck = new Group();
  neck.position.copy(NECK_AT);
  breath.add(neck);
  const NECK_R = 6.2;
  const NECK_Z = 0.8;
  const neckGeo = lathe(
    [
      [NECK_R, 0],
      [NECK_R * 0.95, 0.3],
      [NECK_R * 0.86, 0.62],
      [NECK_R * 0.74, 0.9],
      [0.01, 1.02],
    ],
    24,
    32,
  );
  const throat = (x: number, z: number, out: Color) => out.copy(FUR).lerp(CREAM, smooth(-0.15, 0.4, z / (Math.hypot(x, z / NECK_Z) || 1)));
  {
    const p = neckGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * NECK_Z);
    relight(neckGeo);
    paint(neckGeo, (x, _y, z, out) => throat(x, z, out));
  }
  const neckMesh = new Mesh(neckGeo, fur);
  const breastGeo = new SphereGeometry(1, 40, 28);
  paint(breastGeo, (x, _y, z, out) => throat(x, z * NECK_Z, out));
  const breast = new Mesh(breastGeo, fur);
  breast.scale.set(NECK_R, NECK_R, NECK_R * NECK_Z);
  neck.add(neckMesh, breast);
  const headPivot = new Group();
  neck.add(headPivot);

  // The head, built about its middle.
  const head = new Group();
  const headGeo = new SphereGeometry(1, 88, 64);
  {
    const p = headGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const ux = p.getX(i);
      const uy = p.getY(i);
      const uz = p.getZ(i);
      const y = uy * (uy > 0 ? SKULL.top : SKULL.bottom);
      const x = ux * SKULL.x * cheek(y);
      const z = uz * SKULL.z * jaw(y) + (uz > 0 ? muzzle(x, y) * smooth(0.25, 0.85, uz) : 0);
      p.setXYZ(i, x, y, z);
    }
    relight(headGeo);
    // Orange, the mask cream where the flat face has it (fading off round the back of its cheeks), and cream under
    // its jaw, running down into its throat.
    // Round its cheeks the mask's edge curves down toward its throat, so its nape stays orange.
    paint(headGeo, (x, y, z, out) => {
      const back = Math.max(0, 0.4 * SKULL.z - z);
      const front = smooth(-0.7 * SKULL.z, 0, z);
      const under = smooth(-0.55, -0.85, y / SKULL.bottom) * smooth(-0.3 * SKULL.z, 0.35 * SKULL.z, z);
      const cream = Math.max(maskAt(x, y + 0.7 * back) * front, under);
      return out.copy(FUR).lerp(CREAM, cream).lerp(CHIN, smooth(-0.7, -1, y / SKULL.bottom) * 0.5 * cream);
    });
  }
  const skull = new Mesh(headGeo, fur);
  head.add(skull);

  // Its nose, a small black rounded heart on the end of the muzzle.
  const noseY = faceY(28.6);
  const noseZ = skullZ(0, noseY);
  {
    const g = new SphereGeometry(1, 28, 20);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      p.setX(i, p.getX(i) * (1 - 0.34 * Math.max(0, -y)) * (1 + 0.08 * Math.max(0, y)));
    }
    relight(g);
    const m = new Mesh(g, nose);
    m.position.set(0, noseY + 0.15, noseZ - 0.35);
    m.scale.set(1.8, 1.3, 1.15);
    m.rotation.x = -0.25;
    head.add(m);
  }

  // Cheek ruffs: two pointed tufts each side, flaring out where the flat outline does, cream below the mask's edge.
  const tuftGeo = lathe(
    [
      [0.01, -1.2],
      [2.4, -0.8],
      [3.1, 0.4],
      [2.8, 2],
      [1.9, 3.8],
      [0.9, 5.4],
      [0.25, 6.5],
      [0.01, 6.9],
    ],
    32,
    28,
  );
  {
    const p = tuftGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * 0.55);
    relight(tuftGeo);
  }
  const ruffs = new Group();
  head.add(ruffs);
  const RUFFS = [
    { base: new Vector3(-12.6, -2.4, 4.4), tip: new Vector3(faceX(12.2), faceY(27.6), 2.2), size: 1.05 },
    { base: new Vector3(-11.8, -6.8, 4.6), tip: new Vector3(faceX(13.6), faceY(31.4), 2.4), size: 0.95 },
  ];
  for (const side of [-1, 1]) {
    for (const r of RUFFS) {
      const base = r.base.clone().setX(side * Math.abs(r.base.x));
      const tip = r.tip.clone().setX(side * Math.abs(r.tip.x));
      const along = tip.clone().sub(base);
      const len = along.length();
      const m = new Mesh(tuftGeo.clone(), fur);
      m.position.copy(base);
      aim(along, new Vector3(0, 0.3, 1), m.quaternion);
      m.scale.set(r.size, len / 6.9, r.size);
      m.updateMatrix();
      const v = new Vector3();
      paint(m.geometry, (x, y, z, out) => {
        v.set(x, y, z).applyMatrix4(m.matrix);
        return out.copy(FUR).lerp(CREAM, Math.max(maskAt(v.x, v.y, 0.3, 0.9), smooth(-5, -8, v.y)));
      });
      ruffs.add(m);
    }
  }

  // Big pointed ears on the top corners of its head: a flattened cone cupped in front, black at the tip (further down
  // its back, as a red fox's), a pale inside running to pink, two white tufts. Built for the left ear; the right is its
  // mirror image.
  const EAR = { h: 16.4, r: 9 };
  const earProfile: [number, number][] = [
    [0.01, -3.4],
    [EAR.r * 0.6, -3],
    [EAR.r * 0.9, -1.8],
    [EAR.r, 0.4],
    [EAR.r * 0.8, 0.2 * EAR.h],
    [EAR.r * 0.56, 0.44 * EAR.h],
    [EAR.r * 0.33, 0.67 * EAR.h],
    [EAR.r * 0.15, 0.86 * EAR.h],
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
  /** The ear's front surface (cupped): how far forward it is at a point across and up it. */
  const earFront = (x: number, y: number) => {
    const r = Math.max(0.05, earRadius(y));
    const c = clamp01(Math.abs(x) / r);
    return 0.36 * r * Math.sqrt(1 - c * c) * (-0.45 + 1.45 * c * c);
  };
  const earGeo = lathe(earProfile, 48, 32);
  {
    const tipFront = ramp([
      [0, f.sockDeep],
      [0.17, f.sock],
      [0.32, f.furDeep],
      [0.5, f.fur],
      [1, f.fur],
    ]);
    const tipBack = ramp([
      [0, f.sockDeep],
      [0.3, f.sock],
      [0.5, f.furDeep],
      [0.7, f.fur],
      [1, f.fur],
    ]);
    const p = earGeo.attributes.position;
    const col = new Float32Array(p.count * 3);
    const a = new Color();
    const b = new Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const r = Math.hypot(x, z) || 1;
      // The front cupped (its rim forward, its middle sunk back), the back rounded.
      p.setZ(i, z > 0 ? 0.36 * z * (-0.45 + 1.45 * (x / r) ** 2) : z * 0.55);
      const q = 1 - clamp01(y / EAR.h);
      tipBack(q, a).lerp(tipFront(q, b), smooth(-0.25, 0.25, z / r));
      col.set([a.r, a.g, a.b], i * 3);
    }
    earGeo.setAttribute('color', new Float32BufferAttribute(col, 3));
    relight(earGeo);
  }
  // The pale inside, laid in the cup: the lower two thirds of the ear (EAR_IN), its top cream, its base pink.
  const innerGeo = (() => {
    const rows = 18;
    const cols = 14;
    const pos: number[] = [];
    const col: number[] = [];
    const top = new Color(f.earLight);
    const bottom = new Color(f.earDeep);
    const c = new Color();
    const y0 = 0.7;
    const h = 11;
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const y = y0 + v * h;
      const hw = 5.6 * Math.pow(1 - v, 0.85) + 0.05;
      for (let i = 0; i <= cols; i++) {
        const w = (i / cols) * 2 - 1;
        const x = w * hw;
        pos.push(x, y, earFront(x, y) + 0.12 + 0.35 * (1 - w * w) * (1 - v));
        c.copy(bottom).lerp(top, smooth(0, 0.8, v));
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
  /** A white tuft: a thin curl tapering to a point. */
  const hair = (a: [number, number], b: [number, number], c: [number, number]) => {
    const z = (x: number, y: number) => earFront(x, y) + 0.5;
    const curve = new QuadraticBezierCurve3(new Vector3(a[0], a[1], z(...a)), new Vector3(b[0], b[1], z(...b) + 0.15), new Vector3(c[0], c[1], z(...c)));
    const g = new TubeGeometry(curve, 10, 0.32, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = Math.floor(i / 7) / 10;
      const at = curve.getPointAt(u);
      const k = 1 - 0.9 * u;
      p.setXYZ(i, at.x + (p.getX(i) - at.x) * k, at.y + (p.getY(i) - at.y) * k, at.z + (p.getZ(i) - at.z) * k);
    }
    g.computeVertexNormals();
    return new Mesh(g, cream);
  };
  // In the ear's own axes (up its middle, across toward the head's middle): the flat drawing's EAR_TUFT.
  const ears = [-1, 1].map((side) => {
    const mirrorGroup = new Group();
    mirrorGroup.scale.x = -side;
    const pivot = new Group();
    pivot.position.set(faceX(22.8), faceY(17.7) - 0.4, 1.2);
    pivot.rotation.order = 'YXZ';
    const shell = new Mesh(earGeo, fur);
    pivot.add(shell, new Mesh(innerGeo, inner), hair([-3.64, 1.66], [-1.6, 4], [0.17, 5.37]), hair([-0.95, 0.8], [1.1, 2.25], [2.88, 2.7]));
    mirrorGroup.add(pivot);
    head.add(mirrorGroup);
    return pivot;
  });

  // The face, pressed onto the head from the front, as the flat drawing lays it out.
  head.updateMatrixWorld(true);
  {
    const projector = new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2), 9);
    const size = new Vector3(FACE.w * FACE_SCALE, FACE.h * FACE_SCALE, 22);
    // Faded out where the head turns away to its sides, so the cream it draws does not smear back round the cheeks
    // (the head's own colours carry the mask on round them).
    const decal = new DecalGeometry(skull, projector, new Euler(), size);
    const n = decal.attributes.normal;
    const alpha = new Float32Array(n.count * 4);
    for (let i = 0; i < n.count; i++) alpha.set([1, 1, 1, smooth(0.18, 0.5, n.getZ(i))], i * 4);
    decal.setAttribute('color', new Float32BufferAttribute(alpha, 4));
    head.add(new Mesh(decal, face));
  }

  // Napping: a bubble that grows from its nose.
  const bubble = new Group();
  bubble.position.set(1.4, noseY - 0.6, noseZ + 0.6);
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(2.4, -0.4, 2.2);
  film.scale.setScalar(5.2);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);
  headPivot.add(head);

  /* Legs. Each hangs from a point of the torso in a group turned back by the torso's tilt (so its angles are the
     figure's own), which lifts it, and inside it a chain of segments. */
  const frontLeg = ramp([
    [0, f.fur],
    [0.24, f.fur],
    [0.37, f.furDeep],
    [0.5, f.sock],
    [1, '#2c1d1f'],
  ]);
  const upperGeo = paint(limb(ARM.a, 3.2, 2.65), (_x, y, _z, out) => frontLeg(-y / (ARM.a + ARM.b), out));
  const foreGeo = paint(limb(ARM.b, 2.65, 2.3), (_x, y, _z, out) => frontLeg((ARM.a - y) / (ARM.a + ARM.b), out));
  const shankRamp = ramp([
    [0, f.fur],
    [0.5, f.fur],
    [0.82, f.furDeep],
    [1, f.sock],
  ]);
  const thighGeo = paint(limb(LEG.c, 3.4, 2.7), (_x, _y, _z, out) => out.copy(FUR));
  const shankGeo = paint(limb(LEG.d, 2.5, 2.05), (_x, y, _z, out) => shankRamp(-y / LEG.d, out));
  const metaGeo = paint(limb(LEG.e, 2.05, 1.85), (_x, y, _z, out) => out.set(f.sock).lerp(new Color('#2c1d1f'), clamp01(-y / LEG.e)));
  const toeGeo = limb(1.6, 0.32, 0.26);
  const toeMat = new MeshStandardMaterial({ color: f.sockLight, roughness: 0.7 });
  /** A dark paw, its toes forward, two little toe lines on top; pads underneath (shown when it is raised). */
  const paw = (parent: Group, r: [number, number, number], lift: number, withPads: boolean) => {
    const g = new Group();
    g.position.set(0, -lift, 1.1);
    g.add(ball(sock, 0, 0, 0, ...r));
    for (const k of [-1, 1]) {
      const t = new Mesh(toeGeo, toeMat);
      t.position.set(k * r[0] * 0.36, r[1] * 0.62, r[2] * 0.62);
      t.rotation.x = 1.15;
      g.add(t);
    }
    let pads: Group | null = null;
    if (withPads) {
      pads = new Group();
      pads.add(ball(pad, 0, -r[1] * 0.82, -0.3, 1.75, 0.5, 1.4));
      for (const k of [-1, 0, 1]) pads.add(ball(pad, k * 1.65, -r[1] * 0.7, 1.55 + (1 - Math.abs(k)) * 0.45, 0.66, 0.4, 0.66));
      pads.visible = false;
      g.add(pads);
    }
    parent.add(g);
    return pads;
  };
  const front = [-1, 1].map((side) => {
    const root = new Group();
    root.position.set(side * SHOULDER_X, SIT.shoulder[0], SIT.shoulder[1]);
    const lift = new Group();
    root.add(lift);
    const upper = new Group();
    lift.add(upper);
    const upperMesh = new Mesh(upperGeo, fur);
    upper.add(upperMesh);
    const elbow = new Group();
    elbow.position.y = -ARM.a;
    upper.add(elbow);
    const fore = new Group(); // stretched when its forelegs fold across its chest
    elbow.add(fore);
    const foreMesh = new Mesh(foreGeo, fur);
    fore.add(foreMesh);
    const wrist = new Group();
    wrist.position.y = -ARM.b;
    elbow.add(wrist);
    const pads = paw(wrist, [3.3, 1.9, 3.4], 0.6, true)!;
    torso.add(root);
    return { side, root, lift, upper, elbow, fore, wrist, pads, slim: [upperMesh, foreMesh] };
  });
  const hind = [-1, 1].map((side) => {
    const root = new Group();
    root.position.set(side * HIP.x, HIP.y, HIP.z);
    const lift = new Group();
    root.add(lift);
    const thigh = new Group();
    lift.add(thigh);
    thigh.add(new Mesh(thighGeo, fur));
    // The haunch: a big round thigh, as the flat drawing's.
    const haunch = ball(furPlain, side * 1.7, -3.9, 0.9, ...HAUNCH);
    thigh.add(haunch);
    const knee = new Group();
    knee.position.y = -LEG.c;
    thigh.add(knee);
    const shankMesh = new Mesh(shankGeo, fur);
    knee.add(shankMesh);
    const hock = new Group();
    hock.position.y = -LEG.d;
    knee.add(hock);
    const metaMesh = new Mesh(metaGeo, fur);
    hock.add(metaMesh);
    const ankle = new Group();
    ankle.position.y = -LEG.e;
    hock.add(ankle);
    paw(ankle, [2.8, 1.5, 3.4], 0.4, false);
    torso.add(root);
    return { side, root, lift, thigh, knee, hock, ankle, haunch, slim: [shankMesh, metaMesh] };
  });

  /* The tail: a bushy tube from a thin root, fullest past its middle, rounding to a cream tip, bound to a chain of bones
     laid along a straight line from 0 to 1 (posed along a curve each frame, the bones' length scaled to the curve's). */
  const tail = new Group();
  sway.add(tail);
  const tailGeo = (() => {
    const rings = 72;
    const around = 20;
    const prof = new SplineCurve(
      [
        [0, 0.01],
        [0.015, 1.5],
        [0.07, 2.5],
        [0.2, 4.4],
        [0.4, 5.9],
        [0.6, 6.1],
        [0.76, 5.8],
        [0.87, 5.1],
        [0.94, 4],
        [0.98, 2.5],
        [1, 0.01],
      ].map(([u, r]) => new Vector2(u, r)),
    );
    const pts = prof.getPoints(rings * 3);
    const radius = (u: number) => {
      for (let i = 1; i < pts.length; i++) if (u <= pts[i].x) return lerp(pts[i - 1].y, pts[i].y, (u - pts[i - 1].x) / (pts[i].x - pts[i - 1].x || 1));
      return 0.01;
    };
    const colour = ramp([
      [0, '#c84a22'],
      [0.5, f.fur],
      [0.72, f.fur],
      [0.79, f.furLight],
      [0.84, '#ffe2c8'],
      [0.87, f.cream],
      [1, f.light],
    ]);
    const pos: number[] = [];
    const col: number[] = [];
    const skinIndex: number[] = [];
    const skinWeight: number[] = [];
    const c = new Color();
    for (let j = 0; j <= rings; j++) {
      const u = j / rings;
      const r = radius(u);
      colour(u, c);
      const b = Math.min(TAIL_BONES - 1, Math.floor(u * TAIL_BONES));
      const w = clamp01(u * TAIL_BONES - b);
      for (let i = 0; i <= around; i++) {
        const a = (i / around) * Math.PI * 2;
        // A little ruffle round it, so it reads as fur rather than a sausage.
        const fluff = 1 + 0.02 * Math.sin(a * 5 + u * 31) * smooth(0.1, 0.3, u) * (1 - smooth(0.9, 1, u));
        pos.push(Math.cos(a) * r * fluff, u * TAIL_BIND, Math.sin(a) * r * fluff);
        col.push(c.r, c.g, c.b);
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
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new Uint16BufferAttribute(skinIndex, 4));
    g.setAttribute('skinWeight', new Float32BufferAttribute(skinWeight, 4));
    g.setIndex(index);
    relight(g);
    return g;
  })();
  const bones: Bone[] = [];
  for (let k = 0; k <= TAIL_BONES; k++) {
    const b = new Bone();
    b.position.set(0, (k / TAIL_BONES) * TAIL_BIND, 0);
    bones.push(b);
    tail.add(b);
  }
  const tailMesh = new SkinnedMesh(tailGeo, fur);
  tailMesh.frustumCulled = false;
  tail.add(tailMesh);
  tail.updateMatrixWorld(true);
  tailMesh.bind(new Skeleton(bones));

  return { fig, hop, sway, torso, breath, neck, neckMesh, headPivot, head, ears, front, hind, tail, bones, bubble };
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
  const p = buildFox(faceTexture);

  const P: Pose = { ...SIT };
  const gaze = new Euler();
  const v1 = new Vector3();
  const v2 = new Vector3();
  const v3 = new Vector3();
  const qa = new Quaternion();
  const qb = new Quaternion();
  const qc = new Quaternion();
  const qd = new Quaternion();
  const qLevel = [-1, 1].map((side) => pawTurn(new Vector3(side * 0.16, 0, 1), DOWN, new Quaternion()));
  const tailCurve = new CatmullRomCurve3(TAIL_SIT.map((v) => v.clone()), false, 'centripetal');
  const tailPts = Array.from({ length: TAIL_BONES + 1 }, () => new Vector3());
  const tailTan = Array.from({ length: TAIL_BONES + 1 }, () => new Vector3());
  const tailNorm = new Vector3();
  const tailRoot = new Vector3();
  let doze = 0;
  let lastGait = 0;
  let tailLength = 0;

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

  const model: Model = {
    root: p.fig,
    bubble: p.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [16.2 + i * 4.4, 50.6 + i * 4.9, 6]), size: [4.4, 5.2, 6], nap: [-13, -20, 4] },
      notes: { at: [0, 1].map((i) => [20.6 + i * 5, 47.4 + i * 5.8, 6]), size: [6.2, 5.6] },
      shadow: { w: 40, d: 8, z: 3, napGrow: [0.35, 0.6], napZ: 1 },
      turn: { walk: 1.3, nap: NAP_TURN, yaw: 0.38, pitch: 0.2, stand: 1.2 },
    },
    drawFace(face: Face) {
      drawFace(faceCtx, face);
      faceTexture.needsUpdate = true;
    },
    apply(f) {
      const { lie, crossed } = f;
      const g = f.gait;
      lastGait = g;
      const walking = f.walking;
      const dancing = f.dance >= 0;
      const rear = dancing ? f.up : 0;
      const stand = f.stand * (1 - rear);
      blend(SIT, STAND, f.stand, P);
      blend(P, REAR, rear, P);
      blend(P, NAP, lie, P);

      // The dance's bounce: up on the off-beats (and the last big one), squashed a little on each beat.
      let up = 0;
      let squash = 1;
      if (dancing && f.up > 0.5) {
        const r = f.rise - 1;
        up = Math.max(0, r) * 8.5 * 0.8;
        squash = 1 + Math.min(0, r) * 0.14;
      }
      p.hop.position.y = up;
      p.hop.scale.y = squash;
      p.sway.rotation.z = -rad(f.sway) * (walking ? 0.4 : 1);
      p.sway.position.x = f.shake;

      // The torso: posed, dipping as the legs spread in the trot, stretching up as it wakes.
      const bob = walking ? QUAD.bob * keys(BOB, g, LIN) : 0;
      p.torso.position.set(0, P.c[0] - bob, P.c[1]);
      p.torso.rotation.x = P.tilt;
      const stretch = f.stretch >= 0 ? keys(STRETCHING, f.stretch, IN_OUT) : 0;
      p.breath.scale.set(f.bx, f.by * (1 + 0.045 * stretch), f.bx);

      // The neck and head. Its neck turned back by the torso's tilt, leaning to where the head sits; the head held
      // level, turned toward the pointer, tipped to wonder or nodding off, nodding with the trot. On all four legs it
      // turns its head to us, three quarters toward the way it goes, as the flat side view draws it; napping, it
      // turns it back to us with its cheek tipped toward the ground.
      p.neck.rotation.x = -P.tilt;
      const nv = v1.set(P.neck[0], P.neck[1], P.neck[2]);
      p.headPivot.position.copy(nv);
      const len = nv.length();
      p.neckMesh.quaternion.setFromUnitVectors(Y_AXIS, v2.copy(nv).divideScalar(len));
      p.neckMesh.scale.set(1, len, 1);
      doze = approach(doze, f.asleep && !f.lying ? 1 : 0, f.dt, 0.2);
      const dozeDeg = !f.motion ? 9 : walking ? keys(DOZE_WALK, g, IN_OUT) : keys(DOZE, (f.age('is-asleep') % 3.6) / 3.6, IN_OUT);
      const dozeDrop = !f.motion || walking ? 1 : keys(DOZE_DROP, (f.age('is-asleep') % 3.6) / 3.6, IN_OUT);
      const nod = walking ? rad(QUAD.nod) * keys(NOD, g, IN_OUT) : 0;
      const onFour = stand * (1 - lie);
      const view = onFour * (f.dir * 0.42 - f.facing);
      gaze.set(
        f.pitch + nod + doze * rad(dozeDeg) + lie * NAP_HEAD.pitch - 0.16 * stretch,
        f.yaw + view + lie * NAP_HEAD.yaw,
        f.roll - rad(f.headRoll) + lie * NAP_HEAD.roll,
        'YXZ',
      );
      p.head.quaternion.setFromEuler(gaze);
      p.head.scale.setScalar(P.head);
      p.headPivot.position.y -= doze * dozeDrop * 1.1;

      // Ears: perked or drooping, a flick; laid flat back when cross.
      p.ears.forEach((ear, i) => {
        const flick = i ? f.flickR : f.flickL;
        ear.rotation.set(-0.2 - 0.06 * f.perk - 0.42 * crossed, -0.32, 0.46 - 0.1 * f.perk + rad(flick) + 0.66 * crossed);
        ear.scale.y = 1 - 0.18 * crossed;
      });

      // Front legs: from the pose; swung in the trot; raised to wave, cheer, stretch and dance (the elbow bending, the
      // pad turned to us); folded across its chest when cross.
      const slim = 1 - SLIM.legs * onFour;
      for (const leg of [...p.front, ...p.hind]) for (const m of leg.slim) m.scale.set(slim, 1, slim);
      for (const leg of p.hind) leg.haunch.scale.set(...HAUNCH).multiplyScalar(1 - SLIM.haunch * onFour);

      const boost = f.wave >= 0 || f.jump >= 0 ? 1.2 : 1;
      let raiseRight = dancing ? keys(DANCE_PAW_RIGHT, f.dance, IN_OUT) : 0;
      if (f.jump >= 0) raiseRight += keys(CHEER, f.jump, OUT) * 1.1;
      // Waking, it stretches both forepaws up over its head (the runtime raises the left).
      if (f.stretch >= 0) raiseRight += keys(STRETCH, f.stretch, OUT) * 0.95;
      p.front.forEach((leg) => {
        const side = leg.side;
        const near = (side < 0) === (f.dir > 0);
        const phase = (g + (near ? 0 : 0.5)) % 1;
        const swing = walking ? rad(QUAD.swing) * keys(SWING, phase, LIN) : 0;
        const flex = walking ? keys(LIFT, phase, LIN) : 0;
        const raise = rad(side < 0 ? f.raiseL * boost : raiseRight);
        const raised = smooth(0, 1, raise / rad(100));
        const upper = dirOf(P.front[0] + swing, P.front[2], side, v1);
        const fore = dirOf(P.front[1] + swing - 0.9 * flex, P.front[2], side, v2);
        if (raise > 0) {
          upper.applyAxisAngle(Z_AXIS, side * raise * 0.86).applyAxisAngle(X_AXIS, -0.3 * raised);
          fore.applyAxisAngle(Z_AXIS, side * (raise * 0.86 + rad(30) * raised)).applyAxisAngle(X_AXIS, -0.35 * raised);
        }
        const i = side < 0 ? 0 : 1;
        const loose = 1 - crossed;
        upper.lerp(CROSS.upper[i], crossed).normalize();
        fore.lerp(CROSS.fore[i], crossed).normalize();
        // The paw: level on the ground (flipping back as it swings through), its pad to us when raised, folded in.
        const pawQ = qb.copy(qLevel[i]);
        if (flex > 0) pawQ.premultiply(qc.setFromAxisAngle(X_AXIS, 1.1 * flex));
        if (raised > 0) pawQ.slerp(pawTurn(v3.set(fore.x, fore.y, 0), Z_AXIS, qc), raised * loose);
        if (crossed > 0) pawQ.slerp(pawTurn(fore, v3.set(0, -0.3, -1), qc), crossed);
        leg.root.rotation.x = -P.tilt;
        leg.root.position.set(side * SHOULDER_X, P.shoulder[0], P.shoulder[1]);
        leg.lift.position.y = walking ? QUAD.lift * flex : 0;
        leg.fore.scale.y = 1 + (CROSS.stretch - 1) * crossed;
        leg.wrist.position.y = -ARM.b * leg.fore.scale.y;
        chain([leg.upper, leg.elbow, leg.wrist], [upper, fore], pawQ);
        leg.pads.visible = raised > 0.2 && crossed < 0.5;
      });

      // Hind legs: from the pose; swung in the trot; kicking out in the dance, tucked up in the jump, the left one
      // stamping when cross.
      p.hind.forEach((leg) => {
        const side = leg.side;
        const near = (side < 0) === (f.dir > 0);
        const phase = (g + (near ? 0.5 : 0)) % 1;
        const swing = walking ? rad(QUAD.swingBack) * keys(SWING, phase, LIN) : 0;
        const flex = walking ? keys(LIFT, phase, LIN) : 0;
        const kick = side < 0 ? f.kickL : f.kickR;
        const stamp = side < 0 ? f.stomp * (1 - f.stand) : 0;
        const tuck = f.tuck;
        const [t, s, m, out] = P.hind;
        const thigh = dirOf(t + swing + 0.28 * tuck + 0.3 * stamp, out, side, v1);
        const shank = dirOf(s + swing - 0.6 * flex - 0.45 * tuck, out, side, v2);
        const meta = dirOf(m + swing + 0.5 * flex + 0.2 * tuck, out, side, v3);
        if (kick) for (const d of [thigh, shank, meta]) d.applyAxisAngle(Z_AXIS, -rad(kick) * rear);
        const pawQ = qb.copy(qLevel[side < 0 ? 0 : 1]);
        if (flex > 0) pawQ.premultiply(qc.setFromAxisAngle(X_AXIS, 0.8 * flex));
        if (stamp > 0) pawQ.premultiply(qc.setFromAxisAngle(X_AXIS, -0.25 * stamp));
        leg.root.rotation.x = -P.tilt;
        leg.lift.position.y = (walking ? QUAD.lift * flex : 0) + (Math.abs(kick) / 16) * 2 * rear + 1.4 * tuck + 2.2 * stamp;
        chain([leg.thigh, leg.knee, leg.hock, leg.ankle], [thigh, shank, meta], pawQ);
      });

      // The tail: blended from its poses (wrapped round, streaming behind, held up, round its front), riding on the
      // torso; swinging with the trot and swaying as it stands; swishing to the dance and lashing when cross; its tip
      // curling now and then, twitching in a dream; fluffed up in a jump.
      onTorso(P, TAIL_AT, tailRoot);
      tailRoot.y -= bob;
      const held = Math.max(crossed * (1 - f.stand), rear);
      const shapeSit = TAIL_SHAPE.sit;
      let across = lerp(lerp(lerp(shapeSit[0], TAIL_SHAPE.stand[0], f.stand), TAIL_SHAPE.swish[0], held), TAIL_SHAPE.nap[0], lie);
      let tall = lerp(lerp(lerp(shapeSit[1], TAIL_SHAPE.stand[1], f.stand), TAIL_SHAPE.swish[1], held), TAIL_SHAPE.nap[1], lie);
      const fluff = f.jump >= 0 ? 0.24 * keys(FX_FLUFF, f.jump, OUT) : 0;
      across *= 1 + fluff * 0.6;
      tall *= 1 + fluff;
      let swish = 0;
      if (dancing) swish = -rad(keys(FX_SWISH, f.dance, IN_OUT));
      else if (f.angry && f.motion) swish = -rad(keys(FX_LASH, (f.age('is-angry') % 3.2) / 3.2, IN_OUT)) * crossed;
      const sway = walking
        ? rad(QUAD.tailSway) * keys(TAIL_SWAY, g, IN_OUT)
        : f.motion && f.on('is-standing')
          ? rad(QUAD.tailSway) * keys(TAIL_SWAY, (f.t % 2.4) / 2.4, IN_OUT) * stand
          : 0;
      const pts = tailCurve.points;
      for (let k = 0; k < pts.length; k++) {
        const o = pts[k].copy(TAIL_SIT[k]).lerp(TAIL_STAND[k], f.stand).lerp(TAIL_SWISH[k], held).lerp(TAIL_NAP[k], lie);
        if (sway) o.applyAxisAngle(X_AXIS, sway * stand);
        if (swish) o.applyAxisAngle(Z_AXIS, swish * held);
        o.add(tailRoot);
      }
      tailCurve.updateArcLengths();
      tailLength = tailCurve.getLength();
      for (let k = 0; k <= TAIL_BONES; k++) tailCurve.getPointAt(k / TAIL_BONES, tailPts[k]);
      // The tip curling up (as the flat tip turns about its root), bending a little more at each bone.
      let curl = 0;
      const tipped = Math.max(f.once('is-twitch-right', 0.9), f.jump);
      if (tipped >= 0) curl = rad(keys(FX_TIP, tipped, IN_OUT));
      else if (f.motion && !f.asleep && !f.angry && !f.on('is-standing')) curl = rad(keys(FX_CURL, (f.t % 6.4) / 6.4, IN_OUT));
      curl += -rad(f.dream) * 1.6;
      curl *= 1 - held;
      if (Math.abs(curl) > 1e-4) {
        const from = Math.round(TAIL_BONES * 0.62);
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
      // Sitting, it is fullest where it comes round its side (as the flat drawing's, heaped up behind its haunch).
      const heap = 0.45 * (1 - f.stand) * (1 - held) * (1 - lie);
      // Bones along the curve, each turned by carrying the last one's frame along (so the tail never twists).
      tailNorm.copy(Y_AXIS).addScaledVector(tailTan[0], -tailTan[0].y);
      if (tailNorm.lengthSq() < 1e-4) tailNorm.set(0, 0, -1);
      tailNorm.normalize();
      for (let k = 0; k <= TAIL_BONES; k++) {
        if (k > 0) {
          const axis = v1.crossVectors(tailTan[k - 1], tailTan[k]);
          const s = axis.length();
          if (s > 1e-6) tailNorm.applyAxisAngle(axis.divideScalar(s), Math.atan2(s, tailTan[k - 1].dot(tailTan[k])));
        }
        const t = tailTan[k];
        const x = v2.crossVectors(t, tailNorm).normalize();
        const z = v3.crossVectors(x, t);
        const b = p.bones[k];
        b.position.copy(tailPts[k]);
        b.quaternion.setFromRotationMatrix(M4.makeBasis(x, t, z));
        const u = k / TAIL_BONES;
        const bulk = heap * Math.exp(-(((u - 0.38) / 0.15) ** 2));
        b.scale.set(across * (1 + 0.25 * bulk), 1, tall * (1 + bulk));
      }
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      const tip = p.bones[TAIL_BONES].position;
      const root = p.bones[0].position;
      return { gait: r(lastGait), tail: r(tailLength), doze: r(doze), rootY: r(root.y), rootZ: r(root.z), tipX: r(tip.x), tipY: r(tip.y), tipZ: r(tip.z) };
    },
  };
  return model;
};
