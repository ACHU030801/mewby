/**
 * The robot in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * Built here from rounded shapes, with no files, part for part as the flat robot (art.tsx): a rounded steel-blue head
 * and an egg of a torso with a soft metal sheen, blue ear pieces with little lights, an antenna with a red bulb, a glass
 * visor where its face is drawn in light, a chest screen with a red heart that glows, jointed arms with shoulder balls,
 * elbows and blue mitten hands, legs with knees and round feet on blue soles. Its face is the flat face itself: the
 * same paths, drawn into a texture (face3d.ts) on the visor's glass, glowing. Units are the flat drawing's 64-unit
 * grid: x across from its middle, y up from the ground under it, z toward the viewer.
 *
 * It rests standing. Its legs stand on the ground and its body rides above them (bobbing as it walks and dances), as
 * the flat drawing's stance and torso are separate. Napping, it sits down on the ground powered low.
 */
import {
  CanvasTexture,
  CapsuleGeometry,
  Color,
  CubicBezierCurve,
  CylinderGeometry,
  DoubleSide,
  EquirectangularReflectionMapping,
  Euler,
  Float32BufferAttribute,
  BufferGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C } from '../kit';
import { GROUND, ROOM, type Face, type LifeFrame, type Model, type ModelFactory } from '../3d/kit';
import { CHEER, IN_OUT, LIN, OUT, STRETCH, approach, bezier, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { ROBOT } from './art';
import { SCREEN, VISOR, drawScreen, drawVisor, glowCanvas, steamCanvas, studioCanvas } from './face3d';

/* ---------------- where things are, from the flat drawing ---------------- */

const wx = (gx: number) => gx - 32;
const wy = (gy: number) => GROUND - gy;

/** The camera, as the runtime places it (looking at the box's middle from 4° up), to lay the face where it's drawn. */
const CAM_D = (32 + ROOM) / Math.tan(rad(9));
const CAM = new Vector3(0, GROUND - 32 + CAM_D * Math.sin(rad(4)), CAM_D * Math.cos(rad(4)));

/** The torso turns about its hips (--life-torso-origin 32 48); napping, it sits down this far. */
const TORSO_Y = wy(48);
const NAP_DROP = 10.4;
/** The head: a rounded box (the flat drawing's rect, 31.2 by 21.6 with round corners), its middle and how deep. */
const HEAD = { y: wy(20.6), z: 0.5, a: 15.6, b: 10.8, c: 11.4, n: 3, m: 2.7 };
/** It turns about the top of its neck (--life-head-origin 32 31). */
const NECK_Y = wy(31) - TORSO_Y;
/** How deep the torso is, for its width. */
const TORSO_DEPTH = 0.76;
/** Each hip (--life-step-left 27 47), and each shoulder (the flat drawing's shoulder ball at 21.5 35.6). */
const HIP = { x: 5, y: wy(47) };
const SHOULDER = { x: 10.5, y: wy(35.6) - TORSO_Y, z: 1 };
/** The arm's parts: shoulder to elbow, elbow to the middle of the mitten. */
const UPPER = 6.2;
const REACH = 7.5;
/** It naps a little turned to its right, so its legs show stretched out before it. */
const NAP_TURN = -0.35;
const DOWN = new Vector3(0, -1, 0);
const Y_AXIS = new Vector3(0, 1, 0);

/** The head's front, how far forward at a point of its face (head-local). */
function headZ(x: number, y: number) {
  const s = Math.abs(x / HEAD.a) ** HEAD.n + Math.abs(y / HEAD.b) ** HEAD.n;
  return s >= 1 ? 0 : HEAD.c * (1 - s ** (HEAD.m / HEAD.n)) ** (1 / HEAD.m);
}

// The flat drawing's torso outline, turned round its middle: from its bottom (y 13.6) up to its shoulders (29.4).
const TORSO_PROFILE = [
  ...new CubicBezierCurve(new Vector2(11, 21.8), new Vector2(11, 16.8), new Vector2(7.4, 13.6), new Vector2(0, 13.6)).getPoints(40).reverse(),
  ...new CubicBezierCurve(new Vector2(0, 29.4), new Vector2(6.8, 29.4), new Vector2(11, 26.8), new Vector2(11, 21.8)).getPoints(40).reverse().slice(1),
];
/** The torso's radius at a height (world). */
function torsoR(y: number) {
  const p = TORSO_PROFILE;
  if (y <= p[0].y || y >= p[p.length - 1].y) return 0;
  for (let i = 1; i < p.length; i++) {
    if (p[i].y >= y) {
      const a = p[i - 1];
      const b = p[i];
      return lerp(a.x, b.x, (y - a.y) / (b.y - a.y || 1));
    }
  }
  return 0;
}
/** The torso's front, how far forward at a point (torso-local). */
const torsoZ = (x: number, y: number) => {
  const r = torsoR(y + TORSO_Y);
  return TORSO_DEPTH * Math.sqrt(Math.max(0, r * r - x * x));
};

/**
 * Where a point of the flat drawing lands on a rounded surface, seen through the runtime's camera: the point on the
 * surface (lifted off it a little) that the camera sees where the flat drawing has it. In the frame at `origin`.
 */
function onto(gx: number, gy: number, origin: Vector3, zOf: (x: number, y: number) => number, lift: number) {
  const X = wx(gx);
  const Y = wy(gy);
  let x = X;
  let y = Y;
  let z = origin.z + zOf(X - origin.x, Y - origin.y) + lift;
  for (let i = 0; i < 6; i++) {
    const t = 1 - z / CAM.z;
    x = CAM.x + t * (X - CAM.x);
    y = CAM.y + t * (Y - CAM.y);
    z = origin.z + zOf(x - origin.x, y - origin.y) + lift;
  }
  return new Vector3(x - origin.x, y - origin.y, z - origin.z);
}

/** A sheet laid over a surface, covering a part of the flat drawing (its texture's area), a few cells per unit. */
function sheet(area: { x: number; y: number; w: number; h: number }, perUnit: number, place: (gx: number, gy: number) => Vector3) {
  const cols = Math.ceil(area.w * perUnit);
  const rows = Math.ceil(area.h * perUnit);
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const p = place(area.x + (area.w * i) / cols, area.y + (area.h * j) / rows);
      pos.push(p.x, p.y, p.z);
      uv.push(i / cols, 1 - j / rows);
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i;
      const c = a + cols + 1;
      index.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** How far inside a rounded rectangle a point is (negative inside), for the glass standing out of its groove. */
function inside(gx: number, gy: number, cx: number, cy: number, hw: number, hh: number, r: number) {
  const qx = Math.abs(gx - cx) - (hw - r);
  const qy = Math.abs(gy - cy) - (hh - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
/** The visor: its groove a touch out of the head, the glass out of the groove and domed a little. */
const visorLift = (gx: number, gy: number) => {
  const groove = inside(gx, gy, 32, 20.9, 13, 8.1, 7.4);
  const glass = inside(gx, gy, 32, 20.9, 12.2, 7.3, 6.6);
  return 0.06 + 0.16 * smooth(0.2, -0.25, groove) + 0.18 * smooth(0.1, -0.45, glass) + 0.4 * smooth(-0.3, -6, glass);
};
const screenLift = (gx: number, gy: number) => {
  const groove = inside(gx, gy, 32, 37.05, 6.4, 3.55, 2.4);
  const glass = inside(gx, gy, 32, 37.05, 5.7, 2.85, 1.9);
  return 0.06 + 0.14 * smooth(0.2, -0.2, groove) + 0.1 * smooth(0.1, -0.35, glass) + 0.12 * smooth(-0.2, -2.6, glass);
};

/**
 * A rounded box as a superquadric (a sphere pushed out toward a box): half sizes a, b, c; n how square it is across
 * (x, y), m how flat its front and back. Normals worked out exactly, so it is smooth all round.
 */
function rounded(a: number, b: number, c: number, n: number, m: number, w = 48, h = 36) {
  const g = new SphereGeometry(1, w, h);
  const p = g.attributes.position;
  const nr = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const dx = p.getX(i);
    const dy = p.getY(i);
    const dz = p.getZ(i);
    const k = ((Math.abs(dx / a) ** n + Math.abs(dy / b) ** n) ** (m / n) + Math.abs(dz / c) ** m) ** (-1 / m);
    const x = dx * k;
    const y = dy * k;
    const z = dz * k;
    p.setXYZ(i, x, y, z);
    const X = Math.abs(x / a);
    const Y = Math.abs(y / b);
    const s = X ** n + Y ** n;
    const q = s > 1e-9 ? s ** (m / n - 1) : 0;
    const gx = (Math.sign(x) * q * X ** (n - 1)) / a;
    const gy = (Math.sign(y) * q * Y ** (n - 1)) / b;
    const gz = (Math.sign(z) * Math.abs(z / c) ** (m - 1)) / c;
    const l = Math.hypot(gx, gy, gz) || 1;
    nr.setXYZ(i, gx / l, gy / l, gz / l);
  }
  return g;
}
/** Where a superquadric's front is, at (x, y) across it. */
function roundedZ(a: number, b: number, c: number, n: number, m: number, x: number, y: number) {
  const s = Math.abs(x / a) ** n + Math.abs(y / b) ** n;
  return s >= 1 ? 0 : c * (1 - s ** (m / n)) ** (1 / m);
}

/** The flat drawing's heart (art.tsx HEART), about its middle (32 37.1), y up. */
function heartShape() {
  const s = new Shape();
  s.moveTo(0, -2);
  s.bezierCurveTo(-0.28, -2, -2.4, -0.6, -2.4, 0.9);
  s.bezierCurveTo(-2.4, 1.74, -1.75, 2.3, -1.1, 2.3);
  s.bezierCurveTo(-0.64, 2.3, -0.26, 2.12, 0, 1.74);
  s.bezierCurveTo(0.28, 2.12, 0.66, 2.3, 1.1, 2.3);
  s.bezierCurveTo(1.75, 2.3, 2.4, 1.74, 2.4, 0.9);
  s.bezierCurveTo(2.4, -0.6, 0.28, -2, 0, -2);
  return s;
}
/** The heart, puffed up like a pillow: rings of its outline drawn in toward its middle, each a little higher. */
function puffyHeart(depth: number) {
  const outline = heartShape().getSpacedPoints(96).slice(0, -1);
  const n = outline.length;
  const mid = new Vector2(0, 0.45);
  const rings = 10;
  const pos: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const k = 1 - (j / rings) * 0.98;
    const z = depth * Math.sqrt(1 - k * k);
    for (const p of outline) pos.push(mid.x + (p.x - mid.x) * k, mid.y + (p.y - mid.y) * k, z);
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * n + i;
      const b = j * n + ((i + 1) % n);
      index.push(a, b, a + n, b, b + n, a + n);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  // Facing the viewer whichever way round its outline runs.
  if (g.attributes.normal.getZ(rings * n) < 0) {
    for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
    g.setIndex(index);
    g.computeVertexNormals();
  }
  return g;
}

/* ---------------- its life's own keyframes, from its life.css ---------------- */

const CSS_EASE_OUT = bezier(0, 0, 0.58, 1);
// The antenna wobbling where an ear would flick (rb-antenna-left; the right one mirrors it), in the flat's degrees.
const ANTENNA_WOBBLE: Key[] = [[0, 0], [0.25, -13], [0.55, 8], [0.8, -3], [1, 0]];
// Its ear light blinking on that side (rb-ear-blink), its bulb glowing (rb-glow) and flashing when cross (rb-alarm).
const EAR_BLINK: Key[] = [[0, 0], [0.2, 1], [0.6, 1], [1, 0]];
const BULB_GLOW: Key[] = [[0, 0], [0.2, 0.6], [0.6, 0.6], [1, 0]];
const ALARM: Key[] = [[0, 0], [0.48, 0], [0.58, 0.7], [0.68, 0.7], [0.8, 0], [1, 0]];
// Its heart beating twice for a filed note (rb-heart); the standby light's slow blink as it naps (rb-standby).
const HEART_BEAT: Key[] = [[0, 1], [0.15, 1.35], [0.35, 1], [0.55, 1.35], [0.75, 1], [1, 1]];
const STANDBY: Key[] = [[0, 0.1], [0.15, 0.1], [0.45, 1], [0.6, 1], [0.85, 0.1], [1, 0.1]];
// Steam huffed from its ear pieces with the cross huff (rb-steam-left).
const STEAM_SHOW: Key[] = [[0, 0], [0.54, 0], [0.62, 0.95], [0.86, 0], [1, 0]];
// The forearm bending up as it waves (rb-wave-fore), and both over in the jump (rb-cheer-fore-left).
const WAVE_FORE: Key[] = [[0, 0], [0.16, 30], [0.28, 50], [0.4, 18], [0.52, 50], [0.64, 18], [0.8, 32], [1, 0]];
const CHEER_FORE: Key[] = [[0, 0], [0.3, 28], [0.72, 28], [1, 0]];
// The robot dance: arms out, rising and dipping in turn on the beat, both up for the ta-da (rb-dance-arm-left/right),
// the forearms ticking up and down in turn (rb-dance-fore-left/right). Raised outward is positive on either side.
const DOWN_BEATS = [0.125, 0.375, 0.625];
const UP_BEATS = [0.25, 0.5, 0.75];
const danceTrack = (start: number, a: number, b: number, end: number): Key[] =>
  [[0, 0], [0.08, start], ...DOWN_BEATS.map((at) => [at, a] as Key), ...UP_BEATS.map((at) => [at, b] as Key), [0.82, end], [0.94, end], [1, 0]].sort(
    (p, q) => (p as Key)[0] - (q as Key)[0],
  ) as Key[];
const DANCE_ARM_L = danceTrack(80, 98, 68, 110);
const DANCE_ARM_R = danceTrack(80, 68, 98, 110);
const DANCE_FORE_L = danceTrack(40, 85, -10, 15);
const DANCE_FORE_R = danceTrack(40, -10, 85, 15);

/* ---------------- the model ---------------- */

interface ArmPose {
  shoulder: Quaternion;
  elbow: Quaternion;
  /** How far the upper arm reaches, for its length; and from the elbow to the mitten's middle. */
  upper: number;
  reach: number;
}

function buildRobot(env: { visor: CanvasTexture; visorGlow: CanvasTexture; screen: CanvasTexture; screenGlow: CanvasTexture }) {
  const unit = new SphereGeometry(1, 36, 24);
  const rod = new CylinderGeometry(1, 1, 1, 24, 1, true);
  const studio = new CanvasTexture(studioCanvas());
  studio.mapping = EquirectangularReflectionMapping;
  studio.colorSpace = SRGBColorSpace;

  // Brushed steel-blue plates with a soft sheen, darker joints, glossy cobalt hands, ears and soles.
  const metal = new MeshPhysicalMaterial({
    color: '#b8c4d8',
    metalness: 0.85,
    roughness: 0.32,
    clearcoat: 0.6,
    clearcoatRoughness: 0.16,
    envMap: studio,
    envMapIntensity: 1,
  });
  const joint = new MeshPhysicalMaterial({ color: '#6b7ba0', metalness: 0.85, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.3, envMap: studio, envMapIntensity: 0.7 });
  const cobalt = new MeshPhysicalMaterial({ color: '#3f74ee', metalness: 0.1, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.14, envMap: studio, envMapIntensity: 0.35 });
  const groove = new MeshPhysicalMaterial({ color: ROBOT.groove, metalness: 0.4, roughness: 0.35, envMap: studio, envMapIntensity: 0.6 });
  const palmMat = new MeshStandardMaterial({ color: ROBOT.cobaltLight, roughness: 0.4 });
  const socketMat = new MeshPhysicalMaterial({ color: ROBOT.jointDeep, metalness: 0.6, roughness: 0.4, clearcoat: 0.4, envMap: studio, envMapIntensity: 0.5 });
  const bulbMat = new MeshPhysicalMaterial({
    color: C.tomato,
    emissive: C.tomato,
    emissiveIntensity: 0.3,
    roughness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMap: studio,
    envMapIntensity: 0.5,
  });
  const heartMat = new MeshPhysicalMaterial({ color: C.tomato, emissive: C.tomato, emissiveIntensity: 0.3, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.15 });
  const earLight = [-1, 1].map(() => new MeshStandardMaterial({ color: ROBOT.cobaltLight, emissive: ROBOT.cobaltLight, emissiveIntensity: 0.55, roughness: 0.3 }));
  const glass = (map: CanvasTexture, glow: CanvasTexture) =>
    new MeshPhysicalMaterial({
      map,
      emissiveMap: glow,
      emissive: '#ffffff',
      emissiveIntensity: 0.85,
      roughness: 0.55,
      metalness: 0,
      specularIntensity: 0.25,
      clearcoat: 0.85,
      clearcoatRoughness: 0.28,
      envMap: studio,
      envMapIntensity: 0.35,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  const visorMat = glass(env.visor, env.visorGlow);
  const screenMat = glass(env.screen, env.screenGlow);
  screenMat.clearcoatRoughness = 0.32;
  const sprite = (canvas: HTMLCanvasElement) => {
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    const s = new Sprite(new SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    s.visible = false;
    return s;
  };

  const ball = (mat: Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) => {
    const m = new Mesh(unit, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  };

  // The figure: legs standing on the ground, and the torso riding over them from its hips.
  const fig = new Group();
  const torso = new Group();
  torso.position.y = TORSO_Y;
  fig.add(torso);
  const breath = new Group();
  torso.add(breath);
  const torsoOrigin = new Vector3(0, TORSO_Y, 0);

  // Its hips under the body, then the body: the flat drawing's rounded torso turned round its middle.
  const hips = new Mesh(rounded(7.2, 3.2, 5.4, 2.6, 2.6), joint);
  hips.position.y = wy(47.2) - TORSO_Y;
  breath.add(hips);
  const trunk = new Mesh(
    new LatheGeometry(
      TORSO_PROFILE.map((p, i, all) => new Vector2(i === 0 || i === all.length - 1 ? 0.01 : p.x, p.y)),
      64,
    ),
    metal,
  );
  trunk.position.y = -TORSO_Y;
  trunk.scale.z = TORSO_DEPTH;
  breath.add(trunk);
  // A neck with two grooves (mostly under its head; seen as it nods).
  const neckGeo = new LatheGeometry(
    [
      [0.01, 27.6],
      [3.2, 27.6],
      [3.4, 28.1],
      [3.0, 28.8],
      [3.4, 29.5],
      [3.4, 29.7],
      [3.0, 30.2],
      [3.4, 30.8],
      [3.4, 31.6],
      [3.0, 32.2],
      [0.01, 32.2],
    ].map(([r, y]) => new Vector2(r, y - TORSO_Y)),
    32,
  );
  const neckMesh = new Mesh(neckGeo, joint);
  neckMesh.scale.z = 0.9;
  breath.add(neckMesh);

  // The chest screen, laid on the torso's front where the flat drawing has it, its heart standing out of the glass.
  breath.add(new Mesh(sheet(SCREEN, 4, (gx, gy) => onto(gx, gy, torsoOrigin, torsoZ, screenLift(gx, gy))), screenMat));
  const haloTex = new CanvasTexture(glowCanvas([[0, 'rgb(232 96 63 / 0.75)'], [1, 'rgb(232 96 63 / 0)']]));
  haloTex.colorSpace = SRGBColorSpace;
  const heartHaloMat = new MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const halo = new Mesh(
    sheet({ x: 28.6, y: 33.7, w: 6.8, h: 6.8 }, 3, (gx, gy) => onto(gx, gy, torsoOrigin, torsoZ, screenLift(gx, gy) + 0.04)),
    heartHaloMat,
  );
  halo.renderOrder = 1;
  breath.add(halo);
  const heart = new Mesh(puffyHeart(1.1), heartMat);
  {
    const at = onto(32, 37.1, torsoOrigin, torsoZ, screenLift(32, 37.1) - 0.1);
    const dx = onto(32.6, 37.1, torsoOrigin, torsoZ, 0).sub(onto(31.4, 37.1, torsoOrigin, torsoZ, 0));
    const dy = onto(32, 36.5, torsoOrigin, torsoZ, 0).sub(onto(32, 37.7, torsoOrigin, torsoZ, 0));
    const normal = dx.cross(dy).normalize();
    heart.position.copy(at);
    heart.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), normal);
    heart.userData.scale = 1 - at.z / CAM.z;
    heart.scale.setScalar(heart.userData.scale);
  }
  breath.add(heart);

  // Its back: a raised hatch with three vents, seen as it walks by and twirls.
  {
    const hatchY = 21.6 - TORSO_Y;
    const hatch = new Mesh(rounded(6, 5, 3, 3, 2.2), joint);
    hatch.position.set(0, hatchY, -6.7);
    breath.add(hatch);
    const vent = new CapsuleGeometry(0.42, 3.6, 4, 10);
    for (const dy of [1.6, 0, -1.6]) {
      const v = new Mesh(vent, groove);
      v.rotation.z = Math.PI / 2;
      v.position.set(0, hatchY + dy, -6.7 - roundedZ(6, 5, 3, 3, 2.2, 0, dy) + 0.15);
      breath.add(v);
    }
  }

  // Arms: a shoulder ball, the upper arm, an elbow, a forearm and a mitten hand; the shoulder swings, the elbow bends.
  const upperGeo = new CapsuleGeometry(1.75, 2.9, 6, 18);
  // The open palm's three finger grooves (art.tsx FINGERS), toward the fingertips on its front.
  const fingerGeo = mergeGeometries(
    [-1.4, 0, 1.4].map((x) => {
      const g = new CapsuleGeometry(0.2, 0.75, 3, 8);
      g.translate(x, -1.75 + Math.abs(x) * 0.12, roundedZ(3.1, 2.9, 2.6, 2, 2, x, -1.75) - 0.05);
      return g;
    }),
  );
  const fingerMat = new MeshStandardMaterial({ color: ROBOT.cobaltDeep, roughness: 0.5 });
  const arm = (side: -1 | 1) => {
    const shoulder = new Group();
    shoulder.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
    const upper = new Mesh(upperGeo, metal);
    upper.position.y = -3.2;
    shoulder.add(upper);
    const elbow = new Group();
    elbow.position.y = -UPPER;
    shoulder.add(elbow);
    elbow.add(ball(joint, 0, 0, 0, 1.55));
    const foreTop = ball(metal, 0, -1.6, 0, 1.6);
    const fore = new Mesh(rod, metal);
    elbow.add(foreTop, fore);
    const hand = new Group();
    elbow.add(hand);
    // The mitten: round, its thumb toward the body; opened (to wave, cheer, dance) the thumb stands out and its palm
    // shows a paler pad.
    hand.add(ball(cobalt, 0, 0, 0, 3.1, 2.9, 2.6));
    const thumb = ball(cobalt, 0, 0, 0, 1.05, 1.5, 1.05);
    hand.add(thumb);
    const pad = ball(palmMat, 0, 0.3, 2.35, 1.7, 1.9, 0.5);
    hand.add(pad);
    const fingers = new Mesh(fingerGeo, fingerMat);
    hand.add(fingers);
    breath.add(shoulder);
    breath.add(ball(joint, side * SHOULDER.x, SHOULDER.y, SHOULDER.z, 2.55));
    return { side, shoulder, upper, elbow, fore, foreTop, hand, thumb, pad, fingers };
  };
  const arms = [arm(-1), arm(1)];

  // Legs: from each hip a thigh, a knee joint, a shin, and a round foot on a blue sole.
  const thighGeo = new CapsuleGeometry(2.05, 4.3, 6, 18);
  const shinGeo = new CapsuleGeometry(1.9, 2, 6, 18);
  const dome = new CubicBezierCurve(new Vector2(4.3, 0), new Vector2(4.6, 3.2), new Vector2(2.4, 5.2), new Vector2(0, 5.2)).getPoints(24);
  const footGeo = new LatheGeometry([new Vector2(0.01, 0.6), ...dome.slice(0, -1), new Vector2(0.01, 5.2)], 40);
  // The sole: a blue band round the foot's foot, and underneath (seen as it naps with its soles to us, as the flat
  // drawing's) a blue middle in a thin metal rim.
  const soleGeo = new LatheGeometry(
    [
      [0.01, 0.06],
      [2.8, 0.06],
      [3.3, 0.16],
      [4.3, 0.3],
      [4.42, 0.5],
      [4.42, 1.3],
      [0.01, 1.3],
    ].map(([r, y]) => new Vector2(r, y)),
    40,
  );
  const rimGeo = new LatheGeometry(
    [
      [2.75, 0.07],
      [3.1, 0.005],
      [4.05, 0],
      [4.36, 0.1],
      [4.43, 0.3],
    ].map(([r, y]) => new Vector2(r, y)),
    40,
  );
  const rimMat = metal.clone();
  rimMat.side = DoubleSide;
  const KNEE = wy(52.7) - HIP.y;
  const ANKLE = 2.9;
  const leg = (side: -1 | 1) => {
    const hip = new Group();
    hip.position.set(side * HIP.x, HIP.y, 0);
    hip.rotation.order = 'YXZ';
    const thigh = new Mesh(thighGeo, metal);
    thigh.position.y = wy(48.8) - HIP.y;
    hip.add(thigh);
    const knee = new Group();
    knee.position.y = KNEE;
    hip.add(knee);
    knee.add(ball(joint, 0, 0, 0, 2.4, 1.4, 2.4));
    const shin = new Mesh(shinGeo, metal);
    shin.position.y = wy(55.1) - wy(52.7);
    knee.add(shin);
    const ankle = new Group();
    ankle.position.y = ANKLE - wy(52.7);
    knee.add(ankle);
    const foot = new Group();
    foot.position.set(0, -ANKLE, 1.1);
    foot.scale.z = 1.25;
    foot.add(new Mesh(footGeo, metal), new Mesh(soleGeo, cobalt), new Mesh(rimGeo, rimMat));
    ankle.add(foot);
    fig.add(hip);
    return { side, hip, knee, ankle };
  };
  const legs = [leg(-1), leg(1)];

  // The head: a rounded box, its middle where the flat drawing's is; it turns about the top of its neck.
  const neck = new Group();
  neck.position.set(0, NECK_Y, HEAD.z);
  neck.rotation.order = 'YXZ';
  breath.add(neck);
  const head = new Group();
  head.position.y = HEAD.y - TORSO_Y - NECK_Y;
  neck.add(head);
  head.add(new Mesh(rounded(HEAD.a, HEAD.b, HEAD.c, HEAD.n, HEAD.m, 72, 54), metal));
  // The visor, laid on the head's front where the flat drawing has it: the groove, and the glass with its face.
  const headOrigin = new Vector3(0, HEAD.y, HEAD.z);
  const visor = new Mesh(sheet(VISOR, 3, (gx, gy) => onto(gx, gy, headOrigin, headZ, visorLift(gx, gy))), visorMat);
  visor.renderOrder = 1;
  head.add(visor);
  // Ear pieces, each with a little light on its front.
  const earY = wy(21.3) - HEAD.y;
  const earGeo = rounded(2.5, 5.7, 4.6, 2.6, 3, 32, 24);
  const earLights = [-1, 1].map((side, i) => {
    const ear = new Mesh(earGeo, cobalt);
    ear.position.set(side * 16.7, earY, 0);
    head.add(ear);
    const light = ball(earLight[i], side * 17.3, earY, 4.2, 1.1, 1.1, 0.6);
    head.add(light);
    return light;
  });
  // Its antenna: a socket on its crown, a rod, and a red bulb that glows.
  head.add(ball(socketMat, 0, wy(10.6) - HEAD.y - 0.1, 0, 2.6, 2.3, 2.6));
  const antenna = new Group();
  const ANTENNA_Y = wy(10) - HEAD.y;
  antenna.position.y = ANTENNA_Y;
  head.add(antenna);
  const stalk = new Mesh(new CapsuleGeometry(0.85, 4.7, 4, 12), metal);
  stalk.position.y = (wy(6.6) + wy(13)) / 2 - wy(10);
  antenna.add(stalk);
  const bulbY = wy(5) - wy(10);
  antenna.add(ball(bulbMat, 0, bulbY, 0, 2.25));
  const bulbHalo = sprite(glowCanvas([[0, 'rgb(232 96 63 / 0.75)'], [1, 'rgb(232 96 63 / 0)']]));
  bulbHalo.position.set(0, bulbY, 0.5);
  antenna.add(bulbHalo);
  // A round speaker on the back of its head.
  head.add(ball(joint, 0, 0.6, -HEAD.c + 0.55, 4.6, 4.6, 0.9), ball(groove, 0, 0.6, -HEAD.c + 0.1, 3.2, 3.2, 0.9));
  // Napping, a standby light blinking green on its right ear piece; cross, steam huffed from both.
  const standby = sprite(glowCanvas([[0, ROBOT.standbyCore], [0.15, ROBOT.standbyCore], [0.24, ROBOT.standby], [0.5, 'rgb(95 232 168 / 0.75)'], [1, 'rgb(95 232 168 / 0)']]));
  standby.position.set(17.3, earY, 5.2);
  standby.scale.setScalar(5.6);
  head.add(standby);
  const steam = [-1, 1].map((side) => {
    const s = sprite(steamCanvas(side > 0));
    s.center.set(0.5, 0);
    s.userData.side = side;
    head.add(s);
    return s;
  });

  return { fig, torso, breath, neck, head, arms, legs, antenna, bulbMat, bulbHalo, earLights, earLight, heart, heartMat, halo: heartHaloMat, visorMat, standby, steam };
}

/* ---------------- its life ---------------- */

export const model: ModelFactory = ({ anisotropy }) => {
  const canvas = (area: { w: number; h: number; px: number }) => {
    const c = document.createElement('canvas');
    c.width = Math.round(area.w * area.px);
    c.height = Math.round(area.h * area.px);
    const ctx = c.getContext('2d')!;
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = anisotropy;
    return { ctx, t };
  };
  const visor = canvas(VISOR);
  const visorGlow = canvas(VISOR);
  const screen = canvas(SCREEN);
  const screenGlow = canvas(SCREEN);
  drawScreen(screen.ctx, screenGlow.ctx);
  const r = buildRobot({ visor: visor.t, visorGlow: visorGlow.t, screen: screen.t, screenGlow: screenGlow.t });

  let face: Face | null = null;
  let scanning = false;
  const redraw = (scan: number) => {
    if (!face) return;
    drawVisor(visor.ctx, visorGlow.ctx, face, scan);
    visor.t.needsUpdate = true;
    visorGlow.t.needsUpdate = true;
  };

  // Its arms' poses that aren't angles: folded when cross (each mitten tucked on the other arm, the forearms crossing
  // over its tummy, the left in front), and down beside it with the mittens on the ground when it sits to nap.
  const aim = (from: Vector3, to: Vector3) => new Quaternion().setFromUnitVectors(DOWN, to.clone().sub(from).normalize());
  const pose = (side: -1 | 1, elbowAt: Vector3, handAt: Vector3): ArmPose => {
    const s = new Vector3(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
    const shoulder = aim(s, elbowAt);
    const forearm = handAt.clone().sub(elbowAt).normalize().applyQuaternion(shoulder.clone().invert());
    return {
      shoulder,
      elbow: new Quaternion().setFromUnitVectors(DOWN, forearm),
      upper: elbowAt.distanceTo(s) / UPPER,
      reach: handAt.distanceTo(elbowAt),
    };
  };
  const ty = (y: number) => y - TORSO_Y;
  const CROSS = [
    pose(-1, new Vector3(-12.2, ty(19.6), 6.6), new Vector3(7.8, ty(22.2), 10)),
    pose(1, new Vector3(12.2, ty(19.6), 5.8), new Vector3(-7.8, ty(22.2), 8.8)),
  ];
  const NAP = ([-1, 1] as const).map((side) => {
    const s = new Vector3(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
    const hand = new Vector3(side * 15.4, wy(58.8) - (TORSO_Y - NAP_DROP), 2.6);
    const d = hand.clone().sub(s);
    return { shoulder: aim(s, hand), elbow: new Quaternion(), upper: 1, reach: d.length() - UPPER };
  });

  const ease = { open: 0, walk: 0, doze: 0, hot: 0 };
  const euler = new Euler();
  const gaze = new Euler();
  const q1 = new Quaternion();
  const q2 = new Quaternion();
  const turn = new Quaternion();
  const colors = {
    base: new Color(ROBOT.cobaltLight),
    open: new Color('#e6efff'),
    white: new Color('#ffffff'),
    hot: new Color(C.tomato),
    standby: new Color(ROBOT.standby),
    heart: new Color(C.tomato),
    dim: new Color('#5a2230'),
  };
  const tint = new Color();

  const model: Model = {
    root: r.fig,
    config: {
      // Its Zs and notes where the flat drawing has them, by its head on the right.
      zs: { at: [[17.9, 50.7, 6], [22, 55.4, 6], [26.3, 60.3, 6]], size: [2.6, 3.2, 3.8].map((w) => w * 1.75), nap: [-3, -9, 2] },
      notes: { at: [[21.5, 48.9, 6], [26.3, 54.5, 6]], size: [7, 6] },
      shadow: { w: 31, d: 8, z: 1.5, napGrow: [0.45, 0.9], napZ: 6 },
      turn: { walk: 0.95, nap: NAP_TURN, yaw: 0.38, pitch: 0.2 },
    },
    drawFace(f: Face) {
      face = f;
      redraw(-1);
    },
    apply(f: LifeFrame) {
      const { t, dt, motion, lie } = f;
      ease.open = approach(ease.open, f.on('is-open') ? 1 : 0, dt, 0.07);
      ease.walk = approach(ease.walk, f.walking ? 1 : 0, dt, 0.1);
      ease.doze = approach(ease.doze, f.asleep && !f.lying ? 1 : 0, dt, 0.25);
      ease.hot = approach(ease.hot, f.angry ? 1 : 0, dt, 0.06);
      const breathe = motion ? 0.5 - 0.5 * Math.cos(((t % 4.8) / 4.8) * Math.PI * 2) : 0.5;
      const napBreath = motion && f.asleep ? 0.5 - 0.5 * Math.cos((((f.age('is-asleep') % 3.6) + 3.6) % 3.6 / 3.6) * Math.PI * 2) : 0.5;

      // The body over its legs: bobbing as it walks and dances, swaying, leaning into a walk, shuddering when cross,
      // breathing; sitting down on the ground to nap.
      r.torso.position.set(f.shake, TORSO_Y + f.bob - lie * NAP_DROP, 0);
      r.torso.rotation.set(f.forward - lie * 0.05, 0, -rad(f.sway));
      r.breath.scale.set(f.bx, f.by, f.bx);

      // The head: toward the pointer, tipped to wonder, nodding off on its feet, drooping as it naps (turned back a
      // little toward the viewer), bobbing in the dance.
      const nod = ease.doze * (0.12 + (motion ? 0.05 * Math.sin((t / 3.6) * Math.PI * 2) : 0));
      gaze.set(f.pitch + nod + lie * 0.2, f.yaw, f.roll - rad(f.headRoll) + lie * rad(9), 'YXZ');
      r.neck.quaternion.setFromAxisAngle(Y_AXIS, -lie * NAP_TURN * 0.55).multiply(turn.setFromEuler(gaze));
      r.neck.position.y = NECK_Y - ease.doze * 0.6;

      // The antenna: up as it takes an interest, drooping asleep, wobbling where an ear would flick.
      const droop = clamp01(-f.perk / 0.6);
      const wl = f.once('is-twitch-left', 0.64);
      const wr = f.once('is-twitch-right', 0.64);
      const wobble = (wl >= 0 ? keys(ANTENNA_WOBBLE, wl, CSS_EASE_OUT) : 0) - (wr >= 0 ? keys(ANTENNA_WOBBLE, wr, CSS_EASE_OUT) : 0);
      r.antenna.position.y = wy(10) - HEAD.y + 1.6 * Math.max(0, f.perk) - 0.8 * droop;
      r.antenna.rotation.z = rad(16) * droop - rad(wobble);
      // Its bulb glows for a filed note and on waking, and flashes when cross.
      let glow = 0;
      const lit = Math.max(f.once('is-happy', 1), f.once('is-waking', 1));
      if (lit >= 0) glow = keys(BULB_GLOW, lit, CSS_EASE_OUT);
      if (f.angry && motion) glow = Math.max(glow, keys(ALARM, (f.age('is-angry') % 3.2) / 3.2, IN_OUT));
      r.bulbMat.emissiveIntensity = 0.3 + 1.3 * glow;
      r.bulbHalo.visible = glow > 0.01;
      (r.bulbHalo.material as SpriteMaterial).opacity = glow;
      r.bulbHalo.scale.setScalar(8.8 * (1 + (0.2 * glow) / 0.7));

      // Ear lights: brighter while the note is open, blinking on the side of a flick, red when cross; asleep, the
      // right one is a green standby light blinking slowly.
      const napLight = smooth(0.5, 0.95, lie);
      const standby = motion ? keys(STANDBY, (((f.age('is-asleep') % 3.6) + 3.6) % 3.6) / 3.6, IN_OUT) : 1;
      r.earLights.forEach((light, i) => {
        const w = i ? wr : wl;
        const blink = w >= 0 ? keys(EAR_BLINK, w, CSS_EASE_OUT) : 0;
        tint.lerpColors(colors.base, colors.open, ease.open).lerp(colors.white, blink).lerp(colors.hot, ease.hot);
        let power = 0.55 + 0.35 * ease.open + 0.9 * blink + 0.35 * ease.hot;
        if (i) {
          tint.lerp(colors.standby, napLight);
          power = lerp(power, 0.2 + 1.2 * standby, napLight);
        }
        const mat = r.earLight[i];
        mat.color.copy(tint);
        mat.emissive.copy(tint);
        mat.emissiveIntensity = power;
        light.scale.set(1.1, 1.1, 0.6).multiplyScalar(1 + 0.15 * ease.open + 0.35 * blink);
      });
      r.standby.visible = napLight > 0.01;
      (r.standby.material as SpriteMaterial).opacity = napLight * standby;

      // Steam huffed from both ear pieces with each cross huff.
      const steaming = f.angry && !f.walking && motion;
      const c = steaming ? (f.age('is-angry') % 3.2) / 3.2 : 0;
      const puff = CSS_EASE_OUT(clamp01((c - 0.54) / 0.32));
      r.steam.forEach((s) => {
        const side = s.userData.side as number;
        const show = steaming ? keys(STEAM_SHOW, c, LIN) : 0;
        s.visible = show > 0.01;
        (s.material as SpriteMaterial).opacity = show;
        s.position.set(side * (19.25 - lerp(1, -1.5, puff)), wy(16.1) - HEAD.y + lerp(-2, 3, puff), 2);
        s.scale.setScalar(9 * lerp(0.5, 1.25, puff));
      });

      // Its heart: a soft glow with each hum of its body, two beats for a filed note; dim and slow as it naps.
      const beat = f.once('is-happy', 0.8);
      let size = 1;
      if (beat >= 0) size = keys(HEART_BEAT, beat, IN_OUT);
      else if (motion && !f.asleep && !f.angry) size = 1 + 0.12 * breathe;
      r.heart.scale.setScalar((r.heart.userData.scale as number) * size);
      const dim = smooth(0.25, 0.85, lie);
      r.heartMat.color.lerpColors(colors.heart, colors.dim, dim * (1 - 0.45 * napBreath));
      r.heartMat.emissiveIntensity = lerp(0.22 + 0.22 * breathe + 0.6 * (size - 1), 0.08 + 0.22 * napBreath, dim);
      r.halo.opacity = (1 - dim) * (f.asleep ? 0.55 : 0.35 + 0.5 * breathe) * (1 + (size - 1) * 1.5);
      r.visorMat.emissiveIntensity = 0.85 - 0.2 * dim;

      // The boot-up scan line sweeping down its visor as it wakes.
      const scan = f.once('is-waking', 1.1);
      if (scan >= 0 || scanning) {
        redraw(scan);
        scanning = scan >= 0;
      }

      // Arms. Each is raised outward (degrees, as the flat drawing turns it) and its forearm bent on from there: the
      // left waves (the forearm bending up), both cheer in the jump and stretch on waking, they dance the robot's way,
      // swing as it walks; then folded when cross and down beside it napping.
      let raise: [number, number];
      let bend: [number, number];
      if (f.dance >= 0) {
        raise = [keys(DANCE_ARM_L, f.dance, IN_OUT), keys(DANCE_ARM_R, f.dance, IN_OUT)];
        bend = [keys(DANCE_FORE_L, f.dance, IN_OUT), keys(DANCE_FORE_R, f.dance, IN_OUT)];
      } else {
        const cheer = f.jump >= 0 ? keys(CHEER, f.jump, OUT) : 0;
        const stretch = f.stretch >= 0 ? keys(STRETCH, f.stretch, OUT) : 0;
        const over = f.jump >= 0 ? keys(CHEER_FORE, f.jump, OUT) : 0;
        raise = [f.raiseL, cheer + stretch];
        bend = [over + (f.wave >= 0 ? keys(WAVE_FORE, f.wave, OUT) : 0), over];
      }
      r.arms.forEach((a, i) => {
        const s = a.side;
        const swing = (i ? -1 : 1) * f.swing;
        euler.set(swing, 0, s * rad(14 + raise[i]));
        q1.setFromEuler(euler).slerp(CROSS[i].shoulder, f.crossed).slerp(NAP[i].shoulder, lie);
        a.shoulder.quaternion.copy(q1);
        euler.set(-0.12 - 0.25 * ease.walk + 0.15 * swing, 0, s * rad(-9 + bend[i]));
        q2.setFromEuler(euler).slerp(CROSS[i].elbow, f.crossed).slerp(NAP[i].elbow, lie);
        a.elbow.quaternion.copy(q2);
        const upper = lerp(lerp(1, CROSS[i].upper, f.crossed), NAP[i].upper, lie);
        const reach = lerp(lerp(REACH, CROSS[i].reach, f.crossed), NAP[i].reach, lie);
        a.upper.scale.y = upper;
        a.upper.position.y = -3.2 * upper;
        a.elbow.position.y = -UPPER * upper;
        const length = Math.max(0.05, reach - 1.8 - 1.6);
        a.fore.scale.set(1.6, length, 1.6);
        a.fore.position.y = -1.6 - length / 2;
        a.hand.position.y = -reach;
        // The mitten opens as the arm goes up: its thumb out, its palm's pad showing.
        const open = smooth(45, 95, raise[i]) * (1 - f.crossed) * (1 - lie);
        a.thumb.position.set(-s * lerp(2.6, 2.75, open), lerp(1.1, 1.55, open), lerp(0.7, 0.45, open));
        a.thumb.rotation.z = s * lerp(0.35, 0.9, open);
        a.pad.scale.set(1.7, 1.9, 0.5).multiplyScalar(Math.max(open, 1e-3));
        a.pad.visible = open > 0.02;
        a.fingers.visible = open > 0.5;
        a.hand.scale.setScalar(1 + 0.08 * open);
      });

      // Legs: standing, striding (the knee bending as the foot lifts through), kicking in the dance, tucked in the
      // jump, a stamp of the left foot when cross; out before it on the ground as it naps, a foot twitching in a dream.
      r.legs.forEach((l, i) => {
        const s = l.side;
        const kick = i ? f.kickR : f.kickL;
        const stamp = i ? 0 : f.stomp;
        const lift = f.step[i];
        const knee = 0.4 * lift + f.tuck * 1.0 + stamp * 0.9;
        const thigh = f.stride[i] - 0.15 * lift - f.tuck * 0.5 - stamp * 0.45;
        l.hip.rotation.x = lerp(thigh, -Math.PI / 2, lie);
        l.hip.rotation.y = s * rad(10) * lie;
        l.hip.rotation.z = (-rad(kick) + s * rad(5) * stamp) * (1 - lie);
        l.hip.position.y = HIP.y - lie * NAP_DROP + (Math.abs(kick) * (2.5 / 16) + stamp * 1.2) * (1 - lie);
        l.knee.rotation.x = knee * (1 - lie);
        l.ankle.rotation.x = -(thigh + knee) * 0.75 * (1 - lie);
        l.ankle.rotation.y = (s * 0.3 + (i ? rad(f.dream) * 1.8 : 0)) * lie;
      });
    },
    state() {
      const k = (v: number) => Math.round(v * 100) / 100;
      return { torso: k(r.torso.position.y - TORSO_Y), armL: k(r.arms[0].shoulder.rotation.z), headYaw: k(r.neck.rotation.y) };
    },
  };
  return model;
};

