/**
 * The Guy in 3D (runs on ../3d/runtime.ts, which reads his life off the bubble's svg every frame).
 *
 * Built from rounded shapes in code, part for part as the flat drawing (art.tsx): his big head with its styled brown
 * hair swept up into a quiff (a whole head of hair, the back and sides too), ears and a little nose; the Tomato tee
 * with short sleeves and a crew neck, navy boxer shorts with Marigold dots, bare legs and cream slippers; arms that
 * bend at the elbow, so his hand comes up beside his big head to wave, to pump a fist and to dance. His face is the
 * flat face: the same paths (brows, eyes, happy, shut and cross eyes, smile, grin, yawn, frown, blush, stubble) drawn
 * into a texture and pressed onto his head. Units are the flat drawing's grid: x across from its middle, y up from the
 * ground under him, z toward the viewer.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  QuadraticBezierCurve3,
  Quaternion,
  Raycaster,
  RepeatWrapping,
  SphereGeometry,
  SplineCurve,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, mirror } from '../kit';
import { bubbleTexture, type Face, type ModelFactory, type Model } from '../3d/kit';
import { IN_OUT, OUT, RUSTLE, approach, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { GUY, guyEyes } from './art';

/* ---------------- where things are, on the flat drawing's grid ---------------- */

/** The torso turns, sways and lies down about his hips (the flat drawing's torso origin, gy 50). */
const HIP_Y = 11.6;
/** His head turns about the top of his neck (gy 35) and its middle is at gy 22.8. */
const NECK_Y = 26.6;
const HEAD_Y = 38.8;
/** Shoulders (gy 39.2) and hips, out from his middle. */
const SHOULDER = { x: 7.8, y: 22.4 };
const HIP_X = 3.8;
/** The camera looks at this height; the face is pressed on a touch smaller about it, as it sits nearer the camera. */
const TARGET_Y = 29.6;
const FS = 0.962;
/** Where a point of the flat face lands on the head (head-local). */
const faceX = (gx: number) => (gx - 32) * FS;
const faceY = (gy: number) => TARGET_Y + (32 - gy) * FS - HEAD_Y;

/* ---------------- the face, drawn as the flat Guy's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 15.5, y: 12.5, w: 33, h: 25, px: 16 };
const P = (d: string) => new Path2D(d);
const HAIR_SHADE = P('M22.9 21.2C23.2 19.4 24.4 18.3 26 17.6C28.4 16.6 31.4 15.7 34.2 15.5C37 15.4 39.6 16.3 40.8 18.6C41.3 19.6 41.5 20.6 41.6 21.4');
const STUBBLE = P('M21.2 24.6c.2 6.4 4.6 10.8 10.8 10.8s10.6-4.4 10.8-10.8c-.6 2.6-2 4.2-3.8 4.6-1.8-1.4-4.2-1.8-7-1.8s-5.2.4-7 1.8c-1.8-.4-3.2-2-3.8-4.6Z');
const BROW = [
  { path: P('M23.4 20.3q3-1.7 6.2-.6'), cx: 26.5, cy: 19.4 },
  { path: P('M34.4 19.3q3.2-1.5 6.2.6'), cx: 37.5, cy: 19 },
];
const HAPPY = P('M24.3 24.8Q26.7 22.2 29.1 24.8M34.9 24.8Q37.3 22.2 39.7 24.8');
const SHUT = P('M24.3 23.8Q26.7 26 29.1 23.8M34.9 23.8Q37.3 26 39.7 23.8');
const GLARE_BROW = 'M22.4 18.7Q26.6 18.5 30.8 21.4L30.2 22.7Q26.4 20.8 22.5 20.7Z';
const GLARE_EYE = 'M24.3 22L29.1 23.6C29.1 25.4 28.1 26.6 26.7 26.6C25.3 26.6 24.3 25.2 24.3 22Z';
const GLARE_BROWS = [P(GLARE_BROW), P(mirror(GLARE_BROW))];
const GLARE_EYES = [P(GLARE_EYE), P(mirror(GLARE_EYE))];
const CREASE = P('M31.3 20.2Q31.6 21.2 31.2 22M32.7 20.2Q32.4 21.2 32.8 22');
const NOSE = P('M32.3 25.6q-1 2.5.4 3');
const SMILE = P('M28.5 30.9Q32.1 33.5 35.9 30.4M35.7 30.2l.8-.45');
const GRIN = P('M28.1 30.2Q32 31.5 36 29.9Q35.5 34.7 32 34.8Q28.7 34.7 28.1 30.2Z');
const TEETH = P('M28.6 30.55Q32 31.75 35.5 30.35L35.35 31.45Q32 32.7 28.85 31.6Z');
const TONGUE = P('M29.9 33.8Q32 32.6 34.3 33.6Q33.5 34.75 32 34.8Q30.6 34.75 29.9 33.8Z');
const FROWN = P('M29.3 33Q32 30.9 34.7 32.8');

/** What the face shows beyond the runtime's Face: brows lifted and flicked, a yawn, a grin in the jump, sleepy lids. */
interface Looks {
  lift: [number, number];
  tilt: [number, number];
  yawn: boolean;
  cheer: boolean;
  sleepy: boolean;
}

