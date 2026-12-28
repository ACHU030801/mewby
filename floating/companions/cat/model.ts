/**
 * Mewby, the cat, in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * The first four-legged model, and the worked example for the others (read it with ../gaits/quadruped.css). Built here
 * from rounded shapes, with no files: a navy tuxedo cat with a soft velvety sheen, a white bib pressed onto its chest,
 * white paws, tall ears with pink insides and white tufts, a pink nose that stands out from a white muzzle, thin pale
 * whiskers, and a long tail. Its face is the flat cat's own face: the same paths, drawn into a texture and pressed
 * onto the head. Units are the flat drawing's 64-unit grid: x across from its middle, y up from the ground under it,
 * z toward the viewer.
 *
 * How a four-legged model is put together:
 *
 *  - The torso is one rigid body with its spine along its local +y (head end up, rump end down) and its belly toward
 *    local +z. Sitting, it leans forward from upright; standing on four legs, it lies along +z, head first, so the
 *    runtime's walking turn (`config.turn.walk`, about 1.3 radians) shows it nearly side on.
 *  - Every pose (sitting, standing, up on its hind legs for the dance, curled up for a nap) is a table of numbers
 *    (`Pose`): where the torso is and how far it leans, where the neck, shoulders and hips are, and how each leg is
 *    bent. Each frame blends them: sitting to standing by `stand`, to rearing by the dance's rise, to napping by `lie`.
 *  - The neck and the front legs hang from the torso, so they follow it as it leans, bobs and breathes; their own
 *    turns are written in the body's frame (upright) and the torso's lean is taken back out of them. The hind legs
 *    stand in the body's frame, outside the torso.
 *  - Each front leg is shoulder, upper leg, elbow, forearm and wrist; each hind leg is hip, haunch (a big round thigh),
 *    hock, shank and paw. A paw stays level with the ground unless a leg is raised: then it turns its pink pad to us.
 *  - The trot (`trotStep`) follows ../gaits/quadruped.css exactly: each leg planted ahead, pushed back along the
 *    ground, lifted and swung through; the near front leg and the far back leg together, the other pair half a step
 *    behind; the body dipping as the legs spread, the head nodding, the tail swinging.
 *  - The tail is a chain of bones (a skinned tube) posed from a curve for each pose, so it bends from one shape to the
 *    next; it puffs up like a bottle brush when cross (a morph target of the same tube).
 */
