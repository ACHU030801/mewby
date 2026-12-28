import './life.css';
import { C, EyeClips, Eyes, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the snake: a green snake coiled up, its head raised, darker green spots, a forked tongue that flicks ----------
   Painted rather than flat, like the whole panda: soft light from the upper left on its coils and its head, a darker
   edge away from it, a sheen along its scales, a pale cream belly band down the front of its neck into its chin, warm
   marigold eyes that glow with two sparkles, rosy cheeks and a soft shadow under it. Its own gradients, so no av-fur.
   At rest it sits in two coils facing us (the upper coil, the neck rising out of its middle, and the bottom coil, av-seat,
   which the rest sits on), breathing (av-breath, the coils swelling). Its tail tip is its arm (av-arm-left): a tapered
   stroke along one centreline whose d its life.css moves, curled on the ground by the bottom coil at rest, rising
   beside its head to wave, to cheer in a jump and to dance, and stretched out long on waking. It has no ears: its
   tongue flicks out to taste the air instead, and its head lifts a touch with --perk. Parts only that life shows start
   hidden: for a nap, its coils laid low (av-nap, behind its head) with the tail tip peeking out at the other side
   (av-dream, which twitches in a dream), eyes shut (av-shut), Zs (av-zzz) and a bubble at its nose (av-bubble), while
   the raised body (av-up) goes and its head is laid down on the coils; an open grin (av-grin), notes to hum (av-notes),
   and for a habit left waiting, the tail tip held up and rattling (av-crossed, while av-arms goes), heavy brows over
   eyes cut flat (av-glare, in place of its eyes) and a frown (av-frown), its head drawn back and its coils pulled tight
   (sn-roll).
   To stroll it uncoils and slithers side on (av-side, gaits/slither.css): its body one centreline of strokes
   (av-spine: shading, belly band, spots and sheen, tapering to the tail), a wave running down it from head to tail,
   the head (av-side-head) held up and steady with its own face, and Zs of its own for dozing on the way. */

export const snakeEyes: EyeSpec[] = [24.2, 39.8].map((cx) => ({
  cx,
  cy: 17.4,
  rx: 4.3,
  ry: 4.7,
  pupil: { rx: 1.75, ry: 2.9 },
  glint: { dx: 1.35, dy: -1.7, r: 1.1 },
  glint2: { dx: -1.25, dy: 1.55, r: 0.5 },
}));

/** Side on, facing right: the near eye. */
const SIDE_EYE: EyeSpec[] = [
  { cx: 51.4, cy: 23.4, rx: 3.9, ry: 4.3, pupil: { rx: 1.6, ry: 2.7 }, glint: { dx: 1.25, dy: -1.55, r: 1 }, glint2: { dx: -1.1, dy: 1.45, r: 0.46 } },
];

export const SNAKE = {
  light: '#ffffff',
  skinLight: '#93e4aa',
  skin: '#3fb276',
  skinDeep: '#1f7548',
  skinDeeper: '#175c39',
  spot: '#1a6640',
  spotEdge: '#25814f',
  belly: '#fbfbe6',
  bellyShade: '#dfeab4',
  line: '#154a2f',
  irisLight: '#ffe6a3',
  irisDeep: '#c27812',
  blush: '#ff8ba2',
  mouth: '#4a1a2a',
  tongue: '#ff7d8f',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

// The coils, facing us: two fat rings, one on the other, the lower in front; the neck rises out of the middle of the
// upper one.
const ROLL1 = 'M14.4 49.4C22 48.4 42 48.4 49.6 49.4C54.2 50 56.6 52.8 56.6 55.8C56.6 59.4 53.8 61.6 49.8 61.6H14.2C10.2 61.6 7.4 59.4 7.4 55.8C7.4 52.8 9.8 50 14.4 49.4Z';
const ROLL2 = 'M20 39.4C26 38.6 38 38.6 44 39.4C47.8 39.9 49.8 42.4 49.8 45.2C49.8 48.6 47.4 50.6 44 51H20C16.6 50.6 14.2 48.6 14.2 45.2C14.2 42.4 16.2 39.9 20 39.4Z';
// Napping, the upper coil lies lower and to one side, under its head.
const ROLL2_LOW = 'M25.6 43.4C31.6 42.6 41.6 42.6 47.6 43.4C51.4 43.9 53.8 46 53.8 48.6C53.8 51.4 51.4 52.8 48 53.2H25.6C22.2 52.8 19.8 51.2 19.8 48.6C19.8 46 21.8 43.9 25.6 43.4Z';
const ROLL1_SPOTS: [number, number, number, number][] = [
  [13.2, 53.6, 1.3, 1.5],
  [20.8, 52.8, 2.2, 1.6],
  [29.6, 53.4, 2.4, 1.7],
  [38.6, 52.8, 2.3, 1.6],
  [47, 53.4, 2.1, 1.6],
  [53.4, 53.9, 1.2, 1.4],
];
const ROLL2_SPOTS: [number, number, number, number][] = [
  [18.4, 43.4, 1.3, 1.4],
  [25.2, 42.8, 2.1, 1.5],
  [33.2, 43.2, 2.2, 1.5],
  [41.2, 42.8, 2.1, 1.5],
  [47, 43.6, 1.2, 1.4],
];
const ROLL2_LOW_SPOTS: [number, number, number, number][] = [
  [30.4, 46.6, 2.1, 1.5],
  [38.6, 46.2, 2.2, 1.5],
  [46.4, 46.8, 2, 1.5],
  [52, 47.6, 1.1, 1.3],
];

/** The tail tip's centreline in its poses, from its root (hidden behind the bottom coil) to the tip; life.css moves
 *  its d between them, so each has the same commands. */
export const TAIL = {
  rest: 'M12.4 57.4C9 58.4 5.6 60.4 3.8 58C2.4 56 3.6 53.2 6 53.8',
  cross: 'M12.4 57.4C7.8 56.8 4.6 51 5 45.6C5.4 41.6 6.6 38.6 8.6 36.6',
};

/** Its body side on, standing still: the neck down from under its head, then along the ground to the tail tip (the
 *  first of the slither's frames, which life.css lists). */
export const SPINE =
  'M46 32C40 41 55 56.7 39.6 56.7C38.2 56.7 37.2 56.7 36 56.1C34.9 55.4 33.7 53.3 32.5 52.7C31.3 52.1 30.1 52 28.9 52.5C27.7 53 26.5 54.8 25.4 55.6C24.2 56.5 23 57.4 21.8 57.6C20.6 57.7 19.4 56.9 18.2 56.4C17.1 55.9 15.9 54.9 14.7 54.8C13.5 54.7 12.3 55.2 11.1 55.9C9.9 56.5 8.7 58 7.6 58.8C6.4 59.5 5.2 59.8 4 60.3';
// The neck side on never moves: its belly band down the front and the sheen down its back.
const NECK_BELLY =
  'M47.8 34.7C47.8 35.1 47.4 36.4 47.4 37.3C47.4 38.3 47.5 39.5 47.7 40.6C47.9 41.8 48.2 43.1 48.5 44.3C48.8 45.5 49.2 46.8 49.4 48.1C49.6 49.4 49.8 50.6 49.7 52C49.6 53.3 49.3 54.8 48.5 56C47.7 57.1 46.4 58.2 44.9 58.8C43.4 59.4 40.5 59.5 39.6 59.6';
const NECK_SHEEN = 'M41.3 35.8C41.3 36.4 41.2 38.5 41.3 39.8C41.4 41.1 41.7 42.4 42 43.6C42.2 44.8 42.5 46 42.8 47C43 48.1 43.3 49.1 43.4 49.9C43.5 50.7 43.5 51.5 43.5 51.9';

// The cross face: a heavy brow slanting down to the snout over each eye, the eye cut flat beneath it with the pupil
// pressed up under the lid, and creases between the brows.
const GLARE = {
  eye: 'M19.8 15.4L29 18.6C28.8 21.4 26.8 22.8 24.6 22.8C21.8 22.8 19.8 20.4 19.8 15.4Z',
  brow: 'M18.2 13C21.6 12 26.6 14 30.8 17.2L29.8 19.4C26 17.2 21.8 16 18.8 15.9C17.8 15.1 17.6 13.8 18.2 13Z',
  lines: 'M30.4 16.2C31 15.6 31.2 14.8 31 14',
};
const SIDE_GLARE = {
  eye: 'M47.4 21.4L56 24.4C55.6 27 53.8 28.2 51.8 28.2C49.2 28.2 47.4 25.8 47.4 21.4Z',
  brow: 'M46 19C49.4 18.2 53.8 19.4 57.4 22.2L56.4 24.2C53 22.4 49.8 21.6 46.6 21.8C45.6 21 45.4 19.8 46 19Z',
};

/** How a tube tapers: [width, where that width ends along it (of 100)]. Full width to `from`, then down to `tip` at the
 *  end in small steps, so no step shows. */
type Taper = [number, number][];
const taper = (full: number, from: number, tip: number, steps = 8): Taper => [
  [full, from],
  ...Array.from({ length: steps }, (_, i): [number, number] => [
    +(full - ((full - tip) * (i + 1)) / steps).toFixed(2),
    +(from + ((100 - from) * (i + 1)) / steps).toFixed(1),
  ]),
];
const TAIL_TAPER = taper(5.8, 30, 1.8);
const SPINE_TAPER = taper(9.6, 58, 2);
// Spots down the back of the neck side on (it never moves).
const NECK_SPOTS: [number, number, number, number][] = [
  [43.2, 38.4, 1.5, 1.9],
  [44, 43.8, 1.6, 2],
  [45.1, 49, 1.6, 1.9],
];

/** A dash pattern of round dots along a path of length 100: count dots, step apart, the first at start. */
const dots = (start: number, step: number, count: number) => ({
  strokeDasharray: [...Array(count - 1).fill(`0 ${step}`), '0 200'].join(' '),
  strokeDashoffset: -start,
});

/** A tapered, shaded tube along one centreline: a darker edge (shade), then the lit body over it, a little narrower and
 *  nudged toward the light so the edge shows only away from it. Every layer is the same path, so one animated d moves
 *  them all. */
function Tube({ d, taper, className, shade, body }: { d: string; taper: Taper; className: string; shade: string; body: string }) {
  const layer = (w: number, end: number, stroke: string, key: string, nudge = 0) => (
    <path
      key={key}
      className={className}
      d={d}
      pathLength={100}
      {...round}
      stroke={stroke}
      strokeWidth={w}
      strokeDasharray={end < 100 ? `${end} 200` : undefined}
      transform={nudge ? `translate(${-nudge} ${-nudge})` : undefined}
    />
  );
  const edge = (w: number) => Math.min(0.9, 0.22 * w);
  return (
    <>
      {taper.map(([w, end]) => layer(w, end, shade, `s${end}`))}
      {taper.map(([w, end]) => layer(w - edge(w), end, body, `b${end}`, +(edge(w) / 2).toFixed(2)))}
    </>
  );
}

function SnakeArt({ uid }: { uid: string }) {
  const p = SNAKE;
  const id = (name: string) => `${uid}-sn-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const roll = url('roll');
  const spot = url('spot');
  const spots = (row: [number, number, number, number][]) =>
    row.map(([cx, cy, rx, ry]) => <ellipse key={`${cx}`} cx={cx} cy={cy} rx={rx} ry={ry} fill={spot} />);
  // The tail tip: a tube whose d life.css moves, and a sheen along its lit side.
  const tail = (d: string, cls: string) => (
    <>
      <Tube d={d} taper={TAIL_TAPER} className={cls} shade={p.skinDeep} body={url('tube')} />
      <path className={cls} d={d} pathLength={100} {...round} stroke={p.light} strokeWidth="0.8" strokeDasharray="0 22 40 200" opacity="0.45" transform="translate(-1 -1)" />
    </>
  );
  return (
    <>
      <EyeClips uid={uid} eyes={snakeEyes} />
      <EyeClips uid={`${uid}-sd`} eyes={SIDE_EYE} />
      <defs>
        <radialGradient id={id('skin')} cx="0.34" cy="0.22" r="0.9">
          <stop offset="0" stopColor={p.skinLight} />
          <stop offset="0.55" stopColor={p.skin} />
          <stop offset="1" stopColor={p.skinDeep} />
        </radialGradient>
        <radialGradient id={id('roll')} cx="0.3" cy="0.1" r="0.95">
          <stop offset="0" stopColor={p.skinLight} />
          <stop offset="0.5" stopColor={p.skin} />
          <stop offset="1" stopColor={p.skinDeep} />
        </radialGradient>
        <linearGradient id={id('neck')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.skinLight} />
          <stop offset="0.45" stopColor={p.skin} />
          <stop offset="1" stopColor={p.skinDeep} />
        </linearGradient>
        {/* The tubes (the tail tip, the body side on): lighter the higher they reach. */}
        <linearGradient id={id('tube')} gradientUnits="userSpaceOnUse" x1="0" y1="22" x2="0" y2="62">
          <stop offset="0" stopColor={p.skinLight} />
          <stop offset="0.6" stopColor={p.skin} />
          <stop offset="1" stopColor={p.skin} />
        </linearGradient>
        <linearGradient id={id('belly')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.belly} />
          <stop offset="1" stopColor={p.bellyShade} />
        </linearGradient>
        <radialGradient id={id('spot')} cx="0.42" cy="0.4" r="0.6">
          <stop offset="0" stopColor={p.spot} />
          <stop offset="0.7" stopColor={p.spot} />
          <stop offset="1" stopColor={p.spotEdge} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.irisLight} />
          <stop offset="0.5" stopColor={C.marigold} />
          <stop offset="1" stopColor={p.irisDeep} />
        </radialGradient>
        <radialGradient id={id('muzzle')}>
          <stop offset="0" stopColor={p.light} stopOpacity="0.5" />
          <stop offset="0.6" stopColor={p.light} stopOpacity="0.28" />
          <stop offset="1" stopColor={p.light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('hollow')}>
          <stop offset="0" stopColor={p.skinDeeper} stopOpacity="0.55" />
          <stop offset="1" stopColor={p.skinDeeper} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('sheen')}>
          <stop offset="0" stopColor={p.light} stopOpacity="0.5" />
          <stop offset="1" stopColor={p.light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={p.blush} />
          <stop offset="1" stopColor={p.blush} stopOpacity="0" />
        </radialGradient>
        {[0, 1].map((i) => (
          <clipPath id={id(`glare-${i}`)} key={i}>
            <path d={i ? mirror(GLARE.eye) : GLARE.eye} />
          </clipPath>
        ))}
        <clipPath id={id('glare-side')}>
          <path d={SIDE_GLARE.eye} />
        </clipPath>
        <radialGradient id={id('bubble')} cx="0.38" cy="0.34" r="0.7">
          <stop offset="0" stopColor={p.light} stopOpacity="0.35" />
          <stop offset="0.7" stopColor={p.bubble} stopOpacity="0.45" />
          <stop offset="1" stopColor={p.bubbleRim} stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id={id('shadow')}>
          <stop offset="0" stopColor={C.deep} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.deep} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="23" ry="2.4" fill={url('shadow')} />
      <g className="av-body">
        {/* Side on, facing right, slithering (gaits/slither.css): the body one centreline of strokes from under the
            head down the neck and along the ground to the tail tip, so one moving d carries its shading, belly band,
            spots and sheen; the neck's own belly band and sheen, which never move; the head held up. */}
        <g className="av-side" opacity="0">
          <Tube d={SPINE} taper={SPINE_TAPER} className="av-spine" shade={p.skinDeep} body={url('tube')} />
          {/* Along the trunk (from where the neck meets the ground) its belly band below, spots and a sheen above. */}
          <path className="av-spine" d={SPINE} pathLength={100} {...round} stroke={url('belly')} strokeWidth="2.6" strokeDasharray="0 40 28 200" transform="translate(0 2.9)" />
          <path className="av-spine" d={SPINE} pathLength={100} {...round} stroke={url('belly')} strokeWidth="1.8" strokeDasharray="0 68 12 200" transform="translate(0 2)" />
          <path className="av-spine" d={SPINE} pathLength={100} {...round} stroke={spot} strokeWidth="3" {...dots(45, 7.5, 5)} transform="translate(0 -1.1)" />
          <path className="av-spine" d={SPINE} pathLength={100} {...round} stroke={spot} strokeWidth="1.9" {...dots(81, 5.5, 3)} transform="translate(0 -.5)" />
          <path className="av-spine" d={SPINE} pathLength={100} {...round} stroke={p.light} strokeWidth="1.1" strokeDasharray="0 43 9 3 8 3 6 200" opacity="0.4" transform="translate(-.4 -3.2)" />
          <path d={NECK_BELLY} {...round} stroke={url('belly')} strokeWidth="3" />
          <path d={NECK_SHEEN} {...round} stroke={p.light} strokeWidth="1.2" opacity="0.4" />
          {spots(NECK_SPOTS)}
          <g className="av-side-head">
            <g transform="matrix(1.15 0 0 1.15 -9.33 -3.89)">
            <path
              d="M41.6 18.2C45.6 15.2 53.4 14.6 57.8 18.6C60.6 21.2 61.6 24.6 61 27.6C60.2 31 57 33.4 52.8 34.2C48.4 35 43.4 34.2 40.6 31.6C38 29.4 37.4 25.6 38.2 22.8C38.8 20.8 40 19.2 41.6 18.2Z"
              fill={url('skin')}
            />
            <path d="M44.6 32.2C48 33.6 53.4 33.6 57.6 31.4C55.6 33.3 53.2 34.1 50.4 34.3C48 34.4 46 33.6 44.6 32.2Z" fill={url('belly')} />
            <ellipse cx="45" cy="19.4" rx="4.6" ry="2.1" transform="rotate(-24 45 19.4)" fill={url('sheen')} />
            <ellipse cx="43.4" cy="20.4" rx="1.8" ry="1.1" transform="rotate(-30 43.4 20.4)" fill={spot} />
            <ellipse cx="48.6" cy="17.8" rx="2" ry="1.1" transform="rotate(-8 48.6 17.8)" fill={spot} />
            <circle cx="40.6" cy="24.6" r="1" fill={spot} />
            <g className="av-face">
              <Eyes uid={`${uid}-sd`} eyes={SIDE_EYE} iris={url('iris')} ring={p.skinDeeper} />
              <path className="av-happy" d="M47.6 24.2Q51.4 20 55.2 24.2" {...round} stroke={p.line} strokeWidth="1.7" />
              <path className="av-shut" opacity="0" d="M47.6 23.4Q51.4 26.8 55.2 23.4" {...round} stroke={p.line} strokeWidth="1.4" />
              <g className="av-glare" opacity="0">
                <path d={SIDE_GLARE.eye} fill={url('iris')} />
                <g clipPath={url('glare-side')}>
                  <g className="av-look-left">
                    <circle cx="52.2" cy="24.6" r="2.1" fill={C.ink} />
                    <circle cx="53" cy="24.9" r="0.45" fill={p.light} />
                  </g>
                </g>
                <path d={SIDE_GLARE.brow} fill={p.line} />
              </g>
              <g className="av-blush">
                <ellipse cx="47.6" cy="28.8" rx="3" ry="1.9" fill={url('blush')} opacity="0.7" />
              </g>
              <ellipse cx="59.2" cy="24.4" rx="0.6" ry="0.45" fill={p.line} />
              <path className="av-smile" d="M51.2 29.6Q55.6 31.6 60 27.8" {...round} stroke={p.line} strokeWidth="1" />
              <g className="av-grin" opacity="0">
                <path d="M51.2 29.4Q55.8 31 60.2 27.6C60 31.2 58 33.2 55.6 33.2C53.4 33.2 51.8 31.6 51.2 29.4Z" fill={p.mouth} />
                <path d="M53.4 32.2C54.2 31.4 55.4 31.1 56.6 31.4C57.4 31.6 57.8 32.2 57.6 32.6C56.6 33.2 54.6 33.3 53.4 32.2Z" fill={p.tongue} />
              </g>
              <path className="av-frown" opacity="0" d="M52.2 31.6Q55.8 28.8 59.6 30.2" {...round} stroke={p.line} strokeWidth="1.1" />
              <path className="sn-side-tongue" d="M60.4 28.8h3.2m0 0 1.5-1.4m-1.5 1.4 1.5 1.4" {...round} stroke={C.tomato} strokeWidth="1.05" />
            </g>
            </g>
          </g>
          <g className="av-zzz" opacity="0">
            <path d="M44.4 11.6h2.4l-2.4 2.8h2.4" {...round} stroke={C.steel} strokeWidth="1.5" />
            <path d="M47.4 6.6h3l-3 3.4h3" {...round} stroke={C.steel} strokeWidth="1.7" />
            <path d="M51 .8h3.6l-3.6 4h3.6" {...round} stroke={C.steel} strokeWidth="1.9" />
          </g>
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              {/* The neck, rising out of the middle of the upper coil, its belly band facing us, the scales across it. */}
              <path d="M26 18C25.8 27 25.4 35 23.4 42H40.6C38.6 35 38.2 27 38 18Z" fill={url('neck')} />
              <path d="M28.6 24C28.4 31 28.2 36 27.6 42H36.4C35.8 36 35.6 31 35.4 24Z" fill={url('belly')} />
              <path d="M28.4 33.4Q32 34.3 35.6 33.4M28.3 36.6Q32 37.5 35.7 36.6M28.2 39.8Q32 40.7 35.8 39.8" {...round} stroke={p.bellyShade} strokeWidth="0.6" />
              <path d="M26.6 27.6C26.4 31 26.2 34.4 26 37.6" {...round} stroke={p.light} strokeWidth="0.9" opacity="0.35" />
              <ellipse cx="32" cy="40.4" rx="8.4" ry="2.6" fill={url('hollow')} />
              <g className="sn-roll">
                <path d={ROLL2} fill={roll} />
                {spots(ROLL2_SPOTS)}
                <path d="M17.6 42.4C21.4 40.8 26 40.4 30 40.4" {...round} stroke={p.light} strokeWidth="1.1" opacity="0.45" />
              </g>
              <g className="av-arms">
                <g className="av-arm-left">{tail(TAIL.rest, 'sn-tail')}</g>
              </g>
              {/* Cross: the tail tip held up beside the coils, rattling now and then (life.css), with a buzz at its tip. */}
              <g className="av-crossed" opacity="0">
                <g className="sn-rattle">
                  {tail(TAIL.cross, 'sn-tail-up')}
                  <path className="sn-buzz" d="M4.2 35.4Q3 37.4 3.8 39.6M12.8 35Q14 37 13.4 39.2M2.2 34Q.6 37.2 1.8 40.6" {...round} stroke={p.skinDeep} strokeWidth="0.8" />
                </g>
              </g>
              <g className="av-seat">
                <g className="sn-roll">
                  <path d={ROLL1} fill={roll} />
                  {spots(ROLL1_SPOTS)}
                  <path d="M11.4 52.4C16 50.6 24 50 31 50.2" {...round} stroke={p.light} strokeWidth="1.2" opacity="0.45" />
                </g>
              </g>
            </g>
            {/* Napping: its coils laid low, the upper one off to the side under its head, and the tail tip peeking out
                at the other end, curled on the ground, twitching in a dream. */}
            <g className="av-nap" opacity="0">
              <path d={ROLL2_LOW} fill={roll} />
              {spots(ROLL2_LOW_SPOTS)}
              <path d="M31 45.6C35 44.4 40 44.2 44 44.4" {...round} stroke={p.light} strokeWidth="1.1" opacity="0.45" />
              <g className="av-dream">{tail(mirror(TAIL.rest), 'sn-tail-dream')}</g>
              <path d={ROLL1} fill={roll} />
              {spots(ROLL1_SPOTS)}
              <path d="M11.4 52.4C16 50.6 24 50 31 50.2" {...round} stroke={p.light} strokeWidth="1.2" opacity="0.45" />
            </g>
            <g className="av-head">
              <g className="sn-lift">
                <path d="M32 6C41.8 6 49.8 10.6 50.2 17.6C50.6 24.6 42.6 30.6 32 30.6C21.4 30.6 13.4 24.6 13.8 17.6C14.2 10.6 22.2 6 32 6Z" fill={url('skin')} />
                <ellipse cx="24.4" cy="10.4" rx="6.4" ry="2.8" transform="rotate(-20 24.4 10.4)" fill={url('sheen')} />
                <ellipse cx="32" cy="9.3" rx="2.6" ry="1.35" fill={spot} />
                <ellipse cx="25.8" cy="10.9" rx="1.7" ry="1.05" transform="rotate(-22 25.8 10.9)" fill={spot} />
                <ellipse cx="38.2" cy="10.9" rx="1.7" ry="1.05" transform="rotate(22 38.2 10.9)" fill={spot} />
                <circle cx="20.6" cy="13.6" r="0.9" fill={spot} />
                <circle cx="43.4" cy="13.6" r="0.9" fill={spot} />
                <g className="av-face">
                  <path d="M26.4 28.8C28.2 29.3 30 29.5 32 29.5S35.8 29.3 37.6 28.8C36 30 34.2 30.6 32 30.6S28 30 26.4 28.8Z" fill={url('belly')} />
                  <ellipse cx="32" cy="24.4" rx="8" ry="4.6" fill={url('muzzle')} />
                  <Eyes uid={uid} eyes={snakeEyes} iris={url('iris')} ring={p.skinDeeper} />
                  <path className="av-happy" d="M20.4 18.4Q24.2 14.2 28 18.4M36 18.4Q39.8 14.2 43.6 18.4" {...round} stroke={p.line} strokeWidth="1.8" />
                  <path className="av-shut" opacity="0" d="M20.4 17.4Q24.2 21 28 17.4M36 17.4Q39.8 21 43.6 17.4" {...round} stroke={p.line} strokeWidth="1.5" />
                  <g className="av-glare" opacity="0">
                    {[24.6, 39.4].map((cx, i) => (
                      <g className="av-eye" key={i}>
                        <path d={i ? mirror(GLARE.eye) : GLARE.eye} fill={url('iris')} />
                        <g clipPath={url(`glare-${i}`)}>
                          <g className={i ? 'av-look-right' : 'av-look-left'}>
                            <circle cx={cx} cy="18.6" r="2.2" fill={C.ink} />
                            <circle cx={cx + 0.8} cy="18.9" r="0.45" fill={p.light} />
                          </g>
                        </g>
                      </g>
                    ))}
                    <path d={GLARE.brow} fill={p.line} />
                    <path d={mirror(GLARE.brow)} fill={p.line} />
                    <path d={`${GLARE.lines}${mirror(GLARE.lines)}`} {...round} stroke={p.line} strokeWidth="0.6" />
                  </g>
                  <g className="av-blush">
                    <ellipse cx="18.2" cy="24.2" rx="3.4" ry="2.1" fill={url('blush')} opacity="0.7" />
                    <ellipse cx="45.8" cy="24.2" rx="3.4" ry="2.1" fill={url('blush')} opacity="0.7" />
                  </g>
                  <ellipse cx="29.8" cy="22.8" rx="0.6" ry="0.42" transform="rotate(-20 29.8 22.8)" fill={p.line} />
                  <ellipse cx="34.2" cy="22.8" rx="0.6" ry="0.42" transform="rotate(20 34.2 22.8)" fill={p.line} />
                  <path className="av-smile" d="M27 25.6Q32 29.4 37 25.6" {...round} stroke={p.line} strokeWidth="1" />
                  <g className="av-grin" opacity="0">
                    <path d="M26.8 25.4Q32 26.8 37.2 25.4C36.6 28.6 34.6 30.2 32 30.2C29.4 30.2 27.4 28.6 26.8 25.4Z" fill={p.mouth} />
                    <path d="M29.4 29C30.2 28.2 31 27.9 32 27.9S33.8 28.2 34.6 29C33.8 29.8 32.9 30.1 32 30.1S30.2 29.8 29.4 29Z" fill={p.tongue} />
                  </g>
                  <path className="av-frown" opacity="0" d="M28.2 28.2Q32 25.4 35.8 28.2" {...round} stroke={p.line} strokeWidth="1.1" />
                  <path className="av-tongue" d="M32 27.6v4.4m0 0-1.5 1.9m1.5-1.9 1.5 1.9" {...round} stroke={C.tomato} strokeWidth="1.1" />
                  {/* Napping: a little bubble from its nose, growing as it breathes out. */}
                  <g className="av-bubble" opacity="0">
                    <circle cx="37.4" cy="24.6" r="2.6" fill={url('bubble')} stroke={p.bubbleRim} strokeWidth="0.4" />
                    <path d="M36.1 23.4Q36.6 22.6 37.5 22.5" {...round} stroke={p.light} strokeWidth="0.55" />
                  </g>
                </g>
              </g>
            </g>
            <g className="av-zzz" opacity="0">
              <path d="M38.6 28.4h2.4l-2.4 2.8h2.4" {...round} stroke={C.steel} strokeWidth="1.5" />
              <path d="M42.4 23.4h3l-3 3.4h3" {...round} stroke={C.steel} strokeWidth="1.7" />
              <path d="M46.6 17.6h3.6l-3.6 4h3.6" {...round} stroke={C.steel} strokeWidth="1.9" />
            </g>
            <g className="av-notes" opacity="0">
              <g>
                <ellipse cx="52.4" cy="13.4" rx="1.5" ry="1.1" transform="rotate(-22 52.4 13.4)" fill={C.marigold} />
                <path d="M53.7 12.9V7.8q1.7.5 2.3 2.3" {...round} stroke={C.marigold} strokeWidth="0.9" />
              </g>
              <g>
                <ellipse cx="57.4" cy="7.6" rx="1.3" ry="0.95" transform="rotate(-22 57.4 7.6)" fill={C.marigold} />
                <path d="M58.5 7.2V2.8q1.5.4 2 2" {...round} stroke={C.marigold} strokeWidth="0.8" />
              </g>
            </g>
          </g>
        </g>
      </g>
    </>
  );
}

export const companion: Avatar = {
  id: 'snake',
  name: 'Snake',
  about: 'Coiled up',
  eyes: snakeEyes,
  travel: { x: 1.5, y: 1.2 },
  dilate: { x: 0.35, y: 0.06 },
  pivot: [32, 30],
  Art: SnakeArt,
  lively: true,
  gait: 'slither',
  glow: true,
};
