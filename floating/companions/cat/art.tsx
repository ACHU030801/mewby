import './life.css';
import { C, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- Mewby, the app's own cat: a navy tuxedo cat, whole, sitting up and facing us ----------
   Painted rather than flat, like the whole panda: navy fur lit softly from the upper left with a sheen on the crown
   and a cool rim of light on its shaded edges (so it holds its shape on a dark desktop), a white bib, muzzle and paws, pink inner ears with white tufts, a pink nose, warm marigold eyes that glow, with
   cat's pupils and two sparkles, rosy cheeks, whiskers, three faint tabby marks on the brow (as on the app icon), and a
   long tail curling up at its side like a question mark. Its own gradients, so no av-fur.
   Its life in the bubble (Cat.tsx, ../life.css, ../gaits/quadruped.css, ./life.css): it breathes (av-breath), its
   tail sways (mw-sway) and swishes (av-tail). The sitting body is in two layers, av-up behind the head (tail, haunches
   and hind paws av-seat, the left one stamping av-stomp, chest and bib) and av-up before it (its front legs, av-arms,
   so a raised paw shows in front of its cheek: av-arm-left waves, cheers and stretches with its pink pad av-palm, and
   both rise in the dance, the right one's pad av-palm-right). Parts only the life shows start hidden: hind legs to dance
   on (av-stance, av-step); for a nap, curled up in a ball (av-nap behind its head, which settles onto its paws; before
   it, av-nap-front, its white paws and its tail wrapped round, the tip twitching in a dream, av-dream), eyes shut
   (av-shut), Zs (av-zzz) and a bubble at its nose (av-bubble); an open grin (av-grin), notes to hum (av-notes); and a
   cat's cross: forelegs folded over its chest (av-crossed), heavy brows over narrowed eyes (av-glare), a frown
   (av-frown), ears laid back, and its fur and tail puffed up (mw-puff, while the sleek tail mw-sleek goes).
   Standing and strolling it turns side on, on four legs (av-side, ../gaits/quadruped.css): its head turned three
   quarters to us wearing the same face (av-side-head), its tail up (av-side-tail), and four legs, near and far, front
   and back (av-leg-fn, av-leg-ff, av-leg-bn, av-leg-bf), all riding on av-side-bob. */

export const mewbyEyes: EyeSpec[] = [25.4, 38.6].map((cx) => ({
  cx,
  cy: 22.4,
  rx: 3.9,
  ry: 4.25,
  pupil: { rx: 1.7, ry: 2.9 },
  glint: { dx: 1.15, dy: -1.55, r: 1.05 },
  glint2: { dx: -1.25, dy: 1.5, r: 0.5 },
}));

export const MEWBY = {
  light: '#ffffff',
  fur: '#f4f5f9',
  furShade: '#d3d9e8',
  navyLight: '#3e4b83',
  navy: C.fur,
  navyDeep: '#0d1226',
  farLight: '#28325a',
  farDeep: '#0a0e1e',
  farPaw: '#d5dae8',
  wrapTip: '#313d6f',
  earLight: '#ffd3dc',
  earDeep: '#e98aa2',
  noseLight: '#ffc9d2',
  nose: '#f497ab',
  noseDeep: '#d9718b',
  irisLight: '#ffeaa8',
  irisDeep: '#c4740e',
  blush: '#ff8aa4',
  pad: '#ffdde6',
  padDeep: '#ef9bb1',
  line: '#4d5781',
  mouth: '#3b2440',
  tongue: '#ff8b98',
  brow: '#080b19',
  browRim: '#5b68a2',
  rim: '#8494da',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

// The head, drawn facing us. Side on, the same head is drawn smaller and turned three quarters toward the way it
// walks: each feature slides right (and the far ones narrow), so the face and its moods are the same cat's.
const EAR = 'M16.8 20.4C16.4 14.8 17 9.4 18.6 5.4C19.2 4 20.7 3.6 21.9 4.5C24.8 6.7 27.6 9.2 30.2 12.2Z';
const EAR_IN = 'M19.4 16.4C19.3 13 19.8 10 20.8 7.8C21.1 7.2 21.8 7.1 22.3 7.5C24.2 9.1 25.9 10.8 27.4 12.7Z';
const EAR_TUFT = 'M20.4 15.8Q21 12.8 21.8 10.4M22.6 15.6Q23.6 13.4 24.8 12';
const HEAD =
  'M32 9.2C23.6 9.2 16.8 14.4 16.1 21.8C15.9 24 15.3 25.8 14.4 27.2C15.8 27.3 16.9 27.8 17.6 28.6C20.2 32.4 25.4 34.8 32 34.8C38.6 34.8 43.8 32.4 46.4 28.6C47.1 27.8 48.2 27.3 49.6 27.2C48.7 25.8 48.1 24 47.9 21.8C47.2 14.4 40.4 9.2 32 9.2Z';
const HEAD_SHADE = 'M17.6 28.6C20.2 32.4 25.4 34.8 32 34.8C38.6 34.8 43.8 32.4 46.4 28.6C42.6 31.6 37.6 32.8 32 32.8C26.4 32.8 21.4 31.6 17.6 28.6Z';
const MUZZLE =
  'M32 24.8C33 26.3 34.8 27.3 36.8 27.7C39.2 28.2 40 30.7 38.8 32.4C37.2 34.3 34.8 34.8 32 34.8C29.2 34.8 26.8 34.3 25.2 32.4C24 30.7 24.8 28.2 27.2 27.7C29.2 27.3 31 26.3 32 24.8Z';
const HAPPY = 'M21.6 23.8Q25.4 19.4 29.2 23.8';
const SHUT = 'M21.6 22.9Q25.4 26.2 29.2 22.9';
const WHISKERS = 'M25 29.6L14.8 28.2M25.2 31.2L15.2 32.6';
// Cross: the eye cut flat by a lid slanting down to the nose, the pupil narrowed, a heavy brow pressing on it.
const GLARE_EYE = 'M21.2 20.8L29.6 23.6C29.4 25.6 27.7 27 25.5 27C22.9 27 21.1 24.6 21.2 20.8Z';
const GLARE_BROW = 'M19.6 19C23.6 18.6 27.8 20.2 31.1 22.5C31.4 23.4 30.8 24.1 29.9 23.9C26.8 22.8 23.8 21.8 20.5 21.2C19.4 20.9 19 19.5 19.6 19Z';
const GLARE_RIM = 'M19.8 18.9C23.6 18.6 27.8 20.2 31.1 22.5M31 20.6C31.5 20 31.6 19.2 31.4 18.4';

/** A spiky ruff along part of an ellipse (angles in degrees, 0 to the right, 90 down), closed through its middle. */
function ruff(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number, out: number) {
  let d = '';
  for (let i = 0; i <= n * 2; i++) {
    const a = ((a0 + ((a1 - a0) * i) / (n * 2)) * Math.PI) / 180;
    const k = i % 2 ? 1 + out : 0.9;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rx * k).toFixed(2)} ${(cy + Math.sin(a) * ry * k).toFixed(2)}`;
  }
  return `${d}L${cx} ${cy}Z`;
}

/** A transform that slides a feature dx to the right, narrowing it about x = cx when s < 1. */
const slide = (dx: number, cx = 0, s = 1) =>
  s === 1 ? (dx ? `translate(${dx} 0)` : undefined) : `translate(${cx + dx} 0) scale(${s} 1) translate(${-cx} 0)`;

const FRONT = { earL: 0, earR: 0, eyeL: 0, eyeR: 0, far: 1, mid: 0, blushL: 0, blushR: 0, whiskL: 0, whiskR: 0, whiskS: 1 };
const TURNED = { earL: 2.6, earR: 1.4, eyeL: 2.6, eyeR: 1.9, far: 0.8, mid: 3.7, blushL: 2.6, blushR: 1.2, whiskL: 3, whiskR: 3.3, whiskS: 0.7 };

/** Its eyes, as kit's Eyes draws them, with a warm glow around each and the top of the iris shaded under the lid. */
function MewbyEyes({ uid, k, eyes, url }: { uid: string; k: string; eyes: EyeSpec[]; url: (n: string) => string }) {
  const clip = (i: number) => `${uid}-mw-${k}-eye-${i}`;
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
        {eyes.map((e, i) => (
          <g className="av-eye" key={i}>
            <ellipse cx={e.cx} cy={e.cy} rx={e.rx + 1.6} ry={e.ry + 1.5} fill={url('halo')} />
            <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={url('iris')} />
            <g clipPath={`url(#${clip(i)})`}>
              <g className={i ? 'av-look-right' : 'av-look-left'}>
                <ellipse className="av-pupil" cx={e.cx} cy={e.cy} rx={e.pupil!.rx} ry={e.pupil!.ry} fill={C.ink} />
              </g>
              <ellipse cx={e.cx} cy={e.cy - e.ry * 1.05} rx={e.rx * 1.2} ry={e.ry * 0.62} fill={MEWBY.navyDeep} opacity="0.32" />
            </g>
            <circle cx={e.cx + e.glint.dx * (e.rx / 3.9)} cy={e.cy + e.glint.dy} r={e.glint.r} fill={C.white} />
            {e.glint2 && <circle cx={e.cx + e.glint2.dx * (e.rx / 3.9)} cy={e.cy + e.glint2.dy} r={e.glint2.r} fill={C.white} opacity="0.85" />}
          </g>
        ))}
      </g>
    </>
  );
}

