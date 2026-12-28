/**
 * The hamster in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * Built here from rounded shapes, with no files: a plump golden body (one rigid egg, round from every side), a big round
 * head widening into its cheeks, round ears lined in pink, cheek pouches that stand out and puff, a small pink nose,
 * fine whiskers, short forelegs with little pink paws, round haunches over pink hind feet, a tiny tail, and the striped
 * sunflower seed held in its right paw. Golden fur with a soft sheen, a cream tummy and face. Its face is the flat
 * hamster's own face: the same paths, drawn into a texture and pressed onto the head. Units are the flat drawing's
 * 64-unit grid: x across from its middle, y up from the ground under it, z toward the viewer.
 *
 * It moves on the plan the four-legged models share (the cat's model is the worked example):
 *  - Pose tables, one plain object per pose (SIT, STAND, REAR for the dance, NAP), blended each frame: sitting to
 *    standing by `stand`, to rearing by `up` while it dances, to napping by `lie`.
 *  - The torso is one rigid shape with its spine along its own +y and its belly along +z: sitting it is upright,
 *    standing it lies at pi/2 with its head toward +z, and the runtime's walking turn shows it side on. The head is a
 *    child of the torso, counter-rotated so its pose is written in the figure's frame.
 *  - Legs are two bones each, solved to reach a point (shoulder, elbow, paw; hip, knee, ankle), so feet stay planted.
 *  - The scurry follows ../gaits/quadruped.css with the hamster's numbers and overrides (./life.css): short legs
 *    pattering twice to the walk's clock, the near front and far back legs together, the other pair half a step behind,
 *    the round body bobbing, the head nodding, the tail swaying once a cycle.
 */
