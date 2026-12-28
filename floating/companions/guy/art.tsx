import type { ReactNode } from 'react';
import './life.css';
import { C, EyeClips, Eyes, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the Guy: a man in his weekend comfies, standing whole ----------
   Painted rather than flat, like the panda: soft light from the upper left on his skin, his styled brown hair swept up
   into a quiff, his Tomato tee and his navy boxer shorts with Marigold dots; light stubble along his jaw, warm glowing
   brown eyes with two sparkles, a confident friendly smile with one brow a touch higher, rosy cheeks, bare legs, soft
   cream slippers, and a soft shadow under him. His own gradients, so no av-fur.
   He rests standing, so his legs (av-stance, each av-step swinging from its hip) show all the time and the torso
   above them (av-torso: tee, shorts seat, arms and head) never rises. He breathes (av-breath) all the time. Each arm
   (av-arm-left, av-arm-right) swings from the round cap of its sleeve at the shoulder, and its forearm (gy-fore) bends
   at a round elbow, so a wave, a fist pumped in a jump or a hand up in the dance raise the forearm beside his head
   (the arms are short and his head is big). The left hand opens to a palm (av-palm) to wave and dance, and closes to
   a fist (gy-fist) to cheer. His brows (av-brow, in av-calm) lift as he perks up and one flicks up where an ear would.
   Parts only his life shows start hidden: happy eyes (av-happy), an open grin (av-grin), a yawn (gy-yawn), notes to
   hum (av-notes); for a nap, eyes shut (av-shut), Zs (av-zzz), a bubble at his nose (av-bubble) and his body lying on
   its tummy behind his head (av-nap, a slipper av-dream twitching), his chin on his folded forearms (av-nap-front),
   while he stands (av-up, av-stance) no more; and for a habit left waiting, arms folded over his tee (av-crossed, while
   av-arms go), heavy brows slanting down to his nose over eyes cut flat beneath, a crease between them (av-glare, in
   place of av-calm and av-eyes), a frown (av-frown), steam by his ears as he huffs (gy-huff) and his left foot to stamp
   (av-stomp). */

export const guyEyes: EyeSpec[] = [26.7, 37.3].map((cx) => ({
  cx,
  cy: 24,
  rx: 2.3,
  ry: 2.7,
  pupil: { rx: 1.35, ry: 1.55 },
  glint: { dx: 0.78, dy: -1, r: 0.72 },
  glint2: { dx: -0.72, dy: 1, r: 0.36 },
}));

// The cross face: a heavy brow slanting down to the nose, the eye cut flat beneath it along the brow.
const GLARE = {
  brow: 'M22.4 18.7Q26.6 18.5 30.8 21.4L30.2 22.7Q26.4 20.8 22.5 20.7Z',
  eye: 'M24.3 22L29.1 23.6C29.1 25.4 28.1 26.6 26.7 26.6C25.3 26.6 24.3 25.2 24.3 22Z',
};

export const GUY = {
  skinLight: '#fde3cc',
  skin: '#f2c6a2',
  skinShade: '#d69c74',
  skinDeep: '#b9805c',
  hairLight: '#9a6a46',
  hair: '#5e3d29',
  hairDeep: '#2e1e15',
  strand: '#b48359',
  irisLight: '#e7ad6c',
  iris: '#9a5e30',
  irisDeep: '#4a2914',
  lip: '#a54e3c',
  mouth: '#5c2620',
  tongue: '#e46a5c',
  teeLight: '#ff9473',
  tee: C.tomato,
  teeDeep: '#b5402a',
  shortsLight: '#46558f',
  shorts: C.fur,
  shortsDeep: '#0f1428',
  band: '#46548c',
  slipperLight: '#ffffff',
  slipper: '#eef0f6',
  sole: '#b3bacf',
  blush: '#ff8f80',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

/** The shoulders, elbows and hips: where each limb turns (life.css uses the same numbers). */
const SHOULDER = { left: 24.2, right: 39.8, y: 39.2, lean: 14 };
const ELBOW_Y = 46;

/**
 * One arm, drawn hanging straight down from its shoulder at x = sx and leaned out by `lean` degrees: the sleeve's
 * round cap is centred on the shoulder and the forearm's round top on the elbow, so the arm turns at either without
 * a gap. `inner` is the side toward his body (1 for his left as we see it, -1 for the other).
 */
function Arm({
  sx,
  lean,
  inner,
  fill,
  hand,
  children,
}: {
  sx: number;
  lean: number;
  inner: 1 | -1;
  fill: { tee: string; skin: string; deep: string };
  hand: string;
  children?: ReactNode;
}) {
  const g = GUY;
  const y = SHOULDER.y;
  const e = ELBOW_Y;
  return (
    <g transform={`rotate(${lean} ${sx} ${y})`}>
      <path d={`M${sx - 1.75} 42H${sx + 1.75}V${e}A1.75 1.75 0 0 1 ${sx - 1.75} ${e}Z`} fill={fill.skin} />
      <g className={`gy-fore gy-fore-${inner === 1 ? 'left' : 'right'}`}>
        <path d={`M${sx - 1.75} ${e}A1.75 1.75 0 0 1 ${sx + 1.75} ${e}L${sx + 1.5} 50.9H${sx - 1.5}Z`} fill={fill.skin} />
        <g className="gy-hand">
          <ellipse cx={sx} cy="51.9" rx="1.95" ry="2.1" fill={hand} />
          <ellipse cx={sx + inner * 1.35} cy="51.1" rx="0.72" ry="1.15" fill={g.skinLight} opacity="0.75" />
          <path d={`M${sx - inner * 0.7} 53.3Q${sx} 53.7 ${sx + inner * 0.7} 53.3`} {...round} stroke={g.skinShade} strokeWidth="0.45" />
        </g>
        {children}
      </g>
      <path d={`M${sx - 2.85} ${y}A2.85 2.85 0 0 1 ${sx + 2.85} ${y}L${sx + 2.7} 44.2Q${sx} 45 ${sx - 2.7} 44.2Z`} fill={fill.tee} />
      <path d={`M${sx + inner * 2.3} 40.6Q${sx + inner * 1.9} 42.2 ${sx + inner * 2.2} 43.6`} {...round} stroke={fill.deep} strokeWidth="0.5" opacity="0.5" />
      <path d={`M${sx - 2.65} 43.7Q${sx} 44.5 ${sx + 2.65} 43.7`} {...round} stroke={fill.deep} strokeWidth="0.6" opacity="0.75" />
    </g>
  );
}

/** One leg: its side of the shorts, the bare leg and a slipper, drawn for his left; the right is its mirror. */
function Leg({ side, fill }: { side: 'left' | 'right'; fill: { shorts: string; skin: string; slipper: string } }) {
  const g = GUY;
  const m = side === 'left' ? (d: string) => d : mirror;
  const cx = (x: number) => (side === 'left' ? x : 64 - x);
  return (
    <>
      <path d={m('M25.8 45.4L32.4 45.4L32.2 52.4L31.7 55.2Q31.6 55.9 30.9 55.9L24 55.9Q23.2 55.9 23.2 55.1L23.6 51.4Z')} fill={fill.shorts} />
      <path d={m('M23.4 55.2Q27.4 55.9 31.6 55.3')} {...round} stroke={g.shortsDeep} strokeWidth="0.6" opacity="0.8" />
      <path d={m('M31.3 52.6Q30.7 54.2 30.9 55.6')} {...round} stroke={g.shortsDeep} strokeWidth="0.5" opacity="0.7" />
      <g fill={C.marigold}>
        <circle cx={cx(25.6)} cy="53.4" r="0.55" />
        <circle cx={cx(29.2)} cy="54.6" r="0.55" />
        <circle cx={cx(27.8)} cy="51.6" r="0.5" />
      </g>
      <path d={m('M25.7 55.6L29.3 55.6L29.05 59.5Q27.4 60.1 25.95 59.5Z')} fill={fill.skin} />
      <path d={m('M26.7 56.7Q27.5 57.1 28.3 56.7')} {...round} stroke={g.skinShade} strokeWidth="0.45" opacity="0.6" />
      <path d={m('M23.4 60.3C23.4 58.7 25.1 58 27.3 58C29.5 58 31.2 58.7 31.2 60.3C31.2 61.4 29.7 61.95 27.3 61.95C24.9 61.95 23.4 61.4 23.4 60.3Z')} fill={fill.slipper} />
      <path d={m('M23.7 60.9Q27.3 62.6 30.9 60.9')} {...round} stroke={g.sole} strokeWidth="0.85" />
      <path d={m('M24.5 58.9Q27.3 58 30.1 58.9')} {...round} stroke={g.slipperLight} strokeWidth="0.6" opacity="0.9" />
    </>
  );
}

function GuyArt({ uid }: { uid: string }) {
  const g = GUY;
  const id = (name: string) => `${uid}-gy-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const tee = url('tee');
  const shorts = url('shorts');
  const limb = url('limb');
  const limbDeep = url('limb-deep');
  const hand = url('hand');
  const slipper = url('slipper');
  const teeNap = url('tee-nap');
  const shortsNap = url('shorts-nap');
  const limbV = url('limb-v');
  return (
    <>
      <EyeClips uid={uid} eyes={guyEyes} />
      <defs>
        <radialGradient id={id('skin')} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={g.skinLight} />
          <stop offset="0.6" stopColor={g.skin} />
          <stop offset="1" stopColor={g.skinShade} />
        </radialGradient>
        <linearGradient id={id('limb')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={g.skinLight} />
          <stop offset="0.5" stopColor={g.skin} />
          <stop offset="1" stopColor={g.skinShade} />
        </linearGradient>
        <linearGradient id={id('limb-deep')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={g.skin} />
          <stop offset="0.55" stopColor={g.skinShade} />
          <stop offset="1" stopColor={g.skinDeep} />
        </linearGradient>
        <radialGradient id={id('hand')} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={g.skinLight} />
          <stop offset="0.55" stopColor={g.skin} />
          <stop offset="1" stopColor={g.skinShade} />
        </radialGradient>
        <radialGradient id={id('hair')} cx="0.3" cy="0.18" r="0.95">
          <stop offset="0" stopColor={g.hairLight} />
          <stop offset="0.5" stopColor={g.hair} />
          <stop offset="1" stopColor={g.hairDeep} />
        </radialGradient>
        <linearGradient id={id('stubble')} gradientUnits="userSpaceOnUse" x1="0" y1="25" x2="0" y2="35.4">
          <stop offset="0" stopColor={g.hairDeep} stopOpacity="0" />
          <stop offset="0.45" stopColor={g.hairDeep} stopOpacity="0.1" />
          <stop offset="1" stopColor={g.hairDeep} stopOpacity="0.22" />
        </linearGradient>
        <radialGradient id={id('iris')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={g.irisLight} />
          <stop offset="0.5" stopColor={g.iris} />
          <stop offset="1" stopColor={g.irisDeep} />
        </radialGradient>
        <radialGradient id={id('tee')} gradientUnits="userSpaceOnUse" cx="27.4" cy="38.6" r="15.5">
          <stop offset="0" stopColor={g.teeLight} />
          <stop offset="0.5" stopColor={g.tee} />
          <stop offset="1" stopColor={g.teeDeep} />
        </radialGradient>
        <radialGradient id={id('shorts')} gradientUnits="userSpaceOnUse" cx="27" cy="49.6" r="13">
          <stop offset="0" stopColor={g.shortsLight} />
          <stop offset="0.55" stopColor={g.shorts} />
          <stop offset="1" stopColor={g.shortsDeep} />
        </radialGradient>
        <radialGradient id={id('tee-nap')} gradientUnits="userSpaceOnUse" cx="29" cy="46" r="19">
          <stop offset="0" stopColor={g.teeLight} />
          <stop offset="0.5" stopColor={g.tee} />
          <stop offset="1" stopColor={g.teeDeep} />
        </radialGradient>
        <radialGradient id={id('shorts-nap')} gradientUnits="userSpaceOnUse" cx="47.5" cy="48.5" r="10.5">
          <stop offset="0" stopColor={g.shortsLight} />
          <stop offset="0.55" stopColor={g.shorts} />
          <stop offset="1" stopColor={g.shortsDeep} />
        </radialGradient>
        <linearGradient id={id('limb-v')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={g.skinLight} />
          <stop offset="0.5" stopColor={g.skin} />
          <stop offset="1" stopColor={g.skinShade} />
        </linearGradient>
        <radialGradient id={id('slipper')} cx="0.38" cy="0.25" r="0.85">
          <stop offset="0" stopColor={g.slipperLight} />
          <stop offset="0.55" stopColor={g.slipper} />
          <stop offset="1" stopColor={g.sole} />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={g.blush} />
          <stop offset="1" stopColor={g.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('bubble')} cx="0.38" cy="0.34" r="0.7">
          <stop offset="0" stopColor={C.white} stopOpacity="0.35" />
          <stop offset="0.7" stopColor={g.bubble} stopOpacity="0.45" />
          <stop offset="1" stopColor={g.bubbleRim} stopOpacity="0.7" />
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
              <Leg side="left" fill={{ shorts, skin: limb, slipper }} />
            </g>
          </g>
          <g className="av-step av-step-right">
            <Leg side="right" fill={{ shorts, skin: limbDeep, slipper }} />
          </g>
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              {/* The seat of his shorts, under the hem of his tee; the legs of them swing with his legs. */}
              <path d="M24.1 48H39.9L40.3 52.6Q36.4 53.2 33 53.2L32 54.2L31 53.2Q27.6 53.2 23.7 52.6Z" fill={shorts} />
              <path d="M32 51.6V54" {...round} stroke={g.shortsDeep} strokeWidth="0.5" opacity="0.7" />
              <g fill={C.marigold}>
                <circle cx="26.6" cy="52.3" r="0.5" />
                <circle cx="35.6" cy="52.5" r="0.5" />
                <circle cx="38.6" cy="52" r="0.5" />
              </g>
              <rect x="24" y="49.5" width="16" height="1.9" rx="0.7" fill={g.band} />
              <path d="M24.6 50.1H39.4" {...round} stroke={C.white} strokeWidth="0.35" opacity="0.25" />
              {/* His neck, then the tee: a crew neck, the light on his left shoulder, a soft fold at his right side. */}
              <path d="M29.2 31.4H34.8V36.2Q32 38.2 29.2 36.2Z" fill={g.skinShade} />
              <path d="M29.2 34.6Q32 36.4 34.8 34.6V35.6Q32 37.4 29.2 35.6Z" fill={g.skinDeep} opacity="0.45" />
              <path
                d="M28.4 35.4C26.6 35.7 25.2 36.2 24.4 37.2L24.6 40C24.4 43 24.2 46 24.2 49.4C24.2 50 24.6 50.4 25.2 50.4Q32 51 38.8 50.4C39.4 50.4 39.8 50 39.8 49.4C39.8 46 39.6 43 39.4 40L39.6 37.2C38.8 36.2 37.4 35.7 35.6 35.4C34.6 36.7 33.4 37.3 32 37.3C30.6 37.3 29.4 36.7 28.4 35.4Z"
                fill={tee}
              />
              <path d="M37.6 41.4C38.4 44 38.6 47 38.3 50.2" {...round} stroke={g.teeDeep} strokeWidth="0.7" opacity="0.4" />
              <path d="M28.4 35.5C29.4 36.7 30.6 37.3 32 37.3C33.4 37.3 34.6 36.7 35.6 35.5" {...round} stroke={g.teeDeep} strokeWidth="1.1" />
              <g className="av-arms">
                <g className="av-arm-left">
                  <Arm sx={SHOULDER.left} lean={SHOULDER.lean} inner={1} fill={{ tee, skin: limb, deep: g.teeDeep }} hand={hand}>
                    {/* An open hand, palm out: drawn hanging, it shows with the arm raised, so its fingers point up
                        and its thumb in toward his head. */}
                    <g className="av-palm" opacity="0">
                      <path
                        d="M22.5 51.6V53.9M23.65 52.1V54.6M24.75 52.1V54.6M25.85 51.6V53.9"
                        {...round}
                        stroke={g.skin}
                        strokeWidth="1.05"
                      />
                      <path d="M22.3 50.9Q21.2 50.6 20.8 49.4" {...round} stroke={g.skin} strokeWidth="1.1" />
                      <ellipse cx="24.2" cy="51.3" rx="2.05" ry="1.85" fill={g.skinLight} />
                      <path d="M23.2 51.9Q24.2 52.4 25.2 51.9" {...round} stroke={g.skinShade} strokeWidth="0.4" />
                    </g>
                    {/* A fist, for a cheer: knuckles at the top as it is raised, the thumb folded across. */}
                    <g className="gy-fist" opacity="0">
                      <rect x="22.15" y="50.2" width="4.1" height="3.9" rx="1.7" fill={hand} />
                      <path d="M22.9 53.4H25.5M23.2 51.7Q24.4 51.2 25.6 51.6" {...round} stroke={g.skinShade} strokeWidth="0.45" />
                    </g>
                  </Arm>
                </g>
                <g className="av-arm-right">
                  <Arm sx={SHOULDER.right} lean={-SHOULDER.lean} inner={-1} fill={{ tee, skin: limbDeep, deep: g.teeDeep }} hand={hand} />
                </g>
              </g>
              {/* Cross: arms folded over his tee, the sleeves at his sides, the elbows out a little; the top forearm
                  ends in a hand resting on his other arm, the lower one tucked under the far sleeve. */}
              <g className="av-crossed" opacity="0">
                <g transform={`rotate(9 ${SHOULDER.left} ${SHOULDER.y})`}>
                  <path d="M22.45 42H25.95V46A1.75 1.75 0 0 1 22.45 46Z" fill={limb} />
                  <path d="M21.35 39.2A2.85 2.85 0 0 1 27.05 39.2L26.9 44.2Q24.2 45 21.5 44.2Z" fill={tee} />
                  <path d="M21.55 43.7Q24.2 44.5 26.85 43.7" {...round} stroke={g.teeDeep} strokeWidth="0.6" opacity="0.75" />
                </g>
                <path d="M22 46.8C21.4 45.4 22.4 44.4 24 44.4C29 44.4 34.6 44 39.6 43.6L40.4 46.6C35 47.2 29 47.6 24.2 48C23.2 48.1 22.4 47.6 22 46.8Z" fill={limbDeep} />
                <g transform={`rotate(-9 ${SHOULDER.right} ${SHOULDER.y})`}>
                  <path d="M38.05 42H41.55V46A1.75 1.75 0 0 1 38.05 46Z" fill={limbDeep} />
                  <path d="M36.95 39.2A2.85 2.85 0 0 1 42.65 39.2L42.5 44.2Q39.8 45 37.1 44.2Z" fill={tee} />
                  <path d="M37.15 43.7Q39.8 44.5 42.45 43.7" {...round} stroke={g.teeDeep} strokeWidth="0.6" opacity="0.75" />
                </g>
                <path d="M42.4 45.4C42.6 46.8 41.6 47.6 40.2 47.3C35.4 46.4 29.8 45.8 26 45.8C24 45.8 22.8 45 22.8 43.6C22.8 42.2 24 41.4 25.6 41.6C31 42.2 36.6 43 40.4 43.8C41.6 44 42.3 44.6 42.4 45.4Z" fill={limb} />
                <path d="M23.4 42.6Q24.4 42.1 25.4 42.5M23.2 43.8Q24.2 43.3 25.3 43.7" {...round} stroke={g.skinShade} strokeWidth="0.4" />
                <path d="M27 45.9C31 46 35.6 46.6 39.8 47.3" {...round} stroke={g.skinDeep} strokeWidth="0.45" opacity="0.6" />
              </g>
            </g>
            {/* Napping on his tummy behind his head, which rests on his folded forearms: his tee's back, the seat of
                his shorts, his calves and slippers with their soles up, the near one twitching in a dream. */}
            <g className="av-nap" opacity="0">
              <path d="M52.6 61H57.6C58.4 61 58.8 60.4 58.6 59.6L57.8 54.4C57.6 53.4 56.8 52.8 55.8 52.8H53Z" fill={limbDeep} />
              <path d="M56.2 52.2C57.6 51.4 59.6 52 60.1 53.6C60.6 55.2 59.8 56.8 58.4 57.2C57.2 57.6 56 56.8 55.6 55.6C55.2 54.2 55.4 52.8 56.2 52.2Z" fill={g.sole} />
              <path d="M44 61L44.6 49.4C46.4 47.2 49.8 46.6 52.4 47.8C54.8 48.9 55.8 51.6 55.4 54.4L54.6 61Z" fill={shortsNap} />
              <g fill={C.marigold}>
                <circle cx="48.4" cy="50.6" r="0.55" />
                <circle cx="52.2" cy="52.2" r="0.55" />
                <circle cx="49.6" cy="55.2" r="0.55" />
                <circle cx="53" cy="57.8" r="0.55" />
                <circle cx="47.2" cy="58.6" r="0.55" />
              </g>
              <path d="M44.3 50.2L46.2 49.6L45.8 61H44Z" fill={g.band} />
              <path d="M21.6 61L21.8 53.4C23.6 48.4 28.6 45 34.4 44.6C39.2 44.3 43.4 46.2 46.2 49.2L46.4 61Z" fill={teeNap} />
              <path d="M30.8 47.4Q34.6 49.6 35.6 53.6M37.4 46.8C40.6 47.4 43.2 48.8 45 50.8" {...round} stroke={g.teeDeep} strokeWidth="0.6" opacity="0.4" />
              <path d="M46.2 49.4L46.4 61" {...round} stroke={g.teeDeep} strokeWidth="0.7" opacity="0.6" />
              <g className="av-dream">
                <path d="M54.4 61H58.8C59.6 61 60 60.4 59.8 59.6L59.2 57.4C59 56.6 58.2 56 57.4 56H54.6Z" fill={limb} />
                <path d="M57.6 55.2C59.2 54.2 61.4 55 61.8 56.8C62.2 58.6 61.2 60.4 59.6 60.8C58.2 61.1 56.9 60.2 56.6 58.8C56.3 57.4 56.6 55.9 57.6 55.2Z" fill={slipper} />
                <path d="M58.6 55.4C60.2 55.2 61.4 56.6 61.4 58.2C61.4 59.4 60.8 60.3 59.9 60.6" {...round} stroke={g.sole} strokeWidth="0.85" />
              </g>
            </g>
            <g className="av-head">
              <ellipse cx="20.5" cy="24.2" rx="2" ry="2.9" fill={g.skin} />
              <ellipse cx="43.5" cy="24.2" rx="2" ry="2.9" fill={g.skinShade} />
              <path d="M20.2 22.7Q19.4 24.3 20.4 25.8M43.8 22.7Q44.6 24.3 43.6 25.8" {...round} stroke={g.skinDeep} strokeWidth="0.55" opacity="0.6" />
              <path
                d="M32 10.2c6.8 0 11.6 5 11.6 12.4 0 7.6-5 12.8-11.6 12.8s-11.6-5.2-11.6-12.8c0-7.4 4.8-12.4 11.6-12.4Z"
                fill={url('skin')}
              />
              {/* Light stubble: the jaw, chin and upper lip, fading in toward the chin. */}
              <path
                d="M21.2 24.6c.2 6.4 4.6 10.8 10.8 10.8s10.6-4.4 10.8-10.8c-.6 2.6-2 4.2-3.8 4.6-1.8-1.4-4.2-1.8-7-1.8s-5.2.4-7 1.8c-1.8-.4-3.2-2-3.8-4.6Z"
                fill={url('stubble')}
              />
              {/* Styled hair: short at the sides with neat sideburns, the front swept up and over into a quiff that
                  curls out to the right; a soft shadow under it on his brow. */}
              <path d="M22.9 21.2C23.2 19.4 24.4 18.3 26 17.6C28.4 16.6 31.4 15.7 34.2 15.5C37 15.4 39.6 16.3 40.8 18.6C41.3 19.6 41.5 20.6 41.6 21.4" {...round} stroke={g.skinShade} strokeWidth="1.4" opacity="0.35" />
              <path
                d="M21.2 22.8C20.6 19.6 20.2 16.4 20.8 13.4C21.6 9.4 24.6 6.2 29 4.6C31.8 3.6 35.2 3.2 38.2 3.6C40.6 3.9 42.6 4.9 43.8 6.4C44.4 7.2 44.6 8 44.4 8.8C43.8 8.2 43 7.9 42.2 8C43.4 10.2 44 13 43.8 16.4C43.7 18.6 43.4 20.8 42.8 22.8L41.8 22.6C41.8 20.8 41.5 19.2 40.8 17.8C39.8 15.8 38.2 14.6 36.2 14.2C33.8 13.8 31 14.4 28.6 15.4C26.4 16.1 24.2 16.9 22.9 18.1C22.4 19.4 22.2 21 22.2 22.6Z"
                fill={url('hair')}
              />
              <path
                d="M23.8 15C25.2 10.8 29.4 7.4 35.6 6.4M28 14.6C30.4 11.4 34.6 9.4 40 9.4M34.2 4.8C37.4 4.4 40.6 4.8 42.6 6.4"
                {...round}
                stroke={g.strand}
                strokeWidth="0.75"
                opacity="0.7"
              />
              <path d="M22.4 10.8C23.6 8.4 25.6 6.8 28 5.8" {...round} stroke={g.strand} strokeWidth="0.9" opacity="0.5" />
              <g className="av-face">
                <g className="av-calm">
                  <path className="av-brow av-brow-left" d="M23.4 20.3q3-1.7 6.2-.6" {...round} stroke={g.hairDeep} strokeWidth="1.55" />
                  <path className="av-brow av-brow-right" d="M34.4 19.3q3.2-1.5 6.2.6" {...round} stroke={g.hairDeep} strokeWidth="1.55" />
                </g>
                <Eyes uid={uid} eyes={guyEyes} iris={url('iris')} />
                <path className="av-happy" d="M24.3 24.8Q26.7 22.2 29.1 24.8M34.9 24.8Q37.3 22.2 39.7 24.8" {...round} stroke={g.hairDeep} strokeWidth="1.5" />
                <path className="av-shut" opacity="0" d="M24.3 23.8Q26.7 26 29.1 23.8M34.9 23.8Q37.3 26 39.7 23.8" {...round} stroke={g.hairDeep} strokeWidth="1.35" />
                <g className="av-glare" opacity="0">
                  <path d={GLARE.brow} fill={g.hairDeep} />
                  <path d={mirror(GLARE.brow)} fill={g.hairDeep} />
                  {[26.7, 37.3].map((cx, i) => (
                    <g className="av-eye" key={i}>
                      <path d={i ? mirror(GLARE.eye) : GLARE.eye} fill={url('iris')} />
                      <g clipPath={url(`glare-${i}`)}>
                        <g className={i ? 'av-look-right' : 'av-look-left'}>
                          <circle cx={cx + (i ? -0.3 : 0.3)} cy="24.6" r="1.35" fill={C.ink} />
                          <circle cx={cx + (i ? 0.5 : 1.1)} cy="24.1" r="0.5" fill={C.white} />
                        </g>
                      </g>
                    </g>
                  ))}
                  <path d="M31.3 20.2Q31.6 21.2 31.2 22M32.7 20.2Q32.4 21.2 32.8 22" {...round} stroke={g.skinDeep} strokeWidth="0.5" />
                </g>
                <g className="av-blush">
                  <ellipse cx="22.9" cy="28.6" rx="2.5" ry="1.45" fill={url('blush')} opacity="0.45" />
                  <ellipse cx="41.1" cy="28.6" rx="2.5" ry="1.45" fill={url('blush')} opacity="0.45" />
                </g>
                <path d="M32.3 25.6q-1 2.5.4 3" {...round} stroke={g.skinShade} strokeWidth="0.85" />
                <path d="M31.8 26.4q-.2.8 0 1.4" {...round} stroke={C.white} strokeWidth="0.45" opacity="0.45" />
                <path className="av-smile" d="M28.5 30.9Q32.1 33.5 35.9 30.4M35.7 30.2l.8-.45" {...round} stroke={g.lip} strokeWidth="1.1" />
                <g className="av-grin" opacity="0">
                  <path d="M28.1 30.2Q32 31.5 36 29.9Q35.5 34.7 32 34.8Q28.7 34.7 28.1 30.2Z" fill={g.mouth} />
                  <path d="M28.6 30.55Q32 31.75 35.5 30.35L35.35 31.45Q32 32.7 28.85 31.6Z" fill={C.white} />
                  <path d="M29.9 33.8Q32 32.6 34.3 33.6Q33.5 34.75 32 34.8Q30.6 34.75 29.9 33.8Z" fill={g.tongue} />
                  <path d="M28.1 30.2Q32 31.5 36 29.9Q35.5 34.7 32 34.8Q28.7 34.7 28.1 30.2Z" {...round} stroke={g.lip} strokeWidth="0.7" />
                </g>
                <g className="gy-yawn" opacity="0">
                  <ellipse cx="32" cy="32" rx="1.9" ry="2.3" fill={g.mouth} stroke={g.lip} strokeWidth="0.6" />
                  <ellipse cx="32" cy="33.3" rx="1.2" ry="0.75" fill={g.tongue} />
                </g>
                <path className="av-frown" opacity="0" d="M29.3 33Q32 30.9 34.7 32.8" {...round} stroke={g.lip} strokeWidth="1.1" />
                {/* Napping: a little bubble from his nose, growing as he breathes out. */}
                <g className="av-bubble" opacity="0">
                  <circle cx="35" cy="29" r="2.2" fill={url('bubble')} stroke={g.bubbleRim} strokeWidth="0.4" />
                  <path d="M33.9 28Q34.3 27.3 35.1 27.2" {...round} stroke={C.white} strokeWidth="0.5" />
                </g>
              </g>
              {/* Cross: as he huffs, a puff of steam rises by each ear. */}
              <g className="gy-huff" opacity="0">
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
            {/* Napping: his forearms folded flat under his chin, the hands meeting, a sleeve at each elbow. */}
            <g className="av-nap-front" opacity="0">
              <rect x="8.6" y="57.2" width="11.6" height="3.5" rx="1.75" fill={limbV} />
              <ellipse cx="20.6" cy="58.9" rx="2.1" ry="1.95" fill={hand} />
              <path d="M32.6 53.4H36.6C38 53.4 38.8 54.4 38.8 55.8V58C38.8 59.2 38 59.8 36.8 59.8H33Z" fill={teeNap} />
              <path d="M33.3 53.7Q33.8 56.4 33.5 59.4" {...round} stroke={g.teeDeep} strokeWidth="0.6" opacity="0.7" />
              <rect x="24.2" y="55.6" width="9.6" height="3.5" rx="1.7" fill={limbV} />
              <ellipse cx="24" cy="57.3" rx="2.1" ry="1.95" fill={hand} />
              <path d="M22.6 56.5Q23.3 56 24.2 56.3M22.4 57.7Q23.1 57.2 24 57.5" {...round} stroke={g.skinShade} strokeWidth="0.4" />
            </g>
            <g className="av-zzz" opacity="0">
              <path d="M46.6 9.4h2.6l-2.6 3h2.6" {...round} stroke={C.steel} strokeWidth="1.6" />
              <path d="M50.6 4.4h3.2l-3.2 3.6h3.2" {...round} stroke={C.steel} strokeWidth="1.8" />
              <path d="M55-.8h3.8l-3.8 4.2h3.8" {...round} stroke={C.steel} strokeWidth="2" />
            </g>
            <g className="av-notes" opacity="0">
              <g>
                <ellipse cx="51.4" cy="15.2" rx="1.5" ry="1.1" transform="rotate(-22 51.4 15.2)" fill={C.marigold} />
                <path d="M52.7 14.7V9.6q1.7.5 2.3 2.3" {...round} stroke={C.marigold} strokeWidth="0.9" />
              </g>
              <g>
                <ellipse cx="56.4" cy="9.4" rx="1.3" ry="0.95" transform="rotate(-22 56.4 9.4)" fill={C.marigold} />
                <path d="M57.5 9V4.6q1.5.4 2 2" {...round} stroke={C.marigold} strokeWidth="0.8" />
              </g>
            </g>
          </g>
        </g>
      </g>
    </>
  );
}

export const companion: Avatar = {
  id: 'guy',
  name: 'Guy',
  about: 'Weekend comfy',
  eyes: guyEyes,
  travel: { x: 0.9, y: 0.8 },
  dilate: { x: 0.12, y: 0.12 },
  pivot: [32, 35],
  Art: GuyArt,
  lively: true,
  glow: true,
};
