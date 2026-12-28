/**
 * The Dragon in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * Built here from rounded shapes, with no files: the chubby plum body with its pale striped belly, golden ridged horns,
 * a coral crest running down its back, lilac ear-fins and bat wings (thin membranes between finger bones, a claw at
 * each wrist), short arms and stubby feet with cream claws and lilac soles, and a tail that curls round to a coral
 * spade (a skinned tube, so it can sway, curl up for a nap and twitch in a dream). Its face is the flat dragon's own
 * face (face.ts): the same paths, drawn into a texture and pressed onto the head and the snout that stands out from
 * it. Units are the flat drawing's 64-unit grid: x across from its middle, y up from the ground under it, z toward the
 * viewer. It sits and stands like the panda (../sitting-panda/model.ts, the reference), and moves on its life's beats.
 */
import {
  Bone,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CubicBezierCurve,
  CylinderGeometry,
  DoubleSide,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  QuadraticBezierCurve,
  QuadraticBezierCurve3,
  Quaternion,
  Shape,
  ShapeGeometry,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TubeGeometry,
  Uint16BufferAttribute,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
  type Texture,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Face, Model, ModelFactory } from '../3d/kit';
import { IN_OUT, LIN, OUT, approach, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { DRAGON as P } from './art';
import { BELLY, FACE, canvasTexture, drawBelly, drawFace, ringTexture, smokeTexture } from './face';

/* ---------------- where things are ---------------- */

/** The torso's pivot, low in its body (its parts are placed in the flat drawing's units, less this). */
const B = 1.6;
/** The head: its middle (up from the ground), its half-width, half-heights above and below the middle, and depth. */
const HEAD = { y: 39.2, x: 17, up: 13.8, down: 12.2, z: 14.5 };
/** The neck (where the head turns), in the torso. */
const NECK = { y: 26.6, z: 1 };
/** Standing lifts the torso this far, as the flat drawing's does. */
const STAND = 8.5;
/** The camera (runtime.ts): its height and distance. Parts in front are seen a little larger and lower than the flat
 *  drawing's plane, so what is pressed onto the front (the face, the belly) is placed a touch smaller and higher. */
const CAM = { y: 29.6 + (44 / Math.tan(rad(9))) * Math.sin(rad(4)), z: (44 / Math.tan(rad(9))) * Math.cos(rad(4)) };
const near = (z: number) => (CAM.z - z) / CAM.z;
/** Where to put a point at depth z for it to be seen at the flat drawing's height y. */
const seenY = (y: number, z: number) => CAM.y + (y - CAM.y) * near(z);

// Arms: rotations about each shoulder at rest (down its sides, paws on its tummy) and lying forward under its chin to
// nap. Folded when cross, the upper arm reaches forward and the forearm lies across its chest (worked out from those
// directions, cross() below). How far the elbow is from the shoulder.
const ARM_L = { rest: { x: -0.5, z: -0.2 }, nap: { x: -2.2, z: 0.04 } };
const ARM_R = { rest: { x: -0.5, z: 0.2 }, nap: { x: -2.12, z: -0.12 } };
const ELBOW = 6.3;
/** The shoulder's turn (x, then z) that points an arm along a direction. */
const aim = (v: Vector3) => ({ x: Math.atan2(-v.z, -v.y), z: Math.asin(Math.max(-1, Math.min(1, v.x))) });
/** The shoulder's and the elbow's turns that lay the upper arm along `upper` and the forearm along `fore`. */
function fold(upper: Vector3, fore: Vector3) {
  const s = aim(upper.normalize());
  const local = fore.normalize().applyQuaternion(new Quaternion().setFromEuler(new Euler(s.x, 0, s.z)).invert());
  return { shoulder: s, elbow: aim(local) };
}
const CROSS_L = fold(new Vector3(0.24, -0.5, 0.83), new Vector3(0.97, 0.1, 0.2));
const CROSS_R = fold(new Vector3(-0.22, -0.62, 0.76), new Vector3(-0.96, -0.02, 0.28));
// Legs: the hips, the length to each foot, and how far they turn out while it sits.
const HIP = { x: 6.2, y: 4.9, z: 1.5 };
const LEG = 11;
const SPLAY = 0.5;
// Napping: the torso tips forward onto its belly and lies at the ground; the hind legs fold under it.
const NAP = { pitch: 1.3, lift: 9.6, back: 11.5 };
const NAP_LEG = { x: -2.45, y: 0.55 };
const NAP_TURN = -0.9;
// Wings: where each joins its back, how far it sweeps back at rest, and how far the flat drawing's wing root lies
// further out than that (the flat wing shows from behind its shoulders), and how much it bends back along its span.
const WING = { x: 7.5, y: 24.6, z: -8.6, sweep: 0.5, off: 3.9, stretch: 1.13, bow: 0.01 };
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);

/* ---------------- small builders ---------------- */

/** Averages normals where a deformed shape's seam doubles its vertices, so no crease shows. */
function smoothSeams(geo: BufferGeometry) {
  geo.computeVertexNormals();
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const at = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    const list = at.get(k);
    if (list) list.push(i);
    else at.set(k, [i]);
  }
  const v = new Vector3();
  for (const list of at.values()) {
    if (list.length < 2) continue;
    v.set(0, 0, 0);
    for (const i of list) v.add(new Vector3(n.getX(i), n.getY(i), n.getZ(i)));
    v.normalize();
    for (const i of list) n.setXYZ(i, v.x, v.y, v.z);
  }
}

