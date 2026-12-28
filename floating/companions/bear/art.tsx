import './life.css';
import { C, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the Bear: a chubby brown bear cub, whole, sitting up and facing us ("Big hugs") ----------
   Painted rather than flat, like the whole panda (his cousin) and Mewby: warm brown fur lit softly from the upper left,
   a darker edge away from it and a warm rim of light on the shaded side (so he holds his shape on a dark desktop), round
   ears with tan insides, a big tan muzzle with a dark glossy nose, rosy cheeks, the little brow on his forehead, warm
   marigold eyes that glow, with two sparkles, a paler tummy, big soft paws with tan pads (four toes and a wide pad, a
   bear's), and a stub tail. His own gradients, so no av-fur. Under a filed note a little heart floats up (av-love).
   His life in the bubble (Cat.tsx, ../life.css, ../gaits/quadruped.css, ./life.css): he breathes (av-breath). The
   sitting body is in two layers: av-up behind the head (body, tummy, and his feet, av-seat, soles to us, the left one
   stamping, av-stomp) and av-up before it (his arms, av-arms, so a raised paw shows in front of his cheek: av-arm-left
   waves and av-arm-right with it to cheer, both open wide for a hug as he stretches awake and for the dance's ta-da, the
   tan pads av-palm and av-palm-right showing). Parts only the life shows start hidden: hind legs to dance on
   (av-stance, av-step); for a nap, curled up on his side (av-nap behind his head, which settles onto his paws: his
   back, tummy, stub tail and a hind foot, sole to us, that twitches in a dream, av-dream; before it, av-nap-front, his
   front paws tucked under his chin), eyes shut (av-shut), Zs (av-zzz) and a bubble at his nose (av-bubble); an open
   grin (av-grin), notes to hum (av-notes); and a bear's cross: arms folded over his tummy (av-crossed), heavy brows
   over narrowed eyes (av-glare), a big sulky pout (av-frown), ears laid back.
   Standing and strolling he turns side on, on four legs (av-side, ../gaits/quadruped.css), and ambles: a heavy,
   rolling walk, each leg in turn, his haunch and shoulder swinging with the legs and his shoulder hump rolling
   (br-hump), his feet set down flat (br-foot), head low and swinging (./life.css). His head is turned three quarters
   to us wearing the same face (av-side-head), a stub tail (av-side-tail), and four thick legs, near and far, front and
   back (av-leg-fn, av-leg-ff, av-leg-bn, av-leg-bf), all riding on av-side-bob. */

export const bearEyes: EyeSpec[] = [24.4, 39.6].map((cx) => ({
  cx,
  cy: 20.8,
  rx: 3.2,
  ry: 3.4,
  pupil: { rx: 1.85, ry: 2.05 },
  glint: { dx: 1.1, dy: -1.3, r: 0.9 },
  glint2: { dx: -1.05, dy: 1.25, r: 0.45 },
}));

export const BEAR = {
  light: '#ffffff',
  furLight: '#c99468',
  fur: C.bear,
  furDeep: '#6a432e',
  furDark: '#432819',
  tuft: '#87593e',
  tuftDeep: '#6f4630',
  farLight: '#82543a',
  farDeep: '#432a1c',
  tanLight: '#fdebd6',
  tan: C.bearLight,
  tanDeep: '#cc9a73',
  earLight: '#f3d3b2',
  earDeep: '#c9926b',
  padLight: '#f8dcc2',
  pad: '#eec3a0',
  padDeep: '#cf9470',
  noseLight: '#7a5444',
  nose: '#2e1d17',
  noseDeep: '#140b08',
  irisLight: '#ffe6a3',
  irisDeep: '#c27812',
  eyeRim: '#3a2216',
  blush: '#ff8a7a',
  line: '#3a2216',
  mouth: '#3a1a16',
  tongue: '#ff8b8b',
  pout: '#5c2620',
  poutLight: '#b0544b',
  brow: '#2f1a10',
  browRim: '#7a5038',
  rim: '#f6c497',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

// The head, drawn facing us. Side on, the same head is drawn smaller and turned three quarters toward the way he
// walks: each feature slides right (and the far ones narrow), so the face and its moods are the same bear's.
const HEAD =
  'M32 7.8C41.9 7.8 49.4 13.8 49.4 22C49.4 26.8 47.4 30.4 44.2 32.8C41 35.1 36.6 36 32 36C27.4 36 23 35.1 19.8 32.8C16.6 30.4 14.6 26.8 14.6 22C14.6 13.8 22.1 7.8 32 7.8Z';
// A little fluff at each cheek.
const TUFT = 'M15.4 26C15 27.4 14.4 28.3 13.5 29C14.6 29.3 15.5 29.2 16.2 28.9C16 29.8 16 30.6 16.2 31.2C17.2 30.7 18 29.9 18.4 28.8Z';
const HEAD_SHADE = 'M18.2 31.2C21.6 34.4 26.4 36 32 36C37.6 36 42.4 34.4 45.8 31.2C42.2 33.4 37.6 34.4 32 34.4C26.4 34.4 21.8 33.4 18.2 31.2Z';
const BROW = 'M29.4 13.6Q32 12.2 34.6 13.6';
const HAPPY = 'M21.4 21.8Q24.4 18.2 27.4 21.8';
const SHUT = 'M21.2 21Q24.4 24.2 27.6 21';
// Cross: the eye cut flat by a lid slanting down to the nose, a heavy brow pressing on it.
const GLARE_EYE = 'M20.4 19.2L28.6 21.8C28.4 23.8 26.7 25.2 24.6 25.2C22 25.2 20.3 22.9 20.4 19.2Z';
const GLARE_BROW = 'M18.4 17C22.6 16.4 27 18.2 30.4 20.8C30.8 21.8 30.1 22.6 29.1 22.3C25.9 21.2 22.6 20.1 19.3 19.5C18.1 19.2 17.7 17.6 18.4 17Z';
const GLARE_RIM = 'M18.6 16.9C22.6 16.4 27 18.2 30.4 20.8';

/** A transform that slides a feature dx to the right, narrowing it about x = cx when s < 1. */
const slide = (dx: number, cx = 0, s = 1) =>
  s === 1 ? (dx ? `translate(${dx} 0)` : undefined) : `translate(${cx + dx} 0) scale(${s} 1) translate(${-cx} 0)`;

const FRONT = { earL: 0, earR: 0, eyeL: 0, eyeR: 0, far: 1, mid: 0, snout: 1, blushL: 0, blushR: 0, brow: 0 };
const TURNED = { earL: 3.4, earR: 1.2, eyeL: 3.6, eyeR: 2.8, far: 0.8, mid: 6.2, snout: 0.94, blushL: 3.4, blushR: 1.4, brow: 3.8 };

/** His eyes, as kit's Eyes draws them, with a warm glow around each, a fine dark rim and the top shaded under the lid. */
function BearEyes({ uid, k, eyes, url }: { uid: string; k: string; eyes: EyeSpec[]; url: (n: string) => string }) {
  const clip = (i: number) => `${uid}-br-${k}-eye-${i}`;
  return (
    <>
      <defs>
        {eyes.map((e, i) => (
          <clipPath id={clip(i)} key={i}>
            <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} />
          </clipPath>
        ))}
      </defs>
      <g className="av-eyes">
        {eyes.map((e, i) => {
          const s = e.rx / 3.2;
          return (
            <g className="av-eye" key={i}>
              <ellipse cx={e.cx} cy={e.cy} rx={e.rx + 1.4} ry={e.ry + 1.3} fill={url('halo')} />
              <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={url('iris')} stroke={BEAR.eyeRim} strokeWidth="0.5" />
              <g clipPath={`url(#${clip(i)})`}>
                <g className={i ? 'av-look-right' : 'av-look-left'}>
                  <ellipse className="av-pupil" cx={e.cx} cy={e.cy} rx={e.pupil!.rx} ry={e.pupil!.ry} fill={C.ink} />
                </g>
                <ellipse cx={e.cx} cy={e.cy - e.ry * 1.05} rx={e.rx * 1.2} ry={e.ry * 0.6} fill={BEAR.furDark} opacity="0.3" />
              </g>
              <circle cx={e.cx + e.glint.dx * s} cy={e.cy + e.glint.dy} r={e.glint.r} fill={C.white} />
              {e.glint2 && <circle cx={e.cx + e.glint2.dx * s} cy={e.cy + e.glint2.dy} r={e.glint2.r} fill={C.white} opacity="0.85" />}
            </g>
          );
        })}
      </g>
    </>
  );
}

/** The head with its ears and face; `turned` draws it three quarters toward the right, for the side-on figure. */
function BearHead({ uid, k, url, turned }: { uid: string; k: string; url: (n: string) => string; turned?: boolean }) {
  const b = BEAR;
  const t = turned ? TURNED : FRONT;
  const eyes = bearEyes.map((e, i) =>
    i
      ? { ...e, cx: e.cx + t.eyeR, rx: e.rx * t.far, pupil: { rx: e.pupil!.rx * t.far, ry: e.pupil!.ry } }
      : { ...e, cx: e.cx + t.eyeL },
  );
  const left = slide(t.eyeL);
  const right = slide(t.eyeR, 39.6, t.far);
  const mid = slide(t.mid, 32, t.snout);
  const fur = url('head');
  return (
    <>
      <defs>
        <clipPath id={`${uid}-br-${k}-head`}>
          <path d={HEAD} />
        </clipPath>
        {[0, 1].map((i) => (
          <clipPath id={`${uid}-br-${k}-glare-${i}`} key={i}>
            <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} />
          </clipPath>
        ))}
      </defs>
      <g transform={slide(t.earL)}>
        <g className="av-ear av-ear-left">
          <circle cx="17.4" cy="11.8" r="5.6" fill={url('ear')} />
          <circle cx="17.9" cy="12.5" r="3.1" fill={url('ear-in')} />
        </g>
      </g>
      <g transform={slide(t.earR, 46.6, t.far)}>
        <g className="av-ear av-ear-right">
          <circle cx="46.6" cy="11.8" r="5.6" fill={url('ear')} />
          <circle cx="46.1" cy="12.5" r="3.1" fill={url('ear-in')} />
        </g>
      </g>
      <path d={TUFT} transform={slide(t.blushL)} fill={b.tuft} />
      {!turned && <path d={mirror(TUFT)} fill={b.tuftDeep} />}
      <path d={HEAD} fill={fur} />
      <path d={HEAD_SHADE} fill={b.furDeep} opacity="0.45" />
      <path d={HEAD} fill="none" stroke={url('rim')} strokeWidth="1.8" clipPath={`url(#${uid}-br-${k}-head)`} />
      <ellipse cx="24.4" cy="13.6" rx="6.4" ry="3" transform="rotate(-18 24.4 13.6)" fill={url('sheen')} />
      <path className="av-back" d={BROW} transform={slide(t.brow)} {...round} stroke={b.furDeep} strokeWidth="1.2" opacity="0.85" />
      <g className="av-face">
        <g transform={mid}>
          <ellipse cx="32" cy="28.8" rx="7.2" ry="5.4" fill={url('muzzle')} />
          <ellipse cx="32" cy="33" rx="5.4" ry="1.6" fill={b.tanDeep} opacity="0.35" />
        </g>
        <BearEyes uid={uid} k={k} eyes={eyes} url={url} />
        <path className="av-happy" d={HAPPY} transform={left} {...round} stroke={b.line} strokeWidth="1.7" />
        <path className="av-happy" d={mirror(HAPPY)} transform={right} {...round} stroke={b.line} strokeWidth="1.7" />
        <path className="av-shut" opacity="0" d={SHUT} transform={left} {...round} stroke={b.line} strokeWidth="1.4" />
        <path className="av-shut" opacity="0" d={mirror(SHUT)} transform={right} {...round} stroke={b.line} strokeWidth="1.4" />
        <g className="av-glare" opacity="0">
          {[0, 1].map((i) => (
            <g key={i} transform={i ? right : left}>
              <g className="av-eye">
                <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} fill={url('iris')} stroke={b.eyeRim} strokeWidth="0.5" />
                <g clipPath={`url(#${uid}-br-${k}-glare-${i})`}>
                  <g className={i ? 'av-look-right' : 'av-look-left'}>
                    <ellipse cx={i ? 39.2 : 24.8} cy="22.6" rx="1.5" ry="1.8" fill={C.ink} />
                  </g>
                </g>
                <circle cx={i ? 38.4 : 25.6} cy="23.2" r="0.5" fill={C.white} />
              </g>
              <path d={i ? mirror(GLARE_BROW) : GLARE_BROW} fill={b.brow} />
              <path d={i ? mirror(GLARE_RIM) : GLARE_RIM} {...round} stroke={b.browRim} strokeWidth="0.5" />
            </g>
          ))}
        </g>
        <g className="av-blush">
          <g transform={slide(t.blushL)}>
            <ellipse cx="19.4" cy="28" rx="3" ry="1.9" fill={url('blush')} opacity="0.62" />
          </g>
          <g transform={slide(t.blushR, 44.6, t.far)}>
            <ellipse cx="44.6" cy="28" rx="3" ry="1.9" fill={url('blush')} opacity="0.62" />
          </g>
        </g>
        <g transform={mid}>
          <path d="M29.3 25.2C29.3 24.2 30.4 23.7 32 23.7C33.6 23.7 34.7 24.2 34.7 25.2C34.7 26.6 33.3 27.8 32 28C30.7 27.8 29.3 26.6 29.3 25.2Z" fill={url('nose')} />
          <ellipse cx="31" cy="24.7" rx="1" ry="0.45" fill={b.light} opacity="0.7" />
          <path className="av-smile" d="M32 28v1.1m0 0c-.6 1.2-2.1 1.5-3.1.7m3.1-.7c.6 1.2 2.1 1.5 3.1.7" {...round} stroke={b.line} strokeWidth="0.85" />
          <g className="av-grin" opacity="0">
            <path d="M32 27.9v1.2" {...round} stroke={b.line} strokeWidth="0.85" />
            <path d="M29.1 29.4h5.8c0 2.3-1.3 3.8-2.9 3.8s-2.9-1.5-2.9-3.8Z" fill={b.mouth} />
            <path d="M30.3 32.3c.4-.6 1-.8 1.7-.8s1.3.2 1.7.8c-.4.6-1 .9-1.7.9s-1.3-.3-1.7-.9Z" fill={b.tongue} />
          </g>
          {/* Cross: a big sulky pout, the lower lip pushed out under a turned-down mouth. */}
          <g className="av-frown" opacity="0">
            <path d="M32 28V29.4" {...round} stroke={b.line} strokeWidth="0.85" />
            <path d="M28.3 33.5C28.7 31 30.1 29.7 32 29.7C33.9 29.7 35.3 31 35.7 33.5C34.6 32.8 33.3 32.4 32 32.4C30.7 32.4 29.4 32.8 28.3 33.5Z" fill={url('pout')} />
          </g>
          {/* Napping: a little bubble from his nose, growing as he breathes out. */}
          <g className="av-bubble" opacity="0">
            <circle cx="36.8" cy="26.8" r="2.6" fill={url('bubble')} stroke={b.bubbleRim} strokeWidth="0.4" />
            <path d="M35.5 25.6Q36 24.8 36.9 24.7" {...round} stroke={b.light} strokeWidth="0.55" />
          </g>
        </g>
      </g>
    </>
  );
}

