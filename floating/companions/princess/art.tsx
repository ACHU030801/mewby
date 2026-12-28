import './life.css';
import { C, EyeClips, Eyes, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the princess: long navy hair, a gold crown with a red jewel, a plum gown to her ankles ----------
   Standing whole, at the gal's scale. Painted rather than flat, like the panda: soft light from the upper left on her
   fair skin, her silky navy hair (side-swept bangs with a sheen across them, locks beside her face to her jaw, and long
   hair falling behind her shoulders to her waist, its ends in soft waves) and her gown; violet eyes that glow, with two sparkles and a lash line; rosy cheeks and a
   sweet smile. A small gold crown with three pearl points, a red jewel in its band and two blue ones, which tips when
   an ear would flick while a sparkle catches it. Her gown has a fitted bodice with a gold-trimmed neckline and a gold
   waist, puffed sleeves over bare arms, and a full bell skirt with soft folds, open at the front over a lavender
   underskirt with gold piping and a lavender hem, her little gold slippers peeking out beneath. Its own gradients, so
   no av-fur.
   She rests standing, so her stance (av-stance) shows all the time: her legs under the skirt, each a step from its hip
   with a slipper, and the left one stamps when she is cross (av-stomp). Her skirt (pr-skirt) sways as she walks and
   billows as she jumps or twirls. Each puffed sleeve is round about its shoulder, so an arm can swing or rise without
   a gap. Her long hair is part of her body (av-up), behind her arms, and only the hair on her crown, close about her
   face, turns with her head (av-head): so a hand raised to wave or cheer shows in front of her hair, not lost behind
   it. Parts only her life shows start hidden: an open palm to wave with (av-palm), an open grin (av-grin), a yawn
   (pr-yawn), notes to hum (av-notes); for a nap, eyes shut (av-shut), Zs (av-zzz), a bubble at her nose (av-bubble)
   and her body lying on its tummy behind her head (av-nap: her gown, her hair spilling over her back, a slipper up
   behind that twitches in a dream, av-dream), her forearms and folded hands under her chin before it (av-nap-front),
   while the standing body (av-up) goes; and her cross face and folded arms: arms crossed over her bodice (av-crossed,
   while her arms, av-arms, go), heavy brows slanting down over flat-cut glaring eyes (av-glare, in place of her brows
   and lash lines, av-calm, and her eyes, av-eyes) and a frown (av-frown). */

export const princessEyes: EyeSpec[] = [27.1, 36.9].map((cx) => ({
  cx,
  cy: 23,
  rx: 2.3,
  ry: 2.8,
  pupil: { rx: 1.3, ry: 1.6 },
  glint: { dx: 0.8, dy: -1.1, r: 0.75 },
  glint2: { dx: -0.75, dy: 1.05, r: 0.38 },
}));

export const PRINCESS = {
  light: '#ffffff',
  skinLight: '#fff3ea',
  skin: '#fadbc5',
  skinShade: '#eab597',
  skinDeep: '#d4917a',
  blush: '#ff8288',
  lip: '#d9506a',
  mouth: '#86283f',
  tongue: '#f27a8c',
  hairLight: '#5768bd',
  hair: '#283168',
  hairDeep: '#11163a',
  sheen: '#a9b6f2',
  irisLight: '#eadbff',
  iris: '#9a68df',
  irisDeep: '#46208c',
  lash: '#261c45',
  goldLight: '#fff1b8',
  gold: C.marigold,
  goldDeep: '#b8761a',
  rubyLight: '#ffb7bd',
  ruby: '#e63c55',
  rubyDeep: '#94152e',
  sapphire: '#5c88f2',
  gownLight: '#d9bbfb',
  gown: C.plum,
  gownDeep: '#6935ae',
  gownDeeper: '#4a2286',
  under: '#f1e6ff',
  underShade: '#c7aeee',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

/* The left arm, hanging a little away from her gown: the bare arm from under its puff, the hand, and the open palm it
   shows when raised; the right arm is its mirror. Each shoulder turns about the puff's middle. */
const ARM = {
  shoulder: [24.6, 35.8] as const,
  arm: 'M22.2 37C21.4 38.8 21 40.6 20.9 42.4C20.8 44 20.8 45.4 21 46.8L23.4 47C23.5 45.6 23.7 44.2 24.1 42.8C24.6 41 25.4 39.2 26.1 37.6Z',
  hand: 'M20.8 46.4C20.2 47.4 20.3 48.8 21 49.6C21.6 50.3 22.7 50.3 23.3 49.6C23.9 48.9 23.9 47.5 23.5 46.6Z',
  thumb: 'M23.4 47.2C24.1 47.6 24.2 48.4 23.8 49',
  palm: 'M20.6 46.6C19.9 47.6 20 48.8 20.6 49.6L20.3 51C20.2 51.5 20.9 51.7 21.1 51.2L21.5 50.1L21.5 51.6C21.5 52.1 22.3 52.1 22.3 51.6L22.4 50.2L22.9 51.4C23.1 51.9 23.8 51.6 23.7 51.1L23.4 49.8C23.6 49.5 23.8 49.2 23.9 48.8L24.9 48.2C25.3 47.9 25 47.3 24.5 47.5L23.6 47.9L23.5 46.6Z',
  cuff: 'M22.3 37.7Q24.6 39.3 26.9 37.7',
  pleats: 'M23.2 33.4Q22.6 35.4 23.4 37.4M26 33.4Q26.6 35.4 25.8 37.4',
};

/* The gown: the bodice, pointed at the waist; the bell skirt to the ankles with its scalloped hem; and the lavender
   underskirt showing in the front. */
const GOWN = {
  bodice:
    'M25.4 35.3C26.2 34.9 27.2 34.8 28.1 35.1C29.2 36.6 30.6 37.3 32 37.3C33.4 37.3 34.8 36.6 35.9 35.1C36.8 34.8 37.8 34.9 38.6 35.3C39.2 36.6 39 38.6 38.4 40.4C37.9 41.8 37.4 43 37.2 44.2L32 46.4L26.8 44.2C26.6 43 26.1 41.8 25.6 40.4C25 38.6 24.8 36.6 25.4 35.3Z',
  neckline: 'M28.1 35.1C29.2 36.6 30.6 37.3 32 37.3C33.4 37.3 34.8 36.6 35.9 35.1',
  skirt:
    'M27.4 43.4C25.8 45.6 22.6 48.6 20.6 51.8C18.8 54.6 17 56.4 16.4 57.6Q17.2 59.3 19.5 59.3Q21.6 59.3 22.6 58.6Q23.6 59.3 25.7 59.3Q27.8 59.3 28.8 58.6Q29.8 59.3 32 59.3Q34.2 59.3 35.2 58.6Q36.2 59.3 38.3 59.3Q40.4 59.3 41.4 58.6Q42.4 59.3 44.5 59.3Q46.8 59.3 47.6 57.6C47 56.4 45.2 54.6 43.4 51.8C41.4 48.6 38.2 45.6 36.6 43.4Z',
  hem: 'M16.6 57.8Q17.2 59.3 19.5 59.3Q21.6 59.3 22.6 58.6Q23.6 59.3 25.7 59.3Q27.8 59.3 28.8 58.6Q29.8 59.3 32 59.3Q34.2 59.3 35.2 58.6Q36.2 59.3 38.3 59.3Q40.4 59.3 41.4 58.6Q42.4 59.3 44.5 59.3Q46.8 59.3 47.4 57.8',
  panel: 'M32 45.4C31.2 49.6 29.8 54.6 28.8 58.6Q29.8 59.3 32 59.3Q34.2 59.3 35.2 58.6C34.2 54.6 32.8 49.6 32 45.4Z',
  piping: 'M32 45.4C31.2 49.6 29.8 54.6 28.8 58.6M32 45.4C32.8 49.6 34.2 54.6 35.2 58.6',
};

/* Her long hair behind her shoulders (its top a head's round just inside the cap, so a tilted head shows only more
   hair), the light along its edge, its strands; the hair on her head, narrowing to her jaw; her side-swept bangs. */
const HAIR = {
  back: 'M32 8.4C22.8 8.4 16.8 15.6 16.8 24.2C16.8 28.2 16.4 31.6 15.9 35C15.6 37.4 16.6 39 16.6 41.2C16.6 43 15 44.2 15.2 46.4C15.4 48.4 17.2 49.8 19.2 49.4C20.2 50.2 21.8 50.2 22.8 49.4C23.6 50 24.8 49.8 25.4 49L38.6 49C39.2 49.8 40.4 50 41.2 49.4C42.2 50.2 43.8 50.2 44.8 49.4C46.8 49.8 48.6 48.4 48.8 46.4C49 44.2 47.4 43 47.4 41.2C47.4 39 48.4 37.4 48.1 35C47.6 31.6 47.2 28.2 47.2 24.2C47.2 15.6 41.2 8.4 32 8.4Z',
  rim: 'M16.9 22.6C16.8 28.2 16.4 31.6 15.9 35C15.6 37.4 16.6 39 16.6 41.2C16.6 43 15 44.2 15.2 46.4',
  strands: 'M18.5 20C17.9 24.6 18 29.4 17.6 34.4C17.4 37.4 18.4 39.4 18.2 41.6C18 43.6 16.8 44.8 17.2 47M21.4 36.6C21 40.6 20.6 44.4 21.2 48.2M45.5 20C46.1 24.6 46 29.4 46.4 34.4C46.6 37.4 45.6 39.4 45.8 41.6C46 43.6 47.2 44.8 46.8 47M42.6 36.6C43 40.6 43.4 44.4 42.8 48.2',
  cap: 'M32 7.2C22.6 7.2 16.8 13.6 16.8 21.6C16.8 23.4 17.6 25 18.8 26.4C19.6 27.4 20.2 28.6 20.6 30L43.4 30C43.8 28.6 44.4 27.4 45.2 26.4C46.4 25 47.2 23.4 47.2 21.6C47.2 13.6 41.4 7.2 32 7.2Z',
  bangs: 'M20.5 24.2C19.6 15.4 24.6 9 32 9C39.4 9 44.4 14.8 43.5 22.8C42.6 20.4 41.6 18.2 40.4 16.4C39.6 15 38.2 13.8 36.6 13.2C34.6 16.6 29.6 18.6 23.6 18.6C22.4 19.8 21.2 21.8 20.5 24.2Z',
  halo: 'M23.6 15.6C25.6 12.6 28.6 11.2 31.8 11C33.2 10.9 34.4 11.1 35.4 11.5C33.6 11.7 32 12.1 30.4 12.7C27.8 13.6 25.6 14.6 23.6 15.6Z',
};

/* The cross face: a heavy brow slanting down to the nose over an eye cut flat beneath it, the pupil pressed up under
   the lid; the right one is the mirror. */
const GLARE = {
  brow: 'M23.8 19.2C26.2 18.2 28.8 19 30.8 20.8L30.3 21.8C28.3 20.8 26 20.4 24 20.6Z',
  eye: 'M24.8 21.5L29.6 22.7C29.6 24.5 28.5 25.7 27.1 25.7C25.6 25.7 24.6 24.3 24.8 21.5Z',
  crease: 'M30.7 19.9C31 19.5 31.1 19 31 18.5',
};

function PrincessArt({ uid }: { uid: string }) {
  const p = PRINCESS;
  const id = (name: string) => `${uid}-pr-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const [sx, sy] = ARM.shoulder;
  const arm = (side: 0 | 1) => {
    const m = (d: string) => (side ? mirror(d) : d);
    return (
      <>
        <path d={m(ARM.arm)} fill={url('arm')} />
        <path d={m(ARM.hand)} fill={url('skin')} />
        <path d={m(ARM.thumb)} {...round} stroke={p.skinShade} strokeWidth="0.45" />
      </>
    );
  };
  const puff = (side: 0 | 1) => {
    const cx = side ? 64 - sx : sx;
    return (
      <>
        <circle cx={cx} cy={sy} r="3.05" fill={url('puff')} />
        <path d={side ? mirror(ARM.pleats) : ARM.pleats} {...round} stroke={p.gownDeep} strokeWidth="0.4" opacity="0.55" />
        <path d={side ? mirror(ARM.cuff) : ARM.cuff} {...round} stroke={p.under} strokeWidth="0.75" />
      </>
    );
  };
  const shoe = (side: 0 | 1) => {
    const m = (d: string) => (side ? mirror(d) : d);
    return (
      <>
        <path d={m('M27.9 46.6C28.1 51 28.3 55.4 28.1 59.4L30 59.4C30.2 55.4 30.3 51 30.4 46.6Z')} fill={url('arm')} />
        <path d={m('M26 60.4C26 59.2 27.1 58.6 28.6 58.6C30.1 58.6 31.1 59.2 31.1 60.4C31.1 61.3 30 61.7 28.6 61.7C27.1 61.7 26 61.3 26 60.4Z')} fill={url('gold')} />
        <path d={m('M26.8 59.8Q28 59.2 29.4 59.4')} {...round} stroke={p.goldLight} strokeWidth="0.5" />
        <path d={m('M26.5 61.2Q28.6 62 30.7 61.2')} {...round} stroke={p.goldDeep} strokeWidth="0.45" />
      </>
    );
  };
  return (
    <>
      <EyeClips uid={uid} eyes={princessEyes} />
      <defs>
        <radialGradient id={id('skin')} cx="0.36" cy="0.28" r="0.85">
          <stop offset="0" stopColor={p.skinLight} />
          <stop offset="0.6" stopColor={p.skin} />
          <stop offset="1" stopColor={p.skinShade} />
        </radialGradient>
        <linearGradient id={id('arm')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.skinLight} />
          <stop offset="0.5" stopColor={p.skin} />
          <stop offset="1" stopColor={p.skinShade} />
        </linearGradient>
        <linearGradient id={id('neck')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.skinShade} />
          <stop offset="0.45" stopColor={p.skin} />
          <stop offset="1" stopColor={p.skinLight} />
        </linearGradient>
        {/* One field of light for all her hair, so the cap on her head and the hair behind her meet without a seam. */}
        <radialGradient id={id('hair')} gradientUnits="userSpaceOnUse" cx="24" cy="11" r="40">
          <stop offset="0" stopColor={p.hairLight} />
          <stop offset="0.38" stopColor={p.hair} />
          <stop offset="1" stopColor={p.hairDeep} />
        </radialGradient>
        <linearGradient id={id('sheen')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.sheen} stopOpacity="0" />
          <stop offset="0.4" stopColor={p.sheen} stopOpacity="0.9" />
          <stop offset="1" stopColor={p.sheen} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id('iris')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.irisLight} />
          <stop offset="0.5" stopColor={p.iris} />
          <stop offset="1" stopColor={p.irisDeep} />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={p.blush} />
          <stop offset="1" stopColor={p.blush} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor={p.goldLight} />
          <stop offset="0.45" stopColor={p.gold} />
          <stop offset="1" stopColor={p.goldDeep} />
        </linearGradient>
        <radialGradient id={id('ruby')} cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor={p.rubyLight} />
          <stop offset="0.45" stopColor={p.ruby} />
          <stop offset="1" stopColor={p.rubyDeep} />
        </radialGradient>
        <radialGradient id={id('gown')} cx="0.3" cy="0.2" r="0.95">
          <stop offset="0" stopColor={p.gownLight} />
          <stop offset="0.5" stopColor={p.gown} />
          <stop offset="1" stopColor={p.gownDeep} />
        </radialGradient>
        <radialGradient id={id('puff')} cx="0.36" cy="0.3" r="0.75">
          <stop offset="0" stopColor={p.gownLight} />
          <stop offset="0.55" stopColor={p.gown} />
          <stop offset="1" stopColor={p.gownDeep} />
        </radialGradient>
        <radialGradient id={id('skirt')} cx="0.28" cy="0.08" r="1.05">
          <stop offset="0" stopColor={p.gownLight} />
          <stop offset="0.42" stopColor={p.gown} />
          <stop offset="0.85" stopColor={p.gownDeep} />
          <stop offset="1" stopColor={p.gownDeeper} />
        </radialGradient>
        <linearGradient id={id('under')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.5" stopColor={p.under} />
          <stop offset="1" stopColor={p.underShade} />
        </linearGradient>
        {[0, 1].map((i) => (
          <clipPath id={id(`glare-${i}`)} key={i}>
            <path d={i ? mirror(GLARE.eye) : GLARE.eye} />
          </clipPath>
        ))}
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
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="17" ry="2.2" fill={url('shadow')} />
      <g className="av-body">
        {/* Her legs under the skirt, each with a gold slipper peeking out below the hem; shown always, as she rests
            standing (in the picker and the sidebar too). */}
        <g className="av-stance">
          <g className="av-step av-step-left">
            <g className="av-stomp">{shoe(0)}</g>
          </g>
          <g className="av-step av-step-right">{shoe(1)}</g>
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              {/* Her long hair, from behind her head down past her shoulders, its ends in soft waves. */}
              <path d={HAIR.back} fill={url('hair')} />
              <path d={HAIR.strands} {...round} stroke={p.hairLight} strokeWidth="0.6" opacity="0.5" />
              <path d={HAIR.rim} {...round} stroke={p.sheen} strokeWidth="0.55" opacity="0.4" />
              <path d={mirror(HAIR.rim)} {...round} stroke={p.sheen} strokeWidth="0.5" opacity="0.15" />
              <g className="pr-skirt">
                <path d={GOWN.skirt} fill={url('skirt')} />
                <ellipse cx="24.6" cy="50.4" rx="1.5" ry="5.4" transform="rotate(28 24.6 50.4)" fill={p.light} opacity="0.2" />
                <path d="M25.2 47.6C23.4 51 21.2 55.4 19.8 58.8M28.4 46.4C27.6 50.4 26.6 55 25.9 59" {...round} stroke={p.gownLight} strokeWidth="1" opacity="0.45" />
                <path d="M38.8 47.6C40.6 51 42.8 55.4 44.2 58.8" {...round} stroke={p.gownLight} strokeWidth="0.9" opacity="0.2" />
                <path d="M26.4 46.6C24.8 50.6 23.4 54.6 22.6 58.4M37.6 46.6C39.2 50.6 40.6 54.6 41.4 58.4" {...round} stroke={p.gownDeeper} strokeWidth="1.1" opacity="0.35" />
                <path d={GOWN.panel} fill={url('under')} />
                <path d="M30.6 51.6Q32 52.3 33.4 51.6M29.9 54.9Q32 55.8 34.1 54.9" {...round} stroke={p.underShade} strokeWidth="0.5" />
                <path d={GOWN.piping} {...round} stroke={url('gold')} strokeWidth="0.6" />
                <path d={GOWN.hem} {...round} stroke={p.under} strokeWidth="0.9" />
              </g>
              <path d="M29.9 30.2L34.1 30.2L34.1 34.8C34.1 35.7 33.2 36.4 32 36.4C30.8 36.4 29.9 35.7 29.9 34.8Z" fill={url('neck')} />
              <path d="M27.2 35.2C28.6 34.2 30.2 33.8 32 33.8C33.8 33.8 35.4 34.2 36.8 35.2L36 36.8L28 36.8Z" fill={url('skin')} />
              <path d={GOWN.bodice} fill={url('gown')} />
              <path d="M26.6 37.2C26.2 39.2 26.8 41.4 27.8 43.2" {...round} stroke={p.gownLight} strokeWidth="0.8" opacity="0.6" />
              <path d="M29.6 38.6Q30 42 30.8 45.2M34.4 38.6Q34 42 33.2 45.2" {...round} stroke={p.gownDeep} strokeWidth="0.45" opacity="0.5" />
              <path d={GOWN.neckline} {...round} stroke={url('gold')} strokeWidth="0.8" />
              <path d="M26.8 44.2L32 46.4L37.2 44.2" {...round} stroke={url('gold')} strokeWidth="1" />
              <circle cx="32" cy="38" r="0.62" fill={url('ruby')} />
              <g className="av-arms">
                <g className="av-arm-left">
                  {arm(0)}
                  <g className="av-palm" opacity="0">
                    <path d={ARM.palm} fill={url('skin')} />
                    <ellipse cx="22.1" cy="48.3" rx="0.9" ry="0.8" fill={p.blush} opacity="0.3" />
                  </g>
                  {puff(0)}
                </g>
                <g className="av-arm-right">
                  {arm(1)}
                  {puff(1)}
                </g>
              </g>
              {/* Cross: her arms folded over her bodice, the left forearm on top with its hand on the right arm. */}
              <g className="av-crossed" opacity="0">
                <path d="M22.5 36.6C21.7 38.4 21.3 40.4 21.4 42.2C21.5 43.6 22.6 44.2 24 43.8L25.9 37.6Z" fill={url('arm')} />
                <path d={mirror('M22.5 36.6C21.7 38.4 21.3 40.4 21.4 42.2C21.5 43.6 22.6 44.2 24 43.8L25.9 37.6Z')} fill={url('arm')} />
                <path d="M41.4 43.4C37 43.4 31.4 42.6 27 41.2L26.8 39.8C31.2 40.6 36.8 41.2 41.6 41.2Z" fill={p.skinShade} />
                <path d="M22.4 43.8C27 44 32.6 43.2 37.6 41.4L37.2 39.6C32.6 41 27.4 41.8 22.2 41.8Z" fill={url('arm')} />
                <ellipse cx="38.6" cy="40.4" rx="1.7" ry="1.45" transform="rotate(-20 38.6 40.4)" fill={url('skin')} />
                <path d="M38.4 39.2L39.6 39.4M38.6 40.3L40 40.4" {...round} stroke={p.skinShade} strokeWidth="0.35" />
                {puff(0)}
                {puff(1)}
              </g>
            </g>
            {/* Napping on her tummy behind her head, which rests on her folded hands: her gown spread out behind her
                with its lavender hem, her long hair over her back, and one slipper up behind, its leg bent at the knee. */}
            <g className="av-nap" opacity="0">
              <path d="M33.4 47.4C39.6 45 48 45.2 53.8 48.2C58.2 50.4 60.4 54.4 59.8 58.2C59.6 60 58.6 61.2 56.8 61.2L30.4 61.2C28.8 57.8 29.6 49.8 33.4 47.4Z" fill={url('skirt')} />
              <path d="M37.6 48.4C42.8 47.2 48.6 47.6 52.8 49.8" {...round} stroke={p.gownLight} strokeWidth="0.9" opacity="0.5" />
              <path d="M43.8 51.4C45.4 54.2 45.8 57.6 45.4 60.8M51.6 50.8C53.6 53.4 54.4 57 54 60.4" {...round} stroke={p.gownDeeper} strokeWidth="1" opacity="0.35" />
              <path d="M57 49.6C59.2 51.8 60.2 55.2 59.6 58.4C59.4 60 58.4 61 57 61.2" {...round} stroke={p.under} strokeWidth="1" />
              <g className="av-dream">
                <path d="M50.4 53.8C50.6 51.2 51.4 48.6 52.6 46.4L54.8 47.2C54 49.4 53.4 51.8 53.2 54.2Z" fill={url('arm')} />
                <path d="M51.2 46.4C51.4 45 52.7 44.2 54.2 44.4C55.7 44.6 56.6 45.6 56.4 46.9C56.2 47.9 54.9 48.4 53.4 48.2C51.9 48 51 47.3 51.2 46.4Z" fill={url('gold')} />
                <path d="M52 45.6Q53.2 44.9 54.6 45.1" {...round} stroke={p.goldLight} strokeWidth="0.45" />
              </g>
              <path d="M23.6 51.4C25.2 47.2 29.6 44.8 34 44.8C38 44.8 41 46.8 42.2 49.8L43 58.6L24 58.6Z" fill={url('gown')} />
              {/* Her shoulders in their puffed sleeves either side of her head, the upper arms down to her elbows. */}
              <path d="M10.6 53.4L14 53.8L12.6 58.6L9.6 58.2Z" fill={url('arm')} />
              <path d="M33.6 53L37 52.8L37 57.8L34.2 57.8Z" fill={url('arm')} />
              <circle cx="12.4" cy="52.4" r="2.7" fill={url('puff')} />
              <circle cx="35.2" cy="51.8" r="2.7" fill={url('puff')} />
              <path d="M10.2 54Q12.4 55.4 14.6 54M33 53.4Q35.2 54.8 37.4 53.4" {...round} stroke={p.under} strokeWidth="0.7" />
              <path d="M30.6 46.6C34.6 44.8 39.6 45 43.2 47.6C45 49 45.6 51 45 52.6C43 51.2 40.2 50.8 37.6 51C35.2 51.2 33.2 52 31.6 53.2Z" fill={url('hair')} />
              <path d="M33.4 47.2C36.6 46.4 40 46.8 42.6 48.6" {...round} stroke={p.hairLight} strokeWidth="0.55" opacity="0.6" />
            </g>
            <g className="av-head">
              <path d={HAIR.cap} fill={url('hair')} />
              <path d="M32 10.6C38.9 10.6 43.3 15.4 43.3 21.6C43.3 27.4 39.6 32.4 32 32.4C24.4 32.4 20.7 27.4 20.7 21.6C20.7 15.4 25.1 10.6 32 10.6Z" fill={url('skin')} />
              <path d="M21.6 26.6C23.2 30.2 27 32.4 32 32.4C37 32.4 40.8 30.2 42.4 26.6C40 29.4 36.4 30.8 32 30.8C27.6 30.8 24 29.4 21.6 26.6Z" fill={p.skinShade} opacity="0.4" />
              <path d={HAIR.bangs} fill={url('hair')} />
              <path d={HAIR.halo} fill={url('sheen')} opacity="0.6" />
              <path d="M33.8 11.6C31.4 14 27.8 15.6 23.8 16.2" {...round} stroke={p.hairLight} strokeWidth="0.5" opacity="0.6" />
              {/* The crown, on top of her head: three pearl points, a red jewel in its band and a blue one each side. */}
              <g className="av-ear av-crown">
                <path d="M26 11.2L25 5.2L28.8 8L32 3.4L35.2 8L39 5.2L38 11.2C36.6 10.5 34.4 10.1 32 10.1C29.6 10.1 27.4 10.5 26 11.2Z" fill={url('gold')} />
                <path d="M26.4 9.4C28 8.7 30 8.4 32 8.4C34 8.4 36 8.7 37.6 9.4" {...round} stroke={p.goldDeep} strokeWidth="0.45" opacity="0.7" />
                <path d="M25.6 6.4L26.2 10.2M31.4 5.2L31.6 7.6" {...round} stroke={p.goldLight} strokeWidth="0.45" opacity="0.9" />
                <circle cx="25" cy="5" r="0.85" fill={url('gold')} />
                <circle cx="32" cy="3.2" r="0.95" fill={url('gold')} />
                <circle cx="39" cy="5" r="0.85" fill={url('gold')} />
                <ellipse cx="32" cy="9.2" rx="1.2" ry="1.35" fill={url('ruby')} />
                <circle cx="31.6" cy="8.7" r="0.35" fill={p.light} />
                <circle cx="28.3" cy="9.8" r="0.6" fill={p.sapphire} />
                <circle cx="35.7" cy="9.8" r="0.6" fill={p.sapphire} />
              </g>
              <path className="av-sparkle" d="M44.2 2.4l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z" fill={p.goldLight} />
              <g className="av-face">
                <g className="av-calm">
                  <path className="pr-brow" d="M24.9 19.4Q27 18.3 29.2 18.9M34.8 18.9Q37 18.3 39.1 19.4" {...round} stroke={p.hair} strokeWidth="0.7" />
                  <g className="pr-lids">
                    <path className="pr-lid" d="M24.6 22.6C24.8 20.9 25.8 20 27.2 20C28.4 20 29.3 20.7 29.6 21.8M24.8 21.4L23.7 20.7" {...round} stroke={p.lash} strokeWidth="0.8" />
                    <path className="pr-lid" d={mirror('M24.6 22.6C24.8 20.9 25.8 20 27.2 20C28.4 20 29.3 20.7 29.6 21.8M24.8 21.4L23.7 20.7')} {...round} stroke={p.lash} strokeWidth="0.8" />
                  </g>
                </g>
                <Eyes uid={uid} eyes={princessEyes} iris={url('iris')} />
                <path className="av-happy" d="M24.7 23.6Q27.1 20.8 29.5 23.6M34.5 23.6Q36.9 20.8 39.3 23.6" {...round} stroke={p.lash} strokeWidth="1.25" />
                <path className="av-shut" opacity="0" d="M24.6 22.8Q27.1 25.2 29.6 22.8M34.4 22.8Q36.9 25.2 39.4 22.8M24.9 23.4L23.9 24.1M39.1 23.4L40.1 24.1" {...round} stroke={p.lash} strokeWidth="1" />
                <g className="av-glare" opacity="0">
                  {[27.1, 36.9].map((cx, i) => (
                    <g className="av-eye" key={i}>
                      <path d={i ? mirror(GLARE.eye) : GLARE.eye} fill={p.light} />
                      <g clipPath={url(`glare-${i}`)}>
                        <g className={i ? 'av-look-right' : 'av-look-left'}>
                          <circle cx={cx} cy="22.9" r="1.9" fill={url('iris')} />
                          <circle cx={cx} cy="22.9" r="1.05" fill={C.ink} />
                          <circle cx={cx + 0.6} cy="22.3" r="0.4" fill={p.light} />
                        </g>
                      </g>
                    </g>
                  ))}
                  <path d={GLARE.brow} fill={p.hair} />
                  <path d={mirror(GLARE.brow)} fill={p.hair} />
                  <path d={`${GLARE.crease}${mirror(GLARE.crease)}`} {...round} stroke={p.skinDeep} strokeWidth="0.45" />
                </g>
                <g className="av-blush">
                  <ellipse cx="23.6" cy="27.2" rx="2.5" ry="1.5" fill={url('blush')} opacity="0.6" />
                  <ellipse cx="40.4" cy="27.2" rx="2.5" ry="1.5" fill={url('blush')} opacity="0.6" />
                </g>
                <path d="M32.3 25.6Q31.6 26.7 32.5 27" {...round} stroke={p.skinDeep} strokeWidth="0.65" opacity="0.8" />
                <path className="av-smile" d="M29.9 28.4Q32 30.2 34.1 28.4" {...round} stroke={p.lip} strokeWidth="0.9" />
                <g className="av-grin" opacity="0">
                  <path d="M29.5 28.3L34.5 28.3C34.5 30.1 33.4 31.1 32 31.1C30.6 31.1 29.5 30.1 29.5 28.3Z" fill={p.mouth} />
                  <path d="M30.6 30.3C31 29.9 31.5 29.7 32 29.7C32.5 29.7 33 29.9 33.4 30.3C33 30.8 32.5 31 32 31C31.5 31 31 30.8 30.6 30.3Z" fill={p.tongue} />
                  <path d="M29.9 28.3L34.1 28.3L34 28.9C32.7 29.2 31.3 29.2 30 28.9Z" fill={p.light} opacity="0.9" />
                </g>
                <g className="pr-yawn" opacity="0">
                  <ellipse cx="32" cy="29.4" rx="1.25" ry="1.55" fill={p.mouth} />
                  <ellipse cx="32" cy="30.2" rx="0.8" ry="0.6" fill={p.tongue} />
                </g>
                <path className="av-frown" opacity="0" d="M30.2 30Q32 28.6 33.8 30" {...round} stroke={p.lip} strokeWidth="0.9" />
                {/* Napping: a little bubble at her nose, growing as she breathes out. */}
                <g className="av-bubble" opacity="0">
                  <circle cx="35.2" cy="27.4" r="2.2" fill={url('bubble')} stroke={p.bubbleRim} strokeWidth="0.35" />
                  <path d="M34.1 26.4Q34.5 25.7 35.3 25.6" {...round} stroke={p.light} strokeWidth="0.5" />
                </g>
              </g>
            </g>
            {/* Napping: her forearms along the ground from her elbows, and her hands folded under her chin. */}
            <g className="av-nap-front" opacity="0">
              <path d="M9.4 58.6C9.2 57.2 10.2 56.2 11.6 55.8L19.8 53.8L20.6 56.6L12.4 59.6C11 60.2 9.6 59.8 9.4 58.6Z" fill={url('arm')} />
              <path d="M36.8 57.8C37 56.4 36 55.4 34.6 55.2L26 53.4L25.4 56.2L33.8 59C35.2 59.4 36.6 59 36.8 57.8Z" fill={url('arm')} />
              <ellipse cx="21.4" cy="54.6" rx="2.5" ry="1.75" transform="rotate(-10 21.4 54.6)" fill={url('skin')} />
              <ellipse cx="24.8" cy="54" rx="2.5" ry="1.75" transform="rotate(-10 24.8 54)" fill={url('skin')} />
              <path d="M23 55.2L24.4 55M22.6 54.2L24.2 53.9" {...round} stroke={p.skinShade} strokeWidth="0.35" />
            </g>
            <g className="av-zzz" opacity="0">
              <path d="M46.6 9.4h2.6l-2.6 3h2.6" {...round} stroke={C.steel} strokeWidth="1.6" />
              <path d="M50.6 4.4h3.2l-3.2 3.6h3.2" {...round} stroke={C.steel} strokeWidth="1.8" />
              <path d="M55-.8h3.8l-3.8 4.2h3.8" {...round} stroke={C.steel} strokeWidth="2" />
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
  id: 'princess',
  name: 'Princess',
  about: 'With a crown',
  eyes: princessEyes,
  travel: { x: 0.85, y: 0.7 },
  dilate: { x: 0.12, y: 0.12 },
  pivot: [32, 31],
  Art: PrincessArt,
  lively: true,
  glow: true,
};
