/**
 * The Frog in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * Built here from rounded shapes, with no files: glossy bright green skin (a clear coat over it, so the light from the
 * upper left shines on its head, back and knees), a few soft darker spots, a pale tummy and a paler jaw, its head one
 * smooth shape with two domes on top for its big golden eyes, short front legs and long folded hind legs, darker green
 * webbed feet with round pale toe pads, a throat sac that swells out round under its chin, and a tongue that flicks
 * out. Its face is the flat frog's own face: the same paths, drawn into a texture and pressed onto the head (the eyes
 * land on the fronts of the domes). Units are the flat drawing's 64-unit grid: x across from its middle, y up from the
 * ground under it, z toward the viewer.
 *
 * How it is put together (much as the Bunny, the first hopper):
 *  - Its torso (body, head) is posed from whole-body POSES: sitting up facing us, crouched side on to hop, up on its
 *    hind legs for the dance, and lying flat on its tummy to nap; `apply` blends them by how far the life has gone
 *    into each (stand, the dance's rise, lie).
 *  - Its legs are chains of two bones and a foot or hand, solved each frame from where the hip or shoulder is to where
 *    the heel or wrist should be (the knee or elbow bending toward a pole), so its hands stay planted while its body
 *    sways and breathes, and the poses blend without a limb ever stretching.
 *  - The hop is ../gaits/hop.css with the frog's own numbers (its life.css), on the same 600 ms cycle (`gait`): the
 *    whole figure springs, flies stretched long, lands nose down and squashes about a pivot low in its body; the hind
 *    legs unfold thigh, shin and foot to full stretch behind it in flight (fr-hop-thigh, fr-hop-shin, fr-hop-foot, the
 *    foot swinging back through the ground where the flat one flips), land on its hands and fold back under it.
 */
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  QuadraticBezierCurve3,
  Quaternion,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SplineCurve,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
  type Object3D,
  type Texture,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type LifeFrame, type Model, type ModelFactory } from '../3d/kit';