function drawFace(ctx: CanvasRenderingContext2D, f: Face, look: Looks) {
  const g = GUY;
  const s = FACE.px;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -FACE.x * s, -FACE.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  /** Fills a shape with a gradient laid out on a box (as SVG's objectBoundingBox). */
  const inBox = (x: number, y: number, w: number, h: number, fill: (ctx: CanvasRenderingContext2D) => void) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, h);
    fill(ctx);
    ctx.restore();
  };
  const iris = (x: number, y: number, w: number, h: number) =>
    inBox(x, y, w, h, (c) => {
      const grad = c.createRadialGradient(0.4, 0.3, 0, 0.4, 0.3, 0.8);
      grad.addColorStop(0, g.irisLight);
      grad.addColorStop(0.5, g.iris);
      grad.addColorStop(1, g.irisDeep);
      c.fillStyle = grad;
      c.fillRect(0, 0, 1, 1);
    });
  const squash = (cx: number, cy: number, lid: number, draw: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 1 - 0.9 * lid);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  };
  const lid = look.sleepy ? Math.max(f.lid, 0.55) : f.lid;

  // A soft shadow under his hair on his brow.
  ctx.save();
  ctx.filter = `blur(${0.45 * s}px)`;
  ctx.globalAlpha = 0.3;
  ctx.strokeStyle = g.skinShade;
  ctx.lineWidth = 1.6;
  ctx.stroke(HAIR_SHADE);
  ctx.restore();

  // Light stubble along his jaw, chin and upper lip, fading in toward the chin.
  {
    const grad = ctx.createLinearGradient(0, 25, 0, 35.4);
    grad.addColorStop(0, 'rgb(46 30 21 / 0)');
    grad.addColorStop(0.45, 'rgb(70 40 26 / 0.06)');
    grad.addColorStop(1, 'rgb(70 40 26 / 0.13)');
    ctx.fillStyle = grad;
    ctx.fill(STUBBLE);
  }

  // Rosy cheeks.
  for (const cx of [22.9, 41.1]) {
    ctx.save();
    ctx.translate(cx, 28.6);
    ctx.scale(2.5 * f.swell, 1.45 * f.swell);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, g.blush);
    grad.addColorStop(1, 'rgb(255 143 128 / 0)');
    ctx.globalAlpha = Math.min(1, 0.75 * f.blush);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (f.eyes === 'glare') {
    // Cross: heavy brows slanting down to his nose, eyes cut flat beneath, a crease between.
    ctx.fillStyle = g.hairDeep;
    GLARE_BROWS.forEach((b) => ctx.fill(b));
    [26.7, 37.3].forEach((cx, i) =>
      squash(cx, 24.3, lid, () => {
        ctx.save();
        ctx.clip(GLARE_EYES[i]);
        iris(cx - 2.4, 22, 4.8, 4.6);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(cx + (i ? -0.3 : 0.3) + f.px * 0.5, 24.6 + f.py * 0.3, 1.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = C.white;
        ctx.beginPath();
        ctx.arc(cx + (i ? 0.5 : 1.1) + f.px * 0.5, 24.1 + f.py * 0.3, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }),
    );
    ctx.strokeStyle = g.skinDeep;
    ctx.lineWidth = 0.5;
    ctx.stroke(CREASE);
  } else {
    // His brows: the right a touch higher, both lifting as he perks up, one flicking up now and then.
    ctx.strokeStyle = g.hairDeep;
    ctx.lineWidth = 1.55;
    BROW.forEach((b, i) => {
      ctx.save();
      ctx.translate(b.cx, b.cy - look.lift[i]);
      ctx.rotate(look.tilt[i]);
      ctx.translate(-b.cx, -b.cy);
      ctx.stroke(b.path);
      ctx.restore();
    });
    if (f.eyes === 'open') {
      for (const e of guyEyes) {
        squash(e.cx, e.cy + e.ry * 0.1, lid, () => {
          const ring = new Path2D();
          ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
          ctx.save();
          ctx.clip(ring);
          iris(e.cx - e.rx, e.cy - e.ry, e.rx * 2, e.ry * 2);
          ctx.fillStyle = C.ink;
          ctx.beginPath();
          ctx.ellipse(e.cx + f.px * 0.9, e.cy + f.py * 0.85, e.pupil?.rx ?? 1.35, e.pupil?.ry ?? 1.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = C.white;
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
      ctx.strokeStyle = g.hairDeep;
      ctx.lineWidth = f.eyes === 'happy' ? 1.5 : 1.35;
      ctx.stroke(f.eyes === 'happy' ? HAPPY : SHUT);
    }
  }

  // The shading line down the side of his nose (the nose itself stands out in 3D).
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = g.skinShade;
  ctx.lineWidth = 0.7;
  ctx.stroke(NOSE);
  ctx.restore();

  // His mouth: the confident smile; an open grin; a yawn on waking; a frown when cross.
  if (f.eyes === 'shut' && look.yawn) {
    ctx.fillStyle = g.mouth;
    ctx.strokeStyle = g.lip;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.ellipse(32, 32, 1.9, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = g.tongue;
    ctx.beginPath();
    ctx.ellipse(32, 33.3, 1.2, 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.mouth === 'grin' || (look.cheer && f.mouth === 'smile')) {
    ctx.fillStyle = g.mouth;
    ctx.fill(GRIN);
    ctx.fillStyle = C.white;
    ctx.fill(TEETH);
    ctx.fillStyle = g.tongue;
    ctx.fill(TONGUE);
    ctx.strokeStyle = g.lip;
    ctx.lineWidth = 0.7;
    ctx.stroke(GRIN);
  } else {
    ctx.strokeStyle = g.lip;
    ctx.lineWidth = 1.1;
    ctx.stroke(f.mouth === 'frown' ? FROWN : SMILE);
  }
}

/* ---------------- shapes ---------------- */

/** A lathe turned from a smooth profile of (radius, height) points given bottom to top, spaced evenly along it. */
function lathe(points: [number, number][], segments = 40, n = 40) {
  const curve = new SplineCurve(points.map(([r, y]) => new Vector2(r, y)));
  const geo = new LatheGeometry(curve.getSpacedPoints(n), segments);
  geo.userData.length = curve.getLength();
  return geo;
}
/** Stretches a lathe's texture coordinates to world units, so a pattern keeps its size on every part. */
function worldUV(geo: BufferGeometry, around: number, along: number, tile: number) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * around) / tile, (uv.getY(i) * along) / tile);
  return geo;
}

// His skull: as wide as the flat face, its chin where the flat face's is, rounder than an ellipse at the cheeks and
// temples (the flat outline is), and taller above his brow, under his hair.
const SKULL = { x: 11.6, up: 13.6, down: 12.6, z: 11.2 };
function skullPoint(d: Vector3, out = new Vector3()) {
  const ry = d.y >= 0 ? SKULL.up : SKULL.down;
  const push = 1 + 0.12 * Math.abs(d.x * d.y) + 0.07 * Math.abs(d.z * d.y);
  return out.set(d.x * SKULL.x * push, d.y * ry * push, d.z * SKULL.z * push);
}

// His hairline, all the way round: how far down from the crown his hair comes (degrees from the top), by the angle
// round his head (from the front, + to our right). Low at the left of his brow and high at the right, as the flat
// drawing sweeps it; sideburns in front of his ears; just over his ears; down to the nape at the back.
const HAIRLINE: [number, number][] = [
  [-180, 155],
  [-140, 146],
  [-118, 132],
  [-106, 114],
  [-100, 86],
  [-80, 79],
  [-66, 89],
  [-58, 92],
  [-52, 82],
  [-49, 72.5],
  [-40, 69.5],
  [-31, 66.5],
  [-18, 61.5],
  [-3, 59],
  [12, 57],
  [24, 56],
  [36, 59],
  [42, 64],
  [48, 71.5],
  [51, 81],
  [55, 90.5],
  [60, 92],
  [66, 89],
  [80, 79],
  [100, 86],
  [106, 114],
  [118, 132],
  [140, 146],
  [180, 155],
];
function hairlineAt(phi: number) {
  const d = ((((phi * 180) / Math.PI + 180) % 360) + 360) % 360 - 180;
  const T = HAIRLINE;
  let i = 0;
  while (i < T.length - 2 && d > T[i + 1][0]) i++;
  const p0 = i > 0 ? T[i - 1] : [T[T.length - 2][0] - 360, T[T.length - 2][1]];
  const p1 = T[i];
  const p2 = T[i + 1];
  const p3 = i + 2 < T.length ? T[i + 2] : [T[1][0] + 360, T[1][1]];
  const h = p2[0] - p1[0];
  const u = (d - p1[0]) / h;
  const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0])) * h;
  const m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0])) * h;
  const u2 = u * u;
  const u3 = u2 * u;
  return rad((2 * u3 - 3 * u2 + 1) * p1[1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[1] + (u3 - u2) * m2);
}