import {
  Bone,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  QuadraticBezierCurve3,
  Quaternion,
  Raycaster,
  Shape,
  ShapeGeometry,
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
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type LifeFrame, type Model, type ModelFactory } from '../3d/kit';
import { IN, IN_OUT, LIN, approach, bezier, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { MEWBY, mewbyEyes } from './art';

/* ---------------- the flat drawing's shapes ---------------- */

// Copied from art.tsx (which keeps them to itself). Absolute commands only where a shape is traced into 3D (trace);
// the face's own paths go straight into Path2D, which reads any SVG path.
const EAR = 'M16.8 20.4C16.4 14.8 17 9.4 18.6 5.4C19.2 4 20.7 3.6 21.9 4.5C24.8 6.7 27.6 9.2 30.2 12.2Z';
const EAR_IN = 'M19.4 16.4C19.3 13 19.8 10 20.8 7.8C21.1 7.2 21.8 7.1 22.3 7.5C24.2 9.1 25.9 10.8 27.4 12.7Z';
const EAR_TUFTS: [number, number][][] = [
  [[20.4, 15.8], [21, 12.8], [21.8, 10.4]],
  [[22.6, 15.6], [23.6, 13.4], [24.8, 12]],
];
const MUZZLE =
  'M32 24.8C33 26.3 34.8 27.3 36.8 27.7C39.2 28.2 40 30.7 38.8 32.4C37.2 34.3 34.8 34.8 32 34.8C29.2 34.8 26.8 34.3 25.2 32.4C24 30.7 24.8 28.2 27.2 27.7C29.2 27.3 31 26.3 32 24.8Z';
const HAPPY = 'M21.6 23.8Q25.4 19.4 29.2 23.8';
const SHUT = 'M21.6 22.9Q25.4 26.2 29.2 22.9';
const WHISKERS: [number, number][][] = [
  [[25, 29.6], [14.8, 28.2]],
  [[25.2, 31.2], [15.2, 32.6]],
];
const GLARE_EYE = 'M21.2 20.8L29.6 23.6C29.4 25.6 27.7 27 25.5 27C22.9 27 21.1 24.6 21.2 20.8Z';
const GLARE_BROW = 'M19.6 19C23.6 18.6 27.8 20.2 31.1 22.5C31.4 23.4 30.8 24.1 29.9 23.9C26.8 22.8 23.8 21.8 20.5 21.2C19.4 20.9 19 19.5 19.6 19Z';
const GLARE_RIM = 'M19.8 18.9C23.6 18.6 27.8 20.2 31.1 22.5M31 20.6C31.5 20 31.6 19.2 31.4 18.4';
const BROW_MARKS = 'M28.7 11.6Q29.1 13.1 29.5 14.5M32 11.1L32 14.3M35.3 11.6Q34.9 13.1 34.5 14.5';
const NOSE = 'M30.3 26.4L33.7 26.4C34.4 26.4 34.7 27.2 34.3 27.7L32.6 29.3C32.3 29.6 31.7 29.6 31.4 29.3L29.7 27.7C29.3 27.2 29.6 26.4 30.3 26.4Z';
const SMILE = 'M32 29.3v.8m0 0c-.5 1.1-1.9 1.4-2.8.6m2.8-.6c.5 1.1 1.9 1.4 2.8.6';
const GRIN_LINE = 'M32 29.2v.9';
const GRIN = 'M29.3 30.2h5.4c0 2.1-1.2 3.5-2.7 3.5s-2.7-1.4-2.7-3.5Z';
const TONGUE = 'M30.5 32.7c.4-.5.9-.7 1.5-.7s1.1.2 1.5.7c-.4.6-.9.9-1.5.9s-1.1-.3-1.5-.9Z';
const FROWN = 'M32 29.3V30.5M29.6 32.6Q32 30 34.4 32.6';
const BIB = 'M32 32.4C35.6 32.4 38.4 35 38.8 39.2C39.2 43.6 36.8 47.8 32 51C27.2 47.8 24.8 43.6 25.2 39.2C25.6 35 28.4 32.4 32 32.4Z';

/** Points along an absolute SVG path of M, L, C, S, Q and Z commands (n to a curve), on the 64-unit grid. */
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

/** Recomputes a reshaped lathe's normals, matching them across its seam (where it meets itself) so it shows no line. */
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

/* ---------------- where things are ---------------- */

/** The middle of its head on the grid, and its half-width, half-height and half-depth. */
const HEAD_MID = 22;
const HEAD = { x: 15.9, y: 12.8, z: 13.2 };
/** How far above the neck the head's middle is: it turns about a point low in the head, over its chin. */
const NECK_TO_HEAD = 10.5;
// The face sits in front of the head's outline, so it is pressed on a touch smaller (FACE_SCALE) and lower (FACE_DROP)
// to come out at the flat face's size and place through the camera's perspective (as the panda's).
const FACE_SCALE = 0.955;
const FACE_DROP = 0.4;
/** Where a point of the flat face lands on the head: across and up from the head's middle. */
const faceX = (gx: number) => (gx - 32) * FACE_SCALE;
const faceY = (gy: number) => (HEAD_MID - gy) * FACE_SCALE + FACE_DROP;

/** The torso's half-length along its spine (from its middle to the rump's end and to the chest's). */
const TORSO_HALF = 16;
/** Its length of tail, and how many bones bend it. */
const TAIL_LENGTH = 46;
const TAIL_BONES = 16;

// Each front leg: shoulder to elbow, elbow to wrist, then the paw (its middle a little below and ahead of the wrist).
const UPPER = 8;
const FOREARM = 6.8;
const FORE_PAW = { y: -1, z: 1, r: [3.7, 2.4, 4] as const };
// Each hind leg: the haunch round the hip, the hock low at its back, the shank down to the ankle, then the paw.
const HAUNCH = { y: -5, z: 0.6, r: [5.4, 8.2, 6.6] as const };
const HOCK = { y: -9, z: -1.5 };
const SHANK = 8;
const HIND_PAW = { y: -0.9, z: 1.3, r: [3.1, 2.2, 3.9] as const };

/** A pose of the whole cat. Points are for its left side (on our left, -x); the right side mirrors them. */
interface Pose {
  /** The torso's middle (in the body's frame), its lean from upright toward the front (radians), its depth flattened
   *  (lying down) and its length stretched (on all fours, as the flat drawing's side-on body is longer). */
  torso: { y: number; z: number; tilt: number; flat: number; long: number };
  /** The neck and the left shoulder, in the torso's own frame (along its spine, toward its belly). */
  neck: [number, number, number];
  shoulder: [number, number, number];
  /** The left front leg, in the body's frame: forward (-) or back (+) at the shoulder, out to the side, and the elbow's
   *  bend (forward -, and across the chest +). */
  fore: { x: number; out: number; ex: number; across: number };
  /** The left hip (in the body's frame) and the hind leg: forward (-) at the hip, out to the side, the hock's bend. */
  hip: [number, number, number];
  hind: { x: number; out: number; kx: number };
  /** The head: how much smaller, and its own turn (yaw), tip (pitch) and tilt (roll), in the body's frame. */
  head: { scale: number; yaw: number; pitch: number; roll: number };
}

// Sitting up facing us, as the flat drawing: the torso leaning forward from upright, its rump on the ground, the front
// legs straight down to white paws, the haunches round at its sides with the hind paws peeping out before them.
const SIT: Pose = {
  torso: { y: 14.6, z: 0.5, tilt: 0.5, flat: 1, long: 1 },
  neck: [0, 13.2, -6.1],
  shoulder: [-7.2, 7.5, 6],
  fore: { x: 0, out: 0, ex: 0, across: 0 },
  hip: [-12, 11.9, -4.4],
  hind: { x: -0.5, out: 0.3, kx: -1.07 },
  head: { scale: 1, yaw: 0, pitch: 0, roll: 0 },
};
// On all fours: the torso level, the legs straight down under it, the head up at the front.
const STAND: Pose = {
  torso: { y: 20, z: -4.5, tilt: Math.PI / 2, flat: 1, long: 1.12 },
  neck: [0, 16.5, -3.5],
  shoulder: [-7.2, 7.5, 1.8],
  fore: { x: 0, out: 0, ex: 0, across: 0 },
  hip: [-7.3, 20.1, -14],
  hind: { x: 0, out: 0, kx: 0 },
  head: { scale: 0.9, yaw: 0, pitch: 0, roll: 0 },
};
// Up on its hind legs for the dance, facing us: the torso nearly upright and lifted, the hind legs bent under it.
const REAR: Pose = {
  torso: { y: 26, z: -1, tilt: 0.12, flat: 1, long: 1 },
  neck: [0, 13.2, -6.1],
  shoulder: [-7.2, 7.5, 6],
  fore: { x: 0, out: 0, ex: 0, across: 0 },
  hip: [-7, 17.5, -2.5],
  hind: { x: -0.6, out: 0.05, kx: 1.2 },
  head: { scale: 1, yaw: 0, pitch: 0, roll: 0 },
};
// Curled up for a nap: lying low with its legs folded under it, the front paws tucked forward under its chin, its head
// resting on them turned back to us. The whole figure is turned by NAP_TURN, so its near side shows.
const NAP_TURN = -1;
const NAP: Pose = {
  torso: { y: 8.6, z: -2, tilt: Math.PI / 2 + 0.04, flat: 1.25, long: 0.94 },
  neck: [0, 15.5, 6.6],
  shoulder: [-6.6, 8, -1],
  fore: { x: 0.9, out: 0.1, ex: -2.3, across: 0 },
  hip: [-8.6, 8.2, -11],
  hind: { x: -1.35, out: 0.3, kx: -0.2 },
  head: { scale: 0.95, yaw: -NAP_TURN * 0.8, pitch: 0.12, roll: 0.22 },
};
// Cross, sitting: forelegs folded over its chest, elbows out, the left one higher and in front.
const CROSS_FORE = [
  { x: -1, out: 0.55, ex: -0.3, across: 1.7 },
  { x: -0.75, out: 0.6, ex: -0.35, across: 1.75 },
];
/** How much longer a forearm reaches when folded across the chest (a cartoon's stretch, as the flat drawing's). */
const CROSS_REACH = 1.35;

// The trot (../gaits/quadruped.css, with the cat's numbers from its life.css). One step of a leg: planted ahead (+1),
// pushed back along the ground to behind (-1) by half the cycle, lifted and swung through to upright by three quarters,
// and planted ahead again. The body dips as each pair plants with its legs spread; the head nods with it; the tail
// swings once a step.
const CSS_EASE_OUT = bezier(0, 0, 0.58, 1);
const LEG_SWING: Key[] = [[0, 1, LIN], [0.5, -1, IN], [0.75, 0, CSS_EASE_OUT], [1, 1]];
const LEG_LIFT: Key[] = [[0, 0, LIN], [0.5, 0, IN], [0.75, 1, CSS_EASE_OUT], [1, 0]];
const BOB: Key[] = [[0, 1, CSS_EASE_OUT], [0.25, 0, IN], [0.5, 1, CSS_EASE_OUT], [0.75, 0, IN], [1, 1]];
const NOD: Key[] = [[0, 1], [0.25, -0.5], [0.5, 1], [0.75, -0.5], [1, 1]];
const TAIL_SWING: Key[] = [[0, -1], [0.5, 1], [1, -1]];
const TROT = { swing: rad(24), swingBack: rad(21), lift: 1.8, bob: 1, nod: rad(3), tail: rad(9) };
/** One leg's step in the trot at its phase p (0…1): how far it swings forward (+1 ahead … -1 behind), how high it lifts. */
const trotStep = (p: number) => ({ swing: keys(LEG_SWING, p, LIN), lift: keys(LEG_LIFT, p, LIN) });
// Dozing on its feet its head sinks and jerks back up (quad-doze, 3.6 s); walking home asleep it hangs and bobs
// (quad-doze-walk). Degrees.
const DOZE: Key[] = [[0, 9], [0.7, 13], [0.8, 3], [1, 9]];
const DOZE_WALK: Key[] = [[0, 9], [0.25, 5], [0.5, 9], [0.75, 5], [1, 9]];
// Sitting, its tail sways about its root (mw-sway, 5.6 s), swishes when its right ear flicks or it jumps for joy
// (av-tail, 1 s), and lashes with each stamp when it is cross (mw-lash, 3.2 s). Degrees, in the front view.
const TAIL_SWAY: Key[] = [[0, 0], [0.5, 1], [1, 0]];
const TAIL_SWISH: Key[] = [[0, 0], [0.25, -14], [0.55, 8], [0.8, -3], [1, 0]];
const TAIL_LASH: Key[] = [[0, 0], [0.06, -12], [0.11, 6], [0.17, -12], [0.24, 0], [1, 0]];
// Waking, it stretches tall (with a yawn); the shared keyframes raise its left paw (life-stretch).
const STRETCHING: Key[] = [[0, 0], [0.35, 1], [0.65, 1], [1, 0]];
/** How far a raised paw turns at the shoulder for each degree of the shared keyframes' raise (the cat's own wave and
 *  cheer, mw-wave and mw-cheer, swing its paw higher than the panda's), and the most it turns. */
const RAISE_GAIN = 1.2;
const RAISE_MAX = rad(168);

// Its tail, as a curve for each pose (in the body's frame, from its root on the rump; only the shape matters, the
// chain of bones is always the same length). Sitting: round its right side along the ground and curling up beside
// it, as the flat drawing's. Standing: up from the rump in a question mark. Up on its hind legs: down to the ground
// and curling up at its side. Napping: wrapped round its near side to its front paws.
const TAIL_CURVES: Record<'sit' | 'stand' | 'rear' | 'nap', [number, number, number][]> = {
  sit: [[3.5, 3.75, -8.8], [9, 2.5, -8.6], [15, 2.4, -5.6], [20.5, 3.4, -2.4], [23.9, 8, -1.6], [24.9, 14.2, -1.4], [24.4, 20.2, -1.2], [22.6, 24.4, -1], [20.1, 26, -0.8], [18.3, 25, -0.6], [17.9, 23.3, -0.5]],
  stand: [[3.5, 23, -18], [2.8, 24.2, -23], [2, 28.5, -27.4], [1.2, 34.5, -29.6], [0.6, 40.5, -29], [0.2, 45, -26.4], [0, 47, -22.4], [0, 46, -19], [0, 43, -18.6], [0, 41.2, -20.6]],
  rear: [[3.5, 12.5, -5.7], [7, 7, -7], [12, 3, -6], [18, 2.4, -4], [22.5, 4.5, -2.5], [24.5, 10, -2], [24.5, 16, -1.6], [22.5, 20.5, -1.2], [19.8, 21.8, -1], [18.6, 20.4, -0.8]],
  nap: [[3.5, 10.4, -16], [8.5, 6, -18.6], [13.6, 2.8, -14], [15.9, 2.3, -6], [15.6, 2.3, 2.2], [12.8, 2.3, 9], [7.8, 2.4, 12.8], [3, 2.6, 14], [0.4, 3.6, 13.2]],
};
/** Where the tail's root is on the torso (its own frame: a little right of the middle, at the rump, toward the back). */
const TAIL_ROOT = new Vector3(3.5, -14, -3);
/** The bone where the sitting tail turns up beside it: its sways and swishes turn the tail from there. */
const TAIL_TURN = 6;

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);