// The sitting body, his tummy, an arm (the left; the right is its mirror) and its big soft paw.
const BODY = 'M32 30C23.2 30 16.8 37.6 16.2 46.2C15.6 54.8 21.4 60.6 32 60.6C42.6 60.6 48.4 54.8 47.8 46.2C47.2 37.6 40.8 30 32 30Z';
const BODY_SHADE = 'M17.8 53.4C20.4 58.2 25.6 60.6 32 60.6C38.4 60.6 43.6 58.2 46.2 53.4C42.6 56.6 37.8 58 32 58C26.2 58 21.4 56.6 17.8 53.4Z';
const ARM = 'M24.4 35.4C21.2 35.4 18.4 37.6 17.2 40.8C16.2 43.4 15.4 45.8 15 47.8C14.6 50.2 16 51.8 18.2 51.8C20.2 51.8 21.4 50.6 21.8 48.8C22.4 46.4 23.4 43.8 24.6 41.6C25.8 39.4 26.4 36 24.4 35.4Z';
// Folded over his tummy when cross: both upper arms down his sides and the right forearm across under the left, whose
// forearm lies on top with its paw tucked in at the right elbow.
const FOLD_BAND = 'M21.8 36.2C17.6 36.8 14.8 40.4 14.8 44.6C14.8 48.2 17 50.6 20.4 50.6C24.6 50.6 28.4 50 32 50.2C35.6 50.4 39.6 50.8 43.6 50.6C47 50.6 49.2 48.2 49.2 44.6C49.2 40.4 46.4 36.8 42.2 36.2C41.4 39.2 37.4 41.2 32 41.2C26.6 41.2 22.6 39.2 21.8 36.2Z';
const FOLD_TOP = 'M18.6 41.8C23.8 41 31.4 40.8 38.4 41.2C40.8 41.4 42.4 43 42.4 45.1C42.4 47.2 40.8 48.6 38.6 48.6C31.6 48.8 24.4 49 19 48.4C17.2 48.2 16 46.8 16 45.1C16 43.4 17.1 42 18.6 41.8Z';