import {
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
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
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type LifeFrame, type Model, type ModelFactory } from '../3d/kit';
import { CHEER, DANCE_PAW, IN, IN_OUT, LIN, OUT, approach, bezier, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { hamsterEyes } from './art';

/* ---------------- the flat drawing's colours and shapes ---------------- */

// Copied from art.tsx (which keeps them to itself).
const HAM = {
  light: '#ffffff',
  furLight: '#ffd894',
  fur: C.hamster,
  furDeep: '#c77722',
  furDark: '#9c5814',
  cream: '#fffaf1',
  creamMid: '#fdedd6',
  creamShade: '#eccb9a',
  earLight: '#ffdcd6',
  earDeep: '#ec9590',
  pawLight: '#ffd6d0',
  paw: '#f8aba5',
  pawDeep: '#e5807c',
  noseLight: '#ffcccb',
  nose: '#f4949a',
  noseDeep: '#d76f79',
  irisGlow: '#a3643a',
  iris: '#4c2813',
  irisDeep: '#1e0e06',
  pupil: '#120804',
  blush: '#ff8d88',
  line: '#8a4f2e',
  mouth: '#5b2a22',
  tongue: '#ff8b90',
  brow: '#6b3613',
  browRim: '#b8742e',
  happy: '#4a2713',
  shut: '#7e4a26',
  whisker: '#b47c50',
  seedLight: '#6a79ad',
  seed: C.seed,
  seedDeep: '#1c2241',
  stripe: '#eef0f8',
};

const HEAD = 'M32 7.4C22.2 7.4 15.6 13.4 14.8 21.2C13.4 23.4 12.4 26.2 12.6 29C13 33.8 17.2 37.2 22.6 38C25.8 38.5 28.9 38.7 32 38.7C35.1 38.7 38.2 38.5 41.4 38C46.8 37.2 51 33.8 51.4 29C51.6 26.2 50.6 23.4 49.2 21.2C48.4 13.4 41.8 7.4 32 7.4Z';
/** The head's left half, top to bottom, which the head is turned from. */
const HEAD_LEFT = 'M32 7.4C22.2 7.4 15.6 13.4 14.8 21.2C13.4 23.4 12.4 26.2 12.6 29C13 33.8 17.2 37.2 22.6 38C25.8 38.5 28.9 38.7 32 38.7';
const MASK =
  'M32 19.6C33.9 19.6 35.2 22.4 37.2 24.2C39.8 26.4 44.8 24.8 48.6 25.6C51 26.2 51.8 28.8 51.2 31C50 35.2 46.2 37.4 41.4 38C38.2 38.5 35.1 38.7 32 38.7C28.9 38.7 25.8 38.5 22.6 38C17.8 37.4 14 35.2 12.8 31C12.2 28.8 13 26.2 15.4 25.6C19.2 24.8 24.2 26.4 26.8 24.2C28.8 22.4 30.1 19.6 32 19.6Z';
const CHEEK_SHADE = 'M12.4 32.6Q14.2 36 18.2 36.3Q21.8 36.4 23.8 33.6';
const CROWN = 'M32 8.6C33.2 9.9 33.4 12.2 32.6 14.2C32.3 14.8 31.7 14.8 31.4 14.2C30.6 12.2 30.8 9.9 32 8.6Z';
const HAPPY = 'M21 22.6Q24.4 18.6 27.8 22.6';
const SHUT = 'M21 21.6Q24.4 24.8 27.8 21.6';
const GLARE_EYE = 'M20.9 20L28 22.3C27.9 24.4 26.4 25.7 24.4 25.7C22.3 25.7 20.8 23.6 20.9 20Z';
const GLARE_BROW =
  'M19 18.2C22.8 17.8 26.8 19.4 29.8 21.8C30.1 22.7 29.5 23.4 28.6 23.2C25.8 22 22.9 21.1 19.9 20.6C18.8 20.4 18.4 18.8 19 18.2Z';
const GLARE_RIM = 'M19.3 18.1C22.9 17.8 26.8 19.4 29.8 21.8';
const NOSE = 'M30.5 25.3L33.5 25.3C34.2 25.3 34.5 26.1 34.1 26.6L32.6 27.9C32.3 28.2 31.7 28.2 31.4 27.9L29.9 26.6C29.5 26.1 29.8 25.3 30.5 25.3Z';
const SMILE = 'M32 27.9v.8m0 0c-.4 1-1.6 1.2-2.4.6m2.4-.6c.4 1 1.6 1.2 2.4.6';
const GRIN_LINE = 'M32 27.8v.9';
const GRIN_MOUTH = 'M29.4 28.9h5.2c0 2.2-1.2 3.6-2.6 3.6s-2.6-1.4-2.6-3.6Z';
const TONGUE = 'M30.6 31.5c.4-.5.9-.7 1.4-.7s1 .2 1.4.7c-.4.6-.9.9-1.4.9s-1-.3-1.4-.9Z';
const TEETH = 'M31.05 28.9h.9v1.15c0 .3-.2.45-.45.45s-.45-.15-.45-.45ZM32.05 28.9h.9v1.15c0 .3-.2.45-.45.45s-.45-.15-.45-.45Z';
const FROWN = 'M32 27.9v1.1M29.8 31.3Q32 28.9 34.2 31.3';
const TUMMY = 'M32 37.4C37.6 37.4 41.6 42.2 42 48.2C42.4 54.6 38.8 59.8 32 59.8C25.2 59.8 21.6 54.6 22 48.2C22.4 42.2 26.4 37.4 32 37.4Z';
/** The seed's right half, tip to bottom. */
const SEED_RIGHT = 'M32 36.8C33.9 38.1 34.8 40.6 34.7 43C34.6 45.4 33.5 47.2 32 47.2';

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
/** The radius of a lathe's profile (bottom to top) at a height. */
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

/** The middle of its head on the grid; the head's centre sits that far above the ground less 61.6. */
const HEAD_MID = 23;
// The face sits in front of the head's outline, so it is pressed on a touch smaller and higher to come out at the flat
// face's size and place through the camera's perspective (as the panda's and the penguin's).
const FACE_SCALE = 0.955;
const FACE_DROP = 0.4;
const faceX = (gx: number) => (gx - 32) * FACE_SCALE;
const faceY = (gy: number) => (HEAD_MID - gy) * FACE_SCALE + FACE_DROP;
/** The head is a little less deep than wide; its lower back draws in behind the cheeks; a soft snout round the nose. */
const HEAD_FRONT = 0.84;
const HEAD_BACK = 0.84;
const MUZZLE = { h: 1.4, y: faceY(27.4), rx: 6.2, ry: 4.6 };
/** From the neck (where the flat head turns, 32 36) up to the head's middle. */
const HEAD_UP = 36 - HEAD_MID;
/** Its body: an egg along its spine, fullest low down (its round bottom sitting, its rump standing). */
const TRUNK: [number, number][] = [
  [0.01, -15.5],
  [8.2, -14.6],
  [13.4, -12.4],
  [16.8, -9],
  [18.2, -5],
  [18, -0.5],
  [17.1, 4],
  [15.8, 8],
  [13.4, 11.8],
  [9.6, 15],
  [0.01, 17.6],
];
/** Bone lengths: foreleg (shoulder to elbow, elbow to paw) and hind leg (hip to knee, knee to ankle). */
const FORE = { l1: 6.2, l2: 5.2 };
const HIND = { l1: 7, l2: 4.6 };
/** The forearm runs from just behind the elbow to a little short of the paw's middle, so the paw stands out pink. */
const FOREARM = (() => {
  const r = 1.95;
  const from = -0.6;
  const to = FORE.l2 - 1.1;
  return { r, len: Math.max(0.1, to - from - 2 * r), at: (from + to) / 2 / FORE.l2 };
})();

/* ---------------- its poses ---------------- */

/**
 * One pose of the whole figure, in the frame the runtime turns (x across, y up, z the way it faces).
 *  at: the torso's centre (up, forward); tilt: the torso's lean forward from upright (pi/2 lying along the ground);
 *  shape: the body's depth and length; neck: in the torso's own frame (across, along the spine, toward the belly);
 *  head: its tip forward (radians) and size; shoulder and hip: the left ones, in the torso's frame (the right mirrored);
 *  paws and ankles: where each foot reaches, in the figure's frame [left, right]; poles: which way the elbows and knees
 *  bend (the left ones, mirrored).
 */
interface Pose {
  at: number[];
  tilt: number[];
  shape: number[];
  neck: number[];
  head: number[];
  shoulder: number[];
  pawL: number[];
  pawR: number[];
  elbow: number[];
  hip: number[];
  footL: number[];
  footR: number[];
  knee: number[];
  /** Each hind foot's turn about x (toes up -, a sole turned back +). */
  sole: number[];
}
// Sitting up facing us, as the flat drawing: upright on its round bottom, paws together at its chest holding the seed,
// haunches round at its sides with the pink feet before them.
const SIT: Pose = {
  at: [15.6, 0],
  tilt: [-0.04],
  shape: [0.92, 1],
  neck: [0, 10, 1.5],
  head: [0, 1],
  shoulder: [-10.4, 7, 11.4],
  pawL: [-2.8, 18.4, 19.4],
  pawR: [2.8, 18.4, 19.4],
  elbow: [-0.6, -1, -0.4],
  hip: [-13, -6.4, 5.6],
  footL: [-9.4, 1.6, 8.2],
  footR: [9.4, 1.6, 8.2],
  knee: [0, 0.5, 1],
  sole: [0, 0],
};
// On all four short legs: the round body low and level, the head up at the front.
const STAND: Pose = {
  at: [17, -5],
  tilt: [Math.PI / 2],
  shape: [0.8, 1.04],
  neck: [0, 14, 1],
  head: [0.08, 0.9],
  shoulder: [-7.6, 11, 4.6],
  pawL: [-7.8, 1.5, 6.6],
  pawR: [7.8, 1.5, 6.6],
  elbow: [0, 0.2, -1],
  hip: [-10, -8.5, 4.4],
  footL: [-9.6, 1.6, -13.4],
  footR: [9.6, 1.6, -13.4],
  knee: [0, 0, 1],
  sole: [0, 0],
};
// Up on its short hind legs for the dance, facing us: the body lifted (--life-stand 5px), legs straight under it.
const REAR: Pose = {
  ...SIT,
  at: [20.6, 0],
  tilt: [-0.06],
  shape: [0.9, 1],
  hip: [-7.6, -9.6, 1.5],
  footL: [-7.8, 1.6, 3.8],
  footR: [7.8, 1.6, 3.8],
  knee: [-0.2, 0, 1],
};
// Curled up in a fluffy ball for a nap: lying low on its tummy, its head resting on its paws (hugging the seed) turned
// back to us, the far hind foot tucked under it and the near one peeping out behind. The whole figure is turned by
// NAP_TURN, so its head is at the front on our left and its round back shows.
const NAP_TURN = -0.75;
const NAP_HEAD_YAW = -NAP_TURN * 0.95;
const NAP_FACING = new Vector3(Math.sin(NAP_HEAD_YAW), 0, Math.cos(NAP_HEAD_YAW));
const NAP_ACROSS = new Vector3(Math.cos(NAP_HEAD_YAW), 0, -Math.sin(NAP_HEAD_YAW));
/** Under its chin, on the ground: where its paws hug the seed. */
const NAP_CHIN = new Vector3(2.4, 2.2, 18.4);
const NAP: Pose = {
  at: [12.6, -3.5],
  tilt: [1.6],
  shape: [0.86, 0.92],
  neck: [-2.5, 12.5, 6.4],
  head: [0.22, 0.8],
  shoulder: [-6.5, 12.5, 8],
  pawL: NAP_CHIN.clone().addScaledVector(NAP_ACROSS, -3.3).toArray(),
  pawR: NAP_CHIN.clone().addScaledVector(NAP_ACROSS, 3.3).toArray(),
  elbow: [-0.3, 1, -0.6],
  hip: [-9, -8, 6],
  footL: [-8.4, 1.6, -7.5],
  footR: [13.6, 2.8, -11],
  knee: [0, 0.6, 1],
  sole: [0, 2.6],
};
// Cross, sitting: paws gripping the seed tight to its chest, elbows out.
const CROSS_PAW = [new Vector3(-2.1, 20.4, 18.6), new Vector3(2.1, 20.4, 18.6)];
const CROSS_ELBOW = new Vector3(-1, -0.25, -0.2);
const KEYS = Object.keys(SIT) as (keyof Pose)[];
/** This frame's blend: sitting to standing by `four`, to rearing by `rear`, to napping by `lie`. */
function blendPoses(out: Pose, four: number, rear: number, lie: number) {
  for (const k of KEYS) {
    const o = out[k];
    for (let i = 0; i < o.length; i++) o[i] = lerp(lerp(lerp(SIT[k][i], STAND[k][i], four), REAR[k][i], rear), NAP[k][i], lie);
  }
  return out;
}

// The scurry (../gaits/quadruped.css with the hamster's numbers, ./life.css): each leg planted ahead (+1), pushed back
// along the ground to behind (-1) by half its cycle, lifted and swung through to upright by three quarters, planted
// ahead again. Its short legs (and its bob and nod) run twice to the walk's clock (300 ms, 170 ms hurrying); the tail
// keeps the walk's own 600 ms.
const CSS_EASE_OUT = bezier(0, 0, 0.58, 1);
const LEG_SWING: Key[] = [[0, 1, LIN], [0.5, -1, IN], [0.75, 0, CSS_EASE_OUT], [1, 1]];
const LEG_LIFT: Key[] = [[0, 0, LIN], [0.5, 0, IN], [0.75, 1, CSS_EASE_OUT], [1, 0]];
const BOB: Key[] = [[0, 1, CSS_EASE_OUT], [0.25, 0, IN], [0.5, 1, CSS_EASE_OUT], [0.75, 0, IN], [1, 1]];
const NOD: Key[] = [[0, 1], [0.25, -0.5], [0.5, 1], [0.75, -0.5], [1, 1]];
const TAIL_SWING: Key[] = [[0, -1], [0.5, 1], [1, -1]];
const SCURRY = { swing: rad(22), swingBack: rad(20), lift: 1.4, bob: 0.8, nod: rad(1.6), tail: rad(14), pace: 2 };
// Dozing on its feet its head sinks and jerks back up (quad-doze, 3.6 s); walking home asleep it hangs and bobs.
const DOZE: Key[] = [[0, 7], [0.7, 13], [0.8, 3], [1, 7]];
const DOZE_WALK: Key[] = [[0, 7], [0.25, 5], [0.5, 7], [0.75, 5], [1, 7]];
// Its cheek pouches (./life.css): puffing with the tune (hm-hum-cheek), stuffed when happy or an ear flicks
// (hm-cheek), swelling with each huff when cross (hm-huff-cheek), working as it nibbles (hm-nibble-cheek).
const HUM_CHEEK: Key[] = [[0, 1], [0.14, 1.18], [0.3, 1.18], [0.42, 1.04], [0.6, 1.2], [0.76, 1.2], [1, 1]];
const STUFF_CHEEK: Key[] = [[0, 1], [0.4, 1.22], [0.75, 0.97], [1, 1]];
const HUFF_CHEEK: Key[] = [[0, 1], [0.34, 1], [0.56, 1.1, IN], [0.66, 1], [1, 1]];
const NIBBLE_CHEEK: Key[] = [[0, 1], [0.72, 1], [0.75, 1.07], [0.77, 1], [0.79, 1.07], [0.81, 1], [0.83, 1.07], [0.85, 1], [0.87, 1.07], [0.89, 1], [1, 1]];
// Now and then (every 8 s) it lifts its seed to its mouth, three quick gnaws, and down again (hm-nibble).
const NIBBLE: Key[] = [
  [0, 0],
  [0.68, 0],
  [0.73, 3.4],
  [0.75, 2.6],
  [0.77, 3.4],
  [0.79, 2.6],
  [0.81, 3.4],
  [0.83, 2.6],
  [0.85, 3.4],
  [0.87, 2.6],
  [0.89, 3.4],
  [0.94, 0],
  [1, 0],
];
const NIBBLE_QUIET = ['is-asleep', 'is-angry', 'is-standing', 'is-dance', 'is-wave', 'is-happy', 'is-hum', 'is-waking', 'is-smile', 'is-hop', 'is-twitch-left', 'is-twitch-right'];
// In the dance both paws go up, the seed's a beat against the other (hm-dance-seed).
const DANCE_SEED: Key[] = DANCE_PAW.map(([at, v]) => [at, v === 138 ? 112 : v === 112 ? 138 : v] as Key);
// Waking, it stretches tall.
const STRETCHING: Key[] = [[0, 0], [0.35, 1], [0.65, 1], [1, 0]];

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);
const v3 = (a: number[]) => new Vector3(a[0], a[1], a[2]);
/** The turn whose x, y and z axes point along these. */
const basis = (x: number[], y: number[], z: number[]) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(v3(x), v3(y), v3(z)));
// Each paw's turn (its pad on its own -y, its toes along +z): sitting, pads to its chest and toes curled in round the
// seed; standing, pad down and toes forward; raised, the pad turned to the front and the toes up; napping, on the
// ground toward its chin.
const PAW_SIT = [basis([0, 1, 0], [0, 0, 1], [1, 0, 0]), basis([0, -1, 0], [0, 0, 1], [-1, 0, 0])];
const PAW_STAND = new Quaternion();
const PAW_RAISED = [basis([1, 0, 0], [0, 0, -1], [0, 1, 0]), basis([0, -1, 0], [1, 0, 0], [0, 0, 1])];
const PAW_NAP = new Quaternion().setFromAxisAngle(Y_AXIS, NAP_HEAD_YAW);

