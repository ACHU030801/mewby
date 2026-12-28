/**
 * The Swimmer in 3D (runs on ../3d/runtime.ts, which reads his life off the bubble's svg every frame).
 *
 * A cheerful young man on a beach day, built whole from rounded shapes in code at the Guy's scale and proportions:
 * his big head with short, tousled, damp near-black hair (a whole head of it, a few pieces falling onto his forehead),
 * swim goggles pushed up on his forehead with their strap round the back of his head, ears and a little nose; a
 * striped beach towel round his neck, both ends hanging down his chest to his waist; bare arms that bend at the elbow,
 * so his hand comes up beside his big head to wave, to pump a fist and to dance; knee-length teal board shorts with a
 * white wave down each side and a drawstring tied at the waist; flip-flops. His face (face.ts) is drawn into a texture
 * and pressed onto his head. Napping, he lies on his tummy on his towel, spread out under him. Units are the flat
 * drawing's grid: x across from its middle, y up from the ground under him, z toward the viewer.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  QuadraticBezierCurve3,
  Quaternion,
  Raycaster,
  Shape,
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
  type Object3D,
  type Texture,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { bubbleTexture, type Face, type ModelFactory, type Model } from '../3d/kit';
import { IN_OUT, OUT, RUSTLE, approach, bezier, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { SWIMMER } from './art';
import { FACE, drawFace, type Looks } from './face';

/* ---------------- where things are, on the flat drawing's grid ---------------- */

/** The torso turns, sways and lies down about his hips (gy 50). */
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
const y0 = (worldY: number) => worldY - HIP_Y;

/* ---------------- shapes ---------------- */

/** A lathe turned from a smooth profile of (radius, height) points given bottom to top, spaced evenly along it. */
function lathe(points: [number, number][], segments = 40, n = 40) {
  const curve = new SplineCurve(points.map(([r, y]) => new Vector2(r, y)));
  const geo = new LatheGeometry(curve.getSpacedPoints(n), segments);
  geo.userData.length = curve.getLength();
  return geo;
}
/** A signed power, for superellipse cross-sections (flat sides, rounded edges). */
const spow = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;

// His bare torso: soft and plain, a little rounder toward his neck and shoulders. (radius, world height)
const TORSO: [number, number][] = [
  [6.9, 9.6],
  [7.4, 11],
  [7.6, 13.5],
  [7.45, 16],
  [7.4, 19],
  [7.5, 21.8],
  [7.45, 23.4],
  [6.7, 24.75],
  [5.0, 25.8],
  [3.3, 26.35],
  [2.6, 26.6],
];
const torsoR = (wy: number) => {
  const T = TORSO;
  if (wy <= T[0][1]) return T[0][0];
  for (let i = 1; i < T.length; i++) {
    if (wy <= T[i][1]) return lerp(T[i - 1][0], T[i][0], (wy - T[i - 1][1]) / (T[i][1] - T[i - 1][1]));
  }
  return T[T.length - 1][0];
};
const torsoZS = (wy: number) => lerp(0.7, 0.92, clamp01((wy - 23.4) / (26.6 - 23.4)) ** 2);
/** How far forward the front of his chest is (torso-local z) at x across, at a world height. */
const chestZ = (x: number, wy: number) => Math.sqrt(Math.max(0, torsoR(wy) ** 2 - x * x)) * torsoZS(wy);

// His skull: as wide as the flat face, its chin where the flat face's is, rounder than an ellipse at the cheeks and
// temples, and taller above his brow, under his hair.
const SKULL = { x: 11.6, up: 13.6, down: 12.6, z: 11.2 };
function skullPoint(d: Vector3, out = new Vector3()) {
  const ry = d.y >= 0 ? SKULL.up : SKULL.down;
  const push = 1 + 0.12 * Math.abs(d.x * d.y) + 0.07 * Math.abs(d.z * d.y);
  return out.set(d.x * SKULL.x * push, d.y * ry * push, d.z * SKULL.z * push);
}

// His hairline all the way round: how far down from the crown his hair comes (degrees from the top), by the angle round
// his head (from the front, + to our right). Even across his brow (under his goggles), short sideburns in front of his
// ears, just over his ears, down to the nape at the back.
const HAIRLINE: [number, number][] = [
  [-180, 154],
  [-140, 146],
  [-118, 131],
  [-106, 113],
  [-100, 87],
  [-80, 80],
  [-66, 88],
  [-58, 90],
  [-52, 80],
  [-47, 70],
  [-36, 65],
  [-22, 61],
  [-8, 59],
  [0, 58.5],
  [8, 59],
  [22, 61],
  [36, 65],
  [47, 70],
  [52, 80],
  [58, 90],
  [66, 88],
  [80, 80],
  [100, 87],
  [106, 113],
  [118, 131],
  [140, 146],
  [180, 154],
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

/** The outside of his hair: a rounded box (a superellipsoid), full on top and at the back, close at the sides. */
const HAIR = { y: 7.4, side: 12.95, up: 9.1, front: 12.0, back: 13.1, n: 2.35 };
function hairOuter(d: Vector3) {
  const f = (k: number) => {
    const x = k * d.x;
    const y = k * d.y - HAIR.y;
    const z = k * d.z;
    const n = HAIR.n;
    return Math.abs(x / HAIR.side) ** n + Math.abs(y / HAIR.up) ** n + Math.abs(z / (z < 0 ? HAIR.back : HAIR.front)) ** n;
  };
  let lo = 0;
  let hi = 40;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < 1) lo = mid;
    else hi = mid;
  }
  return lo;
}
const HAIR_BASE = new Color(SWIMMER.hair);
const HAIR_LIGHT = new Color(SWIMMER.hairLight);
const HAIR_DEEP = new Color(SWIMMER.hairDeep);
const HAIR_SHEEN = new Color('#6b6d88');
/** Where the light catches his hair most: up and to our left, toward the key light. */
const SHEEN_DIR = new Vector3(-0.42, 0.8, 0.42).normalize();

/**
 * His hair: a shell over the top of his skull, from the crown down to the hairline all the way round, tousled into
 * soft clumps that cross every which way (towel-dried), lighter along their tops. Its edge tucks just under the skin.
 */