/** A tube along a curve, tapering from its start to its end (radius times taper(u)), optionally coloured along it. */
function taperedTube(curve: CatmullRomCurve3 | QuadraticBezierCurve3, segs: number, radius: number, taper: (u: number) => number, color?: (u: number) => Color) {
  const radial = 10;
  const geo = new TubeGeometry(curve, segs, radius, radial, false);
  const p = geo.attributes.position;
  const colors: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const u = Math.floor(i / (radial + 1)) / segs;
    const at = curve.getPointAt(u);
    const k = taper(u);
    p.setXYZ(i, at.x + (p.getX(i) - at.x) * k, at.y + (p.getY(i) - at.y) * k, at.z + (p.getZ(i) - at.z) * k);
    if (color) {
      const c = color(u);
      colors.push(c.r, c.g, c.b);
    }
  }
  if (color) geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** A rounded spike (a crest's point), its base on the origin, pointing up. */
function spikeGeometry() {
  const pts = [
    [0.001, -0.6],
    [1, -0.6],
    [1, -0.1],
    [0.9, 0.22],
    [0.66, 0.5],
    [0.38, 0.76],
    [0.14, 0.95],
    [0.001, 1],
  ].map(([x, y]) => new Vector2(x, y));
  return new LatheGeometry(pts, 18);
}

/** Decal geometry pressed onto a mesh, in its parent's space (the mesh's own place in its parent is all that counts). */
function decalOn(mesh: Mesh, at: Vector3, size: Vector3) {
  mesh.updateMatrix();
  mesh.matrixWorld.copy(mesh.matrix);
  return new DecalGeometry(mesh, at, new Euler(), size);
}

const colorOf = (a: string, b: string, t: number) => new Color(a).lerp(new Color(b), clamp01(t));

/* ---------------- the dragon ---------------- */

function buildDragon(faceTexture: Texture, bellyTexture: Texture) {
  const unit = new SphereGeometry(1, 40, 28);
  const cone = new ConeGeometry(1, 1, 12);
  const scales = new MeshPhysicalMaterial({ color: '#9762d6', roughness: 0.58, sheen: 0.55, sheenRoughness: 0.45, sheenColor: '#d8b6ff' });
  const snout = new MeshPhysicalMaterial({ color: '#d8bdf6', roughness: 0.62, sheen: 0.45, sheenRoughness: 0.5, sheenColor: '#ffffff' });
  const wingSkin = new MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.6, sheen: 0.2, sheenRoughness: 0.5, sheenColor: '#f6e4ff', side: DoubleSide });
  const finger = new MeshStandardMaterial({ color: P.wingDeep, roughness: 0.6 });
  const spine = new MeshStandardMaterial({ color: P.scaleDeep, roughness: 0.6 });
  const horn = new MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.34, metalness: 0.12 });
  const crest = new MeshStandardMaterial({ color: '#f47a5e', roughness: 0.45 });
  const crestDeep = new MeshStandardMaterial({ color: P.crestDeep, roughness: 0.5 });
  const claw = new MeshStandardMaterial({ color: P.claw, roughness: 0.4 });
  const pad = new MeshPhysicalMaterial({ color: '#ead6fc', roughness: 0.6, sheen: 0.3, sheenColor: '#ffffff' });
  const padDeep = new MeshStandardMaterial({ color: P.padDeep, roughness: 0.6 });
  const nostril = new MeshStandardMaterial({ color: P.scaleDeeper, roughness: 0.75 });
  const decal = (map: Texture, glow: number) =>
    new MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.6,
      emissive: '#ffffff',
      emissiveMap: map,
      emissiveIntensity: glow,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
  const face = decal(faceTexture, 0.16);
  const belly = decal(bellyTexture, 0.12);

  const ball = (mat: Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => {
    const m = new Mesh(unit, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  };
  /** A claw: a little cream cone from `base` along `dir`. */
  const clawAt = (parent: Object3D, base: Vector3, dir: Vector3, len: number, r: number) => {
    const d = dir.clone().normalize();
    const m = new Mesh(cone, claw);
    m.quaternion.setFromUnitVectors(Y_AXIS, d);
    m.position.copy(base).addScaledVector(d, len / 2);
    m.scale.set(r, len, r);
    parent.add(m);
    return m;
  };
  /** A spike of the crest at `at`, pointing along `dir`. */
  const spikeGeo = spikeGeometry();
  const spikeAt = (parent: Object3D, at: Vector3, dir: Vector3, height: number, r: number, depth = r) => {
    const m = new Mesh(spikeGeo, crest);
    m.quaternion.setFromUnitVectors(Y_AXIS, dir.clone().normalize());
    m.position.copy(at);
    m.scale.set(r, height, depth);
    parent.add(m);
    return m;
  };

  // The figure, standing on the ground at its middle; the torso pivots low in its body.
  const fig = new Group();
  const torso = new Group();
  torso.position.y = B;
  fig.add(torso);
  const breath = new Group();
  torso.add(breath);

  // The flat drawing's body turned round its middle: narrow shoulders, fullest low down, sitting on a flat bottom.
  const upper = new CubicBezierCurve(new Vector2(0, 33.2), new Vector2(9.6, 33.2), new Vector2(16, 24.4), new Vector2(16, 14.8));
  const lower = new CubicBezierCurve(new Vector2(16, 14.8), new Vector2(16, 7), new Vector2(11, 2.2), new Vector2(0, 2.2));
  const profile = [...lower.getPoints(28).reverse(), ...upper.getPoints(28).reverse().slice(1)].map((p) => new Vector2(Math.max(0.01, p.x), p.y));
  const trunkGeo = new LatheGeometry(profile, 72, Math.PI);
  {
    // Its belly bulges a little, a soft plate in front.
    const p = trunkGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      if (z <= 0) continue;
      const e = (p.getX(i) / 10) ** 2 + ((p.getY(i) - 16) / 13.5) ** 2;
      if (e < 1) p.setZ(i, z + 1.1 * (1 - e) ** 1.5);
    }
    smoothSeams(trunkGeo);
  }
  const trunk = new Mesh(trunkGeo, scales);
  trunk.position.y = -B;
  trunk.scale.z = 0.85;
  breath.add(trunk);
  // The pale striped belly, pressed onto it from the front.
  {
    const k = near(14.5);
    const at = new Vector3(0, seenY(61.6 - (BELLY.y + BELLY.h / 2), 14.5) - B, 14);
    breath.add(new Mesh(decalOn(trunk, at, new Vector3(BELLY.w * k, BELLY.h * k, 26)), belly));
  }
  // Haunches, round under its sides (its thighs, as it sits and as it stands).
  const haunches = [-1, 1].map((side) => {
    const h = ball(scales, side * 10.6, 8.4 - B, 1.2, 6.2, 5.9, 7);
    breath.add(h);
    return h;
  });
  // Its crest runs on down its back in smaller points.
  for (const [y, s] of [
    [24.2, 1.9],
    [19.6, 1.75],
    [15, 1.55],
    [10.6, 1.35],
  ]) {
    // The back of the body at this height, and which way it faces there.
    const z = -0.85 * bodyR(y);
    const slope = (bodyR(y + 0.5) - bodyR(y - 0.5)) * 0.85;
    spikeAt(breath, new Vector3(0, y - B, z + 0.35), new Vector3(0, slope, -1), s * 1.45, s * 0.62, s * 0.95);
  }

  // Arms: short and chubby, round at the shoulder, bending at the elbow, a paw with three cream claws. A shoulder
  // that swings, an elbow that bends (to fold its arms, to wave), and inside the forearm a twist that turns the paw's
  // palm to the front.
  const lathe = (pts: number[][]) => new LatheGeometry(pts.reverse().map(([x, y]) => new Vector2(x, y)), 28);
  const upperGeo = lathe([[0.01, 3.1], [2.2, 2.6], [2.9, 1.3], [3.05, 0], [2.95, -3], [2.85, -ELBOW], [2.3, -ELBOW - 1.7], [0.01, -ELBOW - 2.4]]);
  const foreGeo = lathe([[0.01, 2.4], [2, 1.9], [2.75, 0.8], [2.85, 0], [2.85, -2.3], [3, -3.9], [2.75, -5.5], [1.95, -6.7], [0.01, -7.2]]);
  const arm = (side: -1 | 1, rest: { x: number; z: number }) => {
    const shoulder = new Group();
    shoulder.position.set(side * 10, 26.6 - B, 4);
    shoulder.rotation.set(rest.x, 0, rest.z);
    shoulder.add(new Mesh(upperGeo, scales));
    const elbow = new Group();
    elbow.position.y = -ELBOW;
    shoulder.add(elbow);
    const twist = new Group();
    elbow.add(twist);
    twist.add(new Mesh(foreGeo, scales));
    // Claws at the paw's tip, as the flat drawing's: one in the middle, one each side, fanning a little.
    for (const dx of [-1.85, 0, 1.85]) {
      clawAt(twist, new Vector3(side * dx, -6 + Math.abs(dx) * 0.35, 1.3 - Math.abs(dx) * 0.2), new Vector3(side * dx * 0.12, -1, 0.42), 1.55, 0.52);
    }
    // On the inside of the paw: a lilac palm and three beans, shown only as it waves, when the palm turns out.
    const pads = new Group();
    const x = -side * 2.55;
    pads.add(ball(pad, x, -3.6, 0.2, 0.55, 1.75, 2));
    for (const z of [-1.3, 0, 1.3]) pads.add(ball(padDeep, x + side * 0.12, -5.7 + Math.abs(z) * 0.3, z + 0.2, 0.42, 0.55, 0.55));
    twist.add(pads);
    breath.add(shoulder);
    return { shoulder, elbow, twist, pads };
  };
  const armL = arm(-1, ARM_L.rest);
  const armR = arm(1, ARM_R.rest);

  // Legs: seated, they point forward with their soles to the viewer, as the flat drawing's feet (an oval tipped out,
  // a lilac pad low, three beans above, cream claws at the toes); standing, they swing down under it.
  const FOOT = { r: [5.8, 3.1, 5.1] as const, toe: 1, tilt: rad(16) };
  const leg = (side: -1 | 1) => {
    const hip = new Group();
    hip.position.set(side * HIP.x, HIP.y - B, HIP.z);
    hip.rotation.order = 'YXZ';
    const limb = new Mesh(new CapsuleGeometry(3.7, 5.2, 8, 18), scales);
    limb.position.y = -4.6;
    hip.add(limb);
    // The foot turns back to face the viewer however far the leg turns out (its own z), then tips out like the
    // flat drawing's oval (its tilt).
    const foot = new Group();
    foot.position.y = -LEG;
    const tilt = new Group();
    const a = side * FOOT.tilt;
    tilt.rotation.y = a;
    tilt.add(ball(scales, 0, 0, FOOT.toe, ...FOOT.r));
    foot.add(tilt);
    // A pad on the sole under a point of the flat drawing's foot (across, up from its middle), its face along the
    // sole's curve so it shows round from the front.
    const onSole = (dx: number, dy: number, rx: number, rz: number, h: number) => {
      const x = side * dx;
      const z = FOOT.toe + dy;
      const xr = x * Math.cos(a) - z * Math.sin(a);
      const zr = x * Math.sin(a) + z * Math.cos(a);
      const [ra, rb, rc] = FOOT.r;
      const r2 = Math.min(0.97, (xr / ra) ** 2 + ((zr - FOOT.toe) / rc) ** 2);
      const y = -rb * Math.sqrt(1 - r2);
      const n = new Vector3(xr / ra ** 2, y / rb ** 2, (zr - FOOT.toe) / rc ** 2).normalize();
      const m = ball(pad, xr, y, zr, rx, h, rz);
      m.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), n);
      m.position.addScaledVector(n, h * 0.35);
      tilt.add(m);
    };
    onSole(-0.8, -1.0, 2.75, 2.35, 0.5);
    onSole(-3.8, 2.6, 0.95, 0.95, 0.7);
    onSole(-1.2, 3.5, 0.95, 0.95, 0.7);
    onSole(1.5, 3.0, 0.95, 0.95, 0.7);
    for (const [dx, dy, ex, ey] of [
      [-4.2, 4.0, -0.3, 0.8],
      [-1.4, 4.9, -0.1, 0.8],
      [1.7, 4.5, 0.1, 0.8],
    ]) {
      clawAt(foot, new Vector3(side * dx, -1.2, FOOT.toe + dy - 0.55), new Vector3(side * ex, -0.5, ey), 1.5, 0.55);
    }
    hip.add(foot);
    breath.add(hip);
    return { hip, foot };
  };
  const legL = leg(-1);
  const legR = leg(1);

  // Wings: a bat's, behind its shoulders, swept back. The flat drawing's wing (its outline, the arm along its top to a
  // claw at the wrist, three fingers fanning down) laid in a plane from its back, curving back a little to the tip.
  const wingShape = (() => {
    const cs = Math.cos(WING.sweep);
    /** The flat drawing's left wing (its grid) to the wing's plane: out from where it joins, and up. */
    const w = (gx: number, gy: number) => new Vector2(((20.6 - gx + WING.off) / cs) * WING.stretch, 37 - gy);
    const s = new Shape();
    const m = (x: number, y: number) => w(x, y);
    s.moveTo(...m(21.6, 33.4).toArray());
    s.bezierCurveTo(...m(18.2, 30.6).toArray(), ...m(13.8, 27.6).toArray(), ...m(9.8, 25.6).toArray());
    s.bezierCurveTo(...m(8.8, 25.1).toArray(), ...m(7.8, 25.7).toArray(), ...m(8, 26.8).toArray());
    s.bezierCurveTo(...m(7.6, 28.6).toArray(), ...m(6.8, 30).toArray(), ...m(5.8, 31.4).toArray());
    s.quadraticCurveTo(...m(9.6, 33).toArray(), ...m(8.8, 36.8).toArray());
    s.quadraticCurveTo(...m(12.6, 37.6).toArray(), ...m(13.8, 40.8).toArray());
    s.quadraticCurveTo(...m(17, 38.6).toArray(), ...m(20.8, 40.6).toArray());
    s.lineTo(0.2, -2.6);
    s.lineTo(0.2, 3.2);
    s.closePath();
    return { s, w };
  })();
  // The wing isn't flat: it bends back along its span and its membrane billows back from the arm, so from every side
  // some of it shows its face (a flat one, seen end-on from behind, would stand up on its back like a blade). Its span
  // is lengthened to make up for the bend, so from the front it still covers the flat wing.
  const tanSweep = Math.tan(WING.sweep);
  const ARM_Y: [number, number][] = [[0, 3.2], [4.25, 3.4], [19.4, 11], [21, 11.2], [24.6, 5.6], [40, 0]];
  const armY = (x: number) => {
    for (let i = 1; i < ARM_Y.length; i++) {
      const [x0, y0] = ARM_Y[i - 1];
      const [x1, y1] = ARM_Y[i];
      if (x <= x1) return y0 + ((y1 - y0) * (Math.max(x, x0) - x0)) / (x1 - x0);
    }
    return 0;
  };
  /** A point of the flat wing's plane (out from where it joins, up) on the bent wing. */
  const onWing = (side: number, v: Vector2) => {
    const d = Math.max(0, armY(v.x) - v.y);
    const billow = 0.25 * d + 0.03 * d * d;
    const u = v.x + billow * tanSweep;
    const x = (1 - Math.sqrt(Math.max(0, 1 - 4 * WING.bow * tanSweep * u))) / (2 * WING.bow * tanSweep);
    return new Vector3(side * x, v.y, -WING.bow * x * x - billow);
  };
  const wing = (side: -1 | 1) => {
    const root = new Group();
    root.position.set(side * WING.x, WING.y - B, WING.z);
    const tilt = new Group();
    root.add(tilt);
    const sweep = new Group();
    sweep.rotation.y = side * WING.sweep;
    tilt.add(sweep);
    const lift = new Group();
    sweep.add(lift);
    const to3 = (v: Vector2) => onWing(side, v);
    // The membrane (finely divided, so it can bend), paler along the arm and deeper toward its scalloped edge.
    const flat = new ShapeGeometry(wingShape.s, 20);
    flat.deleteAttribute('normal');
    flat.deleteAttribute('uv');
    const geo = mergeVertices(new TessellateModifier(1.1, 10).modify(flat));
    const p = geo.attributes.position;
    const colors: number[] = [];
    const at = new Vector2();
    for (let i = 0; i < p.count; i++) {
      at.set(p.getX(i), p.getY(i));
      const c = colorOf('#e2b9f4', '#a06ad8', (10.5 - at.y) / 14 + (at.x < 6 ? (6 - at.x) / 20 : 0));
      colors.push(c.r, c.g, c.b);
      const q = to3(at);
      p.setXYZ(i, q.x, q.y, q.z);
    }
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    lift.add(new Mesh(geo, wingSkin));
    // The arm along its top, from its back to the wrist.
    const armCurve = new CubicBezierCurve(wingShape.w(21.2, 33.6), wingShape.w(17.6, 30.8), wingShape.w(13.6, 28), wingShape.w(9.4, 26));
    const armPts = [new Vector2(0.3, 2.6), ...armCurve.getPoints(10)].map(to3);
    lift.add(new Mesh(taperedTube(new CatmullRomCurve3(armPts), 24, 0.85, (u) => 1 - 0.45 * u), scales));
    // Three fingers fanning from the knuckle down to the scallops.
    const knuckle = wingShape.w(12.4, 27.8);
    for (const [cx, cy, ex, ey] of [
      [9, 29.2, 6.2, 31.2],
      [10.4, 32, 9, 36.4],
      [13, 34, 13.8, 40.2],
    ]) {
      const q = new QuadraticBezierCurve(knuckle, wingShape.w(cx, cy), wingShape.w(ex, ey));
      lift.add(new Mesh(taperedTube(new CatmullRomCurve3(q.getPoints(8).map(to3)), 16, 0.36, (u) => 1 - 0.55 * u), finger));
    }
    // The claw at its wrist, hooking up and out.
    const wrist = to3(wingShape.w(10.4, 25.6));
    clawAt(lift, wrist, to3(wingShape.w(7.4, 23.4)).sub(wrist), 2.3, 0.5);
    breath.add(root);
    return { root, tilt, sweep, lift };
  };
  const wingL = wing(-1);
  const wingR = wing(1);

  // The tail: a skinned tube, so it bends as one. From behind its body out along the ground and curling up to the
  // spade, as the flat drawing's; napping, wrapped round its side to the front.
  const tail = tailRig(scales, crest, crestDeep);
  breath.add(tail.mesh);

  // The head: wide and round, fuller low in the cheeks; its middle is where it turns about the neck.
  const neck = new Group();
  neck.position.set(0, NECK.y, NECK.z);
  neck.rotation.order = 'YXZ';
  const head = new Group();
  const headGeo = new SphereGeometry(1, 72, 52);
  headGeo.rotateY(-Math.PI / 2);
  {
    const p = headGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const low = Math.max(0, -y);
      p.setXYZ(i, x * HEAD.x * (1 + 0.05 * low), y * (y > 0 ? HEAD.up : HEAD.down), z * HEAD.z * (1 + 0.03 * low));
    }
    smoothSeams(headGeo);
  }
  const skull = new Mesh(headGeo, scales);
  head.add(skull);
  /** How far forward the head's surface is at (x, y) from its middle. */
  const headZ = (x: number, y: number) => {
    const low = Math.max(0, -y / HEAD.down);
    const u = (x / (HEAD.x * (1 + 0.05 * low))) ** 2 + (y / (y > 0 ? HEAD.up : HEAD.down)) ** 2;
    return HEAD.z * (1 + 0.03 * low) * Math.sqrt(Math.max(0, 1 - u));
  };
  // The face is pressed on from the front, a touch smaller and higher than the flat face (it is nearer the camera).
  const FACE_Z = 15.5;
  const k = near(FACE_Z);
  const faceY = (gy: number) => seenY(61.6 - gy, FACE_Z) - HEAD.y;
  // Its snout, paler, standing out from the face; its nostrils stand out from the snout.
  const SNOUT = { y: faceY(29), z: 11.7, r: [7.6 * k, 4.6 * k, 4.15] as const };
  const snoutMesh = ball(snout, 0, SNOUT.y, SNOUT.z, ...SNOUT.r);
  head.add(snoutMesh);
  const onSnout = (gx: number, gy: number) => {
    const x = (gx - 32) * k;
    const y = faceY(gy) - SNOUT.y;
    const u = (x / SNOUT.r[0]) ** 2 + (y / SNOUT.r[1]) ** 2;
    const z = SNOUT.r[2] * Math.sqrt(Math.max(0, 1 - u));
    const at = new Vector3(x, SNOUT.y + y, SNOUT.z + z);
    const n = new Vector3(x / SNOUT.r[0] ** 2, y / SNOUT.r[1] ** 2, z / SNOUT.r[2] ** 2).normalize();
    return { at, n };
  };
  const nostrils = [-1, 1].map((side) => {
    const { at, n } = onSnout(32 + side * 2.5, 27.3);
    const g = new Group();
    g.position.copy(at);
    g.quaternion.setFromUnitVectors(Z_AXIS, n);
    g.rotateZ(side * rad(20));
    g.add(ball(snout, 0, 0, 0.05, 1.3, 0.95, 0.55), ball(nostril, 0, 0, 0.42, 0.8, 0.52, 0.22));
    head.add(g);
    return { at, n };
  });
  // Horns: golden, curving up and out from the top of its head, two ridges round each.
  const hornColor = (u: number) => {
    const ridge = Math.max(Math.exp(-(((u - 0.4) / 0.035) ** 2)), Math.exp(-(((u - 0.64) / 0.035) ** 2)));
    return colorOf('#f6c04e', '#ffe6a0', smooth(0.5, 1, u)).lerp(new Color(P.hornDeep), 0.75 * ridge);
  };
  for (const side of [-1, 1]) {
    const curve = new QuadraticBezierCurve3(new Vector3(side * 7.6, 10.6, 1.4), new Vector3(side * 11.4, 14.4, 0.6), new Vector3(side * 11.7, 19.7, -1.5));
    const ridges = (u: number) => 1 + 0.09 * Math.exp(-(((u - 0.4) / 0.04) ** 2)) + 0.09 * Math.exp(-(((u - 0.64) / 0.04) ** 2));
    head.add(new Mesh(taperedTube(curve, 40, 3.0, (u) => Math.max(0.04, (1 - u ** 1.35) * ridges(u)), hornColor), horn));
  }
  // The crest: a coral point on top with a smaller one each side, then on down the back of its head.
  spikeAt(head, new Vector3(0, 12.6, 1.2), new Vector3(0, 1, 0.05), 4.6, 2.1, 1.9);
  for (const side of [-1, 1]) spikeAt(head, new Vector3(side * 3.6, 12.3, 0.4), new Vector3(side * 0.18, 1, -0.05), 3, 1.45, 1.3);
  for (const [a, s] of [
    [24, 2.2],
    [47, 2.05],
    [70, 1.85],
    [93, 1.65],
  ]) {
    const t = rad(a);
    const at = new Vector3(0, HEAD.up * Math.cos(t), -HEAD.z * Math.sin(t)).multiplyScalar(0.97);
    spikeAt(head, at, new Vector3(0, Math.cos(t) / HEAD.up, -Math.sin(t) / HEAD.z), s * 1.6, s * 0.62, s);
  }
  // Ear-fins on the sides of its head: three spines holding a webbed frill, swept back a little.
  const FIN_SWEEP = 0.5;
  const finShape = (() => {
    const cs = Math.cos(FIN_SWEEP);
    const w = (gx: number, gy: number) => {
      const u = 17.4 - gx;
      return new Vector2(u > 0 ? u / cs : u, 17 - gy);
    };
    const s = new Shape();
    s.moveTo(...w(19.6, 13.6).toArray());
    s.bezierCurveTo(...w(16.4, 11.6).toArray(), ...w(13.4, 10.6).toArray(), ...w(10.4, 10.4).toArray());
    s.quadraticCurveTo(...w(12, 13.2).toArray(), ...w(8.8, 15.4).toArray());
    s.quadraticCurveTo(...w(12, 16.8).toArray(), ...w(10.4, 19.8).toArray());
    s.quadraticCurveTo(...w(13.8, 20.2).toArray(), ...w(17, 21.4).toArray());
    s.closePath();
    return { s, w };
  })();
  const fin = (side: -1 | 1) => {
    const root = new Group();
    root.position.set(side * 14.4, faceY(17) + 0.2, -1.6);
    root.rotation.y = side * FIN_SWEEP;
    const perk = new Group();
    root.add(perk);
    const geo = new ShapeGeometry(finShape.s, 16);
    const p = geo.attributes.position;
    const colors: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setXYZ(i, side * x, p.getY(i), -0.012 * x * x);
      const c = colorOf('#e4bdf5', '#aa76dd', x / 11);
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    perk.add(new Mesh(geo, wingSkin));
    for (const [x0, y0, x1, y1] of [
      [18.4, 14.6, 10.8, 10.8],
      [17.6, 17.2, 9.6, 15.4],
      [17.2, 19.6, 10.8, 19.6],
    ]) {
      const a = finShape.w(x0, y0);
      const b = finShape.w(x1, y1);
      const pts = [0, 0.5, 1].map((t) => {
        const v = a.clone().lerp(b, t);
        return new Vector3(side * v.x, v.y, -0.012 * v.x * v.x + 0.12);
      });
      perk.add(new Mesh(taperedTube(new CatmullRomCurve3(pts), 10, 0.42, (u) => 1 - 0.6 * u), spine));
    }
    head.add(root);
    return perk;
  };
  const finL = fin(-1);
  const finR = fin(1);
  // The face, pressed onto the head and the snout from the front, as the flat drawing lays it out.
  {
    const at = new Vector3(0, faceY(FACE.y + FACE.h / 2), 12);
    const size = new Vector3(FACE.w * k, FACE.h * k, 26);
    head.add(new Mesh(decalOn(skull, at, size), face));
    head.add(new Mesh(decalOn(snoutMesh, at, size), face));
  }
  // Smoke: a puff from each nostril (a filed note, a huff when cross), a ring blown while it hums, and napping, a
  // little cloud at its nose that swells as it breathes out (the runtime grows and fades it).
  const puffs = [-1, 1].map((side) => {
    const s = new Sprite(new SpriteMaterial({ map: smokeTexture([[8.6, 7.6, 2.4], [5.4, 6.4, 3.2], [3.6, 9.6, 2.2]]), transparent: true, depthWrite: false }));
    s.userData.side = side;
    s.userData.at = nostrils[side < 0 ? 0 : 1].at.clone().add(new Vector3(side * 1.6, 0.2, 1.4));
    s.center.set(side < 0 ? 0.62 : 0.38, 0.5);
    if (side > 0) s.material.map!.repeat.set(-1, 1);
    if (side > 0) s.material.map!.offset.set(1, 0);
    s.visible = false;
    head.add(s);
    return s;
  });
  const ring = new Sprite(new SpriteMaterial({ map: ringTexture(), transparent: true, depthWrite: false }));
  ring.userData.at = new Vector3((37.6 - 32) * k, faceY(31), headZ((37.6 - 32) * k, faceY(31)) + 2.6);
  ring.visible = false;
  head.add(ring);
  const bubble = new Group();
  bubble.position.copy(nostrils[1].at).add(new Vector3(0.4, 0, 0.6));
  const cloud = new Sprite(new SpriteMaterial({ map: smokeTexture([[4.2, 9.2, 2.6], [8.4, 6.6, 3.6], [11, 10.6, 2.6]]), transparent: true, depthWrite: false }));
  cloud.position.set(3, 0.6, 1.5);
  cloud.scale.setScalar(7.5);
  bubble.add(cloud);
  bubble.visible = false;
  head.add(bubble);

  head.position.set(0, HEAD.y - B - NECK.y, 0.5);
  neck.add(head);
  breath.add(neck);

  return { fig, torso, breath, trunk, haunches, neck, head, armL, armR, legL, legR, wingL, wingR, tail, finL, finR, puffs, ring, bubble };
}

