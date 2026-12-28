/**
 * What every companion's hand-built 3D model shares (runtime.ts runs them): the life it is posed from each frame
 * (LifeFrame), what a model gives the runtime (Model), the face it is told to show (Face), and the small pictures
 * every model uses: the Zs, the notes, the nap's bubble and the shadow.
 *
 * Units are the flat drawing's 64-unit grid: x across from its middle, y up from the ground under it, z toward the
 * viewer. A model is built from rounded shapes in code, with no files, painted and lit as its flat drawing is.
 */
import { CanvasTexture, SRGBColorSpace, type Object3D } from 'three';
import { C } from '../kit';
import { rad } from './motion';

/** How far the canvas reaches past the flat drawing's 64-unit box on every side (Cat.tsx sizes it to match). */
export const ROOM = 12;
/** The flat drawing's ground line, on the 64-unit grid (its shadow sits there). */
export const GROUND = 61.6;

export interface Face {
  eyes: 'open' | 'happy' | 'shut' | 'glare';
  /** A blink: 0 open … 1 shut. */
  lid: number;
  /** Where the pupils sit in their irises, in grid units. */
  px: number;
  py: number;
  mouth: 'smile' | 'grin' | 'frown';
  blush: number;
  /** The cheeks swelling when cross. */
  swell: number;
}

/**
 * The companion's life this frame, read from the state classes Cat.tsx and App.tsx put on the bubble's svg (as the
 * flat drawing's CSS reads them) and eased, so a model only has to pose its parts from these numbers. Motion values
 * follow the shared keyframes (motion.ts); each is at rest (0, or 1 for a scale, -1 for an act's progress) when its
 * act isn't playing, and all of them stay at rest under reduced motion.
 */
export interface LifeFrame {
  /** Clock time in ms (held still by a test's hold), seconds since the page began, and this frame's step in seconds. */
  now: number;
  t: number;
  dt: number;
  /** False under reduced motion: poses still change, nothing moves on its own. */
  motion: boolean;
  /** Whether a state class is on; how long ago a timed one arrived (s, or -1); an act's progress 0…1 (else -1). */
  on(c: string): boolean;
  age(c: string): number;
  once(c: string, seconds: number): number;
  walking: boolean;
  /** 1 walking right, -1 walking left. */
  dir: 1 | -1;
  carried: boolean;
  asleep: boolean;
  /** Asleep at its spot, lying down (asleep on its feet it only nods). */
  lying: boolean;
  angry: boolean;

  /* Poses it eases between, 0…1 unless said. */
  stand: number;
  lie: number;
  /** Which way the whole figure faces, radians about the vertical (turned to walk, a little aside to nap). */
  facing: number;
  crossed: number;
  /** Ears and brows: -1 drooping … 1 alert. */
  perk: number;
  /** The head turning toward the pointer and tipping (radians): yaw, pitch, and roll (a curious tilt, a doze nod). */
  yaw: number;
  pitch: number;
  roll: number;
  /** Where the pupils sit, in grid units, and a blink (0 open … 1 shut). */
  px: number;
  py: number;
  lid: number;
  /** The walk's cycle, 0…1 (600 ms, 340 ms hurrying). */
  gait: number;

  /* Motion this frame. */
  /** The whole figure: up off the ground (units), squash and stretch, and the dance's twirl (radians). */
  lift: number;
  sx: number;
  sy: number;
  spin: number;
  /** How far the torso has risen to stand, 1 = stood up (more while dancing and walking); `up` is it clamped to 0…1. */
  rise: number;
  up: number;
  /** For one that rests standing: the walk's and the dance's bob about its standing height, in the panda's units
   *  (8.5 = its standing height; + up, - a dip); 0 at rest. */
  bob: number;
  /** The torso's sway (degrees, the flat drawing's), its lean into a walk (radians) and a shudder when cross (units). */
  sway: number;
  forward: number;
  shake: number;
  /** Breathing: the chest's scale across and up. */
  bx: number;
  by: number;
  /** The left and right arm raised (degrees: ~115 is straight up), and an arm's swing as it walks (radians). */
  raiseL: number;
  raiseR: number;
  swing: number;
  /** Legs: tucked in a jump (0…1), a stamp when cross (0…1), dance kicks (degrees), and each leg's stride (radians,
   *  + behind) and step (units lifted) as it walks, [left, right]. */
  tuck: number;
  stomp: number;
  kickL: number;
  kickR: number;
  stride: [number, number];
  step: [number, number];
  /** The head bobbing in the dance (degrees). */
  headRoll: number;
  /** An ear flick's extra turn (degrees), left and right. */
  flickL: number;
  flickR: number;
  /** A rustle of whatever it carries or wears (its progress 0…1, else -1), and a foot twitching in a dream (degrees). */
  rustle: number;
  dream: number;
  /** Acts' progress, 0…1 while they play, else -1. */
  jump: number;
  hop: number;
  wave: number;
  stretch: number;
  hum: number;
  dance: number;
}

