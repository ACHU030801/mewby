/**
 * The whole panda in 3D (runs on ../3d/runtime.ts, which reads its life off the bubble's svg every frame).
 *
 * The model is built here from rounded shapes, with no files. White fur and Pressboard Navy are lit softly from the
 * upper left, like the flat drawing, with cool light from behind so it stands out on a dark desktop. Its face is the
 * flat panda's own face: the same paths, drawn into a texture and pressed onto the head. So its eyes, grin, glare and
 * blush are the ones already drawn. Units are the flat drawing's 64-unit grid: x across from its middle, y up from
 * the ground under it, z toward the viewer.
 */
import {
  CanvasTexture,
  CapsuleGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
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
import { bubbleTexture, type Face, type ModelFactory, type Model } from '../3d/kit';
import { BREEZE, IN_OUT, RUSTLE, clamp01, keys, lerp, rad, smooth } from '../3d/motion';
import { GLARE, PANDA, sittingPandaEyes } from './art';

/** The middle of its head, on the 64-unit grid. */
const HEAD_MID = 21.3;

/* ---------------- the face, drawn as the flat panda's ---------------- */

/** The part of the grid the face texture covers, and its pixels per unit. */
const FACE = { x: 14, y: 10, w: 36, h: 27, px: 16 };
const HAPPY = new Path2D('M23.4 22.8Q26.2 19.4 29 22.8M35 22.8Q37.8 19.4 40.6 22.8');
const SHUT = new Path2D('M23.2 22.4Q26.2 25.4 29.2 22.4M34.8 22.4Q37.8 25.4 40.8 22.4');
const SMILE = new Path2D('M32 30.1v.8m0 0c-.5 1-1.8 1.3-2.7.6m2.7-.6c.5 1 1.8 1.3 2.7.6');
const GRIN = new Path2D('M29.5 30.5h5c0 1.8-1.1 3-2.5 3s-2.5-1.2-2.5-3Z');
const TONGUE = new Path2D('M30.6 32.7c.4-.5.9-.7 1.4-.7s1 .2 1.4.7c-.4.5-.9.8-1.4.8s-1-.3-1.4-.8Z');
const FROWN = new Path2D('M32 30.2V31.6M29.7 33Q32 30.6 34.3 33');
const NOSE = new Path2D('M30 27h4c.8 0 1.1.9.6 1.4l-1.9 1.7c-.4.3-1 .3-1.4 0l-1.9-1.7c-.5-.5-.2-1.4.6-1.4Z');
const GLARE_PATCH = [new Path2D(GLARE.patch), new Path2D(mirror(GLARE.patch))];
const GLARE_EYE = [new Path2D(GLARE.eye), new Path2D(mirror(GLARE.eye))];
const GLARE_LINES = new Path2D(`${GLARE.lines}${mirror(GLARE.lines)}M31.2 23.6H32.8`);
function drawFace(ctx: CanvasRenderingContext2D, f: Face) {
  const s = FACE.px;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(s, 0, 0, s, -FACE.x * s, -FACE.y * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const navy = (x: number, y: number, r: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, PANDA.navyLight);
    g.addColorStop(0.5, PANDA.navy);
    g.addColorStop(1, PANDA.navyDeep);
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

  // A pale muzzle, a soft glow below the eyes.
  {
    ctx.save();
    ctx.translate(32, 29.6);
    ctx.scale(5.6, 3.9);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgb(255 255 255 / 0.95)');
    g.addColorStop(0.65, 'rgb(255 255 255 / 0.7)');
    g.addColorStop(1, 'rgb(255 255 255 / 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (f.eyes === 'glare') {
    // Cross: heavy brows slanting down to the nose over white glaring eyes, creases between them.
    GLARE_PATCH.forEach((p, i) => {
      ctx.fillStyle = navy(i ? 39 : 25, 20.5, 8);
      ctx.fill(p);
    });
    [25.8, 38.2].forEach((cx, i) =>
      squash(cx, 23.2, () => {
        ctx.fillStyle = PANDA.light;
        ctx.fill(GLARE_EYE[i]);
        ctx.save();
        ctx.clip(GLARE_EYE[i]);
        ctx.fillStyle = C.ink;
        ctx.beginPath();
        ctx.arc(cx + f.px * 0.6, 22.3 + f.py * 0.4, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PANDA.light;
        ctx.beginPath();
        ctx.arc(cx + 0.8 + f.px * 0.6, 22.5 + f.py * 0.4, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }),
    );
    ctx.strokeStyle = C.fur;
    ctx.lineWidth = 0.55;
    ctx.stroke(GLARE_LINES);
  } else {
    // Its patches, tipped toward the nose.
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(32 + side * 6.8, 22.3);
      ctx.rotate(rad(-32 * side));
      ctx.fillStyle = navy(-1.4, -2.6, 7.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.6, 5.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (f.eyes === 'open') {
      for (const e of sittingPandaEyes) {
        squash(e.cx, e.cy + e.ry * 0.1, () => {
          const iris = ctx.createRadialGradient(e.cx - 0.2 * e.rx, e.cy - 0.4 * e.ry, 0, e.cx - 0.2 * e.rx, e.cy - 0.4 * e.ry, 1.7 * e.ry);
          iris.addColorStop(0, PANDA.irisLight);
          iris.addColorStop(0.5, C.marigold);
          iris.addColorStop(1, PANDA.irisDeep);
          const ring = new Path2D();
          ring.ellipse(e.cx, e.cy, e.rx, e.ry, 0, 0, Math.PI * 2);
          ctx.fillStyle = iris;
          ctx.fill(ring);
          ctx.save();
          ctx.clip(ring);
          ctx.fillStyle = C.ink;
          ctx.beginPath();
          ctx.ellipse(e.cx + f.px, e.cy + f.py, e.pupil?.rx ?? 1.75, e.pupil?.ry ?? 1.95, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.fillStyle = PANDA.light;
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
  }

  // Rosy cheeks.
  for (const cx of [20.8, 43.2]) {
    ctx.save();
    ctx.translate(cx, 28.8);
    ctx.scale(f.swell * 2.7, f.swell * 1.75);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, PANDA.blush);
    g.addColorStop(1, 'rgb(255 143 128 / 0)');
    ctx.globalAlpha = f.blush;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Its nose: the flat drawing's rounded heart, with a glint.
  ctx.fillStyle = navy(31, 27.2, 3.4);
  ctx.fill(NOSE);
  ctx.save();
  ctx.translate(31.3, 27.7);
  ctx.scale(0.95, 0.42);
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = PANDA.light;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (f.mouth === 'grin') {
    ctx.fillStyle = C.fur;
    ctx.fill(GRIN);
    ctx.fillStyle = C.tomato;
    ctx.fill(TONGUE);
  } else {
    ctx.strokeStyle = C.fur;
    ctx.lineWidth = f.mouth === 'frown' ? 1 : 0.9;
    ctx.stroke(f.mouth === 'frown' ? FROWN : SMILE);
  }
}

/* ---------------- the model ---------------- */

// Its build is the flat drawing's, part for part: the same head, ears, body, arms, feet and stalk, at the same sizes
// and places, seen from the front. Its face is the flat face itself, nose and mouth included, pressed flat onto the
// head with no muzzle or nose standing out. The face sits in front of the head's outline, so it is pressed on a touch
// smaller (FACE_SCALE) and lower (FACE_DROP) to come out at the flat face's size and place through the camera's
// perspective. Standing lifts the body STAND units, as the flat drawing's torso rises.
const FACE_SCALE = 0.955;
const FACE_DROP = 0.4;
const STAND = 8.5;
/** Where a point of the flat drawing's face lands on the 3D head, up from the head's middle. */
const faceY = (gy: number) => (HEAD_MID - gy) * FACE_SCALE + FACE_DROP;
/** How far its legs turn out while it sits. */
const SPLAY = 0.27;

// Where its arms rest (down its sides as the flat drawing's teardrops, paws by its feet, the right one round the
// bamboo), fold when cross (paws meeting at its chest), and lie when it naps: rotations about each shoulder.
const ARM_L = { rest: { x: -0.35, z: -0.31 }, cross: { x: -0.68, z: 0.51 }, nap: { x: -2.3, z: -0.85 } };
const ARM_R = { rest: { x: -0.35, z: 0.31 }, cross: { x: -0.78, z: -0.54 }, nap: { x: -2.2, z: 1.3 } };
// Its legs napping: stretched out behind, a little apart. It lies turned a little to its left, so its body shows
// behind its head, which turns back to the viewer.
const NAP_LEG = { x: 0.35, y: 0.7 };
const NAP_TURN = -0.62;
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
function buildPanda(faceTexture: Texture) {
  const unit = new SphereGeometry(1, 40, 28);
  const fur = new MeshPhysicalMaterial({ color: '#f7f8fb', roughness: 0.85, sheen: 0.4, sheenRoughness: 0.6, sheenColor: '#ffffff' });
  const navy = new MeshPhysicalMaterial({ color: '#232c50', roughness: 0.62, sheen: 0.6, sheenRoughness: 0.45, sheenColor: '#4d5ca8' });
  const inner = new MeshStandardMaterial({ color: PANDA.inner, roughness: 0.85 });
  const pad = new MeshStandardMaterial({ color: '#f5bfcc', roughness: 0.55 });
  const stalk = new MeshStandardMaterial({ color: PANDA.stalk, roughness: 0.42 });
  const node = new MeshStandardMaterial({ color: C.jadeDeep, roughness: 0.5 });
  const leaf = new MeshStandardMaterial({ color: '#74d6a0', roughness: 0.55, side: DoubleSide });
  const face = new MeshStandardMaterial({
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

  // The figure, standing on the ground at its middle; the torso pivots low in its body.
  const fig = new Group();
  const torso = new Group();
  torso.position.y = 1.6;
  fig.add(torso);
  const breath = new Group();
  torso.add(breath);

  // The flat drawing's body turned round its middle: round-shouldered, fullest low down.
  const profile = new SplineCurve(
    [
      [0.01, 2.4],
      [7.5, 3.2],
      [11.9, 5.8],
      [14.5, 9.9],
      [15.4, 15],
      [14.3, 21.8],
      [11.2, 27.5],
      [6.4, 31.5],
      [0.01, 33],
    ].map(([x, y]) => new Vector2(x, y)),
  ).getPoints(48);
  const trunk = new Mesh(new LatheGeometry(profile, 56, Math.PI), fur);
  trunk.position.y = -1.6;
  trunk.scale.z = 0.86;
  breath.add(trunk);
  breath.add(ball(fur, 0, 5.4, -12.2, 3.4)); // a tail, seen as it walks by

  // Arms: as thick as the flat drawing's all the way down (tucked under the head at the top), rounding into a paw.
  // A shoulder that swings, and inside it a twist that turns the paw's palm to the front (to wave).
  const armGeo = new LatheGeometry(
    [
      [0.01, 1.5],
      [3.4, 1.1],
      [4.7, -0.6],
      [5.2, -2.4],
      [5.4, -5.3],
      [5.4, -8.8],
      [5.1, -11.8],
      [4.5, -13.8],
      [3.2, -15.5],
      [0.01, -16.3],
    ]
      .reverse()
      .map(([x, y]) => new Vector2(x, y)),
    28,
  );
  const arm = (side: -1 | 1, rest: { x: number; z: number }, palm: boolean) => {
    const shoulder = new Group();
    shoulder.position.set(side * 7.5, 27.4, 3);
    shoulder.rotation.set(rest.x, 0, rest.z);
    const twist = new Group();
    shoulder.add(twist);
    twist.add(new Mesh(armGeo, navy));
    // On the inside of the paw, toes toward its tip: shown only as it waves, when the palm turns out.
    const pads = new Group();
    if (palm) {
      const x = -side * 4.25;
      pads.add(ball(pad, x - side * 0.85, -11.4, 0.3, 0.55, 1.9, 1.8));
      for (const z of [-1.5, 0, 1.5]) pads.add(ball(pad, x - side * 0.2, -14 + Math.abs(z) * 0.35, z + 0.3, 0.45, 0.8, 0.8));
      twist.add(pads);
    } else {
      // The flat drawing's round paw closed round the stalk, a little out from the arm's end.
      twist.add(ball(navy, side * 0.7, -12.7, 0.4, 4.6, 4.1, 4.5));
    }
    breath.add(shoulder);
    return { shoulder, twist, pads };
  };
  const armL = arm(-1, ARM_L.rest, true);
  const armR = arm(1, ARM_R.rest, false);

  // Legs: seated, they point forward with their soles to the viewer, as the flat drawing's feet: a wide oval tipped up
  // toward the middle, a big pink pad low and out, three toe beans above; standing, they swing down under it.
  const FOOT = { y: -11.8, z: 2.4, r: [7.2, 3.3, 6] as const };
  const leg = (side: -1 | 1) => {
    const hip = new Group();
    hip.position.set(side * 7.45, 4.9, 2);
    hip.rotation.order = 'YXZ';
    const limb = new Mesh(new CapsuleGeometry(4.1, 6.6, 8, 18), navy);
    limb.position.y = -4.2;
    const foot = ball(navy, 0, FOOT.y, FOOT.z, ...FOOT.r);
    foot.rotation.y = side * rad(18);
    hip.add(limb, foot);
    // On the sole, placed as the flat drawing places them (across, up), each just out of the sole's curve.
    const onSole = (x: number, z: number, rx: number, rz: number) => {
      const r2 = (x / FOOT.r[0]) ** 2 + (z / FOOT.r[2]) ** 2;
      const y = FOOT.y - FOOT.r[1] * Math.sqrt(Math.max(0, 1 - r2)) + 0.15;
      hip.add(ball(pad, -side * x, y, FOOT.z + z, rx, 0.55, rz));
    };
    onSole(-1.3, -1.1, 3.15, 2.75);
    onSole(-4.2, 2.65, 0.95, 0.95);
    onSole(-1.5, 3.6, 0.95, 0.95);
    onSole(1.15, 3.05, 0.95, 0.95);
    torso.add(hip);
    return hip;
  };
  const legL = leg(-1);
  const legR = leg(1);

  // Bamboo: a stalk with two nodes, and three leaves at its top that sway.
  const leafShape = new Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(3.3, 3.2, 9.6, 0.1);
  leafShape.quadraticCurveTo(3.4, -2.2, 0, 0);
  const leafGeo = new ShapeGeometry(leafShape, 12);
  {
    // Curved back along its length and folded a little along the midrib.
    const p = leafGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      p.setZ(i, -0.035 * x * x + 0.3 * Math.abs(y));
    }
    leafGeo.computeVertexNormals();
  }
  const stalkOf = (length: number, nodes: number[]) => {
    const g = new Group();
    const rod = new Mesh(new CylinderGeometry(1.5, 1.5, length, 18), stalk);
    rod.position.y = length / 2;
    g.add(rod, ball(stalk, 0, length, 0, 1.5, 0.9, 1.5), ball(stalk, 0, 0, 0, 1.5, 0.9, 1.5));
    const ring = new CylinderGeometry(1.68, 1.68, 0.75, 18);
    for (const y of nodes) {
      const r = new Mesh(ring, node);
      r.position.y = y;
      g.add(r);
    }
    return g;
  };
  const leafOn = (parent: Object3D, x: number, y: number, z: number, angle: number, tip: number) => {
    const pivot = new Group();
    pivot.position.set(x, y, z);
    pivot.rotation.set(tip, 0, angle);
    const m = new Mesh(leafGeo, leaf);
    pivot.add(m);
    parent.add(pivot);
    return pivot;
  };
  const bamboo = new Group();
  // Its stalk leans out as the flat drawing's does, from behind its foot, through the right paw's grip, to its leaves.
  const stalkFoot = new Vector3(10.4, 3 - 1.6, 6);
  const stalkTop = new Vector3(18.9, 31.95 - 1.6, 8.5);
  const along = stalkTop.clone().sub(stalkFoot);
  const stalkLength = along.length();
  bamboo.position.copy(stalkFoot);
  bamboo.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), along.normalize());
  bamboo.add(stalkOf(stalkLength, [stalkLength * 0.31, stalkLength * 0.67]));
  const crown = new Group(); // the leaves, swaying together from the stalk's top
  crown.position.y = stalkLength;
  bamboo.add(crown);
  // As the flat drawing's: one up from the top, one out to the right, one lower down (angles from the leaning stalk).
  const leaves = [leafOn(crown, 0, -0.8, 0, rad(94), -0.15), leafOn(crown, 0.3, -1.5, 0.3, rad(50), 0.15), leafOn(crown, -0.3, -6.9, 0.5, rad(12), 0.25)];
  // Held in its right paw: placed in the body, then handed to the arm so it moves with it.
  breath.add(bamboo);
  breath.updateMatrixWorld(true);
  armR.twist.attach(bamboo);

  // Napping, it hugs a stalk lying on the ground under its chin.
  const napBamboo = new Group();
  napBamboo.position.set(15, 1.6, 21);
  napBamboo.rotation.z = Math.PI / 2;
  napBamboo.add(stalkOf(40, [10, 25]));
  leafOn(napBamboo, 0.6, 37, 0, rad(70), 0.4);
  leafOn(napBamboo, -0.6, 36, 0, rad(130), -0.4);
  napBamboo.visible = false;
  fig.add(napBamboo);

  // The head: a little wider low down for chubby cheeks; its middle is where it turns about the neck.
  const neck = new Group();
  neck.position.set(0, 27, 1);
  neck.rotation.order = 'YXZ';
  const head = new Group();
  const headGeo = new SphereGeometry(1, 56, 40);
  {
    const p = headGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const low = Math.max(0, -y);
      const top = Math.max(0, y);
      p.setXYZ(i, x * (1 + 0.04 * low), y * (1 - 0.03 * top), z * (1 + 0.04 * low));
    }
    headGeo.computeVertexNormals();
  }
  const skull = new Mesh(headGeo, fur);
  const SKULL = { x: 16.4, y: 12.9, z: 13.6 };
  skull.scale.set(SKULL.x, SKULL.y, SKULL.z);
  /** How far forward the face is, at a height on the head (below its middle, where the cheeks fill out). */
  const faceZ = (y: number) => {
    const u = Math.min(1, Math.abs(y / SKULL.y));
    return SKULL.z * Math.sqrt(1 - u * u) * (1 + 0.04 * Math.max(0, -y / SKULL.y));
  };
  head.add(skull);
  const noseY = faceY(28.3);
  const noseZ = faceZ(noseY);
  // The flat drawing's tuft: a little curl on its crown, tapering to a point and leaning over to its left.
  {
    const curve = new QuadraticBezierCurve3(new Vector3(-1.5, 11.4, 2), new Vector3(-1.3, 15.4, 2.3), new Vector3(1.7, 16.7, 2.4));
    const tuftGeo = new TubeGeometry(curve, 16, 1.25, 10);
    const p = tuftGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = Math.floor(i / 11) / 16;
      const at = curve.getPointAt(u);
      const k = 1 - 0.88 * u;
      p.setXYZ(i, at.x + (p.getX(i) - at.x) * k, at.y + (p.getY(i) - at.y) * k, at.z + (p.getZ(i) - at.z) * k);
    }
    tuftGeo.computeVertexNormals();
    head.add(new Mesh(tuftGeo, fur));
  }
  // Round ears on the top corners of the head, where the flat drawing has them.
  const ear = (side: -1 | 1) => {
    const pivot = new Group();
    pivot.position.set(side * 10.5, 7.6, -1.2);
    pivot.add(ball(navy, side * 2.6, 2.6, 0, 5, 5, 2.9), ball(inner, side * 3.1, 3.1, 2.25, 2.5, 2.5, 1));
    head.add(pivot);
    return pivot;
  };
  const earL = ear(-1);
  const earR = ear(1);
  // The face, pressed onto the head from the front, as the flat drawing lays it out.
  head.updateMatrixWorld(true);
  const projector = new Vector3(0, faceY(FACE.y + FACE.h / 2), 11);
  const size = new Vector3(FACE.w * FACE_SCALE, FACE.h * FACE_SCALE, 22);
  head.add(new Mesh(new DecalGeometry(skull, projector, new Euler(), size), face));
  // Napping: a bubble that grows from its nose.
  const bubble = new Group();
  bubble.position.set(2.2, noseY, noseZ + 0.3);
  // Round from every side, so drawn as the flat one is (tint, rim, glint) on a sprite that always faces the viewer.
  const film = new Sprite(new SpriteMaterial({ map: bubbleTexture(), transparent: true, depthWrite: false }));
  film.position.set(2.6, -0.2, 3.2);
  film.scale.setScalar(5.6);
  bubble.add(film);
  bubble.visible = false;
  head.add(bubble);
  head.position.set(0, 11.7, 0.5);
  neck.add(head);
  breath.add(neck);

  return { fig, torso, breath, neck, armL, armR, legL, legR, bamboo, crown, leaves, napBamboo, earL, earR, bubble };
}

/* ---------------- the scene and its life ---------------- */

/* ---------------- its life ---------------- */

export const model: ModelFactory = ({ anisotropy }) => {
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = FACE.w * FACE.px;
  faceCanvas.height = FACE.h * FACE.px;
  const faceCtx = faceCanvas.getContext('2d')!;
  const faceTexture = new CanvasTexture(faceCanvas);
  faceTexture.colorSpace = SRGBColorSpace;
  faceTexture.anisotropy = anisotropy;
  const p = buildPanda(faceTexture);
  const gaze = new Euler();
  const turn = new Quaternion();
  const turn2 = new Quaternion();
  const turn3 = new Quaternion();

  const model: Model = {
    root: p.fig,
    bubble: p.bubble,
    config: {
      zs: { at: [0, 1, 2].map((i) => [15.6 + i * 4.2, 50 + i * 5, 6]), size: [1.6, 1.8, 2].map((w) => w * 2.4), nap: [-10, -14, 14] },
      notes: { at: [0, 1].map((i) => [20.8 + i * 5, 46.5 + i * 5.8, 6]), size: [3.4, 3].map((w) => w * 1.9) },
      shadow: { w: 34, d: 7.5, z: 2, napGrow: [0.5, 0.6], napZ: 3 },
      turn: { walk: 0.95, nap: NAP_TURN, yaw: 0.38, pitch: 0.2 },
    },
    drawFace(f: Face) {
      drawFace(faceCtx, f);
      faceTexture.needsUpdate = true;
    },
    apply(f) {
      const { t, motion, lie } = f;
      // The torso rises to stand, sways, leans into a walk, and tips forward to lie down.
      const rise = f.rise * STAND;
      const up = clamp01(rise / STAND);
      p.torso.position.set(f.shake, 1.6 + rise + lie * 11, -lie * 14);
      p.torso.rotation.set(f.forward * up + lie * 1.38, 0, -rad(f.sway));
      p.breath.scale.set(f.bx, f.by, f.bx);

      // The head: toward the pointer, tipped to wonder or to nod off, lifted to face the viewer lying down.
      // Lying down, the torso's tip is undone and the head turned back toward the viewer about the true vertical, its
      // chin down a touch and a cheek tipped toward the ground; then the gaze and the tilts, as when it sits.
      gaze.set(f.pitch, f.yaw, f.roll - rad(f.headRoll) + lie * 0.16, 'YXZ');
      p.neck.quaternion
        .setFromAxisAngle(X_AXIS, -lie * 1.38)
        .multiply(turn.setFromAxisAngle(Y_AXIS, -lie * NAP_TURN * 0.8))
        .multiply(turn2.setFromAxisAngle(X_AXIS, lie * 0.14))
        .multiply(turn3.setFromEuler(gaze));
      p.neck.position.z = 1 + lie * 9;
      p.earL.rotation.z = rad(f.perk * 7 + f.flickL);
      p.earR.rotation.z = -rad(f.perk * 7 + f.flickR);

      // Arms: resting, folded when cross, raised to wave (its palm turning out), lying forward under its chin to nap.
      const raiseL = f.raiseL;
      const raised = clamp01(raiseL / 100);
      const armL = p.armL.shoulder.rotation;
      armL.x = lerp(lerp(lerp(ARM_L.rest.x, ARM_L.cross.x, f.crossed), -0.12, raised) + f.swing * up, ARM_L.nap.x, lie);
      armL.z = lerp(lerp(ARM_L.rest.z, ARM_L.cross.z, f.crossed) - rad(raiseL), ARM_L.nap.z, lie);
      p.armL.twist.rotation.y = (-Math.PI / 2) * raised;
      p.armL.pads.visible = raised > 0.15;
      const armR = p.armR.shoulder.rotation;
      armR.x = lerp(lerp(ARM_R.rest.x, ARM_R.cross.x, f.crossed), ARM_R.nap.x, lie);
      armR.z = lerp(lerp(ARM_R.rest.z, ARM_R.cross.z, f.crossed) - rad(f.raiseR), ARM_R.nap.z, lie);
      // The bamboo is put away when cross, and laid down to hug when it naps.
      const held = (1 - smooth(0.15, 0.6, f.crossed)) * (1 - smooth(0.3, 0.7, lie));
      p.bamboo.scale.setScalar(Math.max(held, 1e-3));
      p.bamboo.visible = held > 0.01;
      const hug = smooth(0.3, 0.7, lie);
      p.napBamboo.scale.setScalar(Math.max(hug, 1e-3));
      p.napBamboo.visible = hug > 0.01;
      // Its leaves: a breeze and a flutter at rest, a rustle when it walks, jumps or flicks an ear.
      p.crown.rotation.z = -rad(f.rustle >= 0 ? keys(RUSTLE, f.rustle, IN_OUT) : motion ? keys(BREEZE, (t % 7) / 7, IN_OUT) : 0);
      p.leaves.forEach((leaf, i) => {
        const period = [3.6, 4.4, 5.2][i];
        const w = motion ? 0.5 - 0.5 * Math.cos((((t + i * 1.3) % period) / period) * Math.PI * 2) : 0;
        leaf.rotation.y = rad(-6 * w);
        leaf.rotation.x = [-0.15, 0.15, 0.25][i] + rad(4 * w);
      });

      // Legs: forward while it sits, down to stand, striding, kicking in the dance, stamping when cross, out behind it
      // when it lies down, and the back foot twitching in a dream.
      [p.legL, p.legR].forEach((leg, i) => {
        const side = i ? 1 : -1;
        const seated = 1 - up;
        const kick = i ? f.kickR : f.kickL;
        const stamp = i === 0 ? f.stomp * seated : 0;
        leg.rotation.x = lerp((-Math.PI / 2) * seated + f.stride[i] * up - f.tuck * 0.35 * seated - stamp * 0.3, NAP_LEG.x + (i ? rad(f.dream) * 2.5 : 0), lie);
        leg.rotation.y = lerp(side * SPLAY * seated, side * NAP_LEG.y, lie);
        leg.rotation.z = -rad(kick) * up;
        leg.position.y = 4.9 + f.step[i] * up + Math.abs(kick) * (2.5 / 16) * up + stamp * 2.2 + f.tuck * 1.5 * seated;
      });
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return { rise: r(p.torso.position.y - 1.6), armL: r(p.armL.shoulder.rotation.z), headYaw: r(p.neck.rotation.y) };
    },
  };
  return model;
};
