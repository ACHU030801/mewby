/**
 * The snake in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * Built here with no files. Its whole body is one glossy tube swept along its spine, one spiral: from the tail tip, round
 * the bottom coil, a step up tucked inside it at the back, round the upper coil, and turning up out of its middle into
 * the neck, which runs up into the big round head. The tube is rebuilt in place every frame from a few dozen points its spine passes through, so it
 * can bend however its life needs: the tail tip (its arm) waving beside its head, the coils pulled tight or laid low,
 * the neck following the head, or the whole snake uncoiled side on and slithering. Its skin (darker green spots, the
 * cream belly band) is one painted tile repeated along the tube, measured along the body by its thickness, so the
 * spots keep their shape whether it is coiled or stretched out, and get smaller toward the tail. The head is the flat
 * drawing's outline turned round its middle, its snout standing out a little, and its face is the flat snake's own
 * face: the same paths, drawn into a texture and pressed onto the head. The forked tongue that flicks is real.
 * Units are the flat drawing's 64-unit grid: x across from its middle, y up from the ground under it, z toward the
 * viewer.
 *
 * It rests in two fat coils facing us and slithers side on as ../gaits/slither.css does: the same 600 ms cycle, humps
 * travelling along the ground from head to tail (the same humps as the flat frames), the neck and head held still.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DynamicDrawUsage,
  Euler,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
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
  type Texture,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type Model, type ModelFactory } from '../3d/kit';
import { IN_OUT, OUT, approach, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { SNAKE, TAIL, snakeEyes } from './art';

/* ---------------- the flat drawing's shapes ---------------- */