/** Where a model wants the runtime's sprites, shadow and turns. */
export interface ModelConfig {
  /** Each Z's start (rising from there while it sleeps) and size; and how far they shift once it lies down. */
  zs: { at: [number, number, number][]; size: number[]; nap: [number, number, number] };
  /** Each music note's start and size (hum, dance), and how far below that they pop in the dance (7, the panda's, if left out). */
  notes: { at: [number, number, number][]; size: number[]; danceLow?: number };
  /** The shadow: width and depth at rest, how far forward, how much it spreads (x, z) and moves forward lying down. */
  shadow: { w: number; d: number; z: number; napGrow: [number, number]; napZ: number };
  /**
   * How far it turns (radians) to walk and to nap, and how far its head follows the pointer (yaw, pitch per unit).
   * `stand`: how far it stays turned the way it was going while it stands still out on a stroll (looking about
   * before it walks on or heads home; carried, it keeps `walk`); 0 if left out, so it faces us. A gait drawn side
   * on stays side on there, as the flat drawing does, so give it about `walk`.
   */
  turn: { walk: number; nap: number; yaw: number; pitch: number; stand?: number };
}

export interface Model {
  /** The whole figure. The runtime lifts, squashes and turns it (lift, sx/sy, facing + spin); the model poses inside. */
  root: Object3D;
  config: ModelConfig;
  /** The nap's bubble, if it has one (a group whose first child is a sprite): the runtime shows, grows and fades it. */
  bubble?: Object3D;
  /** Poses the parts from this frame's life. */
  apply(f: LifeFrame): void;
  /** Redraws its face when the face changes (the runtime calls it only then). */
  drawFace?(face: Face): void;
  /** Extra numbers for tests. */
  state?(): Record<string, number>;
}

/** Builds a model. `anisotropy` is the GPU's best, for a face texture. */
export type ModelFactory = (env: { anisotropy: number }) => Model;

/** A small picture for a sprite: a Z to rise while it sleeps, or a note to rise while it hums. */
export function glyph(kind: 'z' | 'note'): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (kind === 'z') {
    ctx.strokeStyle = C.steel;
    ctx.lineWidth = 9;
    ctx.stroke(new Path2D('M14 14h36L14 50h36'));
  } else {
    ctx.fillStyle = C.marigold;
    ctx.strokeStyle = C.marigold;
    ctx.save();
    ctx.translate(22, 46);
    ctx.rotate(rad(-22));
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 6;
    ctx.stroke(new Path2D('M31 43V8q12 3.5 16 14'));
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** The nap's bubble, as the flat drawing paints it: a pale tint deepening to a blue rim, and a curl of light. */
export function bubbleTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(49, 44, 0, 49, 44, 70);
  g.addColorStop(0, 'rgb(255 255 255 / 0.35)');
  g.addColorStop(0.7, 'rgb(214 236 255 / 0.45)');
  g.addColorStop(1, 'rgb(156 196 238 / 0.7)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9cc4ee';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(64, 64, 38, rad(200), rad(250));
  ctx.stroke();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function shadowTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgb(18 23 41 / 0.34)');
  g.addColorStop(0.55, 'rgb(18 23 41 / 0.16)');
  g.addColorStop(1, 'rgb(18 23 41 / 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/* ---------------- the model ---------------- */