/** The head with its ears and face; `turned` draws it three quarters toward the right, for the side-on figure. */
function MewbyHead({ uid, k, url, turned }: { uid: string; k: string; url: (n: string) => string; turned?: boolean }) {
  const m = MEWBY;
  const t = turned ? TURNED : FRONT;
  const eyes = mewbyEyes.map((e, i) =>
    i
      ? { ...e, cx: e.cx + t.eyeR, rx: e.rx * t.far, pupil: { rx: e.pupil!.rx * t.far, ry: e.pupil!.ry } }
      : { ...e, cx: e.cx + t.eyeL },
  );
  const left = slide(t.eyeL);
  const right = slide(t.eyeR, 38.6, t.far);
  const mid = slide(t.mid);
  const navy = url('navy');
  return (
    <>
      <defs>
        <clipPath id={`${uid}-mw-${k}-head`}>
          <path d={HEAD} />
        </clipPath>
        {[0, 1].map((i) => (
          <clipPath id={`${uid}-mw-${k}-glare-${i}`} key={i}>
            <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} />
          </clipPath>
        ))}
      </defs>
      <g transform={slide(t.earL)}>
        <g className="av-ear av-ear-left">
          <path d={EAR} fill={navy} />
          <path d={EAR_IN} fill={url('ear')} />
          <path d={EAR_TUFT} {...round} stroke={m.light} strokeWidth="0.5" opacity="0.75" />
        </g>
      </g>
      <g transform={slide(t.earR, 39, t.far)}>
        <g className="av-ear av-ear-right">
          <path d={mirror(EAR)} fill={navy} />
          <path d={mirror(EAR_IN)} fill={url('ear')} />
          <path d={mirror(EAR_TUFT)} {...round} stroke={m.light} strokeWidth="0.5" opacity="0.75" />
        </g>
      </g>
      {/* Cross, its cheek fur bristles. */}
      <path className="mw-puff" opacity="0" d={ruff(32, 23.4, 16.6, 12.4, 140, 222, 5, 0.16) + ruff(32, 23.4, 16.6, 12.4, -42, 40, 5, 0.16)} fill={navy} />
      <path d={HEAD} fill={navy} />
      <path d={HEAD_SHADE} fill={m.navyDeep} opacity="0.45" />
      <path d={HEAD} fill="none" stroke={url('rim')} strokeWidth="1.8" clipPath={`url(#${uid}-mw-${k}-head)`} />
      <ellipse cx="24.8" cy="14.6" rx="6.4" ry="3.2" transform="rotate(-20 24.8 14.6)" fill={url('sheen')} />
      <path
        className="av-back"
        d="M28.7 11.6Q29.1 13.1 29.5 14.5M32 11.1V14.3M35.3 11.6Q34.9 13.1 34.5 14.5"
        transform={slide(t.eyeL)}
        {...round}
        stroke={m.navyLight}
        strokeWidth="1.25"
        opacity="0.85"
      />
      <g className="av-face">
        <path d={MUZZLE} transform={slide(t.mid, 32, turned ? 0.92 : 1)} fill={url('white')} />
        <MewbyEyes uid={uid} k={k} eyes={eyes} url={url} />
        <path className="av-happy" d={HAPPY} transform={left} {...round} stroke={C.marigold} strokeWidth="1.9" />
        <path className="av-happy" d={mirror(HAPPY)} transform={right} {...round} stroke={C.marigold} strokeWidth="1.9" />
        <path className="av-shut" opacity="0" d={SHUT} transform={left} {...round} stroke={C.smoke} strokeWidth="1.5" />
        <path className="av-shut" opacity="0" d={mirror(SHUT)} transform={right} {...round} stroke={C.smoke} strokeWidth="1.5" />
        <g className="av-glare" opacity="0">
          {[0, 1].map((i) => (
            <g key={i} transform={i ? right : left}>
              <g className="av-eye">
                <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} fill={url('iris')} />
                <g clipPath={`url(#${uid}-mw-${k}-glare-${i})`}>
                  <g className={i ? 'av-look-right' : 'av-look-left'}>
                    <ellipse cx={i ? 38.2 : 25.8} cy="24.2" rx="1.15" ry="2.3" fill={C.ink} />
                  </g>
                </g>
                <circle cx={i ? 37.2 : 26.8} cy="24.9" r="0.5" fill={C.white} />
              </g>
              <path d={i ? mirror(GLARE_BROW) : GLARE_BROW} fill={m.brow} />
              <path d={i ? mirror(GLARE_RIM) : GLARE_RIM} {...round} stroke={m.browRim} strokeWidth="0.55" />
            </g>
          ))}
        </g>
        <g className="av-blush">
          <g transform={slide(t.blushL)}>
            <ellipse cx="20.2" cy="28.8" rx="2.9" ry="1.8" fill={url('blush')} opacity="0.62" />
          </g>
          <g transform={slide(t.blushR, 43.8, t.far)}>
            <ellipse cx="43.8" cy="28.8" rx="2.9" ry="1.8" fill={url('blush')} opacity="0.62" />
          </g>
        </g>
        <g transform={mid}>
          <path d="M30.3 26.4H33.7C34.4 26.4 34.7 27.2 34.3 27.7L32.6 29.3C32.3 29.6 31.7 29.6 31.4 29.3L29.7 27.7C29.3 27.2 29.6 26.4 30.3 26.4Z" fill={url('nose')} />
          <ellipse cx="31.3" cy="27" rx="0.85" ry="0.36" fill={m.light} opacity="0.75" />
          <path className="av-smile" d="M32 29.3v.8m0 0c-.5 1.1-1.9 1.4-2.8.6m2.8-.6c.5 1.1 1.9 1.4 2.8.6" {...round} stroke={m.line} strokeWidth="0.8" />
          <g className="av-grin" opacity="0">
            <path d="M32 29.2v.9" {...round} stroke={m.line} strokeWidth="0.8" />
            <path d="M29.3 30.2h5.4c0 2.1-1.2 3.5-2.7 3.5s-2.7-1.4-2.7-3.5Z" fill={m.mouth} />
            <path d="M30.5 32.7c.4-.5.9-.7 1.5-.7s1.1.2 1.5.7c-.4.6-.9.9-1.5.9s-1.1-.3-1.5-.9Z" fill={m.tongue} />
          </g>
          <path className="av-frown" opacity="0" d="M32 29.3V30.5M29.6 32.6Q32 30 34.4 32.6" {...round} stroke={m.line} strokeWidth="0.9" />
          {/* Napping: a little bubble from its nose, growing as it breathes out. */}
          <g className="av-bubble" opacity="0">
            <circle cx="36.4" cy="28.8" r="2.6" fill={url('bubble')} stroke={m.bubbleRim} strokeWidth="0.4" />
            <path d="M35.1 27.6Q35.6 26.8 36.5 26.7" {...round} stroke={m.light} strokeWidth="0.55" />
          </g>
        </g>
        <path d={WHISKERS} transform={slide(t.whiskL)} {...round} stroke={m.light} strokeWidth="0.55" opacity="0.8" />
        <path d={mirror(WHISKERS)} transform={slide(t.whiskR, 39, t.whiskS)} {...round} stroke={m.light} strokeWidth="0.55" opacity="0.8" />
      </g>
    </>
  );
}

