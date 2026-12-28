/**
 * The Bunny in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * Built here from rounded shapes, with no files: the flat drawing's body and head turned round their middles (so the
 * front view keeps their outlines), navy fur with a soft sheen, a paler blue belly pressed onto the tummy, long cupped
 * ears with pink insides, a puffy white muzzle that stands out with a pink nose on it and two little front teeth
 * under it, a tuft on the crown, front paws, big hind feet with pink pads on their soles, and a white cotton tail. Its
 * face is the flat bunny's own face: the same paths, drawn into a texture and pressed onto the head (and onto the
 * muzzle, so its little smile and frown sit on it). Units are the flat drawing's 64-unit grid: x across from its
 * middle, y up from the ground under it, z toward the viewer.
 *
 * It is the first hopping model, so it is laid out to be read as a worked example:
 *  - Its parts are posed from four whole-body POSES (sitting, crouched on all fours, up on its hind feet, napping):
 *    each part's place in each pose is written down below, and `apply` blends them by how far the life has gone into
 *    each (stand, the dance's rise, lie). No part is rigidly chained to the body, so each pose can put it right.
 *  - The hop (../gaits/hop.css) is written out as keyframe tracks of the same numbers, on the same 600 ms cycle
 *    (`gait`): the whole figure springs, flies stretched long, lands nose down and squashes about a pivot low in its
 *    body; the hind legs kick back from the hip and their long feet unfold at the heel; the front legs tuck and reach.
 */
import {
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
  QuadraticBezierCurve3,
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
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type Model, type ModelFactory } from '../3d/kit';
import { IN, IN_OUT, LIN, OUT, approach, bezier, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { BUNNY, GLARE, bunnyEyes } from './art';

/* ---------------- the flat drawing's shapes ---------------- */

// The right halves of the flat drawing's body and head (art.tsx), top to bottom, to be turned round their middles.
const BODY = 'M32 34.2C40.6 34.2 46.6 42.2 46.6 50.6C46.6 57.4 41 61.2 32 61.2';
const HEAD = 'M32 14.6C40.4 14.6 46.4 19.8 46.4 26.6C46.4 33.6 40.2 38.6 32 38.6';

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
/** A profile for a lathe from the right half of a flat outline (top to bottom): across from x = 32, up from `base`. */
function profileOf(d: string, base: number) {
  return trace(d, 16)
    .map((p) => new Vector2(Math.max(0.01, p.x - 32), base - p.y))
    .reverse();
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
/** Recomputes a reshaped geometry's normals, matching them where its seams meet (vertices at the same place). */
function relight(g: BufferGeometry) {
  g.computeVertexNormals();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const groups = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    const list = groups.get(k);
    if (list) list.push(i);
    else groups.set(k, [i]);
  }
  const v = new Vector3();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    v.set(0, 0, 0);
    for (const i of list) v.add(new Vector3(n.getX(i), n.getY(i), n.getZ(i)));
    v.normalize();
    for (const i of list) n.setXYZ(i, v.x, v.y, v.z);
  }
  n.needsUpdate = true;
}
/** Decal geometry pressed onto a mesh, in its parent's space (the mesh's own place in its parent is all that counts). */
function decalOn(mesh: Mesh, at: Vector3, size: Vector3) {
  mesh.updateMatrix();
  mesh.matrixWorld.copy(mesh.matrix);
  return new DecalGeometry(mesh, at, new Euler(), size);
}

/* ---------------- where things are ---------------- */

/** The middle of its head on the grid; how deep the head and body are against their width. */
const HEAD_MID = 26.6;
const HEAD_DEPTH = 0.8;
const BODY_DEPTH = 0.86;
// The face sits in front of the head's outline, so it is pressed on a touch smaller (FACE_SCALE) and higher
// (FACE_DROP) to come out at the flat face's size and place through the camera's perspective (as the panda's).
const FACE_SCALE = 0.955;
const FACE_DROP = 0.65;
/** Where a point of the flat face lands on the head: across and up from the head's middle. */
const faceX = (gx: number) => (gx - 32) * FACE_SCALE;
const faceY = (gy: number) => (HEAD_MID - gy) * FACE_SCALE + FACE_DROP;
/** The neck it turns its head about (the flat drawing's --life-head-origin), and the head's middle from it. */
const HEAD_FROM_NECK = new Vector3(0, 10.4, 0.8);
/** How far the body rises up on its hind feet to dance (the flat drawing's --life-stand). */
const STAND = 8.5;
/** Where the body turns to crouch and lie down: its middle (the lathe's own heights run 0.4 to 27.4). */
const TRUNK_MID = 13.4;

type V3 = readonly [number, number, number];
type Side = -1 | 1;
const mx = (v: V3, s: Side): V3 => [v[0] * -s, v[1], v[2]]; // written for the left side (x < 0); s = 1 is the right

/**
 * The four poses, part by part (the left side's; the right is its mirror unless given). Positions are in the figure's
 * own frame; `heel` is where the hind foot's heel rests (the foot pivots there), `tail` is in the body's own frame.
 *  - SIT: the flat drawing's front view: upright, front paws on its tummy, big hind feet up before it, soles out.
 *  - CROUCH: on all fours, as the flat drawing's side figure (av-side, read off art.tsx with z = gx - 32): its body
 *    tipped long, head forward, front legs straight down, haunches round at its sides, long feet flat under them.
 *  - TALL: up on its hind feet to dance (av-stance): the body risen STAND units, legs under it, feet pointing out.
 *  - NAP: flopped on its tummy, the body lying out behind its head, which rests on its front paws; one hind foot
 *    stretched out behind it, sole up (av-nap, av-dream, av-nap-front).
 */
const SIT = {
  trunk: [0, TRUNK_MID, 0] as V3,
  tip: 0,
  shape: [1, 1, 1] as V3,
  neck: [0, 24.6, 1.2] as V3,
  shoulder: [-8.6, 21.8, 5.6] as V3,
  hip: [-9.4, 7.6, 2.2] as V3,
  heel: [-11.2, 1.1, 12.4] as V3,
  haunch: 1,
  tail: [14.8, 8.4 - TRUNK_MID, -8] as V3, // peeking out behind, low on its right (as the flat drawing's)
};
const CROUCH = {
  trunk: [0, 12.4, -1.6] as V3,
  tip: 1.35,
  shape: [1, 1.06, 1] as V3,
  neck: [0, 17.8, 12.4] as V3,
  head: 0.84, // its head drawn smaller side on, as the flat drawing's side figure has it
  shoulder: [-6.2, 14.6, 8.2] as V3,
  hip: [-11.4, 11.4, -8.6] as V3,
  heel: [-12.4, 0.3, -15.4] as V3,
  haunch: 1.12,
  tail: [0, -16.6, -8.6] as V3,
};
const TALL = {
  hip: [-6.8, 6.8, 0.8] as V3, // and up by the rise
  heel: [-6.6, 0.3, -3.4] as V3,
  haunch: 0.8,
};
const NAP = {
  trunk: [0, 9.2, -11] as V3,
  tip: 1.5,
  shape: [1.02, 1.12, 0.74] as V3,
  neck: [0.5, 4.4, 8.4] as V3,
  shoulder: [-5.4, 5.6, 4.4] as V3,
  hips: [[-8.6, 5.6, -18.5], [8.2, 6.5, -19.5]] as V3[],
  heels: [[-8.8, 0.3, -15.5], [9.4, 3.2, -26.5]] as V3[],
  haunch: 1,
  tail: [0, -12.5, -8] as V3,
};
/** It lies turned to its right (so its body shows behind its head, which turns back to the viewer). */
const NAP_TURN = -0.95;
/** How far it turns to stroll: nearly side on, as the flat drawing's side figure. */
const NAP_EAR_ROLL = 0.5;
const WALK_TURN = 1.3;