/** The radius of the flat drawing's body at a height (up from the ground). */
function bodyR(y: number) {
  const upper = new CubicBezierCurve(new Vector2(0, 33.2), new Vector2(9.6, 33.2), new Vector2(16, 24.4), new Vector2(16, 14.8));
  const lower = new CubicBezierCurve(new Vector2(16, 14.8), new Vector2(16, 7), new Vector2(11, 2.2), new Vector2(0, 2.2));
  const pts = [...lower.getPoints(40), ...upper.getPoints(40)];
  let best = pts[0];
  for (const p of pts) if (Math.abs(p.y - y) < Math.abs(best.y - y)) best = p;
  return best.x;
}

/* ---------------- the tail ---------------- */

const TAIL_N = 12;
/** The tail's middle line sitting (torso units), from inside its body, out along the ground, curling up to the spade. */
const TAIL_SIT = [
  [-1, 5.2, -5.5],
  [3, 4.1, -9.6],
  [8.5, 2.7, -10.6],
  [14.4, 2.2, -7.8],
  [19.2, 2.4, -4],
  [22.5, 4.6, -1.2],
  [23.6, 8.2, 0],
  [23.3, 11.8, 0.3],
].map(([x, y, z]) => new Vector3(x, y - B, z));
/** Napping (the figure's units, before it turns): down from its rump, along its side and round in front of it. */
const TAIL_NAP = [
  [6, 10, -15.5],
  [11.5, 2.4, -13.5],
  [15.6, 2.2, -4.5],
  [14.6, 2.2, 6],
  [9, 2.3, 15],
  [0, 2.4, 22.5],
  [-6.5, 2.6, 24.5],
  [-10.5, 6, 25],
].map(([x, y, z]) => new Vector3(x, y, z));
const tailRadius = (u: number) => 2.9 - 1.8 * u ** 0.7;