/**
 * The outside of his hair: a rounded box (a superellipsoid) fitted to the flat drawing's outline, broad and nearly flat
 * on top, a little wider on our right (the side it sweeps to) than on the left where it parts, standing out over his
 * brow and closer to his head at the back. Low down it falls inside the skull, where the hair lies thin.
 */
const HAIR = { x: 0.6, y: 6.7, z: 0.5, left: 11.6, right: 12, up: 11.6, front: 12.4, back: 12.1, n: 2.3 };
function hairOuter(d: Vector3) {
  const f = (k: number) => {
    const x = k * d.x - HAIR.x;
    const y = k * d.y - HAIR.y;
    const z = k * d.z - HAIR.z;
    const n = HAIR.n;
    return Math.abs(x / (x < 0 ? HAIR.left : HAIR.right)) ** n + Math.abs(y / HAIR.up) ** n + Math.abs(z / (z < 0 ? HAIR.back : HAIR.front)) ** n;
  };
  let lo = 0;
  let hi = 40;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < 1) lo = mid;
    else hi = mid;
  }
  // Swept up from low on our left to the quiff on our right, as the flat outline climbs: lower at the upper left.
  return lo * (1 - 0.3 * Math.max(0, -d.x) * Math.max(0, d.y) ** 2.5);
}
/** The front of his quiff, over his brow and a little to our right (its highlight). */
const QUIFF = new Vector3(0.18, 0.74, 0.65).normalize();

/**
 * His hair: a shell over the top of his skull, from the crown down to the hairline all the way round. Short at the
 * sides and back, fuller on top, swept up into a quiff over his brow; combed into soft ridges that sweep up and to
 * our right, lighter along their tops. Its edge tucks just under the skin, so it meets his face with no gap.
 */