// Its arms (front legs): the way each points from its shoulder, and how long it is, in each pose (the left's).
const ARM = {
  rest: { dir: new Vector3(0.46, -0.74, 0.5).normalize(), length: 11.6 },
  cross: { dir: new Vector3(0.88, -0.22, 0.42).normalize(), length: 15, shoulder: [-9.2, 22.4, 6.4] as V3 },
  crossOver: { dir: new Vector3(-0.86, -0.2, 0.47).normalize(), length: 15, shoulder: [9.2, 22.6, 6.9] as V3 }, // the right, on top
  crouch: { dir: new Vector3(0.03, -0.985, 0.17).normalize(), length: 13.4 },
  nap: { dir: new Vector3(0.05, -0.3, 0.95).normalize(), length: 11.6 },
};
const ARM_LENGTH = 13; // the arm geometry's own length (scaled to each pose's)

// Its hind feet: how each foot is turned at its heel in each pose (the left's; the foot points along +z, sole down).
const q = (x: number, y: number, z: number, order: 'XYZ' | 'ZXY' | 'YXZ' = 'ZXY') => new Quaternion().setFromEuler(new Euler(x, y, z, order));
const FOOT_Q = {
  // Tipped up past upright onto its heel, sole out to the viewer, its top leaning out (the flat drawing's ±16°).
  sit: (s: Side) => q(rad(-96), -s * 0.1, -s * rad(16)),
  crouch: (s: Side) => q(0, s * 0.05, 0),
  tall: (s: Side) => q(0, -s * 0.14, 0),
  nap: (s: Side) => (s < 0 ? q(0, 0.1, 0) : q(Math.PI + 0.35, 0, -0.8)),
};

/* ---------------- motion, from its life.css and ../gaits/hop.css ---------------- */

// CSS's own easings, as hop.css names them.
const EASE_OUT = bezier(0, 0, 0.58, 1);
const SPRING = bezier(0.3, 0.6, 0.5, 1); // 0-10%: springing up
const SOAR = bezier(0.2, 0.5, 0.45, 1); // 10-25%: rising to the top
const FALL = bezier(0.55, 0, 0.8, 0.5); // 25-40%: coming down onto its front feet

// One hop in each 600 ms cycle (hop-body): springing up nose first (0-10%), flying stretched long (10-30%), landing on
// its front feet nose down (40%), squashing as the hind feet land (54%), then waiting crouched while the window glides
// on (it drifts back at the window's pace, so its feet keep still on the ground) until the next spring.
const HOP = {
  /** How far it drifts, back while it waits and forward in the air, either side (--hop-reach, hurrying). */
  reach: 5,
  reachHurry: 6.5,
  /** How high a hop rises (--hop-height); the pivot it pitches and squashes about (--hop-pivot-y: y up, z along). */
  height: 8,
  pivot: new Vector3(0, 61.6 - 58, 0),
};
const HOP_DRIFT: Key[] = [[0, -1, SPRING], [0.1, -0.7, SOAR], [0.25, 0, FALL], [0.4, 1, LIN], [0.54, 0.533], [0.66, 0.133], [0.76, -0.2], [1, -1]];
const HOP_LIFT: Key[] = [[0, 0, SPRING], [0.1, 0.28, SOAR], [0.25, 1, FALL], [0.4, 0.12, LIN], [0.54, 0], [1, 0]];
/** Pitch in the flat drawing's degrees (its side figure faces right): - nose up, + nose down. */
const HOP_PITCH: Key[] = [[0, 0, SPRING], [0.1, -7, SOAR], [0.25, -1.05, FALL], [0.4, 7, LIN], [0.54, 0], [1, 0]];
/** Stretch along its length, and up: long in the air (--hop-stretch 1.06), squashed landing (--hop-squash 0.9). */
const HOP_LONG: Key[] = [[0, 1, SPRING], [0.1, 0.97, SOAR], [0.25, 1.06, FALL], [0.4, 1, LIN], [0.54, 1.1], [0.66, 0.985], [0.76, 1], [1, 1]];
const HOP_TALL: Key[] = [[0, 1, SPRING], [0.1, 1.04, SOAR], [0.25, 0.94, FALL], [0.4, 1, LIN], [0.54, 0.9], [0.66, 1.015], [0.76, 1], [1, 1]];
// The hind legs (hop-back): pushing back off the ground, trailing behind in the air (--hop-kick 55°), then folding
// forward under the body to land. Their long feet (hop-back-low) unfold from the heel in the air (--hop-unfold 75°)
// and fold forward under it, quickly, so they never hang down long.
const HOP_BACK: Key[] = [[0, 0, EASE_OUT], [0.1, 16.5, LIN], [0.17, 46.75], [0.24, 55, IN_OUT], [0.31, 46.75, IN_OUT], [0.4, 16.5, IN_OUT], [0.48, -5.5, EASE_OUT], [0.66, 0, EASE_OUT], [1, 0]];
const HOP_UNFOLD: Key[] = [[0, 0, EASE_OUT], [0.1, 0, LIN], [0.17, 56.25], [0.24, 75, IN_OUT], [0.3, 67.5, IN], [0.36, -30.25, EASE_OUT], [0.44, -11], [0.56, 0, EASE_OUT], [1, 0]];
// The front legs (hop-front): tucked back as it springs (--hop-tuck 30°), reaching ahead to land (--hop-paw-reach 32°).
const HOP_FRONT: Key[] = [[0, 0, EASE_OUT], [0.1, 30, IN_OUT], [0.24, -19.2, EASE_OUT], [0.36, -32, IN], [0.44, -5.6], [0.58, 0, EASE_OUT], [1, 0]];
// Its head (hop-head) tips up taking off and down landing; its ears (hop-ear) stream back in the leap and flop
// forward on landing; its tail (hop-tail) flicks; its shadow (hop-shadow) shrinks as it leaves the ground.
const HOP_HEAD: Key[] = [[0, 0, EASE_OUT], [0.1, -5], [0.25, -2], [0.4, 3], [0.54, 6], [0.72, 0, EASE_OUT], [1, 0]];
const HOP_EAR: Key[] = [[0, 0, EASE_OUT], [0.12, -16], [0.3, -20, IN], [0.46, 7, EASE_OUT], [0.6, -4], [0.74, 0, EASE_OUT], [1, 0]];
const HOP_TAIL: Key[] = [[0, 0], [0.14, -14], [0.4, 6], [0.6, 0], [1, 0]];
const HOP_SHADOW: Key[] = [[0, 1, SPRING], [0.25, 0.7, FALL], [0.4, 0.96, LIN], [1, 1]];
// Dozing on its feet (hop-doze): the head nodding, every 3.6 s.
const DOZE: Key[] = [[0, 9], [0.45, 14], [0.6, 5], [1, 9]];