function tailRig(mat: Material, coral: Material, coralDeep: Material) {
  const sit = new CatmullRomCurve3(TAIL_SIT);
  const length = sit.getLength();
  const seg = length / TAIL_N;
  const geo = new CylinderGeometry(1, 1, length, 16, TAIL_N * 5, true);
  geo.translate(0, length / 2, 0);
  const p = geo.attributes.position;
  const index: number[] = [];
  const weight: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const r = tailRadius(y / length);
    p.setX(i, p.getX(i) * r);
    p.setZ(i, p.getZ(i) * r);
    const s = Math.min(TAIL_N - 1e-4, Math.max(0, y / seg));
    const b = Math.floor(s);
    const w = s - b;
    index.push(b, b + 1, 0, 0);
    weight.push(1 - w, w, 0, 0);
  }
  geo.setAttribute('skinIndex', new Uint16BufferAttribute(index, 4));
  geo.setAttribute('skinWeight', new Float32BufferAttribute(weight, 4));
  geo.computeVertexNormals();
  const bones: Bone[] = [];
  for (let i = 0; i <= TAIL_N; i++) {
    const b = new Bone();
    if (i) {
      b.position.y = seg;
      bones[i - 1].add(b);
    }
    bones.push(b);
  }
  const mesh = new SkinnedMesh(geo, mat);
  mesh.add(bones[0]);
  mesh.bind(new Skeleton(bones));
  mesh.position.copy(TAIL_SIT[0]);
  mesh.frustumCulled = false;
  // A round end at its root (inside the body) and its tip (in the spade).
  bones[0].add(new Mesh(new SphereGeometry(tailRadius(0) * 0.95, 16, 12), mat));
  const tipBall = new Mesh(new SphereGeometry(tailRadius(1), 12, 8), mat);
  bones[TAIL_N].add(tipBall);

  /** Each bone's turn (from its parent) to lie along a line, and how far apart the bones must be to reach its end. */
  const pose = (pts: Vector3[]) => {
    const curve = new CatmullRomCurve3(pts);
    const len = curve.getLength();
    const at = Array.from({ length: TAIL_N + 1 }, (_, i) => curve.getPointAt(i / TAIL_N));
    const q: Quaternion[] = [];
    let prev = new Quaternion();
    let dir = Y_AXIS.clone();
    for (let i = 0; i < TAIL_N; i++) {
      const d = at[i + 1].clone().sub(at[i]).normalize();
      const world = new Quaternion().setFromUnitVectors(dir, d).multiply(prev);
      q.push(prev.clone().invert().multiply(world));
      prev = world;
      dir = d;
    }
    q.push(new Quaternion());
    return { q, root: pts[0].clone(), stretch: len / length, end: prev };
  };
  const sitPose = pose(TAIL_SIT);
  // The spade, facing the viewer as it sits, the tail coming in between its lobes.
  const spade = new Group();
  bones[TAIL_N].add(spade);
  spade.quaternion.copy(sitPose.end.clone().invert());
  const curl = new Group();
  spade.add(curl);
  {
    const k = 0.9;
    const v = (x: number, y: number) => new Vector2((x - 55.3) * k, (50.4 - y) * k);
    const s = new Shape();
    s.moveTo(...v(55.3, 49.6).toArray());
    s.bezierCurveTo(...v(54.6, 50.8).toArray(), ...v(53.2, 51.4).toArray(), ...v(52.1, 50.8).toArray());
    s.bezierCurveTo(...v(50.9, 50.2).toArray(), ...v(50.7, 48.6).toArray(), ...v(51.5, 47.4).toArray());
    s.bezierCurveTo(...v(52.5, 46).toArray(), ...v(54.6, 45).toArray(), ...v(55.3, 42.4).toArray());
    s.bezierCurveTo(...v(56, 45).toArray(), ...v(58.1, 46).toArray(), ...v(59.1, 47.4).toArray());
    s.bezierCurveTo(...v(59.9, 48.6).toArray(), ...v(59.7, 50.2).toArray(), ...v(58.5, 50.8).toArray());
    s.bezierCurveTo(...v(57.4, 51.4).toArray(), ...v(56, 50.8).toArray(), ...v(55.3, 49.6).toArray());
    const g = new ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.55, bevelSize: 0.42, bevelSegments: 4, curveSegments: 18 });
    g.translate(0, 0, -0.25);
    curl.add(new Mesh(g, coral));
    // Its midrib.
    const rib = new Mesh(new CylinderGeometry(0.16, 0.22, 3.2, 8), coralDeep);
    rib.position.set(0, 3.7, 0.86);
    curl.add(rib);
  }
  return { mesh, bones, seg, pose, sitPose, spade, curl };
}