import { IN, IN_OUT, LIN, OUT, approach, bezier, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { FROG, GLARE, frogEyes } from './art';

type V3 = [number, number, number];
type Side = -1 | 1;

/* ---------------- the flat drawing's shapes ---------------- */

// Copied from art.tsx (which keeps them to itself): the right half of its body, and the paths of its face.
const BODY = 'M32 31.4C40.6 31.4 46 39.4 46 48.4C46 56 40.6 60.8 32 60.8';
const JAW = 'M14.6 25.4C17.6 28.6 24 30.4 32 30.4S46.4 28.6 49.4 25.4C48.6 31 41.6 35.2 32 35.2S15.4 31 14.6 25.4Z';
const SMILE = 'M14.6 25.4C17.6 28.6 24 30.4 32 30.4S46.4 28.6 49.4 25.4';
const SMILE_ENDS = 'M14.6 25.4C14.1 24.9 14 24.2 14.3 23.6M49.4 25.4C49.9 24.9 50 24.2 49.7 23.6';
const GRIN = 'M15.4 25.4C19.4 28.2 25 29.4 32 29.4S44.6 28.2 48.6 25.4C47.8 30.6 41 34.2 32 34.2S16.2 30.6 15.4 25.4Z';
const GRIN_TONGUE = 'M25.6 32.6C27.6 31 29.8 30.6 32 30.6S36.4 31 38.4 32.6C36.4 33.6 34.2 34 32 34S27.6 33.6 25.6 32.6Z';
const FROWN = 'M18.6 29.6C22.2 27.4 27 26.8 32 26.8S41.8 27.4 45.4 29.6';
const HAPPY = 'M17.4 16.4Q21.4 11.4 25.4 16.4M38.6 16.4Q42.6 11.4 46.6 16.4';
const SHUT = 'M17.2 15Q21.4 18.8 25.6 15M38.4 15Q42.6 18.8 46.8 15';
/** Its soft darker spots on the head (x, y, r), the shine on its brow, and its nostrils. */
const HEAD_SPOTS: V3[] = [
  [32, 16.2, 1.6],
  [12.6, 21.4, 1.1],
  [51.6, 20.8, 1.3],
];

/** Points along an absolute SVG path of M, L and C commands (n to a curve), on the 64-unit grid. */
function trace(d: string, n = 16): Vector2[] {
  const out: Vector2[] = [];
  let cur = new Vector2();
  for (const [, cmd, args] of d.matchAll(/([MLC])([^MLC]*)/g)) {
    const v = (args.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (cmd === 'C') {
      for (let k = 0; k + 5 < v.length; k += 6) {
        const p0 = cur;
        for (let i = 1; i <= n; i++) {
          const t = i / n;
          const u = 1 - t;
          out.push(
            new Vector2(
              u * u * u * p0.x + 3 * u * u * t * v[k] + 3 * u * t * t * v[k + 2] + t * t * t * v[k + 4],
              u * u * u * p0.y + 3 * u * u * t * v[k + 1] + 3 * u * t * t * v[k + 3] + t * t * t * v[k + 5],
            ),
          );
        }
        cur = new Vector2(v[k + 4], v[k + 5]);
      }
    } else {
      cur = new Vector2(v[0], v[1]);
      out.push(cur.clone());
    }
  }
  return out;
}

/* ---------------- where things are ---------------- */

/** The middle of its head on the grid. */
const HEAD_MID = 24.5;
// The face sits in front of the head's outline, so it is pressed on a touch smaller (FACE_SCALE) and higher
// (FACE_LIFT) to come out at the flat face's size and place through the camera's perspective (as the panda's).
const FACE_SCALE = 0.955;
const FACE_LIFT = 0.5;
/** Where a point of the flat face lands on the head: across and up from the head's middle. */
const faceX = (gx: number) => (gx - 32) * FACE_SCALE;
const faceY = (gy: number) => (HEAD_MID - gy) * FACE_SCALE + FACE_LIFT;

/**
 * The head: a broad, flat-topped skull (a rounded box of a shape, boxier across than front to back) with a dome on
 * each side of its top for an eye, blended smoothly into it. Across, up (above and below its middle) and deep.
 */
const SKULL = { a: 22, b: 10.6, bLow: 11.1, c: 13.4, n: 2.8, m: 2.3 };
/** Each eye's dome: its middle (the eye drawn on its front), and its size. */
const DOME = { x: -faceX(21.4), y: faceY(15), z: 3.6, r: 7.3 };
/** The head's middle above its neck, sitting. */
const HEAD_OFF = new Vector3(0, 9.1, 1.5);
/** How far the torso rises onto its hind legs to dance (--life-stand). */
const STAND = 8.5;

/** Limb lengths: thigh and shin, upper arm and forearm. */
const THIGH_L = 11.5;
const SHIN_L = 11.5;
const UPPER_L = 11;
const FORE_L = 10.5;
/** The heel and the wrist ride this high above the ground with the foot and hand flat on it. */
const HEEL_Y = 2.4;
const WRIST_Y = 1.6;

/**
 * Its whole-body poses. The torso: where its pivot is (low in its body) and how far it tips forward; how deep its
 * body is (flattened lying down); where the neck and the shoulders are on it (its own frame); how the head is pitched
 * (in the body's frame) and sized. The left legs: the hip, the heel, the knee's pole and the foot's way, in the
 * body's frame (the right mirrors them).
 */
interface Pose {
  torso: V3;
  tilt: number;
  depth: number;
  neck: V3;
  shoulder: V3;
  head: { pitch: number; scale: number };
  hip: V3;
  heel: V3;
  knee: V3;
  foot: V3;
}
// Sitting up facing us, as the flat drawing: its long hind legs folded at its sides, knees up, the webbed feet fanned
// out on the ground; its front legs straight down between its knees.
const SIT: Pose = {
  torso: [0, 5, -2],
  tilt: 0,
  depth: 1,
  neck: [0, 23, 2],
  shoulder: [-8.4, 18, 11.3],
  head: { pitch: 0, scale: 1 },
  hip: [-10.4, 11.6, -4.5],
  heel: [-15.6, HEEL_Y, -4],
  knee: [-15.5, 15, 14],
  foot: [-0.93, 0, 0.37],
};
// Crouched side on to hop (the flat drawing's side view): its body tipped forward, its head lower and a little
// smaller (as the flat side view draws it), its hind legs folded under it (from the hip, forward to the knee, back to
// the heel, the foot forward along the ground), its front legs bent under its chest.
const CROUCH: Pose = {
  torso: [0, 11.4, -15.5],
  tilt: 1.25,
  depth: 1,
  neck: [0, 24, 2],
  shoulder: [-8.6, 25, 3],
  head: { pitch: 0.04, scale: 0.72 },
  hip: [-9.4, 11, -13],
  heel: [0, 0, 0],
  knee: [0, 0, 0],
  foot: [0, 0, 1],
};
/** How far its hind legs turn out from straight ahead while crouched (each leg folds in its own upright plane). */
const LEG_SPLAY = 0.3;
// Flat on its tummy to nap: its body tipped right over and flattened, its head low with its chin on its hands, its hind
// legs folded at its sides and its webbed feet out behind. It lies turned to its right, so its body shows behind its
// head, which turns back to the viewer.
const NAP: Pose = {
  torso: [0, 9.8, -16],
  tilt: 1.45,
  depth: 0.8,
  neck: [0, 20, 8],
  shoulder: [-8.6, 17, 9.5],
  head: { pitch: -0.06, scale: 0.88 },
  hip: [-8.5, 6, -18],
  heel: [-11.5, HEEL_Y, -21],
  knee: [-17, 5, -9],
  foot: [-0.35, 0, -0.94],
};
const NAP_TURN = -0.95;

// The hop (../gaits/hop.css, with the frog's numbers from its life.css): one leap in each 600 ms cycle, springing up
// nose first (0-10%), flying stretched long (10-30%), landing on its hands nose down (40%), squashing as the hind feet
// land (54%), then waiting crouched while the window glides on (it drifts back at the window's pace, so its feet keep
// still on the ground) until the next spring.
const EASE_OUT = bezier(0, 0, 0.58, 1); // CSS's ease-out
const SPRING = bezier(0.3, 0.6, 0.5, 1); // 0-10%: springing up
const SOAR = bezier(0.2, 0.5, 0.45, 1); // 10-25%: rising to the top
const FALL = bezier(0.55, 0, 0.8, 0.5); // 25-40%: coming down onto its hands
const HOP = {
  reach: 5,
  reachHurry: 6.5,
  height: 11,
  pitch: 8,
  /** The pivot it pitches and squashes about (--hop-pivot-y 56px: y up, z along). */
  pivot: new Vector3(0, 61.6 - 56, 0),
};
const HOP_DRIFT: Key[] = [[0, -1, SPRING], [0.1, -0.7, SOAR], [0.25, 0, FALL], [0.4, 1, LIN], [0.54, 0.533], [0.66, 0.133], [0.76, -0.2], [1, -1]];
const HOP_LIFT: Key[] = [[0, 0, SPRING], [0.1, 0.28, SOAR], [0.25, 1, FALL], [0.4, 0.12, LIN], [0.54, 0], [1, 0]];
const HOP_PITCH: Key[] = [[0, 0, SPRING], [0.1, -1, SOAR], [0.25, -0.15, FALL], [0.4, 1, LIN], [0.54, 0], [1, 0]];
/** Stretched long in the air (--hop-stretch 1.04), squashed landing (--hop-squash 0.88): along its length, and up. */
const HOP_LONG: Key[] = [[0, 1, SPRING], [0.1, 0.97, SOAR], [0.25, 1.04, FALL], [0.4, 1, LIN], [0.54, 1.12], [0.66, 0.985], [0.76, 1], [1, 1]];
const HOP_TALL: Key[] = [[0, 1, SPRING], [0.1, 1.04, SOAR], [0.25, 0.96, FALL], [0.4, 1, LIN], [0.54, 0.88], [0.66, 1.015], [0.76, 1], [1, 1]];
const HOP_SHADOW: Key[] = [[0, 1, SPRING], [0.25, 0.7, FALL], [0.4, 0.96, LIN], [1, 1]];
// Its hind legs (fr-hop-thigh, fr-hop-shin), in degrees turned back from the crouch: pushing off, the knee down and the
// heel up (10%); stretched straight out behind as it leaves the ground (17%), trailing through the leap (24-31%);
// folding quickly under it as its hands land (38-44%); gathered (52%). The foot (fr-hop-foot) tips with them (its
// whole turn, in degrees) and, where the flat one flips round to trail behind (scale -1) and back, this one swivels
// round at its heel, its toes sweeping out to the side and round behind it, and back again to land.
const THIGH: Key[] = [[0, 0, EASE_OUT], [0.1, 44.6, LIN], [0.17, 128.6, LIN], [0.24, 136.6, IN_OUT], [0.31, 122.6, IN], [0.38, 30.6, EASE_OUT], [0.44, 4.6, LIN], [0.52, 0], [1, 0]];
const SHIN: Key[] = [[0, 0, EASE_OUT], [0.1, -8, LIN], [0.17, -132, LIN], [0.24, -128, IN_OUT], [0.31, -104, IN], [0.38, -2, EASE_OUT], [0.44, 0, LIN], [0.52, 0], [1, 0]];
const FOOT_TIP: Key[] = [[0, 0, EASE_OUT], [0.1, 13.3, LIN], [0.17, -11.3, LIN], [0.24, 4.6, IN_OUT], [0.31, 20.6, IN], [0.38, 19.6, EASE_OUT], [0.44, 1.3, LIN], [0.52, 0], [1, 0]];
const FOOT_FLIP: Key[] = [[0, 1, EASE_OUT], [0.1, 1, LIN], [0.17, -1, LIN], [0.24, -1, IN_OUT], [0.31, -1, IN], [0.38, 0.25, EASE_OUT], [0.44, 1, LIN], [0.52, 1], [1, 1]];
/** The crouch's hind leg, as the flat side view draws it: the thigh, shin and foot's angles (clockwise facing right). */
const LEG_REST = { thigh: 17.4, shin: 153.4 };
// Its front legs (hop-front: tucked back as it springs, --hop-tuck 38°; reaching ahead to land, --hop-paw-reach 36°),
// and its head (hop-head) tipping up taking off and down landing.
const FRONT: Key[] = [[0, 0, EASE_OUT], [0.1, 38, IN_OUT], [0.24, -21.6, EASE_OUT], [0.36, -36, IN], [0.44, -6.4, LIN], [0.58, 0], [1, 0]];
const HEAD_HOP: Key[] = [[0, 0, EASE_OUT], [0.1, -5], [0.25, -2], [0.4, 3], [0.54, 6], [0.72, 0, EASE_OUT], [1, 0]];
// Dozing on its feet (hop-doze): the head nodding (degrees down, and units down), every 3.6 s.
const DOZE: Key[] = [[0, 9], [0.45, 14], [0.6, 5], [1, 9]];
const DOZE_DROP: Key[] = [[0, 1.5], [0.45, 2.2], [0.6, 1], [1, 1.5]];

// Its short arms come up beside its wide head (its life.css), in degrees up from hanging straight down: to wave
// (fr-wave), to cheer in the jump (fr-cheer), both to stretch on waking (fr-stretch) and both up to dance, bouncing on
// the beat (fr-dance-left, fr-dance-right).
const BEATS = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75];
const UPBEATS = [0.1875, 0.3125, 0.4375, 0.5625, 0.6875];
const dance = (onBeat: number, offBeat: number): Key[] => [
  [0, 0],
  [0.08, 124],
  ...[...BEATS.map((at) => [at, onBeat] as Key), ...UPBEATS.map((at) => [at, offBeat] as Key)].sort((a, b) => a[0] - b[0]),
  [0.82, 146],
  [0.92, 146],
  [1, 0],
];
const WAVE: Key[] = [[0, 0], [0.16, 136], [0.28, 116], [0.4, 138], [0.52, 116], [0.64, 138], [0.8, 128], [1, 0]];
const CHEER: Key[] = [[0, 0], [0.3, 132], [0.72, 132], [1, 0]];
const STRETCH: Key[] = [[0, 0], [0.35, 138], [0.65, 138], [1, 0]];
const DANCE_L = dance(140, 120);
const DANCE_R = dance(120, 140);
/** The dance is a bouncy hop on the spot (fr-dance-body): off the ground between the beats, then up on its toes in the
 *  twirl. Units up. */
const DANCE_HOP: Key[] = [
  [0, 0, EASE_OUT],
  ...[...BEATS.map((at) => [at, 0, EASE_OUT] as Key), ...UPBEATS.map((at) => [at, 3.6, IN] as Key)].sort((a, b) => a[0] - b[0]),
  [0.76, 0],
  [0.8, 1.5],
  [0.84, 2.5],
  [0.88, 1.5],
  [0.92, 0],
  [1, 0],
];
const STRETCHING: Key[] = [[0, 0], [0.35, 1], [0.65, 1], [1, 0]];

// Its throat sac (its life.css), as how far it swells across and down from tucked away under its jaw: a gulp now and
// then (fr-gulp), puffed with the jump (fr-puff), round with each hummed note (fr-throat-hum, one every 0.7 s), and
// big when cross (1.8 × 3.3), swelling further with each huff (fr-throat-huff).
const GULP: Key[] = [[0, 0], [0.45, 1], [1, 0]];
const PUFF: Key[] = [[0, 0], [0.3, 1], [0.6, 1], [1, 0]];
const HUM_X: Key[] = [[0, 1], [0.24, 1.75], [0.52, 1.66], [0.92, 1], [1, 1]];
const HUM_Y: Key[] = [[0, 1], [0.24, 3.5], [0.52, 3.2], [0.92, 1], [1, 1]];
const HUFF: Key[] = [[0, 0], [0.34, 0, IN_OUT], [0.56, 1, IN], [0.7, 0], [1, 0]];
// Its tongue flicking out (fr-flick, 250 ms): out from the corner of its mouth, held, and back.
const FLICK: Key[] = [[0, 0.15], [0.3, 1], [0.62, 1], [0.96, 0.15], [1, 0.15]];

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);