function hairGeometry() {
  const S = 180;
  const R = 44;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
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
      const thin = 0.35 + 0.35 * smooth(0.1, 0.6, d.y);
      const over = hairOuter(d) - p.length();
      const body = (thin + over + Math.sqrt((thin - over) ** 2 + 0.9)) / 2;
      // Clumps: two sets of soft ridges crossing, and a finer third, fading out at the crown and the hairline.
      const inside = clamp01((edge - theta) / 0.3);
      const crown = clamp01((s - 0.05) / 0.22);
      const k = crown * inside * (0.55 + 0.45 * smooth(-0.3, 0.5, d.y));
      const c1 = Math.sin(7 * phi + 5.5 * theta + 0.6);
      const c2 = Math.sin(-5 * phi + 8 * theta + 2.1);
      const c3 = Math.sin(13 * phi - 3 * theta + 0.4);
      const clump = (0.16 * c1 + 0.14 * c2 + 0.06 * c3) * k;
      const fall = 1 - (1 - inside) ** 4;
      const t = -0.18 + (body + 0.18) * fall + clump;
      p.addScaledVector(n, t);
      pos.push(p.x, p.y, p.z);
      const crest = clamp01(0.5 + 0.5 * (0.55 * c1 + 0.45 * c2)) ** 4 * k;
      c.copy(HAIR_BASE)
        .lerp(HAIR_LIGHT, 0.75 * crest)
        .lerp(HAIR_SHEEN, 0.28 * Math.max(0, d.dot(SHEEN_DIR)) ** 2 * (1 - s * 0.5))
        .lerp(HAIR_DEEP, 0.4 * (1 - inside) ** 2 + 0.25 * clamp01(-0.5 * (0.55 * c1 + 0.45 * c2)) * k);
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

/** A lock of hair: a flattened tube along points, its broad side turned toward `face`, its width and depth tapering. */
function lockGeometry(points: Vector3[], width: (u: number) => number, depth: (u: number) => number, face: Vector3, seg = 24, around = 12) {
  const curve = new CatmullRomCurve3(points);
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new Vector3();
  const T = new Vector3();
  const F = new Vector3();
  const B = new Vector3();
  const tint = new Color();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    curve.getPointAt(u, c);
    curve.getTangentAt(u, T);
    F.copy(face).addScaledVector(T, -face.dot(T)).normalize();
    B.crossVectors(T, F).normalize();
    const w = width(u) / 2;
    const d = depth(u) / 2;
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2;
      pos.push(
        c.x + B.x * Math.cos(a) * w + F.x * Math.sin(a) * d,
        c.y + B.y * Math.cos(a) * w + F.y * Math.sin(a) * d,
        c.z + B.z * Math.cos(a) * w + F.z * Math.sin(a) * d,
      );
      const front = Math.sin(a);
      tint
        .copy(HAIR_BASE)
        .lerp(HAIR_LIGHT, 0.55 * Math.max(0, front) * (1 - 0.6 * u))
        .lerp(HAIR_DEEP, 0.35 * Math.max(0, -front) + 0.2 * u);
      col.push(tint.r, tint.g, tint.b);
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * around + j;
      const b = i * around + ((j + 1) % around);
      idx.push(a, a + around, b, b, a + around, b + around);
    }
  }
  const start = curve.getPointAt(0);
  const end = curve.getPointAt(1);
  const s0 = pos.length / 3;
  pos.push(start.x, start.y, start.z, end.x, end.y, end.z);
  col.push(HAIR_BASE.r, HAIR_BASE.g, HAIR_BASE.b, HAIR_DEEP.r, HAIR_DEEP.g, HAIR_DEEP.b);
  const last = seg * around;
  for (let j = 0; j < around; j++) {
    idx.push(s0, j, (j + 1) % around);
    idx.push(s0 + 1, last + ((j + 1) % around), last + j);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** The outside of his hair shell (without its clumps) in direction d, and the way out from it there. */
function shellAt(d: Vector3) {
  const p = skullPoint(d);
  const n = new Vector3(p.x / SKULL.x ** 2, p.y / (d.y >= 0 ? SKULL.up : SKULL.down) ** 2, p.z / SKULL.z ** 2).normalize();
  const thin = 0.35 + 0.35 * smooth(0.1, 0.6, d.y);
  const over = hairOuter(d) - p.length();
  const body = (thin + over + Math.sqrt((thin - over) ** 2 + 0.9)) / 2;
  return { p: p.addScaledVector(n, body), n };
}
/** A cheap repeatable "random" number 0…1 for a lock's quirks. */
const quirk = (i: number) => {
  const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * One tousled lock lying on his hair: from a root (degrees from the crown, and round from the front) it runs along the
 * shell for `len` units, heading `psi` degrees aside from straight away from the crown and curling as it goes, its tip
 * lifting off; broad and flat, tapering to a soft point, lighter along its top.
 */
function hairLock(theta: number, phi: number, psi: number, len: number, curl: number, lift: number, width: number, depth: number) {
  const SEG = 14;
  const AROUND = 10;
  const th = rad(theta);
  const ph = rad(phi);
  const d = new Vector3(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph));
  const eTheta = new Vector3(Math.cos(th) * Math.sin(ph), -Math.sin(th), Math.cos(th) * Math.cos(ph));
  const ePhi = new Vector3(Math.cos(ph), 0, -Math.sin(ph));
  const h = eTheta.multiplyScalar(Math.cos(rad(psi))).addScaledVector(ePhi, Math.sin(rad(psi))).normalize();
  const pts: Vector3[] = [];
  const nrm: Vector3[] = [];
  const ds = len / SEG;
  for (let k = 0; k <= SEG; k++) {
    const u = k / SEG;
    const s = shellAt(d);
    pts.push(s.p.clone().addScaledVector(s.n, -0.3 + lift * u ** 1.7));
    nrm.push(s.n);
    // Step along the shell, keep the heading in it, and curl.
    d.copy(s.p).addScaledVector(h, ds).normalize();
    h.addScaledVector(d, -h.dot(d)).normalize().applyAxisAngle(d, curl * ds);
  }
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const T = new Vector3();
  const F = new Vector3();
  const B = new Vector3();
  const tint = new Color();
  for (let k = 0; k <= SEG; k++) {
    const u = k / SEG;
    T.subVectors(pts[Math.min(SEG, k + 1)], pts[Math.max(0, k - 1)]).normalize();
    F.copy(nrm[k]).addScaledVector(T, -nrm[k].dot(T)).normalize();
    B.crossVectors(T, F).normalize();
    const w = (width / 2) * (1 - u ** 1.5) * (0.7 + 0.3 * Math.min(1, u * 4)) + 0.04;
    const dd = (depth / 2) * (1 - 0.65 * u) + 0.03;
    const lit = Math.max(0, nrm[k].dot(SHEEN_DIR));
    for (let j = 0; j < AROUND; j++) {
      const a = (j / AROUND) * Math.PI * 2;
      const c = pts[k];
      const bx = Math.cos(a) * w;
      const fz = Math.sin(a) * dd;
      pos.push(c.x + B.x * bx + F.x * fz, c.y + B.y * bx + F.y * fz, c.z + B.z * bx + F.z * fz);
      const top = Math.sin(a);
      tint
        .copy(HAIR_BASE)
        .lerp(HAIR_LIGHT, (0.35 + 0.4 * lit) * Math.max(0, top) * (1 - 0.5 * u) * (1 - Math.abs(Math.cos(a)) ** 3))
        .lerp(HAIR_DEEP, 0.45 * Math.max(0, -top) + 0.15 * u);
      col.push(tint.r, tint.g, tint.b);
    }
  }
  for (let k = 0; k < SEG; k++) {
    for (let j = 0; j < AROUND; j++) {
      const a = k * AROUND + j;
      const b = k * AROUND + ((j + 1) % AROUND);
      idx.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
    }
  }
  const s0 = pos.length / 3;
  pos.push(pts[0].x, pts[0].y, pts[0].z, pts[SEG].x, pts[SEG].y, pts[SEG].z);
  col.push(HAIR_BASE.r, HAIR_BASE.g, HAIR_BASE.b, HAIR_DEEP.r, HAIR_DEEP.g, HAIR_DEEP.b);
  const last = SEG * AROUND;
  for (let j = 0; j < AROUND; j++) {
    idx.push(s0, j, (j + 1) % AROUND);
    idx.push(s0 + 1, last + ((j + 1) % AROUND), last + j);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** All his locks, towel-dried every which way: rings of them out from the crown, kept above his goggles in front. */
function locksGeometry() {
  const geos: BufferGeometry[] = [];
  let i = 0;
  const add = (theta: number, phi: number, psi: number, len: number, lift: number, width: number) => {
    i++;
    const q = quirk(i);
    const q2 = quirk(i + 50);
    geos.push(hairLock(theta, phi, psi + (q - 0.5) * 24, len * (0.88 + 0.24 * q2), (q2 - 0.5) * 0.14, lift * (0.8 + 0.4 * q), width * (0.9 + 0.2 * q), 1.05));
  };
  /** How far a lock may run from theta before his hairline (or, in front, his goggles). */
  const room = (theta: number, phi: number) => {
    const front = Math.abs(((phi + 540) % 360) - 180) < 55;
    const end = front ? 55 : (hairlineAt(rad(phi)) * 180) / Math.PI + 4;
    return Math.max(1.5, ((end - theta) * Math.PI * 12.6) / 180);
  };
  // Swept a little round to his left (our right, seen from the front), as the flat drawing combs them.
  const SWEEP = 16;
  const front = (phi: number) => Math.abs(((phi + 540) % 360) - 180) < 55;
  for (const [phi, psi] of [[40, 0], [170, 20], [290, -10]]) add(4, phi, psi + SWEEP, 4.2, 1.7, 3.4);
  for (let k = 0; k < 7; k++) add(14, 20 + k * (360 / 7), (k % 2 ? 28 : -24) + SWEEP, Math.min(5.4, room(14, 20 + k * (360 / 7))), 2.0, 3.7);
  for (let k = 0; k < 10; k++) {
    const phi = 18 + k * 36;
    add(37, phi, (k % 2 ? 32 : -26) + SWEEP, Math.min(5.6, room(37, phi)), front(phi) ? 0.6 : 1.6, 3.5);
  }
  for (let k = 0; k < 12; k++) {
    const phi = 15 + k * 30;
    if (Math.abs(((phi + 540) % 360) - 180) < 50) continue;
    const side = Math.abs(Math.sin(rad(phi)));
    add(64, phi, (k % 2 ? 24 : -30) + SWEEP, Math.min(5.0, room(64, phi)), 0.7 + 0.6 * side, 3.1);
  }
  for (const [theta, phi] of [
    [96, 135], [96, 165], [96, 195], [96, 225],
    [118, 150], [118, 180], [118, 210],
  ]) add(theta, phi, (phi - 180) * 0.4, Math.min(4.2, room(theta, phi)), 0.55, 3.0);
  return mergeGeometries(geos)!;
}

/** A band along a loop of points (the goggles' strap): flat, its broad side against `normals`, its edges rounded. */
function bandGeometry(centers: Vector3[], normals: Vector3[], width: number, thick: number) {
  const AROUND = 16;
  const n = centers.length;
  const pos: number[] = [];
  const idx: number[] = [];
  const T = new Vector3();
  const B = new Vector3();
  const N = new Vector3();
  for (let i = 0; i < n; i++) {
    T.subVectors(centers[Math.min(n - 1, i + 1)], centers[Math.max(0, i - 1)]).normalize();
    N.copy(normals[i]).addScaledVector(T, -normals[i].dot(T)).normalize();
    B.crossVectors(T, N).normalize();
    for (let j = 0; j < AROUND; j++) {
      const a = (j / AROUND) * Math.PI * 2;
      const bx = spow(Math.cos(a), 0.5) * (width / 2);
      const nz = spow(Math.sin(a), 0.5) * (thick / 2);
      const c = centers[i];
      pos.push(c.x + B.x * bx + N.x * nz, c.y + B.y * bx + N.y * nz, c.z + B.z * bx + N.z * nz);
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < AROUND; j++) {
      const a = i * AROUND + j;
      const b = i * AROUND + ((j + 1) % AROUND);
      idx.push(a, b, a + AROUND, b, b + AROUND, a + AROUND);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ---------------- cloth ---------------- */

/** The towel's colours, a touch deeper than the flat drawing's as the lights brighten them. */
const TOWEL_GOLD = '#f1a92a';
const TOWEL_WHITE = '#fbf3e4';
const TOWEL_EDGE = '#e85d42';

const canvasTexture = (w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d')!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/**
 * His towel, along its whole length: bands of Marigold across it on white, and at each end a deep Tomato band with a
 * white line through it, as the flat drawing's (measured from each end; the fold behind his neck is Marigold banded).
 */
const TOWEL_BANDS: [number, number, string][] = [
  [0, 1.15, 'edge'],
  [1.15, 1.6, 'white'],
  [1.6, 2.8, 'edge'],
  [2.8, 4.4, 'white'],
  [4.4, 6.2, 'gold'],
  [6.2, 7.4, 'white'],
  [7.4, 9.2, 'gold'],
  [9.2, 10.4, 'white'],
  [10.4, 13.7, 'gold'],
];
function towelTexture(len: number) {
  return canvasTexture(16, 1024, (ctx) => {
    const H = 1024;
    const unit = H / len;
    const fill = { edge: TOWEL_EDGE, white: TOWEL_WHITE, gold: TOWEL_GOLD } as Record<string, string>;
    // The middle (behind his neck): Marigold with white bands crossing it.
    ctx.fillStyle = TOWEL_GOLD;
    ctx.fillRect(0, 0, 16, H);
    ctx.fillStyle = TOWEL_WHITE;
    for (let d = 13.7 + 1.6; d < len / 2; d += 2.6) {
      for (const y of [d, len - d - 1]) ctx.fillRect(0, y * unit, 16, unit);
    }
    for (const [a, b, kind] of TOWEL_BANDS) {
      ctx.fillStyle = fill[kind];
      ctx.fillRect(0, a * unit, 16, (b - a) * unit + 1);
      ctx.fillRect(0, H - b * unit, 16, (b - a) * unit + 1);
    }
  });
}
/** Spread out under him for his nap: bands of Marigold across it, a Tomato band at each end. */
const MAT = { w: 14, l: 40 };
function towelMatTexture() {
  const t = canvasTexture(16, 1024, (ctx) => {
    const H = 1024;
    const unit = H / MAT.l;
    ctx.fillStyle = TOWEL_WHITE;
    ctx.fillRect(0, 0, 16, H);
    ctx.fillStyle = TOWEL_GOLD;
    for (let y = 4.1; y < MAT.l - 4.6; y += 3.1) ctx.fillRect(0, y * unit, 16, 1.55 * unit);
    ctx.fillStyle = TOWEL_EDGE;
    for (const y of [0, MAT.l - 2.9]) ctx.fillRect(0, y * unit, 16, 2.9 * unit);
    ctx.fillStyle = TOWEL_WHITE;
    for (const y of [1.25, MAT.l - 1.7]) ctx.fillRect(0, y * unit, 16, 0.45 * unit);
  });
  t.repeat.set(1 / MAT.w, 1 / MAT.l);
  t.offset.set(0.5, 0.5);
  return t;
}
/** His trunks: teal, with a white wave running down the outside of each leg (at `at`, round the lathe). */
function trunksTexture(at: number[], around: number, along: number) {
  return canvasTexture(1024, 256, (ctx) => {
    const W = 1024;
    const H = 256;
    ctx.fillStyle = SWIMMER.trunks;
    ctx.fillRect(0, 0, W, H);
    const ux = W / around;
    const uy = H / along;
    ctx.fillStyle = SWIMMER.wave;
    for (const u of at) {
      const cx = u * W;
      ctx.beginPath();
      const half = 0.43 * ux;
      for (let y = 0; y <= H; y += 4) {
        const x = cx + 0.45 * ux * Math.sin((y / uy) * ((2 * Math.PI) / 4.3));
        if (y === 0) ctx.moveTo(x - half, y);
        else ctx.lineTo(x - half, y);
      }
      for (let y = H; y >= 0; y -= 4) {
        const x = cx + 0.45 * ux * Math.sin((y / uy) * ((2 * Math.PI) / 4.3) + 0.3);
        ctx.lineTo(x + half, y);
      }
      ctx.closePath();
      ctx.fill();
    }
  });
}

/** Where the top of his torso is (world height) over a point (x, z), on his shoulders and the top of his back. */
function torsoTop(x: number, z: number) {
  let lo = 20;
  let hi = 26.6;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (x * x + (z / torsoZS(mid)) ** 2 <= torsoR(mid) ** 2) lo = mid;
    else hi = mid;
  }
  return lo;
}
/** His torso's outward normal at a point on it (torso-local, world height). */
function torsoNormal(x: number, wy: number, z: number) {
  const F = (a: number, b: number, c: number) => a * a + (c / torsoZS(b)) ** 2 - torsoR(b) ** 2;
  const e = 0.05;
  return new Vector3(F(x + e, wy, z) - F(x - e, wy, z), F(x, wy + e, z) - F(x, wy - e, z), F(x, wy, z + e) - F(x, wy, z - e)).normalize();
}

/**
 * His towel round his neck: one soft band from the end hanging down his chest on our left, up over his shoulder, round
 * the back of his neck in a rounded fold, and down to the other end. Sampled once; built in pieces (each end, and the
 * fold) so the ends can swing. Torso-local, world heights.
 */
interface TowelCtl {
  p: Vector3;
  n: Vector3;
  w: number;
  d: number;
  /** How square its edges are: low for a flat hanging end, 1 for a round fold. */
  e: number;
}
function towelControls(): TowelCtl[] {
  const half: TowelCtl[] = [];
  // Down his chest: lying on it, a touch off it.
  for (const [x, wy, w, d] of [
    [-4.0, 13.75, 6.0, 0.72],
    [-4.1, 17.2, 5.75, 0.72],
    [-4.2, 20.6, 5.4, 0.74],
    [-4.1, 23.4, 4.6, 0.8],
  ]) {
    const z = chestZ(x, wy);
    const n = torsoNormal(x, wy, z).lerp(Z_AXIS, 0.55).normalize();
    half.push({ p: new Vector3(x, wy, z).addScaledVector(n, d / 2 + 0.12), n, w, d, e: 0.42 });
  }
  // Over his shoulder (on top of his torso) and down onto his upper back, round the back of his neck.
  for (const [x, z, w, d, e, up] of [
    [-4.1, 2.6, 4.0, 0.95, 0.55, 0.7],
    [-5.0, -0.3, 3.7, 1.15, 0.8, 0.6],
  ]) {
    const wy = torsoTop(x, z);
    const out = new Vector3(x, 0, z).normalize();
    const n = torsoNormal(x, wy, z).lerp(out, 0.2).normalize();
    n.y = Math.max(n.y, up);
    n.normalize();
    half.push({ p: new Vector3(x, wy, z).addScaledVector(n, d / 2 + 0.05), n, w, d, e });
  }
  for (const [x, wy, w, d] of [
    [-4.0, 24.7, 3.9, 1.15],
    [0, 24.35, 4.3, 1.1],
  ]) {
    const z = -chestZ(x, wy);
    const n = torsoNormal(x, wy, z);
    n.y = Math.max(n.y, 0.45);
    n.normalize();
    half.push({ p: new Vector3(x, wy, z).addScaledVector(n, d / 2 + 0.08), n, w, d, e: 0.75 });
  }
  const other = half
    .slice(0, -1)
    .reverse()
    .map((c) => ({ ...c, p: new Vector3(-c.p.x, c.p.y, c.p.z), n: new Vector3(-c.n.x, c.n.y, c.n.z) }));
  return [...half, ...other];
}
const TOWEL_SAMPLES = 140;
function towelSamples() {
  const ctl = towelControls();
  const curve = new CatmullRomCurve3(ctl.map((c) => c.p), false, 'centripetal');
  const at = (t: number) => {
    const k = t * (ctl.length - 1);
    const i = Math.min(ctl.length - 2, Math.floor(k));
    const f = smooth(0, 1, k - i);
    const a = ctl[i];
    const b = ctl[i + 1];
    return { n: a.n.clone().lerp(b.n, f).normalize(), w: lerp(a.w, b.w, f), d: lerp(a.d, b.d, f), e: lerp(a.e, b.e, f) };
  };
  const out: { p: Vector3; T: Vector3; n: Vector3; w: number; d: number; e: number; s: number }[] = [];
  let s = 0;
  for (let i = 0; i <= TOWEL_SAMPLES; i++) {
    const t = i / TOWEL_SAMPLES;
    const p = curve.getPoint(t);
    if (i) s += p.distanceTo(out[i - 1].p);
    const T = curve.getTangent(t);
    out.push({ p, T, ...at(t), s });
  }
  // Index of the sample where each end meets the fold (the shoulder control).
  return { samples: out, len: s, joint: Math.round((4 / (ctl.length - 1)) * TOWEL_SAMPLES) };
}
type TowelSamples = ReturnType<typeof towelSamples>;
function towelPiece(S: TowelSamples, i0: number, i1: number, capStart: boolean, capEnd: boolean) {
  const AROUND = 36;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const B = new Vector3();
  const N = new Vector3();
  const row = AROUND + 1;
  for (let i = i0; i <= i1; i++) {
    const s = S.samples[i];
    N.copy(s.n).addScaledVector(s.T, -s.n.dot(s.T)).normalize();
    B.crossVectors(s.T, N).normalize();
    const hug = s.p.z > 0 ? 1 - smooth(22.6, 24.8, s.p.y) : 0;
    for (let j = 0; j <= AROUND; j++) {
      const a = -Math.PI / 2 + (j / AROUND) * Math.PI * 2;
      const cx = spow(Math.cos(a), s.e);
      const cz = spow(Math.sin(a), s.e);
      const x = (cx * s.w) / 2;
      const z = (cz * s.d) / 2;
      const px = s.p.x + B.x * x + N.x * z;
      const py = s.p.y + B.y * x + N.y * z;
      let pz = s.p.z + B.z * x + N.z * z;
      if (hug > 0) {
        // Down his chest it lies on him, wrapping a little round his sides, hanging off his tummy toward its end.
        const zb = Math.max(chestZ(px, py), 0.5 * chestZ(px, py) + 0.5 * chestZ(s.p.x, py)) + 0.12 + 0.75 * smooth(18.5, 13.8, py);
        pz = lerp(pz, zb + ((cz + 1) / 2) * s.d, hug);
      }
      pos.push(px, y0(py), pz);
      uv.push((cx + 1) / 2, s.s / S.len);
    }
  }
  const rows = i1 - i0;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < AROUND; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const cap = (i: number, r0: number, flip: boolean) => {
    const s = S.samples[i];
    const c = pos.length / 3;
    pos.push(s.p.x, y0(s.p.y), s.p.z);
    uv.push(0.5, s.s / S.len);
    for (let j = 0; j < AROUND; j++) {
      if (flip) idx.push(c, r0 + j, r0 + j + 1);
      else idx.push(c, r0 + j + 1, r0 + j);
    }
  };
  if (capStart) cap(i0, 0, true);
  if (capEnd) cap(i1, rows * row, false);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ---------------- the model ---------------- */

// Arms are posed by where they point, in the torso's frame (x across, y up, z toward the viewer): the upper arm (U)
// and the forearm (F), each turned there from hanging straight down, and poses blend by slerp. Awake, they hang leaned
// out 14°, a touch forward at the elbow, and the acts swing them out and up in the frontal plane (`a` the upper arm,
// `b` the forearm beyond it). [left, right]: his left arm is on our left, its inside toward +x.
interface ArmAim {
  U: Vector3;
  F: Vector3;
  /** The forearm drawn out longer (folded across his towel). */
  stretch: number;
}
const DOWN = new Vector3(0, -1, 0);
const ARM_LEAN = rad(14);
const ELBOW_REST = 0.16;
// Folded over his towel when cross: elbows forward, the forearms across his tummy, the right on top.
const ARM_CROSS: [ArmAim, ArmAim] = [
  { U: new Vector3(0.24, -0.72, 0.66), F: new Vector3(1, -0.1, 0.3), stretch: 1.55 },
  { U: new Vector3(-0.22, -0.42, 0.9), F: new Vector3(-1, 0.03, 0.14), stretch: 1.55 },
];
// Napping on his tummy (the torso's up is then forward along the ground, its front down): forward under his chin, the
// forearms folded across, the hands meeting.
const ARM_NAP: [ArmAim, ArmAim] = [
  { U: new Vector3(0.05, 0.86, 0.5), F: new Vector3(0.98, 0.14, 0.12), stretch: 1 },
  { U: new Vector3(-0.05, 0.84, 0.54), F: new Vector3(-0.98, 0.2, 0.06), stretch: 1 },
];
// The arms' keyframes (degrees out from the rest lean), as the Guy's: the upper arm (A) and the forearm (B).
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
// Steam by his ears as he huffs: unseen until he breathes out, then rising and fading.
const HUFF_SHOW: Key[] = [[0, 0], [0.56, 0], [0.63, 1], [0.8, 0], [1, 0]];
const HUFF_RISE: Key[] = [[0, -1], [0.56, -1], [0.63, 0], [0.8, 2.6], [1, 2.6]];
const HUFF_SIZE: Key[] = [[0, 0.5], [0.56, 0.5], [0.63, 1], [0.8, 1.15], [1, 1.15]];
// A drop of water at the tip of his hair (sw-drop, 11 s): gathering, hanging with a glint, falling past his ear and
// fading, then gone.
const DROP_EASE = bezier(0.5, 0, 0.9, 0.6);
const DROP_SCALE: Key[] = [[0, 0.3], [0.06, 1], [0.09, 1], [0.15, 0.95], [0.16, 0.3], [1, 0.3]];
const DROP_SX: Key[] = [[0, 1], [0.09, 1], [0.15, 0.92], [1, 1]];
const DROP_SY: Key[] = [[0, 1], [0.06, 1], [0.09, 1.08], [0.15, 1.12], [1, 1]];
const DROP_FALL: Key[] = [[0, 0], [0.06, 0], [0.09, 0.4], [0.15, 10], [1, 10]];
const DROP_SHOW: Key[] = [[0, 0], [0.06, 1], [0.09, 1], [0.15, 0], [1, 0]];

// Napping he lies on his tummy on his towel, turned to his right so his body reaches away behind his head, his chin on
// his folded forearms, his calves up behind him.
const NAP_TURN = -1.12;
const LIE = { y: 5.85, z: -6.5, neckY: -1.4, neckZ: 1.2, head: 0.88 };
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);

// His goggles: where the lenses sit on his brow (the flat face's grid), how big they are, and how the strap runs round
// his head (its height at the front and at the back, head-local).
const GOGGLE = { dx: 4.6, gy: 14.0, r: 2.2, tube: 0.38, front: 8.1, back: 4.4 };
// His bare foot on its flip-flop (foot-local): the foot's dome, and the sole.
const FOOT = { cy: -0.05, cz: 1.0, rx: 3.05, ry: 1.75, rz: 4.3 };

function buildSwimmer(faceTexture: Texture) {
  const g = SWIMMER;
  const unit = new SphereGeometry(1, 36, 24);
  const skin = new MeshPhysicalMaterial({ color: '#eab27c', roughness: 0.58, sheen: 0.35, sheenRoughness: 0.5, sheenColor: '#ffdcb8', emissive: '#a0582c', emissiveIntensity: 0.1 });
  const skinShade = new MeshStandardMaterial({ color: '#cf9461', roughness: 0.7 });
  const earInner = new MeshStandardMaterial({ color: '#c88a58', roughness: 0.7 });
  const hairLook = { roughness: 0.5, sheen: 0.45, sheenRoughness: 0.4, sheenColor: '#7c7f9c', clearcoat: 0.4, clearcoatRoughness: 0.35 };
  const hair = new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, ...hairLook });
  const strap = new MeshPhysicalMaterial({ color: g.strap, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.3, sheenColor: '#bff4fb' });
  const lens = new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.1, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.04, emissive: '#1d7f9c', emissiveIntensity: 0.18 });
  const glint = new MeshBasicMaterial({ color: '#ffffff' });
  const terry = { roughness: 0.95, sheen: 0.45, sheenRoughness: 0.8, sheenColor: '#ffe9b8' };
  const towelLine = towelSamples();
  const towelCloth = new MeshPhysicalMaterial({ map: towelTexture(towelLine.len), ...terry });
  const towelMat = new MeshPhysicalMaterial({ map: towelMatTexture(), ...terry });
  const towelSide = new MeshPhysicalMaterial({ color: g.towelWhite, ...terry });
  const cloth = { roughness: 0.7, sheen: 0.55, sheenRoughness: 0.45, sheenColor: g.trunksLight };
  const legTex = trunksTexture([0.845], 2 * Math.PI * 4.2, 9.5);
  const seatTex = trunksTexture([0.18, 0.82], 44, 10);
  const trunksLeg = new MeshPhysicalMaterial({ map: legTex, ...cloth });
  const trunksSeat = new MeshPhysicalMaterial({ map: seatTex, ...cloth });
  const trunksBand = new MeshPhysicalMaterial({ color: g.band, ...cloth });
  const trunksDeep = new MeshStandardMaterial({ color: g.trunksDeep, roughness: 0.8 });
  const cord = new MeshPhysicalMaterial({ color: g.cord, roughness: 0.8, sheen: 0.6, sheenColor: '#ffffff' });
  const flipStrap = new MeshPhysicalMaterial({ color: g.flipStrap, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  const sole = new MeshPhysicalMaterial({ color: g.sole, roughness: 0.6, clearcoat: 0.2 });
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
  const tube = (mat: Material, pts: Vector3[], r: number, seg = 16) => new Mesh(new TubeGeometry(new CatmullRomCurve3(pts), seg, r, 8), mat);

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

  // His torso: soft, plain and smooth, rounder toward his neck.
  {
    const geo = lathe(TORSO.map(([r, wy]) => [r, y0(wy)] as [number, number]), 56, 48);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * torsoZS(p.getY(i) + HIP_Y));
    geo.computeVertexNormals();
    breath.add(new Mesh(geo, skin));
    const neckMesh = new Mesh(new CylinderGeometry(2.55, 2.8, 8.5, 24), skinShade);
    neckMesh.position.set(0, y0(27.4), -0.1);
    breath.add(neckMesh);
  }

  // His towel round his neck: the fold behind it, and the two ends hanging down his chest, each swinging from his
  // shoulder (all of it hidden while he naps on it).
  const towel = new Group();
  const towelEnds: Group[] = [];
  {
    const S = towelLine;
    const j = S.joint;
    const last = S.samples.length - 1;
    towel.add(new Mesh(towelPiece(S, j - 2, last - j + 2, false, false), towelCloth));
    for (const [i0, i1, pivot] of [
      [0, j + 2, j],
      [last - j - 2, last, last - j],
    ]) {
      const end = new Group();
      const at = S.samples[pivot].p;
      end.position.set(at.x, y0(at.y), at.z);
      const m = new Mesh(towelPiece(S, i0, i1, i0 === 0, i1 === last), towelCloth);
      m.position.set(-at.x, -y0(at.y), -at.z);
      end.add(m);
      towel.add(end);
      towelEnds.push(end);
    }
    breath.add(towel);
  }

  // His trunks: the seat, a deeper waistband with its drawstring tied in a bow, and a long leg of them on each leg.
  {
    const seat = lathe(
      [
        [0.01, y0(6.4)],
        [4.5, y0(6.8)],
        [7.5, y0(7.6)],
        [8.35, y0(8.9)],
        [8.35, y0(11.0)],
        [8.1, y0(12.8)],
        [7.85, y0(14.2)],
        [7.55, y0(14.45)],
      ],
      56,
      28,
    );
    const seatMesh = new Mesh(seat, trunksSeat);
    seatMesh.scale.z = 0.72;
    breath.add(seatMesh);
    const waist = new Mesh(new CylinderGeometry(8.0, 8.18, 1.9, 56, 1, true), trunksBand);
    waist.position.y = y0(13.35);
    waist.scale.z = 0.73;
    breath.add(waist);
    const waistTop = new Mesh(new TorusGeometry(8.0, 0.22, 8, 56), trunksBand);
    waistTop.position.y = y0(14.3);
    waistTop.rotation.x = Math.PI / 2;
    waistTop.scale.y = 0.73;
    breath.add(waistTop);
    // The drawstring: out of two eyelets at the front, tied in a little bow, its ends hanging.
    const fz = 8.1 * 0.73 + 0.1;
    const by = y0(13.3);
    for (const s of [-1, 1]) {
      const eye = new Mesh(new TorusGeometry(0.32, 0.12, 6, 14), trunksDeep);
      eye.position.set(s * 0.8, by + 0.25, fz - 0.02);
      breath.add(eye);
      const loop = new Mesh(new TorusGeometry(0.72, 0.2, 8, 18), cord);
      loop.position.set(s * 0.95, by, fz + 0.45);
      loop.rotation.set(0.25, s * 0.35, s * 0.35);
      loop.scale.set(1.1, 0.7, 1);
      breath.add(loop);
      breath.add(
        tube(cord, [new Vector3(s * 0.2, by - 0.1, fz + 0.55), new Vector3(s * 0.55, by - 1.2, fz + 0.6), new Vector3(s * 0.65, by - 2.5, fz + 0.75)], 0.18),
      );
      breath.add(ball(cord, s * 0.66, by - 2.6, fz + 0.76, 0.26, 0.36, 0.26));
    }
    breath.add(ball(cord, 0, by, fz + 0.55, 0.42, 0.38, 0.36));
  }

  // Arms: a round shoulder, the upper arm, a round elbow, the forearm and a hand.
  const upperGeo = new CapsuleGeometry(1.72, 4.4, 6, 18);
  const foreGeo = lathe(
    [
      [0.01, -5.4],
      [1.1, -5.2],
      [1.5, -4.6],
      [1.62, -2.5],
      [1.72, -0.4],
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
    shoulder.add(ball(skin, 0, -0.3, 0, 2.25, 2.4, 2.2));
    const upper = new Mesh(upperGeo, skin);
    upper.position.y = -3.9;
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
    // For the left: an open hand, palm out, to wave and dance, and a thumb folded across a fist, to cheer.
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

  // Legs: a long leg of the board shorts, flaring a little to the hem over his knee; a bare shin; a bare foot on a
  // flip-flop.
  const shortsLeg = lathe(
    [
      [2.0, -6.95],
      [3.95, -6.9],
      [4.5, -6.65],
      [4.55, -6.15],
      [4.3, -3.0],
      [4.05, 0],
      [3.9, 2.2],
    ],
    40,
    26,
  );
  {
    // Built for the left leg, its hem leaning out a little (the right is its mirror).
    const p = shortsLeg.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - 0.55 * clamp01(-p.getY(i) / 6.9));
    shortsLeg.computeVertexNormals();
  }
  const hemGeo = new TorusGeometry(4.25, 0.2, 8, 40);
  const shinGeo = new CylinderGeometry(1.72, 1.56, 5.4, 18);
  const domeGeo = new SphereGeometry(1, 36, 22);
  {
    const p = domeGeo.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.42);
    domeGeo.computeVertexNormals();
  }
  // A flip-flop's sole: a slab with rounded edges, wider at the toes than the heel (scaled to the foot).
  const soleGeo = lathe(
    [
      [0.01, -0.58],
      [0.86, -0.58],
      [0.99, -0.42],
      [1.0, 0.3],
      [0.9, 0.56],
      [0.01, 0.58],
    ],
    40,
    12,
  );
  {
    const p = soleGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (0.88 + 0.14 * p.getZ(i)));
    soleGeo.computeVertexNormals();
  }
  /** The top of his bare foot at (x, z), foot-local. */
  const footTop = (x: number, z: number) => FOOT.cy + FOOT.ry * Math.sqrt(Math.max(0, 1 - (x / FOOT.rx) ** 2 - ((z - FOOT.cz) / FOOT.rz) ** 2));
  const leg = (side: -1 | 1) => {
    const hip = new Group();
    hip.position.set(side * HIP_X, 0, 0);
    const pants = new Mesh(shortsLeg, trunksLeg);
    pants.scale.x = -side;
    hip.add(pants);
    const hem = new Mesh(hemGeo, trunksBand);
    hem.position.set(side * 0.55, -6.72, 0);
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(1.04, 1.04, 1);
    hip.add(hem);
    const knee = new Group();
    knee.position.set(side * 0.7, -5.4, 0.1);
    hip.add(knee);
    const shin = new Mesh(shinGeo, skin);
    shin.position.y = -2.5;
    knee.add(shin);
    const foot = new Group();
    foot.position.set(0, -4.8, 0);
    knee.add(foot);
    foot.add(ball(skin, 0, 0.8, 0.1, 1.62, 1.5, 1.62));
    const dome = new Mesh(domeGeo, skin);
    dome.position.set(0, FOOT.cy, FOOT.cz);
    dome.scale.set(FOOT.rx, FOOT.ry, FOOT.rz);
    foot.add(dome);
    // Toes peeping round the front, the big one on the inside.
    const inner = -side;
    [
      [1.55, 0.78],
      [0.4, 0.6],
      [-0.55, 0.54],
      [-1.4, 0.48],
      [-2.1, 0.42],
    ].forEach(([x0, r]) => {
      const x = inner * x0;
      const front = FOOT.cz + FOOT.rz * Math.sqrt(Math.max(0, 1 - (x / FOOT.rx) ** 2)) * 0.97;
      foot.add(ball(skin, x, FOOT.cy - 0.28, front - r * 0.7, r, r * 0.9, r * 1.05));
    });
    // The flip-flop: a navy sole, and a Tomato strap from the post between his toes back to each side.
    const slab = new Mesh(soleGeo, sole);
    slab.position.set(0, -0.95, FOOT.cz + 0.2);
    slab.scale.set(FOOT.rx + 0.55, 1, FOOT.rz + 0.75);
    foot.add(slab);
    const xp = inner * 0.95;
    const zp = FOOT.cz + FOOT.rz * 0.74;
    const on = (x: number, z: number, up = 0.22) => new Vector3(x, footTop(x, z) + up, z);
    const post = on(xp, zp, 0.18);
    foot.add(ball(flipStrap, post.x, post.y, post.z, 0.45, 0.4, 0.45));
    for (const s of [inner, -inner]) {
      const pts = [
        post,
        on(xp + s * 0.95, FOOT.cz + FOOT.rz * 0.46, 0.28),
        on(s * FOOT.rx * 0.72, FOOT.cz + FOOT.rz * 0.18, 0.24),
        new Vector3(s * FOOT.rx * 0.97, FOOT.cy - 0.45, FOOT.cz - FOOT.rz * 0.04),
      ];
      foot.add(tube(flipStrap, pts, 0.42, 20));
    }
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
  const hairMesh = new Mesh(hairGeometry(), hair);
  head.add(hairMesh);
  const locks = new Mesh(locksGeometry(), hair);
  head.add(locks);
  head.updateMatrixWorld(true);
  const ray = new Raycaster();
  /** Where a point of the flat face lies on the skull (head-local), from the front. */
  const onFace = (gx: number, gy: number) => {
    ray.set(new Vector3(faceX(gx), faceY(gy), 40), new Vector3(0, 0, -1));
    const hit = ray.intersectObject(skull)[0];
    return hit ? hit.point.clone() : new Vector3(faceX(gx), faceY(gy), SKULL.z);
  };
  /** The outermost surface (hair or skin) along a ray, and its outward normal; over his locks too, if `all`. */
  const outer = (from: Vector3, dir: Vector3, all = false) => {
    ray.set(from, dir);
    const hit = ray.intersectObjects(all ? [locks, hairMesh, skull] : [hairMesh, skull], false)[0];
    if (!hit) return null;
    const n = hit.face ? hit.face.normal.clone() : hit.point.clone().normalize();
    if (n.dot(hit.point) < 0) n.negate();
    return { p: hit.point.clone(), n };
  };

  // His goggles, pushed up on his forehead: two round lenses in aqua frames, a bridge between, and the strap round the
  // back of his head.
  const goggles = new Group();
  const lensAt: { c: Vector3; q: Quaternion; right: Vector3 }[] = [];
  {
    const lensGeo = new SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, 1.05);
    lensGeo.rotateX(Math.PI / 2);
    {
      const p = lensGeo.attributes.position;
      const col: number[] = [];
      const a = new Color(g.lensLight);
      const b = new Color(g.lensDeep);
      const c = new Color();
      for (let i = 0; i < p.count; i++) {
        const t = clamp01(0.5 + (p.getX(i) - p.getY(i)) * 0.5);
        c.copy(a).lerp(b, smooth(0, 1, t));
        col.push(c.r, c.g, c.b);
      }
      lensGeo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
    }
    const frameGeo = new TorusGeometry(GOGGLE.r, GOGGLE.tube, 12, 36);
    for (const side of [-1, 1]) {
      const hit = outer(new Vector3(faceX(32 + side * GOGGLE.dx), faceY(GOGGLE.gy), 40), new Vector3(0, 0, -1))!;
      const n = hit.n.clone().lerp(Z_AXIS, 0.3).normalize();
      const q = new Quaternion().setFromUnitVectors(Z_AXIS, n);
      const lensG = new Group();
      lensG.position.copy(hit.p).addScaledVector(n, 0.55);
      lensG.quaternion.copy(q);
      const frame = new Mesh(frameGeo, strap);
      frame.scale.z = 1.5;
      lensG.add(frame);
      const glass = new Mesh(lensGeo, lens);
      glass.scale.set(GOGGLE.r - 0.22, GOGGLE.r - 0.22, 0.85);
      glass.position.z = -0.25;
      lensG.add(glass);
      // A white glint, high on the side toward the light, and a smaller one opposite.
      const shine = ball(glint, -0.62, 0.68, 0.55, 0.58, 0.4, 0.12);
      shine.rotation.z = 0.6;
      lensG.add(shine, ball(glint, 0.75, -0.8, 0.5, 0.24, 0.24, 0.08));
      // The clip where the strap meets the frame, on its outer side.
      lensG.add(ball(strap, side * (GOGGLE.r + 0.5), 0, -0.5, 0.65, 0.95, 0.9));
      goggles.add(lensG);
      lensAt.push({ c: lensG.position.clone(), q, right: new Vector3(1, 0, 0).applyQuaternion(q) });
    }
    // The bridge over his nose, between the frames.
    {
      const [L, R] = lensAt;
      const a = L.c.clone().addScaledVector(L.right, GOGGLE.r + 0.1);
      const b = R.c.clone().addScaledVector(R.right, -(GOGGLE.r + 0.1));
      const m = a.clone().add(b).multiplyScalar(0.5);
      m.z += 0.35;
      m.y -= 0.15;
      goggles.add(new Mesh(new TubeGeometry(new QuadraticBezierCurve3(a, m, b), 10, 0.36, 8), strap));
    }
    // The strap: riding over his hair from one clip round the back of his head to the other.
    {
      const N = 72;
      const from = rad(37);
      const to = rad(323);
      const raw: { r: number; h: number; n: Vector3; dir: Vector3 }[] = [];
      for (let k = 0; k <= N; k++) {
        const phi = from + ((to - from) * k) / N;
        const h = lerp(GOGGLE.back, GOGGLE.front, (1 + Math.cos(phi)) / 2);
        const dir = new Vector3(Math.sin(phi), 0, Math.cos(phi));
        const hit = outer(dir.clone().multiplyScalar(40).setY(h), dir.clone().negate(), true);
        const r = hit ? Math.hypot(hit.p.x, hit.p.z) : 12;
        raw.push({ r, h, n: hit ? hit.n : dir.clone(), dir });
      }
      // Pulled snug over the tops of the tufts: the widest nearby, smoothed.
      const wide = raw.map((_, k) => Math.max(...raw.slice(Math.max(0, k - 3), k + 4).map((s) => s.r)));
      const centers: Vector3[] = [];
      const normals: Vector3[] = [];
      raw.forEach((s, k) => {
        const win = wide.slice(Math.max(0, k - 3), k + 4);
        const r = win.reduce((a, b) => a + b, 0) / win.length + 0.3;
        centers.push(s.dir.clone().multiplyScalar(r).setY(s.h));
        normals.push(s.n.clone().lerp(s.dir, 0.6).normalize());
      });
      goggles.add(new Mesh(bandGeometry(centers, normals, 1.5, 0.5), strap));
    }
    head.add(goggles);
  }

  // A few damp pieces of hair falling onto his forehead from under his goggles.
  for (const [gx0, gy0, gx1, gy1, w, root] of [
    [31.6, 15.0, 30.9, 18.7, 2.3, 0.5],
    [36.4, 16.4, 36.9, 18.1, 1.8, 0.3],
    [24.1, 15.7, 22.7, 18.8, 2.0, 0.5],
  ]) {
    const pts = [0, 0.5, 1].map((u) => {
      const at = onFace(lerp(gx0, gx1, u ** 0.8), lerp(gy0, gy1, u));
      const n = at.clone().normalize();
      return at.addScaledVector(n, lerp(root, 0.3, u) + 0.2 * Math.sin(Math.PI * u));
    });
    head.add(new Mesh(lockGeometry(pts, (u) => w * (1 - 0.92 * u ** 1.2), (u) => 0.75 * (1 - 0.7 * u), Z_AXIS), hair));
  }

  // Ears, a little behind the middle of his head, with a soft fold inside.
  for (const side of [-1, 1]) {
    const ear = new Group();
    ear.position.set(side * 11.1, faceY(24.2) - 0.1, -0.9);
    ear.rotation.y = side * 0.4;
    ear.add(ball(skin, side * 1.05, 0, 0, 1.55, 2.85, 2.15), ball(earInner, side * 1.65, -0.1, 0.45, 0.6, 1.75, 1.2));
    head.add(ear);
  }

  // A little nose standing out from the face.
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

  // Now and then a drop of water gathers at the tip of his hair, on our right, glints and falls past his ear.
  const drop = new Group();
  const dropWater = new MeshPhysicalMaterial({ color: g.drop, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, emissive: g.dropRim, emissiveIntensity: 0.25, transparent: true, depthWrite: false });
  {
    const tip = outer(new Vector3(40, faceY(11.3), 0.6), new Vector3(-1, 0, 0), true);
    drop.position.copy(tip ? tip.p : new Vector3(faceX(45.1), faceY(11.3), 0.6)).add(new Vector3(0.95, -0.95, 0.5));
    const tear = new Mesh(
      lathe(
        [
          [0.01, -0.85],
          [0.5, -0.7],
          [0.72, -0.25],
          [0.55, 0.3],
          [0.22, 0.8],
          [0.01, 1.05],
        ],
        20,
        16,
      ),
      dropWater,
    );
    drop.add(tear, ball(glint, -0.22, -0.22, 0.55, 0.2, 0.2, 0.1));
    drop.visible = false;
    head.add(drop);
  }

  head.position.set(0, HEAD_Y - NECK_Y, 0.4);
  neck.add(head);
  breath.add(neck);

  // His towel spread out on the ground for his nap, under him (in the figure, so it stays flat as he lies down).
  const mat = new Group();
  {
    const s = new Shape();
    const w = MAT.w / 2;
    const l = MAT.l / 2;
    const r = 1.2;
    s.moveTo(-w + r, -l);
    s.lineTo(w - r, -l);
    s.quadraticCurveTo(w, -l, w, -l + r);
    s.lineTo(w, l - r);
    s.quadraticCurveTo(w, l, w - r, l);
    s.lineTo(-w + r, l);
    s.quadraticCurveTo(-w, l, -w, l - r);
    s.lineTo(-w, -l + r);
    s.quadraticCurveTo(-w, -l, -w + r, -l);
    const geo = new ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.3, bevelSegments: 3, curveSegments: 6 });
    geo.rotateX(-Math.PI / 2);
    const m = new Mesh(geo, [towelMat, towelSide]);
    m.position.set(0, 0.16, -1.5);
    mat.add(m);
    mat.visible = false;
    fig.add(mat);
  }

  return { fig, body, torso, breath, neck, head, armL, armR, legL, legR, bubble, puffs, steam, towel, towelEnds, mat, drop, dropWater };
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
  const built = buildSwimmer(faceTexture);
  const p = { ...built, dropHome: built.drop.position.clone() };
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
  const show = (o: Object3D, v: boolean) => {
    o.visible = v;
  };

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
      look.lift = [f.perk * 0.7 + flickL * 1.3, f.perk * 0.7 + flickR * 1.3];
      look.tilt = [-rad(8) * flickL, rad(8) * flickR];
      look.yawn = f.on('is-waking');
      look.cheer = f.on('is-happy');
      look.sleepy = f.on('is-sleepy') && !f.asleep;
      const key = `${look.lift.map((v) => v.toFixed(2))}${look.tilt.map((v) => v.toFixed(3))}${look.yawn}${look.cheer}${look.sleepy}`;
      if (key !== lookKey) {
        lookKey = key;
        redraw();
      }

      // The body stands at his hips, or tips forward onto his tummy to nap, on his towel spread out under him.
      p.body.rotation.x = (lie * Math.PI) / 2;
      p.body.position.set(0, lerp(HIP_Y, LIE.y, lie), lerp(0, LIE.z, lie));
      show(p.towel, lie < 0.5);
      show(p.mat, lie >= 0.5);
      const spread = smooth(0.5, 1, lie);
      p.mat.scale.set(lerp(0.6, 1, spread), 1, lerp(0.4, 1, spread));
      // The torso bobs over his legs as he walks and dances, sways, leans into the walk, shudders when cross.
      p.torso.position.set(f.shake, f.bob * (1 - lie), 0);
      p.torso.rotation.set(f.forward, 0, -rad(f.sway));
      p.breath.scale.set(f.bx, f.by, f.bx);
      // The towel's ends hang plumb as he sways, and flap out as he jumps and dances.
      const flap = f.rustle >= 0 ? Math.abs(rad(keys(RUSTLE, f.rustle, IN_OUT))) : 0;
      p.towelEnds.forEach((end, i) => {
        end.rotation.x = -flap * 0.9 - Math.max(0, f.forward) * 0.5;
        end.rotation.z = rad(f.sway) * 0.6 + (i ? 1 : -1) * flap * 0.25;
      });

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

      // Arms: the keyframes for each act (the upper arm out, the forearm up beside his head).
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
      // with the calves up as he naps, the near flip-flop twitching in a dream.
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

      // Awake, every 11 seconds, a drop of water gathers at the tip of his hair, hangs with a glint and falls past his
      // ear, as the flat life's.
      const dropAt = f.motion && f.on('is-lively') && !f.asleep && !f.on('is-waking') ? (((f.t - 4) % 11) + 11) % 11 / 11 : -1;
      p.drop.visible = dropAt >= 0 && dropAt < 0.16;
      if (p.drop.visible) {
        const grow = keys(DROP_SCALE, dropAt, IN_OUT);
        p.drop.scale.set(grow * keys(DROP_SX, dropAt, IN_OUT), grow * keys(DROP_SY, dropAt, IN_OUT), grow);
        p.drop.position.y = p.dropHome.y - keys(DROP_FALL, dropAt, DROP_EASE);
        p.drop.position.x = p.dropHome.x + 0.06 * keys(DROP_FALL, dropAt, DROP_EASE);
        p.dropWater.opacity = 0.9 * keys(DROP_SHOW, dropAt, IN_OUT);
      }

      // Cross and not walking: steam by his ears as he breathes out.
      const huff = f.angry && !f.walking && f.motion ? (f.age('is-angry') % 3.2) / 3.2 : -1;
      const puff = huff >= 0 ? keys(HUFF_SHOW, huff, OUT) : 0;
      p.steam.opacity = puff;
      for (const pf of p.puffs) {
        pf.visible = puff > 0.01;
        if (!pf.visible) continue;
        pf.scale.setScalar(keys(HUFF_SIZE, huff, OUT));
        pf.position.y = faceY(23.4) + keys(HUFF_RISE, huff, OUT);
      }
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return { armL: r(p.armL.shoulder.rotation.z), elbowL: r(p.armL.elbow.rotation.z), headYaw: r(p.neck.rotation.y), body: r(p.body.rotation.x), towel: p.towel.visible ? 1 : 0 };
    },
  };
  return model;
};
