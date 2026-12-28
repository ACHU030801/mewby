/**
 * The Unicorn in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * A little unicorn foal built here from rounded shapes, with no files: a pearly white coat with a faint iridescent
 * sheen and a soft lilac shade on the edges away from the light (so the pale coat holds its shape on a light desktop),
 * a navy mane streaked violet and lilac (a forelock swept over the brow, locks falling down one side of the head and
 * neck) and a flowing tail in the same colours, a gold spiral horn that glints, pink inner ears, a lilac muzzle that
 * stands out, slender legs and lilac hooves. Its face is the flat unicorn's own face: the same paths, drawn into a
 * texture and pressed onto the head and the muzzle. Units are the flat drawing's 64-unit grid: x across from its
 * middle, y up from the ground under it, z toward the viewer.
 *
 * It is posed as the other four-legged models are:
 *  - Four whole-body POSES (SIT, STAND on four legs, REAR up on its hind legs to dance, NAP lying with its legs folded
 *    under it), each written in the world as the flat drawing's views place things: the torso's middle and tilt, the
 *    neck, the shoulders and hips, where each leg reaches, the tail's line and the mane's locks. Each frame blends
 *    them: sit -> stand by `stand`, -> rear by the dance's `up`, -> nap by `lie`.
 *  - The torso is one rigid lathe, its spine along its own +y and its belly along +z: tilted 0.5 sitting, lying at
 *    pi/2 standing with its head toward +z (the runtime's turn.walk then shows it side on). The neck, head and legs
 *    are children of the torso, their angles counter-rotated so they are written against the world's upright.
 *  - Legs: shoulder -> upper -> knee -> cannon -> hoof in front, hip -> haunch -> hock -> cannon -> hoof behind, each
 *    reaching its pose's foothold (two bones, solved), the hoof kept level or turned sole forward. Each leg is one
 *    smooth skin swept down its bones (./limb.ts), the hind ones swelling into the haunch, which melts into the barrel.
 *  - The walk is the flat prance itself (../gaits/quadruped.css with the unicorn's life.css): each leg's swing, lift
 *    and knee or hock bend from `gait`, the near front and far back legs together and the other pair half a step
 *    behind, the body bobbing, the head nodding, the tail swinging and the mane bouncing.
 *  - The tail and the neck's locks are tubes along curves blended from the poses, rebuilt only when the blend moves.
 *    Under the locks a continuous base of mane covers the back of its head, the crest of its neck and its upper back,
 *    so from behind the locks layer over hair rather than standing apart.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  Euler,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  SphereGeometry,
  SplineCurve,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type Model, type ModelFactory } from '../3d/kit';
import { IN, IN_OUT, LIN, OUT, approach, bezier, clamp01, keys, lerp, rad, type Key } from '../3d/motion';
import { UNI, unicornEyes } from './art';
import { HipBlend, Limb, resample, type Bone, type Haunch, type Ring } from './limb';

type V3 = [number, number, number];
type Side = -1 | 1;
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);

/* ---------------- the flat drawing's shapes ---------------- */

// Copied from art.tsx (which keeps them to itself): the mane over its brow, and the paths of its face.
const FORELOCK =
  'M34.8 10.8C30.4 9 24.4 10 21.2 13.6C20.2 14.8 19.8 16 19.9 17.2C20.8 16.2 22 15.6 23.4 15.4C23.4 16 23.7 16.5 24.2 16.9C25.6 15.4 28 14.6 30.8 14C32.6 13.6 34 12.6 34.8 10.8Z';
const FORELOCK_VIOLET = 'M31.6 11.2C27.4 11 23.6 12.6 21.4 15.4';
const FORELOCK_LILAC = 'M33.2 12.4C30 13.2 27 14.4 25 16';
const TUFT = 'M33.4 11.2C36.6 10.2 40.4 11 42.4 13.4C40.4 13 38.4 13.2 36.8 14C36 12.8 34.8 11.8 33.4 11.2Z';
const TUFT_VIOLET = 'M35.2 11.6C37.6 11.4 39.8 12 41.2 13.2';
const NOSTRIL = 'M29.4 30.4C28.5 30.6 28.1 31.5 28.6 32.3';
const SNORT =
  'M26.6 33.2C27.4 32.4 28.8 32.6 29 33.6C29.9 33.7 30.3 34.8 29.7 35.4C29.6 36.4 28.4 36.9 27.6 36.3C26.8 37 25.4 36.6 25.4 35.5C24.4 35.2 24.4 33.8 25.4 33.6C25.6 33.2 26.1 33 26.6 33.2Z';
const SNORT_LINES = 'M24 33.4L22.6 32.8M23.8 35.6L22.4 36.2';
const HAPPY = 'M22.2 22.8Q25.8 18.4 29.4 22.8M22.7 21.7L21 20.9M23.5 20.6L22.4 19.2';
const SHUT = 'M22.2 21.8Q25.8 25.4 29.4 21.8M22.7 22.9L21.2 23.9M23.7 23.7L22.8 25';
const GLARE_EYE = 'M21.8 19.8L29.7 22.6C29.5 24.8 27.9 26 25.9 26C23.4 26 21.6 23.8 21.8 19.8Z';
const GLARE_BROW =
  'M20 18C24.1 17.5 28.3 19.2 31.4 21.6C31.7 22.5 31.1 23.2 30.2 23C27.1 21.9 24 20.9 20.7 20.3C19.6 20 19.3 18.6 20 18Z';
const GLARE_RIM = 'M20.2 17.9C24.1 17.5 28.3 19.2 31.4 21.6';
const SMILE = 'M29.4 33.8Q32 35.8 34.6 33.8';
const GRIN = 'M29.2 33.4H34.8C34.8 35.4 33.6 36.5 32 36.5S29.2 35.4 29.2 33.4Z';
const TONGUE = 'M30.5 35.7C30.9 35.2 31.4 35 32 35S33.1 35.2 33.5 35.7C33.1 36.2 32.6 36.5 32 36.5S30.9 36.2 30.5 35.7Z';
const FROWN = 'M29.8 35.2Q32 33.2 34.2 35.2';
const SPARKLE = (x: number, y: number, r: number) =>
  `M${x} ${y - r}Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y}Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r}Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y}Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z`;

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

/* ---------------- where things are ---------------- */

/** The middle of its head on the grid. The face sits in front of the head's outline, so its features are placed a
 *  touch smaller (FS) and lower (DROP) to come out at the flat face's size and place through the camera (as the
 *  panda's). Head-local coordinates have their origin at the head's middle. */
const HEAD_GY = 22.2;
const FS = 0.96;
const DROP = 0.4;
const faceX = (gx: number) => (gx - 32) * FS;
const faceY = (gy: number) => (HEAD_GY - gy) * FS + DROP;
/** The head: an egg as wide as the flat head, a little deeper below, its jaw narrowing toward the muzzle. */
const SKULL = { x: 13.3, up: 13, down: 13.4, z: 11.6, jaw: 0.2 };
/** How far forward the skull's surface is at a point of its front (0 past its outline). */
function skullZ(x: number, y: number) {
  const uy = y / (y > 0 ? SKULL.up : SKULL.down);
  const low = Math.max(0, -uy);
  const ux = x / (SKULL.x * (1 - SKULL.jaw * low * low));
  return SKULL.z * Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy));
}
/** The lilac muzzle, standing out low on the face over the flat drawing's muzzle. */
const MUZZLE = { y: faceY(31.9), z: 7.2, r: [8.3, 5, 7.4] as V3 };
/** The head's middle above its pivot on the neck (where it turns), and how its parts sit. */
const HEAD_OFF = new Vector3(0, 7.4, 1.5);
/** Legs: the upper leg, the cannon and the hoof in front; the haunch (hip to hock), the cannon and the hoof behind. */
const FORE = { U: 11, K: 6.8 };
const HIND = { A: 9, B: 7.2 };
const HOOF_H = 3.4;

/** A smooth maximum of two radii: the larger, rounded where they come close. */
const smax = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
};
/** Radii down a leg from its top (y in its top bone's frame, [radius, y] top to bottom), smoothed and sampled finely. */
function legRadii(pts: [number, number][]) {
  const fine = new SplineCurve(pts.map(([r, y]) => new Vector2(r, y))).getSpacedPoints(400);
  return (y: number) => {
    if (y >= fine[0].y) return y > fine[0].y + 1e-6 ? 0 : fine[0].x;
    for (let i = 1; i < fine.length; i++) {
      if (fine[i].y <= y) {
        const a = fine[i - 1];
        const b = fine[i];
        return Math.max(0.01, a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1));
      }
    }
    return 0.01;
  };
}
/** A foreleg's skin, shoulder to hoof: a round upper leg tapering softly past the knee down the slender cannon. */
const FORE_RINGS: Ring[] = new SplineCurve(
  (
    [
      [0.01, 2],
      [1.9, 1.6],
      [2.7, 0.4],
      [2.75, -2],
      [2.45, -5.5],
      [2.22, -8.6],
      [2.08, -10.4],
      [1.94, -11.7],
      [1.68, -13.1],
      [1.52, -14.8],
      [1.46, -16.6],
      [1.47, -17.4],
      [1.38, -18.1],
      [1.12, -18.5],
      [0.01, -18.75],
    ] as [number, number][]
  ).map(([r, y]) => new Vector2(r, y)),
)
  .getSpacedPoints(46)
  .map((v) => ({ y: v.y, rx: Math.max(0.01, v.x), rz: Math.max(0.01, v.x * 1.04), ox: 0, oz: 0 }));
/** How far down a leg its far side's darker tint reaches full: none at the shoulder or over the haunch. */
const FORE_DOWN = (y: number) => clamp01((-1 - y) / 6);
const HIND_DOWN = (y: number) => clamp01((-4.5 - y) / 4.5);
/** The haunch on a hind leg: an egg out at the side of its hip (bigger above its middle than below). */
const HAUNCH = { y: -2.4, out: 0.8, z: 0.4, rx: 6.4, up: 7.6, down: 7, rz: 6.6 };
/** A hind leg's skin: the round haunch flowing down into the hock and the slender cannon to the hoof. */
function hindRings(side: Side): Ring[] {
  const H = HAUNCH;
  const leg = legRadii([
    [2.9, -3.5],
    [2.5, -6],
    [2.12, -8],
    [1.92, -9.2],
    [1.7, -10.4],
    [1.52, -12.4],
    [1.42, -14.6],
    [1.45, -15.6],
    [1.36, -16.4],
    [1.1, -16.85],
    [0.01, -17.1],
  ]);
  const fine: Ring[] = [];
  const at = (y: number, ex: number, ez: number) => {
    const rl = leg(y);
    const w = rl > 0 ? clamp01((ex - rl) / 2.4 + 0.5) : 1;
    const ww = w * w * (3 - 2 * w);
    fine.push({
      y,
      rx: Math.max(0.01, rl > 0 ? smax(ex, rl, 1.6) : ex),
      rz: Math.max(0.01, rl > 0 ? smax(ez, rl, 1.6) : ez),
      ox: side * H.out * ww,
      oz: H.z * ww,
    });
  };
  for (let i = 0; i <= 300; i++) {
    const phi = (i / 300) * Math.PI;
    const c = Math.cos(phi);
    at(H.y + c * (c > 0 ? H.up : H.down), H.rx * Math.sin(phi), H.rz * Math.sin(phi));
  }
  const y0 = H.y - H.down;
  for (let i = 1; i <= 160; i++) at(y0 + (i / 160) * (-17.1 - y0), 0, 0);
  return resample(fine, 64);
}