/* ---------------- the face, drawn as the flat cat's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 14.5, y: 9.5, w: 35, h: 27.5, px: 16 };
const P2 = (d: string) => new Path2D(d);
const PATH = {
  muzzle: P2(MUZZLE),
  brows: P2(BROW_MARKS),
  happy: P2(HAPPY + mirror(HAPPY)),
  shut: P2(SHUT + mirror(SHUT)),
  glareEye: [P2(GLARE_EYE), P2(mirror(GLARE_EYE))],
  glareBrow: [P2(GLARE_BROW), P2(mirror(GLARE_BROW))],
  glareRim: [P2(GLARE_RIM), P2(mirror(GLARE_RIM))],
  nose: P2(NOSE),
  smile: P2(SMILE),
  grinLine: P2(GRIN_LINE),
  grin: P2(GRIN),
  tongue: P2(TONGUE),
  frown: P2(FROWN),
};

function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  const s = FACE.px;
  const m = MEWBY;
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
  const iris = (x: number, y: number, r: number) =>
    radial(x, y, r, [
      [0, m.irisLight],
      [0.55, C.marigold],
      [1, m.irisDeep],
    ]);
  /** An ellipse filled with a radial gradient that fades out at its rim (a halo, a blush). */
  const glow = (cx: number, cy: number, rx: number, ry: number, stops: [number, string][]) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx, ry);
    ctx.fillStyle = radial(0, 0, 1, stops);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  /** Draws an eye squashed shut by the blink. */
  const squash = (cx: number, cy: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1 - 0.9 * f.lid);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };
  // The pupils travel as far as the flat cat's (its travel: 1.3 across, 1 up and down).
  const px = f.px * 1.3;
  const py = f.py * 1.1;

  // Three faint tabby marks on the brow, as on the app icon.
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = m.navyLight;
  ctx.lineWidth = 1.25;
  ctx.stroke(PATH.brows);
  ctx.globalAlpha = 1;

  // The white muzzle, rising to a point between the eyes.
  ctx.fillStyle = radial(30.2, 27.4, 11, [
    [0, m.light],
    [0.6, m.fur],
    [1, m.furShade],
  ]);
  ctx.fill(PATH.muzzle);

  if (f.eyes === 'glare') {
    // Cross: each eye cut flat by a lid slanting down to the nose, the pupil narrowed, a heavy brow pressing on it.
    [25.8, 38.2].forEach((cx, i) =>
      squash(cx, 24, () => {
        ctx.fillStyle = iris(cx - 0.6, 22.6, 6.4);
        ctx.fill(PATH.glareEye[i]);
        ctx.save();
        ctx.clip(PATH.glareEye[i]);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse(cx + px * 0.6, 24.2 + py * 0.4, 1.15, 2.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc(i ? 37.2 : 26.8, 24.9, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }),
    );
    ctx.fillStyle = m.brow;
    PATH.glareBrow.forEach((b) => ctx.fill(b));
    ctx.strokeStyle = m.browRim;
    ctx.lineWidth = 0.55;
    PATH.glareRim.forEach((r) => ctx.stroke(r));
  } else if (f.eyes === 'open') {
    // Marigold eyes that glow, with cat's pupils, the top of the iris shaded under the lid, and two glints.
    for (const e of mewbyEyes) {
      squash(e.cx, e.cy + e.ry * 0.1, () => {
        // The glow shuts with the eye (the flat cat's blink shows none).
        ctx.globalAlpha = 1 - f.lid;
        glow(e.cx, e.cy, e.rx + 1.6, e.ry + 1.5, [
          [0, 'rgb(242 176 53 / 0.32)'],
          [0.6, 'rgb(242 176 53 / 0.32)'],
          [1, 'rgb(242 176 53 / 0)'],
        ]);
        ctx.globalAlpha = 1;
        const ring = new Path2D();
        ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = iris(e.cx - 0.16 * e.rx, e.cy - 0.32 * e.ry, 1.5 * e.ry);
        ctx.fill(ring);
        ctx.save();
        ctx.clip(ring);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse(e.cx + px, e.cy + py, e.pupil!.rx, e.pupil!.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.32;
        ctx.fillStyle = m.navyDeep;
        ctx.beginPath();
        ctx.ellipse(e.cx, e.cy - e.ry * 1.05, e.rx * 1.2, e.ry * 0.62, 0, 0, Math.PI * 2);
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
      });
    }
  } else {
    ctx.strokeStyle = f.eyes === 'happy' ? C.marigold : C.smoke;
    ctx.lineWidth = f.eyes === 'happy' ? 1.9 : 1.5;
    ctx.stroke(f.eyes === 'happy' ? PATH.happy : PATH.shut);
  }

  // Rosy cheeks, rosier when happy, cross or asleep, and bigger when cross.
  ctx.globalAlpha = f.blush;
  for (const cx of [20.2, 43.8])
    glow(cx, 28.8, 2.9 * f.swell, 1.8 * f.swell, [
      [0, m.blush],
      [1, 'rgb(255 138 164 / 0)'],
    ]);
  ctx.globalAlpha = 1;

  // Its nose (the 3D nose stands out over it).
  ctx.fillStyle = radial(31.4, 27, 3.2, [
    [0, m.noseLight],
    [0.5, m.nose],
    [1, m.noseDeep],
  ]);
  ctx.fill(PATH.nose);

  ctx.strokeStyle = m.line;
  if (f.mouth === 'grin') {
    // Open: a grin, or waking (its eyes shut) a wide yawn, the grin stretched down from its top.
    ctx.save();
    if (f.eyes === 'shut') {
      ctx.translate(32, 29.2);
      ctx.scale(1.25, 1.5);
      ctx.translate(-32, -29.2);
    }
    ctx.lineWidth = 0.8;
    ctx.stroke(PATH.grinLine);
    ctx.fillStyle = m.mouth;
    ctx.fill(PATH.grin);
    ctx.fillStyle = m.tongue;
    ctx.fill(PATH.tongue);
    ctx.restore();
  } else {
    ctx.lineWidth = f.mouth === 'frown' ? 0.9 : 0.8;
    ctx.stroke(f.mouth === 'frown' ? PATH.frown : PATH.smile);
  }
}

/** The bib as the flat drawing paints it on the chest: white, softly shaded, with the chin's shadow at its top. */
const BIB_BOX = { x: 23.5, y: 30.5, w: 17, h: 22, px: 16 };
function drawBib(ctx: CanvasRenderingContext2D) {
  const s = BIB_BOX.px;
  const m = MEWBY;
  ctx.setTransform(s, 0, 0, s, -BIB_BOX.x * s, -BIB_BOX.y * s);
  const g = ctx.createRadialGradient(30.4, 37.2, 0, 30.4, 37.2, 15);
  g.addColorStop(0, m.light);
  g.addColorStop(0.6, m.fur);
  g.addColorStop(1, m.furShade);
  ctx.fillStyle = g;
  ctx.fill(P2(BIB));
  ctx.save();
  ctx.translate(32, 35.4);
  ctx.scale(6, 2.2);
  const chin = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  chin.addColorStop(0, 'rgb(13 18 38 / 0.35)');
  chin.addColorStop(1, 'rgb(13 18 38 / 0)');
  ctx.fillStyle = chin;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ---------------- the tail's bones ---------------- */

/** The turns of the tail's chain of bones (each in its parent's frame) that lay it along a curve (in the body's frame). */
function tailPose(points: [number, number, number][]): Quaternion[] {
  const curve = new CatmullRomCurve3(
    points.map((p) => new Vector3(...p)),
    false,
    'centripetal',
  );
  const n = TAIL_BONES;
  const dirs: Vector3[] = [];
  for (let i = 0; i < n - 1; i++) dirs.push(curve.getPointAt((i + 1) / (n - 1)).sub(curve.getPointAt(i / (n - 1))).normalize());
  dirs.push(dirs[n - 2].clone());
  // Each bone's turn in the body's frame carries the one before it on by the least turn (so the tube doesn't twist);
  // in its parent's frame that is the parent's turn undone, then its own.
  const world: Quaternion[] = [new Quaternion().setFromUnitVectors(Y_AXIS, dirs[0])];
  for (let i = 1; i < n; i++) world.push(new Quaternion().setFromUnitVectors(dirs[i - 1], dirs[i]).multiply(world[i - 1]));
  return world.map((w, i) => (i ? world[i - 1].clone().invert().multiply(w) : w.clone()));
}

/** The tail: a tube along +y, skinned to a chain of bones, and the same tube puffed out (a morph target, for cross). */
function tailGeometry() {
  const radius = (y: number) => {
    if (y < 0.6) return 0.01 + Math.sqrt(y / 0.6) * 2.2;
    if (y > TAIL_LENGTH - 2.1) return 0.01 + Math.sqrt(Math.max(0, (TAIL_LENGTH - y) / 2.1)) * 2.1;
    return lerp(2.45, 2.1, smooth(4, TAIL_LENGTH - 2, y));
  };
  const rows = 120;
  const profile: Vector2[] = [];
  for (let i = 0; i <= rows; i++) {
    const y = (i / rows) * TAIL_LENGTH;
    profile.push(new Vector2(Math.max(0.01, radius(y)), y));
  }
  const segments = 24;
  const geo = new LatheGeometry(profile, segments);
  relight(geo, segments, profile.length);
  // Skinned: each ring to the two bones it lies between.
  const seg = TAIL_LENGTH / (TAIL_BONES - 1);
  const p = geo.attributes.position;
  const index: number[] = [];
  const weight: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / seg;
    const b = Math.min(TAIL_BONES - 2, Math.floor(t));
    const w = clamp01(t - b);
    index.push(b, b + 1, 0, 0);
    weight.push(1 - w, w, 0, 0);
  }
  geo.setAttribute('skinIndex', new Uint16BufferAttribute(index, 4));
  geo.setAttribute('skinWeight', new Float32BufferAttribute(weight, 4));
  // Puffed: much fatter, softly lumpy as fluffed-up fur (the flat drawing's is smooth), rounding back in toward the
  // root.
  const puffed = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const a = Math.atan2(x, z);
    const lumps = 0.5 * Math.sin(3 * a + y * 0.45) + 0.5 * Math.sin(0.8 * y - 2 * a + 1.7);
    const k = 1 + smooth(1, 7, y) * (0.85 + 0.09 * lumps);
    puffed.set([x * k, y + (y > TAIL_LENGTH - 2.1 ? 1.6 : 0), z * k], i * 3);
  }
  const puff = geo.clone();
  puff.setAttribute('position', new Float32BufferAttribute(puffed, 3));
  relight(puff, segments, profile.length);
  geo.morphAttributes.position = [puff.attributes.position];
  geo.morphAttributes.normal = [puff.attributes.normal];
  return geo;
}

/* ---------------- the model ---------------- */

function buildCat(faceTexture: Texture, bibTexture: Texture) {
  const unit = new SphereGeometry(1, 40, 28);
  const m = MEWBY;
  // Navy fur with a soft velvety sheen; white fur; the pink of its ears, nose and pads.
  const navy = new MeshPhysicalMaterial({ color: '#1b2343', roughness: 0.64, sheen: 0.8, sheenRoughness: 0.38, sheenColor: '#5b6bc4' });
  const white = new MeshPhysicalMaterial({ color: '#f3f4f9', roughness: 0.82, sheen: 0.45, sheenRoughness: 0.55, sheenColor: '#ffffff' });
  const socks = new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.72, sheen: 0.6, sheenRoughness: 0.42, sheenColor: '#7e8bd0' });
  const earPink = new MeshStandardMaterial({ color: '#f6b3c3', roughness: 0.7 });
  const nose = new MeshPhysicalMaterial({ color: m.nose, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.28 });
  const pad = new MeshStandardMaterial({ color: '#f4adbf', roughness: 0.5 });
  const whisker = new MeshBasicMaterial({ color: '#f2f4fc', transparent: true, opacity: 0.9 });
  const tuftWhite = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 });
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
    const mesh = new Mesh(unit, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    return mesh;
  };
  /** A sphere as geometry, scaled and placed (for shapes merged into one mesh, as a paw and its toes). */
  const blob = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => new SphereGeometry(1, 28, 18).scale(sx, sy, sz).translate(x, y, z);

  // The figure, on the ground at its middle. Inside it, `body` carries the walk's bob and the shudder when cross;
  // `sway` rocks it side to side (humming, dancing) about the ground under it. The torso, the hind legs and the tail stand in `sway`; the neck and the front legs hang from the
  // torso.
  const fig = new Group();
  const body = new Group();
  fig.add(body);
  const sway = new Group();
  body.add(sway);

  /* --- the torso --- */
  // Along its spine (local y), round-ended, fullest a little behind its middle; across (x) a little wider than deep
  // (z), its chest deeper than its back. Seen from the front as it sits, it is the flat drawing's body.
  const torso = new Group();
  sway.add(torso);
  const profile = new SplineCurve(
    [
      [0.01, -TORSO_HALF],
      [5.5, -15.2],
      [9.2, -13],
      [11.8, -9.5],
      [12.9, -5],
      [13.3, 0],
      [13.2, 5],
      [12.4, 9.5],
      [10.2, 13],
      [6.2, 15.3],
      [0.01, TORSO_HALF],
    ].map(([r, s]) => new Vector2(r, s)),
  ).getPoints(64);
  const torsoGeo = new LatheGeometry(profile, 72);
  {
    const p = torsoGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const s = p.getY(i);
      const z = p.getZ(i);
      p.setZ(i, z * (z > 0 ? lerp(0.6, 0.72, smooth(-4, 8, s)) : 0.6));
    }
    relight(torsoGeo, 72, profile.length);
  }
  // It breathes from its rump end (so the rump stays on the ground): a group at the rump, the trunk above it.
  const breath = new Group();
  breath.position.y = -TORSO_HALF + 1;
  torso.add(breath);
  const trunk = new Mesh(torsoGeo, navy);
  trunk.position.y = TORSO_HALF - 1;
  breath.add(trunk);

  // The bib, pressed onto the chest from the front as it sits, so it is the flat drawing's bib seen from the front.
  {
    const posed = new Group();
    posed.position.set(0, SIT.torso.y, SIT.torso.z);
    posed.rotation.x = SIT.torso.tilt;
    const ghost = new Mesh(torsoGeo);
    posed.add(ghost);
    posed.updateMatrixWorld(true);
    const b = BIB_BOX;
    const scale = 0.965;
    const projector = new Vector3(0, 61.6 - (b.y + b.h / 2) + 0.3, 10);
    const geo = new DecalGeometry(ghost, projector, new Euler(), new Vector3(b.w * scale, b.h * scale, 11));
    geo.applyMatrix4(ghost.matrixWorld.clone().invert());
    trunk.add(new Mesh(geo, decal(bibTexture)));
  }

  /* --- the front legs --- */
  // The paw white with three toes, and pink pads underneath, shown only while it is raised (turned to us).
  const pawGeo = mergeGeometries([
    blob(0, 0, 0, FORE_PAW.r[0], FORE_PAW.r[1], FORE_PAW.r[2]),
    ...[-1, 0, 1].map((k) => blob(k * 2.05, -0.55, 2.55 - Math.abs(k) * 0.45, 1.45, 1.35, 1.5)),
  ]);
  const upperGeo = new CapsuleGeometry(3.3, UPPER, 6, 20).translate(0, -UPPER / 2, 0);
  const forearmGeo = new CapsuleGeometry(3.2, FOREARM, 6, 20).translate(0, -FOREARM / 2, 0);
  const foreLeg = (side: -1 | 1) => {
    const shoulder = new Group();
    const upper = new Mesh(upperGeo, navy);
    const elbow = new Group();
    elbow.position.y = -UPPER;
    const forearm = new Mesh(forearmGeo, navy);
    const wrist = new Group();
    wrist.position.y = -FOREARM;
    const paw = new Mesh(pawGeo, white);
    paw.position.set(0, FORE_PAW.y, FORE_PAW.z);
    const pads = new Group();
    const sole = FORE_PAW.y - FORE_PAW.r[1] + 0.25;
    pads.add(ball(pad, 0, sole, FORE_PAW.z - 0.7, 2, 0.5, 1.55));
    for (const k of [-1, 0, 1]) pads.add(ball(pad, k * 1.95, sole - 0.15, FORE_PAW.z + 2.15 - Math.abs(k) * 0.45, 0.78, 0.45, 0.78));
    pads.visible = false;
    wrist.add(paw, pads);
    elbow.add(forearm, wrist);
    shoulder.add(upper, elbow);
    torso.add(shoulder);
    return { side, shoulder, elbow, forearm, wrist, pads };
  };
  const foreL = foreLeg(-1);
  const foreR = foreLeg(1);

  /* --- the hind legs --- */
  // The shank wears a white boot (its lower part), as the flat drawing's side view; the haunch is a big round thigh.
  const shankGeo = new CapsuleGeometry(2.1, SHANK, 6, 16).translate(0, -SHANK / 2, 0);
  {
    const p = shankGeo.attributes.position;
    const navyC = new Color('#1b2343');
    const whiteC = new Color('#f3f4f9');
    const colors: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const c = navyC.clone().lerp(whiteC, smooth(-4.6, -5.4, p.getY(i)));
      colors.push(c.r, c.g, c.b);
    }
    shankGeo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  }
  const hindPawGeo = mergeGeometries([
    blob(0, 0, 0, HIND_PAW.r[0], HIND_PAW.r[1], HIND_PAW.r[2]),
    ...[-1, 0, 1].map((k) => blob(k * 1.75, -0.5, 2.45 - Math.abs(k) * 0.4, 1.3, 1.3, 1.4)),
  ]);
  const hindLeg = (side: -1 | 1) => {
    const hip = new Group();
    hip.rotation.order = 'ZYX';
    const haunch = ball(navy, 0, HAUNCH.y, HAUNCH.z, ...HAUNCH.r);
    const hock = new Group();
    hock.position.set(0, HOCK.y, HOCK.z);
    const shank = new Mesh(shankGeo, socks);
    const ankle = new Group();
    ankle.position.y = -SHANK;
    const paw = new Mesh(hindPawGeo, white);
    paw.position.set(0, HIND_PAW.y, HIND_PAW.z);
    ankle.add(paw);
    hock.add(shank, ankle);
    hip.add(haunch, hock);
    sway.add(hip);
    return { side, hip, hock, ankle };
  };
  const hindL = hindLeg(-1);
  const hindR = hindLeg(1);

  /* --- the tail --- */
  const tail = new SkinnedMesh(tailGeometry(), navy);
  tail.frustumCulled = false;
  const bones: Bone[] = [];
  for (let i = 0; i < TAIL_BONES; i++) {
    const bone = new Bone();
    bone.position.y = i ? TAIL_LENGTH / (TAIL_BONES - 1) : 0;
    (i ? bones[i - 1] : tail).add(bone);
    bones.push(bone);
  }
  tail.bind(new Skeleton(bones));
  sway.add(tail);
  const tailPoses = {
    sit: tailPose(TAIL_CURVES.sit),
    stand: tailPose(TAIL_CURVES.stand),
    rear: tailPose(TAIL_CURVES.rear),
    nap: tailPose(TAIL_CURVES.nap),
  };

  /* --- the head --- */
  // The flat drawing's round head, a little wider low down (its cheeks), with a muzzle that stands out a touch.
  const neck = new Group();
  torso.add(neck);
  const head = new Group();
  head.position.y = NECK_TO_HEAD;
  neck.add(head);
  const headGeo = new SphereGeometry(1, 64, 48);
  {
    const p = headGeo.attributes.position;
    const muzzleY = faceY(30.6);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const low = Math.max(0, -y);
      const X = x * HEAD.x * (1 + 0.07 * low);
      const Y = y * HEAD.y;
      let Z = z * HEAD.z * (1 + 0.03 * low);
      if (z > 0) Z += 1.7 * z * Math.exp(-((X / 5.8) ** 2) - ((Y - muzzleY) / 4.2) ** 2);
      p.setXYZ(i, X, Y, Z);
    }
    headGeo.computeVertexNormals();
    // Match the normals along the sphere's seam (the first and last vertex of each ring of 65).
    const n = headGeo.attributes.normal;
    const v = new Vector3();
    for (let r = 0; r <= 48; r++) {
      const a = r * 65;
      const b = a + 64;
      v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, v.x, v.y, v.z);
      n.setXYZ(b, v.x, v.y, v.z);
    }
  }
  const skull = new Mesh(headGeo, navy);
  head.add(skull);
  head.updateMatrixWorld(true);
  const ray = new Raycaster();
  /** How far forward the head's surface is at a point of its front (in the head's frame). */
  const headZ = (x: number, y: number) => {
    ray.set(new Vector3(x, y + NECK_TO_HEAD, 40), new Vector3(0, 0, -1));
    return ray.intersectObject(skull)[0]?.point.z ?? 0;
  };

  // Its face, pressed onto the head from the front, as the flat drawing lays it out.
  {
    const projector = new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2) + NECK_TO_HEAD, 11);
    const size = new Vector3(FACE.w * FACE_SCALE, FACE.h * FACE_SCALE, 24);
    const geo = new DecalGeometry(skull, projector, new Euler(), size);
    geo.translate(0, -NECK_TO_HEAD, 0);
    head.add(new Mesh(geo, decal(faceTexture)));
  }

  // The pink nose standing out from the muzzle: a dome over the flat drawing's rounded heart, rising toward its top.
  {
    const ring = trace(NOSE, 8).map((q) => new Vector2(faceX(q.x), faceY(q.y)));
    if (ring[0].distanceTo(ring[ring.length - 1]) < 1e-3) ring.pop();
    let area = 0;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      area += a.x * b.y - b.x * a.y;
    });
    if (area < 0) ring.reverse();
    const mid = ring.reduce((acc, q) => acc.add(q), new Vector2()).divideScalar(ring.length);
    const top = new Vector2(faceX(31.9), faceY(27.4));
    const rings = 8;
    const height = 1.5;
    const sink = 0.35;
    const pos: number[] = [];
    for (let k = 0; k < rings; k++) {
      const a = (k / rings) * (Math.PI / 2);
      const c = Math.cos(a);
      const cx = lerp(mid.x, top.x, 1 - c);
      const cy = lerp(mid.y, top.y, 1 - c);
      for (const q of ring) {
        const x = cx + (q.x - mid.x) * c;
        const y = cy + (q.y - mid.y) * c;
        pos.push(x, y, headZ(x, y) - sink + height * Math.sin(a));
      }
    }
    pos.push(top.x, top.y, headZ(top.x, top.y) - sink + height);
    const n = ring.length;
    const index: number[] = [];
    for (let k = 0; k < rings - 1; k++)
      for (let i = 0; i < n; i++) {
        const a = k * n + i;
        const b = k * n + ((i + 1) % n);
        index.push(a, b, a + n, a + n, b, b + n);
      }
    for (let i = 0; i < n; i++) index.push((rings - 1) * n + i, (rings - 1) * n + ((i + 1) % n), rings * n);
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    head.add(new Mesh(g, nose));
  }

  // Whiskers: thin pale strands from the muzzle out past its cheeks, as the flat drawing's, tapering to their tips.
  const strand = (from: Vector3, to: Vector3, bow: Vector3, r: number) => {
    const curve = new QuadraticBezierCurve3(from, from.clone().lerp(to, 0.5).add(bow), to);
    const geo = new TubeGeometry(curve, 14, r, 5);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = Math.floor(i / 6) / 14;
      const at = curve.getPointAt(u);
      const k = 1 - 0.6 * u;
      p.setXYZ(i, at.x + (p.getX(i) - at.x) * k, at.y + (p.getY(i) - at.y) * k, at.z + (p.getZ(i) - at.z) * k);
    }
    return geo;
  };
  {
    const geos: BufferGeometry[] = [];
    for (const side of [-1, 1])
      for (const [[x0, y0], [x1, y1]] of WHISKERS) {
        const a = new Vector3(-side * faceX(x0), faceY(y0), 0);
        a.z = headZ(a.x, a.y) - 0.4;
        const b = new Vector3(-side * faceX(x1) * 1.02, faceY(y1), a.z - 3.2);
        geos.push(strand(a, b, new Vector3(0, 0.35, 0.6), 0.3));
      }
    head.add(new Mesh(mergeGeometries(geos), whisker));
  }

  // The little points of fur at its cheeks, where the flat drawing's head outline pokes out.
  {
    const tuftGeo = new ConeGeometry(1.7, 4.2, 10).translate(0, 1.6, 0).scale(1, 1, 0.65);
    const geos: BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const g = tuftGeo.clone();
      g.applyMatrix4(new Matrix4().makeRotationZ(side * -(Math.PI / 2 + 0.35)));
      g.translate(side * 14.9, faceY(27), 1.2);
      geos.push(g);
    }
    head.add(new Mesh(mergeGeometries(geos), navy));
  }

  // Cross, its cheek fur bristles: spikes round each side of its head, grown in when cross.
  const spikes = (r: number, h: number, place: (side: number, i: number) => Matrix4, count: number) => {
    const spike = new ConeGeometry(r, h, 8).translate(0, h * 0.35, 0).scale(1, 1, 0.7);
    const geos: BufferGeometry[] = [];
    for (const side of [-1, 1]) for (let i = 0; i < count; i++) geos.push(spike.clone().applyMatrix4(place(side, i)));
    return mergeGeometries(geos);
  };
  const cheekRuff = new Mesh(
    spikes(
      1.5,
      4,
      (side, i) => {
        const a = rad(lerp(-38, 42, i / 4));
        return new Matrix4().makeTranslation(side * Math.cos(a) * 15.2, -1.2 - Math.sin(a) * 11.2, 1).multiply(new Matrix4().makeRotationZ(-side * (Math.PI / 2 + a * 0.9)));
      },
      5,
    ),
    navy,
  );
  cheekRuff.visible = false;
  head.add(cheekRuff);
  // And along its body's sides.
  const bodyRuff = new Mesh(
    spikes(
      1.7,
      4.4,
      (side, i) => {
        const s = lerp(-9, 9, i / 5);
        return new Matrix4().makeTranslation(side * (12.2 - Math.abs(s) * 0.12), s, 1.5).multiply(new Matrix4().makeRotationZ(-side * (Math.PI / 2 + s * 0.03)));
      },
      6,
    ),
    navy,
  );
  bodyRuff.visible = false;
  trunk.add(bodyRuff);

  // Tall pointed ears, the flat drawing's outline with rounded edges, leaning back a touch, pink inside with two white
  // tufts. Each turns at its base: perking, drooping, flicking, laid back when cross.
  const EAR_BASE = new Vector2(23.4, 16.4);
  /** A point of the grid in the ear's own frame: about its base, y up. */
  const earAt = (q: Vector2) => new Vector2(q.x - EAR_BASE.x, EAR_BASE.y - q.y);
  /** Curves an ear's part back toward its tip. */
  const bendBack = (g: BufferGeometry) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 0.012 * Math.max(0, p.getY(i)) ** 2);
    g.computeVertexNormals();
    return g;
  };
  const earGeo = bendBack(
    new ExtrudeGeometry(new Shape(trace(EAR, 12).map(earAt)), {
      depth: 1.2,
      bevelEnabled: true,
      bevelThickness: 0.75,
      bevelSize: 0.55,
      bevelSegments: 3,
      curveSegments: 12,
    }).translate(0, 0, -0.6),
  );
  const earInGeo = bendBack(new ShapeGeometry(new Shape(trace(EAR_IN, 12).map(earAt)), 12).translate(0, 0, 1.38));
  const tuftsGeo = bendBack(
    mergeGeometries(
      EAR_TUFTS.map(([a, b, c]) => {
        const at = (q: [number, number]) => new Vector3(q[0] - EAR_BASE.x, EAR_BASE.y - q[1], 1.5);
        return strand(at(a), at(c), at(b).sub(at(a).lerp(at(c), 0.5)), 0.22);
      }),
    ),
  );
  const ear = (side: -1 | 1) => {
    const pivot = new Group();
    pivot.position.set(side * (32 - EAR_BASE.x), HEAD_MID - EAR_BASE.y, 1.6);
    const shell = new Group();
    shell.rotation.x = -0.16;
    shell.add(new Mesh(earGeo, navy), new Mesh(earInGeo, earPink), new Mesh(tuftsGeo, tuftWhite));
    if (side > 0) shell.scale.x = -1;
    pivot.add(shell);
    head.add(pivot);
    return pivot;
  };
  const earL = ear(-1);
  const earR = ear(1);

  // Napping: a bubble that grows from its nose.
  const bubble = new Group();
  bubble.position.set(faceX(32), faceY(28), headZ(0, faceY(28)) + 1.2);
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(3.2, -0.4, 1.4);
  film.scale.setScalar(5.6);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);

  return { fig, body, sway, torso, breath, trunk, neck, head, foreL, foreR, hindL, hindR, tail, bones, tailPoses, earL, earR, cheekRuff, bodyRuff, bubble };
}