// Copied from art.tsx and life.css (which keep them to themselves): the head's outline, the cross face, and the tail
// tip's poses (its centreline from its root behind the bottom coil to the tip).
const HEAD_OUTLINE = 'M32 6C41.8 6 49.8 10.6 50.2 17.6C50.6 24.6 42.6 30.6 32 30.6';
const GLARE = {
  eye: 'M19.8 15.4L29 18.6C28.8 21.4 26.8 22.8 24.6 22.8C21.8 22.8 19.8 20.4 19.8 15.4Z',
  brow: 'M18.2 13C21.6 12 26.6 14 30.8 17.2L29.8 19.4C26 17.2 21.8 16 18.8 15.9C17.8 15.1 17.6 13.8 18.2 13Z',
  lines: 'M30.4 16.2C31 15.6 31.2 14.8 31 14',
};
const TAIL_D = {
  rest: TAIL.rest,
  cross: TAIL.cross,
  flick: 'M12.4 57.4C9 58.4 5.4 60 3.2 57.4C1.8 55.2 2.8 52 5.2 51.2',
  out: 'M12.4 57.4C7.2 56.2 4.2 48.4 5.4 40.6C6.4 34 4.6 29.2 1.8 27.2',
  in: 'M12.4 57.4C7.2 56.2 4.8 48.4 6.4 40.8C7.8 34.4 9.8 30 12.4 28.4',
  high: 'M12.4 57.4C7.6 55.6 5.2 46.6 6 38C6.6 31 5.4 25.4 3.4 22.2',
  long: 'M12.4 57.4C8.2 58.8 4 60 .8 59.4C-.8 59 -1.6 57.8 -1.4 56.4',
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

/* ---------------- where things are ---------------- */

/** The middle of its head on the grid (where it is widest), and how far its middle sits above the point it turns
 *  about (the flat drawing's head origin, under its chin). */
const HEAD_MID = 17.6;
const PIVOT = 12.4;
/** The head is less deep than wide; its snout stands out a little below its eyes, where the flat face's muzzle glows. */
const HEAD_DEPTH = 0.78;
const SNOUT = { h: 3.6, y: -6.8, sx: 7.2, sy: 5.6 };
// The face sits in front of the head's outline, so it is pressed on a touch smaller (FACE_SCALE) and higher
// (FACE_DROP) to come out at the flat face's size and place through the camera's perspective (as the panda's).
const FACE_SCALE = 0.955;
const FACE_DROP = 0.4;
const faceX = (gx: number) => (gx - 32) * FACE_SCALE;
const faceY = (gy: number) => (HEAD_MID - gy) * FACE_SCALE + FACE_DROP;
/** How the flat face's pupils travel (art.tsx's companion.travel). */
const TRAVEL = { x: 1.5, y: 1.2 };

// Its head's middle at rest (coiled, facing us), napping (laid on its coils), and uncoiled (side on, or standing
// facing us with its body trailing behind).
const REST_HEAD = new Vector3(0, 61.6 - HEAD_MID, 1.2);
const NAP_HEAD = new Vector3(-8.5, 21.5, 17.5);
const SIDE_HEAD = new Vector3(0, 37.2, 15.6);
const NAP_TURN = 0.3;

// The coils, facing us (art.tsx ROLL1 and ROLL2): two fat rings, the lower one wider, each a little less deep than
// wide. Each: its middle's half-width and half-depth, its height and its thickness.
// A touch thinner and less deep than the flat outlines say: their fronts are nearer the camera than its middle, so
// they come out at the flat drawing's sizes.
const RING1 = { x: 18.7, z: 12.5, y: 5.9, r: 5.9 };
const RING2 = { x: 11.9, z: 8.4, y: 15.5, r: 5.9 };
/** Its skin's green: the flat drawing's mid tone, a touch deeper, as the lights add their own. */
const SKIN = '#35a76a';

// Slithering (../gaits/slither.css; its frames were made by this same rule): the trunk along the ground from where the
// neck meets it back to the tail tip, humps travelling down it from head to tail, one wavelength LAMBDA, growing from
// nothing at the neck and fading a little toward the tail; full thickness to 12 units back, then tapering.
const SLITHER = { step: 1.78, count: 20, lambda: 17.5, amp: 5.2, neckZ: 7.6, r: 5.2, tip: 1.1 };
const TRUNK = SLITHER.step * SLITHER.count;
/** The walk's turn: nearly side on. */
const WALK_TURN = 1.3;

/* ---------------- motion of its own (life.css) ---------------- */

// The tail tip's acts, as the flat tail's d moves between its poses: how far it is raised (0 at rest … 1 up beside
// its head) and which way it leans up there (-1 in toward its head … 0 high … 1 out).
const WAVE_RAISE: Key[] = [[0, 0], [0.16, 1], [0.8, 1], [1, 0]];
const WAVE_LEAN: Key[] = [[0, 0], [0.16, 0], [0.28, -1], [0.4, 1], [0.52, -1], [0.64, 1], [0.8, 0], [1, 0]];
const CHEER_RAISE: Key[] = [[0, 0], [0.3, 1], [0.72, 1], [1, 0]];
const DANCE_RAISE: Key[] = [[0, 0], [0.08, 1], [0.92, 1], [1, 0]];
const DANCE_LEAN: Key[] = [[0, 0], [0.08, 0], [0.125, 1], [0.25, -1], [0.375, 1], [0.5, -1], [0.625, 1], [0.75, -1], [0.82, 0], [1, 0]];
const STRETCHED: Key[] = [[0, 0], [0.35, 1], [0.65, 1], [1, 0]];
const CURL: Key[] = [[0, 0], [0.35, 1], [1, 0]];
// The tongue flicking out twice (av-tongue), the neck reaching up on waking (sn-reach), the bottom coil trailing in
// the jump (sn-spring), the hop's squash and spring (sn-hop).
const TONGUE: Key[] = [[0, 0], [0.18, 1], [0.34, 1], [0.46, 0.3], [0.6, 1], [0.74, 1], [1, 0]];
const REACH: Key[] = [[0, 0], [0.35, 1], [0.65, 1], [1, 0]];
const TRAIL: Key[] = [[0, 0], [0.16, 0], [0.46, 1], [0.62, 1], [0.86, 0], [1, 0]];
const HOP_SY: Key[] = [[0, 1], [0.18, 0.92], [0.45, 1.05], [0.75, 0.96], [1, 1]];
const HOP_SX: Key[] = [[0, 1], [0.18, 1.05], [0.45, 0.97], [0.75, 1.03], [1, 1]];
// Cross: the tail tip rattles in a burst (sn-rattle, degrees) with a buzz at its tip (sn-buzz), on the stamp's beat.
const RATTLE: Key[] = [[0, 0], [0.02, 0], ...Array.from({ length: 12 }, (_, i): Key => [0.035 + 0.015 * i, i % 2 ? -4 : 4]), [0.21, 0], [1, 0]];
const BUZZ: Key[] = [[0, 0], [0.02, 0], [0.04, 0.9], [0.19, 0.9], [0.21, 0], [1, 0]];

const UP = new Vector3(0, 1, 0);
const BACK = new Vector3(0, 0, -1);
/** The tail's back faces out, away from the coils, as it rears up beside them. */
const OUTWARD = new Vector3(-1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);

/* ---------------- the face, drawn as the flat snake's ---------------- */

/** The part of the grid the face texture covers (the crown's spots to the chin, cheek to cheek), and its pixels per unit. */
const FACE = { x: 12, y: 6.5, w: 40, h: 26, px: 16 };
const P2 = (d: string) => new Path2D(d);
const HAPPY = P2('M20.4 18.4Q24.2 14.2 28 18.4M36 18.4Q39.8 14.2 43.6 18.4');
const SHUT = P2('M20.4 17.4Q24.2 21 28 17.4M36 17.4Q39.8 21 43.6 17.4');
const SMILE = P2('M27 25.6Q32 29.4 37 25.6');
const GRIN = P2('M26.8 25.4Q32 26.8 37.2 25.4C36.6 28.6 34.6 30.2 32 30.2C29.4 30.2 27.4 28.6 26.8 25.4Z');
const GRIN_TONGUE = P2('M29.4 29C30.2 28.2 31 27.9 32 27.9S33.8 28.2 34.6 29C33.8 29.8 32.9 30.1 32 30.1S30.2 29.8 29.4 29Z');
const FROWN = P2('M28.2 28.2Q32 25.4 35.8 28.2');
const CHIN = P2('M26.4 28.8C28.2 29.3 30 29.5 32 29.5S35.8 29.3 37.6 28.8C36 30 34.2 30.6 32 30.6S28 30 26.4 28.8Z');
const GLARE_EYE = [P2(GLARE.eye), P2(mirror(GLARE.eye))];
const GLARE_BROW = [P2(GLARE.brow), P2(mirror(GLARE.brow))];
const GLARE_LINES = P2(`${GLARE.lines}${mirror(GLARE.lines)}`);
// The crown's spots: [cx, cy, rx, ry, turn in degrees].
const CROWN: [number, number, number, number, number][] = [
  [32, 9.3, 2.6, 1.35, 0],
  [25.8, 10.9, 1.7, 1.05, -22],
  [38.2, 10.9, 1.7, 1.05, 22],
  [20.6, 13.6, 0.9, 0.9, 0],
  [43.4, 13.6, 0.9, 0.9, 0],
];

function drawFace(ctx: CanvasRenderingContext2D, f: Face, grinning: boolean) {
  const s = FACE.px;
  const p = SNAKE;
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
  const blob = (cx: number, cy: number, rx: number, ry: number, turn: number, fill: (ctx: CanvasRenderingContext2D) => string | CanvasGradient) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rad(turn));
    ctx.scale(rx, ry);
    ctx.fillStyle = fill(ctx);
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
  const px = f.px * TRAVEL.x;
  const py = f.py * TRAVEL.y;

  // The spots on its crown.
  for (const [cx, cy, rx, ry, turn] of CROWN) blob(cx, cy, rx, ry, turn, () => radial(-0.16, -0.2, 1.2, [[0, p.spot], [0.62, p.spot], [1, p.spotEdge]]));
  // The cream of its chin, and a soft glow on its muzzle.
  ctx.fillStyle = p.belly;
  ctx.fill(CHIN);
  blob(32, 24.4, 8, 4.6, 0, () => radial(0, 0, 1, [[0, 'rgb(255 255 255 / 0.42)'], [0.6, 'rgb(255 255 255 / 0.22)'], [1, 'rgb(255 255 255 / 0)']]));

  if (f.eyes === 'glare') {
    // Cross: each eye cut flat under a heavy brow slanting down to the snout, the pupil pressed up under it.
    [24.6, 39.4].forEach((cx, i) =>
      squash(cx, 19, () => {
        ctx.fillStyle = iris(cx - 0.8, 17.4, 6.4);
        ctx.fill(GLARE_EYE[i]);
        ctx.save();
        ctx.clip(GLARE_EYE[i]);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(cx + px * 0.6, 18.6 + py * 0.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.light;
        ctx.beginPath();
        ctx.arc(cx + 0.8 + px * 0.6, 18.9 + py * 0.5, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }),
    );
    ctx.fillStyle = p.line;
    GLARE_BROW.forEach((b) => ctx.fill(b));
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 0.6;
    ctx.stroke(GLARE_LINES);
  } else if (f.eyes === 'open') {
    // Marigold eyes ringed in deep green, friendly oval pupils that follow the pointer, two glints.
    for (const e of snakeEyes) {
      squash(e.cx, e.cy + e.ry * 0.1, () => {
        const ring = new Path2D();
        ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = iris(e.cx - 0.2 * e.rx, e.cy - 0.4 * e.ry, 1.7 * e.ry);
        ctx.fill(ring);
        ctx.strokeStyle = p.skinDeeper;
        ctx.lineWidth = 0.9;
        ctx.stroke(ring);
        ctx.save();
        ctx.clip(ring);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse(e.cx + px, e.cy + py, e.pupil?.rx ?? 1.75, e.pupil?.ry ?? 2.9, 0, 0, Math.PI * 2);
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
    ctx.strokeStyle = p.line;
    ctx.lineWidth = f.eyes === 'happy' ? 1.8 : 1.5;
    ctx.stroke(f.eyes === 'happy' ? HAPPY : SHUT);
  }

  // Rosy cheeks.
  ctx.globalAlpha = Math.min(1, (0.7 * f.blush) / 0.6);
  for (const cx of [18.2, 45.8]) blob(cx, 24.2, 3.4 * f.swell, 2.1 * f.swell, 0, () => radial(0, 0, 1, [[0, p.blush], [1, 'rgb(255 139 162 / 0)']]));
  ctx.globalAlpha = 1;
  // Two little nostrils.
  blob(29.8, 22.8, 0.6, 0.42, -20, () => p.line);
  blob(34.2, 22.8, 0.6, 0.42, 20, () => p.line);

  if (f.mouth === 'grin' || grinning) {
    ctx.fillStyle = p.mouth;
    ctx.fill(GRIN);
    ctx.fillStyle = p.tongue;
    ctx.fill(GRIN_TONGUE);
  } else {
    ctx.strokeStyle = p.line;
    ctx.lineWidth = f.mouth === 'frown' ? 1.1 : 1;
    ctx.stroke(f.mouth === 'frown' ? FROWN : SMILE);
  }
}

/* ---------------- its skin, one tile repeated along the body ---------------- */

// u runs along the body (one tile is one spot's period), v once round it: 0 (and 1) the middle of its belly, 0.5
// its spine. The belly band reaches BELLY of the way round each side; a row of spots runs down each flank, FLANK from
// its spine, the two rows alternating, with small spots along its spine between them.
const TILE = { w: 128, h: 512 };
const BELLY = 0.13;
const FLANK = 0.16;
/** How long one tile is along the body, for each unit of its thickness. */
const PERIOD = 0.92;

function drawSkin(ctx: CanvasRenderingContext2D) {
  const { w: W, h: H } = TILE;
  const p = SNAKE;
  ctx.fillStyle = SKIN;
  ctx.fillRect(0, 0, W, H);
  // A touch lighter along its back.
  const back = ctx.createLinearGradient(0, 0, 0, H);
  back.addColorStop(0.25, 'rgb(147 228 170 / 0)');
  back.addColorStop(0.5, 'rgb(147 228 170 / 0.16)');
  back.addColorStop(0.75, 'rgb(147 228 170 / 0)');
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, W, H);
  // The belly band, cream deepening toward its edges; v = 0 is the canvas's bottom edge (and v = 1 its top).
  const band = BELLY * H;
  for (const [mid, edge] of [
    [H, H - band],
    [0, band],
  ]) {
    const g = ctx.createLinearGradient(0, mid, 0, edge + Math.sign(edge - mid) * 3);
    g.addColorStop(0, p.belly);
    g.addColorStop(0.62, p.belly);
    g.addColorStop(0.9, p.bellyShade);
    g.addColorStop(0.96, p.bellyShade);
    g.addColorStop(1, 'rgb(223 234 180 / 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, Math.min(mid, edge) - 3, W, band + 6);
  }
  // Scales across the belly, bowing toward the tail.
  ctx.strokeStyle = p.bellyShade;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const x of [0.2 * W, 0.7 * W]) {
    for (const [mid, edge] of [
      [H, H - band * 0.92],
      [0, band * 0.92],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x, edge);
      ctx.quadraticCurveTo(x + 10, (mid + edge) / 2, x + 10, mid);
      ctx.stroke();
    }
  }
  // Spots: dark green, a little lighter at their rims; each drawn again a tile over, so the pattern runs on unbroken.
  const spot = (cx: number, cy: number, rx: number, ry: number) => {
    for (const dx of [-W, 0, W]) {
      ctx.save();
      ctx.translate(cx + dx, cy);
      ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(-0.16, -0.2, 0, -0.16, -0.2, 1.2);
      g.addColorStop(0, p.spot);
      g.addColorStop(0.62, p.spot);
      g.addColorStop(1, p.spotEdge);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };
  spot(0.25 * W, (0.5 - FLANK) * H, 0.28 * W, 0.042 * H);
  spot(0.75 * W, (0.5 + FLANK) * H, 0.28 * W, 0.042 * H);
  spot(0, 0.5 * H, 0.15 * W, 0.024 * H);
}

/* ---------------- the body: one tube along its spine ---------------- */

/** A point its spine passes through: where, how thick, how flat (its height over its width), and which way its back
 *  faces while the spine runs level (up) and while it runs upright (v). */
interface CP {
  p: Vector3;
  r: number;
  fy: number;
  up: Vector3;
  v: Vector3;
}
/** A list of spine points, kept between frames so a pose allocates nothing. */
class Spine {
  readonly items: CP[] = Array.from({ length: 64 }, () => ({ p: new Vector3(), r: 1, fy: 1, up: new Vector3(), v: new Vector3() }));
  readonly points: Vector3[] = [];
  n = 0;
  reset() {
    this.n = 0;
  }
  add(x: number, y: number, z: number, r: number, fy: number, up: Vector3, v: Vector3) {
    const c = this.items[this.n++];
    c.p.set(x, y, z);
    c.r = r;
    c.fy = fy;
    c.up.copy(up);
    c.v.copy(v);
    return c;
  }
  /** A fingerprint of the spine, to tell whether it moved. */
  sum() {
    let s = 0;
    for (let i = 0; i < this.n; i++) {
      const c = this.items[i];
      s += (c.p.x * 1.31 + c.p.y * 1.73 + c.p.z * 2.17 + c.r * 3.1 + c.fy * 0.7 + c.up.x + c.v.x * 1.9 + c.v.z * 0.3) * (i + 1);
    }
    return s;
  }
}

// The tube's rings, in three stretches: the tail (from its tip to where it joins the bottom coil), the coils (to
// where the neck turns up out of them, where its skin's pattern is anchored) and the neck (up into the head). Side on,
// the same stretches are the tail tip, the trunk along the ground and the neck.
const NT = 34;
const NC = 140;
const NN = 30;
const N = NT + NC + NN;
const ANCHOR = NT + NC;
const RAD = 24;
interface Rings {
  p: Float32Array;
  r: Float32Array;
  fy: Float32Array;
  up: Float32Array;
  v: Float32Array;
}
const rings = (): Rings => ({ p: new Float32Array(N * 3), r: new Float32Array(N), fy: new Float32Array(N), up: new Float32Array(N * 3), v: new Float32Array(N * 3) });

/** Uniform Catmull-Rom between b and c, for the thickness along the spine. */
const cr = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const DENSE = 10;
const curve = new CatmullRomCurve3([], false, 'centripetal');
const dense = Array.from({ length: 64 * DENSE + 1 }, () => new Vector3());
const cum = new Float64Array(64 * DENSE + 1);

/** Lays the rings evenly along a spine, stretch by stretch: [first point, last point, rings] (the last stretch ends on
 *  its last point; the others stop a ring short of theirs, where the next begins). */
function lay(spine: Spine, cuts: [number, number, number][], out: Rings) {
  const n = spine.n;
  const items = spine.items;
  spine.points.length = n;
  for (let i = 0; i < n; i++) spine.points[i] = items[i].p;
  curve.points = spine.points;
  const total = (n - 1) * DENSE;
  for (let k = 0; k <= total; k++) {
    curve.getPoint(k / total, dense[k]);
    cum[k] = k ? cum[k - 1] + dense[k].distanceTo(dense[k - 1]) : 0;
  }
  let ring = 0;
  let k = 0;
  cuts.forEach(([a, b, count], ci) => {
    const last = ci === cuts.length - 1;
    const l0 = cum[a * DENSE];
    const l1 = cum[b * DENSE];
    for (let q = 0; q < count; q++, ring++) {
      const l = l0 + ((l1 - l0) * q) / (last ? count - 1 : count);
      while (k < total - 1 && cum[k + 1] < l) k++;
      const span = cum[k + 1] - cum[k];
      const frac = span > 1e-9 ? clamp01((l - cum[k]) / span) : 0;
      const at = (k + frac) / DENSE;
      const s = Math.min(n - 2, Math.floor(at));
      const t = at - s;
      const i0 = Math.max(0, s - 1);
      const i3 = Math.min(n - 1, s + 2);
      const A = items[i0];
      const B = items[s];
      const Cc = items[s + 1];
      const D = items[i3];
      const o = ring * 3;
      out.p[o] = lerp(dense[k].x, dense[k + 1].x, frac);
      out.p[o + 1] = lerp(dense[k].y, dense[k + 1].y, frac);
      out.p[o + 2] = lerp(dense[k].z, dense[k + 1].z, frac);
      out.r[ring] = Math.max(0.2, cr(A.r, B.r, Cc.r, D.r, t));
      out.fy[ring] = cr(A.fy, B.fy, Cc.fy, D.fy, t);
      const e = t * t * (3 - 2 * t);
      out.up[o] = lerp(B.up.x, Cc.up.x, e);
      out.up[o + 1] = lerp(B.up.y, Cc.up.y, e);
      out.up[o + 2] = lerp(B.up.z, Cc.up.z, e);
      out.v[o] = lerp(B.v.x, Cc.v.x, e);
      out.v[o + 1] = lerp(B.v.y, Cc.v.y, e);
      out.v[o + 2] = lerp(B.v.z, Cc.v.z, e);
    }
  });
}

/** The tube's geometry, its vertices rewritten in place each time the spine moves. */
function tubeGeometry() {
  const g = new BufferGeometry();
  const verts = N * (RAD + 1);
  const attr = (size: number) => new BufferAttribute(new Float32Array(verts * size), size).setUsage(DynamicDrawUsage);
  g.setAttribute('position', attr(3));
  g.setAttribute('normal', attr(3));
  g.setAttribute('uv', attr(2));
  g.setAttribute('color', attr(3));
  g.setAttribute('plain', attr(1));
  const index: number[] = [];
  for (let i = 0; i < N - 1; i++) {
    for (let j = 0; j < RAD; j++) {
      const a = i * (RAD + 1) + j;
      const b = a + RAD + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  g.setIndex(index);
  return g;
}
const COS = Float32Array.from({ length: RAD + 1 }, (_, j) => Math.cos((j / RAD) * Math.PI * 2));
const SIN = Float32Array.from({ length: RAD + 1 }, (_, j) => Math.sin((j / RAD) * Math.PI * 2));

/** Writes the tube round the rings: each a ring of vertices about the spine, its belly (v = 0) turned away from its
 *  back; its skin measured along it by its thickness from the anchor; shadowed a little underneath and, coiled, where
 *  the neck rises out of the coils. */
function sweep(g: BufferGeometry, R: Rings, coiled: number) {
  const pos = g.attributes.position.array as Float32Array;
  const nor = g.attributes.normal.array as Float32Array;
  const uv = g.attributes.uv.array as Float32Array;
  const col = g.attributes.color.array as Float32Array;
  const bare = g.attributes.plain.array as Float32Array;
  const T = new Vector3();
  const H = new Vector3();
  const D = new Vector3();
  const S = new Vector3();
  const prevD = new Vector3(0, 1, 0);
  // Along the body: u, in tiles, from the anchor.
  const us = new Float32Array(N);
  const dist = (i: number, j: number) => Math.hypot(R.p[i * 3] - R.p[j * 3], R.p[i * 3 + 1] - R.p[j * 3 + 1], R.p[i * 3 + 2] - R.p[j * 3 + 2]);
  for (let i = ANCHOR + 1; i < N; i++) us[i] = us[i - 1] - dist(i, i - 1) / (PERIOD * Math.max(1.6, (R.r[i] + R.r[i - 1]) / 2));
  for (let i = ANCHOR - 1; i >= 0; i--) us[i] = us[i + 1] + dist(i, i + 1) / (PERIOD * Math.max(1.6, (R.r[i] + R.r[i + 1]) / 2));
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(N - 1, i + 1);
    T.set(R.p[b * 3] - R.p[a * 3], R.p[b * 3 + 1] - R.p[a * 3 + 1], R.p[b * 3 + 2] - R.p[a * 3 + 2]);
    if (T.lengthSq() < 1e-10) T.set(0, 1, 0);
    T.normalize();
    // Its back faces `up` while the spine runs level and `v` while it runs upright.
    const up = Math.abs(T.y);
    H.set(R.up[i * 3] * (1 - up) + R.v[i * 3] * up, R.up[i * 3 + 1] * (1 - up) + R.v[i * 3 + 1] * up, R.up[i * 3 + 2] * (1 - up) + R.v[i * 3 + 2] * up);
    D.copy(H).addScaledVector(T, -H.dot(T));
    if (D.lengthSq() < 0.04) D.copy(prevD).addScaledVector(T, -prevD.dot(T));
    D.normalize();
    prevD.copy(D);
    S.crossVectors(T, D);
    const r = R.r[i];
    const fy = R.fy[i];
    const cx = R.p[i * 3];
    const cy = R.p[i * 3 + 1];
    const cz = R.p[i * 3 + 2];
    // Where the neck meets the coils, a soft hollow (art.tsx's sn-hollow).
    const hollow = coiled * (i > ANCHOR - 12 && i < ANCHOR + 10 ? smooth(25.5, 20.5, cy) : 0);
    // Toward the tail tip the spots give out, as the flat tail has none (see spotless()).
    const plain = smooth(2.6, 1.8, r);
    for (let j = 0; j <= RAD; j++) {
      const c = COS[j];
      const s = SIN[j];
      const o = (i * (RAD + 1) + j) * 3;
      const dx = -c * D.x * fy + s * S.x;
      const dy = -c * D.y * fy + s * S.y;
      const dz = -c * D.z * fy + s * S.z;
      pos[o] = cx + dx * r;
      pos[o + 1] = cy + dy * r;
      pos[o + 2] = cz + dz * r;
      let nx = -c * D.x / fy + s * S.x;
      let ny = -c * D.y / fy + s * S.y;
      let nz = -c * D.z / fy + s * S.z;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l;
      ny /= l;
      nz /= l;
      nor[o] = nx;
      nor[o + 1] = ny;
      nor[o + 2] = nz;
      const ao = (1 - 0.3 * smooth(0.05, 1, -ny)) * (1 - 0.42 * hollow);
      col[o] = col[o + 1] = col[o + 2] = ao;
      const t = (i * (RAD + 1) + j) * 2;
      uv[t] = us[i];
      uv[t + 1] = j / RAD;
      bare[o / 3] = plain;
    }
  }
  g.attributes.position.needsUpdate = true;
  g.attributes.normal.needsUpdate = true;
  g.attributes.uv.needsUpdate = true;
  g.attributes.color.needsUpdate = true;
  g.attributes.plain.needsUpdate = true;
}

/** Fades the body's spots out where its `plain` says, into the bare flank of the same tile: round its green, the strip
 *  between the belly band and the row of spots, read there and back. */
function spotless(shader: { vertexShader: string; fragmentShader: string }) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float plain;\nvarying float vPlain;')
    .replace('#include <uv_vertex>', '#include <uv_vertex>\nvPlain = plain;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPlain;').replace(
    '#include <map_fragment>',
    `#ifdef USE_MAP
      vec4 sampledDiffuseColor = texture2D( map, vMapUv );
      float q = ( vMapUv.y - ${BELLY.toFixed(3)} ) / ${(1 - 2 * BELLY).toFixed(3)};
      vec4 flank = texture2D( map, vec2( vMapUv.x, ${BELLY.toFixed(3)} + 0.13 * ( 1.0 - abs( 2.0 * q - 1.0 ) ) ) );
      diffuseColor *= mix( sampledDiffuseColor, flank, vPlain * step( 0.0, q ) * step( q, 1.0 ) );
    #endif`,
  );
}

/* ---------------- the head ---------------- */

const headProfile = new SplineCurve(profileOf(HEAD_OUTLINE, HEAD_MID)).getPoints(64);
const snout = (x: number, y: number) => SNOUT.h * Math.exp(-((x / SNOUT.sx) ** 2) - ((y - SNOUT.y) / SNOUT.sy) ** 2);
/** How far forward the head's surface is, at a point of its front. */
const headZ = (x: number, y: number) => {
  const r = radiusAt(headProfile, y);
  const c = r > 0 ? Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) : 0;
  return HEAD_DEPTH * r * c + snout(x, y) * c * c;
};

// The spots round the back and sides of its head, where the face pressed on the front doesn't reach (seen side on as
// it strolls, and from behind): [degrees round from the front, height, width, height along the surface].
const HEAD_SPOTS: [number, number, number, number][] = [
  [180, 9.4, 3.8, 2.4],
  [180, -0.4, 2.8, 1.9],
  ...([1, -1] as const).flatMap((m): [number, number, number, number][] => [
    [150 * m, 10.4, 3, 2],
    [122 * m, 7.2, 3.4, 2.3],
    [98 * m, 9.8, 2.4, 1.7],
    [158 * m, 4.6, 3.2, 2.2],
    [110 * m, 2.2, 2.8, 2],
    [136 * m, -1.4, 2.4, 1.7],
  ]),
];
/** Paints the head's spots into its lathe's own grid (round it, up it), each as wide there as the head is narrow at
 *  its height so it sits round on the surface; white elsewhere, the spots in the shade that turns its green into theirs. */
function drawHeadSpots(ctx: CanvasRenderingContext2D) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  const skin = new Color(SKIN);
  const over = (hex: string) => {
    const c = new Color(hex);
    return new Color(Math.min(1, c.r / skin.r), Math.min(1, c.g / skin.g), Math.min(1, c.b / skin.b)).getStyle();
  };
  const dark = over(SNAKE.spot);
  const rim = over(SNAKE.spotEdge);
  const n = headProfile.length - 1;
  for (const [deg, y, w, h] of HEAD_SPOTS) {
    let j = 1;
    while (j < n && headProfile[j].y < y) j++;
    const a = headProfile[j - 1];
    const b = headProfile[j];
    const t = clamp01((y - a.y) / (b.y - a.y || 1));
    const r = lerp(a.x, b.x, t);
    const th = rad(deg);
    const round = r * Math.hypot(Math.cos(th), HEAD_DEPTH * Math.sin(th));
    const u = ((((th - Math.PI) / (Math.PI * 2)) % 1) + 1) % 1;
    const rx = (w / 2 / round / (Math.PI * 2)) * W;
    const ry = (h / 2 / a.distanceTo(b) / n) * H;
    const cy = (1 - (j - 1 + t) / n) * H;
    for (const dx of [-W, 0, W]) {
      ctx.save();
      ctx.translate(u * W + dx, cy);
      ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(-0.16, -0.2, 0, -0.16, -0.2, 1.2);
      g.addColorStop(0, dark);
      g.addColorStop(0.62, dark);
      g.addColorStop(1, rim);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function buildHead(faceTexture: Texture, skin: MeshPhysicalMaterial, tongueMat: MeshPhysicalMaterial) {
  const head = new Group();
  // The flat drawing's round head turned round its middle, less deep than wide, its snout standing out below the
  // eyes; green, with the cream of its chin underneath, running back into the belly band of its neck.
  const geo = new LatheGeometry(headProfile, 64, Math.PI);
  const p = geo.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const green = new Color(SKIN);
  const cream = new Color(SNAKE.belly);
  const c = new Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const r = radiusAt(headProfile, y) || 1;
    const front = Math.max(0, z / r);
    p.setZ(i, z * HEAD_DEPTH + snout(x, y) * front * front);
    const chin = smooth(-10.4, -11.6, y + 0.06 * x * x) * smooth(-7, -1, z);
    c.copy(green).lerp(cream, chin);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new BufferAttribute(colors, 3));
  relight(geo, 64, headProfile.length);
  const skull = new Mesh(geo, skin);
  head.add(skull);

  // The face, pressed onto the head from the front, as the flat drawing lays it out.
  head.updateMatrixWorld(true);
  const face = new MeshPhysicalMaterial({
    map: faceTexture,
    transparent: true,
    depthWrite: false,
    roughness: 0.5,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
    emissive: '#ffffff',
    emissiveMap: faceTexture,
    emissiveIntensity: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const projector = new Vector3(0, faceY(FACE.y + FACE.h / 2), 8);
  const size = new Vector3(FACE.w * FACE_SCALE, FACE.h * FACE_SCALE, 17.5);
  head.add(new Mesh(new DecalGeometry(skull, projector, new Euler(), size), face));

  // Its forked tongue, flicking out from the middle of its smile, forward and down: a tongue and two prongs, built
  // along +z so it shoots out by stretching.
  const tongue = new Group();
  const mouthY = faceY(27.6);
  tongue.position.set(0, mouthY, headZ(0, mouthY) - 0.7);
  tongue.rotation.x = 0.88;
  const strand = (from: Vector3, to: Vector3, r0: number, r1: number) => {
    const g = new TubeGeometry(new CatmullRomCurve3([from, from.clone().lerp(to, 0.5), to]), 8, r0, 8);
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const u = Math.floor(i / 9) / 8;
      const at = from.clone().lerp(to, u);
      const k = lerp(1, r1 / r0, u);
      q.setXYZ(i, at.x + (q.getX(i) - at.x) * k, at.y + (q.getY(i) - at.y) * k, at.z + (q.getZ(i) - at.z) * k);
    }
    g.computeVertexNormals();
    return new Mesh(g, tongueMat);
  };
  const fork = new Vector3(0, -0.2, 5.2);
  tongue.add(strand(new Vector3(0, 0, -0.5), fork, 0.48, 0.4), strand(fork, new Vector3(-1.35, -0.45, 7.6), 0.38, 0.14), strand(fork, new Vector3(1.35, -0.45, 7.6), 0.38, 0.14));
  tongue.visible = false;
  head.add(tongue);

  // Napping: a bubble that grows from its nostril, off to the side as the flat one.
  const bubble = new Group();
  bubble.position.set(faceX(34.8), faceY(23), headZ(faceX(34.8), faceY(23)) + 0.4);
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(2.6 * FACE_SCALE, -1.6 * FACE_SCALE, 1.4);
  film.scale.setScalar(5.6);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);
  return { head, tongue, bubble };
}

/** The buzz round its tail tip as it rattles (art.tsx's sn-buzz), on a sprite. */
function buzzTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.setTransform(8, 0, 0, 8, 0, -33 * 8);
  ctx.strokeStyle = SNAKE.skinDeep;
  ctx.lineWidth = 0.8;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D('M4.2 35.4Q3 37.4 3.8 39.6M12.8 35Q14 37 13.4 39.2M2.2 34Q.6 37.2 1.8 40.6'));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/* ---------------- the tail tip's poses ---------------- */

// Each flat pose's centreline, past the part hidden behind the bottom coil: seven points from where it comes out at
// the coil's left end to its tip, in the world's units. It comes out of the coil's end (where it joins it, turning in
// behind it), so its first points stay outside the coil's end.
const tailPose = (d: string) =>
  trace(d, 4)
    .slice(2)
    .map((q, i) => new Vector2(i < 2 ? Math.min(q.x - 32, -26 - i * 0.4) : q.x - 32, 61.6 - q.y));
const TAILS = Object.fromEntries(Object.entries(TAIL_D).map(([k, d]) => [k, tailPose(d)])) as Record<keyof typeof TAIL_D, Vector2[]>;
// At rest its curl is drawn a little larger, out from the coil's end, so it reads as a hook and not a knot.
for (const k of ['rest', 'flick'] as const) for (const q of TAILS[k]) q.sub(new Vector2(-25, 2.6)).multiply(new Vector2(1.35, 1.25)).add(new Vector2(-25.4, 2.6));
const TAIL_N = TAILS.rest.length;
/** Its thickness along the part that shows (the flat tube's taper), tip last. */
const TAIL_R = Array.from({ length: TAIL_N }, (_, i) => {
  const u = i / (TAIL_N - 1);
  return u < 0.15 ? 2.9 : lerp(2.9, 0.95, (u - 0.15) / 0.85);
});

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
  const skinTile = canvasOf(TILE.w, TILE.h);
  drawSkin(skinTile.ctx);
  skinTile.t.wrapS = skinTile.t.wrapT = RepeatWrapping;
  skinTile.t.needsUpdate = true;

  const gloss = { roughness: 0.4, clearcoat: 0.75, clearcoatRoughness: 0.22 };
  const bodyMat = new MeshPhysicalMaterial({ map: skinTile.t, vertexColors: true, ...gloss });
  bodyMat.onBeforeCompile = spotless;
  const headSpots = canvasOf(1024, 512);
  drawHeadSpots(headSpots.ctx);
  headSpots.t.needsUpdate = true;
  const headMat = new MeshPhysicalMaterial({ map: headSpots.t, vertexColors: true, ...gloss });
  const tipMat = new MeshPhysicalMaterial({ color: SKIN, ...gloss });
  const tongueMat = new MeshPhysicalMaterial({ color: C.tomato, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 });

  // The figure stands on the ground at its middle. Inside it the body sways and shudders (about the ground under its
  // middle), squashes and springs, and breathes; in that, the tube, its rounded tail tip, and the head on its pivot.
  const fig = new Group();
  const body = new Group();
  fig.add(body);
  const breath = new Group();
  body.add(breath);
  const tubeGeo = tubeGeometry();
  const tube = new Mesh(tubeGeo, bodyMat);
  tube.frustumCulled = false;
  breath.add(tube);
  const tip = new Mesh(new SphereGeometry(1, 14, 10), tipMat);
  breath.add(tip);
  const buzz = new Sprite(new SpriteMaterial({ map: buzzTexture(), transparent: true, depthWrite: false }));
  buzz.scale.set(16, 8, 1);
  buzz.visible = false;
  breath.add(buzz);
  const pivot = new Group();
  const h = buildHead(face.t, headMat, tongueMat);
  h.head.position.y = PIVOT;
  pivot.add(h.head);
  breath.add(pivot);

  const coil = new Spine();
  const side = new Spine();
  const coilRings = rings();
  const sideRings = rings();
  const mixed = rings();
  const tail = Array.from({ length: TAIL_N }, () => new Vector2());
  const headQ = new Quaternion();
  const baseQ = new Quaternion();
  const napQ = new Quaternion().setFromEuler(new Euler(0.06, -NAP_TURN * 0.8, rad(9), 'YXZ'));
  const sideQ = new Quaternion();
  const gazeQ = new Quaternion();
  const gaze = new Euler();
  const center = new Vector3();
  const headBack = new Vector3();
  const tmp = new Vector3();
  const sideUp = new Vector3();
  const lean = new Vector3();
  // The neck's points inside and under the head (in the head's own frame, from its middle): upright, it comes up into
  // the head from under its chin; napping, from behind, over the coils.
  const ATTACH = [
    [new Vector3(0, -15.5, -0.8), new Vector3(0, -1.2, -13.5)],
    [new Vector3(0, -9, -1.2), new Vector3(0, -0.4, -8.5)],
    [new Vector3(0, -3, -1.8), new Vector3(0, 0, -3)],
  ];
  const ATTACH_R = [6.9, 6.3, 5.4];
  const attach = ATTACH.map(() => new Vector3());
  const trunkX = new Float32Array(SLITHER.count + 1);
  const trunkZ = new Float32Array(SLITHER.count + 1);

  const W = { raise: 0, lean: 0, long: 0, curl: 0 };
  let doze = 0;
  let lastSum = NaN;
  let grinning = false;
  let lastGait = 0;
  let uncoiled = 0;

  /** Where a point of the head's frame is, in the body's. */
  const fromHead = (local: Vector3, scale: number, out: Vector3) => out.copy(local).multiplyScalar(scale).add(tmp.set(0, PIVOT, 0)).applyQuaternion(headQ).add(pivot.position);

  const model: Model = {
    root: fig,
    bubble: h.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [14 + i * 4.2, 49 + i * 5, 17]), size: [4.4, 5.2, 6], nap: [-5, -14, 4] },
      notes: { at: [0, 1].map((i) => [23.5 + i * 5, 52 + i * 5.6, 8]), size: [6.6, 5.8], danceLow: 2 },
      shadow: { w: 52, d: 10, z: 2, napGrow: [0.12, 0.2], napZ: 2 },
      turn: { walk: WALK_TURN, nap: NAP_TURN, yaw: 0.38, pitch: 0.2, stand: WALK_TURN },
    },
    drawFace(f: Face) {
      drawFace(face.ctx, f, grinning);
      face.t.needsUpdate = true;
    },
    apply(f) {
      const { lie, crossed, dt } = f;
      const walking = f.walking;
      grinning = f.on('is-happy');
      // How far it has uncoiled (getting up to stroll), and how far it has turned side on to slither.
      const w = smooth(0, 1, f.stand);
      uncoiled = w;
      const walkW = f.stand > 0.01 && !f.lying ? clamp01(Math.abs(f.facing) / WALK_TURN) : 0;
      lastGait = f.gait;

      // The whole body: swaying to hum and dance (about the ground under its middle), shuddering when cross,
      // squashing and springing in the hop, bobbing to the dance's beat, breathing.
      body.position.x = f.shake;
      body.rotation.z = walking ? 0 : -rad(f.sway);
      let sx = 1;
      let sy = 1;
      if (f.hop >= 0) {
        sx *= keys(HOP_SX, f.hop, OUT);
        sy *= keys(HOP_SY, f.hop, OUT);
      }
      if (f.dance >= 0) {
        sy *= 1 + f.bob * 0.027;
        sx *= 1 - f.bob * 0.02;
      }
      body.scale.set(sx, sy, sx);
      breath.scale.set(f.bx, f.by, f.bx);

      // The tail tip's acts, eased a touch so one cut short settles.
      let raise = 0;
      let leanTo = 0;
      if (f.wave >= 0) {
        raise = keys(WAVE_RAISE, f.wave, IN_OUT);
        leanTo = keys(WAVE_LEAN, f.wave, IN_OUT);
      } else if (f.dance >= 0) {
        raise = keys(DANCE_RAISE, f.dance, IN_OUT);
        leanTo = keys(DANCE_LEAN, f.dance, IN_OUT);
      } else if (f.jump >= 0) raise = keys(CHEER_RAISE, f.jump, OUT);
      else if (f.stretch < 0) raise = clamp01(f.raiseL / 100);
      const stretched = f.stretch >= 0 ? keys(STRETCHED, f.stretch, OUT) : 0;
      const curling = f.once('is-twitch-right', 0.52);
      const quiet = f.wave < 0 && f.jump < 0 && f.dance < 0 && f.stretch < 0 && !f.angry;
      const curl = quiet && curling >= 0 ? keys(CURL, curling, IN_OUT) : 0;
      W.raise = approach(W.raise, raise, dt, 0.03);
      W.lean = approach(W.lean, leanTo, dt, 0.03);
      W.long = approach(W.long, stretched, dt, 0.03);
      W.curl = approach(W.curl, curl, dt, 0.03);
      // Cross, it rattles in bursts on the stamp's beat.
      const beat = f.angry && f.motion ? (f.age('is-angry') % 3.2) / 3.2 : -1;
      const rattle = beat >= 0 ? rad(keys(RATTLE, beat, (t) => t)) * crossed : 0;
      const hi = TAILS.high;
      const toward = W.lean < 0 ? TAILS.in : TAILS.out;
      for (let i = 0; i < TAIL_N; i++) {
        const q = tail[i].copy(hi[i]).lerp(toward[i], Math.abs(W.lean));
        q.lerpVectors(TAILS.rest[i], q, W.raise);
        q.lerp(TAILS.long[i], W.long);
        q.lerp(TAILS.flick[i], W.curl);
        q.lerp(TAILS.cross[i], crossed);
      }
      // Rattling about where it comes out; dreaming, its tip twitches.
      const root = tail[0];
      for (let i = 1; i < TAIL_N; i++) {
        const q = tail[i];
        const a = rattle * (0.6 + (0.6 * i) / TAIL_N) + (i > TAIL_N - 4 ? rad(f.dream) * 2.2 * lie : 0);
        if (!a) continue;
        const pivotAt = i > TAIL_N - 4 && !rattle ? tail[TAIL_N - 4] : root;
        const dx = q.x - pivotAt.x;
        const dy = q.y - pivotAt.y;
        q.set(pivotAt.x + dx * Math.cos(a) - dy * Math.sin(a), pivotAt.y + dx * Math.sin(a) + dy * Math.cos(a));
      }

      // The head: up a touch as it perks (it has no ears), reaching up as it wakes, drawn back when cross, laid on
      // its coils to nap, held up on its neck side on; turned toward the pointer, tipped to wonder, nodding off,
      // bobbing to the dance.
      doze = approach(doze, f.asleep && !f.lying ? 1 : 0, dt, 0.2);
      const reach = f.stretch >= 0 ? keys(REACH, f.stretch, OUT) : 0;
      center.copy(REST_HEAD);
      center.y += f.perk * 1.2 + reach * 3.4 - crossed * 1.6;
      center.z -= crossed * 3;
      center.lerp(NAP_HEAD, lie);
      baseQ.identity().slerp(napQ, lie);
      tmp.copy(SIDE_HEAD);
      tmp.y += f.perk * 0.8 - doze * 1.1;
      center.lerp(tmp, w);
      sideQ.setFromAxisAngle(Y_AXIS, -f.dir * 0.24 * walkW);
      baseQ.slerp(sideQ, w);
      gaze.set(f.pitch + doze * 0.16, f.yaw, f.roll - rad(f.headRoll), 'YXZ');
      headQ.copy(baseQ).multiply(gazeQ.setFromEuler(gaze));
      // It turns about the point under its chin, PIVOT below its middle.
      pivot.position.copy(center).sub(tmp.set(0, PIVOT, 0).applyQuaternion(baseQ));
      pivot.quaternion.copy(headQ);
      const headScale = lerp(1, 0.96, crossed) * lerp(1, 0.92, lie);
      h.head.scale.setScalar(headScale);
      headBack.copy(BACK).applyQuaternion(headQ);
      ATTACH.forEach(([upright, napping], i) => fromHead(tmp.copy(upright).lerp(napping, lie * (1 - w)), headScale, attach[i]));
      // The tongue flicks out to taste the air, now and then and as it jumps for joy.
      const flick = Math.max(f.once('is-twitch-left', 0.52), f.once('is-twitch-right', 0.52), f.once('is-happy', 0.52));
      const out = flick >= 0 ? keys(TONGUE, flick, OUT) : 0;
      h.tongue.visible = out > 0.02;
      h.tongue.scale.set(0.7 + 0.3 * out, 0.7 + 0.3 * out, Math.max(0.02, out));

      // ---- Coiled: tail, bottom coil, a step up at the back, upper coil, turning up into the neck. ----
      // Cross, the coils pull tight (narrower, taller); napping, they lie low, the upper one off to its left side
      // under its head; jumping, the bottom coil trails below.
      const k = 1 - 0.06 * crossed;
      const tall = 1 + 0.03 * crossed;
      const fy1 = lerp(1, 0.9, lie) * tall;
      const fy2 = lerp(1, 0.88, lie) * tall;
      const trail = f.jump >= 0 ? 2.2 * keys(TRAIL, f.jump, OUT) : 0;
      const y1 = RING1.r * fy1 - trail;
      const y2 = RING2.y * tall - 2.6 * lie;
      const shift2 = 2.4 * lie;
      const E1 = (deg: number) => tmp.set(RING1.x * k * Math.cos(rad(deg)), y1, RING1.z * k * Math.sin(rad(deg)));
      const E2 = (deg: number) => tmp.set(RING2.x * k * Math.cos(rad(deg)) + shift2, y2, RING2.z * k * Math.sin(rad(deg)));
      const dy1 = y1 - RING1.r;
      coil.reset();
      for (let i = TAIL_N - 1; i >= 0; i--) {
        const q = tail[i];
        coil.add(q.x, Math.max(q.y + dy1 * (1 - i / TAIL_N), TAIL_R[i] * 0.95), lerp(-3, 2.5, i / (TAIL_N - 1)), TAIL_R[i], 1, UP, OUTWARD);
      }
      // Out of the left end of the bottom coil, turning in behind it to run along it.
      coil.add(-21.6, 4.6 + dy1, -3.6, 4.2, 1, UP, OUTWARD);
      const join = coil.n;
      // One spiral, wound the way that lets the tail come straight out of the coil's left end: the bottom coil from
      // behind its left end along the back, round the right, across the front and round the left end again; there it
      // steps up tucked inside itself, under the upper coil, and comes up at the back to be the upper coil, round the
      // right, across the front and round to the back again, where it lies over its own start; then in and up out of
      // the middle into the neck.
      for (let s = 0; s <= 16; s++) {
        E1(205 + (s * 355) / 16);
        coil.add(tmp.x, tmp.y, tmp.z, RING1.r, fy1, UP, BACK);
      }
      const step: [number, number, number][] = [
        [215, 0.5, 0.03],
        [230, 0.9, 0.2],
        [245, 1, 0.4],
        [260, 1, 0.58],
        [275, 1, 0.75],
        [290, 1, 0.88],
        [305, 1, 0.96],
      ];
      for (const [deg, ur, uy] of step) {
        const a = rad(deg);
        coil.add(
          lerp(RING1.x, RING2.x, ur) * k * Math.cos(a) + shift2 * ur,
          lerp(y1, y2, uy),
          lerp(RING1.z, RING2.z, ur) * k * Math.sin(a),
          lerp(RING1.r, RING2.r, ur),
          lerp(fy1, fy2, uy),
          UP,
          BACK,
        );
      }
      for (let s = 0; s <= 13; s++) {
        E2(320 + (s * 280) / 13);
        coil.add(tmp.x, tmp.y, tmp.z, RING2.r, fy2, UP, BACK);
      }
      const turnIn: [number, number, number, number][] = [
        [-2.6, 16.2, -6.2, 6.2],
        [-0.8, 18.4, -3.8, 7],
      ];
      for (const [x, y, z, r] of turnIn) coil.add(x * k + shift2, y + (y2 - RING2.y), z * k, r, 1, UP, BACK);
      const anchor = coil.n - 1;
      // The neck: up to the head, or napping, over the upper coil into the back of its head.
      lean.set(lerp(0, -2.2, lie), lerp(23, 23.4, lie), lerp(-1.2, 2.6, lie));
      coil.add(lean.x, lean.y, lean.z, 7.7, 1, UP, BACK);
      attach.forEach((a, i) => coil.add(a.x, a.y, a.z, ATTACH_R[i], 1, UP, headBack));

      // ---- Uncoiled: the trunk along the ground from the tail tip to where the neck rises, the neck up to its head.
      // Side on, it trails straight behind and rolls its belly a little toward us; standing facing us, it lies off to
      // its left, curving a little forward, so it shows beside the neck (and stays behind it on screen as it turns to
      // go right).
      const t = f.gait;
      sideUp.set(f.dir * Math.sin(0.22 * walkW), Math.cos(0.22 * walkW), 0);
      side.reset();
      if (w > 0.001) {
        const aside = 1 - walkW;
        let x = 0;
        let z = SLITHER.neckZ;
        for (let i = 0; i <= SLITHER.count; i++) {
          const s = i * SLITHER.step;
          if (i) {
            const a = aside * (1.25 + (0.5 * s) / TRUNK);
            x -= Math.sin(a) * SLITHER.step;
            z -= Math.cos(a) * SLITHER.step;
          }
          trunkX[i] = x;
          trunkZ[i] = z;
        }
        for (let i = SLITHER.count; i >= 0; i--) {
          const s = i * SLITHER.step;
          const r = s < 12 ? SLITHER.r : lerp(SLITHER.r, SLITHER.tip, (s - 12) / (TRUNK - 12));
          const u = s / 9;
          const amp = SLITHER.amp * (u >= 1 ? 1 : u * u * (3 - 2 * u)) * (1 - (0.3 * s) / TRUNK);
          const hump = (amp * (1 - Math.cos(2 * Math.PI * (s / SLITHER.lambda - t)))) / 2;
          side.add(trunkX[i], r + hump, trunkZ[i], r, 1, sideUp, sideUp);
        }
        side.add(0, 7.4, 13.4, SLITHER.r, 1, sideUp, BACK);
        side.add(0, 14, 14.6, SLITHER.r, 1, sideUp, BACK);
        attach.forEach((a, i) => side.add(a.x, a.y, a.z, ATTACH_R[i] * 0.78, 1, sideUp, headBack));
      }
      const sideJoin = SLITHER.count - Math.round(24.9 / SLITHER.step);
      const sideAnchor = SLITHER.count;

      // ---- Rebuilt only when it moved. ----
      const sum = coil.sum() * 1.7 + side.sum() * 0.9 + w * 13.7;
      if (sum !== lastSum) {
        lastSum = sum;
        if (w < 0.999) lay(coil, [[0, join, NT], [join, anchor, NC], [anchor, coil.n - 1, NN]], coilRings);
        if (w > 0.001) lay(side, [[0, sideJoin, NT], [sideJoin, sideAnchor, NC], [sideAnchor, side.n - 1, NN]], sideRings);
        const R = w <= 0.001 ? coilRings : w >= 0.999 ? sideRings : mixed;
        if (R === mixed) {
          for (const key of ['p', 'r', 'fy', 'up', 'v'] as const) {
            const a = coilRings[key];
            const b = sideRings[key];
            const m = mixed[key];
            for (let i = 0; i < m.length; i++) m[i] = a[i] + (b[i] - a[i]) * w;
          }
        }
        sweep(tubeGeo, R, 1 - w);
        tip.position.set(R.p[0], R.p[1], R.p[2]);
        tip.scale.setScalar(R.r[0]);
      }
      // The buzz round its tail tip as it rattles.
      const buzzing = beat >= 0 ? keys(BUZZ, beat, (q) => q) * crossed * (1 - w) : 0;
      buzz.visible = buzzing > 0.01;
      if (buzz.visible) {
        buzz.position.set(tip.position.x - 0.4, tip.position.y + 0.4, tip.position.z + 2);
        (buzz.material as SpriteMaterial).opacity = buzzing;
      }
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return { gait: r(lastGait), uncoiled: r(uncoiled), raise: r(W.raise), tailTipY: r(tip.position.y), headY: r(pivot.position.y + PIVOT), doze: r(doze) };
    },
  };
  return model;
};