// Its arms, from its life.css: how far each turns up from where it rests (degrees), its short arms reaching higher
// than the panda's to bring a paw up beside its head: waving (bn-wave), cheering in the jump (bn-cheer), both paws in
// the wake-up stretch (bn-stretch) and in the dance, one then the other (bn-dance-left / -right).
const WAVE: Key[] = [[0, 0], [0.16, 160], [0.28, 141], [0.4, 162], [0.52, 141], [0.64, 162], [0.8, 152], [1, 0]];
const CHEER: Key[] = [[0, 0], [0.3, 160], [0.72, 160], [1, 0]];
const STRETCH: Key[] = [[0, 0], [0.35, 168], [0.65, 168], [1, 0]];
const STRETCH_BODY: Key[] = [[0, 0], [0.35, 1], [0.65, 1], [1, 0]]; // and its body stretching up tall
const BEATS = [0.125, 0.1875, 0.25, 0.3125, 0.375, 0.4375, 0.5, 0.5625, 0.625, 0.6875, 0.75];
const danceArm = (down: number, up: number): Key[] => [[0, 0], [0.08, 150], ...BEATS.map((at, i) => [at, i % 2 ? up : down] as Key), [0.82, 172], [0.92, 172], [1, 0]];
const DANCE_L = danceArm(166, 142);
const DANCE_R = danceArm(142, 166);
// Its ears, from its life.css (degrees out from the head's middle, either ear): a flick out with a bounce
// (bn-flick), bouncing with a hop or a jump (bn-ear-hop), and swinging to the dance's beat (bn-ear-dance: both lean
// the same way on screen, so these are clockwise degrees, left and right).
const FLICK: Key[] = [[0, 0], [0.25, 18], [0.42, 18], [0.7, -5], [1, 0]];
const EAR_HOP: Key[] = [[0, 0], [0.3, -5], [0.66, 15], [0.86, -4], [1, 0]];
const earDance = (a: number, b: number): Key[] => [[0, 0], ...[0.125, 0.25, 0.375, 0.5, 0.625, 0.75].map((at, i) => [at, i % 2 ? b : a] as Key), [0.82, a / 3], [0.92, a / 3], [1, 0]];
const EAR_DANCE_L = earDance(12, -10);
const EAR_DANCE_R = earDance(10, -12);
// Its cotton tail wiggles with a hop or a jump (bn-tail); its nose sniffs every few seconds (bn-sniff) and wiggles
// when an ear flicks or a note is filed (av-nose); cross, a huff puffs from its nose (bn-huff).
const TAIL_WIGGLE: Key[] = [[0, 0], [0.25, 14], [0.45, -10], [0.65, 14], [0.85, -10], [1, 0]];
const SNIFF: Key[] = [[0, 0], [0.03, 1], [0.05, -0.6], [0.07, 1], [0.1, 0], [1, 0]];
const WIGGLE: Key[] = [[0, 0], [0.2, 1], [0.4, 0], [0.6, 1], [0.8, 0], [1, 0]];
const HUFF_SHOW: Key[] = [[0, 0], [0.55, 0], [0.6, 0.95], [0.78, 0], [1, 0]];
const HUFF_GROW: Key[] = [[0, 0.4], [0.55, 0.4], [0.6, 1], [0.78, 1.3], [1, 1.3]];
const HUFF_GO: Key[] = [[0, 0], [0.6, 0], [0.78, 1], [1, 1]];
// The stamp of a hind foot when cross (life-stomp): lifted 3.4 and tipped out 14°.
const STOMP_LIFT = 3.4;

