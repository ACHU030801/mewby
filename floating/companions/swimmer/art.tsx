import type { ReactNode } from 'react';
import './life.css';
import { C, EyeClips, Eyes, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the Swimmer: a cheerful young man on a beach day, standing whole ----------
   Painted rather than flat, like the panda and the Guy (whose scale and structure he shares): soft light from the
   upper left on his sun-kissed golden tan, a few soft freckles across his nose and cheeks, rosy cheeks, warm brown
   eyes with two sparkles, friendly brows and a bright open smile. Short, tousled, damp near-black hair with a cool
   sheen, a few pieces falling onto his forehead from under his swim goggles, which are pushed up on his forehead: an
   aqua strap round his head and two round cyan lenses, each with a white glint. A striped beach towel (Marigold and
   white, a Tomato band at each end) round his neck with a soft fold behind it, its ends hanging down his chest to
   about the waist; knee-length teal board shorts with a white wave stripe down each outer side and a drawstring tied
   at the waist; bare arms and legs drawn plainly, and Tomato flip-flops on navy soles. Its own gradients, so no av-fur.
   He rests standing, so his legs (av-stance, each av-step swinging from its hip) show all the time and the torso
   above them never rises. He breathes (av-breath) all the time. Each arm (av-arm-left, av-arm-right) turns at its
   round shoulder and bends at a round elbow (sw-fore), so a wave, a fist pumped in a jump (sw-fist) or a hand up in
   the dance raise the forearm beside his head; the left hand opens to a palm (av-palm). His brows (av-brow, in
   av-calm) lift as he perks up and one flicks up where an ear would. Now and then a drop of water (sw-drop) glints at
   the tip of his hair and falls. Parts only his life shows start hidden: happy eyes (av-happy), an open grin
   (av-grin), a yawn (sw-yawn), notes to hum (av-notes); for a nap, eyes shut (av-shut), Zs (av-zzz), a bubble at his
   nose (av-bubble) and his body lying on its tummy on his towel, spread out flat under him (av-nap, behind his head; a
   flip-flop av-dream twitching), his chin on his folded forearms (av-nap-front), while he stands (av-up, av-stance)
   no more; and for a habit left waiting, arms folded over his towel (av-crossed, while av-arms go), heavy brows
   slanting down to his nose over eyes cut flat beneath (av-glare, in place of av-calm and av-eyes), a frown
   (av-frown), steam by his ears as he huffs (sw-huff) and his left foot to stamp (av-stomp). */

export const swimmerEyes: EyeSpec[] = [26.7, 37.3].map((cx) => ({
  cx,
  cy: 24.2,
  rx: 2.35,
  ry: 2.75,
  pupil: { rx: 1.38, ry: 1.6 },
  glint: { dx: 0.8, dy: -1, r: 0.74 },
  glint2: { dx: -0.74, dy: 1, r: 0.37 },
}));

// The cross face: a heavy brow slanting down to the nose, the eye cut flat beneath it along the brow.
const GLARE = {
  brow: 'M22.4 18.9Q26.6 18.7 30.8 21.6L30.2 22.9Q26.4 21 22.5 20.9Z',
  eye: 'M24.3 22.2L29.1 23.8C29.1 25.6 28.1 26.8 26.7 26.8C25.3 26.8 24.3 25.4 24.3 22.2Z',
};

export const SWIMMER = {
  skinLight: '#f6cfa0',
  skin: '#e0a873',
  skinShade: '#bf8250',
  skinDeep: '#9c6438',
  freckle: '#a5663a',
  hairLight: '#4a4a5c',
  hair: '#23212b',
  hairDeep: '#111016',
  /** The wet glints on his hair and the faint cool rim that keeps it on a dark desktop. */
  sheen: '#b4bfe0',
  brow: '#1b1a21',
  irisLight: '#e8b072',
  iris: '#8f5426',
  irisDeep: '#43220c',
  lip: '#a64a33',
  mouth: '#5a2219',
  tongue: '#e46a5c',
  teeth: '#fffdf8',
  blush: '#ff8a72',
  strap: '#2bb5c8',
  strapLight: '#82dde9',
  strapDeep: '#16808f',
  lensLight: '#9eeaf4',
  lens: '#4cc3dd',
  lensDeep: '#1e8fb3',
  towel: '#f6b53c',
  towelShade: '#d18d1e',
  towelWhite: '#fffaf0',
  towelEdge: '#ef6a4f',
  trunksLight: '#4fc7bb',
  trunks: '#1fa39a',
  trunksDeep: '#0e6f69',
  band: '#138a82',
  wave: '#ffffff',
  cord: '#fffaf0',
  flipStrap: '#ef6a4f',
  sole: '#2b3a67',
  soleLight: '#4a5b8e',
  drop: '#c4f1fb',
  dropRim: '#5fc6e0',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

/** The shoulders and elbows: where each arm turns (life.css uses the same numbers). */
const SHOULDER = { left: 24.2, right: 39.8, y: 39.2, lean: 14 };
const ELBOW_Y = 46;

/** His hair: tousled damp clumps over the crown, short at the sides with a sideburn; the goggles hide its line. */
const HAIR =
  'M21 21.4C20.4 19.6 19.9 17.2 19.9 14.8C19.9 12.8 20.2 11.4 20.8 10.4Q19.9 10 19.3 9Q20.6 9 21.5 8.9' +
  'Q21.4 7 22.6 5.6Q24 5.4 25.2 5.9Q26 4.6 27.8 4Q29.4 4 30.6 4.7Q31.8 3.8 33.8 3.8Q35.4 4.1 36.4 4.8' +
  'Q37.8 4.4 39.6 4.9Q40.8 5.5 41.2 6.5Q42.6 6.4 43.8 7.1Q43.6 8.2 43.5 9.4Q44.4 9.9 45 10.9Q44.2 11.5 44.1 12.6' +
  'C44.3 15.6 43.9 19.2 43 21.4L42.3 21.3C42.1 19.6 41.9 17.8 41.4 16.2C39.4 14.2 36 13.4 32 13.4' +
  'C28 13.4 24.6 14.2 22.6 16.2C22.1 17.8 21.9 19.6 21.7 21.3Z';

/** The tomato band and stripes of a towel end hanging down his chest (his right as we see it; the other mirrors). */
const TOWEL_END =
  'M25.3 38.4C25.1 36.2 26.6 34.6 28.6 34.4C29.4 34.3 29.9 34.6 30.2 35.2C30.5 39.2 30.8 43.4 30.9 47.4Q27.9 48.1 24.9 47.4C25 44.2 25.1 41.2 25.3 38.4Z';
const TOWEL_BANDS: [number, number, 'm' | 'w' | 't'][] = [
  [34, 37.3, 'm'],
  [38.5, 40.3, 'm'],
  [41.5, 43.3, 'm'],
  [44.9, 49, 't'],
];

/**
 * One arm, drawn hanging straight down from its shoulder at x = sx and leaned out by `lean` degrees: the round top of
 * the upper arm is centred on the shoulder and the forearm's round top on the elbow, so the arm turns at either
 * without a gap. `inner` is the side toward his body (1 for his left as we see it, -1 for the other).
 */
function Arm({
  sx,
  lean,
  inner,
  skin,
  hand,
  children,
}: {
  sx: number;
  lean: number;
  inner: 1 | -1;
  skin: string;
  hand: string;
  children?: ReactNode;
}) {
  const s = SWIMMER;
  const y = SHOULDER.y;
  const e = ELBOW_Y;
  return (
    <g transform={`rotate(${lean} ${sx} ${y})`}>
      <g className={`sw-fore sw-fore-${inner === 1 ? 'left' : 'right'}`}>
        <path d={`M${sx - 1.75} ${e}A1.75 1.75 0 0 1 ${sx + 1.75} ${e}L${sx + 1.5} 50.9H${sx - 1.5}Z`} fill={skin} />
        <g className="sw-hand">
          <ellipse cx={sx} cy="51.9" rx="1.95" ry="2.1" fill={hand} />
          <ellipse cx={sx + inner * 1.35} cy="51.1" rx="0.72" ry="1.15" fill={s.skinLight} opacity="0.7" />
          <path d={`M${sx - inner * 0.7} 53.3Q${sx} 53.7 ${sx + inner * 0.7} 53.3`} {...round} stroke={s.skinShade} strokeWidth="0.45" />
        </g>
        {children}
      </g>
      <path d={`M${sx - 2.25} ${y}A2.25 2.25 0 0 1 ${sx + 2.25} ${y}L${sx + 1.85} ${e}A1.85 1.85 0 0 1 ${sx - 1.85} ${e}Z`} fill={skin} />
      <path d={`M${sx + inner * 1.75} 40.6Q${sx + inner * 1.35} 42.4 ${sx + inner * 1.55} 44`} {...round} stroke={s.skinShade} strokeWidth="0.5" opacity="0.55" />
      <path d={`M${sx - 1.2} ${e + 0.9}Q${sx} ${e + 1.5} ${sx + 1.2} ${e + 0.9}`} {...round} stroke={s.skinShade} strokeWidth="0.4" opacity="0.45" />
    </g>
  );
}

/** One leg: its side of the board shorts, the bare shin and a flip-flop, drawn for his left; the right is its mirror. */
function Leg({ side, fill }: { side: 'left' | 'right'; fill: { trunks: string; skin: string; foot: string } }) {
  const s = SWIMMER;
  const m = side === 'left' ? (d: string) => d : mirror;
  return (
    <>
      <path d={m('M25.6 45.4L32.4 45.4L32.3 52.6L32 56.3Q31.9 57 31.2 57L23.7 57Q22.8 57 22.9 56.2L23.3 51.4Z')} fill={fill.trunks} />
      <path d={m('M23 56.4Q27.4 57.2 31.9 56.5')} {...round} stroke={s.trunksDeep} strokeWidth="0.6" opacity="0.8" />
      <path d={m('M31.4 52.8Q30.8 54.6 31 56.7')} {...round} stroke={s.trunksDeep} strokeWidth="0.5" opacity="0.6" />
      <path d={m('M24.25 52.5Q23.6 53.6 24.2 54.7Q24.75 55.7 24.1 56.85')} {...round} stroke={s.wave} strokeWidth="0.85" />
      <path d={m('M25.8 56.6L29.2 56.6L29 59.7Q27.4 60.2 26 59.7Z')} fill={fill.skin} />
      <path d={m('M23.5 61Q23.5 60.45 24.2 60.45L30.4 60.45Q31.1 60.45 31.1 61L31.1 61.3Q31.1 61.95 30.4 61.95L24.2 61.95Q23.5 61.95 23.5 61.3Z')} fill={s.sole} />
      <path d={m('M24 60.75L30.6 60.75')} {...round} stroke={s.soleLight} strokeWidth="0.4" opacity="0.8" />
      <path d={m('M24.3 60.6C24.3 59.1 25.6 58.5 27.3 58.5C29 58.5 30.3 59.1 30.3 60.6Q30.3 61 29.8 61L24.8 61Q24.3 61 24.3 60.6Z')} fill={fill.foot} />
      <path d={m('M25.7 60.95Q26.1 60.55 26.5 60.95M28.1 60.95Q28.5 60.55 28.9 60.95')} {...round} stroke={s.skinShade} strokeWidth="0.35" opacity="0.6" />
      <path d={m('M24.55 60.45Q25.7 59.15 27.3 59.85Q28.9 59.15 30.05 60.45')} {...round} stroke={s.flipStrap} strokeWidth="0.95" />
      <path d={m('M27.3 59.9L27.3 60.85')} {...round} stroke={s.flipStrap} strokeWidth="0.7" />
    </>
  );
}

/**
 * A foot up in the air as he naps on his tummy, toes to the sky and its sole to us: the flip-flop's navy sole, shaped
 * like a footprint, the Tomato strap showing at each side where it holds his foot; its heel at (x, y), leaning by
 * `lean` degrees.
 */
function NapFoot({ x, y, lean, skin }: { x: number; y: number; lean: number; skin: string }) {
  const s = SWIMMER;
  return (
    <g transform={`translate(${x} ${y}) rotate(${lean})`}>
      <path d="M-1.1 0.4L-1.3 -2.2Q-1.3 -3.2 0 -3.2Q1.3 -3.2 1.3 -2.2L1.1 0.4Z" fill={skin} />
      <path d="M1 -3.6Q2 -3.9 2.05 -3.2M-1 -3.6Q-2 -3.9 -2.05 -3.2" {...round} stroke={s.flipStrap} strokeWidth="0.9" />
      <path
        d="M0 0C-1.2 0-1.55-1-1.5-2.1C-1.45-3.2-1.85-4.1-1.75-5C-1.6-6-0.8-6.5 0.15-6.5C1.15-6.5 1.9-5.9 1.9-5C1.9-3.9 1.45-3.2 1.45-2.1C1.45-0.9 1.05 0 0 0Z"
        fill={s.sole}
      />
      <path d="M-1.05-1.2C-1.2-2.4-1.3-3.8-1.25-4.8C-1.15-5.6-0.6-6 0.1-6.05" {...round} stroke={s.soleLight} strokeWidth="0.35" opacity="0.9" />
    </g>
  );
}

function SwimmerArt({ uid }: { uid: string }) {
  const s = SWIMMER;
  const id = (name: string) => `${uid}-sw-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const torso = url('torso');
  const trunks = url('trunks');
  const limb = url('limb');
  const limbDeep = url('limb-deep');
  const hand = url('hand');
  const foot = url('foot');
  const back = url('back');
  const trunksNap = url('trunks-nap');
  const limbV = url('limb-v');
  const hair = url('hair');
  /** A towel end: white with its marigold stripes and its tomato band, shaded, with a fold down its inner edge. */
  const towelEnd = (flip: boolean) => {
    const m = flip ? mirror : (d: string) => d;
    return (
      <g>
        <path d={m(TOWEL_END)} fill={s.towelWhite} />
        <g clipPath={url(flip ? 'towel-r' : 'towel-l')}>
          {TOWEL_BANDS.map(([y0, y1, kind]) => (
            <path
              key={y0}
              d={m(`M23 ${y0 + 0.4}Q27.9 ${y0 - 0.2} 33 ${y0 + 0.5}L33 ${y1 + 0.5}Q27.9 ${y1 - 0.2} 23 ${y1 + 0.4}Z`)}
              fill={kind === 't' ? s.towelEdge : s.towel}
            />
          ))}
          <path d={m('M23 46.25Q27.9 45.65 33 46.35')} {...round} stroke={s.towelWhite} strokeWidth="0.45" opacity="0.85" />
        </g>
        <path d={m(TOWEL_END)} fill={url('towel-shade')} />
        <path d={m('M29.9 36.6Q30.3 41.6 30.6 47.1')} {...round} stroke={C.deep} strokeWidth="0.8" opacity="0.14" />
        <path d={m('M25.5 38.3Q27.6 36.9 30.1 37')} {...round} stroke={C.deep} strokeWidth="0.7" opacity="0.16" />
        <path d={m('M25.9 36.6Q26.9 35 28.8 34.8')} {...round} stroke={C.white} strokeWidth="0.5" opacity="0.55" />
      </g>
    );
  };
  // The towel spread flat under him for a nap: its stripes run across it, a tomato band at each end, seen a little
  // from above, so its far edge is a little shorter than its near one.
  const NAP_TOWEL = 'M3.6 62.9L60.4 62.9L58.3 58.5L5.7 58.5Z';
  const slant = (x: number) => +(32 + (x - 32) * 0.926).toFixed(2);
  const napBand = (x0: number, x1: number, fill: string, key: string) => (
    <path key={key} d={`M${x0} 62.9L${x1} 62.9L${slant(x1)} 58.5L${slant(x0)} 58.5Z`} fill={fill} />
  );
  return (
    <>
      <EyeClips uid={uid} eyes={swimmerEyes} />
      <defs>
        <radialGradient id={id('skin')} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={s.skinLight} />
          <stop offset="0.6" stopColor={s.skin} />
          <stop offset="1" stopColor={s.skinShade} />
        </radialGradient>
        <radialGradient id={id('torso')} gradientUnits="userSpaceOnUse" cx="27.4" cy="38.6" r="15.5">
          <stop offset="0" stopColor={s.skinLight} />
          <stop offset="0.55" stopColor={s.skin} />
          <stop offset="1" stopColor={s.skinShade} />
        </radialGradient>
        <linearGradient id={id('limb')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={s.skinLight} />
          <stop offset="0.5" stopColor={s.skin} />
          <stop offset="1" stopColor={s.skinShade} />
        </linearGradient>
        <linearGradient id={id('limb-deep')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={s.skin} />
          <stop offset="0.55" stopColor={s.skinShade} />
          <stop offset="1" stopColor={s.skinDeep} />
        </linearGradient>
        <linearGradient id={id('limb-v')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={s.skinLight} />
          <stop offset="0.5" stopColor={s.skin} />
          <stop offset="1" stopColor={s.skinShade} />
        </linearGradient>
        <radialGradient id={id('hand')} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={s.skinLight} />
          <stop offset="0.55" stopColor={s.skin} />
          <stop offset="1" stopColor={s.skinShade} />
        </radialGradient>
        <radialGradient id={id('foot')} cx="0.36" cy="0.25" r="0.85">
          <stop offset="0" stopColor={s.skinLight} />
          <stop offset="0.6" stopColor={s.skin} />
          <stop offset="1" stopColor={s.skinShade} />
        </radialGradient>
        <radialGradient id={id('back')} gradientUnits="userSpaceOnUse" cx="29" cy="46" r="19">
          <stop offset="0" stopColor={s.skinLight} />
          <stop offset="0.5" stopColor={s.skin} />
          <stop offset="1" stopColor={s.skinShade} />
        </radialGradient>
        <radialGradient id={id('hair')} cx="0.3" cy="0.18" r="0.95">
          <stop offset="0" stopColor={s.hairLight} />
          <stop offset="0.5" stopColor={s.hair} />
          <stop offset="1" stopColor={s.hairDeep} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={s.irisLight} />
          <stop offset="0.5" stopColor={s.iris} />
          <stop offset="1" stopColor={s.irisDeep} />
        </radialGradient>
        <linearGradient id={id('strap')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={s.strapLight} />
          <stop offset="0.45" stopColor={s.strap} />
          <stop offset="1" stopColor={s.strapDeep} />
        </linearGradient>
        <radialGradient id={id('frame')} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={s.strapLight} />
          <stop offset="0.5" stopColor={s.strap} />
          <stop offset="1" stopColor={s.strapDeep} />
        </radialGradient>
        <radialGradient id={id('lens')} cx="0.35" cy="0.3" r="0.85">
          <stop offset="0" stopColor={s.lensLight} />
          <stop offset="0.5" stopColor={s.lens} />
          <stop offset="1" stopColor={s.lensDeep} />
        </radialGradient>
        <radialGradient id={id('towel-shade')} gradientUnits="userSpaceOnUse" cx="27" cy="37" r="15">
          <stop offset="0" stopColor={C.white} stopOpacity="0.22" />
          <stop offset="0.45" stopColor={C.white} stopOpacity="0" />
          <stop offset="1" stopColor={C.deep} stopOpacity="0.3" />
        </radialGradient>
        <linearGradient id={id('towel-back')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={s.towel} />
          <stop offset="1" stopColor={s.towelShade} />
        </linearGradient>
        <linearGradient id={id('nap-towel-shade')} gradientUnits="userSpaceOnUse" x1="0" y1="58.5" x2="0" y2="62.9">
          <stop offset="0" stopColor={C.deep} stopOpacity="0.16" />
          <stop offset="0.6" stopColor={C.deep} stopOpacity="0" />
          <stop offset="1" stopColor={C.white} stopOpacity="0.15" />
        </linearGradient>
        <radialGradient id={id('trunks')} gradientUnits="userSpaceOnUse" cx="27" cy="49.6" r="13.5">
          <stop offset="0" stopColor={s.trunksLight} />
          <stop offset="0.55" stopColor={s.trunks} />
          <stop offset="1" stopColor={s.trunksDeep} />
        </radialGradient>
        <radialGradient id={id('trunks-nap')} gradientUnits="userSpaceOnUse" cx="48.5" cy="48.5" r="11">
          <stop offset="0" stopColor={s.trunksLight} />
          <stop offset="0.55" stopColor={s.trunks} />
          <stop offset="1" stopColor={s.trunksDeep} />
        </radialGradient>
        <radialGradient id={id('drop')} cx="0.38" cy="0.6" r="0.7">
          <stop offset="0" stopColor={C.white} stopOpacity="0.95" />
          <stop offset="0.55" stopColor={s.drop} stopOpacity="0.85" />
          <stop offset="1" stopColor={s.dropRim} stopOpacity="0.9" />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={s.blush} />
          <stop offset="1" stopColor={s.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('bubble')} cx="0.38" cy="0.34" r="0.7">
          <stop offset="0" stopColor={C.white} stopOpacity="0.35" />
          <stop offset="0.7" stopColor={s.bubble} stopOpacity="0.45" />
          <stop offset="1" stopColor={s.bubbleRim} stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id={id('steam')} cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor={C.white} />
          <stop offset="0.6" stopColor={C.white} stopOpacity="0.9" />
          <stop offset="1" stopColor={C.steelLight} stopOpacity="0.85" />
        </radialGradient>
        <radialGradient id={id('shadow')}>
          <stop offset="0" stopColor={C.deep} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.deep} stopOpacity="0" />
        </radialGradient>
        <clipPath id={id('towel-l')}>
          <path d={TOWEL_END} />
        </clipPath>
        <clipPath id={id('towel-r')}>
          <path d={mirror(TOWEL_END)} />
        </clipPath>
        <clipPath id={id('towel-neck')}>
          <path d="M24.6 38C25 34.8 28.2 32.6 32 32.6C35.8 32.6 39 34.8 39.4 38L35.4 38C34.9 36.4 33.7 35.7 32 35.7C30.3 35.7 29.1 36.4 28.6 38Z" />
        </clipPath>
        <clipPath id={id('nap-towel')}>
          <path d={NAP_TOWEL} />
        </clipPath>
        {[0, 1].map((i) => (
          <clipPath id={id(`glare-${i}`)} key={i}>
            <path d={i ? mirror(GLARE.eye) : GLARE.eye} />
          </clipPath>
        ))}
      </defs>
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="13" ry="2.1" fill={url('shadow')} />
      <g className="av-body">
        <g className="av-stance">
          <g className="av-step av-step-left">
            <g className="av-stomp">
              <Leg side="left" fill={{ trunks, skin: limb, foot }} />
            </g>
          </g>
          <g className="av-step av-step-right">
            <Leg side="right" fill={{ trunks, skin: limbDeep, foot }} />
          </g>
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              {/* The seat of his board shorts, under his towel's ends; the legs of them swing with his legs. A white
                  wave stripe down each outer side, the waistband and its drawstring tied in a bow. */}
              <path d="M24.1 47.6L39.9 47.6L40.4 52.8Q36.4 53.4 33 53.4L32 54.4L31 53.4Q27.6 53.4 23.6 52.8Z" fill={trunks} />
              <path d="M32 51.4V54" {...round} stroke={s.trunksDeep} strokeWidth="0.5" opacity="0.7" />
              <path d="M25 49.3Q24.3 50.4 24.8 51.4Q25.25 52.3 24.25 53" {...round} stroke={s.wave} strokeWidth="0.85" />
              <path d={mirror('M25 49.3Q24.3 50.4 24.8 51.4Q25.25 52.3 24.25 53')} {...round} stroke={s.wave} strokeWidth="0.85" />
              {/* His bare body above them: the torso, drawn plainly; the towel covers most of it. */}
              <path
                d="M29.4 35.2C27.4 35.5 25.4 36.1 24.4 37.2L24.6 40C24.4 43 24.2 46 24.2 48.4L39.8 48.4C39.8 46 39.6 43 39.4 40L39.6 37.2C38.6 36.1 36.6 35.5 34.6 35.2Z"
                fill={torso}
              />
              <path d="M37.8 41.4C38.5 44 38.7 46 38.6 48.2" {...round} stroke={s.skinDeep} strokeWidth="0.7" opacity="0.28" />
              <rect x="24" y="47.3" width="16" height="1.9" rx="0.7" fill={s.band} />
              <path d="M24.6 47.9H39.4" {...round} stroke={C.white} strokeWidth="0.35" opacity="0.3" />
              <g fill={s.trunksDeep}>
                <circle cx="31" cy="48.2" r="0.32" />
                <circle cx="33" cy="48.2" r="0.32" />
              </g>
              <path
                d="M32 48.5C31.1 47.6 29.9 47.9 30.3 48.8C30.7 49.4 31.6 49 32 48.5C32.9 47.6 34.1 47.9 33.7 48.8C33.3 49.4 32.4 49 32 48.5M31.85 48.7Q31.4 49.9 30.9 50.9M32.15 48.7Q32.7 49.8 33.2 50.7"
                {...round}
                stroke={s.cord}
                strokeWidth="0.45"
              />
              <circle cx="32" cy="48.55" r="0.38" fill={s.cord} />
              {/* The towel round his neck: its fold behind his neck (its stripes running round it), his neck in front
                  of it, then both ends coming over his shoulders and hanging down his chest. */}
              <path
                d="M24.6 38C25 34.8 28.2 32.6 32 32.6C35.8 32.6 39 34.8 39.4 38L35.4 38C34.9 36.4 33.7 35.7 32 35.7C30.3 35.7 29.1 36.4 28.6 38Z"
                fill={url('towel-back')}
              />
              <g clipPath={url('towel-neck')} stroke={s.towelWhite} strokeWidth="1.1" opacity="0.95">
                <path d="M32 40L24 34.6M32 40L27.4 31M32 40L36.6 31M32 40L40 34.6" />
              </g>
              <path d="M29.4 31.4H34.6V36.4Q32 38.2 29.4 36.4Z" fill={s.skinShade} />
              <path d="M29.4 33.8Q32 35.8 34.6 33.8V35Q32 37 29.4 35Z" fill={s.skinDeep} opacity="0.45" />
              {towelEnd(false)}
              {towelEnd(true)}
              <g className="av-arms">
                <g className="av-arm-left">
                  <Arm sx={SHOULDER.left} lean={SHOULDER.lean} inner={1} skin={limb} hand={hand}>
                    {/* An open hand, palm out: drawn hanging, it shows with the arm raised, so its fingers point up
                        and its thumb in toward his head. */}
                    <g className="av-palm" opacity="0">
                      <path
                        d="M22.5 51.6V53.9M23.65 52.1V54.6M24.75 52.1V54.6M25.85 51.6V53.9"
                        {...round}
                        stroke={s.skin}
                        strokeWidth="1.05"
                      />
                      <path d="M22.3 50.9Q21.2 50.6 20.8 49.4" {...round} stroke={s.skin} strokeWidth="1.1" />
                      <ellipse cx="24.2" cy="51.3" rx="2.05" ry="1.85" fill={s.skinLight} />
                      <path d="M23.2 51.9Q24.2 52.4 25.2 51.9" {...round} stroke={s.skinShade} strokeWidth="0.4" />
                    </g>
                    {/* A fist, for a cheer: knuckles at the top as it is raised, the thumb folded across. */}
                    <g className="sw-fist" opacity="0">
                      <rect x="22.15" y="50.2" width="4.1" height="3.9" rx="1.7" fill={hand} />
                      <path d="M22.9 53.4H25.5M23.2 51.7Q24.4 51.2 25.6 51.6" {...round} stroke={s.skinShade} strokeWidth="0.45" />
                    </g>
                  </Arm>
                </g>
                <g className="av-arm-right">
                  <Arm sx={SHOULDER.right} lean={-SHOULDER.lean} inner={-1} skin={limbDeep} hand={hand} />
                </g>
              </g>
              {/* Cross: arms folded over his towel, the elbows out a little; the top forearm ends in a hand resting
                  on his other arm, the lower one tucked under the far arm. */}
              <g className="av-crossed" opacity="0">
                <g transform={`rotate(9 ${SHOULDER.left} ${SHOULDER.y})`}>
                  <path d="M21.95 39.2A2.25 2.25 0 0 1 26.45 39.2L26.05 46A1.85 1.85 0 0 1 22.35 46Z" fill={limb} />
                  <path d="M25.95 40.6Q25.55 42.4 25.75 44" {...round} stroke={s.skinShade} strokeWidth="0.5" opacity="0.55" />
                </g>
                <path d="M22 46.8C21.4 45.4 22.4 44.4 24 44.4C29 44.4 34.6 44 39.6 43.6L40.4 46.6C35 47.2 29 47.6 24.2 48C23.2 48.1 22.4 47.6 22 46.8Z" fill={limbDeep} />
                <g transform={`rotate(-9 ${SHOULDER.right} ${SHOULDER.y})`}>
                  <path d="M37.55 39.2A2.25 2.25 0 0 1 42.05 39.2L41.65 46A1.85 1.85 0 0 1 37.95 46Z" fill={limbDeep} />
                  <path d="M38.05 40.6Q38.45 42.4 38.25 44" {...round} stroke={s.skinDeep} strokeWidth="0.5" opacity="0.5" />
                </g>
                <path d="M42.4 45.4C42.6 46.8 41.6 47.6 40.2 47.3C35.4 46.4 29.8 45.8 26 45.8C24 45.8 22.8 45 22.8 43.6C22.8 42.2 24 41.4 25.6 41.6C31 42.2 36.6 43 40.4 43.8C41.6 44 42.3 44.6 42.4 45.4Z" fill={limb} />
                <path d="M23.4 42.6Q24.4 42.1 25.4 42.5M23.2 43.8Q24.2 43.3 25.3 43.7" {...round} stroke={s.skinShade} strokeWidth="0.4" />
                <path d="M27 45.9C31 46 35.6 46.6 39.8 47.3" {...round} stroke={s.skinDeep} strokeWidth="0.45" opacity="0.6" />
              </g>
            </g>
            {/* Napping on his tummy on his towel, spread out flat under him, behind his head, which rests on his
                folded forearms: his back, the seat of his board shorts, his lower legs up behind with his toes to
                the sky and his flip-flops' soles to us, the near one twitching in a dream. */}
            <g className="av-nap" opacity="0">
              <path d={NAP_TOWEL} fill={s.towelWhite} />
              <g clipPath={url('nap-towel')}>
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => napBand(9.4 + i * 4.8, 11.8 + i * 4.8, s.towel, `b${i}`))}
                {napBand(2, 7.4, s.towelEdge, 'e0')}
                {napBand(56.6, 62, s.towelEdge, 'e1')}
                <path d={NAP_TOWEL} fill={url('nap-towel-shade')} />
              </g>
              <path d="M5.4 59.1L58.6 59.1" {...round} stroke={C.white} strokeWidth="0.35" opacity="0.4" />
              <ellipse cx="35" cy="60.9" rx="25" ry="1.3" fill={url('shadow')} />
              {/* His far lower leg, up behind the near one, its foot level with the sky. */}
              <path d="M57.8 60.6H60.4C60.9 60.6 61.1 60.2 61 59.7L59.7 49.6C59.6 48.9 59.1 48.5 58.5 48.5C57.9 48.5 57.4 48.9 57.4 49.6L57.5 59.6C57.5 60.2 57.5 60.6 57.8 60.6Z" fill={limbDeep} />
              <NapFoot x={58.6} y={49} lean={16} skin={limbDeep} />
              <path d="M21.6 61L21.8 54.2C23.4 49.6 27.6 46.6 32.6 46.2C36.8 45.9 40.6 46.9 43.6 48.4C44.6 48.9 45.6 49.3 46.4 49.5L46.4 61Z" fill={back} />
              <path d="M24.4 51.4C26.6 48.6 29.8 46.9 33.4 46.6" {...round} stroke={C.white} strokeWidth="0.7" opacity="0.25" />
              <path d="M44.6 61C44.2 57 44.2 53 44.8 49.6C46.8 47.4 50 46.8 52.8 48C55.2 49 56.4 51.6 56.2 54.6L55.8 61Z" fill={trunksNap} />
              <path d="M46.4 50Q48.6 48.7 50.8 49.6Q53 50.5 55.4 50.2" {...round} stroke={s.wave} strokeWidth="0.85" />
              <path d="M44.6 61C44.2 57 44.2 53 44.8 49.6L46.5 49C45.9 52.6 45.9 57 46.3 61Z" fill={s.band} />
              {/* The near lower leg, up from the knee, its flip-flop twitching in a dream. */}
              <g className="av-dream">
                <path d="M55.6 61H58.6C59.1 61 59.3 60.6 59.2 60.1L58.4 53.2C58.3 52.5 57.8 52.1 57.2 52.1C56.6 52.1 56.1 52.5 56 53.2L55.3 60C55.2 60.6 55.3 61 55.6 61Z" fill={limb} />
                <NapFoot x={57.2} y={52.4} lean={6} skin={limb} />
              </g>
            </g>
            <g className="av-head">
              <ellipse cx="20.5" cy="24.2" rx="2" ry="2.9" fill={s.skin} />
              <ellipse cx="43.5" cy="24.2" rx="2" ry="2.9" fill={s.skinShade} />
              <path d="M20.2 22.7Q19.4 24.3 20.4 25.8M43.8 22.7Q44.6 24.3 43.6 25.8" {...round} stroke={s.skinDeep} strokeWidth="0.55" opacity="0.6" />
              <path
                d="M32 10.2c6.8 0 11.6 5 11.6 12.4 0 7.6-5 12.8-11.6 12.8s-11.6-5.2-11.6-12.8c0-7.4 4.8-12.4 11.6-12.4Z"
                fill={url('skin')}
              />
              {/* A soft shadow under his goggles on his brow. */}
              <path d="M23.6 17.4Q32 15.5 40.4 17.4" {...round} stroke={s.skinShade} strokeWidth="1.5" opacity="0.22" />
              {/* Damp, tousled hair in clumps, near black with a cool sheen and wet glints. */}
              <path d={HAIR} fill={hair} />
              <path
                d="M22.6 10.4Q24.2 7.8 25.6 6.4M26.4 10.2Q28.2 7 29.8 5.4M31.4 9.6Q32.8 6.8 34.4 5M35.8 10Q37.8 7.4 39.4 6.2M39.4 11.2Q41.4 9.6 43 8.6"
                {...round}
                stroke={s.hairLight}
                strokeWidth="0.7"
                opacity="0.9"
              />
              <path d="M23.8 8.4Q24.6 7.4 25.4 6.9M28.4 7.4Q29.2 6.5 30 6.1M33.6 6.9Q34.4 6.2 35.2 5.9" {...round} stroke={s.sheen} strokeWidth="0.55" opacity="0.7" />
              <path
                d="M19.4 9Q20.6 9 21.5 8.9Q21.4 7 22.6 5.6Q24 5.4 25.2 5.9Q26 4.6 27.8 4Q29.4 4 30.6 4.7Q31.8 3.8 33.8 3.8Q35.4 4.1 36.4 4.8Q37.8 4.4 39.6 4.9Q40.8 5.5 41.2 6.5Q42.6 6.4 43.8 7.1Q43.6 8.2 43.5 9.4Q44.4 9.9 45 10.9"
                {...round}
                stroke={s.sheen}
                strokeWidth="0.4"
                opacity="0.35"
              />
              {/* A few damp pieces falling onto his forehead from under the goggles. */}
              <g fill={hair}>
                <path d="M29.6 14.8Q29.9 17.1 30.9 18.7Q31.5 16.9 33.6 15.2Z" />
                <path d="M34.6 15.8Q35.6 17.2 36.9 17.9Q36.8 16.8 38 15.8Z" />
                <path d="M22.8 15.6Q23.3 17.4 22.7 18.8Q24.5 17.6 25.4 15.8Z" />
              </g>
              <path d="M30.4 15.4Q30.6 16.8 31 17.6M23.6 16.2Q23.8 17.2 23.4 17.9" {...round} stroke={s.hairLight} strokeWidth="0.4" opacity="0.9" />
              {/* Swim goggles pushed up on his forehead: the aqua strap round his head, a bridge between two round
                  cyan lenses, each with a white glint. */}
              <g className="sw-goggles">
                <path d="M25.2 13Q22.4 13.4 19.9 14.9L20 16.6Q22.6 15.1 25.2 14.9Z" fill={url('strap')} />
                <path d={mirror('M25.2 13Q22.4 13.4 19.9 14.9L20 16.6Q22.6 15.1 25.2 14.9Z')} fill={url('strap')} />
                <path d="M24.8 13.35Q22.4 13.75 20.3 14.95M39.2 13.35Q41.6 13.75 43.7 14.95" {...round} stroke={s.strapLight} strokeWidth="0.35" opacity="0.8" />
                <path d="M29.4 13.4Q32 12.9 34.6 13.4L34.6 14.6Q32 14.1 29.4 14.6Z" fill={url('strap')} />
                {[27.4, 36.6].map((cx) => (
                  <g key={cx}>
                    <circle cx={cx} cy="14" r="2.55" fill={url('frame')} />
                    <circle cx={cx} cy="14" r="1.9" fill={url('lens')} stroke={s.strapDeep} strokeWidth="0.3" />
                    <ellipse cx={cx - 0.65} cy="13.3" rx="0.62" ry="0.42" transform={`rotate(-35 ${cx - 0.65} 13.3)`} fill={C.white} />
                    <circle cx={cx + 0.75} cy="14.8" r="0.26" fill={C.white} opacity="0.75" />
                  </g>
                ))}
              </g>
              <g className="av-face">
                <g className="av-calm">
                  <path className="av-brow av-brow-left" d="M23.6 20.6Q26.4 18.9 29.6 20" {...round} stroke={s.brow} strokeWidth="1.45" />
                  <path className="av-brow av-brow-right" d={mirror('M23.6 20.6Q26.4 18.9 29.6 20')} {...round} stroke={s.brow} strokeWidth="1.45" />
                </g>
                <Eyes uid={uid} eyes={swimmerEyes} iris={url('iris')} />
                <path className="av-happy" d="M24.3 25Q26.7 22.4 29.1 25M34.9 25Q37.3 22.4 39.7 25" {...round} stroke={s.brow} strokeWidth="1.5" />
                <path className="av-shut" opacity="0" d="M24.3 24Q26.7 26.2 29.1 24M34.9 24Q37.3 26.2 39.7 24" {...round} stroke={s.brow} strokeWidth="1.35" />
                <g className="av-glare" opacity="0">
                  <path d={GLARE.brow} fill={s.brow} />
                  <path d={mirror(GLARE.brow)} fill={s.brow} />
                  {[26.7, 37.3].map((cx, i) => (
                    <g className="av-eye" key={i}>
                      <path d={i ? mirror(GLARE.eye) : GLARE.eye} fill={url('iris')} />
                      <g clipPath={url(`glare-${i}`)}>
                        <g className={i ? 'av-look-right' : 'av-look-left'}>
                          <circle cx={cx + (i ? -0.3 : 0.3)} cy="24.8" r="1.35" fill={C.ink} />
                          <circle cx={cx + (i ? 0.5 : 1.1)} cy="24.3" r="0.5" fill={C.white} />
                        </g>
                      </g>
                    </g>
                  ))}
                  <path d="M31.3 20.4Q31.6 21.4 31.2 22.2M32.7 20.4Q32.4 21.4 32.8 22.2" {...round} stroke={s.skinDeep} strokeWidth="0.5" />
                </g>
                <g className="av-blush">
                  <ellipse cx="22.9" cy="28.7" rx="2.5" ry="1.45" fill={url('blush')} opacity="0.5" />
                  <ellipse cx="41.1" cy="28.7" rx="2.5" ry="1.45" fill={url('blush')} opacity="0.5" />
                </g>
                {/* Soft freckles from the sun across his nose and cheeks. */}
                <g fill={s.freckle} opacity="0.55">
                  <circle cx="30.5" cy="26.7" r="0.3" />
                  <circle cx="33.6" cy="26.5" r="0.3" />
                  <circle cx="24" cy="27.6" r="0.34" />
                  <circle cx="25.4" cy="28.2" r="0.3" />
                  <circle cx="23.7" cy="29" r="0.28" />
                  <circle cx="40" cy="27.6" r="0.34" />
                  <circle cx="38.6" cy="28.2" r="0.3" />
                  <circle cx="40.3" cy="29" r="0.28" />
                </g>
                <path d="M32.3 25.6q-1 2.5.4 3" {...round} stroke={s.skinShade} strokeWidth="0.85" />
                <path d="M31.8 26.4q-.2.8 0 1.4" {...round} stroke={C.white} strokeWidth="0.45" opacity="0.45" />
                {/* A bright, open smile at rest. */}
                <g className="av-smile">
                  <path d="M28.7 30.3Q32 31.5 35.3 30.3Q34.7 33.2 32 33.3Q29.3 33.2 28.7 30.3Z" fill={s.mouth} />
                  <path d="M29.1 30.6Q32 31.7 34.9 30.6L34.75 31.35Q32 32.4 29.25 31.35Z" fill={s.teeth} />
                  <path d="M30.5 32.7Q32 32 33.5 32.7Q32.9 33.3 32 33.3Q31.1 33.3 30.5 32.7Z" fill={s.tongue} />
                  <path d="M28.7 30.3Q32 31.5 35.3 30.3Q34.7 33.2 32 33.3Q29.3 33.2 28.7 30.3Z" {...round} stroke={s.lip} strokeWidth="0.55" />
                  <path d="M28.55 30.25L28.1 29.85M35.45 30.25L35.9 29.85" {...round} stroke={s.lip} strokeWidth="0.6" />
                </g>
                <g className="av-grin" opacity="0">
                  <path d="M28 29.9Q32 31.3 36 29.9Q35.5 34.7 32 34.8Q28.5 34.7 28 29.9Z" fill={s.mouth} />
                  <path d="M28.5 30.25Q32 31.55 35.5 30.25L35.35 31.35Q32 32.6 28.75 31.35Z" fill={s.teeth} />
                  <path d="M29.9 33.8Q32 32.6 34.1 33.6Q33.4 34.75 32 34.8Q30.6 34.75 29.9 33.8Z" fill={s.tongue} />
                  <path d="M28 29.9Q32 31.3 36 29.9Q35.5 34.7 32 34.8Q28.5 34.7 28 29.9Z" {...round} stroke={s.lip} strokeWidth="0.7" />
                </g>
                {/* Asleep, a soft closed smile in place of the open one. */}
                <path className="sw-sleep-smile" opacity="0" d="M29.4 31Q32 33 34.6 31" {...round} stroke={s.lip} strokeWidth="1" />
                <g className="sw-yawn" opacity="0">
                  <ellipse cx="32" cy="32" rx="1.9" ry="2.3" fill={s.mouth} stroke={s.lip} strokeWidth="0.6" />
                  <ellipse cx="32" cy="33.3" rx="1.2" ry="0.75" fill={s.tongue} />
                </g>
                <path className="av-frown" opacity="0" d="M29.3 33Q32 30.9 34.7 32.8" {...round} stroke={s.lip} strokeWidth="1.1" />
                {/* Napping: a little bubble from his nose, growing as he breathes out. */}
                <g className="av-bubble" opacity="0">
                  <circle cx="35" cy="29" r="2.2" fill={url('bubble')} stroke={s.bubbleRim} strokeWidth="0.4" />
                  <path d="M33.9 28Q34.3 27.3 35.1 27.2" {...round} stroke={C.white} strokeWidth="0.5" />
                </g>
              </g>
              {/* Now and then, a drop of water glints at the tip of his hair and falls. */}
              <g className="sw-drop" opacity="0">
                <path d="M45.1 11.3Q46 12.6 46 13.3A0.9 0.9 0 0 1 44.2 13.3Q44.2 12.6 45.1 11.3Z" fill={url('drop')} stroke={s.dropRim} strokeWidth="0.2" />
                <circle cx="44.75" cy="13.2" r="0.28" fill={C.white} />
              </g>
              {/* Cross: as he huffs, a puff of steam rises by each ear. */}
              <g className="sw-huff" opacity="0">
                <g>
                  <circle cx="16.2" cy="23.4" r="1.35" fill={url('steam')} />
                  <circle cx="14.6" cy="21.6" r="1.05" fill={url('steam')} />
                  <circle cx="15.6" cy="19.9" r="0.75" fill={url('steam')} />
                </g>
                <g>
                  <circle cx="47.8" cy="23.4" r="1.35" fill={url('steam')} />
                  <circle cx="49.4" cy="21.6" r="1.05" fill={url('steam')} />
                  <circle cx="48.4" cy="19.9" r="0.75" fill={url('steam')} />
                </g>
              </g>
            </g>
            {/* Napping: his forearms folded flat under his chin, the hands meeting, an elbow back to his shoulder. */}
            <g className="av-nap-front" opacity="0">
              <rect x="8.6" y="57.2" width="11.6" height="3.5" rx="1.75" fill={limbV} />
              <ellipse cx="20.6" cy="58.9" rx="2.1" ry="1.95" fill={hand} />
              <path d="M32.6 53.4H36.6C38 53.4 38.8 54.4 38.8 55.8V58C38.8 59.2 38 59.8 36.8 59.8H33Z" fill={back} />
              <rect x="24.2" y="55.6" width="9.6" height="3.5" rx="1.7" fill={limbV} />
              <ellipse cx="24" cy="57.3" rx="2.1" ry="1.95" fill={hand} />
              <path d="M22.6 56.5Q23.3 56 24.2 56.3M22.4 57.7Q23.1 57.2 24 57.5" {...round} stroke={s.skinShade} strokeWidth="0.4" />
            </g>
            <g className="av-zzz" opacity="0">
              <path d="M46.6 9.4h2.6l-2.6 3h2.6" {...round} stroke={C.steel} strokeWidth="1.6" />
              <path d="M50.6 4.4h3.2l-3.2 3.6h3.2" {...round} stroke={C.steel} strokeWidth="1.8" />
              <path d="M55-.8h3.8l-3.8 4.2h3.8" {...round} stroke={C.steel} strokeWidth="2" />
            </g>
            <g className="av-notes" opacity="0">
              <g>
                <ellipse cx="51.4" cy="15.2" rx="1.5" ry="1.1" transform="rotate(-22 51.4 15.2)" fill={s.towel} />
                <path d="M52.7 14.7V9.6q1.7.5 2.3 2.3" {...round} stroke={s.towel} strokeWidth="0.9" />
              </g>
              <g>
                <ellipse cx="56.4" cy="9.4" rx="1.3" ry="0.95" transform="rotate(-22 56.4 9.4)" fill={s.towel} />
                <path d="M57.5 9V4.6q1.5.4 2 2" {...round} stroke={s.towel} strokeWidth="0.8" />
              </g>
            </g>
          </g>
        </g>
      </g>
    </>
  );
}

export const companion: Avatar = {
  id: 'swimmer',
  name: 'Swimmer',
  about: 'Beach day',
  eyes: swimmerEyes,
  travel: { x: 0.9, y: 0.8 },
  dilate: { x: 0.12, y: 0.12 },
  pivot: [32, 35],
  Art: SwimmerArt,
  lively: true,
  glow: true,
};