/* ---------------- its life ---------------- */

// Its wings' own motions (life.css): a double beat now and then, a flap (a jump, a hop, the dance, a flick), a softer
// one (humming, walking), and spread wide as it stretches awake. Degrees the tip lifts; and how far it folds back.
const WING_IDLE: Key[] = [[0, 0], [0.84, 0], [0.88, 14], [0.915, -5], [0.95, 14], [1, 0]];
const WING_STRETCH: Key[] = [[0, 0], [0.35, -26], [0.65, -26], [1, 0]];
// Its tail (degrees, the flat drawing's: - lifts the tip): swaying at rest, swished in a jump, lashed when cross.
const TAIL_SWISH: Key[] = [[0, 0], [0.3, -12], [0.65, 6], [1, 0]];
const TAIL_LASH: Key[] = [[0, 0], [0.06, -12], [0.115, 3], [0.17, -12], [0.24, 0], [1, 0]];
// Smoke from its nostrils: a puff when a note is filed, and at every huff when cross (in time with the shared huff).
const PUFF_SHOW: Key[] = [[0, 0], [0.25, 0.95], [1, 0]];
const HUFF_SHOW: Key[] = [[0, 0], [0.57, 0], [0.62, 1], [0.7, 0.9], [0.9, 0], [1, 0]];
const HUFF_GO: Key[] = [[0, 0], [0.57, 0], [0.62, 0.45], [0.9, 1], [1, 1]];
// A smoke ring while it hums: rising, growing and fading (dr-ring; CSS eases each step between keyframes).
const RING_SHOW: Key[] = [[0, 0], [0.2, 0.95], [1, 0]];

