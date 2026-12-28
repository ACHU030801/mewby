/**
 * The owl in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * Built here from rounded shapes, with no files: the flat drawing's egg of a body and big round head turned round
 * their middles (so the front view keeps their outlines), navy feathers with a soft sheen, the slate-blue belly with its
 * rows of pale chevrons and the pale heart of its facial disc pressed onto them as the flat drawing paints them, two
 * three-feathered ear tufts, wings from its shoulders that lie round its sides and end in three scalloped flight
 * feathers (their pale barred undersides shown when raised), a short fan of a tail, a small orange beak that stands out
 * and two marigold feet with three toes and little dark talons. Its face is the flat owl's own face: the same paths,
 * drawn into a texture and pressed onto the head. Units are the flat drawing's 64-unit grid: x across from its middle,
 * y up from the ground under it, z toward the viewer.
 *
 * It rests standing, perched, and gets about with the waddle of ../gaits/waddle.css (with its own numbers from its
 * life.css): facing us, its body rolls from foot to foot about the foot it stands on, the other foot lifting, its wings
 * held out.
 */
import {
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  ConeGeometry,
  Euler,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  QuadraticBezierCurve3,
  Quaternion,
  RepeatWrapping,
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
import { bubbleTexture, type Face, type Model, type ModelFactory } from '../3d/kit';
import { BEATS_DOWN, BEATS_UP, IN, IN_OUT, LIN, OUT, STRETCH, approach, bezier, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { OWL, owlEyes } from './art';

/* ---------------- the flat drawing's shapes ---------------- */

// Copied from art.tsx (which keeps them to itself): its outlines, and the paths of its face.
/** The right half of its head, top to bottom; the soft dip in its crown is pressed in after turning it round. */
const HEAD = 'M32 7.5C35 7.4 38 7.2 41 7.8C46.6 9 49.8 14.4 49.8 21.8C49.8 30.2 42.2 35.6 32 35.6';
const BODY = 'M32 24C41.4 24 47.4 31.4 48.4 41.4C49.4 51.6 43.4 59.4 32 59.4';
/** The left ear tuft: three feathers, the long one leaning out, its root hidden in the head. */
const TUFT =
  'M25 8.8C24 7.4 22.8 6.3 21.4 5.5C21.6 6.3 21.6 7 21.3 7.6C20.4 5.8 19 4.4 17.4 3.5C17.9 4.6 18.1 5.6 18 6.6C16.4 4.8 14.6 3.4 12.6 2.7C12 2.5 11.6 3.1 11.9 3.7C13.4 7 14.8 11 16.6 14.8Z';
const DISC =
  'M32 16C30.4 14.3 28 13.4 25.2 13.4C20.6 13.4 17.2 17 17.2 21.5C17.2 26 20.6 29.5 25.2 29.5C27.4 29.5 29.4 30 30.6 31.6L32 33.4L33.4 31.6C34.6 30 36.6 29.5 38.8 29.5C43.4 29.5 46.8 26 46.8 21.5C46.8 17 43.4 13.4 38.8 13.4C36 13.4 33.6 14.3 32 16Z';
const DISC_LINES = 'M19.4 17.6C18.8 18.8 18.5 20.2 18.6 21.6M44.6 17.6C45.2 18.8 45.5 20.2 45.4 21.6';
const CROWN_MARKS = 'M28.4 11.2Q29.4 12.2 30.4 11.2M33.6 11.2Q34.6 12.2 35.6 11.2M31 9.8Q32 10.8 33 9.8';
const BELLY = 'M32 32.2C38.6 32.2 42.8 36.8 43.4 43.4C44 50.8 40.6 58.6 32 58.6C23.4 58.6 20 50.8 20.6 43.4C21.2 36.8 25.4 32.2 32 32.2Z';
const BELLY_SHADE = 'M21.4 51.4C23.4 55.6 27.4 58.4 32 58.4S40.6 55.6 42.6 51.4C39.6 54 36 55.2 32 55.2S24.4 54 21.4 51.4Z';
const CHEVRONS = [
  [28.2, 38.2],
  [35.8, 38.2],
  [24.6, 42.8],
  [32, 42.8],
  [39.4, 42.8],
  [28.2, 47.4],
  [35.8, 47.4],
  [32, 52],
]
  .map(([x, y]) => `M${x - 1.5} ${y}Q${x} ${y + 1.5} ${x + 1.5} ${y}`)
  .join('');
const WING_COVERT = 'M19.2 33.6C17.6 35.6 16.6 38.4 16.2 41.4';
const PALM = 'M18.6 33C16.6 35.4 15.2 39 14.9 43C14.7 45.6 15 47.8 15.7 48.2C16.4 48.4 16.9 47.6 17.3 46.2C18.1 42.4 18.9 38 19.7 34.4Z';
const PALM_BARS = 'M15.4 40.6L18.8 39.2M15.1 44L18.1 42.8';
const BEAK = 'M29.8 25.4C30.6 24.4 33.4 24.4 34.2 25.4C34.6 25.9 34.5 26.6 34.1 27.2L32.8 29.6C32.4 30.3 31.6 30.3 31.2 29.6L29.9 27.2C29.5 26.6 29.4 25.9 29.8 25.4Z';
const LOWER_SMILE = 'M30.5 28.4C31.4 29.2 32.6 29.2 33.5 28.4C33.3 30.2 32.7 31 32 31C31.3 31 30.7 30.2 30.5 28.4Z';
const LOWER_FROWN = 'M29.9 29.4C31.2 28.6 32.8 28.6 34.1 29.4C33.7 31 32.9 31.7 32 31.7C31.1 31.7 30.3 31 29.9 29.4Z';
const LOWER_GRIN = 'M30.2 31.6C31.2 32.6 32.8 32.6 33.8 31.6C33.6 32.9 32.9 33.6 32 33.6C31.1 33.6 30.4 32.9 30.2 31.6Z';
const GRIN_MOUTH = 'M29.4 27.2C30.8 28.4 33.2 28.4 34.6 27.2C34.6 30.6 33.6 32.8 32 32.8C30.4 32.8 29.4 30.6 29.4 27.2Z';
const GLARE = {
  brow: 'M18.4 15.6C23.2 15.6 28.2 17.4 32 19.8C32.8 20.3 32.4 21.7 31.4 21.5C27.4 20.6 23 19.6 18.8 19.4C17.2 19.3 16.9 15.6 18.4 15.6Z',
  cut: 'M16 19.3L31.6 21.4L34 30L16 30Z',
  lines: 'M30.6 17.4C31.2 17 31.4 16.4 31.3 15.7',
};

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
/** A path's pieces, one per M. */
const pieces = (d: string) => d.split(/(?=M)/).filter(Boolean);

/** A profile for a lathe from the right half of a flat outline (top to bottom): across from x = 32, up from `base`. */
function profileOf(d: string, base: number) {
  return trace(d, 16)
    .map((p) => new Vector2(Math.max(0.01, p.x - 32), base - p.y))
    .reverse();
}
/** Recomputes a reshaped grid's normals, matching them across its seam (where it meets itself) so it shows no line. */
function relight(g: BufferGeometry, rings: number, seam: (j: number) => [number, number]) {
  g.computeVertexNormals();
  const n = g.attributes.normal;
  const v = new Vector3();
  for (let j = 0; j < rings; j++) {
    const [a, b] = seam(j);
    v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  }
  n.needsUpdate = true;
}
/** A lathe's seam: the first and last of its segments' points. */
const latheSeam = (segments: number, points: number) => (j: number) => [j, segments * points + j] as [number, number];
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
/** A smooth curve through (t, value) points (cubic Hermite with Catmull-Rom slopes). */
function spline1(pts: [number, number][]) {
  const slope = (j: number) => {
    const a = pts[Math.max(0, j - 1)];
    const b = pts[Math.min(pts.length - 1, j + 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  return (t: number) => {
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (t <= pts[i][0]) {
        const [x0, y0] = pts[i - 1];
        const [x1, y1] = pts[i];
        const h = x1 - x0;
        const u = (t - x0) / h;
        const u2 = u * u;
        const u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * slope(i - 1) * h + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * slope(i) * h;
      }
    }
    return pts[pts.length - 1][1];
  };
}

/* ---------------- where things are ---------------- */

/** Its navy, as the flat drawing's feathers in the soft light. */
const NAVY = '#1b2344';
/** The middle of its head on the grid, and in the world (up from the ground, toward the viewer). */
const HEAD_MID = 21.8;
const HEAD_AT = new Vector3(0, 61.6 - HEAD_MID, 3.2);
/** Its face is flatter than its round head is wide, as an owl's is; the back of its head a little rounder. */
const HEAD_FRONT = 0.8;
const HEAD_BACK = 0.9;
/** The body is deep as well as wide (a little less), thinner toward its top behind the head, its front more. */
const bodyDepth = (y: number) => lerp(0.86, 0.7, smooth(22, 37, y));
const backDepth = (y: number) => lerp(0.88, 0.78, smooth(22, 37, y));
// The face sits in front of the head's outline, so it is pressed on a touch smaller (FACE_SCALE) and higher (FACE_DROP)
// to come out at the flat face's size and place through the camera's perspective (as the panda's); the belly, further
// forward still under the camera's slight look down, a little higher (BELLY_LIFT).
const FACE_SCALE = 0.95;
const FACE_DROP = 0.45;
const faceX = (gx: number) => (gx - 32) * FACE_SCALE;
const faceY = (gy: number) => (HEAD_MID - gy) * FACE_SCALE + FACE_DROP;
const BELLY_SCALE = 0.96;
const BELLY_LIFT = 1.5;
/** The neck it turns its head about (the flat drawing's head origin), and its feet: across, the ankle's height, forward. */
const NECK = new Vector3(0, 28.4, 3);
const FOOT = { x: 5.8, y: 2.2, z: 4.4 };
/** Pupils follow the pointer this far in their big irises (the flat drawing's travel, a touch less). */
const TRAVEL = { x: 1.6, y: 1.5 };

// The waddle (../gaits/waddle.css, with the owl's numbers from its life.css): a 600 ms cycle that starts tipped onto
// its left foot (on our left) with the right one up, passes upright at a quarter, tips onto its right foot at half.
// Slow at each end of the rock and quickest passing upright, like a pendulum. A little less rock than the penguin's,
// its wings held out a little more.
const WADDLE = { rock: 5, bob: 0.7, lean: 2, lift: 3, tilt: 12, stride: 1.2, wing: 24, flap: 6, head: 3 };
const FROM_TIP = bezier(0.45, 0, 0.8, 0.55);
const TO_TIP = bezier(0.2, 0.45, 0.55, 1);
const CSS_EASE_OUT = bezier(0, 0, 0.58, 1);
const ROCK: Key[] = [[0, 1, FROM_TIP], [0.25, 0, TO_TIP], [0.5, -1, FROM_TIP], [0.75, 0, TO_TIP], [1, 1]];
const FOOT_LIFT: Key[] = [[0, 1, IN], [0.16, 0, LIN], [0.84, 0, CSS_EASE_OUT], [1, 1]];
const FOOT_SLIDE: Key[] = [[0, 0, IN], [0.16, 1, LIN], [0.84, -1, CSS_EASE_OUT], [1, 0]];
const SWAP: Key[] = [[0, -1], [0.5, 1], [1, -1]];
// Its wings (life.css): both flapping in the jump (ow-flap), out and flapping on the dance's beats, down on each beat
// and up beside its head between, overhead for the ta-da (ow-dance-wing), in degrees out from its side.
const FLAP: Key[] = [[0, 0], [0.14, 56], [0.28, 20], [0.42, 56], [0.56, 20], [0.7, 56], [0.86, 8], [1, 0]];
const DANCE_WING: Key[] = [
  [0, 0],
  [0.08, 90],
  ...[...BEATS_DOWN.map((at) => [at, 50] as Key), ...BEATS_UP.map((at) => [at, 118] as Key)].sort((a, b) => a[0] - b[0]),
  [0.82, 140],
  [0.92, 140],
  [1, 0],
];
const STRETCHING: Key[] = [[0, 0], [0.35, 1], [0.65, 1], [1, 0]];

// Napping it lies on its belly like a baby owl, fluffed up: tipped forward NAP_PITCH, flattened, laid on the ground
// and drawn back, its head at the front sunk into the fluffy feathers of its chest and turned to face the viewer, a
// foot stretched out behind. It lies turned to its right, so its body shows behind its head.
const NAP_PITCH = 1.45;
const NAP_TURN = -0.95;
const NAP_AT = new Vector3(0, 6.8, -19);
const NAP_FLAT = 0.6;
/** Where its neck goes lying down, in the world (before it turns), and so in its tipped torso. */
const NAP_NECK_AT = new Vector3(0, 3.6, 14);
const NAP_NECK = NAP_NECK_AT.clone().sub(NAP_AT).applyAxisAngle(new Vector3(1, 0, 0), -NAP_PITCH);
const NAP_FOOT = { x: 4.6, y: 1.2, z: -6.5, tip: -1.05 };

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);

/* ---------------- the wing ---------------- */

// A wing as the flat drawing's: from its shoulder (19.4, 31) down its side to scalloped flight feathers. Seen from the
// front it is the flat wing (its outer edge out past the body, its inner edge over the belly's side); in 3D it lies
// round the body's side and closes in again behind, as a folded wing does. t runs down its length 0…1 and an angle
// round it: across, s = cos (its inner edge -1 at the front, its back edge +1 behind), and through it, sin (its upper
// side +, its underside -). Its top is WING_TOP above the shoulder it turns about. Raised, it opens out flat.
const WING_L = 21.6;
const WING_TOP = 1.4;
const SHOULDER = { x: 12.6, y: 30.6 };
/** The flat wing's half width and how far its middle is out from the shoulder, down its length. */
const wingHalf = spline1([[0, 0.35], [0.05, 1.9], [0.12, 3], [0.25, 4], [0.45, 4.45], [0.65, 4.3], [0.82, 3.7], [0.94, 3.1], [1, 2.9]]);
const wingOut = spline1([[0, 0], [0.2, 1.6], [0.48, 2.7], [0.81, 3.2], [1, 3.4]]);
/** Opened out, it is this much broader than the flat wing. */
const SPREAD = 1.25;
const wingThick = (t: number) => 1.2 * Math.sqrt(Math.max(0, Math.sin(Math.PI * clamp01(t)))) * (1 - 0.4 * t);
/** Its tip cut into five rounded flight feathers (three toward the front, two round its side): how much shorter it is
 *  between them (and at its corners). */
const notch = (s: number, t: number) => smooth(0.76, 1, t) * 1.15 * (1 - Math.sqrt(Math.abs(Math.cos(2.5 * Math.PI * s))));
const FEATHER_GAPS = [-0.6, -0.2, 0.2, 0.6];

/** The wing's feathers as a texture round it: its upper side (left half) and its pale barred underside (right half).
 *  `upper` and `under` place a point of the flat wing (gx, gy) on it, as [s, t]. */
const WING_TEX = { w: 512, h: 512 };
type WingAt = (gx: number, gy: number) => [number, number];
function drawWing(ctx: CanvasRenderingContext2D, upper: WingAt, under: WingAt) {
  const { w, h } = WING_TEX;
  const o = OWL;
  const at = (s: number, t: number, below: boolean) => {
    const u = Math.acos(Math.max(-1, Math.min(1, s))) / (Math.PI * 2);
    return [(below ? 1 - u : u) * w, t * h] as const;
  };
  const line = (pts: [number, number][], below: boolean) => {
    ctx.beginPath();
    pts.forEach(([s, t], i) => {
      const [x, y] = at(s, t, below);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
  };
  const flat = (d: string, place: WingAt) => trace(d, 12).map((p) => place(p.x, p.y));
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Its upper side: soft rows of covert feathers, the line along them, and the flight feathers parted at its tip.
  ctx.strokeStyle = o.navyLight;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 6;
  for (const [t0, n] of [[0.3, 4], [0.5, 5], [0.68, 6]] as const) {
    for (let k = 0; k < n; k++) {
      const s0 = -0.88 + (1.76 * k) / (n - 1) + (n % 2 ? 0 : 0.05);
      const pts: [number, number][] = [];
      for (let i = 0; i <= 8; i++) {
        const s = s0 - 0.17 + (0.34 * i) / 8;
        pts.push([s, t0 + 0.03 * Math.sin((Math.PI * i) / 8)]);
      }
      line(pts, false);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = o.navyDeep;
  ctx.lineWidth = 8;
  for (const d of pieces(WING_COVERT)) {
    line(flat(d, upper), false);
    ctx.stroke();
  }
  for (const s of FEATHER_GAPS) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      const t = 0.74 + (0.25 * i) / 10;
      pts.push([s, t - notch(s, t) / WING_L]);
    }
    line(pts, false);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Its underside: the flat drawing's pale palm with its two bars, on the navy, and the flight feathers parted.
  const palm = flat(PALM, under);
  const [cx, cy] = at(-0.15, 0.45, true);
  const g = ctx.createRadialGradient(cx, cy - 40, 0, cx, cy - 40, 240);
  g.addColorStop(0, o.palm);
  g.addColorStop(1, o.palmDeep);
  ctx.fillStyle = g;
  line(palm, true);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = o.palmDeep;
  ctx.lineWidth = 11;
  for (const d of pieces(PALM_BARS)) {
    line(flat(d, under), true);
    ctx.stroke();
  }
  ctx.strokeStyle = o.navyDeep;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 7;
  for (const s of FEATHER_GAPS) {
    line([[s, 0.8], [s, 0.97]], true);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/* ---------------- the face, drawn as the flat owl's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 15, y: 8.2, w: 34, h: 26.4, px: 16 };
const P2 = (d: string) => new Path2D(d);
const DISC_PATH = P2(DISC);
const HAPPY = P2('M21.2 22.8Q25.2 17.8 29.2 22.8M34.8 22.8Q38.8 17.8 42.8 22.8');
const SHUT = P2('M21 21.4Q25.2 25.4 29.4 21.4M34.6 21.4Q38.8 25.4 43 21.4');
const GLARE_CUT = [P2(GLARE.cut), P2(mirror(GLARE.cut))];
const GLARE_BROW = [P2(GLARE.brow), P2(mirror(GLARE.brow))];
const GLARE_LINES = P2(`${GLARE.lines}${mirror(GLARE.lines)}`);

function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  const s = FACE.px;
  const o = OWL;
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
  const navy = (x: number, y: number, r: number) =>
    radial(x, y, r, [
      [0, o.navyLight],
      [0.5, o.navy],
      [1, o.navyDeep],
    ]);
  const iris = (x: number, y: number, r: number) =>
    radial(x, y, r, [
      [0, o.irisLight],
      [0.5, o.iris],
      [1, o.irisDeep],
    ]);
  const squash = (cx: number, cy: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1 - 0.92 * f.lid);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };

  // A soft gleam on its crown and the little feather marks there, as the flat drawing's.
  ctx.save();
  ctx.translate(24, 11);
  ctx.rotate(rad(-24));
  ctx.scale(5.6, 2.4);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = radial(0, 0, 1, [
    [0, 'rgb(255 255 255 / 0.45)'],
    [1, 'rgb(255 255 255 / 0)'],
  ]);
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = o.navyLight;
  ctx.lineWidth = 0.55;
  ctx.stroke(P2(CROWN_MARKS));
  ctx.globalAlpha = 1;

  // The pale heart of its facial disc: two rings of feathers round the eyes, meeting in a point under the beak.
  ctx.fillStyle = radial(28.4, 19.4, 20, [
    [0, o.light],
    [0.65, o.disc],
    [1, o.discShade],
  ]);
  ctx.fill(DISC_PATH);
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = o.light;
  ctx.lineWidth = 0.6;
  ctx.stroke(P2(DISC_LINES));
  ctx.globalAlpha = 1;

  if (f.eyes === 'glare') {
    // Cross: each big eye cut flat under a heavy brow slanting down to the beak, the pupil pressed up under it.
    owlEyes.forEach((e, i) =>
      squash(e.cx, e.cy, () => {
        ctx.save();
        ctx.clip(GLARE_CUT[i]);
        ctx.fillStyle = iris(e.cx - 1, e.cy - 1.8, 7.5);
        ctx.beginPath();
        ctx.arc(e.cx, e.cy, 5, 0, Math.PI * 2);
        ctx.fill();
        const x = e.cx + (i ? -0.4 : 0.4) + f.px * 0.6;
        const y = 21 + f.py * 0.3;
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(x, y, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = o.light;
        ctx.beginPath();
        ctx.arc(e.cx + (i ? -1 : 1.4) + f.px * 0.6, 22.4 + f.py * 0.3, 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }),
    );
    GLARE_BROW.forEach((b, i) => {
      ctx.fillStyle = navy(i ? 39 : 25, 16, 10);
      ctx.fill(b);
    });
    ctx.strokeStyle = o.navy;
    ctx.lineWidth = 0.6;
    ctx.stroke(GLARE_LINES);
  } else {
    // The soft shade round each eye socket.
    for (const e of owlEyes) {
      ctx.fillStyle = radial(e.cx, e.cy, 6.4, [
        [0.7, 'rgb(205 211 232 / 0)'],
        [1, 'rgb(205 211 232 / 0.9)'],
      ]);
      ctx.beginPath();
      ctx.arc(e.cx, e.cy, 6.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (f.eyes === 'open') {
      for (const e of owlEyes) {
        squash(e.cx, e.cy + e.ry * 0.1, () => {
          const ring = new Path2D();
          ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
          ctx.fillStyle = iris(e.cx - 1, e.cy - 1.8, 7.5);
          ctx.fill(ring);
          ctx.save();
          ctx.clip(ring);
          ctx.fillStyle = C.ink;
          ctx.beginPath();
          ctx.ellipse(e.cx + f.px * TRAVEL.x, e.cy + f.py * TRAVEL.y, e.pupil?.rx ?? 2.75, e.pupil?.ry ?? 2.9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = o.light;
          ctx.beginPath();
          ctx.arc(e.cx + e.glint.dx, e.cy + e.glint.dy, e.glint.r, 0, Math.PI * 2);
          ctx.fill();
          if (e.glint2) {
            ctx.globalAlpha = 0.8;
            ctx.beginPath();
            ctx.arc(e.cx + e.glint2.dx, e.cy + e.glint2.dy, e.glint2.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        });
      }
    } else {
      ctx.strokeStyle = o.navy;
      ctx.lineWidth = f.eyes === 'happy' ? 1.9 : 1.6;
      ctx.stroke(f.eyes === 'happy' ? HAPPY : SHUT);
    }
  }

  // Rosy cheeks at the edge of the disc.
  for (const cx of [20.6, 43.4]) {
    ctx.save();
    ctx.translate(cx, 27.4);
    ctx.scale(f.swell * 2.8, f.swell * 1.7);
    ctx.globalAlpha = f.blush;
    ctx.fillStyle = radial(0, 0, 1, [
      [0, o.blush],
      [1, 'rgb(255 140 152 / 0)'],
    ]);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Grinning (and yawning), its beak open: the mouth and its tongue, under the beak that stands out from the face.
  if (f.mouth === 'grin') {
    ctx.fillStyle = o.mouth;
    ctx.fill(P2(GRIN_MOUTH));
    ctx.fillStyle = o.tongue;
    ctx.beginPath();
    ctx.ellipse(32, 31.4, 1.5, 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The belly as the flat drawing paints it: slate blue, rows of pale chevrons, a shade along its bottom, and a soft
 *  shadow under the chin. */
const BELLY_BOX = { x: 18, y: 30, w: 28, h: 31, px: 12 };
function drawBelly(ctx: CanvasRenderingContext2D) {
  const s = BELLY_BOX.px;
  const o = OWL;
  ctx.setTransform(s, 0, 0, s, -BELLY_BOX.x * s, -BELLY_BOX.y * s);
  ctx.lineCap = 'round';
  const g = ctx.createRadialGradient(29, 38.6, 0, 29, 38.6, 22);
  g.addColorStop(0, o.bellyLight);
  g.addColorStop(0.55, o.belly);
  g.addColorStop(1, o.bellyDeep);
  ctx.fillStyle = g;
  ctx.fill(P2(BELLY));
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = o.chevron;
  ctx.lineWidth = 0.85;
  ctx.stroke(P2(CHEVRONS));
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = o.bellyDeep;
  ctx.fill(P2(BELLY_SHADE));
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(32, 34.6);
  ctx.scale(11.6, 3);
  const chin = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  chin.addColorStop(0, 'rgb(13 17 38 / 0.55)');
  chin.addColorStop(1, 'rgb(13 17 38 / 0)');
  ctx.fillStyle = chin;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The fluffy chest feathers it sinks its head into to nap: belly blue, pale feather tips. */
function drawFluff(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, OWL.bellyLight);
  g.addColorStop(0.5, OWL.belly);
  g.addColorStop(1, OWL.bellyDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = OWL.chevron;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = w * 0.018;
  ctx.lineCap = 'round';
  // Arcs round the front of each puff (a sphere's front is at u = 0.25).
  for (const [u, v] of [[0.19, 0.36], [0.31, 0.36], [0.25, 0.5], [0.15, 0.52], [0.35, 0.52]]) {
    ctx.beginPath();
    ctx.moveTo((u - 0.035) * w, v * h);
    ctx.quadraticCurveTo(u * w, (v - 0.07) * h, (u + 0.035) * w, v * h);
    ctx.stroke();
  }
}

/** Its plumage, a tile repeated over its head and body: soft rows of feathers lapping like tiles, a little paler at
 *  each feather's rounded edge and a little deeper under it. */
function drawPlumage(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  // Two rows of two feathers, the second row half a feather along (so the tile repeats as bricks).
  for (const [cx, cy] of [[0.25, 0.25], [0.75, 0.25], [0, 0.75], [0.5, 0.75], [1, 0.75]]) {
    const x = cx * w;
    const y = cy * h;
    const r = w * 0.27;
    const g = ctx.createLinearGradient(0, y - r * 0.2, 0, y + r * 0.95);
    g.addColorStop(0, 'rgb(13 17 38 / 0)');
    g.addColorStop(1, 'rgb(13 17 38 / 0.22)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = 'rgb(122 136 200 / 0.24)';
    ctx.lineWidth = w * 0.035;
    ctx.beginPath();
    ctx.arc(x, y, r, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
}

/* ---------------- the model ---------------- */

function buildOwl(
  faceTexture: Texture,
  bellyTexture: Texture,
  wingTexture: { ctx: CanvasRenderingContext2D; t: Texture },
  fluffTexture: Texture,
  plumage: Texture,
) {
  const unit = new SphereGeometry(1, 36, 24);
  const feathers = {
    color: NAVY,
    roughness: 0.64,
    sheen: 0.75,
    sheenRoughness: 0.45,
    sheenColor: '#5866b4',
    clearcoat: 0.12,
    clearcoatRoughness: 0.6,
  };
  const navy = new MeshPhysicalMaterial(feathers);
  /** The plumage of its head and body: the feathers' tile, repeated so each feather is about three units across. */
  const plumed = (u: number, v: number) => {
    const map = plumage.clone();
    map.wrapS = map.wrapT = RepeatWrapping;
    map.repeat.set(u, v);
    map.needsUpdate = true;
    return new MeshPhysicalMaterial({ ...feathers, color: '#ffffff', map });
  };
  const wingMat = new MeshPhysicalMaterial({ ...feathers, color: '#ffffff', map: wingTexture.t });
  const slate = new MeshPhysicalMaterial({ color: OWL.belly, roughness: 0.8, sheen: 0.6, sheenRoughness: 0.5, sheenColor: '#c4cbef' });
  const fluffMat = new MeshPhysicalMaterial({ color: '#ffffff', map: fluffTexture, roughness: 0.85, sheen: 0.45, sheenRoughness: 0.5, sheenColor: '#c3cbf0' });
  const orange = new MeshPhysicalMaterial({ color: OWL.beak, roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.35 });
  const orangeDeep = new MeshPhysicalMaterial({ color: OWL.beakDeep, roughness: 0.5, clearcoat: 0.2 });
  const footMat = new MeshPhysicalMaterial({ color: OWL.foot, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  const talonMat = new MeshStandardMaterial({ color: OWL.talon, roughness: 0.35 });
  const decal = (map: Texture, glow = 0.14) =>
    new MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.78,
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: glow,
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
  /** A feather or claw: a tube along a curve, tapering to its tip, flattened through by `flat`. */
  const taper = (from: Vector3, ctrl: Vector3, to: Vector3, r: number, flat: number, mat: Material, end = 0.06, narrow = true) => {
    const curve = new QuadraticBezierCurve3(from, ctrl, to);
    const n = 16;
    const geo = new TubeGeometry(curve, n, r, 12);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = Math.floor(i / 13) / n;
      const at = curve.getPointAt(u);
      const k = (1 - (1 - end) * u ** 1.2) * (narrow ? Math.min(1, 0.55 + 2.2 * u) : 1);
      p.setXYZ(i, at.x + (p.getX(i) - at.x) * k, at.y + (p.getY(i) - at.y) * k, at.z + (p.getZ(i) - at.z) * k * flat);
    }
    geo.computeVertexNormals();
    return new Mesh(geo, mat);
  };

  /**
   * A flat shape puffed up into a pillow: its outline (star-shaped about `center`) drawn in to the middle in rings,
   * rounding up to `thick` in front and behind, then bent by `bend`.
   */
  const pillow = (outline: Vector2[], center: Vector2, thick: number, bend: (v: Vector3) => void, rings = 7) => {
    const ring = outline.slice();
    if (ring[0].distanceTo(ring[ring.length - 1]) < 1e-3) ring.pop();
    let area = 0;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      area += a.x * b.y - b.x * a.y;
    });
    if (area < 0) ring.reverse();
    const n = ring.length;
    const pos: number[] = [];
    const v = new Vector3();
    const put = (k: number, sign: number) => {
      const a = (k / rings) * (Math.PI / 2);
      for (const q of ring) {
        v.set(center.x + (q.x - center.x) * Math.cos(a), center.y + (q.y - center.y) * Math.cos(a), sign * thick * Math.sin(a));
        bend(v);
        pos.push(v.x, v.y, v.z);
      }
    };
    for (let k = 0; k < rings; k++) put(k, 1);
    for (let k = 1; k < rings; k++) put(k, -1);
    for (const sign of [1, -1]) {
      v.set(center.x, center.y, sign * thick);
      bend(v);
      pos.push(v.x, v.y, v.z);
    }
    const front = (k: number, i: number) => k * n + (i % n);
    const back = (k: number, i: number) => (k === 0 ? i % n : rings * n + (k - 1) * n + (i % n));
    const apexF = rings * n + (rings - 1) * n;
    const apexB = apexF + 1;
    const index: number[] = [];
    for (let k = 0; k < rings - 1; k++) {
      for (let i = 0; i < n; i++) {
        index.push(front(k, i), front(k, i + 1), front(k + 1, i), front(k + 1, i), front(k, i + 1), front(k + 1, i + 1));
        index.push(back(k, i), back(k + 1, i), back(k, i + 1), back(k + 1, i), back(k + 1, i + 1), back(k, i + 1));
      }
    }
    for (let i = 0; i < n; i++) {
      index.push(front(rings - 1, i), front(rings - 1, i + 1), apexF);
      index.push(back(rings - 1, i), apexB, back(rings - 1, i + 1));
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };

  // The figure stands on the ground at its middle. Its torso lies down to nap; inside it the body sways (about the
  // ground under its middle) and rocks as it waddles (about the foot it stands on), and breathes. Its feet stand in
  // the torso, outside the rocking body, so they stay put on the ground while it rolls over them.
  const fig = new Group();
  const torso = new Group();
  fig.add(torso);
  const sway = new Group();
  torso.add(sway);
  const rock = new Group();
  sway.add(rock);
  const breath = new Group();
  rock.add(breath);
  const shape = new Group(); // the body itself (and its wings), fluffed and flattened as it lies down
  breath.add(shape);

  // The flat drawing's egg of a body turned round its middle, a little less deep than wide, thinner toward its top so
  // its head stands out in front.
  const bodyProfile = profileOf(BODY, 61.6);
  const bodyPts = new SplineCurve(bodyProfile).getPoints(64);
  const bodyGeo = new LatheGeometry(bodyPts, 64, Math.PI);
  {
    const p = bodyGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      p.setZ(i, z * (z > 0 ? bodyDepth(p.getY(i)) : backDepth(p.getY(i))));
    }
    relight(bodyGeo, bodyPts.length, latheSeam(64, bodyPts.length));
  }
  const trunk = new Mesh(bodyGeo, plumed(15, 7));
  shape.add(trunk);
  /** How far forward the body's surface is at a point of its front, and the outward normal there. */
  const bodyZ = (x: number, y: number) => bodyDepth(y) * Math.sqrt(Math.max(0, radiusAt(bodyProfile, y) ** 2 - x * x));
  const surface = (x: number, y: number) => {
    const e = 0.05;
    const n = new Vector3(-(bodyZ(x + e, y) - bodyZ(x - e, y)) / (2 * e), -(bodyZ(x, y + e) - bodyZ(x, y - e)) / (2 * e), 1).normalize();
    return { at: new Vector3(x, y, bodyZ(x, y)), n };
  };
  // Its belly, pressed on from the front.
  trunk.updateMatrixWorld(true);
  {
    const b = BELLY_BOX;
    const midY = 61.6 - (b.y + b.h / 2) + BELLY_LIFT;
    shape.add(new Mesh(new DecalGeometry(trunk, new Vector3(0, midY, 11), new Euler(), new Vector3(b.w * BELLY_SCALE, b.h, 24)), decal(bellyTexture, 0.05)));
  }
  // A short fan of a tail low at the back: three rounded feathers pointing back and down.
  {
    const tail = new Group();
    const y = 6.4;
    tail.position.set(0, y, -radiusAt(bodyProfile, y) * backDepth(y) + 3.2);
    tail.rotation.x = -0.6;
    for (const k of [-1, 0, 1]) {
      const fan = new Group();
      fan.rotation.y = k * 0.36;
      fan.rotation.z = k * 0.12;
      const f = ball(navy, 0, 0, -4.3, 1.55, 0.5, 4.4);
      fan.add(f);
      tail.add(fan);
    }
    shape.add(tail);
  }
  // Cross, its feathers ruffle up at its sides: spikes standing out of its flanks (the flat drawing's three a side).
  const ruffle = new Group();
  const headRuffle = new Group();
  const spike = (parent: Group, base: Vector3, tip: Vector3, r: number) => {
    const dir = tip.clone().sub(base);
    const len = dir.length();
    const m = new Mesh(new ConeGeometry(r, len, 10), navy);
    m.position.copy(base).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(Y_AXIS, dir.normalize());
    m.scale.z = 0.6;
    parent.add(m);
  };
  for (const side of [-1, 1]) {
    for (const [by, tx, ty] of [[18.8, 18.9, 18.2], [15.6, 19.0, 14.8], [12.6, 17.7, 12.0]]) {
      const x = side * 15.4;
      const base = new Vector3(x, by, bodyZ(x, by) - 1.2);
      spike(ruffle, base, new Vector3(side * tx, ty, base.z - 0.4), 1.25);
    }
  }
  ruffle.visible = false;
  shape.add(ruffle);

  // Wings from its shoulders: each lies round its side as the flat drawing's hangs, standing out from the body at its
  // side and ending in scalloped flight feathers. Each turns at its shoulder (out, up to wave, flapping), opening out
  // flat as it rises, and inside, a twist about its length shows its pale barred underside.
  /**
   * The middle of the left wing at (s, t), lying round the body, and its outward direction there (x outward). Round
   * the body's ellipse at that height from its inner edge in front (where the flat wing's inner edge is seen) past
   * its side (where the flat wing's outer edge is, standing out from the body) to its back edge, close to the body
   * again behind.
   */
  const wingMid = (s: number, t: number) => {
    const y = SHOULDER.y + WING_TOP - t * WING_L + notch(s, t);
    const r = Math.max(4, radiusAt(bodyProfile, y));
    const gIn = wingThick(t) + 0.35;
    const outer = SHOULDER.x + wingOut(t) + wingHalf(t);
    const inner = SHOULDER.x + wingOut(t) - wingHalf(t);
    const normal = (b: number) => new Vector3(Math.cos(b) / r, 0, Math.sin(b) / ((b > 0 ? bodyDepth(y) : backDepth(y)) * r)).normalize();
    // Its inner edge: where, gIn off the body, it is seen as far in as the flat wing's.
    let lo = 0;
    let hi = Math.PI / 2;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      if (r * Math.cos(mid) + gIn * normal(mid).x > inner) lo = mid;
      else hi = mid;
    }
    const bIn = lo;
    const bOut = -(0.3 + 0.55 * Math.sin(Math.PI * t));
    const b = lerp(bIn, bOut, (s + 1) / 2);
    const dz = b > 0 ? bodyDepth(y) : backDepth(y);
    const w = b > 0 ? 1 - smooth(0, bIn, b) : 1 - smooth(0, -bOut, -b);
    const n = normal(b);
    const gap = gIn + Math.max(0, outer - r - gIn) * w;
    return { at: new Vector3(r * Math.cos(b), y, dz * r * Math.sin(b)).addScaledVector(n, gap), n };
  };
  /** Where a point of the flat wing (gx, gy) lies on the wing round the body, and on the wing opened out, as [s, t]. */
  const tOf = (gy: number) => clamp01((WING_TOP + gy - 31) / WING_L);
  const upperAt: WingAt = (gx, gy) => {
    const t = tOf(gy);
    const want = 32 - gx;
    let prev = { s: -1, x: wingMid(-1, t).at.x };
    for (let k = 1; k <= 40; k++) {
      const s = -1 + k / 20;
      const x = wingMid(s, t).at.x;
      if (x < prev.x) break;
      if (x >= want) return [lerp(prev.s, s, (want - prev.x) / (x - prev.x || 1)), t];
      prev = { s, x };
    }
    return [prev.s, t];
  };
  const underAt: WingAt = (gx, gy) => {
    const t = tOf(gy);
    return [(32 - gx - SHOULDER.x - wingOut(t)) / (wingHalf(t) * SPREAD), t];
  };
  drawWing(wingTexture.ctx, upperAt, underAt);
  wingTexture.t.needsUpdate = true;
  // Folded when cross: each down its side and across its belly (the flat drawing's), the left one lower and on top.
  const FOLDS: Record<string, [number, number][]> = {
    '-1': [[-12.8, 30.6], [-15.4, 26.2], [-13.2, 21.8], [-7.4, 19.2], [0, 18.6], [8.6, 19]],
    '1': [[12.8, 30.6], [15.6, 27], [13.6, 23.2], [6, 21.4], [-2, 21.2], [-7.6, 21.4]],
  };
  const NT = 56;
  const NA = 40;
  const wing = (side: -1 | 1) => {
    const shoulder = new Group();
    const rest = new Vector3(side * SHOULDER.x, SHOULDER.y, wingMid(-0.3, WING_TOP / WING_L).at.z);
    shoulder.position.copy(rest);
    const pos: number[] = [];
    const open: number[] = [];
    const uv: number[] = [];
    const canon: number[] = [];
    for (let j = 0; j <= NT; j++) {
      const t = j / NT;
      const th = wingThick(t);
      for (let i = 0; i <= NA; i++) {
        const phi = (i / NA) * Math.PI * 2;
        const s = Math.cos(phi);
        const b = Math.sin(phi);
        const { at, n } = wingMid(s, t);
        pos.push(side * (at.x + n.x * b * th) - rest.x, at.y - rest.y, at.z + n.z * b * th - rest.z);
        // Opened out: flat across, a little cupped, facing the front.
        const a = s * wingHalf(t) * SPREAD;
        open.push(side * (SHOULDER.x + wingOut(t) + a) - rest.x, at.y - rest.y, 1.2 - 0.045 * a * a + b * th);
        uv.push(i / NA, 1 - t);
        canon.push(s, t, b);
      }
    }
    const seam = (j: number) => [j * (NA + 1), j * (NA + 1) + NA] as [number, number];
    const grid = (flip: boolean) => {
      const index: number[] = [];
      for (let j = 0; j < NT; j++) {
        for (let i = 0; i < NA; i++) {
          const a = j * (NA + 1) + i;
          const b = a + 1;
          const c = a + NA + 1;
          const d = c + 1;
          if (flip) index.push(a, b, c, b, d, c);
          else index.push(a, c, b, b, c, d);
        }
      }
      return index;
    };
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geo.setIndex(grid(false));
    relight(geo, NT + 1, seam);
    // Its upper side must face out: check one point in the middle of it, and turn the grid over if not.
    {
      const k = (NT / 2) * (NA + 1) + NA / 4;
      const nrm = geo.attributes.normal;
      const want = wingMid(Math.cos(Math.PI / 2), 0.5).n;
      if (nrm.getX(k) * side * want.x + nrm.getZ(k) * want.z < 0) {
        geo.setIndex(grid(true));
        relight(geo, NT + 1, seam);
      }
    }
    const target = (positions: ArrayLike<number>) => {
      const bent = geo.clone();
      bent.setAttribute('position', new Float32BufferAttribute(Array.from(positions), 3));
      relight(bent, NT + 1, seam);
      const out = { position: bent.attributes.position, normal: bent.attributes.normal };
      bent.dispose();
      return out;
    };

    // Folded over its belly: the same wing laid along a path down its side and across, its upper side out, as a morph
    // target in the shoulder's own space.
    const folded = (() => {
      const path = new SplineCurve(FOLDS[side].map(([x, y]) => new Vector2(x, y))).getSpacedPoints(64);
      const lift = side < 0 ? 2.1 : 1.4;
      const pts = path.map((q) => surface(q.x, q.y));
      const along = pts.map((q) => q.at.clone().addScaledVector(q.n, lift));
      const lengths = [0];
      for (let i = 1; i < along.length; i++) lengths.push(lengths[i - 1] + along[i].distanceTo(along[i - 1]));
      const total = lengths[lengths.length - 1];
      const frame = (d: number) => {
        let i = 0;
        while (i < lengths.length - 2 && lengths[i + 1] < d) i++;
        const k = clamp01((d - lengths[i]) / (lengths[i + 1] - lengths[i] || 1));
        const tangent = along[i + 1].clone().sub(along[i]).normalize();
        const n = pts[i].n.clone().lerp(pts[i + 1].n, k);
        n.sub(tangent.clone().multiplyScalar(n.dot(tangent))).normalize();
        return { at: along[i].clone().lerp(along[i + 1], k), tangent, n, b: new Vector3().crossVectors(n, tangent) };
      };
      const out = new Float32Array(pos.length);
      const v = new Vector3();
      for (let i = 0; i < canon.length / 3; i++) {
        const s = canon[i * 3];
        const t = canon[i * 3 + 1];
        const b = canon[i * 3 + 2];
        const f = frame(clamp01(t - notch(s, t) / WING_L) * total);
        v.copy(f.at)
          .addScaledVector(f.b, side * s * wingHalf(t) * 0.7)
          .addScaledVector(f.n, b * wingThick(t) * 0.8)
          .sub(rest);
        out.set([v.x, v.y, v.z], i * 3);
      }
      return target(out);
    })();
    const opened = target(open);
    geo.morphAttributes.position = [folded.position, opened.position];
    geo.morphAttributes.normal = [folded.normal, opened.normal];
    const mesh = new Mesh(geo, wingMat);
    shoulder.add(mesh);
    shape.add(shoulder);
    // Its length opened out, from the shoulder to the middle of its tip: what it twists about to show its underside.
    const axis = new Vector3(side * wingOut(1), WING_TOP - WING_L, 1.2).normalize();
    return { shoulder, mesh, rest, axis };
  };
  const wingL = wing(-1);
  const wingR = wing(1);

  // Napping: the fluffy feathers of its chest, puffed up round its chin (placed where the head sinks into them).
  const fluff = new Group();
  for (const [x, y, z, s] of [
    [-12, 2.8, 5.8, 4],
    [-6, 3.4, 9.4, 4.6],
    [0, 3.7, 10.8, 4.8],
    [6, 3.5, 9.6, 4.7],
    [12, 3.2, 6.8, 4.5],
    [16.6, 3, 2.2, 4.2],
    [-8.6, 4.4, 3.4, 4.6],
    [8.6, 4.6, 3.6, 4.8],
    [13.4, 4.2, -2.4, 4.4],
  ]) {
    const puff = ball(fluffMat, x, y - 0.3, z, s * 1.12, s * 0.76, s);
    puff.rotation.y = -x * 0.04;
    fluff.add(puff);
  }
  fluff.position.set(NAP_NECK_AT.x, 0, NAP_NECK_AT.z);
  fluff.rotation.y = -NAP_TURN;
  fluff.visible = false;
  fig.add(fluff);

  // Feet: three plump marigold toes splayed forward from a round pad, each tipped with a little dark talon curling
  // down to the ground; set in front of the bottom of its belly. A short feathered leg rises from each into the body,
  // seen only when a foot kicks or tucks up.
  const foot = (side: -1 | 1) => {
    const ankle = new Group();
    ankle.position.set(side * FOOT.x, FOOT.y, FOOT.z);
    const sole = new Group(); // tucked up in a jump, squashed a little
    ankle.add(sole);
    const leg = new Mesh(new CapsuleGeometry(1.9, 3.4, 6, 14), slate);
    leg.position.set(0, 3.6, -1.8);
    sole.add(leg);
    sole.add(ball(footMat, 0, 0.1, -0.5, 3.1, 1.95, 2.7)); // the pad
    for (const k of [-1, 0, 1]) {
      const toe = new Group();
      toe.position.set(k * 2.5, -0.85, 1.2 - Math.abs(k) * 0.5);
      toe.rotation.y = k * 0.34;
      toe.add(ball(footMat, 0, 0, 1.7, 1.38, 1.18, 2.35));
      toe.add(taper(new Vector3(0, 0.15, 3.6), new Vector3(0, 0.15, 4.6), new Vector3(0, -1.05, 4.85), 0.48, 0.85, talonMat, 0.1));
      sole.add(toe);
    }
    torso.add(ankle);
    return { ankle, sole, leg };
  };
  const footL = foot(-1);
  const footR = foot(1);

  // The head: the flat drawing's big round head turned round its middle, its face flatter than the back, a soft dip
  // pressed into its crown between the tufts. It turns about its neck.
  const neck = new Group();
  neck.position.copy(NECK);
  const head = new Group();
  const headProfile = profileOf(HEAD, HEAD_MID);
  const headPts = new SplineCurve(headProfile).getPoints(64);
  const headGeo = new LatheGeometry(headPts, 72, Math.PI);
  const crown = headProfile[headProfile.length - 1].y;
  {
    const p = headGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const dip = 1.3 * Math.exp(-((x / 3.2) ** 2)) * smooth(crown - 7, crown, y);
      p.setXYZ(i, x, y - dip, z * (z > 0 ? HEAD_FRONT : HEAD_BACK));
    }
    relight(headGeo, headPts.length, latheSeam(72, headPts.length));
  }
  const skull = new Mesh(headGeo, plumed(17, 7));
  head.add(skull);
  /** How far forward the head's surface is, at a point of its front. */
  const headZ = (x: number, y: number) => HEAD_FRONT * Math.sqrt(Math.max(0, radiusAt(headProfile, y) ** 2 - x * x));

  // Shapes that stand out from the face: a dome over one of the flat face's outlines, rising off the head's surface
  // toward a tip (the beak, and its lower half).
  const dome = (d: string, tip: [number, number], height: number, sink = 0.4, rings = 9) => {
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
  };
  // Its beak: highest near its top, so it curves down to its point like an owl's.
  const beak = new Mesh(dome(BEAK, [32, 26.6], 3.6), orange);
  head.add(beak);
  const lower = {
    smile: new Mesh(dome(LOWER_SMILE, [32, 29.9], 1.8), orangeDeep),
    grin: new Mesh(dome(LOWER_GRIN, [32, 32.6], 1.5), orangeDeep),
    frown: new Mesh(dome(LOWER_FROWN, [32, 30.6], 1.9), orangeDeep),
  };
  head.add(lower.smile, lower.grin, lower.frown);
  lower.grin.visible = lower.frown.visible = false;

  // Its ear tufts: the flat drawing's three-feathered tuft (the long feather leaning out), puffed up through its
  // middle and thin at its edges, swept back a little toward its tips and turned to follow the head's curve. Each stands
  // on a top corner of the head a little back from its face, its root hidden in it, and turns there to perk, droop and
  // flick.
  const tuft = (side: -1 | 1) => {
    const root = { x: 20.8, y: 12.6 };
    const mount = new Group();
    mount.position.set(side * (32 - root.x), HEAD_MID - root.y, 2.2);
    mount.rotation.set(-0.1, side * 0.22, 0, 'YXZ');
    const pivot = new Group();
    mount.add(pivot);
    const outline = trace(TUFT, 8).map((q) => new Vector2(-side * (q.x - root.x), root.y - q.y));
    const geo = pillow(outline, new Vector2(-side * (19.6 - root.x), root.y - 10.4), 1.25, (v) => {
      const h = Math.max(0, v.y + 1);
      v.z -= 0.028 * h * h;
    });
    pivot.add(new Mesh(geo, navy));
    head.add(mount);
    return pivot;
  };
  const tuftL = tuft(-1);
  const tuftR = tuft(1);

  // Cross: feathers standing up on its crown and sticking out at its cheeks (the flat drawing's ruffle).
  for (const [bx, by, tx, ty] of [[27.4, 9.4, 25.8, 5.4], [32, 9.4, 32, 4.4], [36.6, 9.4, 38.2, 5.4]]) {
    const x = bx - 32;
    const y = HEAD_MID - by;
    const z = Math.max(1, headZ(x, y) - 3.4);
    spike(headRuffle, new Vector3(x, y, z), new Vector3(tx - 32, HEAD_MID - ty, z + 0.6), 1.2);
  }
  for (const side of [-1, 1]) {
    for (const [by, ty] of [[24.6, 24.8], [28.2, 28.6]]) {
      const y = HEAD_MID - by;
      const x = side * 16.6;
      const z = Math.max(0.5, headZ(x, y) - 1.6);
      spike(headRuffle, new Vector3(x, y, z), new Vector3(side * 20.8, HEAD_MID - ty, z - 0.6), 1.15);
    }
  }
  headRuffle.visible = false;
  head.add(headRuffle);

  // The face, pressed onto the head from the front, as the flat drawing lays it out.
  head.updateMatrixWorld(true);
  const projector = new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2), 8);
  const size = new Vector3(FACE.w * FACE_SCALE, FACE.h * FACE_SCALE, 19);
  head.add(new Mesh(new DecalGeometry(skull, projector, new Euler(), size), decal(faceTexture)));

  // Napping: a bubble that grows from its beak, off to the side as the flat one.
  const bubble = new Group();
  bubble.position.set(faceX(34.2), faceY(27.4), headZ(faceX(34.2), faceY(27.4)) + 1.6);
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(2.6, -0.4, 1.4);
  film.scale.setScalar(5.4);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);

  head.position.copy(HEAD_AT).sub(NECK);
  neck.add(head);
  breath.add(neck);

  return { fig, torso, sway, rock, breath, shape, neck, head, wingL, wingR, footL, footR, tuftL, tuftR, lower, bubble, ruffle, headRuffle, fluff };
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
  const belly = canvasOf(BELLY_BOX.w * BELLY_BOX.px, BELLY_BOX.h * BELLY_BOX.px);
  drawBelly(belly.ctx);
  belly.t.needsUpdate = true;
  const wingTex = canvasOf(WING_TEX.w, WING_TEX.h);
  const fluffTex = canvasOf(256, 128);
  drawFluff(fluffTex.ctx);
  fluffTex.t.needsUpdate = true;
  const plumage = canvasOf(64, 64);
  drawPlumage(plumage.ctx);
  plumage.t.needsUpdate = true;
  const p = buildOwl(face.t, belly.t, wingTex, fluffTex.t, plumage.t);

  const gaze = new Euler();
  const qa = new Quaternion();
  const qb = new Quaternion();
  const stride = new Vector3();
  const napFoot = new Vector3();
  let doze = 0;
  let rockAngle = 0;
  let lastGait = 0;
  // Owls blink slowly: the lids close at an easy pace and open slower still (its life.css). The face is redrawn as
  // its own lid eases after the runtime's.
  let lastFace: Face | null = null;
  let lid = 0;
  let drawnLid = -1;
  const paint = () => {
    if (!lastFace) return;
    drawFace(face.ctx, { ...lastFace, lid });
    face.t.needsUpdate = true;
    drawnLid = lid;
  };

  /** Turns a wing: out from its side (degrees), opening out flat as it rises, tipped forward as it is raised high,
   *  folded when cross, twisted to show its underside. */
  const poseWing = (w: ReturnType<typeof buildOwl>['wingL'], side: -1 | 1, out: number, raised: number, twist: number, crossed: number) => {
    qa.setFromAxisAngle(Z_AXIS, side * rad(out));
    if (raised > 0) qa.premultiply(qb.setFromAxisAngle(X_AXIS, 0.3 * raised));
    w.shoulder.quaternion.copy(qa);
    w.mesh.quaternion.setFromAxisAngle(w.axis, twist);
    const m = w.mesh.morphTargetInfluences!;
    m[0] = crossed;
    m[1] = smooth(8, 60, out) * (1 - crossed);
  };

  const model: Model = {
    root: p.fig,
    bubble: p.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [19.4 + i * 4.4, 50 + i * 4.9, 8]), size: [4.2, 5, 5.8], nap: [-12, -22, 12] },
      notes: { at: [0, 1].map((i) => [20.8 + i * 5, 47.4 + i * 5.8, 6]), size: [6.2, 5.4] },
      shadow: { w: 34, d: 8, z: 2.5, napGrow: [0.65, 0.8], napZ: 1 },
      turn: { walk: 0.3, nap: NAP_TURN, yaw: 0.38, pitch: 0.2 },
    },
    drawFace(f: Face) {
      lastFace = f;
      paint();
      p.lower.smile.visible = f.mouth === 'smile';
      p.lower.grin.visible = f.mouth === 'grin';
      p.lower.frown.visible = f.mouth === 'frown';
    },
    apply(f) {
      const { lie, crossed } = f;
      const g = f.gait;
      lastGait = g;
      const walking = f.walking;

      // Its slow blink.
      lid = f.motion ? approach(lid, f.lid, f.dt, f.lid > lid ? 0.05 : 0.1) : f.lid;
      if (Math.abs(lid - drawnLid) > 0.004) paint();

      // The dance's bounce, from bob: up between the beats, squashed a little on each (ow-dance).
      let lift = 0;
      let sqx = 1;
      let sqy = 1;
      if (f.dance >= 0) {
        const b = f.bob;
        if (b > 0) lift = b <= 1.3 ? b * 2.15 : 2.8 + (b - 1.3) * 0.17;
        else {
          sqy = 1 + b * 0.027;
          sqx = 1 - b * 0.02;
        }
      }
      // Waking, it stretches up tall.
      const stretch = f.stretch >= 0 ? keys(STRETCHING, f.stretch, IN_OUT) : 0;
      sqy *= 1 + 0.03 * stretch;

      // The waddle: tipped onto one foot and back, about the foot it stands on (which lifts the body a little, as
      // the flat one bobs), leaning a touch the way it goes; the head bobbling against the rock.
      const r = walking ? keys(ROCK, g, LIN) : 0;
      rockAngle = rad(WADDLE.rock) * r;
      const pivot = r > 0 ? -FOOT.x : FOOT.x;
      const extra = (WADDLE.bob - FOOT.x * Math.sin(rad(WADDLE.rock))) * Math.abs(r);
      p.rock.rotation.z = rockAngle;
      p.rock.position.set(pivot * (1 - Math.cos(rockAngle)), -pivot * Math.sin(rockAngle) + extra, 0);
      const lean = walking ? -f.dir * rad(WADDLE.lean) : 0;
      p.sway.rotation.set(walking ? 0.04 : 0, 0, -rad(walking ? 0 : f.sway) + lean);
      p.sway.position.set(f.shake, lift, 0);
      p.sway.scale.set(sqx, sqy, sqx);
      p.breath.scale.set(f.bx, f.by, f.bx);

      // Lying down to nap: tipped onto its belly, fluffed out and flattened, laid on the ground and drawn back.
      p.torso.rotation.x = lie * NAP_PITCH;
      p.torso.position.copy(NAP_AT).multiplyScalar(lie);
      p.shape.scale.set(1 + 0.12 * lie, 1, 1 - (1 - NAP_FLAT) * lie);
      const fluffed = smooth(0.35, 0.9, lie);
      p.fluff.visible = fluffed > 0.01;
      p.fluff.scale.setScalar(Math.max(1e-3, fluffed));

      // The head: toward the pointer, tipped a long way over to wonder (as owls do), nodding off on its feet, bobbing
      // in the dance and bobbling in the waddle; lying down, the torso's tip is undone and the head turned back toward
      // the viewer, sunk into its chest.
      doze = approach(doze, f.asleep && !f.lying ? 1 : 0, f.dt, 0.2);
      const nod = doze * (f.motion ? 0.5 - 0.5 * Math.cos(((Math.max(0, f.age('is-asleep')) % 3.6) / 3.6) * Math.PI * 2) : 0.5);
      const bobble = walking ? -rad(WADDLE.head) * keys([[0, 1], [0.5, -1], [1, 1]], g, IN_OUT) : 0;
      const tilt = f.on('is-tilt') ? 15 / 9 : 1;
      gaze.set(f.pitch + doze * 0.1 + nod * 0.1, f.yaw, f.roll * tilt - rad(f.headRoll) + bobble, 'YXZ');
      p.neck.quaternion
        .setFromAxisAngle(X_AXIS, -lie * NAP_PITCH)
        .multiply(qb.setFromAxisAngle(Y_AXIS, -lie * NAP_TURN * 0.85))
        .multiply(qa.setFromAxisAngle(Z_AXIS, lie * 0.17))
        .multiply(qa.setFromAxisAngle(X_AXIS, lie * 0.1))
        .multiply(qa.setFromEuler(gaze));
      p.neck.position.lerpVectors(NECK, NAP_NECK, lie);
      p.neck.position.y -= doze * 1.6;
      p.head.scale.setScalar(1 - 0.12 * lie);

      // Its tufts perk and droop like ears (standing up straighter, leaning out), and flick; cross, they stand tall.
      const perk = lerp(f.perk, 0.9, crossed);
      p.tuftL.rotation.z = -rad(perk * 9 + f.flickL);
      p.tuftR.rotation.z = rad(perk * 9 + f.flickR);
      const ruffled = smooth(0.2, 0.9, crossed);
      for (const rf of [p.ruffle, p.headRuffle]) {
        rf.visible = ruffled > 0.01;
        rf.scale.setScalar(Math.max(1e-3, ruffled));
      }

      // Wings: lifted a little as it perks up; held out and swapping as it waddles; both flapping in the jump; the
      // left raised to wave, both up to stretch and flapping out in the dance (their pale undersides turned to the
      // front); folded over its belly when cross; along its sides to nap.
      const cheering = f.on('is-happy') && f.wave < 0 && f.stretch < 0 && f.dance < 0;
      const danceWing = f.dance >= 0 ? keys(DANCE_WING, f.dance, IN_OUT) : 0;
      const stretchR = f.stretch >= 0 ? keys(STRETCH, f.stretch, OUT) : 0;
      const raiseL = f.dance >= 0 ? danceWing : cheering ? 0 : f.raiseL;
      const raiseR = f.dance >= 0 ? danceWing : stretchR;
      const flap = f.jump >= 0 ? keys(FLAP, f.jump, IN_OUT) : 0;
      const hop = f.hop >= 0 ? 10 * Math.sin(Math.PI * f.hop) : 0;
      const swap = walking ? WADDLE.flap * keys(SWAP, g, IN_OUT) : 0;
      const held = walking ? WADDLE.wing : 0;
      const loose = (1 - crossed) * (1 - lie);
      const base = perk * 5 + held + flap + hop;
      const raisedL = clamp01(raiseL / 100) * loose;
      const raisedR = clamp01(raiseR / 100) * loose;
      const palmL = cheering ? 0 : smooth(0.25, 0.95, raisedL);
      const palmR = smooth(0.25, 0.95, raisedR);
      poseWing(p.wingL, -1, (base + swap + raiseL) * loose - 3 * lie, raisedL, -Math.PI * 0.9 * palmL, crossed * (1 - lie));
      poseWing(p.wingR, 1, (base - swap + raiseR) * loose - 3 * lie, raisedR, Math.PI * 0.9 * palmR, crossed * (1 - lie));

      // Feet: lifting in turn as it waddles (tipped up on their outer sides, swinging a little ahead the way it goes,
      // then sliding back under it), kicking out in the dance, tucked up in the jump, the right one stamping when
      // cross; napping, one stretched out behind (twitching in a dream), the other tucked under it.
      const c = Math.cos(f.facing);
      const s = Math.sin(f.facing);
      stride.set(f.dir * c, 0, f.dir * s);
      [p.footL, p.footR].forEach((ft, i) => {
        const side = i ? 1 : -1;
        let up = 0;
        let tiltZ = 0;
        let slide = 0;
        if (walking) {
          const ph = i ? g : (g + 0.5) % 1;
          const v = keys(FOOT_LIFT, ph, LIN);
          up = WADDLE.lift * v;
          tiltZ = side * rad(WADDLE.tilt) * v;
          slide = WADDLE.stride * 1.15 * keys(FOOT_SLIDE, ph, LIN);
        }
        const kick = i ? f.kickR : f.kickL;
        const k = Math.abs(kick) / 16;
        up += k * 2.5 + f.tuck * 1.6;
        tiltZ -= rad(kick);
        const stamp = i === 1 && !walking ? f.stomp : 0;
        up += stamp * 3.4;
        tiltZ += rad(14) * stamp;
        const a = ft.ankle;
        a.position.set(side * FOOT.x + stride.x * slide + side * k * 1.2, FOOT.y + up, FOOT.z + stride.z * slide + k * 1.6);
        a.rotation.set(-k * 0.35 - f.tuck * 0.35, 0, tiltZ);
        ft.sole.scale.y = 1 - 0.15 * f.tuck;
        ft.leg.visible = lie < 0.4;
        if (lie > 0) {
          const tucked = i === 0;
          a.position.lerp(napFoot.set(side * NAP_FOOT.x, NAP_FOOT.y + (tucked ? 2.4 : 0), NAP_FOOT.z + (tucked ? 3 : 0)), lie);
          a.rotation.x = lerp(a.rotation.x, NAP_FOOT.tip + (i ? rad(f.dream) * 2.5 : 0.2), lie);
          a.rotation.y = lerp(0, Math.PI - side * 0.25, lie);
          a.rotation.z *= 1 - lie;
          ft.sole.scale.setScalar(lerp(1 - 0.15 * f.tuck, tucked ? 0.8 : 1, lie));
        } else ft.sole.scale.set(1, 1 - 0.15 * f.tuck, 1);
      });
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return {
        gait: r(lastGait),
        rock: r(rockAngle),
        folded: r(p.wingL.mesh.morphTargetInfluences![0]),
        wingL: r(p.wingL.shoulder.rotation.z),
        doze: r(doze),
        lid: r(lid),
      };
    },
  };
  return model;
};