interface Pose {
  /** The torso's middle and its tilt from upright (radians, its chest toward the viewer). */
  c: V3;
  tilt: number;
  /** The neck's base and the head's pivot, the left shoulder and hip (the right mirror them), in the world. */
  neck: V3;
  head: V3;
  shoulder: V3;
  hip: V3;
  /** Where each fetlock reaches (y, z: the left's), which way the leg's middle joint bends (1 forward, as a knee
   *  lifting; -1 back, as a leg folded under), how far each leg turns out, and how each hoof is tipped from standing on
   *  its sole (- its toe up, sole forward). */
  fore: [number, number];
  hind: [number, number];
  foreBend: Side;
  hindBend: Side;
  foreOut: number;
  hindOut: number;
  foreHoof: number;
  hindHoof: number;
  headScale: number;
  /** The tail's line from its root, and which way its broad side faces. */
  tail: V3[];
  tailFlat: V3;
  /** The locks of mane down its neck (three, from the poll down), and which way each one's broad side faces. */
  mane: V3[][];
  maneFlat: V3[];
}

// SIT: the flat drawing's front view. Sitting up, chest forward, forelegs straight down in front of it, haunches round
// at its sides with the hind hooves peeking out, the tail lying round to its left and curling up (the viewer's right).
const SIT: Pose = {
  c: [0, 15.6, -0.5],
  tilt: 0.5,
  neck: [0, 27.5, -1.5],
  head: [0, 32, 2],
  shoulder: [-4.6, 21.4, 7.2],
  hip: [-10.8, 11.6, -3],
  fore: [3.4, 7.4],
  hind: [3.4, 3.6],
  foreBend: 1,
  hindBend: -1,
  foreOut: 0,
  hindOut: 0.16,
  foreHoof: 0,
  hindHoof: 0,
  headScale: 1,
  tail: [
    [0, 6, -8.5],
    [5, 2.6, -10],
    [12, 2.2, -8],
    [19, 2.6, -3.5],
    [24.5, 5.5, -0.5],
    [26, 11.5, 0.5],
    [24, 17, 1],
    [20.5, 19.5, 1],
  ],
  tailFlat: [0, 0, 1],
  mane: [
    [[-5, 33, 0], [-9.6, 30, 0], [-12, 25, 1], [-12.4, 20, 2.5], [-11.4, 16, 4]],
    [[-3, 35, -4], [-6.5, 31, -5.5], [-8.6, 26, -4.8], [-9.8, 21, -5.2], [-9.6, 16.5, -6.5]],
    [[0, 36, -5], [0, 31, -6.6], [0, 26, -5.2], [0, 21, -7.9], [0, 17, -10]],
  ],
  maneFlat: [[-0.5, 0, 0.87], [-1, 0, -0.2], [0, 0.2, -1]],
};
// STAND: on all four legs, as the flat drawing's side figure (av-side, read off art.tsx with z = gx - 32): the barrel
// level, the neck up and the head forward, the legs straight under it, the tail streaming behind.
const STAND: Pose = {
  c: [0, 19.4, -2.5],
  tilt: Math.PI / 2,
  neck: [0, 25, 7.5],
  head: [0, 33.5, 12],
  shoulder: [-3.8, 21.2, 8.2],
  hip: [-5.2, 19.6, -11.8],
  fore: [3.4, 8.2],
  hind: [3.4, -11.8],
  foreBend: 1,
  hindBend: -1,
  foreOut: 0,
  hindOut: 0,
  foreHoof: 0,
  hindHoof: 0,
  headScale: 0.85,
  tail: [
    [0, 24, -16.5],
    [0, 23.5, -20.5],
    [0, 20, -23.5],
    [0, 15, -24.5],
    [0, 10.5, -23.5],
    [0, 7, -21.5],
  ],
  tailFlat: [1, 0, 0],
  mane: [
    [[-3, 37, 7], [-5.4, 33, 6], [-6.2, 29, 4.5], [-6.6, 25.5, 3], [-6.4, 22.5, 2]],
    [[-1, 37.5, 5], [-2.4, 33, 3.6], [-3, 29, 2.4], [-3, 27.2, 0], [-2.6, 26.8, -2.5]],
    [[1.5, 37, 5.5], [3.6, 33, 4.6], [4.6, 29, 3.4], [4.8, 26, 2], [4.6, 23.5, 1]],
  ],
  maneFlat: [[-1, 0.1, 0], [-0.6, 0.8, -0.2], [1, 0.2, -0.1]],
};
// REAR: up on its hind legs to dance, facing us (av-stance): the body upright and risen 8.5, the hind legs under it,
// the forelegs free to go up.
const REAR: Pose = {
  c: [0, 25, 0],
  tilt: 0.12,
  neck: [0, 36.5, -1.5],
  head: [0, 40.5, 1.5],
  shoulder: [-4.6, 30.5, 6],
  hip: [-6.8, 16.5, -1],
  fore: [13, 6.5],
  hind: [3.4, 1.5],
  foreBend: 1,
  hindBend: -1,
  foreOut: 0,
  hindOut: 0.04,
  foreHoof: 0,
  hindHoof: 0,
  headScale: 1,
  tail: [
    [0, 12, -8],
    [6, 4.5, -10],
    [13, 2.4, -8.5],
    [19.5, 2.8, -4],
    [24.5, 6, -1],
    [25.5, 12, 0],
    [23, 17, 0.5],
    [19.5, 19, 0.5],
  ],
  tailFlat: [0, 0, 1],
  // Its mane hangs as it does sitting (the same places on its body: see the frames below).
  mane: SIT.mane,
  maneFlat: SIT.maneFlat,
};
// NAP: lying with its legs folded under it (av-nap): the body low and level, the forelegs folded forward under its
// chin with the hooves in front, the hind legs tucked under it, the head resting on its forelegs, the tail curled round
// its near side (+x: it lies turned to its right, config.turn.nap) with the tip by its hind hoof.
const NAP: Pose = {
  c: [0, 8.6, -6],
  tilt: Math.PI / 2,
  neck: [0, 12.5, 5],
  head: [0, 9, 11],
  shoulder: [-4, 10.5, 6.5],
  hip: [-6.8, 10, -13.5],
  fore: [1.8, 19],
  hind: [3.2, -4.5],
  foreBend: -1,
  hindBend: -1,
  foreOut: 0.05,
  hindOut: 0.15,
  foreHoof: -1.45,
  hindHoof: 0,
  headScale: 0.8,
  tail: [
    [0, 13, -20],
    [4.5, 8.5, -26],
    [9, 2.8, -24.5],
    [11, 1.9, -18],
    [11.4, 2.2, -11.5],
    [11, 5.2, -7.6],
    [10.8, 8.6, -9.6],
    [10.8, 8.4, -13],
  ],
  tailFlat: [1, 0.15, 0],
  mane: [
    [[1.5, 21.5, 6], [4, 19, 3], [5.4, 17, -0.5], [6, 15.8, -4], [5.8, 15.2, -7.5]],
    [[0, 21.8, 5], [1.4, 19.6, 1.5], [1.8, 18, -2], [2, 17.4, -5.5], [1.8, 17, -9]],
    [[-1.5, 21, 5], [-3, 18.6, 1.5], [-4, 17, -2], [-4.4, 16.4, -5.5], [-4.2, 16, -8.5]],
  ],
  maneFlat: [[0.7, 0.8, 0], [0.2, 1, 0], [-0.4, 1, 0]],
};
const POSES = [SIT, STAND, REAR, NAP];
/** Where the mane's base runs along its upper back in each pose (from, to: along its spine, in the torso's frame):
 *  down to the middle of its back sitting (its neck is short and its locks fall down its back), to the withers
 *  standing and lying. */
const BACK_MANE: [number, number][] = [
  [-2, 13],
  [6, 14],
  [-2, 13],
  [1, 14],
];
/** It lies turned to its right, so its body shows behind its head, which turns back to the viewer. */
const NAP_TURN = -1.3;
/** How far it turns to stroll: nearly side on, as the flat drawing's side figure. */
const WALK_TURN = 1.3;

// The locks of mane falling from its crown behind its head: one down the left side of its head past its cheek (the
// flat drawing's back mane), two down the back of its head; in the head's own frame.
// Each lock's broad side faces `flat` (or out from the head's middle): the first hangs behind the left edge of its
// face, broad to the front, as the flat drawing shows it past its cheek; the second lies along the side of its head.
const HEAD_LOCKS: { pts: V3[]; w: number; t: number; v0: number; flat?: V3 }[] = [
  { pts: [[-4, 9.5, 1.5], [-9.4, 8.6, -0.8], [-12.8, 3.5, -1.6], [-14, -3.5, -1.2], [-13.6, -10, 0], [-12.2, -14.6, 0.8]], w: 4.2, t: 1.4, v0: 0, flat: [-0.45, 0.15, 0.88] },
  { pts: [[-3, 10, -3], [-8.5, 8, -6.5], [-11.6, 1.5, -6.5], [-12, -6, -5], [-11, -12.5, -3]], w: 3.8, t: 1.4, v0: 0.4, flat: [-1, 0.1, -0.15] },
  { pts: [[-1, 9.5, -5], [-3.4, 7.5, -10], [-4.6, 0, -12.2], [-4.8, -7, -11.2], [-4.4, -12.5, -9]], w: 4.4, t: 1.4, v0: 0.1 },
  { pts: [[1.5, 9.5, -5], [4, 7.5, -9.8], [5, 1, -11.8], [5, -5, -11.4], [4.6, -9.5, -9.8]], w: 4, t: 1.3, v0: 0.22 },
  // The crest down the middle of the back of its head, from between its ears.
  { pts: [[0, 10.5, 0.5], [0, 12.6, -4.6], [0, 8.8, -10.4], [0, 1, -12.8], [0, -6.5, -11.8]], w: 4.6, t: 1.4, v0: 0.33 },
];

