import './life.css';
import { C, EyeClips, Eyes, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the whole bunny: a navy bunny sitting up, long upright ears with pink insides, big hind feet ----------
   Painted rather than flat, like the whole panda: soft light from the upper left on the navy fur, a paler blue
   belly, warm glowing marigold eyes with two sparkles, a puffy white muzzle with two little front teeth under a pink
   nose that wiggles, rosy cheeks, a tuft on the crown, soft pink inside its ears and on the pads of its big hind
   feet, a fluffy white cotton tail peeking out behind it, and a soft shadow under it. Its own gradients, so no av-fur.
   It sits facing us, front paws resting on its tummy and its hind feet before it, soles out. It breathes (av-breath)
   and sniffs now and then (av-nose, in its life.css). Parts only its life shows start hidden: legs to stand and dance
   on, up on its hind feet (av-stance, av-step); a pink pad on the paw it waves (av-palm); an open grin (av-grin) and
   notes to hum (av-notes); for a nap, eyes shut (av-shut), Zs (av-zzz), a bubble at its nose (av-bubble) and its body
   flopped down behind its head (av-nap), a hind foot stretched out behind, soles up, that twitches in a dream
   (av-dream), and its front paws under its chin (av-nap-front), while the sitting body (av-up) goes and its ears lie
   back along it (life.css); and the cross face of a habit left waiting: paws crossed over its chest (av-crossed, while
   its paws, av-arms, go), its eyes cut flat under heavy slanted brows (av-glare, in place of av-eyes and the glow
   about them, av-calm), a frown (av-frown), its ears laid back and a huff from its nose (bn-huff). The body above the
   legs is av-torso; the sitting haunches and feet are av-seat, and its left hind foot thumps (av-stomp).
   It gets about in hops (gait-hop, ../gaits/hop.css), seen side on: av-side, facing right, crouched on all fours,
   with its own head and face (av-side-head, wearing the face classes so its moods show side on), ears (av-side-ear),
   cotton tail (av-side-tail), front legs (av-leg-front) and hind legs whose long feet unfold at the heel in the air
   (av-leg-back, av-leg-back-low); the far legs are drawn behind it and darker. */

export const bunnyEyes: EyeSpec[] = [26.2, 37.8].map((cx) => ({
  cx,
  cy: 26.2,
  rx: 3.3,
  ry: 3.6,
  pupil: { rx: 1.9, ry: 2.15 },
  glint: { dx: 1.1, dy: -1.35, r: 0.95 },
  glint2: { dx: -1.05, dy: 1.3, r: 0.45 },
}));

// Side on, facing right: the one eye we see.
const sideEye: EyeSpec[] = [
  { cx: 45.8, cy: 31.4, rx: 2.6, ry: 3.1, pupil: { rx: 1.55, ry: 1.9 }, glint: { dx: 0.9, dy: -1.15, r: 0.8 }, glint2: { dx: -0.85, dy: 1.1, r: 0.38 } },
];

// The cross face: the eye cut flat under a lid slanting down to the nose, the pupil pressed up under it, and a heavy
// brow above; side on, the same for its one eye.
export const GLARE = {
  eye: 'M22.4 23.2L29.8 25.9C29.6 28.3 28.1 29.8 26.2 29.8C23.9 29.8 22.3 27.6 22.4 23.2Z',
  brow: 'M20.8 21.6C23.4 21.6 27.2 22.9 30.4 24.9',
  crease: 'M30.6 23.6C31.1 23.1 31.3 22.5 31.2 21.8',
  sideEye: 'M43.4 29.2L48.6 31C48.4 33.3 47.2 34.4 45.8 34.4C44.1 34.4 43.2 32.6 43.4 29.2Z',
  sideBrow: 'M42.4 27.2C44.4 27.4 46.8 28.3 49.2 29.8',
};

export const BUNNY = {
  light: '#ffffff',
  navyLight: '#3b4784',
  navy: C.fur,
  navyDeep: '#0f1329',
  farLight: '#28305a',
  farDeep: '#0b0e1f',
  bellyLight: '#b7c0ea',
  belly: '#7f8bc6',
  innerLight: '#ffd3db',
  inner: '#f6a3b4',
  innerDeep: '#e07c93',
  irisLight: '#ffe6a3',
  irisDeep: '#c27812',
  muzzleShade: '#dfe4f2',
  noseLight: '#ffb3c3',
  nose: '#f07d98',
  blush: '#ff86a6',
  pad: '#ffe0e7',
  padDeep: '#f09aaf',
  mouth: '#4a1a33',
  tongue: '#ff8ea4',
  tooth: '#c9cfdf',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

/** A fluffy white cotton tail, drawn about (0, 0); its gradient is in user space, so every puff shares one light. */
function Puff({ fill }: { fill: string }) {
  return (
    <>
      <circle cx="-1.6" cy="1.5" r="2.4" fill={fill} />
      <circle cx="1.7" cy="1.6" r="2.3" fill={fill} />
      <circle cx="0" cy="-0.4" r="3" fill={fill} />
      <circle cx="-1.5" cy="-1.9" r="1.9" fill={fill} />
      <circle cx="1.5" cy="-1.8" r="1.9" fill={fill} />
      <path d="M-0.9-1.4Q-0.2-2.1 0.8-1.9M-2.2 0.4Q-1.8-0.3-1-0.3" {...round} stroke={C.white} strokeWidth="0.5" opacity="0.9" />
    </>
  );
}

/** A big hind foot, sole out, from the front: a long navy foot with a pink heel pad and three toe beans. */
function SoleFoot({ cx, tilt, navy, pad }: { cx: number; tilt: number; navy: string; pad: string }) {
  const s = Math.sign(tilt);
  return (
    <>
      <ellipse cx={cx} cy="56" rx="4.7" ry="5.8" transform={`rotate(${tilt} ${cx} 56)`} fill={navy} />
      <ellipse cx={cx + s * -0.4} cy="57.4" rx="2.6" ry="3.1" transform={`rotate(${tilt} ${cx} 56)`} fill={pad} />
      {[-1, 0, 1].map((t) => (
        <circle key={t} cx={cx + s * 1.8 + t * 2.05} cy={52.6 + t * s * 0.66} r="0.95" fill={pad} />
      ))}
    </>
  );
}

function BunnyArt({ uid }: { uid: string }) {
  const p = BUNNY;
  const id = (name: string) => `${uid}-bn-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const fur = url('fur');
  const leg = url('leg');
  const far = url('far');
  const pad = url('pad');
  const tail = url('tail');
  const muzzle = url('muzzle');
  return (
    <>
      <EyeClips uid={uid} eyes={bunnyEyes} />
      <EyeClips uid={`${uid}-side`} eyes={sideEye} />
      <defs>
        <radialGradient id={id('fur')} cx="0.34" cy="0.24" r="0.95">
          <stop offset="0" stopColor={p.navyLight} />
          <stop offset="0.52" stopColor={p.navy} />
          <stop offset="1" stopColor={p.navyDeep} />
        </radialGradient>
        <linearGradient id={id('leg')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.navyLight} />
          <stop offset="0.45" stopColor={p.navy} />
          <stop offset="1" stopColor={p.navyDeep} />
        </linearGradient>
        <linearGradient id={id('foot')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.navyLight} />
          <stop offset="0.55" stopColor={p.navy} />
          <stop offset="1" stopColor={p.navyDeep} />
        </linearGradient>
        <linearGradient id={id('far')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.farLight} />
          <stop offset="1" stopColor={p.farDeep} />
        </linearGradient>
        <radialGradient id={id('belly')} cx="0.42" cy="0.36" r="0.62">
          <stop offset="0" stopColor={p.bellyLight} stopOpacity="0.95" />
          <stop offset="0.55" stopColor={p.belly} stopOpacity="0.7" />
          <stop offset="1" stopColor={p.belly} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('inner')} cx="0.45" cy="0.4" r="0.7">
          <stop offset="0" stopColor={p.innerLight} />
          <stop offset="0.55" stopColor={p.inner} />
          <stop offset="1" stopColor={p.innerDeep} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.irisLight} />
          <stop offset="0.5" stopColor={C.marigold} />
          <stop offset="1" stopColor={p.irisDeep} />
        </radialGradient>
        {/* A warm glow about each eye, as if lit from within. */}
        <radialGradient id={id('glow')}>
          <stop offset="0.66" stopColor={C.marigold} stopOpacity="0.4" />
          <stop offset="1" stopColor={C.marigold} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('muzzle')} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.6" stopColor={p.light} />
          <stop offset="1" stopColor={p.muzzleShade} />
        </radialGradient>
        <radialGradient id={id('nose')} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.noseLight} />
          <stop offset="1" stopColor={p.nose} />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={p.blush} />
          <stop offset="1" stopColor={p.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('pad')} cx="0.42" cy="0.35" r="0.75">
          <stop offset="0" stopColor={p.pad} />
          <stop offset="1" stopColor={p.padDeep} />
        </radialGradient>
        <radialGradient id={id('tail')} gradientUnits="userSpaceOnUse" cx="-1.2" cy="-1.6" r="5">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.6" stopColor={p.light} />
          <stop offset="1" stopColor={p.muzzleShade} />
        </radialGradient>
        {[0, 1].map((i) => (
          <clipPath id={id(`glare-${i}`)} key={i}>
            <path d={i ? mirror(GLARE.eye) : GLARE.eye} />
          </clipPath>
        ))}
        <clipPath id={id('glare-side')}>
          <path d={GLARE.sideEye} />
        </clipPath>
        <clipPath id={id('side-body')}>
          <path d={SIDE_BODY} />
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
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="16" ry="2.2" fill={url('shadow')} />
      <g className="av-body">
        {/* Up on its hind feet, to dance: thighs under the body and long feet pointing out at us. */}
        <g className="av-stance" opacity="0">
          {[0, 1].map((i) => {
            const x = i ? 34.4 : 21.6;
            const f = i ? 39 : 25;
            return (
              <g className={`av-step av-step-${i ? 'right' : 'left'}`} key={i}>
                <path d={`M${x} 45.6h8v10.8c0 1.3-.5 2.3-1.4 2.9h-5.2c-.9-.6-1.4-1.6-1.4-2.9Z`} fill={leg} />
                <ellipse cx={f} cy="59.6" rx="5.4" ry="2.7" fill={leg} />
                <path d={`M${f - 4} 61.1q4 1.4 8 0`} {...round} stroke={p.padDeep} strokeWidth="0.85" />
                <path d={`M${f - 2.2} 60.9v-1M${f} 61.2v-1.1M${f + 2.2} 60.9v-1`} {...round} stroke={p.navyLight} strokeWidth="0.5" opacity="0.8" />
              </g>
            );
          })}
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              {/* The cotton tail peeks out behind, low on its right. */}
              <g transform="translate(47.2 54.2)">
                <g className="av-tail">
                  <Puff fill={tail} />
                </g>
              </g>
              <path d="M32 34.2C23.4 34.2 17.4 42.2 17.4 50.6C17.4 57.4 23 61.2 32 61.2S46.6 57.4 46.6 50.6C46.6 42.2 40.6 34.2 32 34.2Z" fill={fur} />
              <ellipse cx="32" cy="50.2" rx="8.8" ry="10" fill={url('belly')} />
              <g className="av-seat">
                {/* Its haunches, round at its sides, and its big hind feet before them, soles out. */}
                <path d="M18.6 46.2C16.8 50.4 17.4 55.4 20.6 58" {...round} stroke={p.navyDeep} strokeWidth="0.8" opacity="0.5" />
                <path d="M45.4 46.2C47.2 50.4 46.6 55.4 43.4 58" {...round} stroke={p.navyDeep} strokeWidth="0.8" opacity="0.5" />
                <g className="av-stomp">
                  <SoleFoot cx={20.4} tilt={-16} navy={fur} pad={pad} />
                </g>
                <g className="bn-foot-right">
                  <SoleFoot cx={43.6} tilt={16} navy={fur} pad={pad} />
                </g>
              </g>
              <g className="av-arms">
                <g className="av-arm-left">
                  <ellipse cx="24.4" cy="43.8" rx="2.9" ry="5.6" transform="rotate(-24 24.4 43.8)" fill={fur} />
                  <path d="M25.4 48.6v-.9M27 48.2l-.3-.9" {...round} stroke={p.navyDeep} strokeWidth="0.5" opacity="0.8" />
                  <g className="av-palm" opacity="0">
                    <ellipse cx="25.9" cy="47" rx="1.6" ry="1.35" transform="rotate(-24 25.9 47)" fill={pad} />
                    <path d="M24.6 48.8h.01M26.1 49.1h.01M27.5 48.4h.01" {...round} stroke={p.padDeep} strokeWidth="0.95" />
                  </g>
                </g>
                <g className="av-arm-right">
                  <ellipse cx="39.6" cy="43.8" rx="2.9" ry="5.6" transform="rotate(24 39.6 43.8)" fill={fur} />
                  <path d="M38.6 48.6v-.9M37 48.2l.3-.9" {...round} stroke={p.navyDeep} strokeWidth="0.5" opacity="0.8" />
                </g>
              </g>
              {/* Cross: its little front paws crossed over its chest, the right one on top. */}
              <g className="av-crossed" opacity="0">
                <rect x="21.4" y="39.6" width="15.6" height="5.4" rx="2.7" transform="rotate(16 29.2 42.3)" fill={fur} />
                <rect x="27" y="40" width="15.6" height="5.4" rx="2.7" transform="rotate(-16 34.8 42.7)" fill={fur} />
                <path d="M28.2 41.4C27.4 42.6 27.4 44.2 28.4 45.4" {...round} stroke={p.navyDeep} strokeWidth="0.7" opacity="0.8" />
                <path d="M41.2 40.4l-.2.9M39.8 41.2l-.1.9" {...round} stroke={p.navyLight} strokeWidth="0.45" />
              </g>
            </g>
            {/* Napping, flopped down on its tummy: its body lying behind its head, which rests on its paws, the cotton
                tail up on its rump and a hind foot stretched out behind with its pink sole up. */}
            <g className="av-nap" opacity="0">
              <g transform="translate(55.6 43.6)">
                <g className="bn-nap-tail">
                  <Puff fill={tail} />
                </g>
              </g>
              <path d="M22 60.8H53.4C57 60.8 59.4 58 59.4 53.6C59.4 45.6 54 40 46.8 40C40.6 40 34.6 42.2 29.6 45.2C24.6 48.2 20.6 51.8 20.2 56C20 58.6 20.6 60.8 22 60.8Z" fill={fur} />
              <path d="M26.4 60.6C32 58.6 42 58 50 59C52.6 59.4 54.6 60 55.6 60.6Z" fill={url('belly')} opacity="0.7" />
              <path d="M43.4 47.6C46 45.4 50.4 45.4 53 48.2" {...round} stroke={p.navyLight} strokeWidth="0.7" opacity="0.7" />
              <g className="av-dream">
                <ellipse cx="53.4" cy="56.2" rx="3.8" ry="6.2" transform="rotate(62 53.4 56.2)" fill={fur} />
                <ellipse cx="54.4" cy="55.8" rx="2" ry="3.4" transform="rotate(62 54.4 55.8)" fill={pad} />
                <circle cx="57.9" cy="53.7" r="0.85" fill={pad} />
                <circle cx="58.5" cy="55.6" r="0.85" fill={pad} />
                <circle cx="58.4" cy="57.5" r="0.85" fill={pad} />
              </g>
            </g>
            <g className="av-head">
              <g className="av-ear av-ear-left">
                <ellipse cx="24.2" cy="11.6" rx="4" ry="9.4" transform="rotate(-12 24.2 11.6)" fill={fur} />
                <ellipse cx="24.5" cy="12.4" rx="2.1" ry="6.9" transform="rotate(-12 24.5 12.4)" fill={url('inner')} />
              </g>
              <g className="av-ear av-ear-right">
                <ellipse cx="39.8" cy="11.6" rx="4" ry="9.4" transform="rotate(12 39.8 11.6)" fill={fur} />
                <ellipse cx="39.5" cy="12.4" rx="2.1" ry="6.9" transform="rotate(12 39.5 12.4)" fill={url('inner')} />
              </g>
              <path d="M32 14.6C40.4 14.6 46.4 19.8 46.4 26.6C46.4 33.6 40.2 38.6 32 38.6S17.6 33.6 17.6 26.6C17.6 19.8 23.6 14.6 32 14.6Z" fill={fur} />
              <path d="M30.2 15.2C29.8 13.2 31.2 11.6 33.4 11.6 32.4 12.4 32 13.6 32.4 15.1Z" fill={p.navyLight} />
              <g className="av-face">
                <g className="av-calm">
                  {bunnyEyes.map((e) => (
                    <ellipse key={e.cx} cx={e.cx} cy={e.cy} rx="4.6" ry="4.9" fill={url('glow')} />
                  ))}
                </g>
                <Eyes uid={uid} eyes={bunnyEyes} iris={url('iris')} />
                <path className="av-happy" d="M23.2 27.2Q26.2 23.4 29.2 27.2M34.8 27.2Q37.8 23.4 40.8 27.2" {...round} stroke={C.marigold} strokeWidth="1.7" />
                <path className="av-shut" opacity="0" d="M23 26.2Q26.2 29.2 29.4 26.2M34.6 26.2Q37.8 29.2 41 26.2" {...round} stroke={C.smoke} strokeWidth="1.4" />
                <g className="av-glare" opacity="0">
                  {[26.2, 37.8].map((cx, i) => (
                    <g className="av-eye" key={i}>
                      <path d={i ? mirror(GLARE.eye) : GLARE.eye} fill={url('iris')} />
                      <g clipPath={url(`glare-${i}`)}>
                        <g className={i ? 'av-look-right' : 'av-look-left'}>
                          <circle cx={cx} cy="26.4" r="2" fill={C.ink} />
                        </g>
                      </g>
                      <circle cx={cx + (i ? -1.2 : 1.2)} cy="27.6" r="0.55" fill={p.light} />
                    </g>
                  ))}
                  <path d={`${GLARE.brow}${mirror(GLARE.brow)}`} {...round} stroke={p.navyDeep} strokeWidth="2.2" />
                  <path d={`${GLARE.crease}${mirror(GLARE.crease)}`} {...round} stroke={p.navyLight} strokeWidth="0.55" />
                </g>
                <g className="av-blush">
                  <ellipse cx="21.4" cy="31.4" rx="2.9" ry="1.85" fill={url('blush')} opacity="0.62" />
                  <ellipse cx="42.6" cy="31.4" rx="2.9" ry="1.85" fill={url('blush')} opacity="0.62" />
                </g>
                {/* Under the muzzle: its two front teeth, or an open grin, or (cross) nothing at all. */}
                <g className="av-smile">
                  <path d="M30.7 34.4h2.6v1.6c0 .5-.4.9-.9.9h-.8c-.5 0-.9-.4-.9-.9Z" fill={p.light} />
                  <path d="M32 34.8v2" stroke={p.tooth} strokeWidth="0.45" />
                </g>
                <g className="av-grin" opacity="0">
                  <path d="M29.3 34h5.4c0 2.6-1.2 4.2-2.7 4.2s-2.7-1.6-2.7-4.2Z" fill={p.mouth} />
                  <path d="M30.7 34h2.6v1.5c0 .3-.2.5-.5.5h-1.6c-.3 0-.5-.2-.5-.5Z" fill={p.light} />
                  <path d="M30.4 37.4c.4-.7 1-1 1.6-1s1.2.3 1.6 1c-.4.5-1 .8-1.6.8s-1.2-.3-1.6-.8Z" fill={p.tongue} />
                </g>
                <ellipse cx="29.3" cy="32.4" rx="3.4" ry="2.6" fill={muzzle} />
                <ellipse cx="34.7" cy="32.4" rx="3.4" ry="2.6" fill={muzzle} />
                <path d="M32 32.1v1.2" {...round} stroke={C.steel} strokeWidth="0.6" />
                <path className="av-smile" d="M32 33.2c-.5.9-1.5 1.2-2.3.7M32 33.2c.5.9 1.5 1.2 2.3.7" {...round} stroke={C.steel} strokeWidth="0.6" />
                <path className="av-frown" opacity="0" d="M29.7 34.4Q32 32.8 34.3 34.4" {...round} stroke={p.navy} strokeWidth="0.85" />
                <path className="av-nose" d="M30.5 29.2h3c.75 0 1.1.85.6 1.4l-1.5 1.35c-.35.3-.85.3-1.2 0l-1.5-1.35c-.5-.55-.15-1.4.6-1.4Z" fill={url('nose')} />
                <ellipse cx="31.3" cy="29.85" rx="0.8" ry="0.38" fill={p.light} opacity="0.7" />
                {/* Cross: a huff of breath from its nose, a little puff each side. */}
                <g className="bn-huff" opacity="0">
                  <path d="M26.6 33.6c-.9-.3-1.7.4-1.5 1.2-.8.2-1 1.2-.3 1.6.4.3 1 .2 1.3-.1.4.5 1.2.4 1.5-.1.5-.8-.1-1.8-1-2.6Z" fill={p.light} opacity="0.9" />
                  <path d="M37.4 33.6c.9-.3 1.7.4 1.5 1.2.8.2 1 1.2.3 1.6-.4.3-1 .2-1.3-.1-.4.5-1.2.4-1.5-.1-.5-.8.1-1.8 1-2.6Z" fill={p.light} opacity="0.9" />
                </g>
                {/* Napping: a little bubble from its nose, growing as it breathes out. */}
                <g className="av-bubble" opacity="0">
                  <circle cx="36.6" cy="30.4" r="2.5" fill={url('bubble')} stroke={p.bubbleRim} strokeWidth="0.4" />
                  <path d="M35.3 29.2Q35.8 28.4 36.7 28.3" {...round} stroke={p.light} strokeWidth="0.55" />
                </g>
              </g>
            </g>
            {/* Napping: its front paws under its chin. */}
            <g className="av-nap-front" opacity="0">
              <ellipse cx="16.4" cy="58.9" rx="3.7" ry="2.5" transform="rotate(-4 16.4 58.9)" fill={fur} />
              <ellipse cx="25.4" cy="59.2" rx="3.7" ry="2.5" transform="rotate(4 25.4 59.2)" fill={fur} />
              <path d="M13.6 57.4Q16 56 18.8 57M22.8 57.2Q25.4 56.2 28 57.6" {...round} stroke={p.navyLight} strokeWidth="0.55" opacity="0.9" />
              <path d="M15.2 60.6v-.9M17.2 60.7v-.9M24.4 60.8v-.9M26.4 60.7v-.9" {...round} stroke={p.navyDeep} strokeWidth="0.5" opacity="0.8" />
            </g>
            <g className="av-zzz" opacity="0">
              <path d="M34.4 31.4h2.4l-2.4 2.8h2.4" {...round} stroke={C.steel} strokeWidth="1.5" />
              <path d="M38.4 25.8h3l-3 3.4h3" {...round} stroke={C.steel} strokeWidth="1.7" />
              <path d="M42.8 19.4h3.6l-3.6 4h3.6" {...round} stroke={C.steel} strokeWidth="1.9" />
            </g>
            <g className="av-notes" opacity="0">
              <g>
                <ellipse cx="51.6" cy="16.4" rx="1.5" ry="1.1" transform="rotate(-22 51.6 16.4)" fill={C.marigold} />
                <path d="M52.9 15.9V10.8q1.7.5 2.3 2.3" {...round} stroke={C.marigold} strokeWidth="0.9" />
              </g>
              <g>
                <ellipse cx="56.6" cy="10.6" rx="1.3" ry="0.95" transform="rotate(-22 56.6 10.6)" fill={C.marigold} />
                <path d="M57.7 10.2V5.8q1.5.4 2 2" {...round} stroke={C.marigold} strokeWidth="0.8" />
              </g>
            </g>
          </g>
        </g>
        {/* Side on, facing right, crouched on all fours to hop (../gaits/hop.css): the far legs behind and darker. */}
        <g className="av-side" opacity="0">
          <g className="av-side-tail">
            <g transform="translate(15.8 46.6)">
              <Puff fill={tail} />
            </g>
          </g>
          <g className="av-leg-back av-far">
            <g className="av-leg-back-low">
              <path d={SIDE_FOOT} transform="translate(2.2 -0.4)" fill={far} />
            </g>
          </g>
          <g className="av-leg-front av-far">
            <path d={SIDE_FORELEG} transform="translate(-2.2 -0.3)" fill={far} />
          </g>
          <path d={SIDE_BODY} fill={fur} />
          <g clipPath={url('side-body')}>
            <ellipse cx="34.6" cy="59.4" rx="10.6" ry="5" fill={url('belly')} />
          </g>
          <g className="av-leg-back">
            <g className="av-leg-back-low">
              <path d={SIDE_FOOT} fill={url('foot')} />
              <ellipse cx="17.8" cy="60.95" rx="1.9" ry="0.55" fill={pad} />
              <ellipse cx="29.4" cy="60.9" rx="1.5" ry="0.55" fill={pad} />
              <path d="M16 57.4C18.4 56.6 22.4 57.2 25.6 57.8" {...round} stroke={p.navyLight} strokeWidth="0.55" opacity="0.8" />
            </g>
            <ellipse cx="23.4" cy="51" rx="7.6" ry="8.2" transform="rotate(-8 23.4 51)" fill={fur} />
            <path d="M17.4 46.6C19.6 43.6 23.6 42.8 27 44.2" {...round} stroke={p.navyLight} strokeWidth="0.6" opacity="0.7" />
          </g>
          <g className="av-side-head">
            <g className="av-side-ear bn-ear-far">
              <ellipse cx="41.6" cy="17.6" rx="3.3" ry="9.2" transform="rotate(-6 41.6 17.6)" fill={far} />
            </g>
            <g className="av-side-ear bn-ear-near">
              <ellipse cx="37.6" cy="17.4" rx="3.6" ry="9.6" transform="rotate(-18 37.6 17.4)" fill={fur} />
              <ellipse cx="38.2" cy="18" rx="1.7" ry="7" transform="rotate(-18 38.2 18)" fill={url('inner')} />
            </g>
            <path d="M37.4 26.6C42.2 24.4 48.8 25.6 51.6 30.2C53.6 33.4 53.8 37.6 51 40.2C48.4 42.6 44 43 40.4 41.8C36.4 40.4 34 36.8 34 33C34 30.2 35.2 27.8 37.4 26.6Z" fill={fur} />
            <g className="av-calm">
              <ellipse cx={sideEye[0].cx} cy={sideEye[0].cy} rx="3.7" ry="4.2" fill={url('glow')} />
            </g>
            <Eyes uid={`${uid}-side`} eyes={sideEye} iris={url('iris')} />
            <path className="av-happy" d="M43.4 32.2Q45.8 28.8 48.2 32.2" {...round} stroke={C.marigold} strokeWidth="1.5" />
            <path className="av-shut" opacity="0" d="M43.4 31.4Q45.8 34 48.2 31.4" {...round} stroke={C.smoke} strokeWidth="1.3" />
            <g className="av-glare" opacity="0">
              <g className="av-eye">
                <path d={GLARE.sideEye} fill={url('iris')} />
                <g clipPath={url('glare-side')}>
                  <g className="av-look-left">
                    <circle cx="46.4" cy="31.6" r="1.7" fill={C.ink} />
                  </g>
                </g>
              </g>
              <path d={GLARE.sideBrow} {...round} stroke={p.navyDeep} strokeWidth="2" />
            </g>
            <g className="av-blush">
              <ellipse cx="45.2" cy="37.4" rx="2.4" ry="1.5" fill={url('blush')} opacity="0.62" />
            </g>
            <g className="av-smile">
              <path d="M50.7 39.2h1.8v1.3c0 .4-.3.6-.6.6h-.6c-.3 0-.6-.2-.6-.6Z" fill={p.light} />
            </g>
            <g className="av-grin" opacity="0">
              <path d="M48.8 39.2h4.2c-.2 2-1 3.2-2.1 3.2s-2-1.2-2.1-3.2Z" fill={p.mouth} />
              <path d="M50.8 39.2h1.8v1.1c0 .3-.2.4-.4.4h-1c-.2 0-.4-.1-.4-.4Z" fill={p.light} />
              <path d="M49.6 41.6c.4-.5.8-.7 1.3-.7s.9.2 1.2.6c-.3.4-.7.6-1.2.6s-1-.2-1.3-.5Z" fill={p.tongue} />
            </g>
            <ellipse cx="50" cy="37.4" rx="3.2" ry="2.5" fill={muzzle} />
            <path className="av-smile" d="M52.6 38.4c-.6 1-1.8 1.4-3 1" {...round} stroke={C.steel} strokeWidth="0.6" />
            <path className="av-frown" opacity="0" d="M49 39.6Q50.6 38.2 52.4 39.2" {...round} stroke={p.navy} strokeWidth="0.8" />
            <path className="av-nose" d="M52.2 33.6c.9-.3 1.8.1 1.9.9.1.7-.3 1.4-1 1.7-.6.2-1.3 0-1.5-.6-.3-.7-.2-1.7.6-2Z" fill={url('nose')} />
          </g>
          <g className="av-leg-front">
            <path d={SIDE_FORELEG} fill={leg} />
            <path d="M43.4 60.9v-.8M44.8 60.7v-.8" {...round} stroke={p.navyDeep} strokeWidth="0.45" />
          </g>
          <g className="av-zzz" opacity="0">
            <path d="M49.4 20.6h2.4l-2.4 2.8h2.4" {...round} stroke={C.steel} strokeWidth="1.5" />
            <path d="M53 15.2h3l-3 3.4h3" {...round} stroke={C.steel} strokeWidth="1.7" />
            <path d="M56.8 9h3.6l-3.6 4h3.6" {...round} stroke={C.steel} strokeWidth="1.9" />
          </g>
        </g>
      </g>
    </>
  );
}

// Side on: its round body, rump at the left, chest at the right; a long hind foot, thick at the heel; a foreleg with
// its paw forward.
const SIDE_FOOT = 'M15.4 56.4C17.8 55.6 22.2 56.4 26 57C29 57.4 31.4 58.2 31.6 59.8C31.8 61 30.8 61.6 29.6 61.6H16.8C15.2 61.6 14.2 60.4 14.2 58.8C14.2 57.7 14.6 56.8 15.4 56.4Z';
const SIDE_FORELEG = 'M38.4 47.6C38.4 45.4 42.8 45.2 43.2 47.8L43.6 57.6C44.6 58 45.6 58.8 45.6 60.2C45.6 61.2 44.8 61.6 43.6 61.6H40.6C39.6 61.6 39.1 60.9 39.1 60L38.6 51.6C38.5 50.2 38.4 48.8 38.4 47.6Z';
const SIDE_BODY = 'M15.6 51.6C15.6 43.4 22.4 37.4 30.6 37.4C38.2 37.4 44 42 44.8 48.6C45.4 54.2 42.6 59.2 37.4 60.4C35.6 60.8 33 61 30 61H23C18.6 61 15.6 57 15.6 51.6Z';

export const companion: Avatar = {
  id: 'bunny',
  name: 'Bunny',
  about: 'Long ears',
  eyes: bunnyEyes,
  travel: { x: 1.1, y: 1 },
  dilate: { x: 0.2, y: 0.2 },
  pivot: [32, 37],
  Art: BunnyArt,
  lively: true,
  gait: 'hop',
  glow: true,
};