export const model: ModelFactory = ({ anisotropy }) => {
  const faceArt = canvasTexture(FACE, anisotropy);
  const bellyArt = canvasTexture(BELLY, anisotropy);
  drawBelly(bellyArt.ctx);
  bellyArt.texture.needsUpdate = true;
  const d = buildDragon(faceArt.texture, bellyArt.texture);
  const gaze = new Euler();
  const turn = new Quaternion();
  const turn2 = new Quaternion();
  const turn3 = new Quaternion();
  const sway = new Quaternion();
  const e = new Euler();
  // The nap's tail, in the torso's units as it lies (worked out once from the nap's tip of the torso).
  const napTorso = new Matrix4().compose(new Vector3(0, B + NAP.lift, -NAP.back), new Quaternion().setFromAxisAngle(X_AXIS, NAP.pitch), new Vector3(1, 1, 1)).invert();
  const napPts = TAIL_NAP.map((v) => v.clone().applyMatrix4(napTorso));
  const napPose = d.tail.pose([TAIL_SIT[0], ...napPts]);
  // Its spade faces the viewer as it sits and as it naps (turned back from the nap's tip and turn).
  const spadeSit = d.tail.spade.quaternion.clone();
  const spadeNap = napPose.end
    .clone()
    .invert()
    .multiply(new Quaternion().setFromAxisAngle(X_AXIS, -NAP.pitch))
    .multiply(new Quaternion().setFromAxisAngle(Y_AXIS, -NAP_TURN - 0.25));
  // Poses its wings ease between (degrees the tips lift).
  const W = { lift: 0, walk: 0 };

  const model: Model = {
    root: d.fig,
    bubble: d.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [17 + i * 4.2, 54 + i * 5, 4]), size: [1.6, 1.8, 2].map((w) => w * 2.4), nap: [-14, -26, 14] },
      notes: { at: [0, 1].map((i) => [21.4 + i * 4.8, 50.5 + i * 5.6, 4]), size: [3.4, 3].map((w) => w * 1.9) },
      shadow: { w: 40, d: 8, z: 1.5, napGrow: [0.45, 0.9], napZ: 2 },
      turn: { walk: 0.95, nap: NAP_TURN, yaw: 0.36, pitch: 0.2 },
    },
    drawFace(f: Face) {
      drawFace(faceArt.ctx, f);
      faceArt.texture.needsUpdate = true;
    },
    apply(f) {
      const { t, motion, lie, on } = f;
      // The torso rises to stand, sways, leans into a walk, and tips forward to lie down.
      const rise = f.rise * STAND;
      const up = clamp01(rise / STAND);
      const seated = 1 - up;
      d.torso.position.set(f.shake, B + rise + lie * NAP.lift, -lie * NAP.back);
      d.torso.rotation.set(f.forward * up + lie * NAP.pitch, 0, -rad(f.sway));
      d.breath.scale.set(f.bx, f.by, f.bx);

      // The head: toward the pointer, tipped to wonder or to nod off; lying down, the torso's tip undone and the head
      // turned back toward the viewer, its chin resting on its paws.
      gaze.set(f.pitch, f.yaw, f.roll - rad(f.headRoll) + lie * 0.12, 'YXZ');
      d.neck.quaternion
        .setFromAxisAngle(X_AXIS, -lie * NAP.pitch)
        .multiply(turn.setFromAxisAngle(Y_AXIS, -lie * NAP_TURN * 0.85))
        .multiply(turn2.setFromAxisAngle(X_AXIS, lie * 0.1))
        .multiply(turn3.setFromEuler(gaze));
      d.neck.position.set(0, NECK.y - lie * 3, NECK.z + lie * 10);
      d.head.scale.setScalar(1 - 0.1 * lie);
      // Ear-fins: lifting as it perks up, drooping asleep, a flick now and then.
      d.finL.rotation.z = -rad(f.perk * 12 + f.flickL);
      d.finR.rotation.z = rad(f.perk * 12 + f.flickR);

      // Arms: resting, folded when cross, raised to wave (the palm turning out), both swinging as it walks, lying
      // forward under its chin to nap.
      const raised = clamp01(f.raiseL / 100);
      const raisedR = clamp01(f.raiseR / 100);
      ([
        [d.armL, ARM_L, CROSS_L, -1, raised, f.raiseL, f.swing],
        [d.armR, ARM_R, CROSS_R, 1, raisedR, -f.raiseR, -f.swing],
      ] as const).forEach(([a, pose, cross, side, lifted, raise, swing]) => {
        const sh = a.shoulder.rotation;
        sh.x = lerp(lerp(lerp(pose.rest.x, cross.shoulder.x, f.crossed), -0.15, lifted) + swing * up, pose.nap.x, lie);
        sh.z = lerp(lerp(pose.rest.z, cross.shoulder.z, f.crossed) - rad(raise), pose.nap.z, lie);
        a.elbow.rotation.x = lerp(cross.elbow.x * f.crossed, 0, lie);
        a.elbow.rotation.z = lerp(cross.elbow.z * f.crossed - side * 0.45 * lifted, 0, lie);
        a.twist.rotation.y = side * (Math.PI / 2) * lifted;
        a.twist.scale.y = 1 + 0.3 * f.crossed * (1 - lie);
        a.pads.visible = lifted > 0.15;
      });
      d.armL.shoulder.position.z = 4 + f.crossed * 1.6;
      d.armR.shoulder.position.z = 4 + f.crossed * 2.4;

      // Legs: forward while it sits, down to stand, striding, kicking in the dance, stamping when cross, folded under
      // it to nap.
      [d.legL, d.legR].forEach((leg, i) => {
        const side = i ? 1 : -1;
        const kick = i ? f.kickR : f.kickL;
        const stamp = i === 0 ? f.stomp * seated : 0;
        const hip = leg.hip;
        hip.rotation.x = lerp((-Math.PI / 2 - 0.14) * seated + f.stride[i] * up - f.tuck * 0.1 * seated - stamp * 0.3, NAP_LEG.x, lie);
        hip.rotation.y = lerp(side * SPLAY * seated, side * NAP_LEG.y, lie);
        hip.rotation.z = -rad(kick) * up;
        hip.position.y = HIP.y - B + f.step[i] * up + Math.abs(kick) * (2.5 / 16) * up + stamp * 2.2 + f.tuck * 1.3 * seated;
        // The foot turns back to face the viewer as it sits (undoing the leg's turn out).
        leg.foot.rotation.z = -hip.rotation.y * seated * (1 - lie);
      });
      // Its haunches settle as it stands up from them.
      d.haunches.forEach((h, i) => {
        h.scale.set(6.2 - up * 1.6, 5.9 - up * 1.4, 7 - up * 2);
        h.position.x = (i ? 1 : -1) * (10.6 - up * 2.4);
      });

      // Wings: spread a little standing, wide in a jump or the dance, raised stiff when cross, folded close dozing on
      // its feet, beating now and then; folded flat on its back to nap.
      const happy = f.jump >= 0 || f.dance >= 0;
      const target = happy ? -18 : f.angry ? 16 : f.asleep && on('is-standing') ? 12 : on('is-standing') ? -10 : 0;
      W.lift = approach(W.lift, target, f.dt, 0.1);
      let lift = W.lift;
      let fold = 0;
      const beat = (period: number, amount: number, times: number, age: number) => {
        if (!motion || age < 0 || age > period * times) return 0;
        return amount * (0.5 - 0.5 * Math.cos(((age % period) / period) * Math.PI * 2));
      };
      let flap = 0;
      if (motion && !f.asleep) {
        if (f.jump >= 0) flap = beat(0.26, 1, 3, f.age('is-happy'));
        else if (f.hop >= 0) flap = beat(0.28, 1, 2, f.age('is-hop'));
        else if (f.dance >= 0) flap = beat(0.4, 1, 8, f.age('is-dance'));
        else if (f.walking) flap = 0.4 * beat(on('is-hurry') ? 0.34 : 0.6, 1, Infinity, t);
        else if (f.hum >= 0) flap = 0.4 * beat(1.4, 1, 2, f.age('is-hum'));
        else lift += keys(WING_IDLE, (t % 7.2) / 7.2, IN_OUT);
        if (f.stretch >= 0) lift += keys(WING_STRETCH, f.stretch, OUT);
      }
      const flick = [f.age('is-twitch-left'), f.age('is-twitch-right')].map((a) => (motion && a >= 0 && a < 0.24 ? 0.5 - 0.5 * Math.cos((a / 0.24) * Math.PI * 2) : 0));
      fold += flap * 0.4 + Math.min(0, lift) * 0.012;
      lift += flap * 24;
      [d.wingL, d.wingR].forEach((w, i) => {
        const side = i ? 1 : -1;
        const l = lift + flick[i] * 22;
        w.lift.rotation.z = side * rad(lerp(l, -98, lie));
        w.sweep.rotation.y = side * lerp(WING.sweep + fold + flick[i] * 0.3 + (f.angry ? -0.12 : 0), 0.12, lie);
        w.tilt.rotation.x = lie * 0.12;
        // Folded, it lies flat against its back (its bend pressed out).
        w.lift.scale.set(1 - 0.3 * lie, 1 - 0.4 * lie, 1 - 0.8 * lie);
        w.root.position.set(side * lerp(WING.x, 5.6, lie), WING.y - B, lerp(WING.z, -10.6, lie));
      });

      // The tail: swaying at rest and as it walks, swished in a jump, lashed when cross; curled round to nap, the
      // spade twitching in a dream.
      let swing = motion ? -5 * (0.5 - 0.5 * Math.cos(((t % 5.6) / 5.6) * Math.PI * 2)) : 0;
      let side = 0;
      if (f.walking) {
        const c = (t % (on('is-hurry') ? 0.34 : 0.6)) / (on('is-hurry') ? 0.34 : 0.6);
        side = -1 + 5 * (0.5 - 0.5 * Math.cos(c * Math.PI * 2));
        swing = 0;
      } else if (f.dance >= 0) side = -1 + 5 * (0.5 - 0.5 * Math.cos(((f.age('is-dance') % 0.8) / 0.8) * Math.PI * 2));
      if (f.jump >= 0) swing += keys(TAIL_SWISH, f.age('is-happy') / 0.78, IN_OUT);
      if (f.angry && motion) swing += keys(TAIL_LASH, (f.age('is-angry') % 3.2) / 3.2, IN_OUT);
      const tb = d.tail.bones;
      for (let i = 0; i < tb.length; i++) tb[i].quaternion.slerpQuaternions(d.tail.sitPose.q[i], napPose.q[i], lie);
      W.walk = approach(W.walk, f.walking || f.carried ? 1 : 0, f.dt, 0.15);
      sway.setFromEuler(e.set(0, (rad(side * 1.6) + up * (0.5 + 0.8 * W.walk)) * (1 - lie), (-rad(swing) * 0.9 - up * 0.3) * (1 - lie)));
      tb[0].quaternion.premultiply(sway);
      const stretch = lerp(1, napPose.stretch, lie);
      for (let i = 1; i < tb.length; i++) tb[i].position.y = d.tail.seg * stretch;
      const tip = motion ? -10 * (0.5 - 0.5 * Math.cos(((t % 4.4) / 4.4) * Math.PI * 2)) : 0;
      d.tail.spade.quaternion.slerpQuaternions(spadeSit, spadeNap, smooth(0.4, 1, lie));
      d.tail.curl.rotation.z = -rad(tip * (1 - lie) + f.dream * 2.2);

      // Smoke: two puffs as a note is filed, a huff when cross, a ring when it hums.
      const happyPuff = f.once('is-happy', 0.78);
      const huff = f.angry && motion ? (f.age('is-angry') % 3.2) / 3.2 : -1;
      for (const s of d.puffs) {
        const sideOf = s.userData.side as number;
        let show = 0;
        let go = 0;
        if (happyPuff >= 0) {
          show = keys(PUFF_SHOW, happyPuff, LIN);
          go = OUT(happyPuff);
        } else if (huff >= 0) {
          show = keys(HUFF_SHOW, huff, LIN);
          go = keys(HUFF_GO, huff, OUT);
        }
        s.visible = show > 0.01;
        if (!s.visible) continue;
        const at = s.userData.at as Vector3;
        s.position.set(at.x + sideOf * go * (happyPuff >= 0 ? 6 : 7.5), at.y + go * (happyPuff >= 0 ? 4.5 : -0.6), at.z + go);
        s.scale.setScalar(4.2 * lerp(0.3, 1.45, go));
        (s.material as SpriteMaterial).opacity = show;
      }
      const ringAge = f.hum >= 0 ? f.age('is-hum') - 0.2 : -1;
      d.ring.visible = ringAge >= 0 && ringAge < 2.8;
      if (d.ring.visible) {
        const p = (ringAge % 1.4) / 1.4;
        const c = OUT(p);
        const at = d.ring.userData.at as Vector3;
        d.ring.position.set(at.x + c * 7, at.y + c * 6, at.z);
        d.ring.scale.setScalar(3.6 * lerp(0.5, 2.2, c));
        (d.ring.material as SpriteMaterial).opacity = keys(RING_SHOW, p, OUT);
      }
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return { rise: r(d.torso.position.y - B), armL: r(d.armL.shoulder.rotation.z), headYaw: r(d.neck.rotation.y), wing: r(W.lift) };
    },
  };
  return model;
};