/* ---------------- motion, from its life.css and ../gaits/quadruped.css ---------------- */

const CSS_OUT = bezier(0, 0, 0.58, 1); // CSS's ease-out (ease-in is motion.ts's IN)
// One step of a foreleg (un-prance, --quad-swing 20deg, --quad-lift 1.6px): planted ahead, pushed back as the body
// passes over it, then the knee lifted high and forward (un-knee folding the lower leg under it), and planted again.
const PRANCE: Key[] = [[0, -20, LIN], [0.5, 20, IN], [0.74, -30, CSS_OUT], [1, -20]];
const PRANCE_LIFT: Key[] = [[0, 0, LIN], [0.5, 0, IN], [0.74, 1.6, CSS_OUT], [1, 0]];
const KNEE: Key[] = [[0, 0], [0.5, 0], [0.62, 62], [0.74, 78], [0.9, 14], [1, 0]];
// One step of a hind leg (quad-trot, --quad-swing-back 18deg), the hoof flicking up behind (un-hock).
const TROT: Key[] = [[0, -18, LIN], [0.5, 18, IN], [0.75, 0, CSS_OUT], [1, -18]];
const TROT_LIFT: Key[] = [[0, 0, LIN], [0.5, 0, IN], [0.75, 1.6, CSS_OUT], [1, 0]];
const HOCK: Key[] = [[0, 0], [0.5, 0], [0.66, 46], [0.88, 8], [1, 0]];
// The body dipping as the legs spread (quad-bob, --quad-bob 1.1px), the head nodding (quad-nod, --quad-nod 3deg), the
// tail swinging (quad-tail, --quad-tail-sway 7deg) and the mane bouncing (un-bounce), each once a half step.
const BOB: Key[] = [[0, 1.1, CSS_OUT], [0.25, 0, IN], [0.5, 1.1, CSS_OUT], [0.75, 0, IN], [1, 1.1]];
const NOD: Key[] = [[0, 3], [0.25, -1.5], [0.5, 3], [0.75, -1.5], [1, 3]];
const TAIL_SWING: Key[] = [[0, -7], [0.5, 7], [1, -7]];
const MANE_BOUNCE: Key[] = [[0, -4], [0.25, 3.5], [0.5, -4], [0.75, 3.5], [1, -4]];
// Its forelegs raised (degrees out from hanging down), from its life.css: waving beside its cheek (un-wave), cheering
// in the jump (un-cheer), the wake-up stretch (un-stretch), and the right one up in the dance (quad-dance-paw).
const WAVE: Key[] = [[0, 0], [0.16, 146], [0.28, 128], [0.4, 146], [0.52, 128], [0.64, 146], [0.8, 138], [1, 0]];
const CHEER: Key[] = [[0, 0], [0.3, 150], [0.72, 150], [1, 0]];
const STRETCH: Key[] = [[0, 0], [0.35, 132], [0.65, 132], [1, 0]];
const STRETCHING: Key[] = [[0, 0], [0.35, 1], [0.65, 1], [1, 0]];
const DANCE_RIGHT: Key[] = [
  [0, 0],
  [0.08, 120],
  ...[0.125, 0.25, 0.375, 0.5, 0.625, 0.75].map((at) => [at, 112] as Key),
  ...[0.1875, 0.3125, 0.4375, 0.5625, 0.6875].map((at) => [at, 138] as Key),
  [0.82, 150],
  [0.92, 150],
  [1, 0],
].sort((a, b) => a[0] - b[0]) as Key[];
// Its tail swaying while it sits (un-sway, 5.6 s), lashing when cross (un-lash); its head tossed at the huff (un-toss)
// with the mane flung after it (un-fling) and a snort (un-snort); the mane stirring when an ear flicks (un-mane);
// dozing on its feet, its head sinking and jerking up (quad-doze, 3.6 s).
const TAIL_SWAY: Key[] = [[0, 0], [0.5, -4], [1, 0]];
const LASH: Key[] = [[0, 0], [0.06, -12], [0.11, 6], [0.17, -12], [0.24, 0], [1, 0]];
const TOSS: Key[] = [[0, 0], [0.4, 0], [0.52, -8], [0.62, 3], [0.72, 0], [1, 0]];
const FLING: Key[] = [[0, 0], [0.42, 0], [0.55, 9], [0.66, -4], [0.8, 0], [1, 0]];
const SNORT_SHOW: Key[] = [[0, 0], [0.55, 0], [0.6, 1], [0.84, 0], [1, 0]];
const SNORT_GROW: Key[] = [[0, 0.4], [0.55, 0.4], [0.6, 1], [0.84, 1.35], [1, 1.35]];
const SNORT_DROP: Key[] = [[0, 0], [0.6, 0], [0.84, 1.6], [1, 1.6]];
const MANE_STIR: Key[] = [[0, 0], [0.3, -5], [0.65, 3], [1, 0]];
const DOZE: Key[] = [[0, 8], [0.7, 13], [0.8, 3], [1, 8]];
// Magic off the horn on a hop, a jump and through the dance: a glow (un-aura), a glint (un-glint) and three sparkles
// (av-sparkle), each a scale, a turn (degrees) and a show.
const AURA_SHOW: Key[] = [[0, 0], [0.3, 1], [1, 0]];
const AURA_GROW: Key[] = [[0, 0.6], [0.3, 1.05], [1, 1.2]];
const GLINT_SHOW: Key[] = [[0, 0], [0.3, 1], [1, 0]];
const GLINT_GROW: Key[] = [[0, 0.2], [0.3, 1], [1, 0.3]];
const GLINT_TURN: Key[] = [[0, 0], [0.3, 45], [1, 90]];
const SPARK_SHOW: Key[] = [[0, 0], [0.35, 1], [1, 0]];
const SPARK_GROW: Key[] = [[0, 0], [0.35, 1.15], [1, 0]];
const SPARK_TURN: Key[] = [[0, 0], [0.35, 45], [1, 90]];

