import './life.css';
import { C, EyeClips, Eyes, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the whole panda: the panda sitting up, navy arms and legs, pink paw pads, a bamboo stalk in one paw ----------
   Painted rather than flat, like the ginger kitten: soft light from the upper left on the white fur and the navy, warm
   glowing eyes with two sparkles, a pale muzzle, rosy cheeks, inner ears, a tuft on the crown, a rounded stalk with
   veined leaves, and a soft shadow under it. Its own gradients, so no av-fur.
   The one companion with a life of its own in the bubble (Cat.tsx, floating.css). It breathes (av-breath) and its
   leaves stir (pd-leaflet) all the time. Parts only that life shows start hidden: legs to stand and stroll on
   (av-stance, av-step); for a nap, eyes shut (av-shut), Zs (av-zzz), a bubble at its nose (av-bubble) and its body
   lying down like a baby panda's (av-nap behind its head, its paws and bamboo av-nap-front before it, a back foot
   av-dream), while the sitting body (av-up) goes; an open grin (av-grin), a pink palm to wave
   with (av-palm), notes to hum (av-notes), and the grumpy face and folded arms of a habit left waiting, drawn from a
   picture the user gave: arms crossed over its chest (av-crossed, while its arms and bamboo, av-arms, go), heavy
   slanted brows over white glaring eyes with creases between them (av-glare, in place of its patches and eyes,
   av-calm and av-eyes) and a frown (av-frown). The body above the legs is av-torso, which rises to stand; the
   sitting legs are av-seat, and the left one stamps (av-stomp). */

export const sittingPandaEyes: EyeSpec[] = [26.2, 37.8].map((cx) => ({
  cx,
  cy: 21.8,
  rx: 3,
  ry: 3.2,
  pupil: { rx: 1.75, ry: 1.95 },
  glint: { dx: 1.05, dy: -1.25, r: 0.85 },
  glint2: { dx: -1, dy: 1.15, r: 0.42 },
}));

// The grumpy face: a heavy brow slanting down to the nose, the eye cut flat beneath it with the pupil pressed up under
// the lid (a crescent of white below), the brow's inner end flicking up, and a wrinkle over the nose.
export const GLARE = {
  patch: 'M18.6 18.6C21.6 17 26 18.6 30.6 21C30.8 24.4 28.8 27.6 25 27.8C21.2 28 18.2 25.4 18 22.2C17.9 20.8 18.1 19.4 18.6 18.6Z',
  eye: 'M21.4 20.2L29.6 22.6C29.2 24.6 27.6 25.6 25.6 25.6C23 25.6 21.4 23.4 21.4 20.2Z',
  lines: 'M29.6 21.5C30.3 21.2 30.6 20.6 30.5 19.7',
};