// Side on: a deep body with a hump over the shoulders. The near back leg is its haunch (blending into the body)
// flowing down into a thick shank and a long flat foot; the near front leg carries the shoulder above it, so haunch
// and shoulder roll as the legs swing. The far legs are plain pillars (their tops stay hidden behind the body).
const SIDE_BODY = 'M13.2 39.8C16.8 35.6 23.2 32.6 30 31C37.4 29.4 44.4 32.8 46.8 39.2C48.6 44.2 46.8 49.6 42.2 51.4C36.8 53.4 29.6 52.2 23.6 52.4C18.2 52.6 12.2 51.6 10.2 47.2C9 44.4 10.4 42 13.2 39.8Z';
const HIND = 'M11.2 44.2C11 39.2 14.8 36.2 19.2 36.4C24 36.6 27 40.4 26.6 45.2C26.4 48.2 25 50.6 23.4 52.4C22.8 54.2 22.8 56 23 57.8L15 57.8C15.2 55.4 14.6 53.2 13.6 51.4C12.2 49.2 11.3 46.8 11.2 44.2Z';
const HIND_FAR = 'M15 47.6C17 46.8 21 46.8 23 47.6C22.8 51 22.8 54.4 23 57.8L15 57.8C15.2 54.4 15.2 51 15 47.6Z';
const FOOT = 'M14 58.2C14 56.8 15.2 55.8 16.8 55.8L21.6 55.8C24 55.8 25.9 57.4 25.9 59.5C25.9 60.8 25.1 61.6 23.9 61.6L15.6 61.6C14.6 61.6 14 60.9 14 59.9Z';
const FORE = 'M30.4 38.8C30.2 34.6 33.4 31.8 37.2 31.8C41.2 31.8 43.8 35 43.6 38.8C43.5 41.4 42.6 43.6 41.8 45.2C41.4 49.2 41.4 53.6 41.6 57.8L34 57.8C34.2 53.6 34 49.8 33.4 46.4C31.6 44.4 30.5 41.8 30.4 38.8Z';
const FORE_FAR = 'M34 44.4C34 42.8 35.8 41.8 37.8 41.8C39.8 41.8 41.6 42.8 41.6 44.4C41.4 49 41.4 53.6 41.6 57.8L34 57.8C34.2 53.6 34.2 49 34 44.4Z';
const PAW = 'M33.4 58.2C33.4 56.8 34.6 55.8 36.2 55.8L41 55.8C43.4 55.8 45.3 57.4 45.3 59.5C45.3 60.8 44.5 61.6 43.3 61.6L35 61.6C34 61.6 33.4 60.9 33.4 59.9Z';
const SIDE_TAIL = 'M12.8 40.6C11.4 38.6 9.2 38.4 8.2 39.8C7.2 41.2 7.8 43.4 9.8 43.8C11 44 12.2 43.4 12.8 42.6Z';