/* ---------------- the face, drawn as the flat unicorn's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 17, y: 14.6, w: 30, h: 23.4, px: 16 };
const P2 = (d: string) => new Path2D(d);
const HAPPY_P = P2(`${HAPPY}${mirror(HAPPY)}`);
const SHUT_P = P2(`${SHUT}${mirror(SHUT)}`);
const GLARE_EYE_P = [P2(GLARE_EYE), P2(mirror(GLARE_EYE))];
const GLARE_BROW_P = [P2(GLARE_BROW), P2(mirror(GLARE_BROW))];
const GLARE_RIM_P = P2(`${GLARE_RIM}${mirror(GLARE_RIM)}`);
const NOSTRILS_P = P2(`${NOSTRIL}${mirror(NOSTRIL)}`);
const SMILE_P = P2(SMILE);
const GRIN_P = P2(GRIN);
const TONGUE_P = P2(TONGUE);
const FROWN_P = P2(FROWN);

function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  const s = FACE.px;
  const u = UNI;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -FACE.x * s, -FACE.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  /** An elliptical radial gradient fill: stops from the middle out, over an ellipse at (x, y). */
  const blob = (x: number, y: number, rx: number, ry: number, stops: [number, string][], alpha = 1) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, c] of stops) g.addColorStop(at, c);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const iris = (cx: number, cy: number, rx: number, ry: number) => {
    // The flat drawing's iris gradient (cx 0.42, cy 0.34, r 0.75 of the eye's box).
    const x = cx - 0.16 * rx;
    const y = cy - 0.32 * ry;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 1.5 * Math.max(rx, ry));
    g.addColorStop(0, u.irisLight);
    g.addColorStop(0.55, C.marigold);
    g.addColorStop(1, u.irisDeep);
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

  // A soft light on the muzzle's brow, and its nostrils.
  blob(29.4, 28.6, 2.6, 0.85, [[0, 'rgb(255 255 255 / 0.7)'], [0.6, 'rgb(255 255 255 / 0.45)'], [1, 'rgb(255 255 255 / 0)']]);
  ctx.strokeStyle = u.nostril;
  ctx.lineWidth = 1.15;
  ctx.stroke(NOSTRILS_P);

  if (f.eyes === 'glare') {
    // Cross: each eye cut flat by a lid slanting down to the nose, a heavy brow pressing on it.
    [26.2, 37.8].forEach((cx, i) =>
      squash(cx, 23, () => {
        ctx.fillStyle = iris(cx, 23, 4, 3.2);
        ctx.fill(GLARE_EYE_P[i]);
        ctx.save();
        ctx.clip(GLARE_EYE_P[i]);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse(cx + f.px * 0.5, 23.6 + f.py * 0.3, 1.25, 2.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc(i ? 36.8 : 27.2, 24.3, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }),
    );
    for (const b of GLARE_BROW_P) {
      ctx.fillStyle = u.brow;
      ctx.fill(b);
    }
    ctx.strokeStyle = u.browRim;
    ctx.lineWidth = 0.55;
    ctx.stroke(GLARE_RIM_P);
  } else if (f.eyes === 'open') {
    unicornEyes.forEach((e, i) => {
      const out = i ? 1 : -1; // the outer corner's side
      squash(e.cx, e.cy + e.ry * 0.3, () => {
        // A warm glow around each eye.
        blob(e.cx, e.cy, e.rx + 1.5, e.ry + 1.4, [[0, 'rgb(242 176 53 / 0.3)'], [0.6, 'rgb(242 176 53 / 0.3)'], [1, 'rgb(242 176 53 / 0)']]);
        const ring = new Path2D();
        ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = iris(e.cx, e.cy, e.rx, e.ry);
        ctx.fill(ring);
        ctx.save();
        ctx.clip(ring);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse(e.cx + f.px, e.cy + f.py, e.pupil!.rx, e.pupil!.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        // The top of the iris shaded under the lid.
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = u.maneDeep;
        ctx.beginPath();
        ctx.ellipse(e.cx, e.cy - e.ry * 1.05, e.rx * 1.2, e.ry * 0.6, 0, 0, Math.PI * 2);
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
        // A lid line and lashes flicking out at the outer corner.
        const inner = e.cx - out * e.rx * 0.96;
        const outer = e.cx + out * e.rx * 1.02;
        ctx.strokeStyle = u.lash;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(inner, e.cy - 1.1);
        ctx.quadraticCurveTo(e.cx, e.cy - e.ry * 2 + 1.1, outer, e.cy - 1.1);
        ctx.stroke();
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(outer - out * 0.2, e.cy - 1.3);
        ctx.lineTo(outer + out * 1.7, e.cy - 2.3);
        ctx.moveTo(e.cx + out * e.rx * 0.8, e.cy - e.ry * 0.66);
        ctx.lineTo(e.cx + out * e.rx * 1.16, e.cy - e.ry * 1.06);
        ctx.stroke();
      });
    });
  } else {
    ctx.strokeStyle = u.lash;
    ctx.lineWidth = f.eyes === 'happy' ? 1.5 : 1.3;
    ctx.stroke(f.eyes === 'happy' ? HAPPY_P : SHUT_P);
  }

  // Rosy cheeks.
  for (const cx of [21.4, 42.6]) blob(cx, 27.6, 2.8 * f.swell, 1.7 * f.swell, [[0, u.blush], [1, 'rgb(255 143 177 / 0)']], Math.min(1, f.blush * 1.05));

  // Its mouth: a smile, an open grin with its tongue (wider and deeper as it yawns on waking), or a frown.
  if (f.mouth === 'grin') {
    const yawn = f.eyes === 'shut';
    ctx.save();
    if (yawn) {
      ctx.translate(32, 33.4);
      ctx.scale(1.25, 1.45);
      ctx.translate(-32, -33.4);
    }
    ctx.fillStyle = u.mouth;
    ctx.fill(GRIN_P);
    ctx.fillStyle = u.tongue;
    ctx.fill(TONGUE_P);
    ctx.restore();
  } else {
    ctx.strokeStyle = u.line;
    ctx.lineWidth = f.mouth === 'frown' ? 0.9 : 0.85;
    ctx.stroke(f.mouth === 'frown' ? FROWN_P : SMILE_P);
  }
}

/** The mane over its brow as the flat drawing paints it (navy, lighter to the upper left, violet and lilac streaks),
 *  laid on the forelock and tuft from the front. */
const MANE_BOX = { x: 18, y: 8.5, w: 26, h: 10, px: 20 };
function drawMane(ctx: CanvasRenderingContext2D) {
  const s = MANE_BOX.px;
  const u = UNI;
  ctx.setTransform(s, 0, 0, s, -MANE_BOX.x * s, -MANE_BOX.y * s);
  ctx.fillStyle = u.maneDeep;
  ctx.fillRect(MANE_BOX.x, MANE_BOX.y, MANE_BOX.w, MANE_BOX.h);
  const g = ctx.createRadialGradient(23.5, 11, 0, 23.5, 11, 15);
  g.addColorStop(0, u.maneLight);
  g.addColorStop(0.5, u.mane);
  g.addColorStop(1, u.maneDeep);
  ctx.fillStyle = g;
  ctx.fill(P2(FORELOCK));
  ctx.fill(P2(TUFT));
  ctx.lineCap = 'round';
  ctx.strokeStyle = u.violet;
  ctx.lineWidth = 0.9;
  ctx.stroke(P2(FORELOCK_VIOLET));
  ctx.lineWidth = 0.75;
  ctx.stroke(P2(TUFT_VIOLET));
  ctx.strokeStyle = u.lilac;
  ctx.stroke(P2(FORELOCK_LILAC));
}

/** A lock's colour across its width (navy, with a violet and a lilac streak running along it), wrapped round it. */
function drawHair(ctx: CanvasRenderingContext2D) {
  const h = ctx.canvas.height;
  const u = UNI;
  ctx.fillStyle = u.mane;
  ctx.fillRect(0, 0, ctx.canvas.width, h);
  const band = (at: number, w: number, c: string) => {
    const g = ctx.createLinearGradient(0, (at - w) * h, 0, (at + w) * h);
    g.addColorStop(0, 'rgb(0 0 0 / 0)');
    g.addColorStop(0.3, c);
    g.addColorStop(0.7, c);
    g.addColorStop(1, 'rgb(0 0 0 / 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, (at - w) * h, ctx.canvas.width, 2 * w * h);
  };
  // A sheen of lighter navy on the side it shows, the streaks on it.
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, u.mane);
  g.addColorStop(0.25, u.maneLight);
  g.addColorStop(0.5, u.mane);
  g.addColorStop(0.75, u.maneDeep);
  g.addColorStop(1, u.mane);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ctx.canvas.width, h);
  band(0.16, 0.035, u.violet);
  band(0.32, 0.022, u.lilac);
  band(0.66, 0.03, u.violet);
}

/** A sparkle, a glow or a snort as the flat drawing draws them, for the sprites that show its magic and its huff. */
function sprite(draw: (ctx: CanvasRenderingContext2D) => void, w = 64, h = 64) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/* ---------------- building blocks ---------------- */

/** A smoothed outline through [radius, height] pairs (bottom to top). */
function outline(pts: [number, number][], n = 32) {
  const curve = new SplineCurve(pts.map(([r, y]) => new Vector2(r, y)));
  return curve.getPoints(n).map((p) => new Vector2(Math.max(0.01, p.x), p.y));
}
/** A lathe's profile from [radius, height] pairs (bottom to top), smoothed. */
function lathe(pts: [number, number][], n = 32, segments = 28) {
  return new LatheGeometry(outline(pts, n), segments);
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

/**
 * A raised shape over one of the flat drawing's outlines, laid on the skull (the forelock and the tuft): a height
 * field over the outline, rounded off at its edges and sunk a little into the skull there, so seen from the front it
 * is the flat shape itself. Its texture is laid on from the front (the grid's own coordinates, in MANE_BOX).
 */
function relief(d: string, height: number, round: number, sink: number, step = 0.3) {
  const ring = trace(d, 16);
  const path = new Path2D(d);
  const ctx = document.createElement('canvas').getContext('2d')!;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of ring) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  x0 -= 0.7;
  y0 -= 0.7;
  const nx = Math.ceil((x1 + 0.7 - x0) / step) + 1;
  const ny = Math.ceil((y1 + 0.7 - y0) / step) + 1;
  const pos: number[] = [];
  const uv: number[] = [];
  const inside: boolean[] = [];
  const n = new Vector3();
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const gx = x0 + i * step;
      const gy = y0 + j * step;
      const ins = ctx.isPointInPath(path, gx, gy);
      let dist = Infinity;
      for (let k = 0; k < ring.length; k++) {
        const a = ring[k];
        const b = ring[(k + 1) % ring.length];
        const abx = b.x - a.x;
        const aby = b.y - a.y;
        const t = clamp01(((gx - a.x) * abx + (gy - a.y) * aby) / (abx * abx + aby * aby || 1));
        dist = Math.min(dist, Math.hypot(gx - a.x - abx * t, gy - a.y - aby * t));
      }
      const h = (ins ? height * Math.sqrt(1 - (1 - Math.min(1, dist / round)) ** 2) : -dist) - sink;
      // On the skull at this point of the front (or its outline, past it), lifted along its normal.
      let x = faceX(gx);
      let y = faceY(gy);
      const ry = y > 0 ? SKULL.up : SKULL.down;
      const rx = SKULL.x * (1 - SKULL.jaw * Math.max(0, -y / ry) ** 2);
      const e = Math.hypot(x / rx, y / ry);
      if (e > 0.999) {
        x *= 0.999 / e;
        y *= 0.999 / e;
      }
      const z = skullZ(x, y);
      n.set(x / (rx * rx), y / (ry * ry), z / (SKULL.z * SKULL.z)).normalize();
      pos.push(x + n.x * h, y + n.y * h, z + n.z * h);
      uv.push((gx - MANE_BOX.x) / MANE_BOX.w, 1 - (gy - MANE_BOX.y) / MANE_BOX.h);
      inside.push(ins);
    }
  }
  const index: number[] = [];
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      const b = a + 1;
      const c = a + nx;
      const d2 = c + 1;
      if (!(inside[a] || inside[b] || inside[c] || inside[d2])) continue;
      index.push(a, c, b, b, c, d2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/**
 * A lock of hair (or the tail): a tapered tube along a smooth curve, flattened against what it lies on (wide across,
 * thin along `hint`, the way out from it). `set` lays it along new points; the tube is rebuilt in place.
 */
class Lock {
  readonly geo = new BufferGeometry();
  private readonly pos: Float32Array;
  private readonly curve = new CatmullRomCurve3([], false, 'centripetal');
  private readonly P = new Vector3();
  private readonly T = new Vector3();
  private readonly N = new Vector3();
  private readonly S = new Vector3();
  constructor(
    private readonly n: number,
    private readonly m: number,
    private readonly width: (u: number) => number,
    private readonly thick: (u: number) => number,
    v0 = 0,
  ) {
    const count = (n + 1) * (m + 1);
    this.pos = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const index: number[] = [];
    for (let i = 0; i <= n; i++) for (let k = 0; k <= m; k++) uv.set([i / n, v0 + k / m], (i * (m + 1) + k) * 2);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < m; k++) {
        const a = i * (m + 1) + k;
        const b = a + 1;
        const c = a + m + 1;
        index.push(a, b, c, b, c + 1, c);
      }
    }
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3));
    this.geo.setAttribute('uv', new BufferAttribute(uv, 2));
    this.geo.setIndex(index);
  }
  set(points: Vector3[], hint: (p: Vector3, out: Vector3) => Vector3) {
    const { n, m, P, T, N, S, pos } = this;
    this.curve.points = points;
    this.curve.updateArcLengths();
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      this.curve.getPointAt(u, P);
      this.curve.getTangentAt(u, T);
      hint(P, N);
      N.addScaledVector(T, -N.dot(T));
      if (N.lengthSq() < 1e-6) N.set(T.y, -T.x, 0);
      N.normalize();
      S.crossVectors(N, T).normalize();
      const w = this.width(u);
      const t = this.thick(u);
      for (let k = 0; k <= m; k++) {
        const phi = (k / m) * Math.PI * 2;
        const cw = Math.cos(phi) * w;
        const st = Math.sin(phi) * t;
        const o = (i * (m + 1) + k) * 3;
        pos[o] = P.x + S.x * cw + N.x * st;
        pos[o + 1] = P.y + S.y * cw + N.y * st;
        pos[o + 2] = P.z + S.z * cw + N.z * st;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
    const nr = this.geo.attributes.normal;
    for (let i = 0; i <= n; i++) {
      const a = i * (m + 1);
      const b = a + m;
      N.set(nr.getX(a) + nr.getX(b), nr.getY(a) + nr.getY(b), nr.getZ(a) + nr.getZ(b)).normalize();
      nr.setXYZ(a, N.x, N.y, N.z);
      nr.setXYZ(b, N.x, N.y, N.z);
    }
    nr.needsUpdate = true;
  }
}
/** A lock's width along it: full a little way from its root, tapering to a point. */
const taper = (w: number, tip = 0.08) => (u: number) => w * (u < 0.2 ? lerp(0.35, 1, Math.sqrt(u / 0.2)) : lerp(1, tip, ((u - 0.2) / 0.8) ** 1.3));

/**
 * The pale coat (and muzzle): a soft lilac shade gathers on the edges turned away from the light, as the flat drawing
 * strokes its outline in lilac at the lower right, so the white figure holds its shape on a light desktop.
 */