/* ---------------- the face, drawn as the flat hamster's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 10, y: 6, w: 44, h: 34, px: 16 };
const P2 = (d: string) => new Path2D(d);
const HEAD_PATH = P2(HEAD);
const MASK_PATH = P2(MASK);
const CROWN_PATH = P2(CROWN);
const HAPPY_PATH = P2(`${HAPPY}${mirror(HAPPY)}`);
const SHUT_PATH = P2(`${SHUT}${mirror(SHUT)}`);
const GLARE_EYES = [P2(GLARE_EYE), P2(mirror(GLARE_EYE))];
const GLARE_BROWS = [P2(GLARE_BROW), P2(mirror(GLARE_BROW))];
const GLARE_RIMS = P2(`${GLARE_RIM}${mirror(GLARE_RIM)}`);
const NOSE_PATH = P2(NOSE);

function radial(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, stops: [number, string][]) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, c] of stops) g.addColorStop(at, c);
  return g;
}
/** A soft ellipse: a radial gradient squashed into it. */
function glow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, angle: number, stops: [number, string][]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(rx, ry);
  ctx.fillStyle = radial(ctx, 0, 0, 1, stops);
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  const s = FACE.px;
  const h = HAM;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -FACE.x * s, -FACE.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const iris = (x: number, y: number, r: number) =>
    radial(ctx, x, y, r, [
      [0, h.irisGlow],
      [0.5, h.iris],
      [1, h.irisDeep],
    ]);
  const squash = (cx: number, cy: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1 - 0.92 * f.lid);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };

  // The darker stripe down its crown, and the sheen of light on it.
  ctx.save();
  ctx.filter = 'blur(3px)';
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = h.furDeep;
  ctx.fill(CROWN_PATH);
  ctx.restore();
  glow(ctx, 24.2, 13.4, 6.8, 3.4, rad(-22), [
    [0, 'rgb(255 255 255 / 0.32)'],
    [1, 'rgb(255 255 255 / 0)'],
  ]);

  // The cream of its face: up between the eyes, out under them and round the chin, its edge soft as fur.
  ctx.save();
  ctx.clip(HEAD_PATH);
  ctx.filter = 'blur(4px)';
  ctx.fillStyle = radial(ctx, 28, 25, 21, [
    [0, h.light],
    [0.6, h.creamMid],
    [1, h.creamShade],
  ]);
  ctx.fill(MASK_PATH);
  ctx.restore();

  if (f.eyes === 'glare') {
    // Cross: each eye cut flat by a lid slanting down to the nose, a heavy brow pressing on it.
    GLARE_EYES.forEach((eye, i) => {
      const cx = i ? 39.6 : 24.4;
      squash(cx, 23, () => {
        ctx.fillStyle = iris(cx, 24.4, 4.6);
        ctx.fill(eye);
        ctx.save();
        ctx.clip(eye);
        ctx.fillStyle = h.pupil;
        ctx.beginPath();
        ctx.ellipse((i ? 39.4 : 24.6) + f.px * 0.5, 23.4 + f.py * 0.3, 1.7, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = h.light;
        ctx.beginPath();
        ctx.arc(i ? 38.4 : 25.6, 23.9, 0.55, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = h.brow;
      ctx.fill(GLARE_BROWS[i]);
    });
    ctx.strokeStyle = h.browRim;
    ctx.lineWidth = 0.5;
    ctx.stroke(GLARE_RIMS);
  } else if (f.eyes === 'open') {
    // Shiny dark eyes with a warm depth low in the iris, a faint glow round each, shaded under the lid, two glints.
    for (const e of hamsterEyes) {
      squash(e.cx, e.cy + e.ry * 0.1, () => {
        glow(ctx, e.cx, e.cy, e.rx + 1.5, e.ry + 1.4, 0, [
          [0, 'rgb(245 177 50 / 0.3)'],
          [0.6, 'rgb(245 177 50 / 0.3)'],
          [1, 'rgb(245 177 50 / 0)'],
        ]);
        const ring = new Path2D();
        ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = iris(e.cx, e.cy + 0.56 * e.ry, 5.4);
        ctx.fill(ring);
        ctx.save();
        ctx.clip(ring);
        ctx.fillStyle = h.pupil;
        ctx.beginPath();
        ctx.ellipse(e.cx + f.px * 0.8, e.cy - 0.1 + f.py * 0.7, e.pupil!.rx, e.pupil!.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = h.irisDeep;
        ctx.beginPath();
        ctx.ellipse(e.cx, e.cy - e.ry * 1.08, e.rx * 1.25, e.ry * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = h.light;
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
    ctx.strokeStyle = f.eyes === 'happy' ? h.happy : h.shut;
    ctx.lineWidth = f.eyes === 'happy' ? 1.8 : 1.5;
    ctx.stroke(f.eyes === 'happy' ? HAPPY_PATH : SHUT_PATH);
  }

  // Its nose (the pink one standing out is pressed over it), and a glint.
  ctx.fillStyle = radial(ctx, 31.4, 25.9, 2.8, [
    [0, h.noseLight],
    [0.5, h.nose],
    [1, h.noseDeep],
  ]);
  ctx.fill(NOSE_PATH);

  if (f.mouth === 'grin') {
    // An open grin with two little teeth; waking (its eyes shut), a wide yawn.
    ctx.save();
    if (f.eyes === 'shut') {
      ctx.translate(32, 28.9);
      ctx.scale(1.25, 1.5);
      ctx.translate(-32, -28.9);
    }
    ctx.strokeStyle = h.line;
    ctx.lineWidth = 0.75;
    ctx.stroke(P2(GRIN_LINE));
    ctx.fillStyle = h.mouth;
    ctx.fill(P2(GRIN_MOUTH));
    ctx.fillStyle = h.tongue;
    ctx.fill(P2(TONGUE));
    ctx.fillStyle = h.light;
    ctx.fill(P2(TEETH));
    ctx.restore();
  } else {
    ctx.strokeStyle = h.line;
    ctx.lineWidth = f.mouth === 'frown' ? 0.85 : 0.75;
    ctx.stroke(P2(f.mouth === 'frown' ? FROWN : SMILE));
  }
}

/** A cheek pouch's own picture (the left one; the right one shows it mirrored): its rosy blush and the shade under it. */
const CHEEK = { x: 10.6, y: 24.4, w: 14.4, h: 13.2, px: 24 };
function drawCheek(ctx: CanvasRenderingContext2D, f: Face) {
  const s = CHEEK.px;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -CHEEK.x * s, -CHEEK.y * s);
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = HAM.creamShade;
  ctx.lineWidth = 0.9;
  ctx.stroke(P2(CHEEK_SHADE));
  ctx.globalAlpha = Math.min(1, f.blush * 1.1);
  glow(ctx, 18.4, 31.4, 3.5, 2.3, 0, [
    [0, HAM.blush],
    [1, 'rgb(255 141 136 / 0)'],
  ]);
  ctx.globalAlpha = 1;
}

/** The tummy as the flat drawing paints it: cream, soft edged, a little shade under the chin. */
const TUMMY_BOX = { x: 19, y: 34, w: 26, h: 28, px: 12 };
function drawTummy(ctx: CanvasRenderingContext2D) {
  const s = TUMMY_BOX.px;
  ctx.setTransform(s, 0, 0, s, -TUMMY_BOX.x * s, -TUMMY_BOX.y * s);
  ctx.filter = 'blur(5px)';
  ctx.fillStyle = radial(ctx, 29.5, 44, 17, [
    [0, HAM.light],
    [0.6, HAM.cream],
    [1, HAM.creamMid],
  ]);
  ctx.fill(P2(TUMMY));
  ctx.filter = 'none';
  glow(ctx, 32, 38.6, 10, 2.6, 0, [
    [0, 'rgb(156 88 20 / 0.22)'],
    [1, 'rgb(156 88 20 / 0)'],
  ]);
}

/** The seed's coat, wrapped round it: navy with pale stripes down its faces. */
function drawSeed(ctx: CanvasRenderingContext2D) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = HAM.seed;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = HAM.stripe;
  ctx.globalAlpha = 0.85;
  ctx.lineCap = 'round';
  // Its faces are at u = 0.5 (front) and 0 (back): a stripe down the middle of each, from near the tip, and one either
  // side, shorter. v runs from its bottom (canvas foot) to its tip (canvas top).
  for (const mid of [0, 0.5, 1]) {
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(mid * w, h * 0.08);
    ctx.lineTo(mid * w, h * 0.94);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo((mid + side * 0.085) * w, h * 0.22);
      ctx.quadraticCurveTo((mid + side * 0.1) * w, h * 0.55, (mid + side * 0.09) * w, h * 0.86);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/* ---------------- the model ---------------- */

function buildHamster(faceTexture: Texture, cheekTexture: Texture, tummyTexture: Texture, seedTexture: Texture) {
  const unit = new SphereGeometry(1, 36, 24);
  const fur = new MeshPhysicalMaterial({ color: '#f2a646', roughness: 0.78, sheen: 1, sheenRoughness: 0.45, sheenColor: '#ffe0a8' });
  const cream = new MeshPhysicalMaterial({ color: '#fff2de', roughness: 0.85, sheen: 0.7, sheenRoughness: 0.5, sheenColor: '#ffffff', emissive: '#ffe6c4', emissiveIntensity: 0.24 });
  const inner = new MeshStandardMaterial({ color: '#f5aba6', roughness: 0.7 });
  const pawMat = new MeshPhysicalMaterial({ color: '#f9b2ab', roughness: 0.55, sheen: 0.4, sheenColor: '#ffe4e0' });
  const padMat = new MeshStandardMaterial({ color: HAM.pawDeep, roughness: 0.5 });
  const noseMat = new MeshPhysicalMaterial({ color: HAM.nose, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.3 });
  const whiskerMat = new MeshStandardMaterial({ color: '#c99a73', roughness: 0.6 });
  const seedMat = new MeshPhysicalMaterial({ map: seedTexture, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const decal = (map: Texture) =>
    new MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.8,
      emissive: '#ffffff',
      emissiveMap: map,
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

  // The figure stands on the ground at its middle. Its torso is posed in it; its legs are solved in the same frame
  // from points on the torso to where its feet reach.
  const fig = new Group();
  const torso = new Group();
  fig.add(torso);
  const breath = new Group();
  torso.add(breath);

  // The body: an egg along its spine, a little rounder at the belly than the back; its depth and length are eased
  // between poses (deeper sitting, longer and lower on all fours).
  const trunkProfile = new SplineCurve(TRUNK.map(([r, y]) => new Vector2(r, y))).getPoints(48);
  const trunkGeo = new LatheGeometry(trunkProfile, 56, Math.PI);
  {
    const p = trunkGeo.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) p.setZ(i, p.getZ(i) * 0.94);
    relight(trunkGeo, 56, trunkProfile.length);
  }
  const trunk = new Mesh(trunkGeo, fur);
  breath.add(trunk);
  // Its cream tummy, pressed on from the belly (in the body's own frame, so it bends and scales with it).
  trunk.updateMatrixWorld(true);
  {
    const b = TUMMY_BOX;
    const midY = 46 - (b.y + b.h / 2);
    const g = new DecalGeometry(trunk, new Vector3(0, midY, 11), new Euler(), new Vector3(b.w * 0.92, b.h * 0.95, 22));
    trunk.add(new Mesh(g, decal(tummyTexture)));
  }
  // A tiny tail at its rump, low on its back.
  const tail = new Group();
  tail.position.set(0, -13.6, -8);
  tail.rotation.x = -0.9;
  tail.add(ball(fur, 0, 0.4, -1.6, 2.4, 2.1, 2.9));
  breath.add(tail);

  // The head: the flat drawing's round bun turned round its middle, widest at the cheeks; a little less deep than wide,
  // drawn in behind the cheeks, with a soft snout round the nose. It turns about its neck.
  const neck = new Group();
  torso.add(neck);
  const head = new Group();
  neck.add(head);
  const headProfile = trace(HEAD_LEFT, 16)
    .map((p) => new Vector2(Math.max(0.01, 32 - p.x), HEAD_MID - p.y))
    .reverse();
  const smoothProfile = new SplineCurve(headProfile).getPoints(64);
  const headGeo = new LatheGeometry(smoothProfile, 64, Math.PI);
  /** How far forward the head's surface is, at a point of its front. */
  const headZ = (x: number, y: number) => {
    const r = radiusAt(smoothProfile, y);
    const s = Math.sqrt(Math.max(0, r * r - x * x));
    const c = r > 0 ? s / r : 0;
    return HEAD_FRONT * s + MUZZLE.h * Math.exp(-((x / MUZZLE.rx) ** 2) - ((y - MUZZLE.y) / MUZZLE.ry) ** 2) * c * c;
  };
  {
    const p = headGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const r = Math.hypot(x, z) || 1;
      const c = z / r;
      if (c >= 0) {
        p.setZ(i, HEAD_FRONT * z + MUZZLE.h * Math.exp(-((x / MUZZLE.rx) ** 2) - ((y - MUZZLE.y) / MUZZLE.ry) ** 2) * c * c);
      } else {
        // Behind, its lower head hangs down into the body rather than tucking under (no neck between them).
        const k = 1 - 0.08 * smooth(-1, -13, y) * -c;
        p.setXYZ(i, x * k, y - 4.5 * smooth(-7, -15.7, y) * -c, z * HEAD_BACK * k);
      }
    }
    relight(headGeo, 64, smoothProfile.length);
  }
  const skull = new Mesh(headGeo, fur);
  head.add(skull);

  // Round ears on the top corners of its head, tipped out, lined in pink.
  const ear = (side: -1 | 1) => {
    const pivot = new Group();
    pivot.position.set(side * 10.6, faceY(14.2), -0.6);
    const tip = new Group();
    tip.position.set(side * 2.5, 3, 0);
    tip.add(ball(fur, 0, 0, 0, 5.9, 6.1, 2.5), ball(inner, side * -0.45, -0.65, 1.5, 3.7, 4, 1.2));
    pivot.add(tip);
    pivot.rotation.set(-0.12, side * 0.06, -side * rad(16));
    head.add(pivot);
    return pivot;
  };
  const earL = ear(-1);
  const earR = ear(1);

  // A small pink nose standing out a little: a dome over the flat nose's outline.
  {
    const ring = trace(NOSE, 6).map((q) => new Vector2(faceX(q.x), faceY(q.y)));
    if (ring[0].distanceTo(ring[ring.length - 1]) < 1e-3) ring.pop();
    let area = 0;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      area += a.x * b.y - b.x * a.y;
    });
    if (area < 0) ring.reverse();
    const mid = ring.reduce((m, q) => m.add(q), new Vector2()).divideScalar(ring.length);
    const top = new Vector2(faceX(31.7), faceY(25.9));
    const rings = 7;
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
        pos.push(x, y, headZ(x, y) - 0.35 + 1.5 * Math.sin(a));
      }
    }
    pos.push(top.x, top.y, headZ(top.x, top.y) - 0.35 + 1.5);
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
    head.add(new Mesh(g, noseMat));
  }

  // The face, pressed onto the head from the front, as the flat drawing lays it out.
  head.updateMatrixWorld(true);
  {
    const projector = new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2), 11);
    const size = new Vector3(FACE.w * FACE_SCALE, FACE.h * FACE_SCALE, 22);
    head.add(new Mesh(new DecalGeometry(skull, projector, new Euler(), size), decal(faceTexture)));
  }

  // Its cheek pouches: cream, standing out from the lower face past its outline, rosy, each puffing out about its inner
  // edge (toward the nose, a little behind).
  const cheekMat = decal(cheekTexture);
  const cheek = (side: -1 | 1) => {
    const pivot = new Group();
    const at = new Vector3(side * 9.7, faceY(30.2), 6.2);
    const c = new Vector3(faceX(32 + side * 14.2), faceY(30.8), 0);
    c.z = headZ(c.x, c.y) - 2.6;
    const pouch = ball(cream, c.x - at.x, c.y - at.y, c.z - at.z, 6.3, 5.5, 5.3);
    pivot.add(pouch);
    pivot.updateMatrixWorld(true);
    const b = CHEEK;
    const mx = faceX(32 + side * (32 - (b.x + b.w / 2))) - at.x;
    const g = new DecalGeometry(pouch, new Vector3(mx, faceY(b.y + b.h / 2) - at.y, c.z - at.z), new Euler(), new Vector3(b.w * FACE_SCALE, b.h * FACE_SCALE, 14));
    if (side > 0) {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    }
    pivot.add(new Mesh(g, cheekMat));
    pivot.position.copy(at);
    head.add(pivot);
    return pivot;
  };
  const cheekL = cheek(-1);
  const cheekR = cheek(1);

  // Fine whiskers: two a side from the snout out over the cheeks, tapering; they lift forward as the pouches puff.
  const whiskers = (side: -1 | 1) => {
    const root = new Group();
    const base = new Vector3(faceX(32 + side * 4.9), faceY(29.1), 0);
    base.z = headZ(base.x, base.y) - 0.2;
    root.position.copy(base);
    for (const [y0, x1, y1] of [
      [28.4, 19.2, 27],
      [29.8, 19.6, 31],
    ]) {
      const a = new Vector3(faceX(32 + side * (32 - 27.3)) - base.x, faceY(y0) - base.y, 0.1);
      const tip = new Vector3(faceX(32 + side * (32 - x1)) - base.x, faceY(y1) - base.y, 0);
      tip.z = headZ(tip.x + base.x, tip.y + base.y) - base.z + 3.6;
      const midPt = a.clone().lerp(tip, 0.5);
      midPt.z += 1.6;
      const curve = new QuadraticBezierCurve3(a, midPt, tip);
      const geo = new TubeGeometry(curve, 12, 0.2, 5);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = Math.floor(i / 6) / 12;
        const at = curve.getPoint(u);
        const k = 1 - 0.6 * u;
        p.setXYZ(i, at.x + (p.getX(i) - at.x) * k, at.y + (p.getY(i) - at.y) * k, at.z + (p.getZ(i) - at.z) * k);
      }
      geo.computeVertexNormals();
      root.add(new Mesh(geo, whiskerMat));
    }
    head.add(root);
    return root;
  };
  const whiskL = whiskers(-1);
  const whiskR = whiskers(1);

  // Napping: a bubble that grows from its nose.
  const bubble = new Group();
  bubble.position.set(faceX(33.4), faceY(27.2), headZ(faceX(33.4), faceY(27.2)) + 0.8);
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(2.4, 0, 1.4);
  film.scale.setScalar(5.6);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);

  // Forelegs: short and furry, an upper and a lower bone to a little pink paw (its pad underneath, three toe beans).
  const foreleg = (side: -1 | 1) => {
    const upper = new Mesh(new CapsuleGeometry(2.6, FORE.l1, 6, 16), fur);
    const lower = new Mesh(new CapsuleGeometry(FOREARM.r, FOREARM.len, 6, 16), fur);
    const paw = new Group();
    paw.add(ball(pawMat, 0, 0, 0.6, 2.35, 1.7, 2.5));
    for (const x of [-1.4, 0, 1.4]) paw.add(ball(pawMat, x, -0.15, 2.85 - Math.abs(x) * 0.3, 0.74, 0.66, 0.66));
    const pad = ball(padMat, 0, -1.25, 0.35, 1.3, 0.42, 1.15);
    paw.add(pad);
    fig.add(upper, lower, paw);
    return { upper, lower, paw, side };
  };
  const foreL = foreleg(-1);
  const foreR = foreleg(1);

  // Hind legs: a round haunch on the thigh, a short shank, a long pink foot with three toes.
  const hindleg = (side: -1 | 1) => {
    const haunch = ball(fur, 0, 0, 0, 6, 6.8, 6.4);
    const shank = new Mesh(new CapsuleGeometry(1.9, HIND.l2, 6, 14), fur);
    const foot = new Group();
    foot.add(ball(pawMat, 0, 0, 1.7, 3.3, 1.4, 3.7));
    for (const x of [-1.5, 0, 1.5]) foot.add(ball(padMat, x, -0.05, 5.05 - Math.abs(x) * 0.3, 0.55, 0.5, 0.45));
    fig.add(haunch, shank, foot);
    return { haunch, shank, foot, side };
  };
  const hindL = hindleg(-1);
  const hindR = hindleg(1);

  // The sunflower seed, striped, held in its right paw (tip up, between its paws).
  const seedProfile = trace(SEED_RIGHT, 12)
    .map((q) => new Vector2(Math.max(0.01, q.x - 32), 42 - q.y))
    .reverse();
  const seedGeo = new LatheGeometry(new SplineCurve(seedProfile).getPoints(24), 32, Math.PI);
  const seed = new Group();
  const seedMesh = new Mesh(seedGeo, seedMat);
  seedMesh.scale.z = 0.55;
  seed.add(seedMesh);
  foreR.paw.add(seed);

  return { fig, torso, breath, trunk, tail, neck, head, earL, earR, cheekL, cheekR, whiskL, whiskR, bubble, foreL, foreR, hindL, hindR, seed };
}