const BODY = 'M32 30.2C25 30.2 20.6 35.4 19.2 41.6C17.8 47.6 16.6 52.4 16.8 56.4C17 59.6 19.4 60.8 22.6 60.8H41.4C44.6 60.8 47 59.6 47.2 56.4C47.4 52.4 46.2 47.6 44.8 41.6C43.4 35.4 39 30.2 32 30.2Z';
const SIDE_BODY = 'M18 36C24.6 34.6 33.4 34.4 40.4 35.2C45.6 35.8 48.2 39.6 47.8 44C47.4 48.4 44.8 51.4 40.4 51.6C35.2 51.8 30.6 50.6 26.6 50.4C22.8 50.2 19.6 51.4 16.8 50.4C14 49.4 12.6 46.6 12.8 43.6C13 39.8 14.8 36.8 18 36Z';

// Its long tail, curling up at its side, and the same tail puffed out like a bottle brush when it is cross.
const TAIL = 'M42.4 57.8C48.4 58.8 54.4 57.2 56.4 51.4C58 46.8 57.4 41.4 55.2 38.2C53.8 36 51.4 35.6 50.4 37.4';
const SIDE_TAIL = 'M16.6 38.4C11.6 38 7.8 34.2 7.4 28.8C7.1 24.8 9 21.8 12 21.8C14.2 21.8 15 23.8 13.8 25.4';
// Side on: the hind leg is its haunch (blending into the body) and the shank below it; the foreleg tapers to the paw.
const HAUNCH = 'M14.2 42.4C14.6 38 18.4 36 22 36.8C25.6 37.6 27.2 41 26.4 44.8C25.8 47.8 23.8 50.2 21.6 51.8L17.4 51.8C15.4 49.6 14 46 14.2 42.4Z';
const SHANK = 'M17.4 48.6C18.8 48.2 20.4 48.2 21.8 48.6L21.2 58.2C21.2 59.4 20.6 60.2 19.6 60.4H18.4C17.6 60.2 17.2 59.4 17.2 58.2Z';
const BOOT = 'M17.25 55.2H21.4L21.2 58.2C21.2 59.4 20.6 60.2 19.6 60.4H18.4C17.6 60.2 17.2 59.4 17.2 58.2Z';
const FORELEG = 'M38.8 42.6C38.8 41.6 39.8 41 41.1 41C42.4 41 43.4 41.6 43.4 42.6L43 58.2C43 59.4 42.4 60.2 41.4 60.4H40.2C39.4 60.2 39 59.4 39 58.2Z';
const MITTEN = 'M39 56.8H43L43 58.2C43 59.4 42.4 60.2 41.4 60.4H40.2C39.4 60.2 39 59.4 39 58.2Z';