/* ---------------- colours ---------------- */

const SKIN = new Color('#2fae5c');
const SPOT = new Color(FROG.spot);
const BELLY = new Color(FROG.belly);
const BELLY_LIGHT = new Color(FROG.bellyLight);
const JAW_PALE = new Color(FROG.throat);
const SAC = new Color('#d2f3d8');
const SAC_PINK = new Color('#ffc6d2');

/* ---------------- the face, drawn as the flat frog's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 8, y: 6, w: 48, h: 31, px: 16 };
const P2 = (d: string) => new Path2D(d);
const JAW_PATH = P2(JAW);
const GLARE_EYE = [P2(GLARE.eye), P2(mirror(GLARE.eye))];
const GLARE_BROW = P2(`${GLARE.brow}${mirror(GLARE.brow)}`);
const GLARE_CREASE = P2(`${GLARE.crease}${mirror(GLARE.crease)}`);

function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  const p = FROG;
  const s = FACE.px;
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
  const disc = (x: number, y: number, r: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const oval = (x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  const iris = (x: number, y: number, r: number) =>
    radial(x, y, r, [
      [0, p.irisLight],
      [0.5, C.marigold],
      [1, p.irisDeep],
    ]);
  const squash = (cx: number, cy: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1 - 0.9 * f.lid);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };
  const angry = f.eyes === 'glare';

  // Soft darker spots on its head.
  for (const [x, y, r] of HEAD_SPOTS)
    disc(x, y, r, radial(x, y, r, [
      [0, 'rgb(23 96 58 / 0.5)'],
      [0.6, 'rgb(23 96 58 / 0.32)'],
      [1, 'rgb(23 96 58 / 0)'],
    ]));

  // A soft shade in the socket about each eye, so it sits down in its dome; a warm glow about it while it is open.
  for (const e of frogEyes)
    disc(e.cx, e.cy + 0.3, 5.4, radial(e.cx, e.cy + 0.3, 5.4, [
      [0.7, 'rgb(28 112 68 / 0)'],
      [0.84, 'rgb(28 112 68 / 0.5)'],
      [1, 'rgb(28 112 68 / 0)'],
    ]));

  if (angry) {
    // Cross: each eye cut flat under a lid slanting down to the middle, the pupil pressed up under it, a heavy brow
    // along the top of its dome.
    [21.4, 42.6].forEach((cx, i) =>
      squash(cx, 16.3, () => {
        ctx.fillStyle = iris(cx - 0.9, 14.4, 6.4);
        ctx.fill(GLARE_EYE[i]);
        ctx.save();
        ctx.clip(GLARE_EYE[i]);
        oval(cx + (i ? -0.6 : 0.6) + f.px * 0.5, 16.4 + f.py * 0.3, 2.5, 1.7, C.ink);
        ctx.restore();
        disc(cx + (i ? -1.6 : 1.6), 17.6, 0.5, p.light);
      }),
    );
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 2.3;
    ctx.stroke(GLARE_BROW);
    ctx.strokeStyle = p.skinDeep;
    ctx.lineWidth = 0.6;
    ctx.stroke(GLARE_CREASE);
  } else if (f.eyes === 'open') {
    for (const e of frogEyes) {
      squash(e.cx, e.cy, () =>
        disc(e.cx, e.cy, 5.3, radial(e.cx, e.cy, 5.3, [
          [0.78, 'rgb(255 224 138 / 0)'],
          [0.84, 'rgb(255 224 138 / 0.6)'],
          [1, 'rgb(255 224 138 / 0)'],
        ])),
      );
      squash(e.cx, e.cy + e.ry * 0.1, () => {
        const ring = new Path2D();
        ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = iris(e.cx - 0.2 * e.rx, e.cy - 0.4 * e.ry, 1.6 * e.ry);
        ctx.fill(ring);
        ctx.save();
        ctx.clip(ring);
        oval(e.cx + f.px, e.cy + f.py, e.pupil?.rx ?? 2.75, e.pupil?.ry ?? 1.8, C.ink);
        ctx.restore();
        disc(e.cx + e.glint.dx, e.cy + e.glint.dy, e.glint.r, p.light);
        if (e.glint2) {
          ctx.globalAlpha = 0.8;
          disc(e.cx + e.glint2.dx, e.cy + e.glint2.dy, e.glint2.r, p.light);
          ctx.globalAlpha = 1;
        }
      });
    }
  } else {
    ctx.strokeStyle = f.eyes === 'happy' ? C.marigold : p.line;
    ctx.lineWidth = f.eyes === 'happy' ? 1.8 : 1.4;
    ctx.stroke(P2(f.eyes === 'happy' ? HAPPY : SHUT));
  }

  // Rosy cheeks, swelling when cross.
  for (const cx of [14.6, 49.4]) {
    ctx.save();
    ctx.translate(cx, 23.4);
    ctx.scale(f.swell * 2.9, f.swell * 1.8);
    ctx.globalAlpha = Math.min(1, f.blush);
    disc(0, 0, 1, radial(0, 0, 1, [
      [0, p.blush],
      [1, 'rgb(255 140 158 / 0)'],
    ]));
    ctx.restore();
  }

  // Its nostrils.
  oval(29.4, 21.4, 0.62, 0.42, p.line);
  oval(34.6, 21.4, 0.62, 0.42, p.line);

  // Its pale jaw under its wide mouth, blushing pink when cross.
  {
    const g = ctx.createLinearGradient(0, 25.4, 0, 35.2);
    g.addColorStop(0, p.throatLight);
    g.addColorStop(0.6, p.throat);
    g.addColorStop(1, p.throatDeep);
    ctx.fillStyle = g;
    ctx.fill(JAW_PATH);
    if (angry) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = radial(32, 29.3, 17, [
        [0, 'rgb(255 159 182 / 0.85)'],
        [1, 'rgb(255 159 182 / 0.35)'],
      ]);
      ctx.fill(JAW_PATH);
      ctx.globalAlpha = 1;
    }
  }

  // Its mouth: the wide smile, an open grin (and yawn) with its tongue, or a frown.
  if (f.mouth === 'grin') {
    ctx.fillStyle = p.mouth;
    ctx.fill(P2(GRIN));
    const g = ctx.createLinearGradient(0, 30.6, 0, 34);
    g.addColorStop(0, p.tongueLight);
    g.addColorStop(1, p.tongue);
    ctx.fillStyle = g;
    ctx.fill(P2(GRIN_TONGUE));
  } else if (f.mouth === 'frown') {
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 1.2;
    ctx.stroke(P2(FROWN));
  } else {
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 1.15;
    ctx.stroke(P2(SMILE));
    ctx.lineWidth = 0.9;
    ctx.stroke(P2(SMILE_ENDS));
  }
}

/* ---------------- shapes ---------------- */