export const PANDA = {
  light: '#ffffff',
  fur: C.panda,
  furShade: '#d9deea',
  navyLight: '#36427a',
  navy: C.fur,
  navyDeep: '#10142a',
  inner: '#4b5487',
  irisLight: '#ffe6a3',
  irisDeep: '#c27812',
  blush: '#ff8f80',
  pad: '#fde8ee',
  padDeep: '#eeaabd',
  stalkLight: '#8fdcb0',
  stalk: '#43b07b',
  leafLight: '#9be6bb',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

function SittingPandaArt({ uid }: { uid: string }) {
  const p = PANDA;
  const id = (name: string) => `${uid}-pd-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const fur = url('fur');
  const navy = url('navy');
  const leg = url('leg');
  const pad = url('pad');
  return (
    <>
      <EyeClips uid={uid} eyes={sittingPandaEyes} />
      <defs>
        <radialGradient id={id('fur')} cx="0.38" cy="0.26" r="0.85">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.6" stopColor={p.fur} />
          <stop offset="1" stopColor={p.furShade} />
        </radialGradient>
        <radialGradient id={id('navy')} cx="0.32" cy="0.22" r="0.95">
          <stop offset="0" stopColor={p.navyLight} />
          <stop offset="0.5" stopColor={p.navy} />
          <stop offset="1" stopColor={p.navyDeep} />
        </radialGradient>
        <linearGradient id={id('leg')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.navyLight} />
          <stop offset="0.45" stopColor={p.navy} />
          <stop offset="1" stopColor={p.navyDeep} />
        </linearGradient>
        <radialGradient id={id('inner')} cx="0.5" cy="0.55" r="0.6">
          <stop offset="0" stopColor={p.inner} />
          <stop offset="1" stopColor={p.navy} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.irisLight} />
          <stop offset="0.5" stopColor={C.marigold} />
          <stop offset="1" stopColor={p.irisDeep} />
        </radialGradient>
        <radialGradient id={id('muzzle')}>
          <stop offset="0" stopColor={p.light} stopOpacity="0.95" />
          <stop offset="0.65" stopColor={p.light} stopOpacity="0.7" />
          <stop offset="1" stopColor={p.light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={p.blush} />
          <stop offset="1" stopColor={p.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('pad')} cx="0.42" cy="0.35" r="0.75">
          <stop offset="0" stopColor={p.pad} />
          <stop offset="1" stopColor={p.padDeep} />
        </radialGradient>
        <linearGradient id={id('stalk')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.stalkLight} />
          <stop offset="0.45" stopColor={p.stalk} />
          <stop offset="1" stopColor={C.jadeDeep} />
        </linearGradient>
        <linearGradient id={id('leaf')} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={C.jade} />
          <stop offset="1" stopColor={p.leafLight} />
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
        <g className="av-stance" opacity="0">
          <g className="av-step av-step-left">
            <path d="M21.6 44h7.6v13.2c0 1.4-.4 2.4-1.2 3h-5.2c-.8-.6-1.2-1.6-1.2-3Z" fill={leg} />
            <ellipse cx="25.4" cy="60.5" rx="4.9" ry="2.7" fill={leg} />
            <path d="M22.4 62.2q3 1.1 6 0" {...round} stroke={p.padDeep} strokeWidth="0.9" />
          </g>
          <g className="av-step av-step-right">
            <path d="M34.8 44h7.6v13.2c0 1.4-.4 2.4-1.2 3h-5.2c-.8-.6-1.2-1.6-1.2-3Z" fill={leg} />
            <ellipse cx="38.6" cy="60.5" rx="4.9" ry="2.7" fill={leg} />
            <path d="M35.6 62.2q3 1.1 6 0" {...round} stroke={p.padDeep} strokeWidth="0.9" />
          </g>
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              <path d="M32 28.6c-9.4 0-15.4 8.6-15.4 18 0 7.6 4.6 12.4 15.4 12.4s15.4-4.8 15.4-12.4c0-9.4-6-18-15.4-18Z" fill={fur} />
              <path d="M18.2 52.4c2.2 4.4 7 6.6 13.8 6.6s11.6-2.2 13.8-6.6c-3.6 2.4-8.4 3.4-13.8 3.4s-10.2-1-13.8-3.4Z" fill={C.pandaShade} opacity="0.7" />
              <g className="av-arms">
                <g className="av-arm-left">
                  <path d="M24.6 30.4c-4.6 1.2-8.4 5.4-9.4 10.6-.6 3.2.2 6.2 2.6 7.2 2.4 1 5-.2 5.8-2.8l1.8-6.2c.6-2.2 1.4-4.4 2.4-6.4Z" fill={navy} />
                  <g className="av-palm" opacity="0">
                    <ellipse cx="19.8" cy="45.2" rx="2.3" ry="1.9" fill={pad} />
                    <path d="M17 42.4h.01M19.2 41.7h.01M21.4 42.1h.01" {...round} stroke={p.padDeep} strokeWidth="1.2" />
                  </g>
                </g>
                <g className="av-arm-right">
                  <path d="M39.4 30.4c4.6 1.2 8.4 5.4 9.4 10.6.6 3.2-.2 6.2-2.6 7.2-2.4 1-5-.2-5.8-2.8l-1.8-6.2c-.6-2.2-1.4-4.4-2.4-6.4Z" fill={navy} />
                  {/* The stalk, drawn upright from its foot and leaned over to the paw. */}
                  <g transform="translate(43.4 56) rotate(17.38)">
                    <rect x="-1.5" y="-27.6" width="3" height="27.6" rx="1.5" fill={url('stalk')} />
                    <path d="M-.7-2.4v-5.6M-.7-10.8v-8.2M-.7-22v-3.8" {...round} stroke={p.light} strokeWidth="0.55" opacity="0.45" />
                    <path d="M-1.55-9.4h3.1M-1.55-20.4h3.1" {...round} stroke={C.jadeDeep} strokeWidth="0.85" />
                    <path d="M-1.1-10.3h2.2M-1.1-21.3h2.2" {...round} stroke={p.stalkLight} strokeWidth="0.5" opacity="0.8" />
                  </g>
                  <g className="av-leaf">
                    <g className="pd-leaflet">
                      <path d="M51.4 30.4c-1.2-3.4-.4-6.8 2-8.8 1 3-.2 6.4-2 8.8Z" fill={url('leaf')} />
                      <path d="M51.7 29.4Q52.1 25.6 53.1 22.8" {...round} stroke={p.light} strokeWidth="0.4" opacity="0.5" />
                    </g>
                    <g className="pd-leaflet">
                      <path d="M51.8 31.2c2.4-3.8 6.2-5.6 9.4-4.8-1.2 3.6-5 6-9.4 4.8Z" fill={url('leaf')} />
                      <path d="M52.6 30.6Q56.4 29.4 60.2 26.9" {...round} stroke={p.light} strokeWidth="0.4" opacity="0.5" />
                    </g>
                    <g className="pd-leaflet">
                      <path d="M50.2 36.4c3.2-1.8 7-1.4 9.4.8-2.8 2.2-6.8 2-9.4-.8Z" fill={url('leaf')} />
                      <path d="M51 36.4Q55 36.2 58.6 37.1" {...round} stroke={p.light} strokeWidth="0.4" opacity="0.5" />
                    </g>
                  </g>
                  <ellipse cx="45.4" cy="44.8" rx="4.1" ry="3.7" fill={navy} />
                </g>
              </g>
              {/* Cross: arms folded over its chest, elbows out past its sides; the forearm on top ends in a round paw
                  tucked in at the middle, the other forearm's edge showing beyond it. */}
              <g className="av-crossed" opacity="0">
                <path
                  d="M20.4 30.6C16.4 32.2 13.4 36 13.4 40.2C13.4 43.8 15.8 46 19.2 45.8C24 45.6 28.4 44.8 32.6 45.4C37 46 41 46.8 44.8 46.4C48.6 46 50.6 43.8 50.6 40.4C50.6 36 47.8 32.4 43.6 30.6Z"
                  fill={navy}
                />
                <path
                  d="M25 36.6C29.4 35.4 34 35.2 36.6 35.8C38.6 36.4 39 38.8 37.6 40.8C36.6 42.4 35 43.6 33 44.4M39.6 37C40.4 36.8 41 36.9 41.4 37.2"
                  {...round}
                  stroke={p.inner}
                  strokeWidth="0.7"
                />
              </g>
              <g className="av-seat">
                <g className="av-stomp">
                  <ellipse cx="21" cy="55.4" rx="7" ry="6" transform="rotate(-18 21 55.4)" fill={navy} />
                  <ellipse cx="19.6" cy="56.6" rx="3.3" ry="2.9" fill={pad} />
                  <circle cx="16.6" cy="52.6" r="1" fill={pad} />
                  <circle cx="19.4" cy="51.6" r="1" fill={pad} />
                  <circle cx="22.2" cy="52.2" r="1" fill={pad} />
                </g>
                <ellipse cx="43" cy="55.4" rx="7" ry="6" transform="rotate(18 43 55.4)" fill={navy} />
                <ellipse cx="44.4" cy="56.6" rx="3.3" ry="2.9" fill={pad} />
                <circle cx="47.4" cy="52.6" r="1" fill={pad} />
                <circle cx="44.6" cy="51.6" r="1" fill={pad} />
                <circle cx="41.8" cy="52.2" r="1" fill={pad} />
              </g>
            </g>
            {/* Napping, like a baby panda: lying on its tummy behind its head, which rests on its paws (floating.css
                lays the head down); the shoulders' navy band, the forearms along the ground under its chin, and a back
                foot up behind with its pink sole showing. */}
            <g className="av-nap" opacity="0">
              <path d="M20 60.8H50.4C55.6 60.8 59.6 57.4 59.6 52.4C59.6 46 55 41.2 48.4 40.8C42.4 40.4 36.4 42 31.6 44.4C25 47.6 19.6 51.6 19 56C18.7 58.6 19 60.8 20 60.8Z" fill={fur} />
              <path d="M24 59C32 60.4 44 60.4 52.4 58.8C55.8 58 58.2 56.4 59.2 54.2C58.4 58.4 55 60.8 50.4 60.8H20C20.4 60 21.8 58.8 24 59Z" fill={C.pandaShade} opacity="0.6" />
              <path d="M35 43.6C37.6 42 40.6 41.2 43.4 41C44.8 46.4 44.6 54.6 43.4 60.8H33C34.4 55 35.4 49.4 35 43.6Z" fill={navy} />
              <path d="M43.4 54C36 55.4 26 55.6 17 56C15 56.2 14.2 58.4 15.2 59.8C15.8 60.6 16.6 60.8 17.6 60.8H43.4Z" fill={navy} />
              <g className="av-dream">
                <path d="M47.6 50C50.4 46.6 56 46.2 58.8 49.6C61 52.4 60.8 57.2 57.8 59.6C56.6 60.6 55 60.8 53.6 60.8H47C45 57.6 45.4 52.6 47.6 50Z" fill={navy} />
                <ellipse cx="55.8" cy="56.4" rx="2.7" ry="2.3" fill={pad} />
                <circle cx="52.9" cy="52.9" r="0.9" fill={pad} />
                <circle cx="55.3" cy="51.9" r="0.9" fill={pad} />
                <circle cx="57.7" cy="52.6" r="0.9" fill={pad} />
              </g>
            </g>
            <g className="av-head">
              <g className="av-ear av-ear-left">
                <circle cx="19" cy="11.2" r="5" fill={navy} />
                <circle cx="18.5" cy="10.7" r="2.5" fill={url('inner')} />
              </g>
              <g className="av-ear av-ear-right">
                <circle cx="45" cy="11.2" r="5" fill={navy} />
                <circle cx="45.5" cy="10.7" r="2.5" fill={url('inner')} />
              </g>
              <path d="M32 8.4c9.2 0 16.4 5.6 16.4 13.4S41.2 34.2 32 34.2 15.6 29.6 15.6 21.8 22.8 8.4 32 8.4Z" fill={fur} />
              <path d="M30.4 9C30 6.8 31.4 5 33.6 4.8 32.6 5.8 32.2 7.2 32.6 8.8Z" fill={p.light} />
              <path d="M17.2 27.4c2.4 4.2 8 6.8 14.8 6.8s12.4-2.6 14.8-6.8c-3.6 2.6-9 4-14.8 4s-11.2-1.4-14.8-4Z" fill={C.pandaShade} opacity="0.75" />
              <g className="av-face">
                <ellipse cx="32" cy="29.6" rx="5.6" ry="3.9" fill={url('muzzle')} />
                <g className="av-calm">
                  <ellipse cx="25.2" cy="22.3" rx="4.6" ry="5.8" transform="rotate(32 25.2 22.3)" fill={navy} />
                  <ellipse cx="38.8" cy="22.3" rx="4.6" ry="5.8" transform="rotate(-32 38.8 22.3)" fill={navy} />
                </g>
                <Eyes uid={uid} eyes={sittingPandaEyes} iris={url('iris')} />
                <path className="av-happy" d="M23.4 22.8Q26.2 19.4 29 22.8M35 22.8Q37.8 19.4 40.6 22.8" {...round} stroke={C.marigold} strokeWidth="1.7" />
                <path className="av-shut" opacity="0" d="M23.2 22.4Q26.2 25.4 29.2 22.4M34.8 22.4Q37.8 25.4 40.8 22.4" {...round} stroke={C.smoke} strokeWidth="1.4" />
                <g className="av-glare" opacity="0">
                  <path d={GLARE.patch} fill={navy} />
                  <path d={mirror(GLARE.patch)} fill={navy} />
                  {[25.8, 38.2].map((cx, i) => (
                    <g className="av-eye" key={i}>
                      <path d={i ? mirror(GLARE.eye) : GLARE.eye} fill={p.light} />
                      <g clipPath={url(`glare-${i}`)}>
                        <g className={i ? 'av-look-right' : 'av-look-left'}>
                          <circle cx={cx} cy="22.3" r="2.3" fill={C.ink} />
                          <circle cx={cx + 0.8} cy="22.5" r="0.45" fill={p.light} />
                        </g>
                      </g>
                    </g>
                  ))}
                  <path d={`${GLARE.lines}${mirror(GLARE.lines)}M31.2 23.6H32.8`} {...round} stroke={C.fur} strokeWidth="0.55" />
                </g>
                <g className="av-blush">
                  <ellipse cx="20.8" cy="28.8" rx="2.7" ry="1.75" fill={url('blush')} opacity="0.6" />
                  <ellipse cx="43.2" cy="28.8" rx="2.7" ry="1.75" fill={url('blush')} opacity="0.6" />
                </g>
                <path d="M30 27h4c.8 0 1.1.9.6 1.4l-1.9 1.7c-.4.3-1 .3-1.4 0l-1.9-1.7c-.5-.5-.2-1.4.6-1.4Z" fill={navy} />
                <ellipse cx="31.3" cy="27.7" rx="0.95" ry="0.42" fill={p.light} opacity="0.6" />
                <path className="av-smile" d="M32 30.1v.8m0 0c-.5 1-1.8 1.3-2.7.6m2.7-.6c.5 1 1.8 1.3 2.7.6" {...round} stroke={C.fur} strokeWidth="0.9" />
                <g className="av-grin" opacity="0">
                  <path d="M29.5 30.5h5c0 1.8-1.1 3-2.5 3s-2.5-1.2-2.5-3Z" fill={C.fur} />
                  <path d="M30.6 32.7c.4-.5.9-.7 1.4-.7s1 .2 1.4.7c-.4.5-.9.8-1.4.8s-1-.3-1.4-.8Z" fill={C.tomato} />
                </g>
                <path className="av-frown" opacity="0" d="M32 30.2V31.6M29.7 33Q32 30.6 34.3 33" {...round} stroke={C.fur} strokeWidth="1" />
                {/* Napping: a little bubble from its nose, growing as it breathes out. */}
                <g className="av-bubble" opacity="0">
                  <circle cx="36.7" cy="28.6" r="2.6" fill={url('bubble')} stroke={p.bubbleRim} strokeWidth="0.4" />
                  <path d="M35.4 27.4Q35.9 26.6 36.8 26.5" {...round} stroke={p.light} strokeWidth="0.55" />
                </g>
              </g>
            </g>
            {/* Napping: its front paws under its chin, hugging the bamboo like a teddy. */}
            <g className="av-nap-front" opacity="0">
              <g transform="translate(43.6 59.2) rotate(90)">
                <rect x="-1.5" y="0" width="3" height="38" rx="1.5" fill={url('stalk')} />
                <path d="M-1.55 9.4h3.1M-1.55 24h3.1" {...round} stroke={C.jadeDeep} strokeWidth="0.85" />
              </g>
              <path d="M5.8 58C3.4 55.8 2.6 52.4 3.6 49.4 6 51.4 6.8 55 5.8 58Z" fill={url('leaf')} />
              <path d="M5 58.6C2.4 58.2.6 56.4 0 54 2.6 54.2 4.6 56 5 58.6Z" fill={url('leaf')} />
              <ellipse cx="17.2" cy="56.6" rx="4.7" ry="3.8" transform="rotate(-8 17.2 56.6)" fill={navy} />
              <ellipse cx="29.8" cy="57.2" rx="4.7" ry="3.8" transform="rotate(6 29.8 57.2)" fill={navy} />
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
    id: 'sitting-panda',
    name: 'Panda',
    about: 'Loves bamboo',
    eyes: sittingPandaEyes,
    travel: { x: 1, y: 0.9 },
    dilate: { x: 0.2, y: 0.2 },
    pivot: [32, 34],
    Art: SittingPandaArt,
    lively: true,
    glow: true,
  };