type Cat = ReturnType<typeof buildCat>;
type ForeLeg = Cat['foreL'];
type HindLeg = Cat['hindL'];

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
  const bib = canvasOf(BIB_BOX);
  drawBib(bib.ctx);
  bib.t.needsUpdate = true;
  const p = buildCat(face.t, bib.t);

  // Scratch values, reused every frame.
  const qa = new Quaternion();
  const qb = new Quaternion();
  const qc = new Quaternion();
  const qd = new Quaternion();
  const spineQ = new Quaternion();
  const spineInv = new Quaternion();
  const euler = new Euler();
  const v = new Vector3();
  const v2 = new Vector3();
  const toes = new Vector3();
  const sole = new Vector3();
  const across = new Vector3();
  const basis = new Matrix4();
  let rearing = 0;
  let doze = 0;
  let lastGait = 0;

  /** This frame's blend of the poses: sitting to standing by `four`, to rearing by `rear`, to napping by `lie`. */
  const blend = (get: (q: Pose) => number, four: number, rear: number, lie: number) => lerp(lerp(lerp(get(SIT), get(STAND), four), get(REAR), rear), get(NAP), lie);
  const blend3 = (out: Vector3, get: (q: Pose) => [number, number, number], four: number, rear: number, lie: number) =>
    out.set(
      blend((q) => get(q)[0], four, rear, lie),
      blend((q) => get(q)[1], four, rear, lie),
      blend((q) => get(q)[2], four, rear, lie),
    );

  /**
   * Poses a front leg. `x`, `outward`, `ex`, `across` are its turns in the body's frame (see Pose.fore); `raised` 0…1
   * turns its paw to show the pad; `reach` stretches the forearm (folded across the chest when cross).
   */
  const poseFore = (leg: ForeLeg, x: number, outward: number, ex: number, acrossChest: number, raised: number, reach: number) => {
    const side = leg.side;
    // The shoulder's turn in the body's frame, with the torso's lean taken back out (the shoulder hangs from it).
    qa.setFromEuler(euler.set(x, 0, side * outward, 'XYZ'));
    leg.shoulder.quaternion.copy(spineInv).multiply(qa);
    leg.elbow.quaternion.setFromEuler(euler.set(ex, 0, -side * acrossChest, 'XYZ'));
    leg.forearm.scale.y = reach;
    leg.wrist.position.y = -FOREARM * reach;
    // The paw: level with the ground (no turn in the body's frame), or raised, its pad turned to the front with its
    // toes up along the leg.
    qb.copy(qa).multiply(leg.elbow.quaternion); // the forearm's turn in the body's frame
    qc.copy(qb).invert();
    if (raised > 0.001) {
      toes.set(0, -1, 0).applyQuaternion(qb);
      sole.set(0, 0, 1).addScaledVector(toes, -toes.z).normalize();
      // The paw's own axes: across (x), up from its sole (y, so the sole faces the front), toward its toes (z).
      across.crossVectors(sole.negate(), toes);
      basis.makeBasis(across, sole, toes);
      qd.setFromRotationMatrix(basis);
      qc.slerp(qb.invert().multiply(qd), raised);
    }
    leg.wrist.quaternion.copy(qc);
    leg.pads.visible = raised > 0.2;
  };

  /** Poses a hind leg: its hip (in the body's frame), its turn forward and out, the hock's bend; the paw kept level. */
  const poseHind = (leg: HindLeg, hip: Vector3, x: number, outward: number, kx: number, kick: number, tip: number) => {
    const side = leg.side;
    leg.hip.position.set(side * -hip.x, hip.y, hip.z);
    leg.hip.rotation.set(x, 0, side * outward - rad(kick), 'ZYX');
    leg.hock.rotation.x = kx;
    leg.ankle.rotation.x = -(x + kx) + tip;
  };

  /** Lays the tail: blended between the poses' curves, then each extra turn (about an axis of the body's frame) from a
   *  bone on. */
  const poseTail = (four: number, rear: number, lie: number, turns: [number, Vector3, number][]) => {
    const tp = p.tailPoses;
    p.bones.forEach((bone, i) => bone.quaternion.copy(tp.sit[i]).slerp(tp.stand[i], four).slerp(tp.rear[i], rear).slerp(tp.nap[i], lie));
    for (const [k, axis, angle] of turns) {
      if (Math.abs(angle) < 1e-5) continue;
      // The chain's turn in the body's frame up to bone k's parent, so the extra turn can be put in bone k's frame.
      qa.identity();
      for (let i = 0; i < k; i++) qa.multiply(p.bones[i].quaternion);
      qb.setFromAxisAngle(axis, angle);
      qc.copy(qa).invert().multiply(qb).multiply(qa);
      p.bones[k].quaternion.premultiply(qc);
    }
  };

  const model: Model = {
    root: p.fig,
    bubble: p.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [15.9 + i * 4.5, 50.6 + i * 4.8, 6]), size: [4.4, 5.2, 6], nap: [-17, -24, 10] },
      notes: { at: [0, 1].map((i) => [20.4 + i * 5, 47.2 + i * 5.8, 6]), size: [6.2, 5.4] },
      shadow: { w: 38, d: 9, z: 1, napGrow: [0.25, 0.7], napZ: 1 },
      turn: { walk: 1.3, nap: NAP_TURN, stand: 0.9, yaw: 0.38, pitch: 0.2 },
    },
    drawFace(f: Face) {
      drawFace(face.ctx, f);
      face.t.needsUpdate = true;
    },
    apply(f: LifeFrame) {
      const { lie, walking } = f;
      const g = f.gait;
      lastGait = g;
      // How far it is up on four legs, up on its hind legs (dancing), curled up; and cross while sitting.
      const four = f.stand * (1 - lie);
      rearing = approach(rearing, f.dance >= 0 ? 1 : 0, f.dt, 0.06);
      const rear = clamp01(f.up) * rearing * (1 - four);
      const sitting = (1 - four) * (1 - rear) * (1 - lie);
      const crossed = f.crossed * (1 - four) * (1 - lie);
      const trot = walking ? four : 0;
      // Walking right its left side (-x) is toward us; walking left, its right.
      const near = f.dir > 0 ? -1 : 1;

      // The body: dipping in the trot as each pair of legs plants, shuddering when cross.
      p.body.position.set(f.shake, -TROT.bob * keys(BOB, g, LIN) * trot, 0);
      // Rocking side to side (hum, dance) about the ground under it.
      p.sway.rotation.z = -rad(f.sway);

      // Waking, it stretches tall.
      const stretch = f.stretch >= 0 ? keys(STRETCHING, f.stretch, IN_OUT) : 0;
      // The dance's bounce, up on its hind legs.
      const bounce = f.bob * 0.6 * rear;

      // The torso: where the poses put it, leaning; puffed up when cross; breathing (and huffing) from its rump.
      p.torso.position.set(0, blend((q) => q.torso.y, four, rear, lie) + bounce, blend((q) => q.torso.z, four, rear, lie));
      spineQ.setFromAxisAngle(X_AXIS, blend((q) => q.torso.tilt, four, rear, lie) - stretch * 0.08);
      p.torso.quaternion.copy(spineQ);
      spineInv.copy(spineQ).invert();
      const flat = blend((q) => q.torso.flat, four, rear, lie);
      const puff = 1 + 0.05 * f.crossed;
      p.trunk.scale.set(puff * (1 + (1 - flat) * 0.4), puff * blend((q) => q.torso.long, four, rear, lie), puff * flat);
      p.breath.scale.set(f.bx, f.by * (1 + 0.05 * stretch), f.bx);
      // Cross, its fur bristles: on its cheeks always, round its chest while it sits (on all fours the flat drawing
      // shows only its tail and cheeks puffed).
      const ruff = smooth(0, 1, f.crossed);
      const chestRuff = ruff * (1 - four);
      p.cheekRuff.visible = ruff > 0.02;
      p.bodyRuff.visible = chestRuff > 0.02;
      p.cheekRuff.scale.setScalar(Math.max(1e-3, ruff));
      p.bodyRuff.scale.setScalar(Math.max(1e-3, chestRuff));

      // The head: where the poses put the neck, turned toward the pointer, tipped to wonder; on four legs turned
      // toward us (as the flat drawing's side-on head is), nodding with the trot; dozing on its feet, drooping.
      blend3(v, (q) => q.neck, four, rear, lie);
      v.y += (f.by - 1) * 12 + stretch * 1.2;
      p.neck.position.copy(v);
      doze = approach(doze, f.asleep && !f.lying ? 1 : 0, f.dt, 0.25);
      let droop = 0;
      if (doze > 0.01) {
        const a = f.age('is-asleep');
        droop = rad(f.motion ? (walking ? keys(DOZE_WALK, g, IN_OUT) : keys(DOZE, (a % 3.6) / 3.6, IN_OUT)) : 9) * doze;
      }
      const nod = TROT.nod * keys(NOD, g, IN_OUT) * trot;
      euler.set(
        f.pitch + blend((q) => q.head.pitch, four, rear, lie) + nod + droop - stretch * 0.22,
        f.yaw + blend((q) => q.head.yaw, four, rear, lie) - f.dir * 0.5 * four,
        f.roll - rad(f.headRoll) + blend((q) => q.head.roll, four, rear, lie),
        'YXZ',
      );
      p.neck.quaternion.copy(spineInv).multiply(qa.setFromEuler(euler));
      p.head.scale.setScalar(blend((q) => q.head.scale, four, rear, lie));

      // Ears: perked or drooping, flicking; laid back flat when cross.
      [p.earL, p.earR].forEach((ear, i) => {
        const side = i ? 1 : -1;
        const out = rad(-f.perk * 5 + (i ? f.flickR : f.flickL)) + f.crossed * rad(30);
        ear.rotation.set(0.1 * f.perk - f.crossed * 0.75, 0, -side * out, 'XYZ');
        ear.scale.y = 1 - 0.2 * f.crossed;
      });

      // Front legs. Raised (waving, cheering in the jump, dancing, stretching): the left one by the shared keyframes,
      // the right one with it when both paws go up (jump, dance).
      const both = f.jump >= 0 || f.dance >= 0;
      const raiseL = Math.min(RAISE_MAX, rad(f.raiseL * RAISE_GAIN));
      const raiseR = both ? raiseL : 0;
      blend3(v, (q) => q.shoulder, four, rear, lie);
      const fx = blend((q) => q.fore.x, four, rear, lie);
      const fout = blend((q) => q.fore.out, four, rear, lie);
      const fex = blend((q) => q.fore.ex, four, rear, lie);
      const facross = blend((q) => q.fore.across, four, rear, lie);
      [p.foreL, p.foreR].forEach((leg, i) => {
        const side = leg.side;
        leg.shoulder.position.set(side * -v.x, v.y, v.z);
        const raise = i ? raiseR : raiseL;
        const raised = clamp01(raise / rad(100));
        const c = CROSS_FORE[i];
        let x = lerp(fx, c.x, crossed) - 0.3 * raised;
        if (trot) {
          // The trot: the near front leg with the far back one, the far front with the near back half a step behind.
          const step = trotStep(side === near ? g : (g + 0.5) % 1);
          x -= TROT.swing * step.swing * trot;
          leg.shoulder.position.y += TROT.lift * step.lift * trot;
        }
        poseFore(
          leg,
          x,
          lerp(fout, c.out, crossed) + raise,
          lerp(fex, c.ex, crossed) * (1 - raised),
          lerp(facross, c.across, crossed) * (1 - raised),
          raised,
          lerp(1, CROSS_REACH, crossed * (1 - raised)),
        );
      });

      // Hind legs: folded as it sits, straight under it standing, bent under it up on its hind legs, tucked to nap;
      // swinging in the trot; tucked up in the jump; kicking in the dance; the left one stamping when cross; the right
      // one's paw twitching in a dream.
      blend3(v, (q) => q.hip, four, rear, lie);
      v.y += f.tuck * 1.5 + bounce;
      const hx = blend((q) => q.hind.x, four, rear, lie);
      const hout = blend((q) => q.hind.out, four, rear, lie);
      const hkx = blend((q) => q.hind.kx, four, rear, lie);
      [p.hindL, p.hindR].forEach((leg, i) => {
        const side = leg.side;
        let x = hx;
        let kx = hkx - f.tuck * 0.35 * sitting;
        const hip = v2.copy(v);
        if (trot) {
          const step = trotStep(side === near ? (g + 0.5) % 1 : g);
          x -= TROT.swingBack * step.swing * trot;
          hip.y += TROT.lift * step.lift * trot;
        }
        const stamp = i === 0 ? f.stomp * sitting : 0;
        hip.y += stamp * 2.4;
        kx -= stamp * 0.25;
        if (i === 1) kx += rad(f.dream) * 2 * lie;
        poseHind(leg, hip, x, hout, kx, (i ? f.kickR : f.kickL) * rear, stamp * 0.3);
      });

      // The tail: hung from the torso's rump; blended between the poses' shapes; swaying slowly as it sits, swishing,
      // lashing when cross, swinging in the trot and standing still, the tip twitching in a dream; puffed up when cross.
      v.copy(TAIL_ROOT).multiply(p.trunk.scale);
      v.y += TORSO_HALF - 1;
      v.multiply(p.breath.scale);
      v.y -= TORSO_HALF - 1;
      v.applyQuaternion(spineQ).add(p.torso.position);
      p.tail.position.copy(v);
      const t = f.t;
      const swaySit = f.motion && !f.asleep && !f.angry && f.stand < 0.5 ? keys(TAIL_SWAY, (t % 5.6) / 5.6, IN_OUT) : 0;
      const swishA = f.once('is-twitch-right', 1);
      const swishB = f.once('is-happy', 1);
      const swish = swishA >= 0 ? keys(TAIL_SWISH, swishA, IN_OUT) : swishB >= 0 ? keys(TAIL_SWISH, swishB, IN_OUT) : 0;
      const lash = f.angry && f.motion ? keys(TAIL_LASH, (f.age('is-angry') % 3.2) / 3.2, IN_OUT) : 0;
      const swing = trot > 0 ? keys(TAIL_SWING, g, IN_OUT) * trot : f.motion ? keys(TAIL_SWING, (t % 2.4) / 2.4, IN_OUT) * four : 0;
      poseTail(four, rear, lie, [
        [0, X_AXIS, TROT.tail * swing],
        [0, Y_AXIS, rad(5) * swing + rad(lash) * 0.6 * four],
        [TAIL_TURN, Z_AXIS, rad(-4 * swaySit + swish + lash) * (1 - four) * (1 - lie)],
        [TAIL_BONES - 5, Y_AXIS, rad(f.dream) * 2.2 * lie],
      ]);
      p.tail.morphTargetInfluences![0] = smooth(0, 1, f.crossed);
    },
    state() {
      const r = (n: number) => Math.round(n * 100) / 100;
      return { gait: r(lastGait), rearing: r(rearing), torsoY: r(p.torso.position.y), doze: r(doze) };
    },
  };
  return model;
};