/** A Z for each of three rising, as the panda's. */
function Zs() {
  return (
    <g className="av-zzz" opacity="0">
      <path d="M46.6 9.4h2.6l-2.6 3h2.6" {...round} stroke={C.steel} strokeWidth="1.6" />
      <path d="M50.6 4.4h3.2l-3.2 3.6h3.2" {...round} stroke={C.steel} strokeWidth="1.8" />
      <path d="M55-.8h3.8l-3.8 4.2h3.8" {...round} stroke={C.steel} strokeWidth="2" />
    </g>
  );
}

/** A bear's sole: a wide pad and four toes along its top, turned with the foot. */
function Sole({ cx, cy, a, url }: { cx: number; cy: number; a: number; url: (n: string) => string }) {
  return (
    <g transform={`rotate(${a} ${cx} ${cy})`}>
      <path d={`M${cx - 3.4} ${cy + 0.2}C${cx - 3.4} ${cy - 1.8} ${cx - 1.6} ${cy - 2.4} ${cx} ${cy - 2.4}C${cx + 1.6} ${cy - 2.4} ${cx + 3.4} ${cy - 1.8} ${cx + 3.4} ${cy + 0.2}C${cx + 3.4} ${cy + 2} ${cx + 1.8} ${cy + 2.8} ${cx} ${cy + 2.8}C${cx - 1.8} ${cy + 2.8} ${cx - 3.4} ${cy + 2} ${cx - 3.4} ${cy + 0.2}Z`} fill={url('pad')} />
      {[-3.3, -1.15, 1.15, 3.3].map((dx, i) => (
        <ellipse key={i} cx={cx + dx} cy={cy - (i % 3 ? 4.6 : 3.9)} rx="0.95" ry="1.1" fill={url('pad')} />
      ))}
    </g>
  );
}