const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
/** The skull's shape measure: 1 on its surface, growing in proportion outward (so its surface along any ray from its
 *  middle is at 1 / skullG(the ray's direction)). */
function skullG(x: number, y: number, z: number) {
  const s = SKULL;
  const b = y > 0 ? s.b : s.bLow;
  const xy = (Math.abs(x) / s.a) ** s.n + (Math.abs(y) / b) ** s.n;
  return (xy ** (s.m / s.n) + (Math.abs(z) / s.c) ** s.m) ** (1 / s.m);
}
/** The head, built out from its middle: each point of a sphere moved out along its ray to the surface of the skull
 *  and the domes blended together. */
function headGeometry() {
  const g = new SphereGeometry(1, 112, 84);
  const p = g.attributes.position;
  const d = new Vector3();
  const n = new Vector3();
  const q = new Vector3();
  const e = 0.01;
  for (let i = 0; i < p.count; i++) {
    d.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    // Where the ray leaves the skull, and how squarely (so the radial gap can stand for a distance).
    const rs = 1 / skullG(d.x, d.y, d.z);
    q.copy(d).multiplyScalar(rs);
    n.set(
      skullG(q.x + e, q.y, q.z) - skullG(q.x - e, q.y, q.z),
      skullG(q.x, q.y + e, q.z) - skullG(q.x, q.y - e, q.z),
      skullG(q.x, q.y, q.z + e) - skullG(q.x, q.y, q.z - e),
    ).normalize();
    const square = Math.max(0.2, Math.abs(n.dot(d)));
    const sdf = (r: number) => {
      const dome = Math.hypot(Math.abs(d.x * r) - DOME.x, d.y * r - DOME.y, d.z * r - DOME.z) - DOME.r;
      return smin((r - rs) * square, dome, 3.2);
    };
    let lo = 0;
    let hi = 40;
    for (let k = 0; k < 34; k++) {
      const mid = (lo + hi) / 2;
      if (sdf(mid) < 0) lo = mid;
      else hi = mid;
    }
    p.setXYZ(i, d.x * lo, d.y * lo, d.z * lo);
  }
  weld(g);
  return g;
}
/** How far forward the head's front is at a point of its front view. */
function headFront(x: number, y: number) {
  let lo = -5;
  let hi = 30;
  const inside = (z: number) => {
    const G = skullG(x, y, z);
    const dome = Math.hypot(Math.abs(x) - DOME.x, y - DOME.y, z - DOME.z) - DOME.r;
    return smin((G - 1) * 11, dome, 3.2) < 0;
  };
  for (let k = 0; k < 30; k++) {
    const mid = (lo + hi) / 2;
    if (inside(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** Recomputes normals, averaging those of vertices that share a place (a seam, a pole) so no seam shows. */
function weld(g: BufferGeometry) {
  g.computeVertexNormals();
  const p = g.attributes.position;
  const nrm = g.attributes.normal;
  const groups = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
    const list = groups.get(k);
    if (list) list.push(i);
    else groups.set(k, [i]);
  }
  const v = new Vector3();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    v.set(0, 0, 0);
    for (const i of list) v.x += nrm.getX(i), (v.y += nrm.getY(i)), (v.z += nrm.getZ(i));
    v.normalize();
    for (const i of list) nrm.setXYZ(i, v.x, v.y, v.z);
  }
  nrm.needsUpdate = true;
}

/** A limb or toe turned round its length (+z from its joint): [along, radius] from its back end to its front end. */
function limb(profile: [number, number][], segments = 28, points = 36) {
  const curve = new SplineCurve(profile.map(([a, r]) => new Vector2(Math.max(0.01, r), a)));
  const g = new LatheGeometry(curve.getPoints(points), segments);
  g.rotateX(Math.PI / 2);
  weld(g);
  return g;
}

/** Paints a skin geometry with vertex colours: green, darker in soft spots (x, y, z, r in its own frame). */
function paint(g: BufferGeometry, spots: [number, number, number, number][] = [], more?: (x: number, y: number, z: number, c: Color) => void) {
  const p = g.attributes.position;
  const c = new Color();
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    c.copy(SKIN);
    let k = 0;
    for (const [sx, sy, sz, r] of spots) k = Math.max(k, 1 - smooth(0.3, 1, Math.hypot(x - sx, y - sy, z - sz) / r));
    c.lerp(SPOT, 0.42 * k);
    more?.(x, y, z, c);
    out[i * 3] = c.r;
    out[i * 3 + 1] = c.g;
    out[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new Float32BufferAttribute(out, 3));
  return g;
}

const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _m = new Matrix4();
/** Turns an object so its +z points along `dir` and its +y as near `up` as that allows. */
function orient(o: Object3D, dir: Vector3, up: Vector3) {
  _z.copy(dir).normalize();
  _x.crossVectors(up, _z);
  if (_x.lengthSq() < 1e-6) _x.crossVectors(Math.abs(_z.y) < 0.9 ? Y_AXIS : Z_AXIS, _z);
  _x.normalize();
  _y.crossVectors(_z, _x);
  o.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
const _d = new Vector3();
const _v = new Vector3();
/** Two bones from `a` toward `target` (lengths l1, l2), the middle joint bending toward `pole`: sets `joint` and `end`. */
function solve(a: Vector3, target: Vector3, l1: number, l2: number, pole: Vector3, joint: Vector3, end: Vector3) {
  _d.subVectors(target, a);
  const len = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, _d.length()));
  _d.normalize();
  end.copy(a).addScaledVector(_d, len);
  const along = (l1 * l1 - l2 * l2 + len * len) / (2 * len);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  _v.subVectors(pole, a);
  _v.addScaledVector(_d, -_v.dot(_d));
  if (_v.lengthSq() < 1e-6) _v.set(0, 0, 1).addScaledVector(_d, -_d.z);
  _v.normalize();
  joint.copy(a).addScaledVector(_d, along).addScaledVector(_v, off);
}

/* ---------------- the model ---------------- */

function buildFrog(faceTexture: Texture) {
  const unit = new SphereGeometry(1, 32, 22);
  const skin = new MeshPhysicalMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.38,
    clearcoat: 1,
    clearcoatRoughness: 0.2,
    sheen: 0.35,
    sheenRoughness: 0.5,
    sheenColor: '#c8ffd2',
  });
  const footMat = new MeshPhysicalMaterial({ color: '#1f7c4a', roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.25 });
  const webMat = new MeshPhysicalMaterial({ color: FROG.web, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3, side: DoubleSide });
  const padMat = new MeshPhysicalMaterial({ color: '#c8efc4', roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const sacMat = new MeshPhysicalMaterial({ color: SAC, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 0.3, sheenColor: '#ffffff' });
  const tongueMat = new MeshPhysicalMaterial({ color: FROG.tongue, roughness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.2 });
  const faceMat = new MeshPhysicalMaterial({
    map: faceTexture,
    transparent: true,
    depthWrite: false,
    roughness: 0.38,
    clearcoat: 1,
    clearcoatRoughness: 0.2,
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

  // The figure stands on the ground at its middle. Inside it, the hop moves everything about a pivot low in its body
  // (`hop`, with `hopIn` taking the pivot back off). `body` shudders when cross and bounces in the dance; in it, the
  // torso (body and head) takes its pose, and the legs are placed each frame from where its hips and shoulders are.
  const fig = new Group();
  const hop = new Group();
  fig.add(hop);
  const hopIn = new Group();
  hopIn.position.copy(HOP.pivot).negate();
  hop.add(hopIn);
  const body = new Group();
  hopIn.add(body);
  const torso = new Group();
  body.add(torso);
  const breath = new Group();
  torso.add(breath);

  // The flat drawing's round body turned round its middle, a little less deep than wide; a pale tummy at its front,
  // fading out at its edges, and soft darker spots on its back and sides.
  const shape = new Group(); // flattened as it lies down
  shape.position.set(0, -SIT.torso[1], -SIT.torso[2]);
  breath.add(shape);
  {
    const profile = trace(BODY).map((q) => new Vector2(Math.max(0.01, q.x - 32), 61.6 - q.y)).reverse();
    const g = new LatheGeometry(new SplineCurve(profile).getPoints(72), 72, Math.PI);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * 0.82);
    weld(g);
    paint(
      g,
      [
        [-6, 22, -8.5, 2.6],
        [4.6, 26, -6.5, 2],
        [1, 14, -11.5, 2.8],
        [9.5, 11, -8.2, 2],
        [-10.5, 9, -6.5, 2.2],
        [-3, 5, -9, 1.8],
        [12.6, 18, -2, 1.6],
        [-12.4, 19, -1.5, 1.5],
      ],
      (x, y, z, c) => {
        // The tummy: the flat drawing's, a pale oval lightest a little up and to the left, fading at its edge.
        const e = Math.hypot((x + 0.4) / 10.4, (y - 13.6) / 13);
        const k = (1 - smooth(0.78, 1.05, e)) * smooth(2, 7, z);
        const r = Math.hypot((x + 1.2) / 13.5, (y - 16.4) / 16.5);
        c.lerp(BELLY_LIGHT.clone().lerp(BELLY, smooth(0, 0.66, r)), 0.95 * k);
      },
    );
    shape.add(new Mesh(g, skin));
  }

  // The head: one smooth shape, the skull and its eye domes; the face pressed onto it from the front. A pale jaw runs
  // round under its mouth to the sides, and soft spots dot the back of its head.
  const neck = new Group();
  neck.rotation.order = 'YXZ';
  breath.add(neck);
  const head = new Group();
  neck.add(head);
  const headGeo = paint(
    headGeometry(),
    [
      [-8, 7, -9, 2.4],
      [7.5, 4, -11, 2],
      [0.5, 10, -4.5, 1.9],
      [-16, 3, -5, 1.6],
      [15.5, 5, -4, 1.5],
      [-3, -2, -12.5, 1.8],
    ],
    (x, y, z, c) => {
      const yb = lerp(-9.6, -1.4, smooth(9, 18.5, Math.abs(x)));
      const k = smooth(1.2, -1.2, y - yb) * smooth(-3, 3, z);
      c.lerp(JAW_PALE, 0.9 * k);
    },
  );
  const skull = new Mesh(headGeo, skin);
  head.add(skull);
  head.updateMatrixWorld(true);
  {
    const projector = new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2), 12);
    const size = new Vector3(FACE.w * FACE_SCALE, FACE.h * FACE_SCALE, 17);
    head.add(new Mesh(new DecalGeometry(skull, projector, new Euler(), size), faceMat));
  }
  // Its throat sac, tucked away under its jaw at rest; it swells out round below its chin (hung from its top).
  const sacTop = new Vector3(0, faceY(28.8), 3.6);
  const sac = ball(sacMat, 0, 0, 0, 1);
  head.add(sac);
  // Its tongue, flicking out from the corner of its mouth: a pink rope with a round tip.
  const tongue = new Group();
  {
    const x = faceX(27.4);
    const y = faceY(29.8);
    tongue.position.set(x, y, headFront(x, y) - 0.6);
    const tip = new Vector3(-19, -3.6, 6.5);
    const curve = new QuadraticBezierCurve3(new Vector3(), new Vector3(-8, 0.8, 4.5), tip);
    tongue.add(new Mesh(new TubeGeometry(curve, 24, 0.95, 10), tongueMat));
    tongue.add(ball(tongueMat, tip.x, tip.y, tip.z, 1.9));
    tongue.add(ball(padMat, tip.x - 0.6, tip.y + 0.7, tip.z + 1.2, 0.5));
    tongue.visible = false;
    head.add(tongue);
  }
  // Napping: a bubble that grows from its nostril, off to the side as the flat one.
  const bubble = new Group();
  {
    const x = faceX(34.6);
    const y = faceY(21.4);
    bubble.position.set(x, y, headFront(x, y) + 0.2);
    const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
    film.position.set(3, -1, 2.2);
    film.scale.setScalar(5.2);
    bubble.add(film);
    bubble.visible = false;
    head.add(bubble);
  }

  // Legs. Each hind leg: a big round thigh from the hip to the knee, a shin back to the heel, and a long dark webbed
  // foot with four toes fanned out and a round pale pad on each tip. Each front leg: upper arm, forearm and a little
  // hand of four slim fingers with pads, a pale pad on its palm (seen as it waves).
  const thighGeo = (side: Side) =>
    paint(
      limb([[-6.2, 0], [-5.4, 4.9], [-3.3, 7.4], [0.2, 8.3], [3.6, 8.1], [7, 6.9], [THIGH_L, 5.1], [THIGH_L + 1.9, 3.9], [THIGH_L + 3.5, 2.1], [THIGH_L + 4.3, 0]], 40, 44),
      [
        [side * 1.5, 6.6, 6.5, 2.3],
        [-side * 4.4, 4.8, 2.6, 1.7],
        [side * 5.6, 2.2, 9.8, 1.5],
        [side * 2, -5.5, 3, 1.8],
      ],
    );
  const shinGeo = (side: Side) =>
    paint(limb([[-4, 0], [-3.4, 3.2], [-1.2, 4.2], [2, 4], [6, 3.3], [9.5, 2.6], [SHIN_L, 2.2], [SHIN_L + 1.3, 1.5], [SHIN_L + 1.9, 0]], 28, 32), [
      [side * 2.2, 2.6, 5, 1.5],
    ]);
  const upperGeo = paint(limb([[-2.6, 0], [-2.1, 2.2], [-0.6, 2.85], [2, 2.8], [6, 2.45], [UPPER_L, 2.1], [UPPER_L + 1.5, 1.35], [UPPER_L + 2.1, 0]], 24, 28));
  const foreGeo = paint(limb([[-2.1, 0], [-1.6, 1.7], [0, 2.1], [4, 1.95], [FORE_L, 1.6], [FORE_L + 1, 1], [FORE_L + 1.4, 0]], 24, 28));
  const toeGeo = (len: number, r: number) => limb([[-r, 0], [-r * 0.6, r * 0.85], [0, r], [len, r * 0.8], [len + r * 0.6, 0]], 10, 12);

  // A webbed hind foot, from its heel (the origin) forward along +z: the long foot sloping down to the ball of the
  // foot, four toes fanned out from there with webbing between them, a round pale pad on each tip. The ground is
  // HEEL_Y below the heel.
  const TOES = [
    { a: -58, len: 5.8 },
    { a: -20, len: 7 },
    { a: 20, len: 7 },
    { a: 58, len: 5.8 },
  ];
  const ballAt = new Vector3(0, -1.5, 7.8);
  const tarsusGeo = (() => {
    const g = limb([[-2.2, 0], [-1.6, 2], [0, 2.35], [3, 2.15], [6, 1.9], [7.6, 1.6], [8.6, 0]], 18, 20);
    g.scale(1, 0.62, 1);
    return g;
  })();
  const toeGeos = [toeGeo(5.8, 0.68), toeGeo(7, 0.68)];
  const webGeo = (() => {
    const tips = TOES.map((t) => new Vector2(Math.sin(rad(t.a)) * t.len, Math.cos(rad(t.a)) * t.len));
    const s = new Shape();
    s.moveTo(0, -0.4);
    s.lineTo(tips[0].x, tips[0].y);
    for (let i = 1; i < tips.length; i++) {
      const m = tips[i - 1].clone().add(tips[i]).multiplyScalar(0.5);
      s.quadraticCurveTo(m.x * 0.66, m.y * 0.66, tips[i].x, tips[i].y);
    }
    s.lineTo(0, -0.4);
    const g = new ShapeGeometry(s, 10);
    g.rotateX(Math.PI / 2);
    return g;
  })();
  const hindFoot = () => {
    const foot = new Group();
    const tarsus = new Mesh(tarsusGeo, footMat);
    orient(tarsus, ballAt, Y_AXIS);
    foot.add(tarsus);
    foot.add(ball(footMat, 0, ballAt.y + 0.15, ballAt.z, 2.6, 1, 2.2));
    const web = new Mesh(webGeo, webMat);
    web.position.set(0, ballAt.y - 0.15, ballAt.z);
    foot.add(web);
    TOES.forEach((t, i) => {
      const dir = new Vector3(Math.sin(rad(t.a)), -0.02, Math.cos(rad(t.a)));
      const toe = new Mesh(toeGeos[i === 0 || i === 3 ? 0 : 1], footMat);
      toe.position.copy(ballAt);
      orient(toe, dir, Y_AXIS);
      foot.add(toe);
      const tip = ballAt.clone().addScaledVector(dir, t.len);
      foot.add(ball(padMat, tip.x, tip.y + 0.1, tip.z, 1.25, 0.85, 1.25));
    });
    return foot;
  };
  // A front foot, from its wrist (the origin): fingers along +z, the back of the hand up (+y), its palm underneath.
  const FINGERS = [-56, -19, 19, 56];
  const fingerGeo = toeGeo(3.3, 0.46);
  const hand = () => {
    const h = new Group();
    h.add(ball(footMat, 0, 0, 1.3, 2.1, 0.95, 1.9));
    h.add(ball(padMat, 0, -0.62, 1.3, 1.55, 0.42, 1.25));
    for (const a of FINGERS) {
      const dir = new Vector3(Math.sin(rad(a)), -0.17, Math.cos(rad(a)));
      const base = new Vector3(Math.sin(rad(a)) * 0.9, -0.2, 1.6 + Math.cos(rad(a)) * 0.9);
      const f = new Mesh(fingerGeo, footMat);
      f.position.copy(base);
      orient(f, dir, Y_AXIS);
      h.add(f);
      const tip = base.clone().addScaledVector(dir, 3.3);
      h.add(ball(padMat, tip.x, tip.y, tip.z, 0.86, 0.7, 0.86));
    }
    return h;
  };

  const leg = (side: Side) => {
    const thigh = new Mesh(thighGeo(side), skin);
    const shin = new Mesh(shinGeo(side), skin);
    const foot = hindFoot();
    body.add(thigh, shin, foot);
    return { side, thigh, shin, foot };
  };
  const arm = (side: Side) => {
    const upper = new Mesh(upperGeo, skin);
    const fore = new Mesh(foreGeo, skin);
    const h = hand();
    const elbow = new Mesh(elbowGeo, skin);
    elbow.scale.setScalar(2.2);
    body.add(upper, fore, h, elbow);
    return { side, upper, fore, hand: h, elbow };
  };
  const elbowGeo = paint(new SphereGeometry(1, 24, 16));
  const legs = [leg(-1), leg(1)];
  const arms = [arm(-1), arm(1)];

  return { fig, hop, body, torso, breath, shape, neck, head, sac, sacTop, sacMat, tongue, bubble, legs, arms };
}

