import './life.css';
import { C, EyeClips, Eyes, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the owl: a navy owl perched on two feet, a pale facial disc, big marigold eyes, ear tufts, wings ----------
   Painted rather than flat, like the whole panda: light from the upper left on the navy feathers (a sheen on its crown
   and along each wing), a big round head with two feathered ear tufts, a pale heart-shaped facial disc around huge
   warm marigold eyes with two sparkles each, rosy cheeks at the edge of the disc, a small orange beak, a soft
   slate-blue belly with rows of pale chevrons, wings that hang at its sides with scalloped flight feathers, a short
   fan of a tail behind its feet, and two marigold feet with three toes and little dark talons. Its own gradients, so
   no av-fur.
   It rests standing, perched: its feet (av-stance, each av-step) show all the time and the body above them is
   av-torso, which never has to rise. It breathes (av-breath) all the time; its tufts perk like ears (av-ear) and stand
   up straighter when it is alert. Each wing is an arm (av-arm-left, av-arm-right) holding a wing (av-wing-left,
   av-wing-right), so it can wave from the shoulder and flap at the same time; a raised wing shows its pale barred
   underside (av-palm, and ow-palm-right on the other wing for the dance and the morning stretch). Parts only its life
   shows start hidden: for a nap, eyes shut (av-shut), Zs (av-zzz), a bubble at its beak (av-bubble) and its body
   fluffed up and lying on its belly like a baby owl's (av-nap behind its head, a foot stretched out behind that
   twitches in a dream, av-dream), its head sunk into the fluffy feathers of its chest (av-nap-front), while the
   standing body (av-up) and its feet go; an open beak to grin and yawn with (av-grin), notes to hum (av-notes), and
   the cross face of a habit left waiting: feathers ruffled on its crown and cheeks (ow-ruffle) and at its sides, its
   wings folded over its belly (av-crossed, while av-arms go), heavy navy brows over its big eyes cut flat (av-glare,
   in place of av-eyes and the shading round them, av-calm), a pout (av-frown) and a stamp of its right foot
   (av-stomp). It gets about with a waddle (../gaits/waddle.css). */

export const owlEyes: EyeSpec[] = [25.2, 38.8].map((cx) => ({
  cx,
  cy: 21.6,
  rx: 5,
  ry: 5,
  pupil: { rx: 2.75, ry: 2.9 },
  glint: { dx: 1.65, dy: -1.75, r: 1.3 },
  glint2: { dx: -1.55, dy: 1.6, r: 0.6 },
}));

// The cross face: a heavy brow slanting down to the beak, the big eye beneath it cut flat with the pupil pressed up
// under the lid, and a crease between the brows.
const GLARE = {
  brow: 'M18.4 15.6C23.2 15.6 28.2 17.4 32 19.8C32.8 20.3 32.4 21.7 31.4 21.5C27.4 20.6 23 19.6 18.8 19.4C17.2 19.3 16.9 15.6 18.4 15.6Z',
  cut: 'M16 19.3L31.6 21.4L34 30L16 30Z',
  lines: 'M30.6 17.4C31.2 17 31.4 16.4 31.3 15.7',
};