function Tail({ d, url }: { d: string; url: (n: string) => string }) {
  return (
    <>
      <g className="mw-sleek">
        <path d={d} {...round} stroke={url('tail')} strokeWidth="4.3" />
        <path d={d} {...round} stroke={MEWBY.navyLight} strokeWidth="1" strokeDasharray="0 3 6 40" opacity="0.5" transform="translate(-0.6 -0.6)" />
      </g>
      <g className="mw-puff" opacity="0">
        <path d={d} {...round} stroke={url('tail')} strokeWidth="8.4" strokeDasharray="0 2.2" />
        <path d={d} {...round} stroke={url('tail')} strokeWidth="6.6" />
      </g>
    </>
  );
}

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

function MewbyArt({ uid }: { uid: string }) {
  const m = MEWBY;
  const id = (name: string) => `${uid}-mw-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const navy = url('navy');
  const leg = url('leg');
  const far = url('far');
  const white = url('white');
  const pad = url('pad');
  const toes = { ...round, stroke: m.furShade, strokeWidth: 0.6 };
  return (
    <>
      <defs>
        <radialGradient id={id('navy')} cx="0.34" cy="0.24" r="0.9">
          <stop offset="0" stopColor={m.navyLight} />
          <stop offset="0.52" stopColor={m.navy} />
          <stop offset="1" stopColor={m.navyDeep} />
        </radialGradient>
        <linearGradient id={id('leg')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={m.navyLight} />
          <stop offset="0.45" stopColor={m.navy} />
          <stop offset="1" stopColor={m.navyDeep} />
        </linearGradient>
        <radialGradient id={id('side')} gradientUnits="userSpaceOnUse" cx="21" cy="35" r="30">
          <stop offset="0" stopColor={m.navyLight} />
          <stop offset="0.5" stopColor={m.navy} />
          <stop offset="1" stopColor={m.navyDeep} />
        </radialGradient>
        <linearGradient id={id('wrap')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={m.wrapTip} />
          <stop offset="1" stopColor={m.navyDeep} />
        </linearGradient>
        <linearGradient id={id('far')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={m.farLight} />
          <stop offset="1" stopColor={m.farDeep} />
        </linearGradient>
        <linearGradient id={id('tail')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={m.navyLight} />
          <stop offset="0.5" stopColor={m.navy} />
          <stop offset="1" stopColor={m.navyDeep} />
        </linearGradient>
        <radialGradient id={id('white')} cx="0.38" cy="0.26" r="0.85">
          <stop offset="0" stopColor={m.light} />
          <stop offset="0.6" stopColor={m.fur} />
          <stop offset="1" stopColor={m.furShade} />
        </radialGradient>
        <linearGradient id={id('rim')} x1="0" y1="0.85" x2="1" y2="0.15">
          <stop offset="0.55" stopColor={m.rim} stopOpacity="0" />
          <stop offset="1" stopColor={m.rim} stopOpacity="0.6" />
        </linearGradient>
        <clipPath id={id('body')}>
          <path d={BODY} />
        </clipPath>
        <clipPath id={id('side-body')}>
          <path d={SIDE_BODY} />
        </clipPath>
        <radialGradient id={id('sheen')}>
          <stop offset="0" stopColor={m.light} stopOpacity="0.2" />
          <stop offset="1" stopColor={m.light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('chin')}>
          <stop offset="0" stopColor={m.navyDeep} stopOpacity="0.35" />
          <stop offset="1" stopColor={m.navyDeep} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('ear')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={m.earLight} />
          <stop offset="1" stopColor={m.earDeep} />
        </linearGradient>
        <radialGradient id={id('nose')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={m.noseLight} />
          <stop offset="0.5" stopColor={m.nose} />
          <stop offset="1" stopColor={m.noseDeep} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.42" cy="0.34" r="0.75">
          <stop offset="0" stopColor={m.irisLight} />
          <stop offset="0.55" stopColor={C.marigold} />
          <stop offset="1" stopColor={m.irisDeep} />
        </radialGradient>
        <radialGradient id={id('halo')}>
          <stop offset="0.6" stopColor={C.marigold} stopOpacity="0.32" />
          <stop offset="1" stopColor={C.marigold} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={m.blush} />
          <stop offset="1" stopColor={m.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('pad')} cx="0.42" cy="0.35" r="0.75">
          <stop offset="0" stopColor={m.pad} />
          <stop offset="1" stopColor={m.padDeep} />
        </radialGradient>
        <radialGradient id={id('bubble')} cx="0.38" cy="0.34" r="0.7">
          <stop offset="0" stopColor={m.light} stopOpacity="0.35" />
          <stop offset="0.7" stopColor={m.bubble} stopOpacity="0.45" />
          <stop offset="1" stopColor={m.bubbleRim} stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id={id('shadow')}>
          <stop offset="0" stopColor={C.deep} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.deep} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="19" ry="2.3" fill={url('shadow')} />
      <g className="av-body">
        {/* Up on its hind legs to dance. */}
        <g className="av-stance" opacity="0">
          {[0, 1].map((i) => (
            <g className={`av-step ${i ? 'av-step-right' : 'av-step-left'}`} key={i}>
              <path d={i ? mirror('M22.2 50L28.2 50L27.8 58.4L22.6 58.4Z') : 'M22.2 50L28.2 50L27.8 58.4L22.6 58.4Z'} fill={leg} />
              <ellipse cx={i ? 38.6 : 25.4} cy="51.4" rx="4.8" ry="5.2" fill={navy} />
              <ellipse cx={i ? 38.8 : 25.2} cy="59.6" rx="4.3" ry="2.4" fill={white} />
              <path d={i ? 'M37.3 60.4v1.2M40.3 60.4v1.2' : 'M23.7 60.4v1.2M26.7 60.4v1.2'} {...toes} />
            </g>
          ))}
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              <g className="mw-sway">
                <g className="av-tail">
                  <Tail d={TAIL} url={url} />
                </g>
              </g>
              <path className="mw-puff" opacity="0" d={ruff(32, 47.6, 15.4, 13.4, 118, 250, 6, 0.13) + ruff(32, 47.6, 15.4, 13.4, -70, 62, 6, 0.13)} fill={navy} />
              <path d={BODY} fill={navy} />
              <path d={BODY} fill="none" stroke={url('rim')} strokeWidth="1.8" clipPath={url('body')} />
              <path d="M32 32.4C35.6 32.4 38.4 35 38.8 39.2C39.2 43.6 36.8 47.8 32 51C27.2 47.8 24.8 43.6 25.2 39.2C25.6 35 28.4 32.4 32 32.4Z" fill={white} />
              <ellipse cx="32" cy="35.4" rx="6" ry="2.2" fill={url('chin')} />
              <path d="M19 56.6C21 59.6 26 60.8 32 60.8S43 59.6 45 56.6C41.4 58.4 37 59 32 59S22.6 58.4 19 56.6Z" fill={m.navyDeep} opacity="0.5" />
              {/* Its haunches, and the hind paws before them. */}
              <g className="av-seat">
                <g className="av-stomp">
                  <ellipse cx="20.4" cy="52.6" rx="6.2" ry="7.8" transform="rotate(14 20.4 52.6)" fill={navy} />
                  <ellipse cx="17.4" cy="59.4" rx="4.3" ry="2.4" fill={white} />
                  <path d="M15.8 60.2v1.2M18.8 60.2v1.2" {...toes} />
                </g>
                <ellipse cx="43.6" cy="52.6" rx="6.2" ry="7.8" transform="rotate(-14 43.6 52.6)" fill={navy} />
                <ellipse cx="46.6" cy="59.4" rx="4.3" ry="2.4" fill={white} />
                <path d="M45.2 60.2v1.2M48.2 60.2v1.2" {...toes} />
              </g>
            </g>
            {/* Napping, curled up in a ball: its back and haunch behind the head, which rests on its paws. */}
            <g className="av-nap" opacity="0">
              <path d="M12.4 60.8C10 53.6 13.4 45.4 20.6 41.2C27.8 37 38.4 35.8 46.4 39.2C54.6 42.6 58.8 49.8 58 56.4C57.6 59.2 56 60.8 53.4 60.8Z" fill={navy} />
              <path d="M42.8 41.6C51 43.6 55.4 49.6 54.2 56" {...round} stroke={m.navyLight} strokeWidth="0.9" opacity="0.55" />
            </g>
            <g className="av-head">
              <MewbyHead uid={uid} k="f" url={url} />
            </g>
            {/* Its front legs, before the head so a raised paw shows in front of its cheek. */}
            <g className="av-up">
              <g className="av-arms">
                {[0, 1].map((i) => {
                  const LEG = 'M21.7 43C21.7 41.2 23.2 39.7 25 39.7C26.8 39.7 28.3 41.2 28.3 43L28.2 57.8L21.8 57.8Z';
                  const cx = i ? 39.2 : 24.8;
                  return (
                    <g className={i ? 'av-arm-right' : 'av-arm-left'} key={i}>
                      <path d={i ? mirror(LEG) : LEG} fill={navy} />
                      <ellipse cx={cx} cy="58.9" rx="3.9" ry="2.6" fill={white} />
                      <path d={`M${cx - 1.5} 59.9v1.3M${cx + 1.5} 59.9v1.3`} {...toes} />
                      <g className={i ? 'av-palm-right' : 'av-palm'} opacity="0">
                        <ellipse cx={cx} cy="58.4" rx="2.1" ry="1.6" fill={pad} />
                        <circle cx={cx - 2.1} cy="60.4" r="0.8" fill={pad} />
                        <circle cx={cx} cy="61.1" r="0.8" fill={pad} />
                        <circle cx={cx + 2.1} cy="60.4" r="0.8" fill={pad} />
                      </g>
                    </g>
                  );
                })}
              </g>
              {/* Cross: forelegs folded over its chest, elbows out past its sides, white paws tucked in. */}
              <g className="av-crossed" opacity="0">
                <path d="M44.4 44.4C46 44.6 47.4 46 47.2 47.8C47 49.6 45.6 50.6 44 50.6C36 50.6 30 51.4 25.6 51.8C24 52 22.6 50.8 22.6 49.2C22.6 47.6 23.8 46.6 25.4 46.4C31 45.8 38 44.2 44.4 44.4Z" fill={leg} />
                <ellipse cx="24.8" cy="49.6" rx="3.2" ry="2.5" fill={white} />
                <path d="M19.6 41C22 40.4 30 42 37.8 43C39.6 43.2 40.6 44.6 40.4 46.2C40.2 47.8 38.8 48.8 37.2 48.6C30 47.8 22.6 47.6 19.4 47.2C17.6 47 16.4 45.6 16.6 44C16.8 42.4 18 41.4 19.6 41Z" fill={navy} />
                <ellipse cx="39.4" cy="45.8" rx="3.3" ry="2.7" fill={white} />
                <path d="M40.6 44.2v1.2M40.8 46.4v1.2" {...toes} />
              </g>
            </g>
            {/* Napping: its white paws tucked under its chin, and its tail wrapped round before them. */}
            <g className="av-nap-front" opacity="0">
              <ellipse cx="19.4" cy="55.4" rx="3.7" ry="2.5" fill={white} />
              <ellipse cx="27.6" cy="56.2" rx="3.7" ry="2.5" fill={white} />
              <path d="M18 56.6v1.1M20.8 56.6v1.1M26.2 57.4v1.1M29 57.4v1.1" {...toes} />
              <path d="M57.6 54.4C58.6 58.4 55.4 60.2 49 60C43 59.8 38.4 59.4 34.6 58.6" {...round} stroke={m.navyDeep} strokeWidth="3.6" opacity="0.35" transform="translate(0 0.9)" />
              <path d="M57.6 54.4C58.6 58.4 55.4 60.2 49 60C43 59.8 38.4 59.4 34.6 58.6" {...round} stroke={url('wrap')} strokeWidth="3.8" />
              <path d="M55.4 57.6C53.6 58.6 51.4 58.8 49 58.7C44 58.6 40 58.2 36.6 57.6" {...round} stroke={m.navyLight} strokeWidth="0.75" opacity="0.65" />
              <g className="av-dream">
                <path d="M34.6 58.6C32.2 58 31 56.2 31.8 54.4C32.4 53.2 33.8 53 34.6 53.8" {...round} stroke={m.navyDeep} strokeWidth="3.6" opacity="0.35" transform="translate(0.4 0.9)" />
                <path d="M34.6 58.6C32.2 58 31 56.2 31.8 54.4C32.4 53.2 33.8 53 34.6 53.8" {...round} stroke={m.wrapTip} strokeWidth="3.8" />
                <path d="M32.6 56.6C32.2 55.8 32.4 54.8 33 54.4" {...round} stroke={m.navyLight} strokeWidth="0.7" opacity="0.7" />
              </g>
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
              <Tail d={SIDE_TAIL} url={url} />
            </g>
            <g className="av-leg-bf">
              <g transform="translate(5.6 0)">
                <path d={HAUNCH} fill={far} />
                <path d={SHANK} fill={far} />
                <ellipse cx="19.9" cy="60.3" rx="2.9" ry="1.4" fill={m.farPaw} />
              </g>
            </g>
            <g className="av-leg-ff">
              <g transform="translate(-4.4 0)">
                <path d={FORELEG} fill={far} />
                <ellipse cx="41.6" cy="60.3" rx="2.9" ry="1.4" fill={m.farPaw} />
              </g>
            </g>
            <path d={SIDE_BODY} fill={url('side')} />
            <path d={SIDE_BODY} fill="none" stroke={url('rim')} strokeWidth="1.8" clipPath={url('side-body')} />
            <path d="M16.4 48.4C20 50.4 24 49.6 27.4 49.6C31.4 49.6 36 51 40.6 50.8C43 50.6 44.8 49.8 46.2 48.4C45 50.4 43 51.6 40.4 51.6C35.2 51.8 30.6 50.6 26.6 50.4C22.8 50.2 19.6 51.4 16.8 50.4Z" fill={m.navyDeep} opacity="0.45" />
            <path d="M41.4 36.2C45.2 37 47.8 39.8 47.8 44C47.8 47.4 46 50.2 43 51.4C41.6 49 40.8 46 40.6 42.6C40.5 40.2 40.8 38 41.4 36.2Z" fill={white} />
            <g className="av-leg-bn">
              <path d={HAUNCH} fill={url('side')} />
              <path d="M24.4 38.8C26.8 41 27 45 24.8 48.6" {...round} stroke={m.navyDeep} strokeWidth="0.8" opacity="0.5" />
              <path d="M16.2 40.6C17.2 38.6 19.2 37.4 21.4 37.6" {...round} stroke={m.navyLight} strokeWidth="0.8" opacity="0.6" />
              <path d={SHANK} fill={leg} />
              <path d={BOOT} fill={white} />
              <ellipse cx="19.9" cy="60.3" rx="3.1" ry="1.5" fill={white} />
            </g>
            <g className="av-leg-fn">
              <path d={FORELEG} fill={leg} />
              <path d={MITTEN} fill={white} />
              <ellipse cx="41.6" cy="60.3" rx="3.1" ry="1.5" fill={white} />
            </g>
            <g className="av-side-head">
              <g transform="translate(19.8 10.8) scale(0.8)">
                <MewbyHead uid={uid} k="s" url={url} turned />
              </g>
            </g>
            <Zs />
          </g>
        </g>
      </g>
    </>
  );
}

export const companion: Avatar = {
    id: 'cat',
    name: 'Mewby',
    about: 'The cat',
    eyes: mewbyEyes,
    travel: { x: 1.3, y: 1 },
    dilate: { x: 0.7, y: 0.06 },
    pivot: [32, 34],
    Art: MewbyArt,
    lively: true,
    gait: 'quadruped',
    glow: true,
  };