/* ---------------- its life ---------------- */

export const model: ModelFactory = ({ anisotropy }) => {
  const canvas = document.createElement('canvas');
  canvas.width = FACE.w * FACE.px;
  canvas.height = FACE.h * FACE.px;
  const faceCtx = canvas.getContext('2d')!;
  const faceTexture = new CanvasTexture(canvas);
  faceTexture.colorSpace = SRGBColorSpace;
  faceTexture.anisotropy = anisotropy;
  const b = buildFrog(faceTexture);

  const v = new Vector3();
  const w = new Vector3();
  const S = new Vector3();
  const E = new Vector3();
  const W = new Vector3();
  const P = new Vector3();
  const H = new Vector3();
  const K = new Vector3();
  const F = new Vector3();
  const U = new Vector3();
  const fd = new Vector3();
  const fu = new Vector3();
  const hd = new Vector3();
  const hu = new Vector3();
  const q = new Quaternion();
  const q2 = new Quaternion();
  const gaze = new Euler(0, 0, 0, 'YXZ');
  const tmp = new Vector3();

  // What it eases itself, past what the runtime eases: the hop fading in and out as it starts and stops strolling,
  // its arms' raise (degrees), the doze, its throat sac's swell.
  let walkW = 0;
  const raise = [0, 0];
  let doze = 0;
  const swell = { x: 1, y: 1 };
  let lastGait = 0;
  const shadowBase = { w: 40, d: 9 };

  const blend = (out: Vector3, sit: V3, crouch: V3, tall: V3, nap: V3, k: { crouch: number; tall: number; lie: number }) =>
    out.set(...sit).lerp(tmp.set(...crouch), k.crouch).lerp(tmp.set(...tall), k.tall).lerp(tmp.set(...nap), k.lie);
  const blendN = (sit: number, crouch: number, tall: number, nap: number, k: { crouch: number; tall: number; lie: number }) =>
    lerp(lerp(lerp(sit, crouch, k.crouch), tall, k.tall), nap, k.lie);
  const mx = (a: V3, side: Side): V3 => [a[0] * -side, a[1], a[2]];
  const up = (a: V3, by: number): V3 => [a[0], a[1] + by, a[2]];

  /** Where a pose puts a point of the torso (its own frame), in the body's frame. */
  const torsoPoint = (pose: Pose, local: V3, out: Vector3) =>
    out.set(...local).applyAxisAngle(X_AXIS, pose.tilt).add(tmp.set(...pose.torso));
  /** Each pose's wrist on the ground, from where the shoulder rests in it (left side). */
  const wristOf = (pose: Pose, dx: number, dz: number): V3 => {
    torsoPoint(pose, pose.shoulder, v);
    return [v.x + dx, WRIST_Y, v.z + dz];
  };
  const WRIST = {
    sit: wristOf(SIT, -0.3, 3.4),
    crouch: wristOf(CROUCH, -0.6, 2.6),
  };
  /**
   * Napping, its hands lie under its chin (in the frame of its head, which turns back toward us from its body), its
   * elbows folded up into its sides so that none of the arm juts out at us.
   */
  const napArm = (side: Side) => {
    torsoPoint(NAP, NAP.neck, v);
    const turn = -NAP_TURN * 0.8;
    const w = new Vector3(side * 3.4, 0, 6).applyAxisAngle(Y_AXIS, turn);
    return { wrist: [v.x + w.x, WRIST_Y, v.z + w.z] as V3, pole: [side * 3, 14, -2] as V3 };
  };
  const NAP_ARM = { [-1]: napArm(-1), [1]: napArm(1) } as Record<Side, ReturnType<typeof napArm>>;

  /** Places a two-bone limb's meshes from the solved joints. */
  const place = (a: Mesh, b2: Mesh, from: Vector3, joint: Vector3, end: Vector3, up2: Vector3) => {
    a.position.copy(from);
    orient(a, v.subVectors(joint, from), up2);
    b2.position.copy(joint);
    orient(b2, v.subVectors(end, joint), up2);
  };

  const model: Model = {
    root: b.fig,
    bubble: b.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [12 + i * 4.3, 38 + i * 5.4, 10]), size: [4.4, 5.3, 6.2], nap: [-6, -10, 4] },
      notes: { at: [0, 1].map((i) => [21.6 + i * 5, 48.4 + i * 5.8, 6]), size: [5.8, 5.1], danceLow: 6 },
      shadow: { w: shadowBase.w, d: shadowBase.d, z: 2, napGrow: [0.5, 0.6], napZ: 1 },
      // Stopped out on a stroll it stays side on, as the flat frog does.
      turn: { walk: 1.3, nap: NAP_TURN, yaw: 0.38, pitch: 0.2, stand: 1.3 },
    },
    drawFace(f: Face) {
      drawFace(faceCtx, f);
      faceTexture.needsUpdate = true;
    },
    apply(f: LifeFrame) {
      const { lie, dt, motion } = f;
      const g = f.gait;
      lastGait = g;
      // How far into each pose: crouched side on (out on a stroll), up on its hind legs (the dance's rise), napping.
      const crouch = f.stand;
      const tallBy = f.walking ? 0 : Math.max(0, f.rise - f.stand);
      const k = { crouch, tall: clamp01(tallBy), lie };
      const lift = tallBy * STAND;
      walkW = approach(walkW, f.walking ? 1 : 0, dt, 0.06);
      const hw = f.walking ? walkW : 0;
      const sitting = (1 - crouch) * (1 - k.tall) * (1 - lie);
      const crossed = f.crossed * sitting;

      // ---- the hop: the whole figure springs, flies, lands and waits, about its pivot ----
      const reach = (f.on('is-hurry') ? HOP.reachHurry : HOP.reach) / Math.sin(1.3); // the window's pace, side on
      b.hop.position.set(0, HOP.pivot.y + hw * HOP.height * keys(HOP_LIFT, g, LIN), hw * reach * keys(HOP_DRIFT, g, LIN));
      b.hop.rotation.x = hw * rad(HOP.pitch * keys(HOP_PITCH, g, LIN));
      const long = lerp(1, keys(HOP_LONG, g, LIN), hw);
      b.hop.scale.set(long, lerp(1, keys(HOP_TALL, g, LIN), hw), long);
      // Its shadow keeps under it and shrinks as it leaves the ground (the runtime reads these every frame).
      const shade = lerp(1, keys(HOP_SHADOW, g, LIN), hw);
      model.config.shadow.w = shadowBase.w * shade * (1 + 0.08 * crouch);
      model.config.shadow.d = shadowBase.d * shade;

      // ---- the body: shudders when cross, bounces in the dance, stretches tall waking ----
      const bounce = f.dance >= 0 ? keys(DANCE_HOP, f.dance, LIN) : 0;
      b.body.position.set(f.shake, bounce, 0);
      const stretch = f.stretch >= 0 ? keys(STRETCHING, f.stretch, IN_OUT) : 0;

      // ---- the torso: tipped and placed by the poses, swaying (humming, dancing), breathing ----
      const tall: Pose = { ...SIT, torso: up(SIT.torso, lift), tilt: -0.05 };
      blend(v, SIT.torso, CROUCH.torso, tall.torso, NAP.torso, k);
      b.torso.position.copy(v);
      const tilt = blendN(SIT.tilt, CROUCH.tilt, tall.tilt, NAP.tilt, k);
      b.torso.rotation.set(tilt, 0, f.walking ? 0 : -rad(f.sway));
      b.breath.scale.set(f.bx, f.by * (1 + 0.03 * stretch), f.bx);
      b.shape.scale.z = blendN(1, 1, 1, NAP.depth, k) * (1 - 0.06 * crossed);
      b.shape.scale.y = blendN(1, 1.12, 1, 1.05, k);

      // ---- the head: toward the pointer, tipped to wonder or nodding off; turned toward us side on; nodding as it
      // hops; lying down, turned back toward the viewer, its cheek tipped toward the ground ----
      blend(v, SIT.neck, CROUCH.neck, SIT.neck, NAP.neck, k);
      b.neck.position.copy(v);
      doze = approach(doze, f.asleep && !f.lying ? 1 : 0, dt, 0.25);
      let nod = 0;
      let drop = 0;
      if (doze > 0.01) {
        const c = (f.age('is-asleep') % 3.6) / 3.6;
        nod = doze * (motion && !f.walking ? keys(DOZE, c, IN_OUT) : 9);
        drop = doze * (motion && !f.walking ? keys(DOZE_DROP, c, IN_OUT) : 1.5);
      }
      const hopNod = hw * keys(HEAD_HOP, g, LIN);
      const pitch = blendN(SIT.head.pitch, CROUCH.head.pitch, SIT.head.pitch, NAP.head.pitch, k);
      const toUs = -f.dir * 0.34 * crouch * (1 - lie);
      gaze.set(pitch + f.pitch + rad(nod + hopNod) - stretch * 0.18, f.yaw + toUs - lie * NAP_TURN * 0.8, f.roll - rad(f.headRoll) + lie * 0.14);
      // The head's turn is written in the body's frame: the torso's own tip and sway are taken back out of it.
      q.copy(b.torso.quaternion).invert().multiply(q2.setFromEuler(gaze));
      b.neck.quaternion.copy(q);
      const hs = blendN(1, CROUCH.head.scale, 1, NAP.head.scale, k);
      b.head.scale.setScalar(hs);
      b.head.position.copy(HEAD_OFF).multiplyScalar(hs);
      b.head.position.y -= drop;

      // ---- its throat sac: a gulp, puffed with the jump, round with each note, big when cross ----
      let sx = 1;
      let sy = 1;
      const gulp = f.once('is-twitch-right', 0.26);
      if (gulp >= 0) {
        const u = keys(GULP, gulp, IN_OUT);
        sx = Math.max(sx, 1 + 0.4 * u);
        sy = Math.max(sy, 1 + 1.5 * u);
      }
      if (f.jump >= 0) {
        const u = keys(PUFF, Math.min(1, (f.jump * 0.78) / 0.76), IN_OUT);
        sx = Math.max(sx, 1 + 0.6 * u);
        sy = Math.max(sy, 1 + 2 * u);
      }
      if (f.hum >= 0) {
        const a = f.hum * 2.8 + 0.1;
        if (a < 2.8) {
          const c = (a % 0.7) / 0.7;
          sx = Math.max(sx, keys(HUM_X, c, IN_OUT));
          sy = Math.max(sy, keys(HUM_Y, c, IN_OUT));
        }
      }
      if (f.angry) {
        const u = motion ? keys(HUFF, (f.age('is-angry') % 3.2) / 3.2, IN_OUT) : 0;
        sx = Math.max(sx, 1.8 + 0.15 * u);
        sy = Math.max(sy, 3.3 + 0.5 * u);
      }
      swell.x = approach(swell.x, sx, dt, f.angry ? 0.09 : 0.03);
      swell.y = approach(swell.y, sy, dt, f.angry ? 0.09 : 0.03);
      {
        const puffed = clamp01((swell.y - 1) / 2.3);
        const r = { x: 6.4 * FACE_SCALE, y: 2.8 * FACE_SCALE, z: 5 };
        b.sac.scale.set(r.x * swell.x, r.y * swell.y, r.z * lerp(1, swell.x * 1.05, puffed));
        b.sac.position.set(0, b.sacTop.y - r.y * swell.y, b.sacTop.z + 5 * puffed);
        b.sacMat.color.copy(SAC).lerp(SAC_PINK, smooth(0.2, 1, f.crossed));
      }

      // ---- its tongue: flicking out now and then from the corner of its mouth (the near one, side on) ----
      const flick = f.once('is-twitch-left', 0.25);
      b.tongue.visible = flick >= 0;
      if (flick >= 0) {
        const sc = keys(FLICK, flick, EASE_OUT);
        b.tongue.scale.set(sc * (f.dir < 0 && crouch > 0.5 ? -1 : 1), sc, sc);
        b.tongue.position.x = Math.abs(b.tongue.position.x) * (f.dir < 0 && crouch > 0.5 ? 1 : -1);
      }

      // ---- front legs: straight down between its knees sitting; bent under its chest crouched (tucking and
      // reaching as it hops); folded over its tummy when cross (the right one on top); under its chin to nap; raised
      // to wave (its pale pad toward us), to cheer in the jump, both to stretch on waking and both up to dance ----
      b.torso.updateMatrix();
      b.breath.updateMatrix();
      const raised = [0, 0];
      {
        let l = 0;
        let r = 0;
        if (f.wave >= 0) l = Math.max(l, keys(WAVE, f.wave, OUT));
        if (f.jump >= 0) l = Math.max(l, keys(CHEER, f.jump, OUT));
        if (f.stretch >= 0) {
          l = Math.max(l, keys(STRETCH, f.stretch, OUT));
          r = Math.max(r, keys(STRETCH, f.stretch, OUT));
        }
        if (f.dance >= 0) {
          l = Math.max(l, keys(DANCE_L, f.dance, IN_OUT));
          r = Math.max(r, keys(DANCE_R, f.dance, IN_OUT));
        }
        raise[0] = approach(raise[0], l, dt, 0.045);
        raise[1] = approach(raise[1], r, dt, 0.045);
      }
      const front = hw * keys(FRONT, g, LIN);
      b.arms.forEach((a, i) => {
        const side = a.side;
        // The shoulder, where the torso has it now.
        blend(v, SIT.shoulder, CROUCH.shoulder, SIT.shoulder, NAP.shoulder, k);
        S.set(v.x * -side, v.y, v.z).applyMatrix4(b.breath.matrix).applyMatrix4(b.torso.matrix);
        // Where the poses put its wrist and its elbow, and the hand's way.
        const tallWrist = up(SIT.shoulder, 0);
        torsoPoint(tall, tallWrist, w);
        blend(W, mx(WRIST.sit, side), mx(WRIST.crouch, side), [w.x * -side + side * 2, w.y - 17, w.z + 5], NAP_ARM[side].wrist, k);
        blend(P, [side * 1.5, -10, -6], [side * 3, 1, -9], [side * 2, -8, -6], NAP_ARM[side].pole, k);
        P.add(S);
        hd.set(0, 0, 1).lerp(tmp.set(-side * 0.35, 0, 0.94), lie).normalize();
        hu.set(0, 1, 0);
        // Hopping, the whole arm swings back from the shoulder and forward again (degrees, + back).
        if (front !== 0) {
          W.sub(S).applyAxisAngle(X_AXIS, rad(front)).add(S);
          P.sub(S).applyAxisAngle(X_AXIS, rad(front)).add(S);
          hd.applyAxisAngle(X_AXIS, rad(front) * 0.5);
        }
        // Cross: folded over its tummy, the left forearm behind and the right one on top.
        if (crossed > 0.001) {
          W.lerp(tmp.set(side * -8.2, 14.4, i ? 14.4 : 13), crossed);
          P.lerp(tmp.set(S.x + side * 6, S.y - 12, S.z + 2), crossed);
        }
        // Raised: the arm swings up from hanging straight, out to its side, the elbow bent a touch.
        const deg = raise[i];
        const rw = smooth(0, 60, deg);
        raised[i] = clamp01(deg / 110);
        if (rw > 0) {
          const out = rad(deg) * side;
          tmp.set(side * 1.5, -(UPPER_L + FORE_L) * 0.95, 3.5).applyAxisAngle(Z_AXIS, out).add(S);
          W.lerp(tmp, rw);
          tmp.set(side * 2, -10, -6).applyAxisAngle(Z_AXIS, out).add(S);
          P.lerp(tmp, rw);
        }
        solve(S, W, UPPER_L, FORE_L, P, E, W);
        place(a.upper, a.fore, S, E, W, tmp.set(side, 0, 0));
        // The hand: flat on the ground; along the forearm when cross (its palm in); raised, along the arm with its
        // palm toward us.
        if (crossed > 0.001) {
          fd.subVectors(W, E).normalize();
          hd.lerp(fd, crossed).normalize();
          hu.lerp(Z_AXIS, crossed).normalize();
        }
        if (rw > 0) {
          fd.subVectors(W, E).normalize();
          hd.lerp(fd, rw).normalize();
          hu.lerp(tmp.set(0, 0, -1), rw).normalize();
        }
        a.hand.position.copy(W);
        a.hand.scale.set(1 - 0.4 * crossed, 1, 1 - 0.2 * crossed);
        a.elbow.position.copy(E);
        orient(a.hand, hd, hu);
      });

      // ---- hind legs: folded at its sides sitting; folded under it crouched (unfolding to full stretch behind it as
      // it leaps, and folding back under it to land); standing up under it to dance (kicking out); out behind it to
      // nap, the right foot twitching in a dream; tucked up in the jump; the left one stamping when cross ----
      const th = hw * keys(THIGH, g, LIN);
      const sh = hw * keys(SHIN, g, LIN);
      const tip = hw * keys(FOOT_TIP, g, LIN);
      const swivel = Math.acos(Math.max(-1, Math.min(1, lerp(1, keys(FOOT_FLIP, g, LIN), hw))));
      b.legs.forEach((l) => {
        const side = l.side;
        // The crouch, from its angles in the leg's own upright plane (turned out a little).
        F.set(side * Math.sin(LEG_SPLAY), 0, Math.cos(LEG_SPLAY));
        U.copy(Y_AXIS);
        const ang = (deg: number, out: Vector3) => out.copy(F).multiplyScalar(Math.cos(rad(deg))).addScaledVector(U, -Math.sin(rad(deg)));
        const hipC: V3 = [CROUCH.hip[0] * -side, CROUCH.hip[1], CROUCH.hip[2]];
        H.set(...hipC);
        const kneeC = ang(LEG_REST.thigh + th, new Vector3()).multiplyScalar(THIGH_L).add(H);
        const heelC = ang(LEG_REST.shin + th + sh, new Vector3()).multiplyScalar(SHIN_L).add(kneeC);
        const footC = ang(tip, new Vector3())
          .multiplyScalar(Math.cos(swivel))
          .add(tmp.set(side * Math.cos(LEG_SPLAY), 0, -Math.sin(LEG_SPLAY)).multiplyScalar(Math.sin(swivel)));
        const footUpC = ang(tip - 90, new Vector3());
        // The dance: up on its hind legs, knees bent out, feet fanned; a kick swings the leg out from the hip.
        const kick = side < 0 ? f.kickL : f.kickR;
        const tallHip: V3 = [side * 7.2, 7.5 + lift, -2.5];
        const tallHeel: V3 = [side * 10.6, HEEL_Y + (Math.abs(kick) / 16) * 2.5, -0.5];
        const tallKnee: V3 = [side * 15, 8 + lift * 0.5, 5];
        blend(H, mx(SIT.hip, side), hipC, tallHip, mx(NAP.hip, side), k);
        blend(E, mx(SIT.heel, side), [heelC.x, heelC.y, heelC.z], tallHeel, mx(NAP.heel, side), k);
        blend(K, mx(SIT.knee, side), [kneeC.x, kneeC.y, kneeC.z], tallKnee, mx(NAP.knee, side), k);
        blend(fd, mx(SIT.foot, side), [footC.x, footC.y, footC.z], [side * 0.7, 0, 0.71], mx(NAP.foot, side), k).normalize();
        fu.set(0, 1, 0).lerp(footUpC, crouch * (1 - k.tall) * (1 - lie)).normalize();
        if (kick !== 0) {
          const a = -rad(kick) * k.tall;
          E.sub(H).applyAxisAngle(Z_AXIS, a).add(H);
          K.sub(H).applyAxisAngle(Z_AXIS, a).add(H);
        }
        // Tucked up in the jump; the left foot stamping when cross (lifted flat, its toes tipping up).
        E.y += f.tuck * 1.6 * sitting;
        K.y += f.tuck * 1.6 * sitting;
        const stamp = side < 0 ? f.stomp * sitting : 0;
        E.y += stamp * 3;
        // Napping, the right foot twitches in a dream.
        if (side > 0 && f.dream !== 0) fu.applyAxisAngle(tmp.crossVectors(fd, fu).normalize(), rad(f.dream) * 2.5 * lie);
        if (side > 0 && f.dream !== 0) fd.applyAxisAngle(tmp, rad(f.dream) * 2.5 * lie);
        if (stamp > 0) fu.applyAxisAngle(fd, side * rad(9) * stamp);
        solve(H, E, THIGH_L, SHIN_L, K, K, E);
        place(l.thigh, l.shin, H, K, E, tmp.set(0, 1, 0));
        l.foot.position.copy(E);
        orient(l.foot, fd, fu);
      });
    },
    state() {
      const r = (n: number) => Math.round(n * 100) / 100;
      return { gait: r(lastGait), walkW: r(walkW), doze: r(doze), sac: r(swell.y), raiseL: r(raise[0]) };
    },
  };
  return model;
};
