import './life.css';
import { C, EyeClips, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the gal: a woman with long wavy hair and gold hoops, standing whole ----------
   Painted rather than flat, like the panda: soft light from the upper left on her skin, her chestnut hair and her
   clothes, glowing green eyes with two sparkles and a lash flick, rosy cheeks and a soft smile. Long wavy hair with
   side-swept bangs, falling behind her shoulders; gold hoop earrings; a camel blazer over a white top with a fine gold
   necklace; slim navy trousers and brown loafers. Its own gradients, so no av-fur.
   She lives the same day in the bubble as the panda, but rests standing, so her legs (av-stance, each av-step swinging
   from its hip) show all the time and her torso never rises. She breathes (av-breath); her hair (gl-fall, all of it
   in her head, av-head, so it goes where her head goes) sways as she walks and swings as she dances, her bangs
   (av-mane) sway, and a hoop (av-earring) swings and a brow (av-brow) lifts where an ear would flick. Each arm turns
   at the shoulder (av-arm-left, av-arm-right) and bends at the elbow (gl-fore), so a hand comes up beside her head to
   wave, to cheer and to dance, with an open palm (av-palm). Parts only that life shows start hidden: for a nap, eyes
   shut (av-shut), Zs (av-zzz), a bubble at her nose (av-bubble) and her body sitting on the floor with her knees drawn
   up (av-nap behind her head, a loafer that twitches in a dream, av-dream), her head resting on her folded arms
   (av-nap-front) while her standing body (av-up, av-stance) goes; an open grin (av-grin), a hummed "o" (gl-hum), a
   yawn (gl-yawn), notes to hum (av-notes), and the cross face and folded arms of a habit left waiting: arms crossed
   over her chest (av-crossed, while her arms, av-arms, go), heavy brows slanting down over narrowed eyes (av-glare, in
   place of her brows and eyes, av-calm and av-eyes) and a frown (av-frown); her left foot stamps (av-stomp). */

export const galEyes: EyeSpec[] = [27.3, 36.7].map((cx) => ({
  cx,
  cy: 24,
  rx: 2.45,
  ry: 2.95,
  pupil: { rx: 1.4, ry: 1.7 },
  glint: { dx: 0.85, dy: -1.15, r: 0.82 },
  glint2: { dx: -0.85, dy: 1.15, r: 0.42 },
}));

export const GAL = {
  skinLight: '#fff0e4',
  skin: '#f9d5bb',
  skinShade: '#e8ac8a',
  skinDeep: '#c98466',
  hairLight: '#9c623f',
  hair: '#663925',
  hairDeep: '#3a1b0e',
  hairSheen: '#d39a70',
  brow: '#4a271a',
  lash: '#2a130c',
  irisLight: '#d4f7b8',
  iris: '#4fa66a',
  irisDeep: '#1d4f33',
  pupil: '#11201a',
  lip: '#d65f5a',
  lipDeep: '#a83f40',
  mouth: '#7c2832',
  tongue: '#f08a84',
  blush: '#ff8f80',
  blazerLight: '#ecc08f',
  blazer: '#c98f5e',
  blazerDeep: '#8e5a30',
  lapel: '#d9a573',
  topLight: '#ffffff',
  topShade: '#e4dad0',
  navyLight: '#4a5683',
  navy: '#2b3352',
  navyDeep: '#151a30',
  shoeLight: '#ab6443',
  shoe: '#6e3a26',
  shoeDeep: '#381a10',
  goldLight: '#fff1b8',
  goldDeep: '#b8790f',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

/** A rounded limb from (x1, y1) to (x2, y2): a round end r1 across at its start and r2 at its end. */
function limb(x1: number, y1: number, x2: number, y2: number, r1: number, r2: number) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const nx = -(y2 - y1) / len;
  const ny = (x2 - x1) / len;
  const f = (v: number) => +v.toFixed(2);
  return (
    `M${f(x1 + nx * r1)} ${f(y1 + ny * r1)}A${r1} ${r1} 0 0 1 ${f(x1 - nx * r1)} ${f(y1 - ny * r1)}` +
    `L${f(x2 - nx * r2)} ${f(y2 - ny * r2)}A${r2} ${r2} 0 0 1 ${f(x2 + nx * r2)} ${f(y2 + ny * r2)}Z`
  );
}

// Her arms, drawn hanging a little out from her sides: each turns at the shoulder and bends at the elbow (the
// pivots in life.css). Left as we see it; the right is its mirror.
const SHOULDER = [23.2, 38.4];
const ELBOW = [21.9, 43.7];
const WRIST = [20.95, 47.6];
const mx = (x: number) => +(64 - x).toFixed(2);

const ARM = {
  upper: [limb(SHOULDER[0], SHOULDER[1], ELBOW[0], ELBOW[1], 2.35, 2.05), limb(mx(SHOULDER[0]), SHOULDER[1], mx(ELBOW[0]), ELBOW[1], 2.35, 2.05)],
  fore: [limb(ELBOW[0], ELBOW[1], WRIST[0], WRIST[1], 2.05, 1.85), limb(mx(ELBOW[0]), ELBOW[1], mx(WRIST[0]), WRIST[1], 2.05, 1.85)],
  cuff: 'M19.05 46.75C20.2 47.35 21.8 47.6 22.95 47.25',
  /** The relaxed hand, its back to us, the thumb toward the front. */
  hand: 'M19.35 47.7C18.85 49.1 19.15 50.65 20.4 51.05C21.7 51.45 22.6 50.35 22.6 48.9C22.6 48.3 22.5 47.8 22.4 47.4Z',
  thumb: 'M22.4 48.5C22.7 49.15 22.6 49.85 22.15 50.25',
  /** The open hand, palm out, the fingers on from the wrist and the thumb to the outside. */
  palm: 'M19.3 47.6C18.3 47.7 17.6 48.5 17.9 49.3C18.15 49.9 18.8 49.95 19.25 49.6C19.1 50.6 19.3 51.6 19.9 52.05C20.3 52.35 20.8 52.2 20.95 51.75C21.1 52.4 21.7 52.6 22.15 52.2C22.6 52.4 23.15 52 23.1 51.3C23.3 50.2 23.1 48.6 22.75 47.45Z',
  palmLines: 'M20.6 50.6L20.55 51.6M21.75 50.6L21.8 51.7M19.6 49.7C20.4 50.2 21.4 50.2 22.3 49.6',
};

// The cross face: a heavy brow slanting down to the nose, the eye under it cut flat on a slant with its pupil pressed
// up under the lid, and a crease by the nose.
const GLARE = {
  eye: 'M24.55 21.7L30.05 23.55C29.95 25.75 28.8 26.95 27.3 26.95C25.6 26.95 24.55 25.45 24.55 23.6C24.55 22.95 24.55 22.3 24.55 21.7Z',
  lid: 'M23.9 21.35L30.5 23.65',
  brow: 'M23.3 19.2C25.9 19.05 28.7 20.1 30.9 21.85C30.75 22.45 30.15 22.6 29.7 22.3C27.8 21.25 25.75 20.65 23.6 20.45C22.95 20.3 22.9 19.45 23.3 19.2Z',
  crease: 'M31.15 20.7Q31.7 21.3 31.45 22.1',
};

// Her legs, each swinging from its hip under the blazer: slim navy trousers, a glimpse of ankle and a loafer.
const LEG = {
  trouser: 'M23 43.4L32.4 43.4L32 51.6C31.6 54.2 31 56.8 30.6 59L25.2 59C24.8 56.4 24.2 53.2 23.8 50.4Z',
  crease: 'M27.9 51.6C27.9 54 27.85 56.4 27.85 58.6',
  hem: 'M25.3 58.7L30.5 58.7',
  ankle: 'M25.9 58.5L29.9 58.5L29.8 60.3L26 60.3Z',
  shoe: 'M24.75 61.5C24.15 60 25.6 59.05 27.9 59.05C30.2 59.05 31.65 60 31.05 61.5C30.25 62.05 25.55 62.05 24.75 61.5Z',
  strap: 'M26 60.15C27.2 59.75 28.6 59.75 29.8 60.15',
  sole: 'M25 61.6C26.4 62.1 29.4 62.1 30.8 61.6',
};

// Her blazer's left front (the right is its mirror), open in a V to a button over the white top; its lapel.
const BLAZER = {
  front: 'M28.4 35C26 35.4 24 36 22.6 36.8C21.4 37.5 21 38.7 21.2 40.1L22 50.3C24.8 51.1 28.4 51.4 31.4 51.2L32 45.8Z',
  lapel: 'M28.4 35L32 45.8L30.5 43C29.2 41.4 27.4 40 25.7 38.85L27.05 37.85L26.1 36.2Z',
  fold: 'M32 45.8L30.5 43C29.2 41.4 27.4 40 25.7 38.85L27.05 37.85L26.1 36.2',
  pocket: 'M23.5 47.5L27.9 47.85',
};

// Her long hair, behind her head and shoulders: waving down past her shoulders to curling tips.
const FALL =
  'M32 8.2C24.2 8.2 17.6 12.2 16.2 18.8C15.2 22.6 16.6 25.2 15.6 28.6C14.6 32 12.4 33.8 12.8 37.6C13.2 41 15.4 42 14.6 45.2C14.1 46.6 14.6 48 15.8 48.6C16.4 47.6 17.4 47.2 18.2 47.6C18.8 48.4 19.8 48.8 20.6 48.4C21.2 47.6 22.2 47.4 23.2 47.6L26.4 44.4L37.6 44.4L40.8 47.6C41.8 47.4 42.8 47.6 43.4 48.4C44.2 48.8 45.2 48.4 45.8 47.6C46.6 47.2 47.6 47.6 48.2 48.6C49.4 48 49.9 46.6 49.4 45.2C48.6 42 50.8 41 51.2 37.6C51.6 33.8 49.4 32 48.4 28.6C47.4 25.2 48.8 22.6 47.8 18.8C46.4 12.2 39.8 8.2 32 8.2Z';
const FALL_LIGHT = 'M17.6 21.4C16.9 24.6 18 26.6 17.1 29.7C16.2 32.8 14.4 34.6 14.6 37.6C14.8 40.6 16.9 41.8 16.4 45';
const FALL_DEEP = 'M19.6 31.4C18.6 34.2 16.9 36.4 17.3 39.6C17.5 41.4 18.6 42.6 18.4 44.6';

function GalEyes({ uid, iris }: { uid: string; iris: string }) {
  const g = GAL;
  return (
    <g className="av-eyes">
      {galEyes.map((e, i) => {
        const s = i ? 1 : -1; // toward the outer corner
        return (
          <g className="av-eye" key={i}>
            <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={iris} />
            <g clipPath={`url(#${uid}-eye-${i})`}>
              <g className={i ? 'av-look-right' : 'av-look-left'}>
                <ellipse className="av-pupil" cx={e.cx} cy={e.cy + 0.1} rx={e.pupil!.rx} ry={e.pupil!.ry} fill={g.pupil} />
              </g>
              {/* The lid's shadow over the top of the iris. */}
              <ellipse cx={e.cx} cy={e.cy - e.ry - 0.2} rx={e.rx * 1.2} ry="1.5" fill={g.irisDeep} opacity="0.6" />
            </g>
            <circle cx={e.cx + e.glint.dx} cy={e.cy + e.glint.dy} r={e.glint.r} fill={C.white} />
            <circle cx={e.cx + e.glint2!.dx} cy={e.cy + e.glint2!.dy} r={e.glint2!.r} fill={C.white} opacity="0.85" />
            {/* The upper lashes, hugging the top of the eye, with a flick at the outer corner. */}
            <path
              d={`M${e.cx - s * 2.3} ${e.cy - 1.25}Q${e.cx - s * 0.1} ${e.cy - 4.65} ${e.cx + s * 2.55} ${e.cy - 1.55}L${e.cx + s * 3.35} ${e.cy - 2.35}`}
              {...round}
              stroke={g.lash}
              strokeWidth="0.95"
            />
          </g>
        );
      })}
    </g>
  );
}

function GalArt({ uid }: { uid: string }) {
  const g = GAL;
  const id = (name: string) => `${uid}-gl-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const hair = url('hair');
  const skin = url('skin');
  const navy = url('navy');
  const shoe = url('shoe');
  const gold = url('gold');
  const arm = (side: 0 | 1) => {
    const flip = side ? mirror : (d: string) => d;
    const sleeve = url(side ? 'sleeve-r' : 'sleeve-l');
    return (
      <g className={side ? 'av-arm-right' : 'av-arm-left'}>
        <path d={ARM.upper[side]} fill={sleeve} />
        <g className={`gl-fore ${side ? 'gl-fore-right' : 'gl-fore-left'}`}>
          <path d={ARM.fore[side]} fill={sleeve} />
          <g className="gl-hand">
            <path d={flip(ARM.hand)} fill={url('hand')} />
            <path d={flip(ARM.thumb)} {...round} stroke={g.skinShade} strokeWidth="0.45" />
          </g>
          <path d={flip(ARM.cuff)} {...round} stroke={g.blazerDeep} strokeWidth="0.55" opacity="0.7" />
          {side === 0 && (
            <g className="av-palm" opacity="0">
              <path d={ARM.palm} fill={url('hand')} />
              <path d={ARM.palmLines} {...round} stroke={g.skinShade} strokeWidth="0.35" />
            </g>
          )}
        </g>
      </g>
    );
  };
  const leg = (side: 0 | 1) => {
    const flip = side ? mirror : (d: string) => d;
    const legBody = (
      <>
        <path d={flip(LEG.ankle)} fill={url('ankle')} />
        <path d={flip(LEG.trouser)} fill={navy} />
        <path d={flip(LEG.crease)} {...round} stroke={g.navyLight} strokeWidth="0.4" opacity="0.6" />
        <path d={flip(LEG.hem)} {...round} stroke={g.navyDeep} strokeWidth="0.5" opacity="0.8" />
        <path d={flip(LEG.shoe)} fill={shoe} />
        <path d={flip(LEG.strap)} {...round} stroke={g.shoeDeep} strokeWidth="0.5" />
        <ellipse cx={side ? 37 : 27} cy="60.45" rx="1" ry="0.38" fill={C.white} opacity="0.3" />
        <path d={flip(LEG.sole)} {...round} stroke={g.shoeDeep} strokeWidth="0.6" />
      </>
    );
    return (
      <g className={`av-step ${side ? 'av-step-right' : 'av-step-left'}`}>
        {side ? legBody : <g className="av-stomp">{legBody}</g>}
      </g>
    );
  };
  return (
    <>
      <EyeClips uid={uid} eyes={galEyes} />
      <defs>
        <radialGradient id={id('skin')} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor={g.skinLight} />
          <stop offset="0.55" stopColor={g.skin} />
          <stop offset="1" stopColor={g.skinShade} />
        </radialGradient>
        <linearGradient id={id('hand')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={g.skinLight} />
          <stop offset="0.5" stopColor={g.skin} />
          <stop offset="1" stopColor={g.skinShade} />
        </linearGradient>
        <linearGradient id={id('neck')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={g.skinShade} />
          <stop offset="0.7" stopColor={g.skin} />
        </linearGradient>
        <linearGradient id={id('ankle')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={g.skin} />
          <stop offset="1" stopColor={g.skinShade} />
        </linearGradient>
        <radialGradient id={id('hair')} gradientUnits="userSpaceOnUse" cx="25" cy="9" r="42">
          <stop offset="0" stopColor={g.hairLight} />
          <stop offset="0.42" stopColor={g.hair} />
          <stop offset="1" stopColor={g.hairDeep} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.5" cy="0.75" r="0.75">
          <stop offset="0" stopColor={g.irisLight} />
          <stop offset="0.5" stopColor={g.iris} />
          <stop offset="1" stopColor={g.irisDeep} />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={g.blush} />
          <stop offset="1" stopColor={g.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('blazer')} gradientUnits="userSpaceOnUse" cx="25" cy="37" r="21">
          <stop offset="0" stopColor={g.blazerLight} />
          <stop offset="0.5" stopColor={g.blazer} />
          <stop offset="1" stopColor={g.blazerDeep} />
        </radialGradient>
        <linearGradient id={id('lapel')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={g.blazerLight} />
          <stop offset="1" stopColor={g.lapel} />
        </linearGradient>
        <linearGradient id={id('sleeve-l')} gradientUnits="userSpaceOnUse" x1="18.6" y1="0" x2="25.6" y2="0">
          <stop offset="0" stopColor={g.blazerLight} />
          <stop offset="0.55" stopColor={g.blazer} />
          <stop offset="1" stopColor={g.blazerDeep} />
        </linearGradient>
        <linearGradient id={id('sleeve-r')} gradientUnits="userSpaceOnUse" x1="38.4" y1="0" x2="45.4" y2="0">
          <stop offset="0" stopColor={g.blazer} />
          <stop offset="0.5" stopColor={g.blazer} />
          <stop offset="1" stopColor={g.blazerDeep} />
        </linearGradient>
        <linearGradient id={id('top')} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={g.topLight} />
          <stop offset="1" stopColor={g.topShade} />
        </linearGradient>
        <linearGradient id={id('navy')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={g.navyLight} />
          <stop offset="0.5" stopColor={g.navy} />
          <stop offset="1" stopColor={g.navyDeep} />
        </linearGradient>
        <linearGradient id={id('seat')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={g.navy} />
          <stop offset="0.5" stopColor={g.navyDeep} />
          <stop offset="1" stopColor={g.navyDeep} />
        </linearGradient>
        <radialGradient id={id('shoe')} cx="0.35" cy="0.3" r="0.85">
          <stop offset="0" stopColor={g.shoeLight} />
          <stop offset="0.55" stopColor={g.shoe} />
          <stop offset="1" stopColor={g.shoeDeep} />
        </radialGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={g.goldLight} />
          <stop offset="0.45" stopColor={C.marigold} />
          <stop offset="1" stopColor={g.goldDeep} />
        </linearGradient>
        {[0, 1].map((i) => (
          <clipPath id={id(`glare-${i}`)} key={i}>
            <path d={i ? mirror(GLARE.eye) : GLARE.eye} />
          </clipPath>
        ))}
        <radialGradient id={id('bubble')} cx="0.38" cy="0.34" r="0.7">
          <stop offset="0" stopColor={C.white} stopOpacity="0.35" />
          <stop offset="0.7" stopColor={g.bubble} stopOpacity="0.45" />
          <stop offset="1" stopColor={g.bubbleRim} stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id={id('shadow')}>
          <stop offset="0" stopColor={C.deep} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.deep} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="13.5" ry="2.1" fill={url('shadow')} />
      <g className="av-body">
        {/* She rests standing, so her legs show without the bubble's life too (the picker, the sidebar mark). */}
        <g className="av-stance">
          {leg(0)}
          {leg(1)}
        </g>
        <g className="av-torso">
          <g className="av-breath">
            {/* Napping: sitting on the floor hugging her knees, her hair falling down her back to the floor, a loafer
                that twitches in a dream; her head (av-head) rests on her knees, her arms wrapped round them
                (av-nap-front). */}
            <g className="av-nap" opacity="0">
              <path
                d="M15.6 34C12.8 37.6 12.2 41.6 13 45.4C13.6 48.6 12.4 51.6 13.2 54.6C13.8 57.2 15.8 58.4 18 58C19.4 57.8 20.4 57 21 56L43 55.6C43.8 56.8 45.2 57.6 46.8 57.6C49.2 57.6 51 55.8 51.2 53C51.4 50 50.4 47.6 50.8 44.6C51.2 40.4 49.4 35 45.4 30.6L32 32Z"
                fill={hair}
              />
              <path d="M15 38.4C14 41.6 15 44.6 14.6 47.8C14.2 50.8 14 53.6 15.2 55.8M49.4 36.6C50 40 49 43.4 49.4 46.6C49.8 49.8 49.6 52.6 48.4 54.8" {...round} stroke={g.hairLight} strokeWidth="0.55" opacity="0.6" />
              <path d="M17.6 50C17.2 45.6 19.6 42 24.2 41L40 39.6C44.6 39.6 47.2 42.6 47 47.2L46.6 52L18 52.6Z" fill={url('blazer')} />
              <path d="M19.8 61.6C19.2 59 19.6 55.6 21.4 53.6C22.4 52.6 23.6 52.4 24.6 53L39.4 53C40.4 52.4 41.6 52.6 42.6 53.6C44.4 55.6 44.8 59 44.2 61.6Z" fill={url('seat')} />
              <path d={limb(20.6, 45.4, 19.6, 51.4, 2.3, 2.15)} fill={url('sleeve-l')} />
              <path d={limb(43.4, 45.4, 44.4, 51.4, 2.3, 2.15)} fill={url('sleeve-r')} />
              {[0, 1].map((side) => {
                const flip = side ? mirror : (d: string) => d;
                const foot = (
                  <>
                    <path d={flip('M25.2 58.4L30.2 58.4L30.2 59.9L25.2 59.9Z')} fill={url('ankle')} />
                    <path d={flip('M24 61.6C23.5 59.8 25.05 58.9 27.65 58.9C30.25 58.9 31.8 59.8 31.3 61.6C30.4 62.2 24.9 62.2 24 61.6Z')} fill={shoe} />
                    <path d={flip('M25.6 60C26.9 59.6 28.4 59.6 29.7 60')} {...round} stroke={g.shoeDeep} strokeWidth="0.5" />
                    <ellipse cx={side ? 37.3 : 26.7} cy="60.35" rx="1" ry="0.38" fill={C.white} opacity="0.3" />
                    <path d={flip('M24.3 61.7C25.8 62.2 29.5 62.2 31 61.7')} {...round} stroke={g.shoeDeep} strokeWidth="0.6" />
                  </>
                );
                return (
                  <g key={side}>
                    <path d={flip('M23.8 58.8C23.2 55.4 23 50.6 23.6 47.4C24.2 44.8 31 44.6 31.6 47.2C32.2 50.4 32 55.4 31.4 58.8Z')} fill={navy} />
                    <ellipse cx={side ? 37.6 : 26.4} cy="46.6" rx="1.7" ry="0.9" fill={C.white} opacity="0.14" />
                    {side ? <g className="av-dream">{foot}</g> : foot}
                  </g>
                );
              })}
            </g>
            <g className="av-head">
              {/* Her long hair, behind her head and shoulders, with a wave of light down each side. */}
              <g className="gl-fall">
                <path d={FALL} fill={hair} />
                <path d={`${FALL_LIGHT}${mirror(FALL_LIGHT)}`} {...round} stroke={g.hairLight} strokeWidth="0.6" opacity="0.55" />
                <path d={`${FALL_DEEP}${mirror(FALL_DEEP)}`} {...round} stroke={g.hairDeep} strokeWidth="0.5" opacity="0.6" />
              </g>
              <path className="gl-cap" d="M32 2.8C22.4 2.8 15.6 9.6 15.4 19.4C15.4 23.4 16.6 28.4 19 33.8L45 33.8C47.4 28.4 48.6 23.4 48.6 19.4C48.4 9.6 41.6 2.8 32 2.8Z" fill={hair} />
              <g className="gl-neck">
                <path d="M29.2 29.6L34.8 29.6L34.9 38.8C33.4 39.6 30.6 39.6 29.1 38.8Z" fill={url('neck')} />
              </g>
              <path d="M32 10.4C38.8 10.4 43.6 15.5 43.6 22.3C43.6 29.8 38.5 35 32 35C25.5 35 20.4 29.8 20.4 22.3C20.4 15.5 25.2 10.4 32 10.4Z" fill={skin} />
              <path d="M43.1 25.4C42.1 30.9 37.9 35 32 35C36.4 34 40 30.6 41.3 25.6Z" fill={g.skinShade} opacity="0.45" />
              {/* Locks framing her face, and the hoops hanging below them. */}
              {[0, 1].map((side) => {
                const flip = side ? mirror : (d: string) => d;
                return (
                  <g key={side}>
                    <path d={flip('M20 13.8C17.4 18.4 17.6 24.4 19.2 29C20 31.2 20 33.2 18.8 35C21.6 34.2 22.8 31.6 22.2 28.6C21.4 24.6 20.8 19.6 22.4 14.8Z')} fill={hair} />
                    <path d={flip('M19.7 17.6C18.9 21.6 19.1 25.4 20.3 28.4')} {...round} stroke={g.hairLight} strokeWidth="0.5" opacity="0.6" />
                  </g>
                );
              })}
              {[20.4, 43.6].map((cx, i) => (
                <g className={`av-earring ${i ? 'av-earring-right' : 'av-earring-left'}`} key={i}>
                  <ellipse cx={cx} cy="29.75" rx="1.5" ry="1.85" fill="none" stroke={gold} strokeWidth="0.75" />
                  <path d={`M${cx - 1.2} ${28.9}Q${cx - 0.8} ${28.05} ${cx} ${27.9}`} {...round} stroke={g.goldLight} strokeWidth="0.35" />
                </g>
              ))}
              {/* Side-swept bangs from a part on the right; their top tucks inside the crown, so nothing shows as
                  they sway. */}
              <g className="av-mane">
                <path
                  d="M18.8 22.4C17.6 15.6 21.6 9.8 28 8.4C33.6 7.2 39.6 8 43.2 11.4C45.4 13.6 46 16.8 45.6 20.2C44.4 18.6 43.2 16.4 42.4 14C41.8 15.6 41 16.8 40 17.4C40.2 15 39.6 12.8 38.4 11.2C36.6 14.6 33 16.6 28.8 17.4L27.4 18C25.6 17.8 23.8 18.2 22.4 19.6C21 20.8 20.2 22 19.8 23.6Z"
                  fill={hair}
                />
                <path d="M21.4 15.2C24.6 10.6 30.4 9.2 36.4 10M37.2 12.4C35.2 15 31.6 16.4 27.6 17" {...round} stroke={g.hairSheen} strokeWidth="0.7" opacity="0.5" />
              </g>
              <g className="av-face">
                <g className="av-calm">
                  <path className="av-brow av-brow-left" d="M24.3 20.2Q27 18.7 29.9 19.5" {...round} stroke={g.brow} strokeWidth="0.85" />
                  <path className="av-brow av-brow-right" d={mirror('M24.3 20.2Q27 18.7 29.9 19.5')} {...round} stroke={g.brow} strokeWidth="0.85" />
                </g>
                <GalEyes uid={uid} iris={url('iris')} />
                <path className="av-happy" d={`M24.8 24.6Q27.3 21.6 29.8 24.6M24.8 24.6L23.9 24.05${mirror('M24.8 24.6Q27.3 21.6 29.8 24.6M24.8 24.6L23.9 24.05')}`} {...round} stroke={g.lash} strokeWidth="1.2" />
                <path className="av-shut" opacity="0" d={`M24.7 23.9Q27.3 26.3 29.9 23.9M25.5 24.85L24.75 25.6${mirror('M24.7 23.9Q27.3 26.3 29.9 23.9M25.5 24.85L24.75 25.6')}`} {...round} stroke={g.lash} strokeWidth="1" />
                <g className="av-glare" opacity="0">
                  {[0, 1].map((i) => {
                    const flip = i ? mirror : (d: string) => d;
                    const cx = i ? 36.7 : 27.3;
                    return (
                      <g key={i}>
                        <g className="av-eye">
                          <path d={flip(GLARE.eye)} fill={url('iris')} />
                          <g clipPath={url(`glare-${i}`)}>
                            <g className={i ? 'av-look-right' : 'av-look-left'}>
                              <circle cx={cx + (i ? -0.2 : 0.2)} cy="23.8" r="1.5" fill={g.pupil} />
                            </g>
                          </g>
                          <circle cx={cx + 0.8} cy="24.6" r="0.5" fill={C.white} />
                        </g>
                        <path d={flip(GLARE.lid)} {...round} stroke={g.lash} strokeWidth="0.95" />
                        <path d={flip(GLARE.brow)} fill={g.brow} />
                        <path d={flip(GLARE.crease)} {...round} stroke={g.skinDeep} strokeWidth="0.5" />
                      </g>
                    );
                  })}
                </g>
                <g className="av-blush">
                  <ellipse cx="24.1" cy="28.9" rx="2.3" ry="1.45" fill={url('blush')} opacity="0.55" />
                  <ellipse cx="39.9" cy="28.9" rx="2.3" ry="1.45" fill={url('blush')} opacity="0.55" />
                </g>
                <path d="M32.7 26.6Q33.2 27.9 32.2 28.3" {...round} stroke={g.skinDeep} strokeWidth="0.65" opacity="0.8" />
                <path className="av-smile" d="M29.8 30.6Q32 32.4 34.2 30.6" {...round} stroke={g.lip} strokeWidth="1" />
                <g className="av-grin" opacity="0">
                  <path d="M29.3 30.2L34.7 30.2C34.7 32.2 33.5 33.5 32 33.5C30.5 33.5 29.3 32.2 29.3 30.2Z" fill={g.mouth} />
                  <path d="M29.8 30.2L34.2 30.2C34 30.9 33.4 31.2 32 31.2C30.6 31.2 30 30.9 29.8 30.2Z" fill={C.white} />
                  <path d="M30.5 32.8C31 32.1 33 32.1 33.5 32.8C33 33.3 31 33.3 30.5 32.8Z" fill={g.tongue} />
                </g>
                <path className="av-frown" opacity="0" d="M30.2 31.8Q32 30.3 33.8 31.8" {...round} stroke={g.lipDeep} strokeWidth="1" />
                <ellipse className="gl-hum" opacity="0" cx="32" cy="31" rx="0.95" ry="1.05" fill={g.mouth} />
                <g className="gl-yawn" opacity="0">
                  <ellipse cx="32" cy="31.4" rx="1.7" ry="2.1" fill={g.mouth} />
                  <ellipse cx="32" cy="32.6" rx="1.1" ry="0.7" fill={g.tongue} />
                </g>
                {/* Napping: a little bubble from her nose, growing as she breathes out. */}
                <g className="av-bubble" opacity="0">
                  <circle cx="34.8" cy="29" r="2.2" fill={url('bubble')} stroke={g.bubbleRim} strokeWidth="0.4" />
                  <path d="M33.7 28Q34.1 27.3 34.9 27.2" {...round} stroke={C.white} strokeWidth="0.5" />
                </g>
              </g>
            </g>
            <g className="av-up">
              {/* The white top, the camel blazer open over it, a fine gold necklace. */}
              <path d="M27.2 36C29 38.2 35 38.2 36.8 36L37.8 51L26.2 51Z" fill={url('top')} />
              <path d="M29.6 36.9C30.8 38.7 33.2 38.7 34.4 36.9" {...round} stroke={gold} strokeWidth="0.4" />
              <circle cx="32" cy="38.55" r="0.55" fill={gold} />
              {[0, 1].map((side) => {
                const flip = side ? mirror : (d: string) => d;
                return (
                  <g key={side}>
                    <path d={flip(BLAZER.front)} fill={url('blazer')} />
                    <path d={flip(BLAZER.lapel)} fill={url('lapel')} />
                    <path d={flip(BLAZER.fold)} {...round} stroke={g.blazerDeep} strokeWidth="0.4" opacity="0.7" />
                    <path d={flip(BLAZER.pocket)} {...round} stroke={g.blazerDeep} strokeWidth="0.55" opacity="0.8" />
                  </g>
                );
              })}
              <circle cx="32" cy="46.4" r="0.62" fill={g.blazerDeep} />
              <circle cx="31.8" cy="46.2" r="0.22" fill={g.blazerLight} />
              <g className="av-arms">
                {arm(0)}
                {arm(1)}
              </g>
              {/* Cross: arms folded over her chest, elbows out: the lower forearm tucked under the far arm, the other
                  hand gripping her near arm. */}
              <g className="av-crossed" opacity="0">
                <path d={limb(SHOULDER[0], SHOULDER[1], 21, 44.6, 2.35, 2.15)} fill={url('sleeve-l')} />
                <path d={limb(43, 44.6, 26.6, 41.9, 2.15, 1.85)} fill={url('blazer')} />
                <path d="M23.4 40.6C23 41.2 23 42.6 23.6 43.2C24.4 43.8 25.6 43.4 25.9 42.4C26.1 41.6 25.6 40.6 24.6 40.4C24.2 40.3 23.7 40.4 23.4 40.6Z" fill={url('hand')} />
                <path d="M24.2 40.9L23.6 42.7M25 41.1L24.6 42.9" {...round} stroke={g.skinShade} strokeWidth="0.3" />
                <path d={limb(21, 44.6, 40.6, 43.8, 2.15, 1.95)} fill={url('blazer')} />
                <path d="M22.6 42.5L39.2 41.9" {...round} stroke={g.blazerDeep} strokeWidth="0.5" opacity="0.55" />
                <path d={limb(mx(SHOULDER[0]), SHOULDER[1], 43, 44.6, 2.35, 2.15)} fill={url('sleeve-r')} />
                <path d="M27.6 40.2C27.2 41 27.2 42.6 27.8 43.6" {...round} stroke={g.blazerDeep} strokeWidth="0.5" opacity="0.6" />
              </g>
            </g>
            {/* Napping: her arms wrapped round her knees, the hands clasped in front of her shins. */}
            <g className="av-nap-front" opacity="0">
              <path d={limb(19.6, 51.4, 30.4, 54, 2.15, 1.9)} fill={url('sleeve-l')} />
              <path d={limb(44.4, 51.4, 33.6, 54, 2.15, 1.9)} fill={url('sleeve-r')} />
              <path d="M28.9 52.1C29.4 53.1 29.4 54.9 28.8 55.9M35.1 52.1C34.6 53.1 34.6 54.9 35.2 55.9" {...round} stroke={g.blazerDeep} strokeWidth="0.55" opacity="0.7" />
              <ellipse cx="33.1" cy="54.2" rx="1.6" ry="1.35" fill={url('hand')} />
              <ellipse cx="30.9" cy="54.1" rx="1.6" ry="1.35" fill={url('hand')} />
              <path d="M31.4 53.4L31.5 54.9M32.3 53.3L32.4 54.9" {...round} stroke={g.skinShade} strokeWidth="0.35" />
            </g>
            <g className="av-zzz" opacity="0">
              <path d="M47.6 9.2h2.6l-2.6 3h2.6" {...round} stroke={C.steel} strokeWidth="1.6" />
              <path d="M51.4 4.2h3.2l-3.2 3.6h3.2" {...round} stroke={C.steel} strokeWidth="1.8" />
              <path d="M55.4-1h3.8l-3.8 4.2h3.8" {...round} stroke={C.steel} strokeWidth="2" />
            </g>
            <g className="av-notes" opacity="0">
              <g>
                <ellipse cx="52.4" cy="14.2" rx="1.5" ry="1.1" transform="rotate(-22 52.4 14.2)" fill={C.marigold} />
                <path d="M53.7 13.7V8.6q1.7.5 2.3 2.3" {...round} stroke={C.marigold} strokeWidth="0.9" />
              </g>
              <g>
                <ellipse cx="57.4" cy="8.4" rx="1.3" ry="0.95" transform="rotate(-22 57.4 8.4)" fill={C.marigold} />
                <path d="M58.5 8V3.6q1.5.4 2 2" {...round} stroke={C.marigold} strokeWidth="0.8" />
              </g>
            </g>
          </g>
        </g>
      </g>
    </>
  );
}

export const companion: Avatar = {
  id: 'gal',
  name: 'Gal',
  about: 'Wavy hair, gold hoops',
  eyes: galEyes,
  travel: { x: 0.9, y: 0.75 },
  dilate: { x: 0.1, y: 0.1 },
  pivot: [32, 35],
  Art: GalArt,
  lively: true,
  glow: true,
};