/* ---------------- the face, drawn as the flat bunny's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 17, y: 19, w: 30, h: 21, px: 16 };
const P2 = (d: string) => new Path2D(d);
const HAPPY = P2('M23.2 27.2Q26.2 23.4 29.2 27.2M34.8 27.2Q37.8 23.4 40.8 27.2');
const SHUT = P2('M23 26.2Q26.2 29.2 29.4 26.2M34.6 26.2Q37.8 29.2 41 26.2');
const GLARE_EYE = [P2(GLARE.eye), P2(mirror(GLARE.eye))];
const GLARE_BROW = P2(`${GLARE.brow}${mirror(GLARE.brow)}`);
const GLARE_CREASE = P2(`${GLARE.crease}${mirror(GLARE.crease)}`);
// On the muzzle: the line under its nose, the little curl of its smile, or a frown.
const PHILTRUM = P2('M32 32.1v1.2');
const SMILE = P2('M32 33.2c-.5.9-1.5 1.2-2.3.7M32 33.2c.5.9 1.5 1.2 2.3.7');
const FROWN = P2('M29.7 34.4Q32 32.8 34.3 34.4');
// Grinning (and yawning), its mouth open under the muzzle; its teeth stand out in front of it.
const GRIN = P2('M29.3 34h5.4c0 2.6-1.2 4.2-2.7 4.2s-2.7-1.6-2.7-4.2Z');
const TONGUE = P2('M30.4 37.4c.4-.7 1-1 1.6-1s1.2.3 1.6 1c-.4.5-1 .8-1.6.8s-1.2-.3-1.6-.8Z');

function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  const s = FACE.px;
  const p = BUNNY;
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

  if (f.eyes === 'glare') {
    // Cross: each eye cut flat under a lid slanting down to the nose, the pupil pressed up under it, heavy brows.
    [26.2, 37.8].forEach((cx, i) =>
      squash(cx, 26.5, () => {
        ctx.fillStyle = iris(cx - 0.8, 25.2, 5.6);
        ctx.fill(GLARE_EYE[i]);
        ctx.save();
        ctx.clip(GLARE_EYE[i]);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(cx + f.px * 0.6, 26.4 + f.py * 0.4, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = p.light;
        ctx.beginPath();
        ctx.arc(cx + (i ? -1.2 : 1.2), 27.6, 0.55, 0, Math.PI * 2);
        ctx.fill();
      }),
    );
    ctx.strokeStyle = p.navyDeep;
    ctx.lineWidth = 2.2;
    ctx.stroke(GLARE_BROW);
    ctx.strokeStyle = p.navyLight;
    ctx.lineWidth = 0.55;
    ctx.stroke(GLARE_CREASE);
  } else if (f.eyes === 'open') {
    for (const e of bunnyEyes) {
      squash(e.cx, e.cy + e.ry * 0.1, () => {
        // A warm glow about each eye, as if lit from within (av-calm).
        ctx.save();
        ctx.translate(e.cx, e.cy);
        ctx.scale(4.6, 4.9);
        ctx.fillStyle = radial(0, 0, 1, [
          [0.66, 'rgb(242 176 53 / 0.4)'],
          [1, 'rgb(242 176 53 / 0)'],
        ]);
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        const ring = new Path2D();
        ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = iris(e.cx - 0.2 * e.rx, e.cy - 0.4 * e.ry, 1.7 * e.ry);
        ctx.fill(ring);
        ctx.save();
        ctx.clip(ring);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse(e.cx + f.px * 1.1, e.cy + f.py, e.pupil?.rx ?? 1.9, e.pupil?.ry ?? 2.15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = p.light;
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
    ctx.strokeStyle = f.eyes === 'happy' ? C.marigold : C.smoke;
    ctx.lineWidth = f.eyes === 'happy' ? 1.7 : 1.4;
    ctx.stroke(f.eyes === 'happy' ? HAPPY : SHUT);
  }

  // Rosy cheeks.
  for (const cx of [21.4, 42.6]) {
    ctx.save();
    ctx.translate(cx, 31.4);
    ctx.scale(f.swell * 2.9, f.swell * 1.85);
    ctx.globalAlpha = f.blush;
    ctx.fillStyle = radial(0, 0, 1, [
      [0, p.blush],
      [1, 'rgb(255 134 166 / 0)'],
    ]);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (f.mouth === 'grin') {
    ctx.fillStyle = p.mouth;
    ctx.fill(GRIN);
    ctx.fillStyle = p.tongue;
    ctx.fill(TONGUE);
  }
  // On the muzzle (pressed onto its puffs as well as the head).
  ctx.strokeStyle = C.steel;
  ctx.lineWidth = 0.6;
  ctx.stroke(PHILTRUM);
  if (f.mouth === 'smile') ctx.stroke(SMILE);
  if (f.mouth === 'frown') {
    ctx.strokeStyle = p.navy;
    ctx.lineWidth = 0.85;
    ctx.stroke(FROWN);
  }
}

/** The pale blue belly as the flat drawing paints it, fading out at its edge. */
const BELLY = { x: 22, y: 39, w: 20, h: 22, px: 12 };
function drawBelly(ctx: CanvasRenderingContext2D) {
  const s = BELLY.px;
  ctx.setTransform(s, 0, 0, s, -BELLY.x * s, -BELLY.y * s);
  ctx.save();
  ctx.translate(32, 50.2);
  ctx.scale(8.8, 10);
  const g = ctx.createRadialGradient(-0.16, -0.28, 0, -0.16, -0.28, 1.24);
  g.addColorStop(0, 'rgb(183 192 234 / 0.95)');
  g.addColorStop(0.55, 'rgb(127 139 198 / 0.7)');
  g.addColorStop(1, 'rgb(127 139 198 / 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A puff of breath from its nose (bn-huff), drawn about its middle. */
function huffTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.setTransform(16, 0, 0, 16, 32 - 26.4 * 16, 32 - 35 * 16);
  ctx.fillStyle = '#ffffff';
  ctx.fill(P2('M26.6 33.6c-.9-.3-1.7.4-1.5 1.2-.8.2-1 1.2-.3 1.6.4.3 1 .2 1.3-.1.4.5 1.2.4 1.5-.1.5-.8-.1-1.8-1-2.6Z'));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/* ---------------- the model ---------------- */

/** Its long ear: wider above the middle, slim at the root, cupped in front with the flat drawing's pink inside. */
const EAR = { rx: 4, ry: 9.4, rz: 1.75, mid: 6.2, cup: 1.55, flop: rad(85), flopFrom: 5.5 };
function earGeometry(side: Side) {
  const g = new SphereGeometry(1, 44, 36);
  const p = g.attributes.position;
  const navy = new Color('#1f274f');
  const light = new Color(BUNNY.innerLight);
  const mid = new Color(BUNNY.inner);
  const deep = new Color(BUNNY.innerDeep);
  const colors: number[] = [];
  const c = new Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    // Where it is inside the pink oval (the flat drawing's: 2.1 by 6.9, its middle 0.8 lower): 0 at its middle, 1 at its rim.
    const d = Math.sqrt((x / 0.53) ** 2 + ((y + 0.085) / 0.74) ** 2);
    const inside = z > 0 ? 1 - smooth(0.25, 1, d) : 0;
    const taper = lerp(0.74, 1, smooth(-1, 0.1, y));
    p.setXYZ(i, EAR.rx * x * taper, EAR.mid + EAR.ry * y, EAR.rz * z - EAR.cup * inside * Math.max(0, z));
    const pink = z > -0.1 ? 1 - smooth(0.88, 1.04, d) : 0;
    c.copy(light).lerp(mid, smooth(0.1, 0.6, d)).lerp(deep, smooth(0.65, 1, d));
    c.lerp(navy, 1 - pink);
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(colors, 3));
  relight(g);
  // A morph that flops its top half out to the side (the curious tilt): bent round a circle from EAR.flopFrom up.
  const bent = g.clone();
  const b = bent.attributes.position;
  const length = EAR.mid + EAR.ry - EAR.flopFrom;
  const r = length / EAR.flop;
  for (let i = 0; i < b.count; i++) {
    const t = b.getY(i) - EAR.flopFrom;
    if (t <= 0) continue;
    const u = b.getX(i) * side; // outward
    const a = t / r;
    b.setXYZ(i, side * (r - (r - u) * Math.cos(a)), EAR.flopFrom + (r - u) * Math.sin(a), b.getZ(i));
  }
  relight(bent);
  g.morphAttributes.position = [bent.attributes.position];
  g.morphAttributes.normal = [bent.attributes.normal];
  return g;
}

/** A big hind foot: long, thicker at the heel, broad at the toes, its sole flat; it pivots at its heel (the origin). */
const FOOT = { rx: 4.3, ry: 2.15, rz: 6.6, y: 1.5, z: 6 };
const footWide = (u: number) => lerp(0.78, 1.05, (u + 1) / 2); // u: -1 at the heel … 1 at the toes
const footThick = (u: number) => lerp(1.18, 0.78, (u + 1) / 2);
function footGeometry() {
  const g = new SphereGeometry(1, 36, 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    p.setXYZ(i, FOOT.rx * x * footWide(z), FOOT.y + FOOT.ry * y * footThick(z) * (y < 0 ? 0.62 : 1), FOOT.z + FOOT.rz * z);
  }
  relight(g);
  return g;
}
/** A point on the sole, across and along the foot (from its heel), just out from it. */
function onSole(x: number, z: number) {
  const u = (z - FOOT.z) / FOOT.rz;
  const ux = x / (FOOT.rx * footWide(u));
  const uy = -Math.sqrt(Math.max(0, 1 - ux * ux - u * u));
  return new Vector3(x, FOOT.y + FOOT.ry * uy * footThick(u) * 0.62 - 0.12, z);
}

function buildBunny(faceTexture: Texture, bellyTexture: Texture) {
  const unit = new SphereGeometry(1, 36, 24);
  const fur = new MeshPhysicalMaterial({ color: '#1c2349', roughness: 0.66, sheen: 0.7, sheenRoughness: 0.42, sheenColor: '#5867bd' });
  const furLight = new MeshPhysicalMaterial({ color: '#36437f', roughness: 0.6, sheen: 0.8, sheenRoughness: 0.4, sheenColor: '#8090dc' });
  const earFur = new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.62, sheen: 0.55, sheenRoughness: 0.45, sheenColor: '#8a96d8' });
  const white = new MeshPhysicalMaterial({ color: '#f5f7fc', roughness: 0.88, sheen: 0.6, sheenRoughness: 0.5, sheenColor: '#ffffff' });
  const pad = new MeshStandardMaterial({ color: '#f4a6b8', roughness: 0.5 });
  const nose = new MeshPhysicalMaterial({ color: '#f58aa4', roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  const tooth = new MeshPhysicalMaterial({ color: '#fbfcff', roughness: 0.28, clearcoat: 0.4 });
  const decal = (map: Texture, roughness: number) =>
    new MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness,
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: 0.14,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
  const face = decal(faceTexture, 0.6);

  const ball = (mat: Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => {
    const m = new Mesh(unit, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  };

  // The figure stands on the ground at its middle. Inside it, the hop moves everything about a pivot low in its body
  // (`hop`, with `hopIn` taking the pivot back off). The torso sways about the ground and shudders when cross, and
  // breathes; in it the body, the head and the arms are each placed by the poses. The hind legs stand outside the
  // torso, so their feet stay put on the ground while it sways.
  const fig = new Group();
  const hop = new Group();
  fig.add(hop);
  const hopIn = new Group();
  hopIn.position.copy(HOP.pivot).negate();
  hop.add(hopIn);
  const torso = new Group();
  hopIn.add(torso);
  const breath = new Group();
  torso.add(breath);

  // The body: the flat drawing's outline turned round its middle, a little less deep than wide. It turns about its
  // middle (trunk) to crouch and lie down, and stretches (shape) to fit each pose.
  const trunk = new Group();
  breath.add(trunk);
  const shape = new Group();
  trunk.add(shape);
  const bodyProfile = profileOf(BODY, 61.6);
  const bodyGeo = new LatheGeometry(new SplineCurve(bodyProfile).getPoints(64), 64, Math.PI);
  const body = new Mesh(bodyGeo, fur);
  body.position.y = -TRUNK_MID;
  body.scale.z = BODY_DEPTH;
  shape.add(body);
  // Its paler belly, pressed on from the front.
  {
    const b = BELLY;
    const at = new Vector3(0, 61.6 - (b.y + b.h / 2) - TRUNK_MID, 10);
    shape.add(new Mesh(decalOn(body, at, new Vector3(b.w * 0.97, b.h, 20)), decal(bellyTexture, 0.85)));
  }
  // The white cotton tail: the flat drawing's five puffs, round from every side.
  const tail = new Group();
  for (const [x, y, r, z] of [
    [-1.6, -1.5, 2.4, 0.3],
    [1.7, -1.6, 2.3, 0.2],
    [0, 0.4, 3, 0],
    [-1.5, 1.9, 1.9, 0.6],
    [1.5, 1.8, 1.9, 0.5],
    [0, -0.2, 2.6, -1.4],
  ] as const) {
    tail.add(ball(white, x * 1.15, y * 1.15, -z, r * 1.15, r * 1.15, r));
  }
  trunk.add(tail);

  // The head: the flat drawing's head turned round its middle, a little less deep than wide. It turns about its neck.
  const neck = new Group();
  breath.add(neck);
  const head = new Group();
  head.position.copy(HEAD_FROM_NECK);
  neck.add(head);
  const headProfile = profileOf(HEAD, HEAD_MID);
  const skull = new Mesh(new LatheGeometry(new SplineCurve(headProfile).getPoints(64), 64, Math.PI), fur);
  skull.scale.z = HEAD_DEPTH;
  head.add(skull);
  /** How far forward the head's surface is, at a point of its front (from the head's middle). */
  const headZ = (x: number, y: number) => HEAD_DEPTH * Math.sqrt(Math.max(0, radiusAt(headProfile, y) ** 2 - x * x));

  // The muzzle: the flat drawing's two white puffs, standing out from the face.
  const MUZZLE = { y: faceY(32.5), rx: 3.5 * FACE_SCALE, ry: 2.7 * FACE_SCALE, rz: 3, out: 2.4 };
  const puffs = [29.3, 34.7].map((gx) => {
    const x = faceX(gx);
    return ball(white, x, MUZZLE.y, headZ(x, MUZZLE.y) + MUZZLE.out - MUZZLE.rz, MUZZLE.rx, MUZZLE.ry, MUZZLE.rz);
  });
  head.add(...puffs);
  const muzzleFront = puffs[0].position.z + MUZZLE.rz;
  // Its pink nose on top, where the puffs meet: the flat drawing's rounded triangle, standing out a little.
  const noseGeo = new SphereGeometry(1, 28, 18);
  {
    const p = noseGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 + 0.28 * p.getY(i)));
    relight(noseGeo);
  }
  const noseMesh = new Mesh(noseGeo, nose);
  const NOSE_AT = new Vector3(0, faceY(30.5), muzzleFront - 1.15);
  noseMesh.position.copy(NOSE_AT);
  noseMesh.scale.set(2.05 * FACE_SCALE, 1.35 * FACE_SCALE, 1.3);
  head.add(noseMesh);
  // Two little front teeth under the muzzle (shorter in a grin, gone in a frown).
  const teeth = new Group();
  const toothGeo = new RoundedBoxGeometry(1.22, 2.6, 0.8, 2, 0.32);
  for (const x of [-0.65, 0.65]) {
    const t = new Mesh(toothGeo, tooth);
    t.position.set(x * FACE_SCALE, -1.3, 0);
    teeth.add(t);
  }
  const TEETH_AT = new Vector3(0, faceY(34.1), muzzleFront - 2.3);
  teeth.position.copy(TEETH_AT);
  head.add(teeth);

  // Its tuft: a little curl on its crown, tapering to a point and leaning over to its right (the flat drawing's).
  {
    const curve = new QuadraticBezierCurve3(new Vector3(-0.7, 10.6, 3.4), new Vector3(-1.5, 13.9, 3.2), new Vector3(1.5, 15.2, 2.6));
    const geo = new TubeGeometry(curve, 16, 1.15, 10);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = Math.floor(i / 11) / 16;
      const at = curve.getPointAt(u);
      const k = 1 - 0.85 * u;
      p.setXYZ(i, at.x + (p.getX(i) - at.x) * k, at.y + (p.getY(i) - at.y) * k, at.z + (p.getZ(i) - at.z) * k);
    }
    geo.computeVertexNormals();
    head.add(new Mesh(geo, furLight));
  }

  // Its long ears, from the top of its head behind the face, splayed as the flat drawing's (±12°). Each turns at its
  // root (perking, flicking, laid back), and its top half flops out in the curious tilt.
  const ear = (s: Side) => {
    const root = new Group();
    root.position.set(s * 6.5, 8.95, 0.4);
    root.rotation.order = 'YXZ';
    const mesh = new Mesh(earGeometry(s), earFur);
    root.add(mesh);
    head.add(root);
    return { root, mesh };
  };
  const earL = ear(-1);
  const earR = ear(1);

  // The face, pressed onto the head and the muzzle's puffs from the front, as the flat drawing lays it out.
  {
    const at = new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2), 8);
    const size = new Vector3(FACE.w * FACE_SCALE, FACE.h * FACE_SCALE, 18);
    head.add(new Mesh(decalOn(skull, at, size), face));
    for (const puff of puffs) head.add(new Mesh(decalOn(puff, at, size), face));
  }
  // Cross: a huff of breath from its nose, a little puff each side.
  const huffMap = huffTexture();
  const huffs = ([-1, 1] as Side[]).map((s) => {
    const m = new SpriteMaterial({ map: huffMap, transparent: true, depthWrite: false, opacity: 0 });
    const sprite = new Sprite(m);
    sprite.scale.set(s * 3.6, 3.6, 1);
    const x = faceX(32 + s * 5.6);
    sprite.userData.at = new Vector3(x, faceY(35), headZ(x, faceY(35)) + 2.2);
    sprite.visible = false;
    head.add(sprite);
    return sprite;
  });
  // Napping: a bubble that grows from its nose, off to its right as the flat one.
  const bubble = new Group();
  bubble.position.copy(NOSE_AT).add(new Vector3(0.6, -0.2, 1.2));
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(3.6, -0.2, 1.4);
  film.scale.setScalar(5.6);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);

  // Front legs: as thick as the flat drawing's arms, rounding into a paw. Each points from its shoulder the way the
  // pose says; on the inside of the paw, a pink pad and three toe beans, shown only as it raises the paw (av-palm).
  const armGeo = new LatheGeometry(
    new SplineCurve(
      [
        [0.01, 1.4],
        [2.1, 1.0],
        [2.65, 0],
        [2.85, -3],
        [3.0, -6.5],
        [3.1, -9.2],
        [2.85, -11.2],
        [1.95, -12.4],
        [0.01, -ARM_LENGTH],
      ]
        .reverse()
        .map(([x, y]) => new Vector2(x, y)),
    ).getPoints(32),
    28,
  );
  const arm = (s: Side) => {
    const shoulder = new Group();
    const limb = new Group(); // scaled to the pose's length; the pads stay round
    shoulder.add(limb);
    limb.add(new Mesh(armGeo, fur));
    const pads = new Group();
    pads.add(ball(pad, 0, -10.2, 2.75, 1.55, 1.3, 0.5));
    for (const k of [-1, 0, 1]) pads.add(ball(pad, k * 1.05, -11.9 + Math.abs(k) * 0.3, 2.05, 0.52, 0.52, 0.4));
    shoulder.add(pads);
    breath.add(shoulder);
    return { shoulder, limb, pads, side: s };
  };
  const armL = arm(-1);
  const armR = arm(1);

  // Hind legs: a round haunch, a short shin down to the heel, and the long foot, pink pads on its sole (a heel pad and
  // three toe beans). The foot turns at its heel (`heel`), the whole leg at its hip.
  const shinGeo = new CylinderGeometry(2.8, 2.3, 1, 18, 1, true);
  shinGeo.translate(0, 0.5, 0);
  const footGeo = footGeometry();
  const ANKLE = new Vector3(0, 2.3, 0.9);
  const leg = (s: Side) => {
    const hip = new Group();
    hip.rotation.order = 'ZXY';
    const haunch = ball(fur, 0, 0, 0, 5.2, 7.6, 8);
    const shin = new Mesh(shinGeo, fur);
    const heel = new Group();
    const foot = new Group(); // the foot itself (squashes a little when tucked)
    heel.add(foot);
    foot.add(new Mesh(footGeo, fur), ball(fur, ANKLE.x, ANKLE.y, ANKLE.z, 2.45));
    const padOn = (x: number, z: number, rx: number, rz: number) => {
      const at = onSole(x, z);
      foot.add(ball(pad, at.x, at.y, at.z, rx, 0.42, rz));
    };
    padOn(-s * 0.3, 4.6, 2.35, 2.9);
    for (const k of [-1, 0, 1]) padOn(k * 1.95 + s * 0.4, 10.9 - Math.abs(k) * 0.5, 0.92, 0.92);
    hip.add(haunch, shin, heel);
    hopIn.add(hip);
    return { hip, haunch, shin, heel, foot, side: s };
  };
  const legL = leg(-1);
  const legR = leg(1);

  return { fig, hop, torso, breath, trunk, shape, tail, neck, head, earL, earR, noseMesh, teeth, huffs, bubble, armL, armR, legL, legR, ANKLE };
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
  const belly = canvasOf(BELLY);
  drawBelly(belly.ctx);
  belly.t.needsUpdate = true;
  const b = buildBunny(face.t, belly.t);

  // Scratch values, reused every frame.
  const v = new Vector3();
  const w = new Vector3();
  const tmp = new Vector3();
  const hipAt = new Vector3();
  const dir = new Vector3();
  const qa = new Quaternion();
  const qb = new Quaternion();
  const gaze = new Euler();
  const X_AXIS = new Vector3(1, 0, 0);
  const Y_AXIS = new Vector3(0, 1, 0);
  const Z_AXIS = new Vector3(0, 0, 1);
  const DOWN = new Vector3(0, -1, 0);
  const footQ = ([-1, 1] as Side[]).map((s) => ({ sit: FOOT_Q.sit(s), crouch: FOOT_Q.crouch(s), tall: FOOT_Q.tall(s), nap: FOOT_Q.nap(s) }));

  // What it eases itself, past what the runtime eases: the hop fading in and out as it starts and stops strolling,
  // its arms' raise (degrees), its ears' flop, perk when it yawns awake or droops sleepy, the doze, and sleepy eyes.
  let walkW = 0;
  const raise = [0, 0];
  const flop = [0, 0];
  let perkMore = 0;
  let doze = 0;
  let sleepyLid = 0;
  let drawnLid = -1;
  let lastFace: Face | null = null;
  let lastGait = 0;
  const shadowBase = { w: 33, d: 7.5 };
  const TEETH_AT_Y = b.teeth.position.y;
  const NOSE_Y = b.noseMesh.position.y;

  const redraw = () => {
    if (!lastFace) return;
    drawFace(face.ctx, { ...lastFace, lid: Math.max(lastFace.lid, sleepyLid) });
    face.t.needsUpdate = true;
    drawnLid = sleepyLid;
  };

  /** A part's place through the poses: sitting → crouched (stand) → up on its hind feet (tall) → napping (lie). */
  const blend = (out: Vector3, sit: V3, crouch: V3, tall: V3, nap: V3, k: { crouch: number; tall: number; lie: number }) =>
    out.set(...sit).lerp(tmp.set(...crouch), k.crouch).lerp(tmp.set(...tall), k.tall).lerp(tmp.set(...nap), k.lie);
  const up = (p: V3, by: number): V3 => [p[0], p[1] + by, p[2]];

  const model: Model = {
    root: b.fig,
    bubble: b.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [10 + i * 4.3, 41 + i * 5, 14]), size: [4.2, 5, 5.8], nap: [-6.5, -14, -6] },
      notes: { at: [0, 1].map((i) => [19.6 + i * 5, 45.2 + i * 5.8, 6]), size: [6.4, 5.6] },
      shadow: { w: shadowBase.w, d: shadowBase.d, z: 2, napGrow: [0.55, 0.75], napZ: 1 },
      // Stopped out on a stroll it stays side on, as the flat bunny does.
      turn: { walk: WALK_TURN, nap: NAP_TURN, yaw: 0.38, pitch: 0.2, stand: WALK_TURN },
    },
    drawFace(f: Face) {
      lastFace = f;
      redraw();
      b.teeth.visible = f.mouth !== 'frown';
      b.teeth.scale.y = f.mouth === 'grin' ? 0.62 : 1;
      b.teeth.position.y = TEETH_AT_Y + (f.mouth === 'grin' ? 0.35 : 0);
    },
    apply(f) {
      const { lie, dt, motion } = f;
      // How far into each pose: crouched on all fours (out on a stroll), up on its hind feet (the dance's rise, past
      // standing), napping. They come one at a time, so blending them in turn is enough.
      const crouch = f.stand;
      const tall = f.walking ? 0 : Math.max(0, f.rise - f.stand);
      const k = { crouch, tall: clamp01(tall), lie };
      const lift = tall * STAND;
      walkW = approach(walkW, f.walking ? 1 : 0, dt, 0.06);
      const g = f.gait;
      lastGait = g;

      // ---- the hop: the whole figure springs, flies, lands and waits, about its pivot ----
      const hurry = f.on('is-hurry');
      const reach = (hurry ? HOP.reachHurry : HOP.reach) / Math.sin(WALK_TURN); // the window's pace, side on
      const hw = f.walking ? walkW : 0;
      b.hop.position.set(0, HOP.pivot.y + hw * HOP.height * keys(HOP_LIFT, g, LIN), hw * reach * keys(HOP_DRIFT, g, LIN));
      b.hop.rotation.x = hw * rad(keys(HOP_PITCH, g, LIN));
      const long = lerp(1, keys(HOP_LONG, g, LIN), hw);
      b.hop.scale.set(long, lerp(1, keys(HOP_TALL, g, LIN), hw), long);
      // Its shadow keeps under it and shrinks as it leaves the ground (the runtime reads these every frame).
      const shadow = lerp(1, keys(HOP_SHADOW, g, LIN), hw);
      model.config.shadow.w = shadowBase.w * shadow;
      model.config.shadow.d = shadowBase.d * shadow;

      // ---- the torso: sways (humming, dancing), shudders when cross, breathes; stretches tall waking ----
      const stretch = f.stretch >= 0 ? keys(STRETCH_BODY, f.stretch, IN_OUT) : 0;
      b.torso.position.set(f.shake, 0, 0);
      b.torso.rotation.z = f.walking ? 0 : -rad(f.sway);
      b.breath.scale.set(f.bx, f.by * (1 + 0.03 * stretch), f.bx);

      // ---- the body ----
      blend(v, SIT.trunk, CROUCH.trunk, up(SIT.trunk, lift), NAP.trunk, k);
      b.trunk.position.copy(v);
      b.trunk.rotation.x = lerp(lerp(SIT.tip, CROUCH.tip, crouch), NAP.tip, lie);
      blend(v, SIT.shape, CROUCH.shape, SIT.shape, NAP.shape, k);
      b.shape.scale.copy(v);
      blend(v, SIT.tail, CROUCH.tail, SIT.tail, NAP.tail, k);
      b.tail.position.copy(v);
      // Its cotton tail wiggles with a hop or a jump, and flicks as it hops along.
      const wig = Math.max(f.once('is-hop', 0.56), f.once('is-happy', 0.56));
      b.tail.rotation.set(hw * rad(keys(HOP_TAIL, g, LIN)), 0, wig >= 0 ? rad(keys(TAIL_WIGGLE, wig, IN_OUT)) : 0);
      b.tail.scale.setScalar(wig >= 0 ? 1 + 0.06 * Math.abs(keys(TAIL_WIGGLE, wig, IN_OUT)) / 14 : 1);

      // ---- the head: toward the pointer, tipped to wonder, nodding off on its feet, bobbing in the dance, up and
      // down as it hops; lying down, turned back toward the viewer, a cheek tipped toward the ground ----
      blend(v, SIT.neck, CROUCH.neck, up(SIT.neck, lift), NAP.neck, k);
      b.neck.position.copy(v);
      doze = approach(doze, f.asleep && !f.lying ? 1 : 0, dt, 0.2);
      const nod = doze * (motion ? keys(DOZE, (Math.max(0, f.age('is-asleep')) % 3.6) / 3.6, IN_OUT) : 9);
      gaze.set(f.pitch + rad(nod) + hw * rad(keys(HOP_HEAD, g, LIN)), f.yaw, f.roll - rad(f.headRoll), 'YXZ');
      b.neck.quaternion
        .setFromAxisAngle(Y_AXIS, -lie * NAP_TURN * 0.8)
        .multiply(qa.setFromAxisAngle(Z_AXIS, lie * 0.2))
        .multiply(qa.setFromAxisAngle(X_AXIS, lie * 0.1))
        .multiply(qa.setFromEuler(gaze));
      const headSize = lerp(1, CROUCH.head, crouch);
      b.head.scale.setScalar(headSize * (1 - 0.08 * lie));

      // ---- its ears ----
      // Perked up or drooping (straighter as they perk, splayed and tipped back as they droop), flicking out and back,
      // bouncing with a hop or a jump and to the dance's beat; one flopping out in the curious tilt (the low side's);
      // laid back flat when cross, back along its body napping, tipped back a little crouched and streaming back in a
      // hop. Waking it pricks them up; sleepy, they droop.
      perkMore = approach(perkMore, f.on('is-waking') ? 1 : f.on('is-sleepy') && !f.asleep ? -0.5 : 0, dt, 0.12);
      const perk = perkMore > 0 ? Math.max(f.perk, perkMore) : Math.min(f.perk, f.perk + perkMore);
      const tilting = f.on('is-tilt');
      flop[0] = approach(flop[0], tilting ? clamp01(f.roll / rad(9)) : 0, dt, 0.12);
      flop[1] = approach(flop[1], tilting ? clamp01(-f.roll / rad(9)) : 0, dt, 0.12);
      const bounce = Math.max(f.on('is-standing') ? -1 : f.once('is-hop', 0.62), f.on('is-standing') ? -1 : f.once('is-happy', 0.62));
      const angry = f.crossed;
      [b.earL, b.earR].forEach((e, i) => {
        const s: Side = i ? 1 : -1;
        const flick = f.once(i ? 'is-twitch-right' : 'is-twitch-left', 0.38);
        let out = 12 - perk * 7 + (flick >= 0 ? keys(FLICK, flick, OUT) : 0) + (bounce >= 0 ? keys(EAR_HOP, bounce, OUT) : 0);
        out += 22 * flop[i] + 26 * angry - 6 * lie + 16 * doze;
        const cw = f.dance >= 0 ? keys(i ? EAR_DANCE_R : EAR_DANCE_L, f.dance, IN_OUT) : 0;
        e.root.rotation.z = -s * rad(out) - rad(cw);
        const back = rad(10) * Math.max(0, -perk) + rad(16) * crouch + rad(16) * doze * crouch;
        e.root.rotation.x = -back - 0.7 * angry - (s > 0 ? 1.42 : 1.22) * lie + hw * rad(keys(HOP_EAR, g, LIN));
        // Turned out a little to show their pink insides, more side on so the near one shows it as it hops. Napping,
        // the head is turned back toward the viewer, so the ears turn the other way to lie along the body behind it.
        e.root.rotation.y = lerp(s * (0.12 + 0.25 * angry + 0.55 * crouch), NAP_TURN * 0.8, lie);
        e.root.scale.setScalar(1 / headSize); // the ears keep their length when the head is drawn smaller
        e.mesh.morphTargetInfluences![0] = flop[i] * 0.85;
        e.mesh.rotation.y = lie * s * NAP_EAR_ROLL;
      });

      // ---- its nose: a sniff every few seconds while it is about, a wiggle when an ear flicks or a note is filed ----
      const wiggle = Math.max(f.once('is-twitch-left', 0.48), f.once('is-twitch-right', 0.48), f.once('is-happy', 0.48));
      const sniffing = motion && !f.asleep && !f.angry && wiggle < 0;
      const sn = sniffing ? keys(SNIFF, (f.t % 5.2) / 5.2, IN_OUT) : 0;
      const wg = wiggle >= 0 ? keys(WIGGLE, wiggle, IN_OUT) : 0;
      b.noseMesh.scale.set(2.05 * FACE_SCALE * (1 + 0.07 * sn + 0.08 * wg), 1.35 * FACE_SCALE * (1 - 0.06 * sn + 0.08 * wg), 1.3);
      b.noseMesh.position.y = NOSE_Y + 0.5 * Math.max(0, sn) + 0.7 * wg;
      // Cross: a huff from its nose with each breath out.
      const huff = f.angry && motion ? (f.age('is-angry') % 3.2) / 3.2 : -1;
      b.huffs.forEach((h, i) => {
        const show = huff >= 0 ? keys(HUFF_SHOW, huff, EASE_OUT) : 0;
        h.visible = show > 0.01;
        if (!h.visible) return;
        const s = i ? 1 : -1;
        const go = keys(HUFF_GO, huff, EASE_OUT);
        const grow = keys(HUFF_GROW, huff, EASE_OUT);
        h.material.opacity = show;
        h.position.copy(h.userData.at as Vector3).add(v.set(s * 2.2 * go, -1.2 * go, 0));
        h.scale.set(s * 3.6 * grow, 3.6 * grow, 1);
      });

      // Sleepy, its eyes half shut (the runtime's face blinks but has no sleepy lid).
      sleepyLid = approach(sleepyLid, f.on('is-sleepy') && !f.asleep ? 0.5 : 0, dt, 0.2);
      if (Math.abs(sleepyLid - drawnLid) > 0.02) redraw();

      // ---- its arms ----
      // Resting on its tummy; one paw up to wave and to cheer, both up to stretch awake and to dance; folded over its
      // chest when cross; straight down to stand on all fours (tucking and reaching as it hops); forward under its
      // chin to nap. A raised paw turns up beside its head, its pink pads to the front.
      const wave = f.wave >= 0 ? keys(WAVE, f.wave, OUT) : 0;
      const cheer = f.jump >= 0 ? keys(CHEER, f.jump, OUT) : 0;
      const yawn = f.stretch >= 0 ? keys(STRETCH, f.stretch, OUT) : 0;
      const danceL = f.dance >= 0 ? keys(DANCE_L, f.dance, IN_OUT) : 0;
      const danceR = f.dance >= 0 ? keys(DANCE_R, f.dance, IN_OUT) : 0;
      raise[0] = approach(raise[0], Math.max(wave, cheer, yawn, danceL), dt, 0.045);
      raise[1] = approach(raise[1], Math.max(yawn, danceR), dt, 0.045);
      const front = hw * keys(HOP_FRONT, g, LIN);
      [b.armL, b.armR].forEach((a, i) => {
        const s = a.side;
        const lifted = raise[i];
        const raised = smooth(20, 120, lifted);
        // Resting, turned up about the body's front-to-back axis by the raise, brought into the plane of its front.
        dir.copy(ARM.rest.dir);
        dir.x *= -s;
        dir.applyAxisAngle(Z_AXIS, s * rad(lifted));
        dir.z *= 1 - 0.75 * smooth(0, 90, lifted);
        dir.normalize();
        let length = ARM.rest.length;
        blend(v, SIT.shoulder, CROUCH.shoulder, up(SIT.shoulder, lift), NAP.shoulder, k);
        if (s > 0) v.x = -v.x;
        // Cross: folded over its chest, the right over the left.
        const cross = s < 0 ? ARM.cross : ARM.crossOver;
        const c = angry * (1 - lie);
        dir.lerp(cross.dir, c);
        length = lerp(length, cross.length, c);
        v.lerp(w.set(...cross.shoulder), c);
        // On all fours, straight down to the ground, tucking and reaching as it hops.
        w.copy(ARM.crouch.dir);
        w.x *= -s;
        w.applyAxisAngle(X_AXIS, rad(front));
        dir.lerp(w, crouch);
        length = lerp(length, ARM.crouch.length, crouch);
        // Napping, forward under its chin.
        w.copy(ARM.nap.dir);
        w.x *= -s;
        dir.lerp(w, lie).normalize();
        length = lerp(length, ARM.nap.length, lie);
        a.shoulder.position.copy(v);
        a.shoulder.quaternion.setFromUnitVectors(DOWN, dir);
        a.limb.scale.y = length / ARM_LENGTH;
        a.pads.position.y = -(length - ARM_LENGTH) * 0.92;
        a.pads.visible = raised > 0.3;
      });

      // ---- its hind legs ----
      // Sitting, the big feet are up before it, soles out; crouched they lie flat under its haunches (kicking back and
      // unfolding as it hops); up on its hind feet they stand under it (kicking out in the dance); napping, one is
      // tucked under it and the other stretched out behind it, sole up, twitching in a dream. Cross, the left one thumps;
      // in a jump they tuck up.
      [b.legL, b.legR].forEach((l, i) => {
        const s = l.side;
        const tallHip = up(mx(TALL.hip, s), lift);
        blend(v, mx(SIT.hip, s), mx(CROUCH.hip, s), tallHip, NAP.hips[i], k);
        hipAt.copy(v);
        blend(w, mx(SIT.heel, s), mx(CROUCH.heel, s), mx(TALL.heel, s), NAP.heels[i], k);
        const fq = footQ[i];
        qa.copy(fq.sit).slerp(fq.crouch, crouch).slerp(fq.tall, k.tall).slerp(fq.nap, lie);
        // The cross stamp (life-stomp), the jump's tuck (life-tuck) and the dance's kicks.
        const seated = (1 - crouch) * (1 - k.tall) * (1 - lie);
        const stamp = i === 0 ? f.stomp * (1 - lie) : 0;
        const kick = (i ? f.kickR : f.kickL) * k.tall;
        w.y += stamp * STOMP_LIFT + f.tuck * 1.5 * seated + (Math.abs(kick) / 16) * 2.2;
        if (stamp) qa.premultiply(qb.setFromAxisAngle(Z_AXIS, -s * rad(14) * stamp));
        if (f.tuck) qa.premultiply(qb.setFromAxisAngle(X_AXIS, -0.25 * f.tuck * seated));
        if (i === 1 && f.dream) qa.multiply(qb.setFromAxisAngle(X_AXIS, rad(f.dream) * 2.5 * lie));
        // As it hops: the foot unfolds at its heel, and the whole leg kicks back from its hip.
        qa.premultiply(qb.setFromAxisAngle(X_AXIS, hw * rad(keys(HOP_UNFOLD, g, LIN))));
        l.hip.position.copy(hipAt);
        l.hip.rotation.set(hw * rad(keys(HOP_BACK, g, LIN)), 0, -rad(kick));
        l.heel.position.copy(w).sub(hipAt);
        l.heel.quaternion.copy(qa);
        l.foot.scale.y = 1 - 0.12 * f.tuck * seated;
        l.haunch.scale.set(5.2, 7.6, 8).multiplyScalar(lerp(lerp(lerp(SIT.haunch, CROUCH.haunch, crouch), TALL.haunch, k.tall), NAP.haunch, lie));
        // The shin, from the hip to the ankle.
        const ankle = w.copy(b.ANKLE).applyQuaternion(qa).add(l.heel.position);
        const length = ankle.length();
        l.shin.quaternion.setFromUnitVectors(Y_AXIS, ankle.normalize());
        const thick = lerp(1, 1.4, k.tall); // the thighs it stands on to dance are as thick as the flat drawing's
        l.shin.scale.set(thick, length, thick);
      });
    },
    state() {
      const r = (x: number) => Math.round(x * 100) / 100;
      return { gait: r(lastGait), hopY: r(b.hop.position.y), hopPitch: r(b.hop.rotation.x), armL: r(raise[0]), armR: r(raise[1]), doze: r(doze) };
    },
  };
  return model;
};