function BearArt({ uid }: { uid: string }) {
  const b = BEAR;
  const id = (name: string) => `${uid}-br-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const fur = url('fur');
  const limb = url('limb');
  const side = url('side');
  const far = url('far');
  const pad = url('pad');
  const toes = { ...round, stroke: b.furDeep, strokeWidth: 0.6 };
  return (
    <>
      <defs>
        <radialGradient id={id('fur')} cx="0.35" cy="0.25" r="0.9">
          <stop offset="0" stopColor={b.furLight} />
          <stop offset="0.5" stopColor={b.fur} />
          <stop offset="1" stopColor={b.furDeep} />
        </radialGradient>
        <radialGradient id={id('head')} cx="0.35" cy="0.25" r="0.85">
          <stop offset="0" stopColor={b.furLight} />
          <stop offset="0.55" stopColor={b.fur} />
          <stop offset="1" stopColor={b.furDeep} />
        </radialGradient>
        <radialGradient id={id('ear')} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor={b.furLight} />
          <stop offset="0.6" stopColor={b.fur} />
          <stop offset="1" stopColor={b.furDeep} />
        </radialGradient>
        <radialGradient id={id('ear-in')} cx="0.5" cy="0.6" r="0.6">
          <stop offset="0" stopColor={b.earLight} />
          <stop offset="1" stopColor={b.earDeep} />
        </radialGradient>
        <linearGradient id={id('limb')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={b.furLight} />
          <stop offset="0.45" stopColor={b.fur} />
          <stop offset="1" stopColor={b.furDeep} />
        </linearGradient>
        <radialGradient id={id('side')} gradientUnits="userSpaceOnUse" cx="22" cy="35" r="30">
          <stop offset="0" stopColor={b.furLight} />
          <stop offset="0.5" stopColor={b.fur} />
          <stop offset="1" stopColor={b.furDeep} />
        </radialGradient>
        <linearGradient id={id('far')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={b.farLight} />
          <stop offset="1" stopColor={b.farDeep} />
        </linearGradient>
        <radialGradient id={id('fold')} cx="0.35" cy="0.2" r="0.9">
          <stop offset="0" stopColor={b.furLight} />
          <stop offset="0.55" stopColor={b.fur} />
          <stop offset="1" stopColor={b.furDeep} />
        </radialGradient>
        <linearGradient id={id('fold-top')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={b.furLight} />
          <stop offset="0.6" stopColor={b.fur} />
          <stop offset="1" stopColor={b.furDeep} />
        </linearGradient>
        <linearGradient id={id('pout')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={b.pout} />
          <stop offset="1" stopColor={b.poutLight} />
        </linearGradient>
        <radialGradient id={id('muzzle')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={b.tanLight} />
          <stop offset="0.6" stopColor={b.tan} />
          <stop offset="1" stopColor={b.tanDeep} />
        </radialGradient>
        <radialGradient id={id('tummy')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={b.tanLight} />
          <stop offset="0.65" stopColor={b.tan} />
          <stop offset="1" stopColor={b.tanDeep} />
        </radialGradient>
        <radialGradient id={id('pad')} cx="0.42" cy="0.35" r="0.75">
          <stop offset="0" stopColor={b.padLight} />
          <stop offset="0.6" stopColor={b.pad} />
          <stop offset="1" stopColor={b.padDeep} />
        </radialGradient>
        <radialGradient id={id('nose')} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor={b.noseLight} />
          <stop offset="0.5" stopColor={b.nose} />
          <stop offset="1" stopColor={b.noseDeep} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.42" cy="0.34" r="0.75">
          <stop offset="0" stopColor={b.irisLight} />
          <stop offset="0.55" stopColor={C.marigold} />
          <stop offset="1" stopColor={b.irisDeep} />
        </radialGradient>
        <radialGradient id={id('halo')}>
          <stop offset="0.6" stopColor={C.marigold} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.marigold} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={b.blush} />
          <stop offset="1" stopColor={b.blush} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('rim')} x1="0" y1="0.85" x2="1" y2="0.15">
          <stop offset="0.55" stopColor={b.rim} stopOpacity="0" />
          <stop offset="1" stopColor={b.rim} stopOpacity="0.62" />
        </linearGradient>
        <radialGradient id={id('sheen')}>
          <stop offset="0" stopColor={b.light} stopOpacity="0.22" />
          <stop offset="1" stopColor={b.light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('chin')}>
          <stop offset="0" stopColor={b.furDark} stopOpacity="0.4" />
          <stop offset="1" stopColor={b.furDark} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('bubble')} cx="0.38" cy="0.34" r="0.7">
          <stop offset="0" stopColor={b.light} stopOpacity="0.35" />
          <stop offset="0.7" stopColor={b.bubble} stopOpacity="0.45" />
          <stop offset="1" stopColor={b.bubbleRim} stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id={id('shadow')}>
          <stop offset="0" stopColor={C.deep} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.deep} stopOpacity="0" />
        </radialGradient>
        <clipPath id={id('body')}>
          <path d={BODY} />
        </clipPath>
        <clipPath id={id('side-body')}>
          <path d={SIDE_BODY} />
        </clipPath>
        <clipPath id={id('hind')}>
          <path d={HIND} />
        </clipPath>
        <clipPath id={id('fore')}>
          <path d={FORE} />
        </clipPath>
        <linearGradient id={id('paw')} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor={b.furLight} />
          <stop offset="0.5" stopColor={b.fur} />
          <stop offset="1" stopColor={b.furDeep} />
        </linearGradient>
      </defs>
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="18" ry="2.3" fill={url('shadow')} />
      <g className="av-body">
        {/* Up on his hind legs to dance. */}
        <g className="av-stance" opacity="0">
          {[0, 1].map((i) => {
            const cx = i ? 39 : 25;
            return (
              <g className={`av-step ${i ? 'av-step-right' : 'av-step-left'}`} key={i}>
                <path d={`M${cx - 4.4} 46.4L${cx + 4.4} 46.4L${cx + 4} 58.6L${cx - 4} 58.6Z`} fill={limb} />
                <ellipse cx={cx} cy="59.2" rx="5.4" ry="2.6" fill={fur} />
                <path d={`M${cx - 1.8} 60.6v1M${cx} 60.9v1M${cx + 1.8} 60.6v1`} {...toes} />
              </g>
            );
          })}
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              <path d={BODY} fill={fur} />
              <path d={BODY} fill="none" stroke={url('rim')} strokeWidth="1.8" clipPath={url('body')} />
              <path d={BODY_SHADE} fill={b.furDeep} opacity="0.45" />
              <ellipse cx="32" cy="47.2" rx="8.6" ry="9.8" fill={url('tummy')} />
              <ellipse cx="32" cy="36.6" rx="9" ry="2.6" fill={url('chin')} />
              {/* His feet, soles to us, the left one stamping. */}
              <g className="av-seat">
                <g className="av-stomp">
                  <ellipse cx="23.6" cy="56.6" rx="6" ry="5.1" transform="rotate(-12 23.6 56.6)" fill={fur} />
                  <Sole cx={23.4} cy={57.6} a={-12} url={url} />
                </g>
                <ellipse cx="40.4" cy="56.6" rx="6" ry="5.1" transform="rotate(12 40.4 56.6)" fill={fur} />
                <Sole cx={40.6} cy={57.6} a={12} url={url} />
              </g>
            </g>
            {/* Napping, curled up on his side: his back, tummy, stub tail and a hind foot behind his head. */}
            <g className="av-nap" opacity="0">
              <path d="M14.4 60.8C12.2 54.6 15 47.4 21.8 43C28.8 38.6 39.8 37.4 47.8 40.8C55.6 44.2 59.4 50.8 58.6 56.8C58.2 59.6 56.6 60.8 54 60.8Z" fill={fur} />
              <path d="M15.6 58.4C24 60.4 44 60.6 56.4 58.6C55.2 60 54.6 60.8 54 60.8H14.4C14.6 59.8 15 59 15.6 58.4Z" fill={b.furDeep} opacity="0.45" />
              <circle cx="57.4" cy="47.2" r="2.4" fill={fur} />
              <path d="M42.4 41.4C50 43.4 54.6 48.6 54.4 54.2" {...round} stroke={b.furLight} strokeWidth="0.8" opacity="0.5" />
              <path d="M25.4 60.8C27.4 55.6 32.4 52.6 38.4 52.8C42.4 53 44.8 55.2 45 58.2C45 59.4 44.8 60.2 44.4 60.8Z" fill={url('tummy')} />
              <g className="av-dream">
                <ellipse cx="49.4" cy="52" rx="7" ry="6.8" fill={fur} />
                <ellipse cx="52.4" cy="57.4" rx="5" ry="3.8" transform="rotate(-6 52.4 57.4)" fill={fur} />
                <Sole cx={52.6} cy={58.4} a={-6} url={url} />
              </g>
            </g>
            <g className="av-head">
              <BearHead uid={uid} k="f" url={url} />
            </g>
            {/* His arms, before the head so a raised paw shows in front of his cheek. */}
            <g className="av-up">
              <g className="av-arms">
                {[0, 1].map((i) => {
                  const cx = i ? 45.6 : 18.4;
                  return (
                    <g className={i ? 'av-arm-right' : 'av-arm-left'} key={i}>
                      <path d={i ? mirror(ARM) : ARM} fill={b.furDeep} opacity="0.35" transform={`translate(${i ? -0.6 : 0.6} 0.8)`} />
                      <path d={i ? mirror(ARM) : ARM} fill={limb} />
                      <ellipse cx={cx} cy="48.6" rx="3.9" ry="3.3" fill={url('fur')} />
                      <path d={`M${cx - 1.7} 50.6l.2 1.1M${cx} 51l0 1.1M${cx + 1.7} 50.6l-.2 1.1`} {...toes} />
                      <g className={i ? 'av-palm-right' : 'av-palm'} opacity="0">
                        <ellipse cx={cx} cy="48.2" rx="2.4" ry="1.8" fill={pad} />
                        {[-2.5, -0.85, 0.85, 2.5].map((dx, j) => (
                          <circle key={j} cx={cx + dx} cy={j % 3 ? 51.1 : 50.4} r="0.72" fill={pad} />
                        ))}
                      </g>
                    </g>
                  );
                })}
              </g>
              {/* Cross: arms folded over his tummy, the top paw tucked in over the other arm. */}
              <g className="av-crossed" opacity="0">
                <path d={FOLD_BAND} fill={b.furDeep} opacity="0.3" transform="translate(0 0.8)" />
                <path d={FOLD_BAND} fill={url('fold')} />
                <path d="M19.4 49.6C24 50.2 28.4 49.6 32 49.8C35.6 50 40 50.4 44.6 49.6" {...round} stroke={b.furDark} strokeWidth="0.6" opacity="0.45" />
                <path d={FOLD_TOP} fill={b.furDark} opacity="0.35" transform="translate(0.3 1)" />
                <path d={FOLD_TOP} fill={url('fold-top')} />
                <ellipse cx="39.4" cy="45" rx="3.6" ry="3.1" fill={fur} />
                <path d="M41.6 43.4l1 .1M41.9 45.1h1.1M41.6 46.8l1-.1" {...toes} />
              </g>
            </g>
            {/* Napping: his front paws tucked under his chin. */}
            <g className="av-nap-front" opacity="0">
              <ellipse cx="17.6" cy="57.8" rx="4.4" ry="3.2" transform="rotate(-6 17.6 57.8)" fill={fur} />
              <ellipse cx="26.6" cy="58.4" rx="4.4" ry="3.1" transform="rotate(4 26.6 58.4)" fill={fur} />
              <path d="M15.4 59.8l.1 1M17.6 60.2v1M19.8 59.8l-.1 1M24.4 60.4l.1 1M26.6 60.8v1M28.8 60.4l-.1 1" {...toes} />
            </g>
            <Zs />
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
        {/* Standing and strolling: side on, facing right, on four legs (../gaits/quadruped.css). */}
        <g className="av-side" opacity="0">
          <g className="av-side-bob">
            <g className="av-side-tail">
              <path d={SIDE_TAIL} fill={side} />
            </g>
            <g className="av-leg-bf">
              <g transform="translate(4.8 0)">
                <path d={HIND_FAR} fill={far} />
                <g className="br-foot br-foot-back">
                  <path d={FOOT} fill={far} />
                </g>
              </g>
            </g>
            <g className="av-leg-ff">
              <g transform="translate(-4 0)">
                <path d={FORE_FAR} fill={far} />
                <g className="br-foot br-foot-front">
                  <path d={PAW} fill={far} />
                </g>
              </g>
            </g>
            <path d={SIDE_BODY} fill={side} />
            <path d={SIDE_BODY} fill="none" stroke={url('rim')} strokeWidth="1.8" clipPath={url('side-body')} />
            {/* His shoulder hump, rolling up and down with the near foreleg. */}
            <g className="br-hump">
              <ellipse cx="32.6" cy="33.4" rx="5.4" ry="3.8" fill={side} />
              <path d="M28.4 31.4C29.8 30.2 31.6 29.7 33.4 29.8" {...round} stroke={b.furLight} strokeWidth="0.7" opacity="0.5" />
            </g>
            <path d="M14 49.6C19 51.4 25 50.6 30.4 50.8C35.4 51 40.4 51.4 44.6 49.4C43.6 50.6 43 51 42.2 51.4C36.8 53.4 29.6 52.2 23.6 52.4C18.2 52.6 13.6 51.8 11.6 49.2C12.4 49.4 13.2 49.5 14 49.6Z" fill={b.furDeep} opacity="0.5" />
            <g className="av-leg-bn">
              <path d={HIND} fill={side} />
              <path d={HIND} fill="none" stroke={url('rim')} strokeWidth="1.4" clipPath={url('hind')} />
              <path d="M24.4 39.6C26.8 42 26.8 46.2 24.2 49.8" {...round} stroke={b.furDeep} strokeWidth="0.8" opacity="0.5" />
              <path d="M13.4 41.6C14.6 39 17 37.6 19.6 37.8" {...round} stroke={b.furLight} strokeWidth="0.8" opacity="0.55" />
              <g className="br-foot br-foot-back">
                <path d={FOOT} fill={url('paw')} />
                <path d="M22.4 59.4l.3 1.6M24.2 59.2l.4 1.4" {...toes} />
              </g>
            </g>
            <g className="av-leg-fn">
              <path d={FORE} fill={side} />
              <path d={FORE} fill="none" stroke={url('rim')} strokeWidth="1.4" clipPath={url('fore')} />
              <path d="M33.6 46.8C34.2 50.4 34.4 54 34.2 57.4" {...round} stroke={b.furLight} strokeWidth="0.7" opacity="0.45" />
              <g className="br-foot br-foot-front">
                <path d={PAW} fill={url('paw')} />
                <path d="M41.8 59.4l.3 1.6M43.6 59.2l.4 1.4" {...toes} />
              </g>
            </g>
            <g className="av-side-head">
              <g transform="translate(22.3 22.6) scale(0.74)">
                <BearHead uid={uid} k="s" url={url} turned />
              </g>
            </g>
            <g transform="translate(-3 14)">
              <Zs />
            </g>
          </g>
        </g>
        {/* Under a filed note, a little heart floats up. */}
        <path className="av-love" d="M53.8 12.6c-.4 0-3.6-2-3.6-4.3 0-1.2 1-2.1 2-2.1.7 0 1.3.3 1.6.8.3-.5.9-.8 1.6-.8 1 0 2 .9 2 2.1 0 2.3-3.2 4.3-3.6 4.3Z" fill={C.tomato} />
      </g>
    </>
  );
}

export const companion: Avatar = {
  id: 'bear',
  name: 'Bear',
  about: 'Big hugs',
  eyes: bearEyes,
  travel: { x: 1, y: 0.9 },
  dilate: { x: 0.2, y: 0.2 },
  pivot: [32, 34],
  Art: BearArt,
  lively: true,
  gait: 'quadruped',
  glow: true,
};