function hairGeometry() {
  const S = 180;
  const R = 44;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const base = new Color(GUY.hair);
  const light = new Color(GUY.strand);
  const deep = new Color(GUY.hairDeep);
  const sheen = new Color(GUY.hairLight);
  const d = new Vector3();
  const p = new Vector3();
  const n = new Vector3();
  const c = new Color();
  for (let j = 0; j <= S; j++) {
    const phi = -Math.PI + (2 * Math.PI * j) / S;
    const edge = hairlineAt(phi);
    for (let i = 0; i <= R; i++) {
      const s = i / R;
      const theta = s * edge;
      d.set(Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi));
      skullPoint(d, p);
      n.set(p.x / SKULL.x ** 2, p.y / (d.y >= 0 ? SKULL.up : SKULL.down) ** 2, p.z / SKULL.z ** 2).normalize();
      // As thick as the outside of his hair is from his skull, smoothly never less than a thin layer.
      const thin = 0.3 + 0.35 * smooth(0.1, 0.6, d.y);
      const over = hairOuter(d) - p.length();
      const body = (thin + over + Math.sqrt((thin - over) ** 2 + 0.9)) / 2;
      // Broad locks sweeping up and over to our right in front, fading out at the crown and the edge; combed
      // straight down behind, and quieter there.
      const front = smooth(-0.4, 0.7, Math.cos(phi));
      const phase = 11 * phi + 9 * theta * front;
      // How far in from the hairline (so neighbours with very different hairlines taper alike).
      const inside = clamp01((edge - theta) / 0.3);
      const crown = clamp01((s - 0.06) / 0.25);
      const ridgeK = crown * inside * smooth(0.0, 0.5, d.y) * (0.5 + 0.5 * front);
      const ridge = (0.2 * Math.sin(phase) + 0.08 * Math.sin(3 * phi - 4 * theta)) * ridgeK;
      const fall = 1 - (1 - inside) ** 4;
      const t = -0.18 + (body + 0.18) * fall + ridge;
      p.addScaledVector(n, t);
      pos.push(p.x, p.y, p.z);
      const crest = (0.5 + 0.5 * Math.sin(phase - 0.5)) ** 8 * crown * inside;
      c.copy(base)
        .lerp(light, 0.7 * crest * (0.4 + 0.6 * front))
        .lerp(sheen, 0.22 * Math.max(0, d.dot(QUIFF)) * (1 - s))
        .lerp(deep, 0.35 * (1 - inside) ** 2);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < S; j++) {
    for (let i = 0; i < R; i++) {
      const a = j * (R + 1) + i;
      const b = (j + 1) * (R + 1) + i;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Smooth the seam at the back and the crown, where the grid meets itself.
  const nrm = geo.attributes.normal;
  const sum = new Vector3();
  const tmp = new Vector3();
  for (let i = 0; i <= R; i++) {
    const a = i;
    const b = S * (R + 1) + i;
    sum.fromBufferAttribute(nrm, a).add(tmp.fromBufferAttribute(nrm, b)).normalize();
    nrm.setXYZ(a, sum.x, sum.y, sum.z);
    nrm.setXYZ(b, sum.x, sum.y, sum.z);
  }
  sum.set(0, 0, 0);
  for (let j = 0; j <= S; j++) sum.add(tmp.fromBufferAttribute(nrm, j * (R + 1)));
  sum.normalize();
  for (let j = 0; j <= S; j++) nrm.setXYZ(j * (R + 1), sum.x, sum.y, sum.z);
  return geo;
}

/** A tube that tapers to a point along a curve (a curl of hair). */
function taperedTube(curve: QuadraticBezierCurve3, r: number, tip: number) {
  const SEG = 18;
  const RAD = 10;
  const geo = new TubeGeometry(curve, SEG, r, RAD);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = Math.floor(i / (RAD + 1)) / SEG;
    const at = curve.getPointAt(u);
    const k = 1 - (1 - tip) * u ** 1.4;
    p.setXYZ(i, at.x + (p.getX(i) - at.x) * k, at.y + (p.getY(i) - at.y) * k, at.z + (p.getZ(i) - at.z) * k);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A dotted cloth: navy with Marigold dots, tileable, DOT_TILE world units square; each dot about the flat one's size. */
const DOT_TILE = 6.8;
function dotsTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#232b4e';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = C.marigold;
  const r = (0.55 * 256) / DOT_TILE;
  for (const [x, y] of [
    [0.12, 0.18],
    [0.58, 0.3],
    [0.34, 0.66],
    [0.84, 0.8],
    [0.9, 0.12],
  ]) {
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        ctx.beginPath();
        ctx.arc(x * 256 + ox, y * 256 + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/* ---------------- the model ---------------- */

// Arms are posed by where they point, in the torso's frame (x across, y up, z toward the viewer): the upper arm (U)
// and the forearm (F), each turned there from hanging straight down, and poses blend by slerp. Awake, they hang leaned
// out 14° as the flat drawing draws them, a touch forward at the elbow, and the acts swing them out and up in the
// frontal plane (`a` the upper arm, `b` the forearm beyond it), as the flat life does. [left, right]: his left arm is
// on our left, its inside toward +x.
interface ArmAim {
  U: Vector3;
  F: Vector3;
  /** The forearm drawn out longer (folded across his tee, as the flat drawing draws it). */
  stretch: number;
}
const DOWN = new Vector3(0, -1, 0);
const ARM_LEAN = rad(14);
const ELBOW_REST = 0.16;
// Folded when cross: elbows forward, the forearms across his tummy, the right on top with its hand on his left arm,
// the left tucked under his right sleeve.
const ARM_CROSS: [ArmAim, ArmAim] = [
  { U: new Vector3(0.24, -0.74, 0.62), F: new Vector3(1, -0.1, 0.26), stretch: 1.55 },
  { U: new Vector3(-0.22, -0.46, 0.86), F: new Vector3(-1, 0.03, 0.1), stretch: 1.55 },
];
// Napping on his tummy (the torso's up is then forward along the ground, its front down): forward under his chin, the
// forearms folded across, the hands meeting.
const ARM_NAP: [ArmAim, ArmAim] = [
  { U: new Vector3(0.05, 0.86, 0.5), F: new Vector3(0.98, 0.14, 0.12), stretch: 1 },
  { U: new Vector3(-0.05, 0.84, 0.54), F: new Vector3(-0.98, 0.2, 0.06), stretch: 1 },
];
// The flat life's own keyframes for his arms (degrees out from the rest lean): the upper arm (A) and the forearm (B).
const WAVE_A: Key[] = [[0, 0], [0.14, 88], [0.5, 84], [0.84, 86], [1, 0]];
const WAVE_B: Key[] = [[0, 0], [0.14, 76], [0.26, 56], [0.38, 92], [0.5, 56], [0.62, 92], [0.74, 72], [0.84, 76], [1, 0]];
const CHEER_A: Key[] = [[0, 0], [0.3, 91], [0.72, 91], [1, 0]];
const CHEER_B: Key[] = [[0, 0], [0.3, 62], [0.5, 76], [0.72, 70], [1, 0]];
const STRETCH_A: Key[] = [[0, 0], [0.35, 120], [0.65, 120], [1, 0]];
const beats = (up: number, down: number, from: Key[], end: Key[]): Key[] => [
  ...from,
  ...[0.1875, 0.3125, 0.4375, 0.5625, 0.6875].map((at) => [at, up] as Key),
  ...[0.125, 0.25, 0.375, 0.5, 0.625, 0.75].map((at) => [at, down] as Key),
  ...end,
].sort((a, b) => a[0] - b[0]);
const DANCE_A = beats(80, 88, [[0, 0], [0.08, 80]], [[0.82, 104], [0.92, 104], [1, 0]]);
const DANCE_B: Key[] = [
  [0, 0], [0.08, 76], [0.125, 58], [0.1875, 76], [0.25, 92], [0.3125, 76], [0.375, 58], [0.4375, 76], [0.5, 92],
  [0.5625, 76], [0.625, 58], [0.6875, 76], [0.75, 92], [0.82, 40], [0.92, 40], [1, 0],
];
const DANCE_RA: Key[] = [[0, 0], [0.125, 30], [0.25, 8], [0.375, 30], [0.5, 8], [0.625, 30], [0.75, 8], [0.82, 104], [0.92, 104], [1, 0]];
const DANCE_RB: Key[] = [[0, 0], [0.125, 24], [0.25, 10], [0.375, 24], [0.5, 10], [0.625, 24], [0.75, 10], [0.82, 40], [0.92, 40], [1, 0]];
// Steam by his ears as he huffs (gy-huff): unseen until he breathes out, then rising and fading.
const HUFF_SHOW: Key[] = [[0, 0], [0.56, 0], [0.63, 1], [0.8, 0], [1, 0]];
const HUFF_RISE: Key[] = [[0, -1], [0.56, -1], [0.63, 0], [0.8, 2.6], [1, 2.6]];
const HUFF_SIZE: Key[] = [[0, 0.5], [0.56, 0.5], [0.63, 1], [0.8, 1.15], [1, 1.15]];

// Napping he lies on his tummy, turned to his right so his body reaches away behind his head (as the flat drawing
// lays it out), his chin on his folded forearms, his calves up behind him.
const NAP_TURN = -1.12;
const LIE = { y: 5.4, z: -6.5, neckY: -1.4, neckZ: 1.2, head: 0.88 };
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);

function buildGuy(faceTexture: Texture) {
  const g = GUY;
  const unit = new SphereGeometry(1, 36, 24);
  const skin = new MeshPhysicalMaterial({ color: '#f5caa7', roughness: 0.6, sheen: 0.35, sheenRoughness: 0.5, sheenColor: '#ffe0cc', emissive: '#b0603c', emissiveIntensity: 0.1 });
  const skinShade = new MeshStandardMaterial({ color: '#e2ae88', roughness: 0.7 });
  const earInner = new MeshStandardMaterial({ color: '#d99c77', roughness: 0.7 });
  const hairLook = { roughness: 0.56, sheen: 0.45, sheenRoughness: 0.4, sheenColor: g.strand, clearcoat: 0.12, clearcoatRoughness: 0.5 };
  const hair = new MeshPhysicalMaterial({ color: '#cdc5c0', vertexColors: true, ...hairLook });
  const hairPlain = new MeshPhysicalMaterial({ color: '#5a3b28', ...hairLook });
  const tee = new MeshPhysicalMaterial({ color: '#e65d3c', roughness: 0.82, sheen: 0.55, sheenRoughness: 0.5, sheenColor: '#ffb39c' });
  const teeDeep = new MeshPhysicalMaterial({ color: '#b8432b', roughness: 0.85, sheen: 0.4, sheenRoughness: 0.5, sheenColor: '#ff9a80' });
  const dots = dotsTexture();
  const shorts = new MeshPhysicalMaterial({ map: dots, roughness: 0.72, sheen: 0.6, sheenRoughness: 0.45, sheenColor: '#5b6bb4' });
  const band = new MeshPhysicalMaterial({ color: g.band, roughness: 0.7, sheen: 0.5, sheenRoughness: 0.45, sheenColor: '#8090d0' });
  const slipper = new MeshPhysicalMaterial({ color: '#f4f4f6', roughness: 0.9, sheen: 0.8, sheenRoughness: 0.6, sheenColor: '#ffffff' });
  const sole = new MeshStandardMaterial({ color: g.sole, roughness: 0.6 });
  const steam = new MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.9, transparent: true, depthWrite: false });
  const face = new MeshStandardMaterial({
    map: faceTexture,
    transparent: true,
    depthWrite: false,
    roughness: 0.6,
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

  // The figure stands on the ground at its middle. `body` turns at his hips to lie down; the legs hang from it and the
  // torso rises from it, bobbing and swaying above the legs.
  const fig = new Group();
  const body = new Group();
  body.position.y = HIP_Y;
  fig.add(body);
  const torso = new Group();
  body.add(torso);
  const breath = new Group();
  torso.add(breath);
  const y0 = (worldY: number) => worldY - HIP_Y;

  // The tee: boxy, a little wider at the hem than under the arms, round-shouldered, its crew neck dipping in front.
  {
    const geo = lathe(
      [
        [6.4, y0(10.7)],
        [7.95, y0(10.85)],
        [8.15, y0(11.3)],
        [8.0, y0(12.4)],
        [7.85, y0(15.5)],
        [7.6, y0(19)],
        [7.45, y0(21.6)],
        [7.45, y0(23.6)],
        [7.0, y0(24.9)],
        [5.6, y0(25.8)],
        [4.0, y0(26.2)],
        [3.15, y0(26.3)],
      ],
      56,
      48,
    );
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const r = Math.hypot(x, z) || 1;
      const top = Math.min(1, Math.max(0, (y - y0(23.4)) / (y0(26.3) - y0(23.4))));
      const fr = Math.max(0, z / r);
      // Rounder toward the neck, flatter through the body; fuller in front low down (a cosy tummy).
      const zs = lerp(0.7, 0.92, top * top) * (1 + 0.05 * fr * Math.exp(-(((y - y0(16)) / 4) ** 2)));
      p.setXYZ(i, x, y - 1.7 * fr * fr * top, z * zs);
    }
    geo.computeVertexNormals();
    breath.add(new Mesh(geo, tee));
    // The crew neck, a deeper red, dipping in front.
    // It rims the tee's neck hole: high at the back, down where the front dips.
    const collar = new Mesh(new TorusGeometry(3.45, 0.72, 12, 48), teeDeep);
    collar.position.set(0, y0(25.5), 0);
    collar.rotation.x = Math.PI / 2 + 0.29;
    collar.scale.set(1, 0.93, 1);
    breath.add(collar);
    // His neck, in the shade under his chin.
    const neckGeo = new CylinderGeometry(2.6, 2.85, 8.5, 24);
    const neckMesh = new Mesh(neckGeo, skinShade);
    neckMesh.position.set(0, y0(27.4), -0.1);
    breath.add(neckMesh);
  }

  // The shorts: the seat under the hem of his tee, a waistband peeping out below it, and a leg of them on each leg.
  {
    const seat = lathe(
      [
        [0.01, y0(7.5)],
        [4.5, y0(7.9)],
        [7.4, y0(8.6)],
        [8.2, y0(9.6)],
        [8.05, y0(11.2)],
        [7.7, y0(13.2)],
      ],
      48,
      28,
    );
    worldUV(seat, 43, seat.userData.length, DOT_TILE);
    const seatMesh = new Mesh(seat, shorts);
    seatMesh.scale.z = 0.7;
    breath.add(seatMesh);
    const waist = new Mesh(new CylinderGeometry(8.0, 8.12, 1.6, 48, 1, true), band);
    waist.position.y = y0(10.95);
    waist.scale.z = 0.705;
    breath.add(waist);
  }

  // Arms: a short sleeve with a round cap at the shoulder, the upper arm, a round elbow, the forearm and a hand.
  const sleeveGeo = lathe(
    [
      [1.7, -5.55],
      [2.6, -5.45],
      [2.82, -5.1],
      [2.86, -2.5],
      [2.85, 0],
      [2.45, 1.5],
      [1.4, 2.5],
      [0.01, 2.85],
    ],
    28,
    28,
  );
  const hemGeo = new TorusGeometry(2.78, 0.26, 8, 28);
  const upperGeo = new CapsuleGeometry(1.75, 4.2, 6, 18);
  const foreGeo = lathe(
    [
      [0.01, -5.4],
      [1.1, -5.2],
      [1.5, -4.6],
      [1.62, -2.5],
      [1.74, -0.4],
      [1.5, 0.9],
      [0.01, 1.75],
    ],
    20,
    20,
  );
  const fingerGeo = new CapsuleGeometry(0.5, 1.5, 4, 10);
  const arm = (side: -1 | 1) => {
    const shoulder = new Group();
    shoulder.position.set(side * SHOULDER.x, y0(SHOULDER.y), -0.2);
    shoulder.add(new Mesh(sleeveGeo, tee));
    const hem = new Mesh(hemGeo, teeDeep);
    hem.position.y = -5.1;
    hem.rotation.x = Math.PI / 2;
    shoulder.add(hem);
    const upper = new Mesh(upperGeo, skin);
    upper.position.y = -4.7;
    shoulder.add(upper);
    const elbow = new Group();
    elbow.position.y = -6.8;
    shoulder.add(elbow);
    const fore = new Mesh(foreGeo, skin);
    elbow.add(fore);
    const hand = new Group();
    hand.position.y = -5.9;
    elbow.add(hand);
    // A relaxed hand, its thumb forward on the inside.
    const mitt = new Group();
    mitt.add(ball(skin, 0, 0, 0, 1.95, 2.1, 1.75), ball(skin, -side * 1.3, 0.5, 0.85, 0.72, 1.1, 0.72));
    hand.add(mitt);
    // For the left: an open hand, palm out, to wave and dance (drawn hanging, so its fingers point up when raised and
    // its thumb in toward his head), and a thumb folded across a fist, to cheer.
    const palm = new Group();
    const fist = new Group();
    if (side === -1) {
      palm.add(ball(skin, 0, -0.1, 0, 2.05, 1.9, 0.95));
      [-1.6, -0.54, 0.54, 1.6].forEach((x, i) => {
        const f = new Mesh(fingerGeo, skin);
        const len = i === 0 || i === 3 ? 0.88 : 1;
        f.position.set(x, -2.35 * len, 0.05);
        f.scale.set(1, len, 0.9);
        f.rotation.z = x * 0.07;
        palm.add(f);
      });
      const thumb = new Mesh(fingerGeo, skin);
      thumb.position.set(side * 2.35, 0.75, 0.15);
      thumb.rotation.z = side * 0.8;
      palm.add(thumb);
      palm.visible = false;
      hand.add(palm);
      const across = new Mesh(fingerGeo, skin);
      across.position.set(0.1, 0.35, 1.45);
      across.rotation.z = Math.PI / 2;
      across.scale.set(1, 0.85, 1);
      fist.add(across);
      fist.visible = false;
      hand.add(fist);
    }
    breath.add(shoulder);
    return { shoulder, elbow, fore, hand, mitt, palm, fist };
  };
  const armL = arm(-1);
  const armR = arm(1);

  // Legs: a leg of the shorts, flaring a little to the hem; below it a bare shin, a knee to bend, and a slipper.
  const shortsLeg = lathe(
    [
      [1.7, -6.0],
      [3.6, -5.95],
      [4.25, -5.7],
      [4.3, -5.2],
      [4.05, -2.5],
      [3.85, 0],
      [3.7, 2.2],
    ],
    36,
    24,
  );
  {
    // Built for the left leg, its hem leaning out a little (the right is its mirror).
    const p = shortsLeg.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - 0.6 * clamp01(-p.getY(i) / 6));
    shortsLeg.computeVertexNormals();
    worldUV(shortsLeg, 2 * Math.PI * 4.1, shortsLeg.userData.length, DOT_TILE);
  }
  const shinGeo = new CylinderGeometry(1.75, 1.6, 4.4, 18);
  const domeGeo = new SphereGeometry(1, 36, 22);
  {
    const p = domeGeo.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.42);
    domeGeo.computeVertexNormals();
  }
  const cuffGeo = new TorusGeometry(1.95, 0.5, 10, 24);
  const leg = (side: -1 | 1) => {
    const hip = new Group();
    hip.position.set(side * HIP_X, 0, 0);
    const pants = new Mesh(shortsLeg, shorts);
    pants.scale.x = -side;
    hip.add(pants);
    const knee = new Group();
    knee.position.set(side * 0.7, -5.4, 0.1);
    hip.add(knee);
    const shin = new Mesh(shinGeo, skin);
    shin.position.y = -1.9;
    knee.add(shin);
    const foot = new Group();
    foot.position.set(0, -4.8, 0);
    knee.add(foot);
    const dome = new Mesh(domeGeo, slipper);
    dome.position.set(0, 0, 1.2);
    dome.scale.set(4.2, 2.5, 5.2);
    foot.add(dome);
    foot.add(ball(sole, 0, -0.98, 1.2, 4.3, 0.52, 5.3));
    const cuff = new Mesh(cuffGeo, slipper);
    cuff.position.set(0, 2.1, 0.1);
    cuff.rotation.x = Math.PI / 2;
    foot.add(cuff);
    body.add(hip);
    return { hip, knee, foot };
  };
  const legL = leg(-1);
  const legR = leg(1);

  // The head: built about its middle, turned at the top of his neck.
  const neck = new Group();
  neck.position.set(0, y0(NECK_Y), 0);
  neck.rotation.order = 'YXZ';
  const head = new Group();
  let headGeo: BufferGeometry = new SphereGeometry(1, 72, 52);
  headGeo.deleteAttribute('uv');
  headGeo.deleteAttribute('normal');
  headGeo = mergeVertices(headGeo);
  {
    const p = headGeo.attributes.position;
    const d = new Vector3();
    const out = new Vector3();
    for (let i = 0; i < p.count; i++) {
      d.fromBufferAttribute(p, i).normalize();
      skullPoint(d, out);
      p.setXYZ(i, out.x, out.y, out.z);
    }
    headGeo.computeVertexNormals();
  }
  const skull = new Mesh(headGeo, skin);
  head.add(skull);
  head.updateMatrixWorld(true);
  const ray = new Raycaster();
  /** Where a point of the flat face lies on the skull (head-local), from the front. */
  const onFace = (gx: number, gy: number) => {
    ray.set(new Vector3(faceX(gx), faceY(gy), 40), new Vector3(0, 0, -1));
    const hit = ray.intersectObject(skull)[0];
    return hit ? hit.point.clone() : new Vector3(faceX(gx), faceY(gy), SKULL.z);
  };

  // His hair, and the curl at the top of his quiff that flicks out to our right.
  head.add(new Mesh(hairGeometry(), hair));
  const flick = new Group();
  flick.position.set(7.4, 15.5, 1.6);
  {
    const curve = new QuadraticBezierCurve3(new Vector3(-1.6, -0.2, 0.4), new Vector3(4.4, 0.8, -0.2), new Vector3(4.9, -2.9, -0.6));
    flick.add(new Mesh(taperedTube(curve, 1.7, 0.1), hairPlain));
  }
  head.add(flick);

  // Ears, where the flat drawing has them, a little behind the middle of his head, with a soft fold inside.
  for (const side of [-1, 1]) {
    const ear = new Group();
    ear.position.set(side * 11.1, faceY(24.2) - 0.1, -0.9);
    ear.rotation.y = side * 0.4;
    ear.add(ball(skin, side * 1.05, 0, 0, 1.55, 2.85, 2.15), ball(earInner, side * 1.65, -0.1, 0.45, 0.6, 1.75, 1.2));
    head.add(ear);
  }

  // A little nose standing out from the face, a touch to our right of the middle as the flat one is drawn.
  {
    const at = onFace(32.15, 27.1);
    const nose = ball(skin, at.x, at.y, at.z - 0.3, 0.9, 1.4, 1.1);
    nose.rotation.x = -0.3;
    head.add(nose);
  }

  // The face, pressed onto the head from the front, as the flat drawing lays it out.
  const projector = new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2), 8);
  const size = new Vector3(FACE.w * FS, FACE.h * FS, 26);
  head.add(new Mesh(new DecalGeometry(skull, projector, new Euler(), size), face));

  // Napping: a bubble from his nose.
  const bubble = new Group();
  {
    const at = onFace(34.6, 28.6);
    bubble.position.set(at.x, at.y, at.z + 1.2);
    const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
    film.position.set(1.4, -0.4, 1.4);
    film.scale.setScalar(4.8);
    bubble.add(film);
    bubble.visible = false;
    head.add(bubble);
  }

  // Cross: a puff of steam rising by each ear as he huffs.
  const puffs = [-1, 1].map((side) => {
    const puff = new Group();
    puff.position.set(side * 16, faceY(23.4), -0.5);
    puff.add(
      ball(steam, 0, 0, 0, 1.35),
      ball(steam, side * 1.6, faceY(21.6) - faceY(23.4), 0.2, 1.05),
      ball(steam, side * 0.6, faceY(19.9) - faceY(23.4), 0.1, 0.75),
    );
    puff.visible = false;
    head.add(puff);
    return puff;
  });

  head.position.set(0, HEAD_Y - NECK_Y, 0.4);
  neck.add(head);
  breath.add(neck);

  return { fig, body, torso, breath, neck, head, flick, armL, armR, legL, legR, bubble, puffs, steam };
}

