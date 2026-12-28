import './life.css';
import { C, EyeClips, Eyes, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the penguin: a navy coat with a soft sheen, a white face and tummy, an orange beak and feet ----------
   Painted rather than flat, like the whole panda: light from the upper left on the navy (a sheen on its crown and its
   flippers) and on the white, a big round head with a heart-shaped white face that runs down into its tummy, warm
   amber eyes with two sparkles, rosy cheeks, a little orange beak that smiles, a tuft of two feathers on its crown,
   flippers that hang a little away from its sides, and wide orange feet with three toes. Its own gradients, so no
   av-fur.
   It rests standing, as penguins do: its feet (av-stance, each av-step) show all the time and the body above them is
   av-torso, which never has to rise. It breathes (av-breath) all the time; its tuft perks like ears (av-ear) and its
   flippers lift a little with it. Each flipper is an arm (av-arm-left, av-arm-right) holding a wing (av-wing-left,
   av-wing-right), so it can wave from the shoulder and flap at the same time; a raised flipper shows its pale
   underside (av-palm). Parts only its life shows start hidden: for a nap, eyes shut (av-shut), Zs (av-zzz), a
   bubble from its beak (av-bubble) and its body lying on its tummy like a sled (av-nap behind its head, a foot up at
   the back that twitches in a dream, av-dream), while the standing body (av-up) and its feet go; an open beak to
   grin and yawn with (av-grin), notes to hum (av-notes), and the cross face of a habit left waiting: its flippers
   folded over its tummy (av-crossed, while av-arms go), heavy navy brows over eyes cut flat (av-glare, in place of
   av-eyes), a pouting beak (av-frown) and a stamp of its right foot (av-stomp). It gets about with a waddle
   (../gaits/waddle.css). */

export const penguinEyes: EyeSpec[] = [26.2, 37.8].map((cx) => ({
  cx,
  cy: 20.4,
  rx: 3.1,
  ry: 3.5,
  pupil: { rx: 1.85, ry: 2.15 },
  glint: { dx: 1.05, dy: -1.35, r: 0.9 },
  glint2: { dx: -1.05, dy: 1.3, r: 0.44 },
}));

// The cross face: a heavy brow slanting down to the beak, the eye beneath it cut flat with the pupil pressed up under
// the lid, and a crease between the brows.
const GLARE = {
  brow: 'M20.9 15.2C24.9 15.4 28.6 17 31.4 19.2C32 19.7 31.6 20.9 30.8 20.8C27.8 19.9 24.4 19.2 21.2 18.9C19.8 18.8 19.6 15.2 20.9 15.2Z',
  eye: 'M22.4 18.6L30 20.7C29.8 23 28.3 24.3 26.2 24.3C24 24.3 22.3 22.2 22.4 18.6Z',
  lines: 'M30.4 17.2C31 16.8 31.2 16.2 31.1 15.5',
};

export const PENGUIN = {
  light: '#ffffff',
  white: C.panda,
  whiteShade: '#d6dcea',
  navyLight: '#43519a',
  navy: C.fur,
  navyDeep: '#0e1228',
  irisLight: '#ffe2a6',
  iris: '#e2933a',
  irisDeep: '#8f4c16',
  beakLight: '#ffd788',
  beak: '#ffa234',
  beakDeep: '#dc6a1a',
  mouth: '#6e2630',
  tongue: '#f47a7a',
  blush: '#ff8c98',
  palm: '#eef1f8',
  palmDeep: '#bcc5dc',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

// The big round head, and the white face inside it: two rounded lobes around the eyes, a navy point between them,
// running down off the chin into the tummy (clipped to the head, so its edge is the head's).
const HEAD = 'M32 6C41.6 6 47.6 12.6 47.6 20.4C47.6 28 40.8 33 32 33C23.2 33 16.4 28 16.4 20.4C16.4 12.6 22.4 6 32 6Z';
const FACE =
  'M32 14.6C30.2 11.6 26.6 10.6 23.6 11.6C19.8 12.8 17.8 16.8 18.2 21C18.5 24.6 19.8 27.6 21.6 30L21 37L43 37L42.4 30C44.2 27.6 45.5 24.6 45.8 21C46.2 16.8 44.2 12.8 40.4 11.6C37.4 10.6 33.8 11.6 32 14.6Z';
// A flipper hanging from the left shoulder, and its pale underside.
const FLIPPER = 'M17.2 30.4C13.8 32.8 11.6 37.6 11 42.8C10.7 45.6 11.3 47.6 12.7 47.9C14.1 48.2 15.5 46.8 16.5 44.6C17.9 41.2 19.2 36.8 20.5 32.6C20.8 31 18.8 29.6 17.2 30.4Z';
const PALM = 'M17.3 33.6C15.7 35.8 14.5 38.8 14.1 42C13.9 43.6 14.2 44.6 14.8 44.6C15.4 44.6 15.9 43.8 16.3 42.6C17.1 39.8 17.9 36.8 18.4 34.2Z';
const SHEEN = 'M15.4 34.2C13.8 36.6 12.8 39.6 12.5 42.6';
// A wide webbed foot with three toes, under the left of the body.
const FOOT =
  'M21.2 61.6C20.2 61.6 19.8 60.6 20.4 59.8C21.6 58.1 23.2 57 25.2 57C27.2 57 28.8 58.1 30 59.8C30.6 60.6 30.2 61.6 29.2 61.6Q28 62 26.9 61.4Q25.2 62.1 23.5 61.4Q22.4 62 21.2 61.6Z';
const TOES = 'M23.6 61.1L24.1 59.6M26.8 61.1L26.3 59.6';

function PenguinArt({ uid }: { uid: string }) {
  const p = PENGUIN;
  const id = (name: string) => `${uid}-pg-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const navy = url('navy');
  const white = url('white');
  const feet = url('feet');
  return (
    <>
      <EyeClips uid={uid} eyes={penguinEyes} />
      <defs>
        <radialGradient id={id('navy')} cx="0.32" cy="0.22" r="0.95">
          <stop offset="0" stopColor={p.navyLight} />
          <stop offset="0.5" stopColor={p.navy} />
          <stop offset="1" stopColor={p.navyDeep} />
        </radialGradient>
        <linearGradient id={id('flipper')} x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" stopColor={p.navyLight} />
          <stop offset="0.55" stopColor={p.navy} />
          <stop offset="1" stopColor={p.navyDeep} />
        </linearGradient>
        <radialGradient id={id('white')} cx="0.38" cy="0.26" r="0.85">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.6" stopColor={p.white} />
          <stop offset="1" stopColor={p.whiteShade} />
        </radialGradient>
        <radialGradient id={id('face')} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.75" stopColor={p.white} />
          <stop offset="1" stopColor={p.white} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.4" cy="0.3" r="0.8">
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
          <stop offset="0" stopColor={p.beakLight} />
          <stop offset="0.5" stopColor={p.beak} />
          <stop offset="1" stopColor={p.beakDeep} />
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
          <stop offset="0" stopColor={p.light} stopOpacity="0.5" />
          <stop offset="1" stopColor={p.light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('chin')}>
          <stop offset="0" stopColor={p.whiteShade} stopOpacity="0.95" />
          <stop offset="1" stopColor={p.whiteShade} stopOpacity="0" />
        </radialGradient>
        <clipPath id={id('head')}>
          <path d={HEAD} />
        </clipPath>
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
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="16" ry="2.2" fill={url('shadow')} />
      <g className="av-body">
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              <path d="M32 18C42.8 18 49 28.6 49.8 40.8C50.6 52 44.4 59.2 32 59.2C19.6 59.2 13.4 52 14.2 40.8C15 28.6 21.2 18 32 18Z" fill={navy} />
              <path d="M32 25.6C38.6 25.6 42.6 28.4 43.6 31.6C45.4 36.6 46 44.2 44.6 50.2C43.4 55.4 38.6 58.6 32 58.6C25.4 58.6 20.6 55.4 19.4 50.2C18 44.2 18.6 36.6 20.4 31.6C21.4 28.4 25.4 25.6 32 25.6Z" fill={white} />
              <path d="M19.8 51.6C21.8 55.8 26.4 58.6 32 58.6S42.2 55.8 44.2 51.6C40.8 54.2 36.6 55.4 32 55.4S23.2 54.2 19.8 51.6Z" fill={C.pandaShade} opacity="0.75" />
              <ellipse cx="32" cy="33.6" rx="10.4" ry="2.8" fill={url('chin')} />
              <g className="av-arms">
                <g className="av-arm-left">
                  <g className="av-wing av-wing-left">
                    <path d={FLIPPER} fill={url('flipper')} />
                    <path d={SHEEN} {...round} stroke={p.light} strokeWidth="0.7" opacity="0.18" />
                    <g className="av-palm" opacity="0">
                      <path d={PALM} fill={url('palm')} />
                    </g>
                  </g>
                </g>
                <g className="av-arm-right">
                  <g className="av-wing av-wing-right">
                    <path d={mirror(FLIPPER)} fill={url('flipper')} />
                    <path d={mirror(SHEEN)} {...round} stroke={p.light} strokeWidth="0.7" opacity="0.1" />
                  </g>
                </g>
              </g>
              {/* Cross: its flippers folded over its tummy, each down its side and across, the left one on top. */}
              <g className="av-crossed" opacity="0">
                <path d="M46.6 30.4C48.8 32 49.4 35.6 48 36.8C46.6 39.6 42.6 41.2 37.6 41.6C33.2 42.0 28.2 41.6 24.8 40.8C23 40.4 22.8 38.2 24.6 37.8C28.6 37.0 33.4 36.8 37.4 36.0C40.6 35.4 42.4 35.6 42.8 33.4C43.2 31.4 44.8 29.6 46.6 30.4Z" fill={url('flipper')} />
                <path d="M24.4 39.4C28.6 39.4 33.4 39.4 37.6 38.6C40.4 38 42.2 36.6 42.8 34.6" {...round} stroke={p.light} strokeWidth="0.55" opacity="0.18" />
                <path d="M21.2 35.6C23 38.6 26.6 40.2 31 40.8C34.6 41.2 38 41.2 40.8 41.8" {...round} stroke={p.navyDeep} strokeWidth="1.4" opacity="0.55" />
                <path d="M17.4 30.6C15.2 32.4 14.8 36.4 16.4 39.6C18 42.8 22.4 45.4 28 46.2C32.4 46.8 37.4 46.6 40.6 45.6C42.4 45 42.4 42.8 40.6 42.4C36.6 41.6 31.8 41.6 27.6 40.4C24.2 39.4 22 37.4 21.4 34.6C21 32.6 19.4 29.8 17.4 30.6Z" fill={url('flipper')} />
                <path d="M22.2 36.8C24.2 39.2 27.4 40.6 31.2 41.4C34.6 41.9 37.8 42 40.2 42.6" {...round} stroke={p.light} strokeWidth="0.6" opacity="0.3" />
              </g>
            </g>
            {/* Napping: lying on its tummy like a sled behind its head, a flipper along its side, its white tummy on
                the ground and its feet up at the back, one of them twitching in a dream. */}
            <g className="av-nap" opacity="0">
              <path d="M53.8 52.4C54 50 55.4 47.6 57.4 46.4Q58.6 45.8 59 46.8Q60.4 46.8 60.4 48.2Q61.6 48.8 61 50.2C59.8 52.2 57.4 53.4 55.2 53.4C54.4 53.4 53.8 53 53.8 52.4Z" fill={url('feet')} />
              <path d="M56 51.2L58.6 47.8M56.6 52.2L60 49.8" {...round} stroke={p.beakDeep} strokeWidth="0.5" opacity="0.7" />
              <path d="M22 61.3H50C54.4 61.3 57.2 59.4 58 56.8C58.6 54.6 57.6 52.8 55.2 52C50.6 50.4 45.6 47.8 40.6 45.4C35.4 42.9 29.6 41.6 25.4 43C21.4 44.4 19.6 48.6 19.6 53.2C19.6 57.4 20.4 61.3 22 61.3Z" fill={navy} />
              <path d="M24 58.6C32 60 42 60.2 50 59.6C53.2 59.4 56 58.4 57.6 57C56.8 59.6 54 61.3 50 61.3H22C21.6 60.2 22.4 58.4 24 58.6Z" fill={white} />
              <path d="M30 43.6C35 44 40.4 46.4 45.6 49" {...round} stroke={p.light} strokeWidth="0.8" opacity="0.2" />
              <path d="M34.6 47.4C39.6 48 45.6 50.6 50.8 53.6C52.4 54.6 52 56.2 50.2 56C45 55.4 39 53.4 34.6 51.2C32.8 50.2 32.8 47.2 34.6 47.4Z" fill={url('flipper')} />
              <path d="M35.6 48.4C40 49.2 45 51.2 49.4 53.8" {...round} stroke={p.light} strokeWidth="0.55" opacity="0.25" />
              <g className="av-dream">
                <path d="M55 58.6C55.4 56 57.4 54.2 59.8 54Q61 53.8 61.2 55Q62.2 55.4 61.8 56.6Q62.2 57.8 61.2 58.6C59.6 59.6 57.2 59.8 55.6 59.4C55.2 59.3 55 59 55 58.6Z" fill={url('feet')} />
                <path d="M56.8 57.6L60 55.2M57.2 58.8L60.8 57.6" {...round} stroke={p.beakDeep} strokeWidth="0.5" opacity="0.7" />
              </g>
            </g>
            <g className="av-head">
              <g className="av-ear av-ear-left">
                <path d="M31.8 7C31 4.8 29.2 3.4 27.2 3.4C28.6 4.4 29.6 5.8 30.2 7.6Z" fill={navy} />
              </g>
              <g className="av-ear av-ear-right">
                <path d="M32.2 7C32.6 4.4 34.4 2.6 36.8 2.2C35.4 3.6 34.4 5.4 34 7.6Z" fill={navy} />
              </g>
              <path d={HEAD} fill={navy} />
              <ellipse cx="24.8" cy="10.4" rx="5.4" ry="2.4" transform="rotate(-26 24.8 10.4)" fill={url('sheen')} />
              <g clipPath={url('head')}>
                <path d={FACE} fill={url('face')} />
              </g>
              <g className="av-face">
                <Eyes uid={uid} eyes={penguinEyes} iris={url('iris')} />
                <path className="av-happy" d="M23.1 21.4Q26.2 17.6 29.3 21.4M34.7 21.4Q37.8 17.6 40.9 21.4" {...round} stroke={p.navy} strokeWidth="1.8" />
                <path className="av-shut" opacity="0" d="M22.9 20.6Q26.2 23.8 29.5 20.6M34.5 20.6Q37.8 23.8 41.1 20.6" {...round} stroke={p.navy} strokeWidth="1.5" />
                <g className="av-glare" opacity="0">
                  {[26.2, 37.8].map((cx, i) => (
                    <g className="av-eye" key={i}>
                      <g clipPath={url(`glare-${i}`)}>
                        <ellipse cx={cx} cy="21" rx="3.4" ry="3.6" fill={url('iris')} />
                        <g className={i ? 'av-look-right' : 'av-look-left'}>
                          <circle cx={cx + (i ? -0.2 : 0.2)} cy="20.6" r="2.1" fill={C.ink} />
                          <circle cx={cx + (i ? -0.6 : 1)} cy="21.5" r="0.5" fill={p.light} />
                        </g>
                      </g>
                    </g>
                  ))}
                  <path d={GLARE.brow} fill={navy} />
                  <path d={mirror(GLARE.brow)} fill={navy} />
                  <path d={`${GLARE.lines}${mirror(GLARE.lines)}`} {...round} stroke={p.navy} strokeWidth="0.6" />
                </g>
                <g className="av-blush">
                  <ellipse cx="21.2" cy="25.8" rx="2.8" ry="1.75" fill={url('blush')} opacity="0.6" />
                  <ellipse cx="42.8" cy="25.8" rx="2.8" ry="1.75" fill={url('blush')} opacity="0.6" />
                </g>
                {/* The beak: the lower half closed in a smile, or open to grin and yawn, or pushed up in a pout. */}
                <g className="av-smile">
                  <path d="M29.9 26.9C31.2 27.7 32.8 27.7 34.1 26.9C33.7 28.3 33 29 32 29C31 29 30.3 28.3 29.9 26.9Z" fill={p.beakDeep} />
                </g>
                <g className="av-grin" opacity="0">
                  <path d="M29 26.2C30.4 27.4 33.6 27.4 35 26.2C35 29.4 33.8 31.4 32 31.4C30.2 31.4 29 29.4 29 26.2Z" fill={p.mouth} />
                  <ellipse cx="32" cy="30.1" rx="1.5" ry="0.9" fill={p.tongue} />
                  <path d="M29.8 29.8C31 31.1 33 31.1 34.2 29.8C34 31.3 33.2 32.1 32 32.1C30.8 32.1 30 31.3 29.8 29.8Z" fill={p.beakDeep} />
                </g>
                <path d="M28.6 24.6C29.8 23.3 34.2 23.3 35.4 24.6C35.9 25.2 35.7 26 35.1 26.5C34 27.4 33 27.8 32 27.8C31 27.8 30 27.4 28.9 26.5C28.3 26 28.1 25.2 28.6 24.6Z" fill={url('beak')} />
                <ellipse cx="30.9" cy="24.5" rx="1.3" ry="0.45" fill={p.light} opacity="0.6" />
                <path className="av-frown" opacity="0" d="M29.4 26.8C31 25.8 33 25.8 34.6 26.8C34.2 28.4 33.2 29.2 32 29.2C30.8 29.2 29.8 28.4 29.4 26.8Z" fill={p.beakDeep} />
                {/* Napping: a little bubble from its beak, growing as it breathes out. */}
                <g className="av-bubble" opacity="0">
                  <circle cx="37.8" cy="27.2" r="2.6" fill={url('bubble')} stroke={p.bubbleRim} strokeWidth="0.4" />
                  <path d="M36.5 26Q37 25.2 37.9 25.1" {...round} stroke={p.light} strokeWidth="0.55" />
                </g>
              </g>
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
        {/* Its feet, in front of the bottom of its tummy; the right one stamps when it is cross. */}
        <g className="av-stance">
          <g className="av-step av-step-left">
            <path d={FOOT} fill={feet} />
            <path d={TOES} {...round} stroke={p.beakDeep} strokeWidth="0.55" opacity="0.75" />
          </g>
          <g className="av-step av-step-right">
            <g className="av-stomp">
              <path d={mirror(FOOT)} fill={feet} />
              <path d={mirror(TOES)} {...round} stroke={p.beakDeep} strokeWidth="0.55" opacity="0.75" />
            </g>
          </g>
        </g>
      </g>
    </>
  );
}

export const companion: Avatar = {
  id: 'penguin',
  name: 'Penguin',
  about: 'Flappy wings',
  eyes: penguinEyes,
  travel: { x: 1, y: 0.9 },
  dilate: { x: 0.2, y: 0.2 },
  pivot: [32, 31],
  Art: PenguinArt,
  lively: true,
  gait: 'waddle',
  glow: true,
};