/* ---------------- its life ---------------- */

export const model: ModelFactory = ({ anisotropy }) => {
  const canvasOf = (w: number, h: number) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = anisotropy;
    return { ctx: c.getContext('2d')!, t };
  };
  const face = canvasOf(FACE.w * FACE.px, FACE.h * FACE.px);
  const cheek = canvasOf(CHEEK.w * CHEEK.px, CHEEK.h * CHEEK.px);
  const tummy = canvasOf(TUMMY_BOX.w * TUMMY_BOX.px, TUMMY_BOX.h * TUMMY_BOX.px);
  const seedCoat = canvasOf(256, 128);
  drawTummy(tummy.ctx);
  drawSeed(seedCoat.ctx);
  tummy.t.needsUpdate = true;
  seedCoat.t.needsUpdate = true;
  const p = buildHamster(face.t, cheek.t, tummy.t, seedCoat.t);

  // Where the seed sits in its right paw: as the flat drawing holds it sitting (tip up between its paws), gripped tight
  // to its chest when cross, and lying across under its chin to nap. Each worked out once, in the paw's own frame.
  const inPaw = (paw: Vector3, pawQ: Quaternion, at: Vector3, q: Quaternion, scale: number) => {
    const m = new Matrix4().compose(paw, pawQ, new Vector3(1, 1, 1)).invert().multiply(new Matrix4().compose(at, q, new Vector3(scale, scale, scale)));
    const pos = new Vector3();
    const rot = new Quaternion();
    const s = new Vector3();
    m.decompose(pos, rot, s);
    return { pos, rot, s: s.x };
  };
  const SEED_SIT = inPaw(v3(SIT.pawR), PAW_SIT[1], new Vector3(0, 20.8, 18.2), new Quaternion(), 1);
  const SEED_CROSS = inPaw(CROSS_PAW[1], PAW_SIT[1], new Vector3(0, 22.2, 17.6), new Quaternion(), 1.08);
  const SEED_NAP = inPaw(
    v3(NAP.pawR),
    PAW_NAP,
    NAP_CHIN.clone().addScaledVector(NAP_FACING, 1.2).setY(2.6),
    new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(NAP_FACING.clone().cross(NAP_ACROSS), NAP_ACROSS.clone().negate(), NAP_FACING)),
    0.9,
  );

  const pose = Object.fromEntries(KEYS.map((k) => [k, [...SIT[k]]])) as unknown as Pose;
  const torsoQ = new Quaternion();
  const headQ = new Quaternion();
  const qa = new Quaternion();
  const qb = new Quaternion();
  const root = new Vector3();
  const target = new Vector3();
  const pole = new Vector3();
  const joint = new Vector3();
  const end = new Vector3();
  const va = new Vector3();
  const vb = new Vector3();
  let rearing = 0;
  let doze = 0;
  let pouch = 1;
  let lastGait = 0;

  /** Solves a two-bone leg from its root to reach `aim`, its middle joint bending toward `bend`. */
  const solve = (from: Vector3, aim: Vector3, l1: number, l2: number, bend: Vector3) => {
    const dir = va.subVectors(aim, from);
    const want = dir.length() || 1e-3;
    dir.divideScalar(want);
    const dist = Math.min(Math.max(want, Math.abs(l1 - l2) + 0.05), l1 + l2 - 0.02);
    end.copy(from).addScaledVector(dir, dist);
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    vb.copy(bend).addScaledVector(dir, -bend.dot(dir));
    if (vb.lengthSq() < 1e-6) vb.set(0, 0, 1);
    vb.normalize();
    joint.copy(from).addScaledVector(dir, a).addScaledVector(vb, h);
  };
  /** Lays a bone's mesh (along its own y) from a to b. */
  const lay = (mesh: Mesh, a: Vector3, b: Vector3, at = 0.5) => {
    mesh.position.lerpVectors(a, b, at);
    mesh.quaternion.setFromUnitVectors(Y_AXIS, va.subVectors(b, a).normalize());
  };
  /** A point on the torso, from its own frame to the figure's. */
  const onTorso = (out: Vector3, x: number, y: number, z: number) => out.set(x, y, z).applyMatrix4(p.torso.matrix);

  const model: Model = {
    root: p.fig,
    bubble: p.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [15.9 + i * 4.4, 50.7 + i * 4.8, 6]), size: [1.6, 1.8, 2].map((w) => w * 2.4), nap: [-12, -22, 6] },
      notes: { at: [[20.4, 47.4, 6], [25.4, 53.2, 6]], size: [3.4, 3].map((w) => w * 1.9), danceLow: 6 },
      shadow: { w: 36, d: 8, z: 2, napGrow: [0.45, 0.7], napZ: 2 },
      turn: { walk: 1.3, nap: NAP_TURN, stand: 0.9, yaw: 0.38, pitch: 0.2 },
    },
    drawFace(f: Face) {
      drawFace(face.ctx, f);
      face.t.needsUpdate = true;
      drawCheek(cheek.ctx, f);
      cheek.t.needsUpdate = true;
    },
    apply(f: LifeFrame) {
      const { lie, walking, t } = f;
      const g = f.gait;
      lastGait = g;
      // How far it is up on four legs, up on its hind legs (dancing), curled up; and cross while sitting.
      const four = f.stand * (1 - lie);
      rearing = approach(rearing, f.dance >= 0 ? 1 : 0, f.dt, 0.06);
      const rear = clamp01(f.up / 0.82) * rearing * (1 - four);
      const sitting = (1 - four) * (1 - lie);
      const crossed = f.crossed * sitting * (1 - rear);
      const trot = walking ? four : 0;
      // Walking right its left side (-x) is toward us; walking left, its right.
      const near = f.dir > 0 ? -1 : 1;
      // Its short legs, bob and nod run twice to the walk's clock.
      const pace = (g * SCURRY.pace) % 1;
      const P = blendPoses(pose, four, rear, lie);

      // The torso: where the poses put it, dipping as each pair of legs plants, bouncing in the dance, shuddering when
      // cross, rocking side to side as it hums or dances (sitting or up on its hind legs).
      const bob = SCURRY.bob * keys(BOB, pace, LIN) * trot;
      const bounce = f.dance >= 0 ? f.bob * 0.59 * rear : 0;
      p.torso.position.set(f.shake, P.at[0] - bob + bounce, P.at[1]);
      p.torso.rotation.set(P.tilt[0], 0, -rad(f.sway) * (1 - four) * (1 - lie));
      p.torso.updateMatrix();
      torsoQ.copy(p.torso.quaternion);
      p.trunk.scale.set(1, P.shape[1], P.shape[0]);
      const stretch = f.stretch >= 0 ? keys(STRETCHING, f.stretch, IN_OUT) : 0;
      p.breath.scale.set(f.bx, f.by * (1 + 0.04 * stretch), f.bx);

      // The head: toward the pointer, tipped to wonder, bobbing in the dance; on all fours turned three quarters back
      // to us (as the flat side head), nodding with the scurry and drooping as it dozes; napping, turned back to us
      // resting on its paws. Its turn is written in the figure's frame, the torso's undone.
      doze = approach(doze, f.asleep && !f.lying ? 1 : 0, f.dt, 0.2);
      const dozing = doze * four;
      const droop = dozing > 0.01 && f.motion ? rad(walking ? keys(DOZE_WALK, pace, IN_OUT) : keys(DOZE, (t % 3.6) / 3.6, IN_OUT)) * dozing : rad(7) * dozing;
      const nod = SCURRY.nod * keys(NOD, pace, IN_OUT) * trot;
      const toUs = -f.facing * 0.72 * four + NAP_HEAD_YAW * lie;
      const pitch = P.head[0] + f.pitch + nod + droop;
      const roll = f.roll * (1 - four) - rad(f.headRoll) + lie * 0.2;
      headQ.setFromAxisAngle(Y_AXIS, toUs + f.yaw).multiply(qa.setFromAxisAngle(X_AXIS, pitch)).multiply(qb.setFromAxisAngle(Z_AXIS, roll));
      p.neck.quaternion.copy(torsoQ).invert().multiply(headQ);
      p.neck.position.set(P.neck[0], P.neck[1], P.neck[2]);
      p.head.scale.setScalar(P.head[1]);
      p.head.position.set(0, HEAD_UP * P.head[1] - dozing * 1.2, 0);

      // Ears perk and droop, flick, and lie back when cross.
      const cross = f.crossed;
      p.earL.rotation.z = rad(16 - 7 * f.perk + f.flickL + 18 * cross);
      p.earR.rotation.z = -rad(16 - 7 * f.perk + f.flickR + 18 * cross);
      p.earL.rotation.x = p.earR.rotation.x = -0.12 - 0.4 * cross;
      p.earL.scale.setScalar(1 - 0.12 * cross);
      p.earR.scale.setScalar(1 - 0.12 * cross);

      // Its cheek pouches: the near one full of seed on all fours; puffing hugely when cross, with each huff; round
      // with the tune; stuffed when happy or an ear flicks; working as it nibbles.
      const quiet = f.motion && sitting > 0.5 && !NIBBLE_QUIET.some((c) => f.on(c));
      const nibbleAt = (t % 8) / 8;
      pouch = approach(pouch, f.angry ? (four > 0.5 ? 1.18 : 1.38) : 1, f.dt, 0.07);
      let puff = pouch;
      if (f.angry && !walking && f.motion) puff *= keys(HUFF_CHEEK, (Math.max(0, f.age('is-angry')) % 3.2) / 3.2, IN_OUT);
      const hum = f.once('is-hum', 2.8);
      if (hum >= 0) puff *= keys(HUM_CHEEK, hum, IN_OUT);
      if (!f.angry) {
        const stuff = Math.max(f.once('is-happy', 0.64), f.once('is-twitch-left', 0.64), f.once('is-twitch-right', 0.64));
        if (stuff >= 0) puff *= keys(STUFF_CHEEK, stuff, IN_OUT);
      }
      if (quiet) puff *= keys(NIBBLE_CHEEK, nibbleAt, IN_OUT);
      const seedIn = 1 + 0.22 * smooth(0.3, 0.8, four);
      const puffL = puff * (near < 0 ? seedIn : 1);
      const puffR = puff * (near > 0 ? seedIn : 1);
      p.cheekL.scale.setScalar(puffL);
      p.cheekR.scale.setScalar(puffR);
      p.whiskL.rotation.y = (puffL - 1) * 0.9;
      p.whiskR.rotation.y = -(puffR - 1) * 0.9;

      // Forelegs: paws together at its chest holding the seed; gripping it tight when cross; lifting it to its mouth
      // to nibble; raised to wave (the left, its pad to the front), cheer in the jump and dance (both); straight down
      // on all fours, pattering in the scurry; under its chin, hugging the seed, to nap.
      const nibble = quiet ? keys(NIBBLE, nibbleAt, IN_OUT) : 0;
      const raises = [f.raiseL, f.dance >= 0 ? keys(DANCE_SEED, f.dance, IN_OUT) : f.jump >= 0 ? keys(CHEER, f.jump, OUT) : 0];
      [p.foreL, p.foreR].forEach((leg, i) => {
        const side = leg.side;
        onTorso(root, side * -P.shoulder[0], P.shoulder[1], P.shoulder[2]);
        target.fromArray(i ? P.pawR : P.pawL);
        pole.set(side * -P.elbow[0], P.elbow[1], P.elbow[2]);
        // Cross: gripping the seed to its chest, elbows out.
        if (crossed > 0) {
          target.lerp(CROSS_PAW[i], crossed);
          pole.lerp(va.set(side * -CROSS_ELBOW.x, CROSS_ELBOW.y, CROSS_ELBOW.z), crossed);
        }
        target.y += nibble;
        target.z += nibble * 0.25;
        // Raised: out and up beside its head, a little forward.
        const raise = raises[i] * (1 - four) * (1 - lie);
        const up = smooth(0, 40, raise);
        if (up > 0) {
          const a = rad(raise - 20);
          root.y += 1.5 * up;
          vb.set(side * Math.sin(a) * 0.75, -Math.cos(a) + 0.85, 0.75).normalize();
          target.lerp(va.copy(root).addScaledVector(vb, FORE.l1 + FORE.l2 - 0.4), up);
          pole.lerp(va.set(side * 0.4, -1, 0.1), up);
        }
        // The scurry.
        if (trot > 0) {
          const ph = side === near ? pace : (pace + 0.5) % 1;
          const h = root.y - target.y;
          target.z += Math.tan(SCURRY.swing * keys(LEG_SWING, ph, LIN)) * h * trot;
          target.y += SCURRY.lift * keys(LEG_LIFT, ph, LIN) * trot;
        }
        solve(root, target, FORE.l1, FORE.l2, pole);
        lay(leg.upper, root, joint);
        lay(leg.lower, joint, end, FOREARM.at);
        leg.paw.position.copy(end);
        const q = qa.copy(PAW_SIT[i]).slerp(PAW_STAND, four);
        q.slerp(PAW_RAISED[i], smooth(20, 80, raise));
        q.slerp(PAW_NAP, lie);
        leg.paw.quaternion.copy(q);
      });
      // The seed: held up between its paws, gripped when cross, hugged lying down to nap, and tucked away in its near
      // cheek pouch on all fours.
      {
        const s = p.seed;
        s.position.copy(SEED_SIT.pos).lerp(SEED_CROSS.pos, crossed).lerp(SEED_NAP.pos, lie);
        s.quaternion.copy(SEED_SIT.rot).slerp(SEED_CROSS.rot, crossed).slerp(SEED_NAP.rot, lie);
        const shown = 1 - smooth(0.15, 0.55, four);
        s.scale.setScalar(Math.max(1e-3, lerp(lerp(SEED_SIT.s, SEED_CROSS.s, crossed), SEED_NAP.s, lie) * shown));
        s.visible = shown > 0.01;
      }

      // Hind legs: folded with the feet before it sitting; under it on all fours, pattering in the scurry; straight
      // under it up on its hind legs, kicking in the dance; tucked up in the jump; the left stamping when cross; napping,
      // the far one tucked under it and the near one out behind, twitching in a dream.
      [p.hindL, p.hindR].forEach((leg, i) => {
        const side = leg.side;
        onTorso(root, side * -P.hip[0], P.hip[1], P.hip[2]);
        target.fromArray(i ? P.footR : P.footL);
        pole.set(side * -P.knee[0], P.knee[1], P.knee[2]);
        let toesUp = 0;
        if (trot > 0) {
          const ph = side === near ? (pace + 0.5) % 1 : pace;
          const h = root.y - target.y;
          target.z += Math.tan(SCURRY.swingBack * keys(LEG_SWING, ph, LIN)) * h * trot;
          target.y += SCURRY.lift * keys(LEG_LIFT, ph, LIN) * trot;
        }
        const kick = Math.abs(i ? f.kickR : f.kickL) / 16;
        target.x += side * kick * 2.6 * rear;
        target.y += kick * 2.6 * rear + f.tuck * 2.4 * sitting;
        target.z += f.tuck * 1.2 * sitting;
        if (i === 0) {
          // lifted forward and a little out, so it shows in front of its haunch, toes up before it comes down
          const stamp = f.stomp * sitting;
          target.x += side * stamp * 1;
          target.y += stamp * 2.6;
          target.z += stamp * 4.6;
          toesUp = stamp * 0.7;
        }
        solve(root, target, HIND.l1, HIND.l2, pole);
        lay(leg.haunch, root, joint, 0.42);
        lay(leg.shank, joint, end);
        leg.foot.position.copy(end);
        const sole = P.sole[i] + (i === 1 ? rad(f.dream) * 2.5 * lie : 0);
        leg.foot.rotation.set(sole - toesUp + f.tuck * 0.35 * sitting, 0, -side * kick * 0.5 * rear);
      });

      // Its tiny tail: swaying once a cycle as it scurries, slowly standing still.
      const sway = trot > 0 ? keys(TAIL_SWING, g, IN_OUT) * trot : f.motion ? keys(TAIL_SWING, (t % 2.4) / 2.4, IN_OUT) * four : 0;
      p.tail.rotation.set(-0.9 + SCURRY.tail * sway, rad(6) * sway, 0);
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return { gait: r(lastGait), rearing: r(rearing), torsoY: r(p.torso.position.y), doze: r(doze), cheekL: r(p.cheekL.scale.x) };
    },
  };
  return model;
};