/* ---------------- his life ---------------- */

export const model: ModelFactory = ({ anisotropy }) => {
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = FACE.w * FACE.px;
  faceCanvas.height = FACE.h * FACE.px;
  const faceCtx = faceCanvas.getContext('2d')!;
  const faceTexture = new CanvasTexture(faceCanvas);
  faceTexture.colorSpace = SRGBColorSpace;
  faceTexture.anisotropy = anisotropy;
  const p = buildGuy(faceTexture);
  const gaze = new Euler();
  const turn = new Quaternion();
  const turn2 = new Quaternion();
  const turn3 = new Quaternion();
  // His arms' acts, eased so one cut short settles instead of snapping; and his dozing nod.
  const A = { aL: 0, bL: 0, aR: 0, bR: 0, doze: 0 };
  const look: Looks = { lift: [0, 0], tilt: [0, 0], yawn: false, cheer: false, sleepy: false };
  let lastFace: Face | null = null;
  let lookKey = '';
  const redraw = () => {
    if (!lastFace) return;
    drawFace(faceCtx, lastFace, look);
    faceTexture.needsUpdate = true;
  };

  // An arm's aim as two turns: the shoulder's, and the elbow's within it.
  type Turns = { s: Quaternion; e: Quaternion };
  const turns = (): Turns => ({ s: new Quaternion(), e: new Quaternion() });
  const inv = new Quaternion();
  const fv = new Vector3();
  const aim = (U: Vector3, F: Vector3, out: Turns) => {
    out.s.setFromUnitVectors(DOWN, fv.copy(U).normalize());
    inv.copy(out.s).invert();
    out.e.setFromUnitVectors(DOWN, fv.copy(F).normalize().applyQuaternion(inv));
    return out;
  };
  const cross = ARM_CROSS.map((q) => aim(q.U, q.F, turns()));
  const nap = ARM_NAP.map((q) => aim(q.U, q.F, turns()));
  const awake = turns();
  const swingQ = new Quaternion();
  const uv = new Vector3();
  const wv = new Vector3();

  const model: Model = {
    root: p.fig,
    bubble: p.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [15 + i * 4.2, 49 + i * 5, 6]), size: [1.6, 1.8, 2].map((w) => w * 2.4), nap: [-12, -20, 12] },
      notes: { at: [0, 1].map((i) => [19.5 + i * 5, 46.5 + i * 5.8, 6]), size: [3.4, 3].map((w) => w * 1.9) },
      shadow: { w: 27, d: 7, z: 1.5, napGrow: [0.85, 1.3], napZ: 1 },
      turn: { walk: 0.95, nap: NAP_TURN, yaw: 0.38, pitch: 0.2 },
    },
    drawFace(f: Face) {
      lastFace = f;
      redraw();
    },
    apply(f) {
      const { lie, dt } = f;
      // The face's own touches: brows up as he perks up or flicks one, a yawn on waking, a grin in the jump, and
      // sleepy lids while the binder is closed. Redrawn here when they change (the runtime redraws for the rest).
      const flickL = f.flickL / 20;
      const flickR = f.flickR / 20;
      look.lift = [f.perk * 0.9 + flickL * 1.6, f.perk * 0.9 + flickR * 1.6];
      look.tilt = [-rad(8) * flickL, rad(8) * flickR];
      look.yawn = f.on('is-waking');
      look.cheer = f.on('is-happy');
      look.sleepy = f.on('is-sleepy') && !f.asleep;
      const key = `${look.lift.map((v) => v.toFixed(2))}${look.tilt.map((v) => v.toFixed(3))}${look.yawn}${look.cheer}${look.sleepy}`;
      if (key !== lookKey) {
        lookKey = key;
        redraw();
      }

      // The body stands at his hips, or tips forward onto his tummy to nap.
      p.body.rotation.x = (lie * Math.PI) / 2;
      p.body.position.set(0, lerp(HIP_Y, LIE.y, lie), lerp(0, LIE.z, lie));
      // The torso bobs over his legs as he walks and dances, sways, leans into the walk, shudders when cross.
      p.torso.position.set(f.shake, f.bob * (1 - lie), 0);
      p.torso.rotation.set(f.forward, 0, -rad(f.sway));
      p.breath.scale.set(f.bx, f.by, f.bx);

      // The head: toward the pointer, tipped to wonder, nodding as he dozes on his feet, bobbing in the dance.
      // Lying down, the body's tip is undone and the head turned back toward the viewer, chin down a touch on his arms.
      A.doze = approach(A.doze, f.asleep && !f.lying ? 0.14 : 0, dt, 0.25);
      gaze.set(f.pitch + A.doze, f.yaw, f.roll - rad(f.headRoll) + lie * 0.14, 'YXZ');
      p.neck.quaternion
        .setFromAxisAngle(X_AXIS, (-lie * Math.PI) / 2)
        .multiply(turn.setFromAxisAngle(Y_AXIS, -lie * NAP_TURN * 0.8))
        .multiply(turn2.setFromAxisAngle(X_AXIS, lie * 0.08))
        .multiply(turn3.setFromEuler(gaze));
      p.neck.position.set(0, NECK_Y - HIP_Y + lie * LIE.neckY, lie * LIE.neckZ);
      p.head.scale.setScalar(lerp(1, LIE.head, lie));
      // His quiff bounces as he walks and jumps.
      p.flick.rotation.z = f.rustle >= 0 ? rad(keys(RUSTLE, f.rustle, IN_OUT)) * 0.7 : 0;

      // Arms: his own keyframes for each act, as the flat life's (the upper arm out, the forearm up beside his head).
      let aL = 0;
      let bL = 0;
      let aR = 0;
      let bR = 0;
      if (f.wave >= 0) {
        aL += keys(WAVE_A, f.wave, OUT);
        bL += keys(WAVE_B, f.wave, OUT);
      }
      if (f.jump >= 0) {
        aL += keys(CHEER_A, f.jump, OUT);
        bL += keys(CHEER_B, f.jump, OUT);
      }
      if (f.stretch >= 0) {
        const s = keys(STRETCH_A, f.stretch, OUT);
        aL += s;
        aR += s;
      }
      if (f.dance >= 0) {
        aL += keys(DANCE_A, f.dance, IN_OUT);
        bL += keys(DANCE_B, f.dance, IN_OUT);
        aR += keys(DANCE_RA, f.dance, IN_OUT);
        bR += keys(DANCE_RB, f.dance, IN_OUT);
      }
      A.aL = approach(A.aL, rad(aL), dt, 0.03);
      A.bL = approach(A.bL, rad(bL), dt, 0.03);
      A.aR = approach(A.aR, rad(aR), dt, 0.03);
      A.bR = approach(A.bR, rad(bR), dt, 0.03);
      const up = 1 - lie;
      ([
        [-1, p.armL, A.aL, A.bL, f.swing],
        [1, p.armR, A.aR, A.bR, -f.swing],
      ] as const).forEach(([side, arm, a, b, swing], i) => {
        // Awake: out by the lean and the act in the frontal plane, the elbow a touch forward until the arm is raised.
        const out = ARM_LEAN + a;
        const fore = out + b;
        const bend = ELBOW_REST * (1 - clamp01(a / rad(50)));
        uv.set(side * Math.sin(out), -Math.cos(out), 0);
        wv.set(side * Math.sin(fore) * Math.cos(bend), -Math.cos(fore) * Math.cos(bend), Math.sin(bend));
        aim(uv, wv, awake);
        awake.s.premultiply(swingQ.setFromAxisAngle(X_AXIS, swing * up));
        arm.shoulder.quaternion.slerpQuaternions(awake.s, cross[i].s, f.crossed).slerp(nap[i].s, lie);
        arm.elbow.quaternion.slerpQuaternions(awake.e, cross[i].e, f.crossed).slerp(nap[i].e, lie);
        const stretch = lerp(1, lerp(1, ARM_CROSS[i].stretch, f.crossed), up);
        arm.fore.scale.y = stretch;
        arm.hand.position.y = -5.9 * stretch;
      });
      // His left hand opens to wave and dance, and makes a fist to cheer.
      const open = (f.wave >= 0 || f.dance >= 0) && A.aL > rad(35);
      const fist = f.jump >= 0 && A.aL > rad(35);
      p.armL.palm.visible = open;
      p.armL.mitt.visible = !open;
      p.armL.fist.visible = fist;

      // Legs: striding, kicking in the dance, kicked apart in the jump, stamping (his left) when cross, out behind him
      // with the calves up as he naps, the near slipper twitching in a dream.
      [p.legL, p.legR].forEach((leg, i) => {
        const side = i ? 1 : -1;
        const kick = i ? f.kickR : f.kickL;
        const stamp = i === 0 && !f.walking ? f.stomp : 0;
        const stride = f.stride[i] * up;
        leg.hip.rotation.x = lerp(stride, -0.04, lie);
        leg.hip.rotation.z = lerp(-rad(kick) + side * (rad(12) * f.tuck + rad(4) * stamp), side * 0.1, lie);
        leg.hip.position.y = (f.step[i] + 1.2 * f.tuck + 2.6 * stamp) * up;
        const bend = f.step[i] * 0.22 + f.tuck * 0.45 + stamp * 0.35;
        leg.knee.rotation.x = lerp(bend, 1.0 + (i ? rad(f.dream) * 2.5 : 0), lie);
        leg.foot.rotation.x = (-stride * 0.5 - bend * 0.55) * up;
      });

      // Cross and not walking: steam by his ears as he breathes out.
      const huff = f.angry && !f.walking && f.motion ? (f.age('is-angry') % 3.2) / 3.2 : -1;
      const show = huff >= 0 ? keys(HUFF_SHOW, huff, OUT) : 0;
      p.steam.opacity = show;
      for (const puff of p.puffs) {
        puff.visible = show > 0.01;
        if (!puff.visible) continue;
        puff.scale.setScalar(keys(HUFF_SIZE, huff, OUT));
        puff.position.y = faceY(23.4) + keys(HUFF_RISE, huff, OUT);
      }
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return { armL: r(p.armL.shoulder.rotation.z), elbowL: r(p.armL.elbow.rotation.z), headYaw: r(p.neck.rotation.y), body: r(p.body.rotation.x) };
    },
  };
  return model;
};