export const OWL = {
  light: '#ffffff',
  navyLight: '#53619f',
  navy: C.fur,
  navyDeep: '#0d1126',
  bellyLight: '#8f9ad0',
  belly: '#5f6ba6',
  bellyDeep: '#3d4a7e',
  chevron: '#dde2f7',
  disc: '#f1f3fa',
  discShade: '#cdd3e8',
  irisLight: '#ffeaa6',
  iris: C.marigold,
  irisDeep: '#b8690e',
  beakLight: '#ffd68c',
  beak: '#f6a13a',
  beakDeep: '#d4691c',
  footLight: '#ffe08e',
  foot: '#f0ad3a',
  footDeep: '#c27a16',
  talon: '#2a2f4c',
  mouth: '#6e2630',
  tongue: '#f47a7a',
  blush: '#ff8c98',
  palm: '#e6e9f6',
  palmDeep: '#aeb6d8',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

// The big round head with a soft dip in the crown between the tufts.
const HEAD =
  'M32 8.8C34.6 7.6 38 7.2 41 7.8C46.6 9 49.8 14.4 49.8 21.8C49.8 30.2 42.2 35.6 32 35.6C21.8 35.6 14.2 30.2 14.2 21.8C14.2 14.4 17.4 9 23 7.8C26 7.2 29.4 7.6 32 8.8Z';
// The left ear tuft: two feathers, the long one leaning out.
const TUFT =
  'M25 8.8C24 7.4 22.8 6.3 21.4 5.5C21.6 6.3 21.6 7 21.3 7.6C20.4 5.8 19 4.4 17.4 3.5C17.9 4.6 18.1 5.6 18 6.6C16.4 4.8 14.6 3.4 12.6 2.7C12 2.5 11.6 3.1 11.9 3.7C13.4 7 14.8 11 16.6 14.8Z';
const TUFT_LINE = 'M13.6 4.6C15 7.2 16.4 10 17.6 12.8';
// The facial disc: two rings of pale feathers round the eyes, meeting in a point under the beak.
const DISC =
  'M32 16C30.4 14.3 28 13.4 25.2 13.4C20.6 13.4 17.2 17 17.2 21.5C17.2 26 20.6 29.5 25.2 29.5C27.4 29.5 29.4 30 30.6 31.6L32 33.4L33.4 31.6C34.6 30 36.6 29.5 38.8 29.5C43.4 29.5 46.8 26 46.8 21.5C46.8 17 43.4 13.4 38.8 13.4C36 13.4 33.6 14.3 32 16Z';
// The egg of its body, and the soft belly on it.
const BODY = 'M32 24C41.4 24 47.4 31.4 48.4 41.4C49.4 51.6 43.4 59.4 32 59.4C20.6 59.4 14.6 51.6 15.6 41.4C16.6 31.4 22.6 24 32 24Z';
const BELLY = 'M32 32.2C38.6 32.2 42.8 36.8 43.4 43.4C44 50.8 40.6 58.6 32 58.6C23.4 58.6 20 50.8 20.6 43.4C21.2 36.8 25.4 32.2 32 32.2Z';
const CHEVRONS = [
  [28.2, 38.2],
  [35.8, 38.2],
  [24.6, 42.8],
  [32, 42.8],
  [39.4, 42.8],
  [28.2, 47.4],
  [35.8, 47.4],
  [32, 52],
]
  .map(([x, y]) => `M${x - 1.5} ${y}Q${x} ${y + 1.5} ${x + 1.5} ${y}`)
  .join('');
// A wing hanging from the left shoulder, its flight feathers scalloped at the tip, and its pale barred underside.
const WING =
  'M19.4 29.6C15.6 30.4 12.8 34.8 12.2 40C11.8 43.6 12.2 47.4 13.2 50.4C13.6 51.4 14.6 51.4 15 50.6C15.4 51.6 16.6 51.6 17 50.6C17.6 51.2 18.6 50.8 18.8 49.8C19.8 45.4 20.6 39.8 21.4 34.4C21.8 31.4 21 29.2 19.4 29.6Z';
const WING_SHEEN = 'M14.2 36.4C13.4 39.6 13.3 43.2 13.8 46.4';
const WING_LINES = 'M15 47.2L15.1 50M17 46.8L16.9 49.8M19.2 33.6C17.6 35.6 16.6 38.4 16.2 41.4';
const PALM =
  'M18.6 33C16.6 35.4 15.2 39 14.9 43C14.7 45.6 15 47.8 15.7 48.2C16.4 48.4 16.9 47.6 17.3 46.2C18.1 42.4 18.9 38 19.7 34.4Z';
const PALM_BARS = 'M15.4 40.6L18.8 39.2M15.1 44L18.1 42.8';
// A marigold foot with three toes, each tipped with a little talon, under the left of its body.
const FOOT =
  'M22.6 61.5C21.7 61.6 21.3 60.7 21.8 60C22.9 58.4 24.4 57.4 26.2 57.4C28 57.4 29.5 58.4 30.6 60C31.1 60.7 30.7 61.6 29.8 61.5Q28.8 62 27.8 61.4Q26.2 62.1 24.6 61.4Q23.6 62 22.6 61.5Z';
const TOES = 'M24.5 61.1L24.9 59.7M27.9 61.1L27.5 59.7';
const TALONS = 'M22 61.2Q22.3 62 23 62M25.6 61.6Q25.9 62.3 26.6 62.3M29.4 61.2Q29.8 62 30.5 61.9';

function OwlArt({ uid }: { uid: string }) {
  const p = OWL;
  const id = (name: string) => `${uid}-ow-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const navy = url('navy');
  const wing = url('wing');
  const feet = url('feet');
  return (
    <>
      <EyeClips uid={uid} eyes={owlEyes} />
      <defs>
        <radialGradient id={id('navy')} cx="0.32" cy="0.22" r="0.95">
          <stop offset="0" stopColor={p.navyLight} />
          <stop offset="0.5" stopColor={p.navy} />
          <stop offset="1" stopColor={p.navyDeep} />
        </radialGradient>
        <linearGradient id={id('wing')} x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" stopColor={p.navyLight} />
          <stop offset="0.55" stopColor={p.navy} />
          <stop offset="1" stopColor={p.navyDeep} />
        </linearGradient>
        <radialGradient id={id('belly')} cx="0.36" cy="0.24" r="0.9">
          <stop offset="0" stopColor={p.bellyLight} />
          <stop offset="0.55" stopColor={p.belly} />
          <stop offset="1" stopColor={p.bellyDeep} />
        </radialGradient>
        <radialGradient id={id('disc')} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.65" stopColor={p.disc} />
          <stop offset="1" stopColor={p.discShade} />
        </radialGradient>
        <radialGradient id={id('socket')}>
          <stop offset="0.7" stopColor={p.discShade} stopOpacity="0" />
          <stop offset="1" stopColor={p.discShade} stopOpacity="0.9" />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.4" cy="0.32" r="0.75">
          <stop offset="0" stopColor={p.irisLight} />
          <stop offset="0.5" stopColor={p.iris} />
          <stop offset="1" stopColor={p.irisDeep} />
        </radialGradient>
        <radialGradient id={id('beak')} cx="0.36" cy="0.25" r="0.85">
          <stop offset="0" stopColor={p.beakLight} />
          <stop offset="0.55" stopColor={p.beak} />
          <stop offset="1" stopColor={p.beakDeep} />
        </radialGradient>
        <radialGradient id={id('feet')} cx="0.36" cy="0.2" r="0.9">
          <stop offset="0" stopColor={p.footLight} />
          <stop offset="0.5" stopColor={p.foot} />
          <stop offset="1" stopColor={p.footDeep} />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={p.blush} />
          <stop offset="1" stopColor={p.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('palm')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.palm} />
          <stop offset="1" stopColor={p.palmDeep} />
        </radialGradient>
        <radialGradient id={id('sheen')}>
          <stop offset="0" stopColor={p.light} stopOpacity="0.45" />
          <stop offset="1" stopColor={p.light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('chin')}>
          <stop offset="0" stopColor={p.navyDeep} stopOpacity="0.55" />
          <stop offset="1" stopColor={p.navyDeep} stopOpacity="0" />
        </radialGradient>
        {[0, 1].map((i) => (
          <clipPath id={id(`glare-${i}`)} key={i}>
            <path d={i ? mirror(GLARE.cut) : GLARE.cut} />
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
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="16" ry="2.2" fill={url('shadow')} />
      <g className="av-body">
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              {/* Its short tail, a fan of three feathers behind its feet. */}
              <g className="ow-tail">
                <path d="M28.2 55.6C27.8 58 27.8 60.2 28.6 61.2C29.2 61.8 30.4 61.7 30.8 60.9C31.3 61.9 32.7 61.9 33.2 60.9C33.6 61.7 34.8 61.8 35.4 61.2C36.2 60.2 36.2 58 35.8 55.6Z" fill={wing} />
                <path d="M30.8 57.2L30.9 60.6M33.2 57.2L33.1 60.6" {...round} stroke={p.navyDeep} strokeWidth="0.55" opacity="0.8" />
                <path d="M29 58.4C29 59.4 29.1 60.2 29.4 60.8" {...round} stroke={p.light} strokeWidth="0.45" opacity="0.25" />
              </g>
              <path d={BODY} fill={navy} />
              <path d={BELLY} fill={url('belly')} />
              <path d={CHEVRONS} {...round} stroke={p.chevron} strokeWidth="0.85" opacity="0.6" />
              <path d="M21.4 51.4C23.4 55.6 27.4 58.4 32 58.4S40.6 55.6 42.6 51.4C39.6 54 36 55.2 32 55.2S24.4 54 21.4 51.4Z" fill={p.bellyDeep} opacity="0.55" />
              <ellipse cx="32" cy="34.6" rx="11.6" ry="3" fill={url('chin')} />
              <g className="av-arms">
                <g className="av-arm-left">
                  <g className="av-wing av-wing-left">
                    <path d={WING} fill={wing} />
                    <path d={WING_SHEEN} {...round} stroke={p.light} strokeWidth="0.7" opacity="0.2" />
                    <path d={WING_LINES} {...round} stroke={p.navyDeep} strokeWidth="0.5" opacity="0.7" />
                    <g className="av-palm" opacity="0">
                      <path d={PALM} fill={url('palm')} />
                      <path d={PALM_BARS} {...round} stroke={p.palmDeep} strokeWidth="0.6" />
                    </g>
                  </g>
                </g>
                <g className="av-arm-right">
                  <g className="av-wing av-wing-right">
                    <path d={mirror(WING)} fill={wing} />
                    <path d={mirror(WING_SHEEN)} {...round} stroke={p.light} strokeWidth="0.7" opacity="0.1" />
                    <path d={mirror(WING_LINES)} {...round} stroke={p.navyDeep} strokeWidth="0.5" opacity="0.7" />
                    <g className="ow-palm-right" opacity="0">
                      <path d={mirror(PALM)} fill={url('palm')} />
                      <path d={mirror(PALM_BARS)} {...round} stroke={p.palmDeep} strokeWidth="0.6" />
                    </g>
                  </g>
                </g>
              </g>
              {/* Cross: its feathers ruffled at its sides and its wings folded over its belly, the left one on top. */}
              <g className="av-crossed" opacity="0">
                {[0, 1].map((i) => (
                  <path key={i} d={(i ? mirror : (d: string) => d)('M16.2 42.4L12.6 43.4L15.8 44.8L12.8 46.8L16.4 47.2L14 49.6L17.6 49.4Z')} fill={navy} />
                ))}
                <path d="M46.8 30C49.4 31.8 50 35.6 48.6 38C46.6 41 42.4 42.6 37.6 43.2C33.4 43.6 28.6 43.4 25.4 42.8C24.2 43 23.2 42.2 23.8 41.4C22.8 41 22.9 39.8 24 39.7C24.2 39 24.8 38.8 25.6 39C29.4 38.4 33.8 38.2 37.6 37.6C40.8 37 42.6 37.2 43 35C43.4 32.8 45 29.4 46.8 30Z" fill={wing} />
                <path d="M21.4 36C23.2 39 26.8 40.6 31.2 41.2C34.8 41.6 38.2 41.6 41 42.2" {...round} stroke={p.navyDeep} strokeWidth="1.4" opacity="0.55" />
                <path d="M17.2 30C14.8 31.8 14.2 35.6 15.6 39C17.4 43 22 45.6 27.8 46.6C32.4 47.2 37.6 47 40.6 46.2C41.6 46.6 42.8 46 42.4 45C43.4 44.8 43.6 43.6 42.6 43.2C42.6 42.6 42 42.2 41.2 42.4C37 41.8 32.2 41.8 28 40.8C24.6 39.8 22.4 37.8 21.8 35C21.4 32.6 19.4 29.2 17.2 30Z" fill={wing} />
                <path d="M22.4 37.2C24.4 39.6 27.6 41 31.4 41.8C34.8 42.3 38 42.4 40.4 43" {...round} stroke={p.light} strokeWidth="0.6" opacity="0.28" />
                <path d="M38.6 43.2L39.6 46.2M36 43.2L36.6 46.4" {...round} stroke={p.navyDeep} strokeWidth="0.5" opacity="0.6" />
              </g>
            </g>
            {/* Napping like a baby owl: fluffed up and lying on its belly behind its head, a wing folded along its
                side, its tail tipped up at the back and a foot stretched out behind, twitching in a dream. */}
            <g className="av-nap" opacity="0">
              <path d="M18 61.3C17 59 16.8 56.4 17.6 54C18.2 51.8 20 50.6 21.6 50.6C22.2 48.4 24 47 26 47.2C26.8 45 29 43.8 31.2 44.2C32.4 42.2 34.8 41.2 37 41.8C38.6 40.2 41.2 39.8 43.2 40.6C45.2 39.6 47.8 40 49.4 41.6C51.6 41.4 53.8 42.8 54.6 45C56.8 46 58.2 48.4 58 50.8C59 52.6 58.8 55 58.2 56.4C57.2 59.6 54.4 61.3 50.6 61.3Z" fill={navy} />
              <path d="M54.6 48.4C56.6 47.2 58.6 46.6 60 46.8C60.8 46.9 60.9 47.8 60.3 48.2C61.1 48.6 61.1 49.6 60.4 49.9C61.1 50.4 60.9 51.4 60.1 51.6C58.6 52 56.6 52.6 55 53.4Z" fill={p.navyDeep} />
              <path d="M56.4 49.2L59.4 48.4M56.6 51L59.6 50.6" {...round} stroke={p.navyLight} strokeWidth="0.45" opacity="0.6" />
              <path d="M22 58.8C30 60.2 42 60.4 50.6 59.4C54 59 56.6 57.8 58 56C57.2 59.4 54.4 61.3 50.6 61.3H19.4C19.6 60 20.6 58.6 22 58.8Z" fill={url('belly')} />
              <path d="M27 48.6Q28.4 47.6 29.8 48.6M32.4 45.6Q33.8 44.6 35.2 45.6M38.4 43.6Q39.8 42.6 41.2 43.6M44.4 43.2Q45.8 42.2 47.2 43.2M22.4 52.4Q23.8 51.4 25.2 52.4" {...round} stroke={p.navyLight} strokeWidth="0.55" opacity="0.8" />
              <path d="M31 45.6C36.6 44.6 44 46.4 50.6 50.4C52.6 51.6 53.8 53 53.4 54.2C53 55.2 52 55 51.4 54.6C51.2 55.6 50 55.8 49.4 55.2C49 56 47.8 56 47.4 55.4C42 54.6 36 52.6 31.6 50.4C29.4 49.2 29 46 31 45.6Z" fill={wing} />
              <path d="M32 46.8C37 46.8 43 48.6 48.6 51.6" {...round} stroke={p.light} strokeWidth="0.55" opacity="0.25" />
              <path d="M47 52.4L47.8 55M49.4 52.2L50 54.8" {...round} stroke={p.navyDeep} strokeWidth="0.45" opacity="0.6" />
              <g className="av-dream">
                <path d="M52.6 59.4C53 57.2 54.8 55.6 57 55.4Q58.4 55.2 58.6 56.2Q59.8 56.4 59.6 57.6Q60.2 58.6 59.4 59.4C58 60.4 55.6 60.6 53.8 60.2C53 60 52.6 59.8 52.6 59.4Z" fill={feet} />
                <path d="M58.6 56.2Q59.6 55.8 60 55M59.6 57.6Q60.6 57.4 61 56.8M59.4 59.4Q60.4 59.4 60.8 58.8" {...round} stroke={p.talon} strokeWidth="0.55" />
                <path d="M55 58.4L57.8 56.8M55.4 59.4L58.6 58.6" {...round} stroke={p.footDeep} strokeWidth="0.45" opacity="0.7" />
              </g>
            </g>
            <g className="av-head">
              <g className="av-ear av-ear-left">
                <path d={TUFT} fill={navy} />
                <path d={TUFT_LINE} {...round} stroke={p.light} strokeWidth="0.5" opacity="0.22" />
              </g>
              <g className="av-ear av-ear-right">
                <path d={mirror(TUFT)} fill={navy} />
                <path d={mirror(TUFT_LINE)} {...round} stroke={p.light} strokeWidth="0.5" opacity="0.12" />
              </g>
              <path d={HEAD} fill={navy} />
              <ellipse cx="24" cy="11" rx="5.6" ry="2.4" transform="rotate(-24 24 11)" fill={url('sheen')} />
              <path d="M28.4 11.2Q29.4 12.2 30.4 11.2M33.6 11.2Q34.6 12.2 35.6 11.2M31 9.8Q32 10.8 33 9.8" {...round} stroke={p.navyLight} strokeWidth="0.55" opacity="0.8" />
              {/* Cross: feathers standing up on its crown and sticking out at its cheeks. */}
              <g className="ow-ruffle" opacity="0">
                <path d="M26.6 9.4L25.8 5.8L28.6 8.4ZM30.8 8.6L32 4.6L33.2 8.6ZM35.4 8.4L38.2 5.8L37.4 9.4Z" fill={navy} />
                {[0, 1].map((i) => (
                  <path key={i} d={(i ? mirror : (d: string) => d)('M15 24L11.4 24.8L14.6 26.4L11.6 28.2L15.6 28.8Z')} fill={navy} />
                ))}
              </g>
              <g className="av-face">
                <path d={DISC} fill={url('disc')} />
                <path d="M19.4 17.6C18.8 18.8 18.5 20.2 18.6 21.6M44.6 17.6C45.2 18.8 45.5 20.2 45.4 21.6" {...round} stroke={p.light} strokeWidth="0.6" opacity="0.7" />
                <g className="av-calm">
                  {owlEyes.map((e, i) => (
                    <circle key={i} cx={e.cx} cy={e.cy} r="6.4" fill={url('socket')} />
                  ))}
                </g>
                <Eyes uid={uid} eyes={owlEyes} iris={url('iris')} />
                <path className="av-happy" d="M21.2 22.8Q25.2 17.8 29.2 22.8M34.8 22.8Q38.8 17.8 42.8 22.8" {...round} stroke={p.navy} strokeWidth="1.9" />
                <path className="av-shut" opacity="0" d="M21 21.4Q25.2 25.4 29.4 21.4M34.6 21.4Q38.8 25.4 43 21.4" {...round} stroke={p.navy} strokeWidth="1.6" />
                <g className="av-glare" opacity="0">
                  {owlEyes.map((e, i) => (
                    <g className="av-eye" key={i}>
                      <g clipPath={url(`glare-${i}`)}>
                        <circle cx={e.cx} cy={e.cy} r="5" fill={url('iris')} />
                        <g className={i ? 'av-look-right' : 'av-look-left'}>
                          <circle cx={e.cx + (i ? -0.4 : 0.4)} cy="21" r="2.7" fill={C.ink} />
                          <circle cx={e.cx + (i ? -1 : 1.4)} cy="22.4" r="0.7" fill={p.light} />
                        </g>
                      </g>
                    </g>
                  ))}
                  <path d={GLARE.brow} fill={navy} />
                  <path d={mirror(GLARE.brow)} fill={navy} />
                  <path d={`${GLARE.lines}${mirror(GLARE.lines)}`} {...round} stroke={p.navy} strokeWidth="0.6" />
                </g>
                <g className="av-blush">
                  <ellipse cx="20.6" cy="27.4" rx="2.8" ry="1.7" fill={url('blush')} opacity="0.6" />
                  <ellipse cx="43.4" cy="27.4" rx="2.8" ry="1.7" fill={url('blush')} opacity="0.6" />
                </g>
                {/* The beak: closed over its little lower half, open to grin and yawn, or pushed out in a pout. */}
                <path className="av-smile" d="M30.5 28.4C31.4 29.2 32.6 29.2 33.5 28.4C33.3 30.2 32.7 31 32 31C31.3 31 30.7 30.2 30.5 28.4Z" fill={p.beakDeep} />
                <path className="av-frown" opacity="0" d="M29.9 29.4C31.2 28.6 32.8 28.6 34.1 29.4C33.7 31 32.9 31.7 32 31.7C31.1 31.7 30.3 31 29.9 29.4Z" fill={p.beakDeep} />
                <g className="av-grin" opacity="0">
                  <path d="M29.4 27.2C30.8 28.4 33.2 28.4 34.6 27.2C34.6 30.6 33.6 32.8 32 32.8C30.4 32.8 29.4 30.6 29.4 27.2Z" fill={p.mouth} />
                  <ellipse cx="32" cy="31.4" rx="1.5" ry="0.9" fill={p.tongue} />
                  <path d="M30.2 31.6C31.2 32.6 32.8 32.6 33.8 31.6C33.6 32.9 32.9 33.6 32 33.6C31.1 33.6 30.4 32.9 30.2 31.6Z" fill={p.beakDeep} />
                </g>
                <path d="M29.8 25.4C30.6 24.4 33.4 24.4 34.2 25.4C34.6 25.9 34.5 26.6 34.1 27.2L32.8 29.6C32.4 30.3 31.6 30.3 31.2 29.6L29.9 27.2C29.5 26.6 29.4 25.9 29.8 25.4Z" fill={url('beak')} />
                <ellipse cx="31.2" cy="25.6" rx="1" ry="0.45" fill={p.light} opacity="0.6" />
                {/* Napping: a little bubble at its beak, growing as it breathes out. */}
                <g className="av-bubble" opacity="0">
                  <circle cx="36.6" cy="27.8" r="2.6" fill={url('bubble')} stroke={p.bubbleRim} strokeWidth="0.4" />
                  <path d="M35.3 26.6Q35.8 25.8 36.7 25.7" {...round} stroke={p.light} strokeWidth="0.55" />
                </g>
              </g>
            </g>
            {/* Napping: the fluffy feathers of its chest, its head sunk into them. */}
            <g className="av-nap-front" opacity="0">
              <path d="M8.6 61.3C7.6 59 8.8 56.4 11.4 55.8C12.4 54 14.8 53.4 16.6 54.4C18.2 53 20.8 53 22.2 54.4C23.8 53.2 26.4 53.4 27.6 55C29.4 54.2 31.8 54.8 32.6 56.6C35 56.6 37 58.8 36.6 61.3Z" fill={url('belly')} />
              <path d="M11.6 58Q13 57 14.4 58M16.6 57.2Q18 56.2 19.4 57.2M21.8 57.4Q23.2 56.4 24.6 57.4M27 58Q28.4 57 29.8 58M14 60.2Q15.4 59.2 16.8 60.2M24.4 60.2Q25.8 59.2 27.2 60.2M19.2 60.4Q20.6 59.4 22 60.4M29.6 60.4Q31 59.4 32.4 60.4" {...round} stroke={p.chevron} strokeWidth="0.7" opacity="0.55" />
              <path d="M8.6 61.3C8.2 60.4 8.2 59.4 8.6 58.6C12 60.4 30 60.6 36.4 59.2C36.7 59.9 36.7 60.6 36.6 61.3Z" fill={p.bellyDeep} opacity="0.6" />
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
        {/* Its feet, in front of the bottom of its belly; the right one stamps when it is cross. */}
        <g className="av-stance">
          <g className="av-step av-step-left">
            <path d={TALONS} {...round} stroke={p.talon} strokeWidth="0.7" />
            <path d={FOOT} fill={feet} />
            <path d={TOES} {...round} stroke={p.footDeep} strokeWidth="0.55" opacity="0.75" />
          </g>
          <g className="av-step av-step-right">
            <g className="av-stomp">
              <path d={mirror(TALONS)} {...round} stroke={p.talon} strokeWidth="0.7" />
              <path d={mirror(FOOT)} fill={feet} />
              <path d={mirror(TOES)} {...round} stroke={p.footDeep} strokeWidth="0.55" opacity="0.75" />
            </g>
          </g>
        </g>
      </g>
    </>
  );
}

export const companion: Avatar = {
  id: 'owl',
  name: 'Owl',
  about: 'Big eyes',
  eyes: owlEyes,
  travel: { x: 1.9, y: 1.8 },
  dilate: { x: 0.22, y: 0.22 },
  pivot: [32, 34],
  Art: OwlArt,
  lively: true,
  gait: 'waddle',
  glow: true,
};
