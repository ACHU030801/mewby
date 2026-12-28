/**
 * The shared clock of a companion's life in 3D: CSS's easings and the keyframes of floating/companions/life.css, as
 * numbers, so a model moves on the same beats as the flat drawing (the panda's 3D model was the first to use them).
 */
export const rad = (deg: number) => (deg * Math.PI) / 180;
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Eases `cur` toward `target`, closing most of the gap in about 3 × tau seconds whatever the frame rate. */
export const approach = (cur: number, target: number, dt: number, tau: number) => target + (cur - target) * Math.exp(-dt / tau);

export type Ease = (t: number) => number;
/** CSS's cubic-bezier(), so the motion keeps floating.css's timing. */
export function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const x = (t: number) => ((ax * t + bx) * t + cx) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (p) => {
    if (p <= 0) return 0;
    if (p >= 1) return 1;
    let t = p;
    for (let i = 0; i < 8; i++) {
      const err = x(t) - p;
      const d = dx(t);
      if (Math.abs(err) < 1e-5 || Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    if (t < 0 || t > 1 || Math.abs(x(t) - p) > 1e-3) {
      let lo = 0;
      let hi = 1;
      t = p;
      for (let i = 0; i < 24; i++) {
        if (x(t) < p) lo = t;
        else hi = t;
        t = (lo + hi) / 2;
      }
    }
    return ((ay * t + by) * t + cy) * t;
  };
}
export const OUT = bezier(0.16, 1, 0.3, 1); // --ease-out
export const IN_OUT = bezier(0.42, 0, 0.58, 1);
export const IN = bezier(0.42, 0, 1, 1);
export const LIN: Ease = (t) => t;

/** One CSS keyframe: where (0…1), the value, and the easing from here to the next key (else the track's). */
export type Key = readonly [at: number, value: number, ease?: Ease];
export function keys(track: readonly Key[], p: number, ease: Ease): number {
  if (p <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    const [b, vb] = track[i];
    if (p <= b) {
      const [a, va, e] = track[i - 1];
      return va + (vb - va) * (e ?? ease)((p - a) / (b - a || 1));
    }
  }
  return track[track.length - 1][1];
}

/* ---------------- motion, from floating.css's keyframes ---------------- */

/* ---------------- motion, from the shared life's keyframes ---------------- */

// A note filed or a habit done: a jump, paw in the air and legs tucked (pd-jump, pd-cheer, pd-tuck, pd-shadow).
export const JUMP_Y: Key[] = [[0, 0], [0.16, 0], [0.46, 10], [0.62, 10], [0.86, 0], [1, 0]];
export const JUMP_SX: Key[] = [[0, 1], [0.16, 1.06], [0.46, 0.97], [0.62, 1], [0.86, 1.05], [1, 1]];
export const JUMP_SY: Key[] = [[0, 1], [0.16, 0.9], [0.46, 1.04], [0.62, 1], [0.86, 0.93], [1, 1]];
export const CHEER: Key[] = [[0, 0], [0.3, 115], [0.72, 115], [1, 0]];
export const TUCK: Key[] = [[0, 0], [0.4, 1], [0.64, 1], [1, 0]];
export const JUMP_SHADOW: Key[] = [[0, 1], [0.16, 1.06], [0.46, 0.72], [0.62, 0.72], [0.86, 1.05], [1, 1]];
export const JUMP_SHADE: Key[] = [[0, 1], [0.46, 0.55], [0.62, 0.55], [1, 1]];
// A little hop (cat-hop, pd-shadow-hop).
export const HOP_Y: Key[] = [[0, 0], [0.35, 7], [0.7, 0], [1, 0]];
export const HOP_SX: Key[] = [[0, 1], [0.35, 1], [0.7, 1.03], [1, 1]];
export const HOP_SY: Key[] = [[0, 1], [0.35, 1], [0.7, 0.95], [1, 1]];
export const HOP_SHADOW: Key[] = [[0, 1], [0.35, 0.82], [1, 1]];
export const HOP_SHADE: Key[] = [[0, 1], [0.35, 0.7], [1, 1]];
// Waving hello, the paw swinging beside its head (pd-wave); a stretch on waking (pd-stretch).
export const WAVE: Key[] = [[0, 0], [0.16, 112], [0.28, 96], [0.4, 114], [0.52, 96], [0.64, 114], [0.8, 106], [1, 0]];
export const STRETCH: Key[] = [[0, 0], [0.35, 120], [0.65, 120], [1, 0]];
// Humming: swaying side to side (pd-hum).
export const HUM: Key[] = [[0, 0], [0.125, -4], [0.375, 4], [0.625, -4], [0.875, 4], [1, 0]];
// The happy dance, in beats of 12.5% (pd-dance and the rest).
export const BEATS_DOWN = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75];
export const BEATS_UP = [0.1875, 0.3125, 0.4375, 0.5625, 0.6875];
export const DANCE_RISE: Key[] = [
  [0, 0, OUT],
  [0.08, 8.5],
  ...[...BEATS_DOWN.map((at) => [at, 7, OUT] as Key), ...BEATS_UP.map((at) => [at, 9.8, IN] as Key)].sort((a, b) => a[0] - b[0]),
  [0.82, 11],
  [0.9, 8.5, IN_OUT],
  [1, 0],
];
export const lean = (deg: number): Key[] => [
  [0, 0],
  [0.08, 0],
  ...[...BEATS_DOWN.map((at, i) => [at, i % 2 ? -deg : deg] as Key), ...BEATS_UP.map((at) => [at, 0] as Key)].sort((a, b) => a[0] - b[0]),
  [0.8, 0],
  [1, 0],
];
export const DANCE_LEAN = lean(-6);
export const DANCE_HEAD = lean(8);
export const kick = (beats: number[], deg: number): Key[] => {
  const out: Key[] = [[0, 0]];
  for (const at of beats) out.push([at - 0.0625, 0], [at, deg], [at + 0.0625, 0]);
  out.push([1, 0]);
  return out;
};
export const KICK_LEFT = kick([0.25, 0.5, 0.75], 16);
export const KICK_RIGHT = kick([0.125, 0.375, 0.625], -16);
export const DANCE_PAW: Key[] = [
  [0, 0],
  [0.08, 120],
  ...[...BEATS_DOWN.map((at) => [at, 138] as Key), ...BEATS_UP.map((at) => [at, 112] as Key)].sort((a, b) => a[0] - b[0]),
  [0.82, 150],
  [0.92, 150],
  [1, 0],
];
export const DANCE_STALK: Key[] = [[0, 0], [0.125, -18], [0.25, -1], [0.375, -18], [0.5, -1], [0.625, -18], [0.75, -1], [0.9, -10], [1, 0]];
export const TWIRL: Key[] = [[0, 0], [0.76, 0], [0.92, Math.PI * 2], [1, Math.PI * 2]];
// One stride of a leg (pd-stride): behind (0), lifted and swinging through (0.25), ahead (0.5), back along the ground.
export const STRIDE: Key[] = [[0, 0.3, bezier(0.3, 0, 0.6, 1)], [0.25, -0.035, bezier(0.4, 0, 0.7, 1)], [0.5, -0.3, LIN], [1, 0.3]];
export const STEP: Key[] = [[0, 0, bezier(0.3, 0, 0.6, 1)], [0.25, 3, bezier(0.4, 0, 0.7, 1)], [0.5, 0], [1, 0]];
// The body over the legs (pd-gait): lowest as each foot lands, highest as the other passes, rocking onto it.
export const GAIT_RISE: Key[] = [[0, 7.9, OUT], [0.25, 9.6, IN], [0.5, 7.9, OUT], [0.75, 9.6, IN], [1, 7.9]];
export const GAIT_ROCK: Key[] = [[0, 0, OUT], [0.25, 2.5, IN], [0.5, 0, OUT], [0.75, -2.5, IN], [1, 0]];
// Cross: a stamp of the foot, twice, with a shudder, then a huff (pd-stomp, pd-shake, pd-huff), every 3.2 seconds.
export const STOMP: Key[] = [[0, 0], [0.06, 1], [0.11, 0], [0.17, 1], [0.22, 0], [1, 0]];
export const SHAKE: Key[] = [[0, 0], [0.105, 0], [0.115, -0.7], [0.125, 0.7], [0.135, 0], [0.215, 0], [0.225, -0.7], [0.235, 0.7], [0.245, 0], [1, 0]];
export const HUFF: Key[] = [[0, 0], [0.34, 0], [0.56, 1, IN], [0.66, 0], [1, 0]];
// Its leaves: a breeze (pd-breeze), each leaf's flutter (pd-flutter), and a rustle (av-leaf).
export const BREEZE: Key[] = [[0, 0], [0.3, -3.5], [0.65, 2], [1, 0]];
export const RUSTLE: Key[] = [[0, 0], [0.3, -9], [0.65, 5], [1, 0]];
// An ear flick (av-flick-left/right).
export const FLICK: Key[] = [[0, 0], [0.3, 20], [1, 0]];
// Napping: a bubble at its nose over three breaths (pd-bubble), and a dreaming foot (pd-dream).
export const BUBBLE: Key[] = [[0, 0.1], [0.167, 0.1], [0.175, 0.12], [0.333, 0.8], [0.5, 0.3], [0.667, 0.95], [0.833, 0.35], [0.98, 1.35, LIN], [1, 1.7]];
export const BUBBLE_SHOW: Key[] = [[0, 0], [0.167, 0], [0.175, 1], [0.98, 1], [1, 0]];
export const DREAM: Key[] = [[0, 0], [0.84, 0], [0.87, -10], [0.9, 3], [0.93, -10], [1, 0]];
// A Z or a note rising and fading (pd-z, pd-note).
export const RISE_SHOW: Key[] = [[0, 0], [0.2, 1], [0.7, 1], [1, 0]];