function edged<M extends MeshPhysicalMaterial>(m: M, tint: string, strength: number) {
  const c = new Color(tint);
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uEdgeTint = { value: c };
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform vec3 uEdgeTint;\nvoid main() {').replace(
      '#include <opaque_fragment>',
      `{
        float rim = 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 );
        float away = clamp( 0.5 + 0.8 * dot( normal, normalize( vec3( 0.62, -0.66, -0.25 ) ) ), 0.0, 1.0 );
        float edge = smoothstep( 0.3, 0.95, rim ) * away * ${strength.toFixed(3)};
        outgoingLight *= mix( vec3( 1.0 ), uEdgeTint, edge );
      }
      #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => `unicorn-edge-${tint}-${strength}`;
  return m;
}

/** A layer of mane along the back of the neck's column (a sector of its lathe, lifted), its streaks along the neck. */
function crestGeometry(profile: Vector2[]) {
  const mid = Math.PI + 0.36; // the lathe's angle at its crest, turned a little to its left
  const half = 1.5;
  const cols = 30;
  const rows = profile.filter((q) => q.y > -0.02 && q.y < 1.0);
  const pos: number[] = [];
  const uv: number[] = [];
  for (const q of rows) {
    const end = Math.min(clamp01((q.y + 0.02) / 0.16), clamp01((1 - q.y) / 0.16));
    for (let c = 0; c <= cols; c++) {
      const a = (c / cols) * 2 - 1; // across, -1..1
      const edge = clamp01((1 - Math.abs(a)) / 0.4);
      const m = Math.min(edge, end);
      const lift = lerp(-0.45, 1.05, m * m * (3 - 2 * m));
      const phi = mid + a * half;
      const r = q.x + lift;
      pos.push(r * Math.sin(phi), q.y, r * Math.cos(phi));
      uv.push(q.y * 1.4, 0.5 + a * 0.75);
    }
  }
  const index: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let c = 0; c < cols; c++) {
      const a = i * (cols + 1) + c;
      const b = a + cols + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The mane's base along its upper back: a band of the barrel's lathe round its back (a little to its left), lifted
 *  off it and sunk into it at its edges and ends, narrowing down its back to a rounded point as the locks over it do;
 *  `set` lays it between two points along the spine. */
class BackMane {
  readonly geo = new BufferGeometry();
  private readonly pos: Float32Array;
  private readonly rows = 28;
  private readonly cols = 30;
  constructor(private readonly profile: Vector2[]) {
    const { rows, cols } = this;
    this.pos = new Float32Array((rows + 1) * (cols + 1) * 3);
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= rows; i++) for (let c = 0; c <= cols; c++) uv.push((i / rows) * 2.4, 0.5 + ((c / cols) * 2 - 1) * 0.75);
    for (let i = 0; i < rows; i++) {
      for (let c = 0; c < cols; c++) {
        const a = i * (cols + 1) + c;
        const b = a + cols + 1;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3));
    this.geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    this.geo.setIndex(index);
  }
  private radius(y: number) {
    const pr = this.profile;
    for (let i = 1; i < pr.length; i++) {
      if (pr[i].y >= y) return pr[i - 1].x + ((pr[i].x - pr[i - 1].x) * (y - pr[i - 1].y)) / (pr[i].y - pr[i - 1].y || 1);
    }
    return 0.01;
  }
  set(from: number, to: number) {
    const { rows, cols, pos } = this;
    const mid = Math.PI + 0.15;
    const half = 1.05;
    for (let i = 0; i <= rows; i++) {
      const u = i / rows;
      const y = lerp(from, to, u);
      const R = this.radius(y);
      const end = Math.min(clamp01(u / 0.1), clamp01((1 - u) / 0.18));
      const v = clamp01(u / 0.7);
      const wide = half * (0.2 + 0.8 * Math.sqrt(v * (2 - v)));
      for (let c = 0; c <= cols; c++) {
        const a = (c / cols) * 2 - 1;
        const m = Math.min(clamp01((1 - Math.abs(a)) / 0.65), end);
        const r = R + lerp(-0.45, 0.95, m * m * (3 - 2 * m));
        const phi = mid + a * wide;
        const o = (i * (cols + 1) + c) * 3;
        pos[o] = r * Math.sin(phi);
        pos[o + 1] = y;
        pos[o + 2] = r * Math.cos(phi);
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

/**
 * A cap of mane over the back of the skull, from between its ears down to its nape, reaching further round its left
 * side (where the mane falls past its cheek) than its right; lifted off the skull, sunk into it at its edges. Its
 * streaks run down from its crown.
 */
function capGeometry() {
  const g = new SphereGeometry(1, 72, 54);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  const mask: number[] = [];
  const s3 = (x: number) => {
    const t = clamp01(x);
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < p.count; i++) {
    const ux = p.getX(i);
    const uy = p.getY(i);
    const uz = p.getZ(i);
    const left = s3((0.2 - ux) / 1.0);
    const edgeZ = lerp(-0.45, 0.1, left) + 0.5 * s3((uy - 0.55) / 0.4);
    const m = s3((edgeZ - uz) / 0.45) * s3((uy + 0.8) / 0.35);
    mask.push(m);
    const low = Math.max(0, -uy);
    const rx = SKULL.x * (1 - SKULL.jaw * low * low);
    const ry = uy > 0 ? SKULL.up : SKULL.down;
    const x = ux * rx;
    const y = uy * ry;
    const z = uz * SKULL.z;
    const n = new Vector3(x / (rx * rx), y / (ry * ry), z / (SKULL.z * SKULL.z)).normalize();
    const h = lerp(-0.5, 1.0, m);
    p.setXYZ(i, x + n.x * h, y + n.y * h, z + n.z * h);
    uv.setXY(i, (1 - uy) * 1.1, 0.5 + ux * 1.2);
  }
  const src = g.index!;
  const index: number[] = [];
  for (let i = 0; i < src.count; i += 3) {
    const a = src.getX(i);
    const b = src.getX(i + 1);
    const c = src.getX(i + 2);
    if (mask[a] > 0.01 || mask[b] > 0.01 || mask[c] > 0.01) index.push(a, b, c);
  }
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/* ---------------- the model ---------------- */

function buildUnicorn(faceTexture: Texture, maneTexture: Texture, hairTexture: Texture) {
  const unit = new SphereGeometry(1, 36, 24);
  const pearl = (color: string) =>
    edged(
      new MeshPhysicalMaterial({
        color,
        roughness: 0.58,
        sheen: 0.6,
        sheenRoughness: 0.45,
        sheenColor: '#ffc9e4',
        iridescence: 0.35,
        iridescenceIOR: 1.35,
        iridescenceThicknessRange: [220, 460],
        clearcoat: 0.15,
        clearcoatRoughness: 0.5,
      }),
      '#9d8fd0',
      0.62,
    );
  const coat = pearl('#fbf8ff');
  // The legs' coat: the same, tinted per vertex, so a far leg can darken (as the flat drawing's) below its haunch or
  // shoulder while it stays the barrel's own white where it melts into it.
  const legCoat = pearl('#fbf8ff');
  legCoat.vertexColors = true;
  const far = new Color('#ddd3ee');
  const farTint: [number, number, number] = [far.r / coat.color.r, far.g / coat.color.g, far.b / coat.color.b];
  const muzzle = edged(new MeshPhysicalMaterial({ color: '#e7dbfa', roughness: 0.55, sheen: 0.5, sheenColor: '#ffffff', sheenRoughness: 0.5 }), '#b7a1e6', 0.6);
  const earInner = new MeshStandardMaterial({ color: '#f7b4c9', roughness: 0.7 });
  const hoof = new MeshPhysicalMaterial({ color: UNI.hoof, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  const hoofFar = new MeshPhysicalMaterial({ color: UNI.farHoof, roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const sole = new MeshStandardMaterial({ color: UNI.hoofDeep, roughness: 0.6 });
  const horn = new MeshPhysicalMaterial({
    color: '#f4b53c',
    roughness: 0.24,
    metalness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    emissive: '#a76300',
    emissiveIntensity: 0.32,
    specularColor: '#fff1c2',
  });
  const hair = new MeshPhysicalMaterial({ map: hairTexture, roughness: 0.42, sheen: 0.8, sheenColor: '#8070de', sheenRoughness: 0.35, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const forelockMat = new MeshPhysicalMaterial({ map: maneTexture, roughness: 0.42, sheen: 0.8, sheenColor: '#8070de', sheenRoughness: 0.35, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const decal = new MeshStandardMaterial({
    map: faceTexture,
    transparent: true,
    depthWrite: false,
    roughness: 0.55,
    emissive: '#ffffff',
    emissiveMap: faceTexture,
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

  // The figure; inside it, a turn of its own (none now: the runtime keeps it turned while it stands about), the
  // torso's sway about the ground under it, and the torso.
  const fig = new Group();
  const sway = new Group();
  fig.add(sway);
  const torso = new Group();
  sway.add(torso);

  // The barrel: a rounded lathe along its spine (+y, the rump at -y), its belly toward +z, a little wider than deep.
  // Its scale (it breathes) is laid into its points each frame, with the haunches melted into it (./limb.ts).
  const trunkOutline = outline(
    [
      [0.01, -16.6],
      [3.6, -16.2],
      [5.9, -15],
      [7.4, -13],
      [8.35, -10],
      [8.5, -6],
      [8.1, -1],
      [7.8, 3],
      [7.9, 7],
      [7.8, 10.5],
      [7.1, 13],
      [5.6, 14.9],
      [3, 15.9],
      [0.01, 16.3],
    ],
    48,
  );
  const trunkGeo = new LatheGeometry(trunkOutline, 48);
  const trunk = new Mesh(trunkGeo, coat);
  trunk.frustumCulled = false;
  torso.add(trunk);
  const hips = new HipBlend(trunkGeo, trunkOutline, 4.5);
  const backMane = new BackMane(trunkOutline);
  const backManeMesh = new Mesh(backMane.geo, hair);
  backManeMesh.frustumCulled = false;
  torso.add(backManeMesh);

  // The neck: a tapered column from its base up into the head, laid along wherever the pose puts them.
  const neckOutline = outline([
    [0.01, -0.1],
    [4.6, -0.05],
    [5.3, 0.08],
    [5, 0.5],
    [4.5, 0.85],
    [3.6, 1],
    [0.01, 1.04],
  ]);
  const neck = new Mesh(new LatheGeometry(neckOutline, 28), coat);
  torso.add(neck);
  // The mane's base down the crest of its neck (its own -z, a little round to its left where the mane falls), under
  // the locks: a layer of hair over the column, sunk into it along its edges and at its ends.
  neck.add(new Mesh(crestGeometry(neckOutline), hair));

  /* ---- legs ---- */
  // A hoof: wider at the ground, its toe reaching forward a little, a darker sole under it.
  const hoofGeo = lathe(
    [
      [0.01, -HOOF_H],
      [1.9, -HOOF_H],
      [2.3, -HOOF_H + 0.4],
      [2.15, -HOOF_H + 1.4],
      [1.8, -0.45],
      [1.55, 0],
      [0.01, 0.25],
    ],
    24,
    28,
  );
  {
    const p = hoofGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      if (z > 0) p.setZ(i, z + (z / 2.3) * 0.8 * clamp01((0.25 - p.getY(i)) / (HOOF_H + 0.25)));
    }
    relight(hoofGeo, 28, 25);
  }
  // Each leg's bones (top, middle, low: the upper leg or haunch, the cannon, the hoof) carry its hoof; its coat is one
  // skin swept down them (a Limb), laid each frame in the torso's frame from where the bones are.
  type Leg = { top: Group; mid: Group; low: Group; limb: Limb; skin: Mesh; bones: [Bone, Bone, Bone]; haunch?: Haunch; hoof: Mesh; side: Side; fore: boolean };
  const leg = (fore: boolean, side: Side): Leg => {
    const top = new Group();
    const mid = new Group();
    const low = new Group();
    mid.position.y = fore ? -FORE.U : -HIND.A;
    low.position.y = fore ? -FORE.K : -HIND.B;
    const limb = fore
      ? new Limb(FORE_RINGS, [-FORE.U, -FORE.U - FORE.K], [1.6, 0.8])
      : new Limb(hindRings(side), [-HIND.A, -HIND.A - HIND.B], [1.3, 0.8]);
    const skin = new Mesh(limb.geo, legCoat);
    skin.frustumCulled = false;
    torso.add(skin);
    const h = new Mesh(hoofGeo, hoof);
    low.add(h, ball(sole, 0, -HOOF_H - 0.02, 0.35, 1.85, 0.22, 2.1));
    top.add(mid);
    mid.add(low);
    torso.add(top);
    const bones = [0, 1, 2].map(() => ({ m: new Matrix4(), q: new Quaternion() })) as [Bone, Bone, Bone];
    const haunch = fore
      ? undefined
      : { limb, m: bones[0].m, inv: new Matrix4(), q: bones[0].q, c: new Vector3(side * HAUNCH.out, HAUNCH.y, HAUNCH.z), rx: HAUNCH.rx, up: HAUNCH.up, down: HAUNCH.down, rz: HAUNCH.rz };
    return { top, mid, low, limb, skin, bones, haunch, hoof: h, side, fore };
  };
  const legs = [leg(true, -1), leg(true, 1), leg(false, -1), leg(false, 1)];

  /* ---- the tail ---- */
  const tailGroup = new Group();
  torso.add(tailGroup);
  const tailLock = new Lock(40, 14, (u) => (u < 0.1 ? lerp(1.9, 2.8, u / 0.1) : u < 0.55 ? lerp(2.8, 3.3, (u - 0.1) / 0.45) : lerp(3.3, 0.25, ((u - 0.55) / 0.45) ** 1.2)), (u) => lerp(2.1, 0.25, u ** 1.1), 0.04);
  const tailWisp = new Lock(28, 10, (u) => (u < 0.2 ? lerp(0.6, 1.6, u / 0.2) : lerp(1.6, 0.15, (u - 0.2) / 0.8)), (u) => lerp(1.1, 0.15, u), 0.3);
  const tailMesh = new Mesh(tailLock.geo, hair);
  const wispMesh = new Mesh(tailWisp.geo, hair);
  tailMesh.frustumCulled = wispMesh.frustumCulled = false;
  tailGroup.add(tailMesh, wispMesh);

  /* ---- the mane down its neck ---- */
  const maneLocks = [0, 1, 2].map((i) => {
    const lock = new Lock(24, 10, taper([4.2, 4, 4][i], 0.2), (u) => lerp([1.4, 1.4, 1.3][i], 0.3, u), [0, 0.12, 0.24][i]);
    const g = new Group();
    const mesh = new Mesh(lock.geo, hair);
    mesh.frustumCulled = false;
    g.add(mesh);
    torso.add(g);
    return { lock, g };
  });

  /* ---- the head ---- */
  const headPivot = new Group();
  torso.add(headPivot);
  const headScale = new Group();
  headPivot.add(headScale);
  const head = new Group(); // placed on its pivot once its face is pressed on (below)
  headScale.add(head);
  const headGeo = new SphereGeometry(1, 56, 40);
  {
    const p = headGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const low = Math.max(0, -y);
      p.setXYZ(i, p.getX(i) * SKULL.x * (1 - SKULL.jaw * low * low), y * (y > 0 ? SKULL.up : SKULL.down), p.getZ(i) * SKULL.z);
    }
    headGeo.computeVertexNormals();
  }
  const skull = new Mesh(headGeo, coat);
  head.add(skull);
  const snout = ball(muzzle, 0, MUZZLE.y, MUZZLE.z, ...MUZZLE.r);
  head.add(snout);

  // Pointed ears on the top corners of the head where the flat drawing has them, cupped, pink inside. Each turns at
  // its root to perk, droop, flick and lie back.
  const earGeo = lathe([
    [0.01, -0.6],
    [2.6, -0.2],
    [3.3, 1.8],
    [3.2, 4.4],
    [2.5, 6.9],
    [1.3, 9.2],
    [0.01, 10.6],
  ]);
  {
    const p = earGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      p.setZ(i, z > 0 ? z * 0.22 : z * 0.55);
    }
    relight(earGeo, 28, 33);
  }
  const ear = (side: Side) => {
    const pivot = new Group();
    pivot.position.set(side * 7.6, 8.4, 2.4);
    const tip = new Group(); // its rest: leaning out as the flat drawing's, the cup turned a little out
    tip.rotation.set(-0.12, side * 0.3, -side * 0.46, 'YXZ');
    pivot.add(tip);
    const outer = new Mesh(earGeo, coat);
    const inner = new Mesh(earGeo, earInner);
    inner.scale.set(0.56, 0.7, 0.4);
    inner.position.set(0, 1.4, 0.6);
    tip.add(outer, inner);
    head.add(pivot);
    return pivot;
  };
  const earL = ear(-1);
  const earR = ear(1);

  // The horn: a gold spiral rising from its brow through the forelock, leaning forward a touch.
  const HORN_H = 10.8;
  const hornGeo = lathe(
    [
      [0.01, -1],
      [2.45, -0.6],
      [2.45, 0],
      [2.1, HORN_H * 0.25],
      [1.6, HORN_H * 0.5],
      [1.05, HORN_H * 0.75],
      [0.5, HORN_H * 0.93],
      [0.01, HORN_H],
    ],
    48,
    40,
  );
  {
    const p = hornGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const y = p.getY(i);
      const t = clamp01(y / HORN_H);
      const ridge = 0.5 + 0.5 * Math.cos(Math.atan2(x, z) - t * Math.PI * 2 * 3.4);
      const k = y < 0 ? 1 : 1 + 0.16 * ridge * ridge * (1 - 0.5 * t) - 0.05;
      p.setX(i, x * k);
      p.setZ(i, z * k);
    }
    relight(hornGeo, 40, 49);
  }
  const hornGroup = new Group();
  hornGroup.position.set(0, faceY(12.6), skullZ(0, faceY(12.6)) - 1.4);
  hornGroup.rotation.x = 0.2;
  hornGroup.add(new Mesh(hornGeo, horn));
  head.add(hornGroup);

  // The mane over its brow: the forelock swept over to its right (our left) and the tuft beside the horn, raised off
  // the skull over the flat drawing's own shapes.
  head.add(new Mesh(relief(FORELOCK, 1.7, 1.4, 0.45), forelockMat));
  head.add(new Mesh(relief(TUFT, 1.3, 1, 0.45), forelockMat));
  // Locks falling from its crown behind its head, each stirring about its root.
  const headLocks = HEAD_LOCKS.map(({ pts, w, t, v0, flat }) => {
    const lock = new Lock(24, 10, taper(w), (u) => lerp(t, 0.3, u), v0);
    const root = new Vector3(...pts[0]);
    const local = pts.map((p) => new Vector3(...p).sub(root));
    const facing = flat && new Vector3(...flat).normalize();
    lock.set(local, (p, out) => (facing ? out.copy(facing) : out.copy(p).add(root).normalize()));
    const g = new Group();
    g.position.copy(root);
    g.add(new Mesh(lock.geo, hair));
    head.add(g);
    return g;
  });

  // The mane's base over the back of its head, from between its ears down to the nape, under the locks.
  head.add(new Mesh(capGeometry(), hair));

  // The face, pressed onto the head and onto the muzzle from the front, as the flat drawing lays it out.
  head.updateMatrixWorld(true);
  const projectorXY = [faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2)] as const;
  const faceSize = (depth: number) => new Vector3(FACE.w * FS, FACE.h * FS, depth);
  head.add(new Mesh(new DecalGeometry(skull, new Vector3(projectorXY[0], projectorXY[1], 14), new Euler(), faceSize(24)), decal));
  head.add(new Mesh(new DecalGeometry(snout, new Vector3(projectorXY[0], projectorXY[1], 19), new Euler(), faceSize(22)), decal));
  head.position.copy(HEAD_OFF);
  const muzzleFront = MUZZLE.z + MUZZLE.r[2];

  // Its magic: a glow round the horn, a glint at its tip and three sparkles flying off it.
  const sparkTexture = sprite((ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fill(P2(SPARKLE(32, 32, 30)));
  });
  const auraTexture = sprite((ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgb(255 243 196 / 0.9)');
    g.addColorStop(0.55, 'rgb(242 176 53 / 0.35)');
    g.addColorStop(1, 'rgb(242 176 53 / 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
  const magic = (map: Texture, color: string, gx: number, gy: number, w: number, h = w) => {
    const s = new Sprite(new SpriteMaterial({ map, color, transparent: true, depthWrite: false }));
    s.position.set(faceX(gx), faceY(gy), 9);
    s.userData.size = [w, h];
    s.visible = false;
    head.add(s);
    return s;
  };
  const aura = magic(auraTexture, '#ffffff', 32, 7, 12.8, 16.8);
  aura.position.z = 6;
  const glint = magic(sparkTexture, '#ffffff', 31.2, 5.2, 5.6);
  const sparks = [magic(sparkTexture, C.marigold, 40.8, 4.6, 4.4), magic(sparkTexture, UNI.lilac, 23.6, 3.6, 3.3), magic(sparkTexture, UNI.hornLight, 37.2, -0.6, 2.7)];

  // Cross, it snorts: a puff from each nostril, down and out.
  const snortTexture = sprite(
    (ctx) => {
      ctx.setTransform(24, 0, 0, 24, -21 * 24, -31.5 * 24);
      ctx.lineCap = 'round';
      for (const d of [SNORT, mirror(SNORT)]) {
        ctx.fillStyle = UNI.puff;
        ctx.fill(P2(d));
        ctx.strokeStyle = UNI.coatDeep;
        ctx.lineWidth = 0.35;
        ctx.stroke(P2(d));
      }
      ctx.lineWidth = 0.5;
      ctx.stroke(P2(`${SNORT_LINES}${mirror(SNORT_LINES)}`));
    },
    22 * 24,
    6.5 * 24,
  );
  const snort = new Sprite(new SpriteMaterial({ map: snortTexture, transparent: true, depthWrite: false }));
  snort.position.set(0, faceY(34.75), muzzleFront - 1);
  snort.userData.size = [22 * FS, 6.5 * FS];
  snort.visible = false;
  head.add(snort);

  // Napping: a bubble that grows from its nostril.
  const bubble = new Group();
  bubble.position.set(faceX(35.4), faceY(31.2), muzzleFront - 0.5);
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(2.4, -0.4, 1.4);
  film.scale.setScalar(5.4);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);

  return {
    fig,
    sway,
    torso,
    trunk,
    hips,
    backMane,
    backManeMesh,
    neck,
    legs,
    tailGroup,
    tailLock,
    tailWisp,
    maneLocks,
    headPivot,
    headScale,
    headLocks,
    earL,
    earR,
    aura,
    glint,
    sparks,
    snort,
    bubble,
    coat,
    farTint,
    hoof,
    hoofFar,
  };
}

/* ---------------- its life ---------------- */

/** Two bones from a joint at (y0, z0) reaching (y1, z1): the upper bone's angle from hanging straight down (+ back)
 *  and the middle joint's bend; `bend` 1 puts the middle joint forward (a knee lifting), -1 back (a leg folded under). */
function reach(y0: number, z0: number, y1: number, z1: number, a: number, b: number, bend: Side): [number, number] {
  const dy = y1 - y0;
  const dz = z1 - z0;
  const d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, Math.hypot(dy, dz)));
  const at = Math.atan2(-dz, -dy);
  const alpha = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  const gamma = Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b))));
  return [at - bend * alpha, bend * (Math.PI - gamma)];
}

/** A point of a pose's world in its torso's own frame (and back). */
const toLocal = (P: Pose, w: V3) => new Vector3(w[0] - P.c[0], w[1] - P.c[1], w[2] - P.c[2]).applyAxisAngle(X_AXIS, -P.tilt);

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
  const mane = canvasOf(MANE_BOX);
  drawMane(mane.ctx);
  mane.t.needsUpdate = true;
  const hairCanvas = canvasOf({ w: 4, h: 256, px: 1 });
  drawHair(hairCanvas.ctx);
  hairCanvas.t.wrapT = RepeatWrapping;
  hairCanvas.t.needsUpdate = true;
  const p = buildUnicorn(face.t, mane.t, hairCanvas.t);

  // Each pose's points in its torso's own frame, so the blend of poses stays on the body as it tilts.
  const L = POSES.map((P) => ({
    neck: toLocal(P, P.neck),
    head: toLocal(P, P.head),
    shoulder: toLocal(P, P.shoulder),
    hip: toLocal(P, P.hip),
    tail: P.tail.map((w) => toLocal(P, w)),
    tailFlat: new Vector3(...P.tailFlat).applyAxisAngle(X_AXIS, -P.tilt),
    mane: P.mane.map((lock) => lock.map((w) => toLocal(P === REAR ? SIT : P, w))),
    maneFlat: P.maneFlat.map((v) => new Vector3(...v).normalize().applyAxisAngle(X_AXIS, -(P === REAR ? SIT : P).tilt)),
    sitAxis: new Vector3(0, Math.sin(P.tilt), Math.cos(P.tilt)), // the world's z (toward us), in its frame
  }));
  const W = [1, 0, 0, 0];
  const blend = (get: (i: number) => Vector3, out: Vector3) => {
    out.set(0, 0, 0);
    for (let i = 0; i < 4; i++) if (W[i]) out.addScaledVector(get(i), W[i]);
    return out;
  };
  const mix = (get: (P: Pose, i: number) => number) => POSES.reduce((s, P, i) => s + (W[i] ? get(P, i) * W[i] : 0), 0);

  const tmp = new Vector3();
  const tmp2 = new Vector3();
  const neckBase = new Vector3();
  const pivot = new Vector3();
  const qa = new Quaternion();
  const qb = new Quaternion();
  const gaze = new Euler();
  const tailPts = Array.from({ length: 8 }, () => new Vector3());
  const tailRoot = new Vector3();
  const tailFlat = new Vector3();
  const wispPts = Array.from({ length: 8 }, () => new Vector3());
  const manePts = [0, 1, 2].map(() => Array.from({ length: 5 }, () => new Vector3()));
  const maneRoots = [0, 1, 2].map(() => new Vector3());
  const axisA = new Vector3();
  const barrel = new Vector3(1.15, 1, 0.9);
  const haunches = p.legs.flatMap((lg) => (lg.haunch ? [lg.haunch] : []));
  let shapeKey = '';
  let doze = 0;
  let lastGait = 0;

  const model: Model = {
    root: p.fig,
    bubble: p.bubble,
    config: {
      zs: { at: [[15, 50, 6], [19.4, 54.6, 6], [23.8, 59.2, 6]], size: [4.4, 5.2, 6], nap: [-12, -18, 8] },
      notes: { at: [[20.4, 47.4, 6], [25.4, 53.2, 6]], size: [6.2, 5.4] },
      shadow: { w: 36, d: 8, z: 2, napGrow: [0.45, 0.6], napZ: 2 },
      turn: { walk: WALK_TURN, nap: NAP_TURN, yaw: 0.38, pitch: 0.2, stand: 1.15 },
    },
    drawFace(f: Face) {
      drawFace(face.ctx, f);
      face.t.needsUpdate = true;
    },
    apply(f) {
      const { t, motion, crossed } = f;
      const dancing = f.dance >= 0;
      const s = f.stand;
      const r = dancing ? f.up : 0;
      const l = f.lie;
      W[0] = (1 - s) * (1 - r) * (1 - l);
      W[1] = s * (1 - r) * (1 - l);
      W[2] = r * (1 - l);
      W[3] = l;
      const g = f.gait;
      lastGait = g;
      const walk = f.walking ? W[1] : 0;
      const sitting = W[0];

      // The torso: the poses' middle and tilt, bouncing in the dance, dipping as it prances, a stretch on waking.
      const bounce = dancing ? Math.max(0, f.rise - 1) * 8.5 * W[2] : 0;
      const stretch = f.stretch >= 0 ? keys(STRETCHING, f.stretch, IN_OUT) : 0;
      blend((i) => tmp.set(...POSES[i].c), p.torso.position);
      p.torso.position.y += bounce - keys(BOB, g, LIN) * walk + stretch * 0.8;
      const tilt = mix((P) => P.tilt) - stretch * 0.08;
      p.torso.rotation.x = tilt;
      p.sway.rotation.z = f.walking ? 0 : -rad(f.sway);
      p.sway.position.x = f.shake;
      barrel.set(1.15 * f.bx, f.by, 0.9 * f.bx);
      const upLocal = tmp2.set(0, Math.cos(tilt), -Math.sin(tilt)).clone();

      // The neck, from its base up into the head, and the head on it: upright in the world (the torso's tilt
      // undone), turning toward the pointer, three quarters to us while on four legs (as the flat side head), back
      // toward us lying down; nodding as it prances, drooping as it dozes on its feet, tossed when cross.
      blend((i) => L[i].neck, neckBase);
      blend((i) => L[i].head, pivot);
      tmp.copy(pivot).sub(neckBase);
      const len = tmp.length();
      p.neck.position.copy(neckBase);
      p.neck.quaternion.setFromUnitVectors(Y_AXIS, tmp.normalize());
      p.neck.scale.set(1, len + 4, 1);
      doze = approach(doze, f.asleep && !f.lying ? 1 : 0, f.dt, 0.2);
      const angry = crossed > 0.5 && motion && f.angry ? (f.age('is-angry') % 3.2) / 3.2 : -1;
      const toss = angry >= 0 ? -rad(keys(TOSS, angry, IN_OUT)) * sitting : 0;
      const nod = rad(keys(NOD, g, IN_OUT)) * walk;
      const droop = doze * rad(motion ? keys(DOZE, ((f.age('is-asleep') + 10) % 3.6) / 3.6, IN_OUT) : 8);
      const towardUs = -f.facing * (0.55 * W[1] + 0.82 * W[3]);
      gaze.set(f.pitch + nod + droop - stretch * 0.18, f.yaw + towardUs, f.roll + doze * rad(5) - rad(f.headRoll) + toss + W[3] * 0.1, 'YXZ');
      p.headPivot.position.copy(pivot);
      p.headPivot.quaternion.setFromAxisAngle(X_AXIS, -tilt).multiply(qa.setFromEuler(gaze));
      p.headScale.scale.setScalar(mix((P) => P.headScale));

      // Ears: perked or drooping, flicking, laid back when cross.
      [p.earL, p.earR].forEach((e, i) => {
        const side = i ? 1 : -1;
        const flick = rad(i ? f.flickR : f.flickL);
        e.rotation.set(-0.95 * crossed + f.perk * 0.08, 0, -side * (f.perk * -0.12 + flick + 0.35 * crossed), 'XYZ');
        e.scale.y = 1 - 0.18 * crossed;
      });

      // Legs: each pose's reach, blended; the prance on top while it walks; a foreleg raised to wave, cheer, stretch
      // and dance (its hoof's sole turned to us); the right fore hoof stamping when cross; tucked up in the jump.
      const raised = (side: Side) => {
        if (side < 0) {
          if (f.wave >= 0) return keys(WAVE, f.wave, OUT);
          if (f.jump >= 0) return keys(CHEER, f.jump, OUT);
          if (f.stretch >= 0) return keys(STRETCH, f.stretch, OUT);
          return dancing ? f.raiseL : 0;
        }
        if (f.jump >= 0) return keys(CHEER, f.jump, OUT) * 0.86;
        return dancing ? keys(DANCE_RIGHT, f.dance, IN_OUT) : 0;
      };
      const near = (side: Side) => (side < 0) === (f.dir > 0);
      const farShade = W[1] > 0.5;
      for (const lg of p.legs) {
        const { side, fore } = lg;
        let a = 0;
        let k = 0;
        let hoofAngle = 0;
        let out = 0;
        POSES.forEach((P, i) => {
          if (!W[i]) return;
          const j = fore ? P.shoulder : P.hip;
          let [ty, tz] = fore ? P.fore : P.hind;
          let jy = j[1];
          if (P === REAR) jy += bounce;
          if (P === SIT) {
            if (fore && side > 0) {
              ty += f.stomp * 3.8;
              tz += f.stomp * 1.2;
            }
            if (!fore) ty += f.tuck * 2.6;
          }
          const [ai, ki] = reach(jy, j[2], ty, tz, fore ? FORE.U : HIND.A, fore ? FORE.K : HIND.B, fore ? P.foreBend : P.hindBend);
          a += ai * W[i];
          k += ki * W[i];
          hoofAngle += (fore ? P.foreHoof : P.hindHoof) * W[i];
          out += (fore ? P.foreOut + 0.1 * crossed * (i === 0 ? 1 : 0) : P.hindOut) * W[i];
        });
        // The prance: near front with far back, the other pair half a step behind.
        let lift = 0;
        if (walk > 0) {
          const ph = fore === near(side) ? g : (g + 0.5) % 1;
          a += rad(keys(fore ? PRANCE : TROT, ph, LIN)) * walk;
          k += rad(keys(fore ? KNEE : HOCK, ph, LIN)) * walk;
          lift = keys(fore ? PRANCE_LIFT : TROT_LIFT, ph, LIN) * walk;
          const swing = ph > 0.5 ? Math.sin((Math.PI * (ph - 0.5)) / 0.5) : 0;
          hoofAngle += (a + k) * 0.8 * swing * walk;
        }
        let hoofRot = hoofAngle - a - k;
        let raise = 0;
        if (fore) {
          const deg = raised(side);
          raise = clamp01(deg / 100);
          if (raise > 0) {
            a = lerp(a, 0.28, raise);
            k = lerp(k, -0.55, raise);
            hoofRot = lerp(hoofRot, -1.45 - k, raise);
          }
          out += rad(deg);
        }
        blend((i) => (fore ? L[i].shoulder : L[i].hip), lg.top.position);
        lg.top.position.x *= side < 0 ? 1 : -1;
        lg.top.position.addScaledVector(upLocal, lift);
        lg.top.rotation.set(a - tilt, 0, side * out, 'XYZ');
        lg.mid.rotation.x = k;
        lg.low.rotation.x = hoofRot;
        // The far legs a little darker, as the flat drawing's, while it stands side on.
        const far = farShade && !near(side);
        lg.limb.tint(far ? 1 : 0, p.farTint, lg.fore ? FORE_DOWN : HIND_DOWN);
        lg.hoof.material = far ? p.hoofFar : p.hoof;
        // Its skin down its bones as they now are.
        const [b0, b1, b2] = lg.bones;
        lg.top.updateMatrix();
        lg.mid.updateMatrix();
        lg.low.updateMatrix();
        b0.m.copy(lg.top.matrix);
        b0.q.copy(lg.top.quaternion);
        b1.m.multiplyMatrices(b0.m, lg.mid.matrix);
        b1.q.multiplyQuaternions(b0.q, lg.mid.quaternion);
        b2.m.multiplyMatrices(b1.m, lg.low.matrix);
        b2.q.multiplyQuaternions(b1.q, lg.low.quaternion);
        lg.limb.update(lg.bones);
        if (lg.haunch) lg.haunch.inv.copy(b0.m).invert();
      }
      // The barrel breathing, the haunches melted into it (softly sitting, so its hips flow into its thighs; a
      // little more shapely on four legs, where the flat drawing draws its haunch).
      p.hips.k = 4.5 * (W[0] + W[2]) + 2.6 * W[1] + 3.6 * W[3];
      p.hips.update(barrel, haunches);
      p.backManeMesh.scale.copy(barrel);

      // The tail and the neck's locks: their poses blended (rebuilt only when the blend moves), the tail curling its
      // tip in a dream.
      const dream = W[3] > 0.01 ? f.dream : 0;
      const key = `${W.map((w) => w.toFixed(3)).join()}|${dream.toFixed(1)}`;
      if (key !== shapeKey) {
        shapeKey = key;
        blend((i) => L[i].tail[0], tailRoot);
        const n = 8;
        for (let j = 0; j < n; j++) {
          tailPts[j].set(0, 0, 0);
          for (let i = 0; i < 4; i++) {
            if (!W[i]) continue;
            const pts = L[i].tail;
            // Poses with fewer points: spread along their own line.
            const at = (j / (n - 1)) * (pts.length - 1);
            const i0 = Math.min(pts.length - 2, Math.floor(at));
            tmp.lerpVectors(pts[i0], pts[i0 + 1], at - i0);
            tailPts[j].addScaledVector(tmp, W[i]);
          }
        }
        if (dream) {
          // The tip curling in, about the curl's root (in the nap's frame, about its up).
          const o = tailPts[4].clone();
          qa.setFromAxisAngle(tmp.set(0, Math.cos(tilt), -Math.sin(tilt)), rad(dream) * 2.4 * W[3]);
          for (let j = 5; j < n; j++) tailPts[j].sub(o).applyQuaternion(qa).add(o);
        }
        blend((i) => L[i].tailFlat, tailFlat).normalize();
        for (const q of tailPts) q.sub(tailRoot);
        p.tailLock.set(tailPts, (_, o) => o.copy(tailFlat));
        // A thinner wisp along the inside of the tail, a little shorter.
        for (let j = 0; j < n; j++) wispPts[j].copy(tailPts[Math.min(n - 1, j)]).lerp(tailPts[Math.max(0, j - 1)], 0.35).addScaledVector(tailFlat, 1.2);
        p.tailWisp.set(wispPts.slice(0, 7), (_, o) => o.copy(tailFlat));
        p.tailGroup.position.copy(tailRoot);

        p.backMane.set(mix((_, i) => BACK_MANE[i][0]), mix((_, i) => BACK_MANE[i][1]));
        p.maneLocks.forEach((m, li) => {
          blend((i) => L[i].mane[li][0], maneRoots[li]);
          manePts[li].forEach((q, j) => blend((i) => L[i].mane[li][j], q).sub(maneRoots[li]));
          blend((i) => L[i].maneFlat[li], axisA).normalize();
          m.lock.set(manePts[li], (_, o) => o.copy(axisA));
          m.g.position.copy(maneRoots[li]);
        });
      }

      // The tail swaying while it sits, swinging as it walks and while it stands about, lashing when cross.
      const tailSit = motion && !f.asleep && !f.angry && s < 0.5 ? -rad(keys(TAIL_SWAY, (t % 5.6) / 5.6, IN_OUT)) : 0;
      const lash = angry >= 0 ? -rad(keys(LASH, angry, IN_OUT)) : 0;
      const tailStand = motion ? rad(keys(TAIL_SWING, f.walking ? g : (t % 2.4) / 2.4, IN_OUT)) : 0;
      blend((i) => L[i].sitAxis, axisA).normalize();
      p.tailGroup.quaternion
        .setFromAxisAngle(axisA, (tailSit + lash) * (W[0] + W[2]))
        .multiply(qb.setFromAxisAngle(X_AXIS, tailStand * W[1]));

      // The mane drifting, bouncing as it prances, flung when cross, stirring when an ear flicks.
      const fling = angry >= 0 ? -rad(keys(FLING, angry, IN_OUT)) : 0;
      const bounceMane = rad(keys(MANE_BOUNCE, g, IN_OUT)) * walk;
      const twitch = Math.max(f.once('is-twitch-left', 0.8), f.once('is-twitch-right', 0.8));
      const stir = twitch >= 0 ? -rad(keys(MANE_STIR, twitch, IN_OUT)) : 0;
      p.maneLocks.forEach((m, i) => {
        const drift = motion ? rad(1.6) * Math.sin(t * 1.3 + i * 1.7) : 0;
        m.g.rotation.set(bounceMane * (1 + 0.2 * i), 0, drift + fling * (1 - 0.2 * i) + stir);
      });
      p.headLocks.forEach((m, i) => {
        const drift = motion ? rad(1.2) * Math.sin(t * 1.1 + i * 2.1) : 0;
        m.rotation.set(bounceMane * 0.6, 0, drift + fling * 0.8 + stir);
      });

      // Magic off the horn: on a hop or a jump, and four times through the dance.
      const magicAt = (delay: number) => {
        if (!motion) return -1;
        if (dancing) {
          const a = f.age('is-dance') - delay;
          return a >= 0 && a < 3.2 ? (a % 0.8) / 0.8 : -1;
        }
        const a = (f.age('is-happy') >= 0 ? f.age('is-happy') : f.age('is-hop')) - delay;
        return a >= 0 && a < 0.76 ? a / 0.76 : -1;
      };
      const show = (sp: Sprite, at: number, grow: Key[], seen: Key[], turn?: Key[]) => {
        sp.visible = at >= 0;
        if (at < 0) return;
        const [w, h] = sp.userData.size as [number, number];
        const k2 = keys(grow, at, CSS_OUT);
        sp.scale.set(w * Math.max(0.01, k2), h * Math.max(0.01, k2), 1);
        const mat = sp.material as SpriteMaterial;
        mat.opacity = keys(seen, at, CSS_OUT);
        mat.rotation = turn ? -rad(keys(turn, at, CSS_OUT)) : 0;
      };
      show(p.aura, magicAt(0), AURA_GROW, AURA_SHOW);
      show(p.glint, magicAt(0), GLINT_GROW, GLINT_SHOW, GLINT_TURN);
      const delays = dancing ? [0, 0.27, 0.53] : [0, 0.12, 0.22];
      p.sparks.forEach((sp, i) => show(sp, magicAt(delays[i]), SPARK_GROW, SPARK_SHOW, SPARK_TURN));

      // The snort at each huff.
      const puff = angry >= 0 && crossed > 0.5 ? angry : -1;
      p.snort.visible = puff >= 0 && keys(SNORT_SHOW, puff, CSS_OUT) > 0.01;
      if (p.snort.visible) {
        const [w, h] = p.snort.userData.size as [number, number];
        const k2 = keys(SNORT_GROW, puff, CSS_OUT);
        p.snort.scale.set(w * k2, h * k2, 1);
        p.snort.position.y = faceY(34.75) - keys(SNORT_DROP, puff, CSS_OUT);
        (p.snort.material as SpriteMaterial).opacity = keys(SNORT_SHOW, puff, CSS_OUT);
      }
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return { gait: r(lastGait), tilt: r(p.torso.rotation.x), rise: r(p.torso.position.y), doze: r(doze), headYaw: r(p.headPivot.rotation.y) };
    },
  };
  return model;
};
