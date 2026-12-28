/**
 * The penguin in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * Built here from rounded shapes, with no files: the flat drawing's body and head turned round their middles (so the
 * front view keeps their outlines), a navy coat with a soft sheen, the white tummy and the white heart of its face
 * pressed onto them as the flat drawing paints them, flippers from its shoulders, a short tail behind, a little orange
 * beak that stands out and wide three-toed feet. Its face is the flat penguin's own face: the same paths, drawn into a
 * texture and pressed onto the head. Units are the flat drawing's 64-unit grid: x across from its middle, y up from
 * the ground under it, z toward the viewer.
 *
 * It rests standing, as penguins do, and gets about with the waddle of ../gaits/waddle.css: facing us, its body rolls
 * from foot to foot about the foot it stands on, the other foot lifting, its flippers held out.
 */
import {
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  CubicBezierCurve3,
  Euler,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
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
import { bubbleTexture, type Face, type Model, type ModelFactory } from '../3d/kit';
import { IN, IN_OUT, LIN, approach, bezier, clamp01, keys, lerp, rad, smooth, type Key } from '../3d/motion';
import { PENGUIN, penguinEyes } from './art';

/* ---------------- the flat drawing's shapes ---------------- */

// Copied from art.tsx (which keeps them to itself): its outlines, and the paths of its face.
const BODY = 'M32 18C42.8 18 49 28.6 49.8 40.8C50.6 52 44.4 59.2 32 59.2';
const HEAD = 'M32 6C41.6 6 47.6 12.6 47.6 20.4C47.6 28 40.8 33 32 33';
const TUMMY =
  'M32 25.6C38.6 25.6 42.6 28.4 43.6 31.6C45.4 36.6 46 44.2 44.6 50.2C43.4 55.4 38.6 58.6 32 58.6C25.4 58.6 20.6 55.4 19.4 50.2C18 44.2 18.6 36.6 20.4 31.6C21.4 28.4 25.4 25.6 32 25.6Z';
const TUMMY_SHADE = 'M19.8 51.6C21.8 55.8 26.4 58.6 32 58.6S42.2 55.8 44.2 51.6C40.8 54.2 36.6 55.4 32 55.4S23.2 54.2 19.8 51.6Z';
const FACE_WHITE =
  'M32 14.6C30.2 11.6 26.6 10.6 23.6 11.6C19.8 12.8 17.8 16.8 18.2 21C18.5 24.6 19.8 27.6 21.6 30L21 37L43 37L42.4 30C44.2 27.6 45.5 24.6 45.8 21C46.2 16.8 44.2 12.8 40.4 11.6C37.4 10.6 33.8 11.6 32 14.6Z';
const BEAK = 'M28.6 24.6C29.8 23.3 34.2 23.3 35.4 24.6C35.9 25.2 35.7 26 35.1 26.5C34 27.4 33 27.8 32 27.8C31 27.8 30 27.4 28.9 26.5C28.3 26 28.1 25.2 28.6 24.6Z';
const LOWER_SMILE = 'M29.9 26.9C31.2 27.7 32.8 27.7 34.1 26.9C33.7 28.3 33 29 32 29C31 29 30.3 28.3 29.9 26.9Z';
const LOWER_GRIN = 'M29.8 29.8C31 31.1 33 31.1 34.2 29.8C34 31.3 33.2 32.1 32 32.1C30.8 32.1 30 31.3 29.8 29.8Z';
const LOWER_FROWN = 'M29.4 26.8C31 25.8 33 25.8 34.6 26.8C34.2 28.4 33.2 29.2 32 29.2C30.8 29.2 29.8 28.4 29.4 26.8Z';
const GLARE = {
  brow: 'M20.9 15.2C24.9 15.4 28.6 17 31.4 19.2C32 19.7 31.6 20.9 30.8 20.8C27.8 19.9 24.4 19.2 21.2 18.9C19.8 18.8 19.6 15.2 20.9 15.2Z',
  eye: 'M22.4 18.6L30 20.7C29.8 23 28.3 24.3 26.2 24.3C24 24.3 22.3 22.2 22.4 18.6Z',
  lines: 'M30.4 17.2C31 16.8 31.2 16.2 31.1 15.5',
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
    if (cmd === 'M') {
      cur = at(0);
      out.push(cur.clone());
      ctrl = null;
    } else if (cmd === 'L') {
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
  const pts = trace(d, 16).map((p) => new Vector2(Math.max(0.01, p.x - 32), base - p.y));
  return pts.reverse();
}
/** Recomputes a reshaped lathe's normals, matching them across its seam (where it meets itself) so it shows no line. */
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

/* ---------------- where things are ---------------- */

/** The middle of its head on the grid, and in the world (up from the ground, toward the viewer). */
const HEAD_MID = 20.4;
const HEAD_AT = new Vector3(0, 61.6 - HEAD_MID, 5.2);
/** The head is deep as well as wide (a little less); the body thins toward its top, behind the head, its front more
 *  than its back (which slopes up into the back of its head). */
const HEAD_DEPTH = 0.86;
const bodyDepth = (y: number) => lerp(0.86, 0.66, smooth(20, 42, y));
const backDepth = (y: number) => lerp(0.86, 0.74, smooth(22, 40, y));
// The face sits in front of the head's outline, so it is pressed on a touch smaller (FACE_SCALE) and lower (FACE_DROP)
// to come out at the flat face's size and place through the camera's perspective (as the panda's).
const FACE_SCALE = 0.955;
const FACE_DROP = 0.4;
/** Where a point of the flat face lands on the head: across and up from the head's middle. */
const faceX = (gx: number) => (gx - 32) * FACE_SCALE;
const faceY = (gy: number) => (HEAD_MID - gy) * FACE_SCALE + FACE_DROP;
/** The tummy, pressed onto the body's front, likewise drawn a touch narrower than the flat one. */
const TUMMY_SCALE = 0.96;
/** The neck it turns its head about, and its feet: across from the middle, the ankle's height, and how far forward. */
const NECK = new Vector3(0, 30.6, 3);
const FOOT = { x: 6.8, y: 2.4, z: 5.4 };

// The waddle (../gaits/waddle.css, with the penguin's numbers from its life.css): a 600 ms cycle that starts tipped
// onto its left foot (on our left) with the right one up, passes upright at a quarter, tips onto its right foot at
// half. Slow at each end of the rock and quickest passing upright, like a pendulum.
const WADDLE = { rock: 7, lean: 2, lift: 3.4, tilt: 12, stride: 1.2, wing: 20, flap: 7, head: 3 };
const FROM_TIP = bezier(0.45, 0, 0.8, 0.55);
const TO_TIP = bezier(0.2, 0.45, 0.55, 1);
const CSS_EASE_OUT = bezier(0, 0, 0.58, 1);
const ROCK: Key[] = [[0, 1, FROM_TIP], [0.25, 0, TO_TIP], [0.5, -1, FROM_TIP], [0.75, 0, TO_TIP], [1, 1]];
const FOOT_LIFT: Key[] = [[0, 1, IN], [0.16, 0, LIN], [0.84, 0, CSS_EASE_OUT], [1, 1]];
const FOOT_SLIDE: Key[] = [[0, 0, IN], [0.16, 1, LIN], [0.84, -1, CSS_EASE_OUT], [1, 0]];
const SWAP: Key[] = [[0, -1], [0.5, 1], [1, -1]];
// Its flippers (life.css): flapping in the jump (pg-flap), a twitch where an ear would flick (av-flipper-left), and
// the right one swung out in the dance (pg-dance-flipper), each in degrees out from its side.
const FLAP: Key[] = [[0, 0], [0.14, 48], [0.28, 18], [0.42, 48], [0.56, 18], [0.7, 48], [0.86, 8], [1, 0]];
const TWITCH: Key[] = [[0, 0], [0.16, 28], [0.33, 4], [0.5, 28], [0.67, 4], [0.84, 28], [1, 0]];
const DANCE_FLIPPER: Key[] = [[0, 0], [0.125, 46], [0.25, 20], [0.375, 46], [0.5, 20], [0.625, 46], [0.75, 20], [0.9, 60], [1, 0]];
const STRETCHING: Key[] = [[0, 0], [0.35, 1], [0.65, 1], [1, 0]];

// Napping it lies on its tummy like a sled: tipped forward NAP_PITCH, flattened, laid on the ground and drawn back,
// its head at the front lifted to face the viewer, its feet up at the back. It lies turned to its right, so its body
// shows behind its head, which turns back to the viewer.
const NAP_PITCH = 1.5;
const NAP_TURN = -0.95;
const NAP_AT = new Vector3(0, 8.2, -22);
const NAP_FLAT = 0.6;
const NAP_NECK = new Vector3(0, 38.6, 11);
const NAP_FOOT = { x: 4.2, y: -0.4, z: -2.8, tip: -0.95 };

const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);

/** The turn that points a flipper (its length down its local -y) along `dir`, its broad face (local +z) toward `face`. */
function orient(dir: Vector3, face: Vector3) {
  const y = dir.clone().normalize().negate();
  const z = face.clone().sub(y.clone().multiplyScalar(face.dot(y))).normalize();
  const x = new Vector3().crossVectors(y, z);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}

/* ---------------- the face, drawn as the flat penguin's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 16, y: 9, w: 32, h: 26, px: 16 };
const P2 = (d: string) => new Path2D(d);
const FACE_PATH = P2(FACE_WHITE);
const HAPPY = P2('M23.1 21.4Q26.2 17.6 29.3 21.4M34.7 21.4Q37.8 17.6 40.9 21.4');
const SHUT = P2('M22.9 20.6Q26.2 23.8 29.5 20.6M34.5 20.6Q37.8 23.8 41.1 20.6');
const GRIN_MOUTH = P2('M29 26.2C30.4 27.4 33.6 27.4 35 26.2C35 29.4 33.8 31.4 32 31.4C30.2 31.4 29 29.4 29 26.2Z');
const GLARE_EYE = [P2(GLARE.eye), P2(mirror(GLARE.eye))];
const GLARE_BROW = [P2(GLARE.brow), P2(mirror(GLARE.brow))];
const GLARE_LINES = P2(`${GLARE.lines}${mirror(GLARE.lines)}`);

function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  const s = FACE.px;
  const p = PENGUIN;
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
      [0, p.navyLight],
      [0.5, p.navy],
      [1, p.navyDeep],
    ]);
  const iris = (x: number, y: number, r: number) =>
    radial(x, y, r, [
      [0, p.irisLight],
      [0.5, p.iris],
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

  // The white heart of its face: two lobes round the eyes and a navy point between them, running off its chin.
  ctx.fillStyle = radial(28.7, 18.5, 22, [
    [0, p.light],
    [0.75, p.white],
    [1, p.white],
  ]);
  ctx.fill(FACE_PATH);

  if (f.eyes === 'glare') {
    // Cross: each eye cut flat under a heavy brow slanting down to the beak, the pupil pressed up under it.
    [26.2, 37.8].forEach((cx, i) =>
      squash(cx, 21.5, () => {
        ctx.save();
        ctx.clip(GLARE_EYE[i]);
        ctx.fillStyle = iris(cx - 0.7, 19.8, 3.4 * 1.6);
        ctx.beginPath();
        ctx.ellipse(cx, 21, 3.4, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        const x = cx + (i ? -0.2 : 0.2) + f.px * 0.5;
        const y = 20.6 + f.py * 0.3;
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(x, y, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.light;
        ctx.beginPath();
        ctx.arc(cx + (i ? -0.6 : 1) + f.px * 0.5, 21.5 + f.py * 0.3, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }),
    );
    GLARE_BROW.forEach((b, i) => {
      ctx.fillStyle = navy(i ? 39 : 25, 15.5, 9);
      ctx.fill(b);
    });
    ctx.strokeStyle = p.navy;
    ctx.lineWidth = 0.6;
    ctx.stroke(GLARE_LINES);
  } else if (f.eyes === 'open') {
    for (const e of penguinEyes) {
      squash(e.cx, e.cy + e.ry * 0.1, () => {
        const ring = new Path2D();
        ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = iris(e.cx - 0.2 * e.rx, e.cy - 0.4 * e.ry, 1.7 * e.ry);
        ctx.fill(ring);
        ctx.save();
        ctx.clip(ring);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.ellipse(e.cx + f.px, e.cy + f.py, e.pupil?.rx ?? 1.85, e.pupil?.ry ?? 2.15, 0, 0, Math.PI * 2);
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
    ctx.strokeStyle = p.navy;
    ctx.lineWidth = f.eyes === 'happy' ? 1.8 : 1.5;
    ctx.stroke(f.eyes === 'happy' ? HAPPY : SHUT);
  }

  // Rosy cheeks.
  for (const cx of [21.2, 42.8]) {
    ctx.save();
    ctx.translate(cx, 25.8);
    ctx.scale(f.swell * 2.8, f.swell * 1.75);
    ctx.globalAlpha = f.blush;
    ctx.fillStyle = radial(0, 0, 1, [
      [0, p.blush],
      [1, 'rgb(255 140 152 / 0)'],
    ]);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Grinning (and yawning), its beak open: the mouth and its tongue, under the beak that stands out from the face.
  if (f.mouth === 'grin') {
    ctx.fillStyle = p.mouth;
    ctx.fill(GRIN_MOUTH);
    ctx.fillStyle = p.tongue;
    ctx.beginPath();
    ctx.ellipse(32, 30.1, 1.5, 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The tummy as the flat drawing paints it: white, a shade along its bottom, and a soft shadow under the chin. */
const TUMMY_BOX = { x: 17, y: 24, w: 30, h: 37, px: 12 };
function drawTummy(ctx: CanvasRenderingContext2D) {
  const s = TUMMY_BOX.px;
  const p = PENGUIN;
  ctx.setTransform(s, 0, 0, s, -TUMMY_BOX.x * s, -TUMMY_BOX.y * s);
  const g = ctx.createRadialGradient(28.6, 34.2, 0, 28.6, 34.2, 30);
  g.addColorStop(0, p.light);
  g.addColorStop(0.6, p.white);
  g.addColorStop(1, p.whiteShade);
  ctx.fillStyle = g;
  ctx.fill(P2(TUMMY));
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = C.pandaShade;
  ctx.fill(P2(TUMMY_SHADE));
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(32, 33.4);
  ctx.scale(10.4, 2.8);
  const chin = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  chin.addColorStop(0, 'rgb(214 220 234 / 0.95)');
  chin.addColorStop(1, 'rgb(214 220 234 / 0)');
  ctx.fillStyle = chin;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ---------------- the model ---------------- */

function buildPenguin(faceTexture: Texture, tummyTexture: Texture) {
  const unit = new SphereGeometry(1, 36, 24);
  const navy = new MeshPhysicalMaterial({
    color: '#1f284d',
    roughness: 0.48,
    sheen: 0.7,
    sheenRoughness: 0.4,
    sheenColor: '#5a69bd',
    clearcoat: 0.4,
    clearcoatRoughness: 0.36,
  });
  const orange = new MeshPhysicalMaterial({ color: PENGUIN.beak, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const orangeDeep = new MeshPhysicalMaterial({ color: PENGUIN.beakDeep, roughness: 0.5, clearcoat: 0.2 });
  const decal = (map: Texture) =>
    new MeshStandardMaterial({
      map,
      transparent: true,
      depthWrite: false,
      roughness: 0.78,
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
  const shape = new Group(); // the body itself, flattened as it lies down
  breath.add(shape);

  // The flat drawing's body turned round its middle: narrow at the top behind its head, fullest low down, and a
  // little less deep than wide, thinner still toward its top so its head stands out in front.
  const bodyProfile = profileOf(BODY, 61.6);
  const bodyGeo = new LatheGeometry(new SplineCurve(bodyProfile).getPoints(64), 64, Math.PI);
  {
    const p = bodyGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      p.setZ(i, z * (z > 0 ? bodyDepth(p.getY(i)) : backDepth(p.getY(i))));
    }
    relight(bodyGeo, 64, 65);
  }
  const trunk = new Mesh(bodyGeo, navy);
  shape.add(trunk);
  // Its white tummy, pressed on from the front.
  trunk.updateMatrixWorld(true);
  {
    const b = TUMMY_BOX;
    const midY = 61.6 - (b.y + b.h / 2);
    const projector = new Vector3(0, midY, 11);
    shape.add(new Mesh(new DecalGeometry(trunk, projector, new Euler(), new Vector3(b.w * TUMMY_SCALE, b.h, 24)), decal(tummyTexture)));
  }
  // A short pointed tail low at the back, pointing back and down, flat like a little spade.
  {
    const tailGeo = new LatheGeometry(
      new SplineCurve([
        [0.01, -1.2],
        [2.6, -0.6],
        [3.3, 1.2],
        [2.6, 3.4],
        [1.2, 5.4],
        [0.01, 6.6],
      ].map(([x, y]) => new Vector2(x, y))).getPoints(20),
      20,
    );
    const tail = new Mesh(tailGeo, navy);
    const y = 7.6;
    tail.position.set(0, y, -radiusAt(bodyProfile, y) * backDepth(y) + 2.6);
    tail.rotation.x = -Math.PI / 2 - 0.42;
    tail.scale.set(1.15, 1, 0.42);
    shape.add(tail);
  }

  // Flippers from its shoulders: a paddle as broad as the flat drawing's, rounded and thin, bowed out a little, its
  // broad face turned out to the front. Each turns at its shoulder, and inside, a twist about its length shows the
  // pale underside when it waves.
  const FLIPPER_L = 18.6;
  const flipperProfile = new SplineCurve(
    [
      [0.05, 1.3],
      [1.4, 1],
      [2.3, 0],
      [3.2, -2.2],
      [3.8, -6.1],
      [3.6, -10.2],
      [2.95, -13.4],
      [2.05, -16],
      [1.1, -17.7],
      [0.05, -FLIPPER_L],
    ]
      .map(([r, y]) => new Vector2(r, y))
      .reverse(),
  ).getPoints(40);
  const navyColor = new Color('#1f284d');
  const palmColor = new Color(PENGUIN.palm);
  const flipperGeo = (side: -1 | 1) => {
    const g = new LatheGeometry(flipperProfile, 28, Math.PI);
    const p = g.attributes.position;
    const colors: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const u = clamp01(-p.getY(i) / FLIPPER_L);
      const x = p.getX(i);
      const z = p.getZ(i) * 0.32;
      p.setX(i, x + side * 1.2 * Math.sin(Math.PI * u) * (1 - 0.35 * u));
      p.setZ(i, z + 0.7 * Math.sin(Math.PI * u));
      // Its underside: the back face, pale away from its edges and its root.
      const r = Math.max(0.3, radiusAt(flipperProfile, p.getY(i)));
      const inner = smooth(0.15, 0.55, -z / (0.32 * r)) * smooth(0.12, 0.3, u) * (1 - smooth(0.62, 0.9, Math.abs(x) / r));
      const c = navyColor.clone().lerp(palmColor, inner);
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    relight(g, 28, flipperProfile.length);
    return g;
  };
  /** The body's front surface at a point of the front view, and its outward normal there. */
  const surface = (x: number, y: number) => {
    const z = (xx: number, yy: number) => bodyDepth(yy) * Math.sqrt(Math.max(0.01, radiusAt(bodyProfile, yy) ** 2 - xx * xx));
    const e = 0.05;
    const n = new Vector3(-(z(x + e, y) - z(x - e, y)) / (2 * e), -(z(x, y + e) - z(x, y - e)) / (2 * e), 1).normalize();
    return { at: new Vector3(x, y, z(x, y)), n };
  };
  /**
   * Its flipper folded over its tummy when cross: the same flipper laid along a path down its side and across its
   * tummy (the flat drawing's, a little shorter), its broad face out, as a morph target in the shoulder's own space.
   */
  const fold = (geo: BufferGeometry, shoulder: Matrix4, path: [number, number][], lift: number) => {
    const flat = new SplineCurve(path.map(([x, y]) => new Vector2(x, y))).getSpacedPoints(64);
    const pts = flat.map((q) => surface(q.x, q.y));
    const along = pts.map((q) => q.at.clone().addScaledVector(q.n, lift));
    const lengths = [0];
    for (let i = 1; i < along.length; i++) lengths.push(lengths[i - 1] + along[i].distanceTo(along[i - 1]));
    const total = lengths[lengths.length - 1];
    const frame = (d: number) => {
      const t = clamp01(d / total) * (along.length - 1);
      const i = Math.min(along.length - 2, Math.floor(t));
      const k = t - i;
      const tangent = along[i + 1].clone().sub(along[i]).normalize();
      const n = pts[i].n.clone().lerp(pts[i + 1].n, k);
      n.sub(tangent.clone().multiplyScalar(n.dot(tangent))).normalize();
      return { at: along[i].clone().lerp(along[i + 1], k), tangent, n, b: new Vector3().crossVectors(n, tangent) };
    };
    const back = shoulder.clone().invert();
    const p = geo.attributes.position;
    const out = new Float32Array(p.count * 3);
    const v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      const d = (-p.getY(i) / FLIPPER_L) * total;
      const f = frame(Math.max(0, d));
      v.copy(f.at)
        .addScaledVector(f.tangent, Math.min(0, d))
        .addScaledVector(f.b, p.getX(i))
        .addScaledVector(f.n, p.getZ(i))
        .applyMatrix4(back);
      out.set([v.x, v.y, v.z], i * 3);
    }
    const bent = geo.clone();
    bent.setAttribute('position', new Float32BufferAttribute(out, 3));
    relight(bent, 28, flipperProfile.length);
    geo.morphAttributes.position = [bent.attributes.position];
    geo.morphAttributes.normal = [bent.attributes.normal];
    bent.dispose();
  };
  const palmNavy = navy.clone();
  palmNavy.color.set('#ffffff');
  palmNavy.vertexColors = true;
  // Folded when cross: each down its side and across its tummy, the left one lower and on top (the flat drawing's).
  const FOLDS: Record<string, [number, number][]> = {
    '-1': [[-13.2, 30.4], [-14.6, 25.6], [-11.6, 20.6], [-4, 18], [5.6, 18.2]],
    '1': [[13.2, 30.4], [15.2, 25.6], [11.4, 22.6], [3, 22], [-4.6, 22.6]],
  };
  const flipper = (side: -1 | 1) => {
    const shoulder = new Group();
    const rest = new Vector3(side * 13.3, 30.4, 5.6);
    const restQ = orient(new Vector3(side * 0.37, -1, 0.1), new Vector3(side * 0.52, 0, 0.85));
    shoulder.position.copy(rest);
    shoulder.quaternion.copy(restQ);
    const twist = new Group();
    shoulder.add(twist);
    const geo = flipperGeo(side);
    fold(geo, new Matrix4().compose(rest, restQ, new Vector3(1, 1, 1)), FOLDS[side], side < 0 ? 1.9 : 1.4);
    const mesh = new Mesh(geo, navy);
    twist.add(mesh);
    breath.add(shoulder);
    return { shoulder, twist, mesh, rest, restQ, napQ: orient(new Vector3(side * 0.42, -1, -0.12), new Vector3(side, 0, 0.35)) };
  };
  const flipperL = flipper(-1);
  const flipperR = flipper(1);

  // Feet: wide and webbed, three round toes in front, a heel behind, set on the ground in front of the bottom of its
  // tummy; a short dark leg rises from each into the body, seen only when a foot kicks or the body bounces.
  const foot = (side: -1 | 1) => {
    const ankle = new Group();
    ankle.position.set(side * FOOT.x, FOOT.y, FOOT.z);
    const sole = new Group(); // tucked up in a jump, squashed a little
    ankle.add(sole);
    const leg = new Mesh(new CapsuleGeometry(2, 4.4, 6, 14), navy);
    leg.position.set(0, 4.6, -1.4);
    sole.add(leg);
    sole.add(ball(orange, 0, 0.6, -0.4, 3.3, 2.6, 3)); // the heel
    sole.add(ball(orange, 0, 0.15, 2.5, 4.85, 2.85, 4.1)); // the web, a wide dome
    for (const k of [-1, 0, 1]) {
      const toe = ball(orange, k * 3.1, -1.4, 5.5 - Math.abs(k) * 0.75, 1.8, 1, 1.75);
      toe.rotation.y = k * 0.3;
      sole.add(toe);
    }
    torso.add(ankle);
    return { ankle, sole, leg };
  };
  const footL = foot(-1);
  const footR = foot(1);

  // The head: the flat drawing's round head turned round its middle, a little less deep than wide. It turns about
  // its neck.
  const neck = new Group();
  neck.position.copy(NECK);
  const head = new Group();
  const headProfile = profileOf(HEAD, HEAD_MID);
  const headGeo = new LatheGeometry(new SplineCurve(headProfile).getPoints(64), 64, Math.PI);
  const skull = new Mesh(headGeo, navy);
  skull.scale.z = HEAD_DEPTH;
  head.add(skull);
  /** How far forward the head's surface is, at a point of its front. */
  const headZ = (x: number, y: number) => HEAD_DEPTH * Math.sqrt(Math.max(0, radiusAt(headProfile, y) ** 2 - x * x));

  // Shapes that stand out from the face: a dome over one of the flat face's outlines, rising off the head's surface
  // toward a tip (the beak, and its lower half).
  const dome = (d: string, tip: [number, number], height: number, sink = 0.4, rings = 8) => {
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
  const beak = new Mesh(dome(BEAK, [32, 26.1], 3.1), orange);
  head.add(beak);
  const lower = {
    smile: new Mesh(dome(LOWER_SMILE, [32, 28.4], 2.2), orangeDeep),
    grin: new Mesh(dome(LOWER_GRIN, [32, 31.2], 1.7), orangeDeep),
    frown: new Mesh(dome(LOWER_FROWN, [32, 28], 2.3), orangeDeep),
  };
  head.add(lower.smile, lower.grin, lower.frown);
  lower.grin.visible = lower.frown.visible = false;

  // Its tuft: two curled feathers on its crown, tapering to points, the left one curling over to its left and the
  // right one up and over to its right. Each turns at its root to perk, droop and flick.
  const feather = (base: Vector3, c1: Vector3, c2: Vector3, tip: Vector3, r: number) => {
    const pivot = new Group();
    pivot.position.copy(base);
    const curve = new CubicBezierCurve3(new Vector3(), c1.clone().sub(base), c2.clone().sub(base), tip.clone().sub(base));
    const geo = new TubeGeometry(curve, 18, r, 10);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = Math.floor(i / 11) / 18;
      const at = curve.getPointAt(u);
      const k = 1 - 0.94 * u;
      p.setXYZ(i, at.x + (p.getX(i) - at.x) * k, at.y + (p.getY(i) - at.y) * k, at.z + (p.getZ(i) - at.z) * k);
    }
    geo.computeVertexNormals();
    pivot.add(new Mesh(geo, navy));
    head.add(pivot);
    return pivot;
  };
  const tuftL = feather(new Vector3(-0.9, 12.6, 0.8), new Vector3(-1.1, 15.7, 1), new Vector3(-2.8, 17.2, 1.1), new Vector3(-4.9, 17.2, 1.1), 1.2);
  const tuftR = feather(new Vector3(1.1, 12.6, 0.8), new Vector3(0.6, 16.2, 1), new Vector3(2.4, 18.1, 1.1), new Vector3(4.9, 18.5, 1.1), 1.3);

  // The face, pressed onto the head from the front, as the flat drawing lays it out.
  head.updateMatrixWorld(true);
  const projector = new Vector3(faceX(FACE.x + FACE.w / 2), faceY(FACE.y + FACE.h / 2), 8);
  const size = new Vector3(FACE.w * FACE_SCALE, FACE.h * FACE_SCALE, 17);
  head.add(new Mesh(new DecalGeometry(skull, projector, new Euler(), size), decal(faceTexture)));

  // Napping: a bubble that grows from its beak, off to the side as the flat one.
  const bubble = new Group();
  const beakTip = new Vector3(faceX(32), faceY(27), headZ(0, faceY(27)) + 1.6);
  bubble.position.copy(beakTip);
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(3.4, -0.6, 1.6);
  film.scale.setScalar(5.6);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);

  head.position.copy(HEAD_AT).sub(NECK);
  neck.add(head);
  breath.add(neck);

  return { fig, torso, sway, rock, breath, shape, neck, head, flipperL, flipperR, navy, palmNavy, footL, footR, tuftL, tuftR, lower, bubble };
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
  const tummy = canvasOf(TUMMY_BOX);
  drawTummy(tummy.ctx);
  tummy.t.needsUpdate = true;
  const p = buildPenguin(face.t, tummy.t);

  const gaze = new Euler();
  const qa = new Quaternion();
  const qb = new Quaternion();
  const stride = new Vector3();
  const napFoot = new Vector3();
  let doze = 0;
  let rockAngle = 0;
  let lastGait = 0;

  /** Turns a flipper: out from its side (degrees), raised, folded when cross, along its side to nap, twisted. */
  const poseFlipper = (fl: ReturnType<typeof buildPenguin>['flipperL'], side: -1 | 1, out: number, raised: number, crossed: number, lie: number) => {
    qa.setFromAxisAngle(Z_AXIS, side * rad(out)).multiply(fl.restQ);
    if (raised > 0) qa.premultiply(qb.setFromAxisAngle(X_AXIS, 0.35 * raised));
    qa.slerp(fl.napQ, lie);
    fl.shoulder.quaternion.copy(qa);
    fl.shoulder.position.copy(fl.rest);
    fl.shoulder.position.z -= lie * 3.6;
    fl.mesh.morphTargetInfluences![0] = crossed * (1 - lie);
  };

  const model: Model = {
    root: p.fig,
    bubble: p.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [16 + i * 4.4, 50.4 + i * 4.9, 6]), size: [4.2, 5, 5.8], nap: [-15, -22, 12] },
      notes: { at: [0, 1].map((i) => [21.4 + i * 5, 48.6 + i * 5.8, 6]), size: [6.2, 5.4] },
      shadow: { w: 35, d: 8, z: 3, napGrow: [0.62, 0.8], napZ: 1 },
      turn: { walk: 0.3, nap: NAP_TURN, yaw: 0.38, pitch: 0.2 },
    },
    drawFace(f: Face) {
      drawFace(face.ctx, f);
      face.t.needsUpdate = true;
      p.lower.smile.visible = f.mouth === 'smile';
      p.lower.grin.visible = f.mouth === 'grin';
      p.lower.frown.visible = f.mouth === 'frown';
    },
    apply(f) {
      const { lie, crossed } = f;
      const g = f.gait;
      lastGait = g;
      const walking = f.walking;

      // The dance's bounce, from bob: up between the beats, squashed a little on each (pg-dance).
      let lift = 0;
      let sqx = 1;
      let sqy = 1;
      if (f.dance >= 0) {
        const b = f.bob;
        if (b > 0) lift = b <= 1.3 ? b * 2 : 2.6 + (b - 1.3) * 0.4;
        else {
          sqy = 1 + b * 0.027;
          sqx = 1 - b * 0.02;
        }
      }
      // Waking, it stretches up tall.
      const stretch = f.stretch >= 0 ? keys(STRETCHING, f.stretch, IN_OUT) : 0;
      sqy *= 1 + 0.035 * stretch;

      // The waddle: tipped onto one foot and back, about the foot it stands on (which lifts the body a little, as
      // the flat one bobs), leaning a touch the way it goes; the head bobbling against the rock.
      const r = walking ? keys(ROCK, g, LIN) : 0;
      rockAngle = rad(WADDLE.rock) * r;
      const pivot = r > 0 ? -FOOT.x : FOOT.x;
      p.rock.rotation.z = rockAngle;
      p.rock.position.set(pivot * (1 - Math.cos(rockAngle)), -pivot * Math.sin(rockAngle), 0);
      const lean = walking ? -f.dir * rad(WADDLE.lean) : 0;
      p.sway.rotation.set(walking ? 0.04 : 0, 0, -rad(walking ? 0 : f.sway) + lean);
      p.sway.position.set(f.shake, lift, 0);
      p.sway.scale.set(sqx, sqy, sqx);
      p.breath.scale.set(f.bx, f.by, f.bx);

      // Lying down to nap: tipped onto its tummy, flattened like a sled, laid on the ground and drawn back.
      p.torso.rotation.x = lie * NAP_PITCH;
      p.torso.position.copy(NAP_AT).multiplyScalar(lie);
      p.shape.scale.z = 1 - (1 - NAP_FLAT) * lie;

      // The head: toward the pointer, tipped to wonder, nodding off on its feet, bobbing in the dance and bobbling
      // in the waddle; lying down, the torso's tip is undone and the head turned back toward the viewer, its cheek
      // tipped toward the ground.
      doze = approach(doze, f.asleep && !f.lying ? 1 : 0, f.dt, 0.2);
      const bobble = walking ? -rad(WADDLE.head) * keys([[0, 1], [0.5, -1], [1, 1]], g, IN_OUT) : 0;
      gaze.set(f.pitch + doze * 0.16, f.yaw, f.roll - rad(f.headRoll) + bobble, 'YXZ');
      p.neck.quaternion
        .setFromAxisAngle(X_AXIS, -lie * NAP_PITCH)
        .multiply(qb.setFromAxisAngle(Y_AXIS, -lie * NAP_TURN * 0.8))
        .multiply(qa.setFromAxisAngle(Z_AXIS, lie * 0.2))
        .multiply(qa.setFromAxisAngle(X_AXIS, lie * 0.08))
        .multiply(qa.setFromEuler(gaze));
      p.neck.position.lerpVectors(NECK, NAP_NECK, lie);
      p.neck.position.y -= doze * 1.2;
      p.head.scale.setScalar(1 - 0.06 * lie);

      // Its tuft perks and droops like ears, and flicks.
      p.tuftL.rotation.z = rad(-f.perk * 12 + f.flickL);
      p.tuftR.rotation.z = rad(f.perk * 12 - f.flickR);

      // Flippers: lifted a little as it perks up; held out and swapping as it waddles; flapping in the jump;
      // twitching; the left raised to wave, stretch and dance (its pale underside turned to the front), the right
      // swung out in the dance; folded over its tummy when cross; along its sides to nap.
      const cheering = f.on('is-happy') && f.wave < 0 && f.stretch < 0 && f.dance < 0;
      const raiseL = cheering ? 0 : f.raiseL;
      const raiseR = f.dance >= 0 ? keys(DANCE_FLIPPER, f.dance, IN_OUT) : 0;
      const flap = f.jump >= 0 ? keys(FLAP, f.jump, IN_OUT) : 0;
      const hop = f.hop >= 0 ? 12 * Math.sin(Math.PI * f.hop) : 0;
      const swap = walking ? WADDLE.flap * keys(SWAP, g, IN_OUT) : 0;
      const held = walking ? WADDLE.wing : 0;
      const twitchL = f.once('is-twitch-left', 0.32);
      const twitchR = f.once('is-twitch-right', 0.32);
      const loose = 1 - crossed;
      const outL = (f.perk * 6 + held + swap + flap + hop + (twitchL >= 0 ? keys(TWITCH, twitchL, IN_OUT) : 0)) * loose;
      const outR = (f.perk * 6 + held - swap + flap + hop + 28 * stretch + (twitchR >= 0 ? keys(TWITCH, twitchR, IN_OUT) : 0)) * loose;
      const raisedL = clamp01(raiseL / 100);
      poseFlipper(p.flipperL, -1, outL + raiseL * loose, raisedL, crossed, lie);
      poseFlipper(p.flipperR, 1, outR + raiseR * loose, 0, crossed, lie);
      p.flipperL.twist.rotation.y = -Math.PI * 0.92 * smooth(0.25, 0.95, raisedL) * loose;
      const palm = raisedL > 0.2 && !cheering;
      p.flipperL.mesh.material = palm ? p.palmNavy : p.navy;

      // Feet: lifting in turn as it waddles (tipped up on their outer sides, swinging a little ahead the way it goes,
      // then sliding back under it), kicking out in the dance, tucked up in the jump, the right one stamping when
      // cross; up at the back as it naps, one twitching in a dream.
      const c = Math.cos(f.facing);
      const s = Math.sin(f.facing);
      stride.set(f.dir * c, 0, f.dir * s);
      [p.footL, p.footR].forEach((ft, i) => {
        const side = i ? 1 : -1;
        let up = 0;
        let tilt = 0;
        let slide = 0;
        if (walking) {
          const ph = i ? g : (g + 0.5) % 1;
          const v = keys(FOOT_LIFT, ph, LIN);
          up = WADDLE.lift * v;
          tilt = side * rad(WADDLE.tilt) * v;
          slide = WADDLE.stride * 1.15 * keys(FOOT_SLIDE, ph, LIN);
        }
        const kick = i ? f.kickR : f.kickL;
        const k = Math.abs(kick) / 16;
        up += k * 2.5 + f.tuck * 1.6;
        tilt -= rad(kick);
        const stamp = i === 1 && !walking ? f.stomp : 0;
        up += stamp * 3.4;
        tilt += rad(14) * stamp;
        const a = ft.ankle;
        a.position.set(side * FOOT.x + stride.x * slide + side * k * 1.2, FOOT.y + up, FOOT.z + stride.z * slide + k * 1.6);
        a.rotation.set(-k * 0.35 - f.tuck * 0.3, 0, tilt);
        ft.sole.scale.y = 1 - 0.15 * f.tuck;
        ft.leg.visible = lie < 0.4;
        if (lie > 0) {
          a.position.lerp(napFoot.set(side * NAP_FOOT.x, NAP_FOOT.y, NAP_FOOT.z), lie);
          a.rotation.x = lerp(a.rotation.x, NAP_FOOT.tip + (i ? rad(f.dream) * 2.5 : side * 0.1), lie);
          a.rotation.y = lerp(0, Math.PI - side * 0.2, lie);
          a.rotation.z *= 1 - lie;
        }
      });
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return {
        gait: r(lastGait),
        rock: r(rockAngle),
        folded: r(p.flipperL.mesh.morphTargetInfluences![0]),
        flipperL: r(p.flipperL.shoulder.rotation.z),
        doze: r(doze),
      };
    },
  };
  return model;
};
