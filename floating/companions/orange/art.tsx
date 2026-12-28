import './life.css';
import { C, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- Orange, the amber-eyed tabby: an adult orange tabby cat, whole, sitting up tall and facing us ----------
   Drawn from the user's own picture of their cat (an anime-style painted orange tabby leaping for joy). Painted rather
   than flat, like Ginger and Mewby: warm orange fur, golden where the light falls from the upper left, deeper rust at the
   edges away from it, and rust-red tabby stripes (short marks on the brow, bands on the cheeks, chevrons on the flanks,
   bands across the legs and rings down a long thin tail that ends in a dark brown tip); cream on the muzzle, the lower
   cheeks, the chin and throat and in a long bib down its chest to the belly; big upright ears set a little outward,
   pink inside with fluffy cream tufts and fine hairs at the tips; large amber eyes, brown at the top and gold below,
   big pupils, two glints, a heavy dark liner flicking out at each outer corner, a few lashes and a fine brow; a small
   pink nose, long white whiskers on the muzzle and above the eyes. An adult beside Ginger: slender and long-limbed, a
   smaller head on a long neck, a deep chest, long legs and a long thin tail. Its own gradients, so no av-fur.
   Its life in the bubble (Cat.tsx, ../life.css, ../gaits/quadruped.css, ./life.css): it breathes (av-breath), its
   tail sways (or-sway) and swishes (av-tail). The sitting body (or-sit) is in two layers, av-up behind the head (tail,
   body, cream bib, the haunches and hind paws av-seat) and av-up before it (its long straight forelegs, av-arms, so a
   raised paw shows before its cheek: av-arm-left waves and stretches with its pink pad av-palm, and both rise in the
   dance, the right one's pad av-palm-right). Its jump is the leap in the picture (or-leap, in both layers, shown in
   place of or-sit by ./life.css): springing up, eyes wide and grinning, one forepaw curled at its chest, the other
   foreleg hanging across its belly, one hind leg hanging straight and the other bent, its tail curling out at its
   side. Parts only the life shows start hidden: hind legs to dance on (av-stance, av-step); for a nap, curled up long
   and low (av-nap behind its head, which settles low at the front; before it, av-nap-front, its paws tucked under its
   chin and its striped tail wrapped round before them, the dark tip twitching in a dream, av-dream), eyes shut
   (av-shut), Zs (av-zzz) and a bubble at its nose (av-bubble); its open grin (av-grin: a wide red mouth, a pink tongue
   and two small fangs, as in the picture), notes to hum (av-notes).
   Standing and strolling it turns side on, a long lean figure on four long legs (av-side, ../gaits/quadruped.css): its
   head held up on a long neck, turned three quarters to us wearing the same face (av-side-head), its long tail up
   with a curl at the tip (av-side-tail), and four legs, near and far, front and back (av-leg-fn, av-leg-ff, av-leg-bn,
   av-leg-bf), all riding on av-side-bob. Cross, a cat's cross (./life.css): it stays side on and arches its back high
   (or-arch in place of or-level), bristling (or-puff: a ruff along its back and round its cheeks, its tail puffed up
   straight while the sleek tail or-sleek goes), ears laid back, its head ducked (or-duck), heavy brows over narrowed
   eyes (av-glare), a frown (av-frown), stamping its near forepaw (av-stomp). */

export const orangeEyes: EyeSpec[] = [26.6, 37.4].map((cx) => ({
  cx,
  cy: 20.2,
  rx: 2.7,
  ry: 3,
  pupil: { rx: 1.5, ry: 2.05 },
  glint: { dx: -0.85, dy: -1.15, r: 0.95 },
  glint2: { dx: 0.95, dy: 1.25, r: 0.45 },
}));

/** Sampled from the user's picture. */
export const ORANGE = {
  light: '#ffc47a',
  fur: '#f2903f',
  deep: '#c9622b',
  shadow: '#8a3a1c',
  stripe: '#c2471d',
  farLight: '#d97a37',
  farDeep: '#97431f',
  cream: '#fff6de',
  creamMid: '#fbe6bc',
  creamShade: '#e2bf92',
  farCream: '#d6b48b',
  earLight: '#fbb6a2',
  earDeep: '#d8766a',
  tuft: '#fdf0dc',
  noseLight: '#ffa3a8',
  nose: '#ea646e',
  noseDeep: '#bd4450',
  irisLight: '#f8d062',
  iris: '#d08f28',
  irisDeep: '#6a3a1a',
  irisRim: '#4a2410',
  pupil: '#1c0e09',
  white: '#fffdf8',
  whiteShade: '#eadfd0',
  liner: '#2a1c19',
  blush: '#ff8a7a',
  pad: '#ffc6c2',
  padDeep: '#e68a8e',
  toe: '#a8522a',
  line: '#7a3420',
  happy: '#2f1b16',
  shut: '#4a2a1e',
  mouth: '#8c2432',
  mouthDeep: '#3e0a14',
  tongue: '#f6848b',
  tongueDeep: '#d05e6a',
  brow: '#5a2412',
  browRim: '#d0743a',
  whisker: '#fffaf0',
  tip: '#3b1d14',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

type Url = (n: string) => string;
const f = (n: number) => +n.toFixed(2);

// The head, drawn facing us: a smaller head than Ginger's, wide at the cheeks with a fluffy tuft either side. Side on,
// the same head is drawn smaller and turned three quarters toward the way it walks: each feature slides right (and the
// far ones narrow), so the face and its moods are the same cat's.
const HEAD =
  'M32 11C25.6 11 20.6 14.6 19.8 20C19.5 22 19.2 23.6 18.2 25.2Q19.6 25.5 20.5 25.9Q19.8 27.1 19 28.1Q20.8 28.3 22.3 28.3C24.5 30.6 27.8 31.8 32 31.8C36.2 31.8 39.5 30.6 41.7 28.3Q43.2 28.3 45 28.1Q44.2 27.1 43.5 25.9Q44.4 25.5 45.8 25.2C44.8 23.6 44.5 22 44.2 20C43.4 14.6 38.4 11 32 11Z';
const HEAD_SHADE =
  'M22.3 28.3C24.5 30.6 27.8 31.8 32 31.8C36.2 31.8 39.5 30.6 41.7 28.3C38.8 30.2 35.6 30.9 32 30.9C28.4 30.9 25.2 30.2 22.3 28.3Z';
// Big upright ears, set a little outward: pink inside, fluffy cream tufts at the base, a golden rim, fine hairs at the tip.
const EAR = 'M19.5 20.6C18.7 15 18.3 9.4 18.6 4.8C18.7 3.4 19.8 2.9 20.8 3.6C24 6 27 9 29.6 12.8Z';
const EAR_IN = 'M20.8 17.4C20.4 13.4 20.2 9.8 20.4 7C20.5 6.3 21.1 6.1 21.6 6.5C23.8 8.4 25.8 10.6 27.6 13.2Z';
const EAR_TUFT =
  'M20.9 17.8C21 15.4 21.1 13 21.6 10.8C21.9 12.4 22.2 13.6 22.7 14.6C23 12.6 23.6 11 24.4 9.8C24.4 11.6 24.4 12.9 24.7 14C25.5 12.9 26.5 12.3 27.6 12.1C26.9 13.9 26.7 15.3 26.9 16.6Z';
const EAR_FLUFF = 'M21.6 16.4Q21.8 14.2 22.2 12.6M23.4 15.8Q23.8 13.6 24.4 12.2M25 15.6Q25.8 14.4 26.8 13.6';
const EAR_RIM = 'M19.2 18.6C18.6 14.2 18.5 9.6 18.8 5.2';
const EAR_HAIRS = 'M19.7 3.3L19.3 1.5M20.5 3.4L20.9 1.7M19 4.2L18.3 2.8';
// Cream from the nose out over the muzzle, the lower cheeks and the chin (clipped to the head).
const CREAM =
  'M32 21.4C33.4 21.4 34.2 22.6 35 23.4C36.6 24.6 39.6 24.4 42.4 25.2C44.2 25.7 45.6 26.6 46.4 27.6L46.4 33L17.6 33L17.6 27.6C18.4 26.6 19.8 25.7 21.6 25.2C24.4 24.4 27.4 24.6 29 23.4C29.8 22.6 30.6 21.4 32 21.4Z';
const CHEEK_STRIPES = 'M18.9 21Q20.9 21.2 22.4 22.3M18.6 23.6Q20.4 23.7 21.7 24.6';
const BROW_STRIPES =
  'M29 12.3Q29.4 13.5 29.9 14.5M31.2 11.6Q31.3 12.9 31.5 14M32.8 11.6Q32.7 12.9 32.5 14M35 12.3Q34.6 13.5 34.1 14.5M26.2 12.9Q26.6 13.7 27.2 14.3M37.8 12.9Q37.4 13.7 36.8 14.3';
const NOSE = 'M31 22.9H33C33.6 22.9 33.9 23.5 33.5 24L32.5 24.9C32.2 25.1 31.8 25.1 31.5 24.9L30.5 24C30.1 23.5 30.4 22.9 31 22.9Z';
const HAPPY = 'M29.8 21Q26.8 17.2 23.4 20.2L22.2 19.4';
const SHUT = 'M29.8 20Q26.6 22.8 23.4 20L22.3 19.3';
const WHISKERS = 'M28.4 25L14 23.2M28.6 25.8L13.4 26.4M28.8 26.6L14.6 29.4';
const BROW_WHISKERS = 'M24.4 16.4Q23.2 14.2 22.2 12.4M25.8 16Q25.2 14 24.9 12.2';
// Cross: the eye cut flat by a lid slanting down to the nose, the pupil narrowed, a heavy brow pressing on it.
const GLARE_EYE = 'M23 18.6L30.2 20.8C30 22.6 28.4 23.6 26.6 23.6C24.4 23.6 22.8 21.6 23 18.6Z';
const GLARE_BROW =
  'M21.8 17.2C25.4 16.6 28.8 18 31.4 20C31.7 20.8 31.1 21.5 30.3 21.3C27.7 20.3 25.1 19.5 22.4 19.1C21.4 18.9 21.2 17.6 21.8 17.2Z';
const GLARE_RIM = 'M22 17.1C25.4 16.6 28.8 18 31.4 20M31.2 18.6C31.6 18 31.6 17.3 31.4 16.6';

/** A spiky ruff along part of an ellipse (angles in degrees, 0 to the right, 90 down), closed through its middle. */
function ruff(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number, out: number) {
  let d = '';
  for (let i = 0; i <= n * 2; i++) {
    const a = ((a0 + ((a1 - a0) * i) / (n * 2)) * Math.PI) / 180;
    const k = i % 2 ? 1 + out : 0.9;
    d += `${i ? 'L' : 'M'}${f(cx + Math.cos(a) * rx * k)} ${f(cy + Math.sin(a) * ry * k)}`;
  }
  return `${d}L${cx} ${cy}Z`;
}

/** Short tabby bands across a limb running from (x0, y0) to (x1, y1): one at each fraction t, reaching a to its left
 *  (facing down the limb, its lit side) and b to its right, bowed a little up the limb. */
function bands(x0: number, y0: number, x1: number, y1: number, ts: number[], a: number, b: number, bend = 0.5) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  return ts
    .map((t) => {
      const cx = x0 + dx * t;
      const cy = y0 + dy * t;
      return `M${f(cx - uy * a)} ${f(cy + ux * a)}Q${f(cx - ux * bend)} ${f(cy - uy * bend)} ${f(cx + uy * b)} ${f(cy - ux * b)}`;
    })
    .join('');
}

/** A transform that slides a feature dx to the right, narrowing it about x = cx when s < 1. */
const slide = (dx: number, cx = 0, s = 1) =>
  s === 1 ? (dx ? `translate(${dx} 0)` : undefined) : `translate(${cx + dx} 0) scale(${s} 1) translate(${-cx} 0)`;

const FRONT = { earL: 0, earR: 0, eyeL: 0, eyeR: 0, far: 1, mid: 0, blushL: 0, blushR: 0, whiskL: 0, whiskR: 0, whiskS: 1, stripeL: 0, stripeR: 0 };
const TURNED = { earL: 1.8, earR: 1, eyeL: 2, eyeR: 1.5, far: 0.8, mid: 2.9, blushL: 1.8, blushR: 0.9, whiskL: 2.2, whiskR: 2.6, whiskS: 0.7, stripeL: 1, stripeR: 0.45 };

/** The eye's opening, its heavy upper liner flicking out at the outer corner, lashes, lower lid and fine brow, for an
 *  eye whose iris is e; out is -1 for the left eye (its outer corner to the left), w narrows a turned far eye. */
function eyeParts(e: EyeSpec, out: number, w: number) {
  const X = (d: number) => f(e.cx + out * d * w);
  const Y = (d: number) => f(e.cy + d);
  return {
    white: `M${X(-3.1)} ${Y(0.5)}C${X(-2.6)} ${Y(-2.6)} ${X(2.4)} ${Y(-3.6)} ${X(3.7)} ${Y(-0.5)}C${X(3.2)} ${Y(3.2)} ${X(-2.2)} ${Y(4.4)} ${X(-3.1)} ${Y(0.5)}Z`,
    liner: `M${X(-3.35)} ${Y(0.75)}C${X(-2.9)} ${Y(-3.1)} ${X(2.4)} ${Y(-4.7)} ${X(4.3)} ${Y(-1.6)}L${X(5.6)} ${Y(-2.7)}L${X(4.5)} ${Y(-0.3)}L${X(3.7)} ${Y(-0.5)}C${X(2.4)} ${Y(-3.6)} ${X(-2.6)} ${Y(-2.6)} ${X(-3.1)} ${Y(0.5)}Z`,
    lashes: `M${X(1.3)} ${Y(-3.2)}L${X(1.7)} ${Y(-4.3)}M${X(2.6)} ${Y(-2.8)}L${X(3.3)} ${Y(-3.9)}`,
    lower: `M${X(3.6)} ${Y(0)}C${X(3.1)} ${Y(2.9)} ${X(0.4)} ${Y(3.7)} ${X(-1.4)} ${Y(3.2)}`,
    brow: `M${X(-2.2)} ${Y(-5)}Q${X(0.6)} ${Y(-6.1)} ${X(3.3)} ${Y(-5.1)}`,
  };
}

/** Its eyes: a white almond under a heavy liner, the amber iris and big pupil (with its glints) following the pointer
 *  inside it, the lid's shadow across the top, all inside av-eye so they blink together. */
function OrangeEyes({ uid, eyes, url, far }: { uid: string; eyes: EyeSpec[]; url: Url; far: number }) {
  const o = ORANGE;
  const clip = (i: number) => `${uid}-or-eye-${i}`;
  const parts = eyes.map((e, i) => eyeParts(e, i ? 1 : -1, i ? far : 1));
  return (
    <>
      <defs>
        {parts.map((p, i) => (
          <clipPath id={clip(i)} key={i}>
            <path d={p.white} />
          </clipPath>
        ))}
      </defs>
      <g className="av-eyes">
        {eyes.map((e, i) => {
          const p = parts[i];
          const w = i ? far : 1;
          return (
            <g className="av-eye" key={i}>
              <path d={p.white} fill={url('white')} />
              <g clipPath={`url(#${clip(i)})`}>
                <g className={i ? 'av-look-right' : 'av-look-left'}>
                  <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={url('iris')} stroke={o.irisRim} strokeWidth="0.35" />
                  <ellipse className="av-pupil" cx={e.cx} cy={e.cy + 0.1} rx={e.pupil!.rx} ry={e.pupil!.ry} fill={o.pupil} />
                  <circle cx={e.cx + e.glint.dx * w} cy={e.cy + e.glint.dy} r={e.glint.r} fill={C.white} />
                  {e.glint2 && <circle cx={e.cx + e.glint2.dx * w} cy={e.cy + e.glint2.dy} r={e.glint2.r} fill={C.white} opacity="0.85" />}
                </g>
                <ellipse cx={e.cx} cy={e.cy - 3.4} rx={4.4 * w} ry="1.9" fill={o.irisDeep} opacity="0.3" />
              </g>
              <path d={p.lower} {...round} stroke={o.deep} strokeWidth="0.35" opacity="0.7" />
              <path d={p.liner} fill={o.liner} />
              <path d={p.lashes} {...round} stroke={o.liner} strokeWidth="0.4" />
            </g>
          );
        })}
      </g>
      <path className="or-brow" d={parts.map((p) => p.brow).join('')} {...round} stroke={o.brow} strokeWidth="0.38" opacity="0.75" />
    </>
  );
}

/** The head with its ears and face; `turned` draws it three quarters toward the right, for the side figure.
 *  `uid` names its own clips (the side head gets its own), `url` the drawing's gradients. */
function OrangeHead({ uid, url, turned }: { uid: string; url: Url; turned?: boolean }) {
  const o = ORANGE;
  const t = turned ? TURNED : FRONT;
  const eyes = orangeEyes.map((e, i) =>
    i
      ? { ...e, cx: e.cx + t.eyeR, rx: e.rx * t.far, pupil: { rx: e.pupil!.rx * t.far, ry: e.pupil!.ry } }
      : { ...e, cx: e.cx + t.eyeL },
  );
  const left = slide(t.eyeL);
  const right = slide(t.eyeR, 37.4, t.far);
  const mid = slide(t.mid);
  const fur = url('fur');
  const headClip = `url(#${uid}-or-head)`;
  const stripe = { ...round, stroke: o.stripe, strokeWidth: 0.95, opacity: 0.7 };
  return (
    <>
      <defs>
        <clipPath id={`${uid}-or-head`}>
          <path d={HEAD} />
        </clipPath>
        {[0, 1].map((i) => (
          <clipPath id={`${uid}-or-glare-${i}`} key={i}>
            <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} />
          </clipPath>
        ))}
      </defs>
      {[0, 1].map((i) => (
        <g transform={i ? slide(t.earR, 39, t.far) : slide(t.earL)} key={i}>
          <g className={`av-ear ${i ? 'av-ear-right' : 'av-ear-left'}`}>
            <path d={i ? mirror(EAR) : EAR} fill={fur} />
            <path d={i ? mirror(EAR_IN) : EAR_IN} fill={url('ear')} />
            <path d={i ? mirror(EAR_TUFT) : EAR_TUFT} fill={url('cream')} opacity="0.95" />
            <path d={i ? mirror(EAR_FLUFF) : EAR_FLUFF} {...round} stroke={o.creamShade} strokeWidth="0.3" opacity="0.8" />
            <path d={i ? mirror(EAR_RIM) : EAR_RIM} {...round} stroke={o.light} strokeWidth="0.5" opacity="0.85" />
            <path d={i ? mirror(EAR_HAIRS) : EAR_HAIRS} {...round} stroke={o.fur} strokeWidth="0.28" />
          </g>
        </g>
      ))}
      {/* Cross, its cheek fur bristles. */}
      <path className="or-puff" opacity="0" d={ruff(32, 22.6, 13.8, 9.6, 140, 222, 5, 0.16) + ruff(32, 22.6, 13.8, 9.6, -42, 40, 5, 0.16)} fill={fur} />
      <path d={HEAD} fill={fur} />
      <g clipPath={headClip}>
        <path d={CREAM} transform={slide(t.mid, 32, turned ? 0.9 : 1)} fill={url('cream')} />
        <g transform={slide(t.stripeL)}>
          <path d={CHEEK_STRIPES} {...stripe} />
        </g>
        <g transform={slide(t.stripeR, 46, t.far)}>
          <path d={mirror(CHEEK_STRIPES)} {...stripe} />
        </g>
        <path d={HEAD} fill="none" stroke={url('rim')} strokeWidth="1.8" />
      </g>
      <path d={HEAD_SHADE} fill={o.creamShade} opacity="0.7" />
      <ellipse cx="25.6" cy="14.6" rx="5.2" ry="2.4" transform="rotate(-20 25.6 14.6)" fill={url('sheen')} />
      <path className="av-back" d={BROW_STRIPES} transform={slide(t.eyeL)} {...round} stroke={o.stripe} strokeWidth="0.9" opacity="0.8" />
      <g className="av-face">
        <OrangeEyes uid={uid} eyes={eyes} url={url} far={t.far} />
        <path className="av-happy" d={HAPPY} transform={left} {...round} stroke={o.happy} strokeWidth="1.2" />
        <path className="av-happy" d={mirror(HAPPY)} transform={right} {...round} stroke={o.happy} strokeWidth="1.2" />
        <path className="av-shut" opacity="0" d={SHUT} transform={left} {...round} stroke={o.shut} strokeWidth="1.1" />
        <path className="av-shut" opacity="0" d={mirror(SHUT)} transform={right} {...round} stroke={o.shut} strokeWidth="1.1" />
        <g className="av-glare" opacity="0">
          {[0, 1].map((i) => (
            <g key={i} transform={i ? right : left}>
              <g className="av-eye">
                <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} fill={url('iris')} />
                <g clipPath={`url(#${uid}-or-glare-${i})`}>
                  <g className={i ? 'av-look-right' : 'av-look-left'}>
                    <ellipse cx={i ? 37.6 : 26.4} cy="21.6" rx="0.95" ry="1.9" fill={o.pupil} />
                  </g>
                </g>
                <circle cx={i ? 38.4 : 25.6} cy="21" r="0.42" fill={C.white} />
              </g>
              <path d={i ? mirror(GLARE_BROW) : GLARE_BROW} fill={o.brow} />
              <path d={i ? mirror(GLARE_RIM) : GLARE_RIM} {...round} stroke={o.browRim} strokeWidth="0.45" />
            </g>
          ))}
        </g>
        <g className="av-blush">
          <g transform={slide(t.blushL)}>
            <ellipse cx="22.4" cy="25.4" rx="2.1" ry="1.2" fill={url('blush')} opacity="0.4" />
          </g>
          <g transform={slide(t.blushR, 41.6, t.far)}>
            <ellipse cx="41.6" cy="25.4" rx="2.1" ry="1.2" fill={url('blush')} opacity="0.4" />
          </g>
        </g>
        <g transform={mid}>
          <path d={NOSE} fill={url('nose')} />
          <ellipse cx="31.6" cy="23.3" rx="0.6" ry="0.26" fill={C.white} opacity="0.75" />
          <g fill={o.deep} opacity="0.5">
            <circle cx="29.3" cy="25" r="0.17" />
            <circle cx="28.5" cy="25.6" r="0.17" />
            <circle cx="29.5" cy="25.9" r="0.17" />
            <circle cx="34.7" cy="25" r="0.17" />
            <circle cx="35.5" cy="25.6" r="0.17" />
            <circle cx="34.5" cy="25.9" r="0.17" />
          </g>
          <path className="av-smile" d="M32 25v.6m0 0c-.4.9-1.6 1.1-2.3.5m2.3-.5c.4.9 1.6 1.1 2.3.5" {...round} stroke={o.line} strokeWidth="0.55" />
          {/* Its grin, as in the picture: wide open, a dark red mouth, a pink tongue and two small white fangs. */}
          <g className="av-grin" opacity="0">
            <path d="M28.2 25.6Q32 26.8 35.8 25.6C35.6 28.8 34 30.8 32 30.8C30 30.8 28.4 28.8 28.2 25.6Z" fill={url('mouth')} />
            <path d="M29.4 28.9C30.2 27.8 33.8 27.8 34.6 28.9C34 30.2 33 30.8 32 30.8C31 30.8 30 30.2 29.4 28.9Z" fill={o.tongue} />
            <path d="M32 28.5V29.9" {...round} stroke={o.tongueDeep} strokeWidth="0.3" />
            <path d="M29.2 25.9L29.85 27.4L30.5 26.15ZM34.8 25.9L34.15 27.4L33.5 26.15Z" fill={C.white} />
            <path d="M32 24.9v.9M28.2 25.6Q30.4 26.4 32 25.8Q33.6 26.4 35.8 25.6" {...round} stroke={o.line} strokeWidth="0.45" />
          </g>
          <path className="av-frown" opacity="0" d="M32 25V25.9M30 27.6Q32 25.8 34 27.6" {...round} stroke={o.line} strokeWidth="0.65" />
          {/* Napping: a little bubble from its nose, growing as it breathes out. */}
          <g className="av-bubble" opacity="0">
            <circle cx="35.6" cy="23.2" r="2.3" fill={url('bubble')} stroke={o.bubbleRim} strokeWidth="0.35" />
            <path d="M34.5 22.1Q34.9 21.4 35.7 21.3" {...round} stroke={C.white} strokeWidth="0.5" />
          </g>
        </g>
        <path d={WHISKERS + BROW_WHISKERS} transform={slide(t.whiskL)} {...round} stroke={o.whisker} strokeWidth="0.3" opacity="0.95" />
        <path d={mirror(WHISKERS + BROW_WHISKERS)} transform={slide(t.whiskR, 39, t.whiskS)} {...round} stroke={o.whisker} strokeWidth="0.3" opacity="0.95" />
      </g>
    </>
  );
}

// The sitting body: tall and slim, a long neck into a deep chest, haunches either side at the foot, a cream bib.
const BODY =
  'M32 27.4C27.8 27.4 25.8 29.6 25.4 32.6C25 35.6 23.4 38 22.6 41.6C21.6 46.2 20.8 51.4 21 55.6C21.2 59.4 23.2 60.8 26 60.8H38C40.8 60.8 42.8 59.4 43 55.6C43.2 51.4 42.4 46.2 41.4 41.6C40.6 38 39 35.6 38.6 32.6C38.2 29.6 36.2 27.4 32 27.4Z';
const CHEST =
  'M32 28.8C35.6 28.8 37.8 31.4 38.2 35.2C38.6 39.4 37.4 43.6 36 47.6C35 50.6 33.8 53.6 32 56.4C30.2 53.6 29 50.6 28 47.6C26.6 43.6 25.4 39.4 25.8 35.2C26.2 31.4 28.4 28.8 32 28.8Z';
// Fluffy tufts at the bib's edges.
const TUFTS = 'M26.1 38L24.9 39.6L26.6 39.5ZM26.6 41.6L25.5 43.4L27.2 43.1ZM37.9 38L39.1 39.6L37.4 39.5ZM37.4 41.6L38.5 43.4L36.8 43.1Z';
const FORELEG = 'M25.8 42.2C25.8 40.6 26.9 39.6 28.2 39.6C29.5 39.6 30.6 40.6 30.6 42.2L30.5 58.6L25.9 58.6Z';
// Its leap, the picture's pose: a longer body, slimmer at the hips, with the cream running down to its belly.
// It reaches below the ground line: it shows only in the air (./life.css), where the jump lifts it 12 units.
const LEAP_BODY =
  'M32 27.4C27.8 27.4 25.6 29.6 25.2 32.6C24.8 35.4 22.8 37.6 22.4 41.4C22 45.4 22.6 49.8 23.6 53.4C24.8 57.2 27.4 58.8 30.4 58.6C33.8 58.4 36.6 56.6 37.8 53.4C39.2 49.6 41.2 44.6 41.8 40.4C42.2 36.6 40.2 34.8 39 32.6C38.4 29.6 36.2 27.4 32 27.4Z';
const LEAP_CHEST =
  'M32 28.8C35.6 28.8 37.8 31.4 38.2 35.2C38.6 39 37.2 42.4 36.2 45.8C35.4 49.2 35 52.6 33.4 56.2C32.6 57.6 31.4 57.6 30.6 56.2C29 52.6 28.6 49.2 27.8 45.8C26.8 42.4 25.4 39 25.8 35.2C26.2 31.4 28.4 28.8 32 28.8Z';
const LEAP_TUFTS = 'M26.3 41.4L25.2 43.2L26.9 42.9ZM37.3 41.2L38.4 42.9L36.7 42.8ZM28.4 46L27.6 47.6L29 47.2ZM35.6 45.8L36.5 47.4L35 47.1Z';
const LEAP_TAIL = 'M23.8 53C19 52.2 14.4 53.4 12.4 56.6C10.8 59.2 11.4 62.4 14 63.4C15.8 64.1 18 63.6 19.6 62.4';
const LEAP_SHANK = 'M23 56.6C24.2 56 26.2 56 27.2 56.6L26.6 64.4L24 64.4Z';
// The dance's hind legs.
const STANCE_SHANK = 'M23.2 53.4C24.4 52.8 26.2 52.8 27.2 53.4L26.7 58.6L23.9 58.6Z';
// Side on: a long lean body with a deep chest and a tucked-up waist, on long legs; the hind leg its haunch (blending
// into the body) and the shank below it, the foreleg long and slim; the head held up on a long neck.
const SIDE_BODY =
  'M18.4 34.6C25 33.4 33 33.2 39.4 33.4C44.2 33.6 47.2 36.6 47 40.6C46.8 44 44.8 46.2 41.2 46.4C36.8 46.6 32.2 44.6 28 44.4C24.8 44.2 22.2 45.8 19 45.4C15.8 45 13.6 42.6 13.8 39.6C14 37 15.8 35.2 18.4 34.6Z';
const SIDE_NECK = 'M35.6 36C36.8 31 39.6 26.6 43.6 24.6L51.4 25.6C51.6 30.4 50.4 35.6 47.2 40.6C44 41 39 39.2 35.6 36Z';
const THROAT = 'M50.2 27C51.7 29.2 51.7 32.6 50.7 35.6C49.7 38.6 48 41.6 45.8 44.4C45.6 39.6 47.2 32.6 50.2 27Z';
// Cross: the same body with its back arched high, the belly drawn up under it.
const ARCH =
  'M14.6 45.2C12.6 39.4 13.8 31.6 18.2 27C21.8 23.2 27.8 22.4 32.8 25C39 28.4 45 34.6 46.6 40C47.4 43.6 45.2 46.6 41.4 46.8C38 47 36 45 34.2 42.4C32.4 39.8 29.2 39.2 26.6 41C24.4 42.6 23.2 46.2 19.8 46.4C17.6 46.5 15.2 46.6 14.6 45.2Z';
const HAUNCH = 'M14 39.6C14.2 35.8 17.6 34 21.2 34.8C24.8 35.6 26.4 38.8 25.6 42.4C25 45.4 23.4 47.6 21.6 49.2L17.6 49.2C15.4 46.8 13.8 43.4 14 39.6Z';
const SHANK = 'M17.4 46.4C18.8 45.8 20.8 45.8 22.2 46.4L21.4 58.6C21.4 59.8 20.8 60.5 19.8 60.6H19C18.2 60.5 17.8 59.8 17.8 58.6Z';
const SIDE_LEG = 'M38.6 40.4C38.6 39.2 39.8 38.4 41.2 38.4C42.6 38.4 43.6 39.2 43.6 40.4L42.8 58.6C42.8 59.8 42.2 60.5 41.2 60.6H40.4C39.6 60.5 39.2 59.8 39.2 58.6Z';
// The nap: curled up long and low behind its head, its tail wrapped round before its paws, the dark tip by its chin.
const NAP = 'M13.4 60.8C11.4 55.4 13.6 49 19.4 45.4C25.6 41.6 35.6 40.4 43.8 42.4C52.2 44.6 57.4 50.4 56.8 56.6C56.6 59.2 55 60.8 52.6 60.8Z';
const NAP_TAIL = 'M55.4 54.6C57.2 58.4 54.6 60.4 49 60.4C42.4 60.4 35.6 60.4 30 60.1';
const NAP_TIP = 'M30 60.1C27.6 60 25.4 59.6 24.4 58';
// Its tails: sitting, curling up at its side; side on, up behind it with a curl at the tip; cross, puffed up straight.
const TAIL = 'M41.6 59.4C46.8 60.4 52 59.4 54.2 54.6C55.8 51 55.6 46.6 53.8 43.2C52.8 41.4 51 40.8 50 42';
const SIDE_TAIL = 'M15.6 36.4C10.6 36.4 7.4 32.6 7.4 27C7.4 22.4 9.6 19.2 12.6 19C14.4 18.9 15.4 20 15.2 21.4';
const PUFF_TAIL = 'M16.4 36C14.8 32 14 27 14.2 21.6C14.4 18 15 15.4 16 13.4';

/** The stretch of a path (pathLength 100) from one point of its length to another, as a single dash. */
const seg = (from: number, to: number) => ({ pathLength: 100, strokeDasharray: `${to - from} 100`, strokeDashoffset: -from });

/** A long thin striped tail, tapering in three steps: rings down its length, a light along its top and a dark brown
 *  tip. */
function Tail({ d, url, w, rings = '3 5.4', tip = 14 }: { d: string; url: Url; w: number; rings?: string; tip?: number }) {
  const o = ORANGE;
  return (
    <>
      <path d={d} {...round} stroke={url('tail')} strokeWidth={w} {...seg(0, 62)} />
      <path d={d} {...round} stroke={url('tail')} strokeWidth={w * 0.84} {...seg(58, 86)} />
      <path d={d} {...round} stroke={url('tail')} strokeWidth={w * 0.66} {...seg(82, 100)} />
      <path d={d} pathLength={100} fill="none" stroke={o.stripe} strokeWidth={w * 0.66} strokeDasharray={rings} strokeDashoffset="-4" opacity="0.7" />
      <path d={d} {...round} stroke={o.light} strokeWidth={w * 0.24} {...seg(6, 72)} opacity="0.5" transform="translate(-0.35 -0.4)" />
      {tip > 0 && <path d={d} {...round} stroke={o.tip} strokeWidth={w * 0.66 + 0.2} {...seg(100 - tip, 100)} />}
    </>
  );
}

/** A Z for each of three rising, as the panda's. */
function Zs({ at }: { at?: string }) {
  return (
    <g className="av-zzz" opacity="0">
      <g transform={at}>
        <path d="M46.6 9.4h2.6l-2.6 3h2.6" {...round} stroke={C.steel} strokeWidth="1.6" />
        <path d="M50.6 4.4h3.2l-3.2 3.6h3.2" {...round} stroke={C.steel} strokeWidth="1.8" />
        <path d="M55-.8h3.8l-3.8 4.2h3.8" {...round} stroke={C.steel} strokeWidth="2" />
      </g>
    </g>
  );
}

function OrangeArt({ uid }: { uid: string }) {
  const o = ORANGE;
  const id = (name: string) => `${uid}-or-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const fur = url('fur');
  const leg = url('leg');
  const side = url('side');
  const far = url('far');
  const cream = url('cream');
  const pad = url('pad');
  const toes = { ...round, stroke: o.toe, strokeWidth: 0.45, opacity: 0.8 };
  const stripes = { ...round, stroke: o.stripe, strokeWidth: 0.9, opacity: 0.58 };
  const shine = { ...round, stroke: o.light, strokeWidth: 0.7, opacity: 0.6 };
  return (
    <>
      <defs>
        <radialGradient id={id('fur')} cx="0.34" cy="0.24" r="0.9">
          <stop offset="0" stopColor={o.light} />
          <stop offset="0.48" stopColor={o.fur} />
          <stop offset="1" stopColor={o.deep} />
        </radialGradient>
        <linearGradient id={id('leg')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={o.light} />
          <stop offset="0.45" stopColor={o.fur} />
          <stop offset="1" stopColor={o.deep} />
        </linearGradient>
        <radialGradient id={id('side')} gradientUnits="userSpaceOnUse" cx="26" cy="30" r="30">
          <stop offset="0" stopColor={o.light} />
          <stop offset="0.5" stopColor={o.fur} />
          <stop offset="1" stopColor={o.deep} />
        </radialGradient>
        <linearGradient id={id('far')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={o.farLight} />
          <stop offset="1" stopColor={o.farDeep} />
        </linearGradient>
        <linearGradient id={id('tail')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={o.light} />
          <stop offset="0.5" stopColor={o.fur} />
          <stop offset="1" stopColor={o.deep} />
        </linearGradient>
        <radialGradient id={id('cream')} cx="0.38" cy="0.26" r="0.85">
          <stop offset="0" stopColor={o.cream} />
          <stop offset="0.6" stopColor={o.creamMid} />
          <stop offset="1" stopColor={o.creamShade} />
        </radialGradient>
        <linearGradient id={id('rim')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.5" stopColor={o.shadow} stopOpacity="0" />
          <stop offset="1" stopColor={o.shadow} stopOpacity="0.55" />
        </linearGradient>
        <radialGradient id={id('sheen')}>
          <stop offset="0" stopColor={C.white} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.white} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('chin')}>
          <stop offset="0" stopColor={o.deep} stopOpacity="0.35" />
          <stop offset="1" stopColor={o.deep} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('ear')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={o.earLight} />
          <stop offset="1" stopColor={o.earDeep} />
        </linearGradient>
        <radialGradient id={id('nose')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={o.noseLight} />
          <stop offset="0.5" stopColor={o.nose} />
          <stop offset="1" stopColor={o.noseDeep} />
        </radialGradient>
        <linearGradient id={id('iris')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={o.irisDeep} />
          <stop offset="0.42" stopColor={o.iris} />
          <stop offset="1" stopColor={o.irisLight} />
        </linearGradient>
        <radialGradient id={id('white')} cx="0.45" cy="0.6" r="0.7">
          <stop offset="0.5" stopColor={o.white} />
          <stop offset="1" stopColor={o.whiteShade} />
        </radialGradient>
        <linearGradient id={id('mouth')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={o.mouthDeep} />
          <stop offset="0.7" stopColor={o.mouth} />
        </linearGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={o.blush} />
          <stop offset="1" stopColor={o.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('pad')} cx="0.42" cy="0.35" r="0.75">
          <stop offset="0" stopColor={o.pad} />
          <stop offset="1" stopColor={o.padDeep} />
        </radialGradient>
        <radialGradient id={id('bubble')} cx="0.38" cy="0.34" r="0.7">
          <stop offset="0" stopColor={C.white} stopOpacity="0.35" />
          <stop offset="0.7" stopColor={o.bubble} stopOpacity="0.45" />
          <stop offset="1" stopColor={o.bubbleRim} stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id={id('shadow')}>
          <stop offset="0" stopColor={C.deep} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.deep} stopOpacity="0" />
        </radialGradient>
        <clipPath id={id('body')}>
          <path d={BODY} />
        </clipPath>
        <clipPath id={id('leap-body')}>
          <path d={LEAP_BODY} />
        </clipPath>
        <clipPath id={id('side-body')}>
          <path d={SIDE_BODY} />
        </clipPath>
        <clipPath id={id('arch')}>
          <path d={ARCH} />
        </clipPath>
        <clipPath id={id('nap')}>
          <path d={NAP} />
        </clipPath>
      </defs>
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="16" ry="2.2" fill={url('shadow')} />
      <g className="av-body">
        {/* Up on its long hind legs to dance. */}
        <g className="av-stance" opacity="0">
          {[0, 1].map((i) => {
            const cx = i ? 38.4 : 25.6;
            return (
              <g className={`av-step ${i ? 'av-step-right' : 'av-step-left'}`} key={i}>
                <path d={i ? mirror(STANCE_SHANK) : STANCE_SHANK} transform="translate(0.3 0.6)" fill={leg} />
                <ellipse cx={cx} cy="50.6" rx="4.2" ry="5.4" fill={fur} />
                <path d={i ? bands(cx, 47, cx, 59, [0.25, 0.5, 0.78], 1.2, 2.6) : bands(cx, 47, cx, 59, [0.25, 0.5, 0.78], 2.6, 1.2)} {...stripes} />
                <ellipse cx={cx} cy="60.2" rx="3" ry="1.8" fill={fur} />
                <path d={`M${cx - 1} 60.8v.9M${cx + 1} 60.8v.9`} {...toes} />
              </g>
            );
          })}
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              <g className="or-sit">
                <g className="or-sway">
                  <g className="av-tail">
                    <Tail d={TAIL} url={url} w={2.8} />
                  </g>
                </g>
                <path d={BODY} fill={fur} />
                <g clipPath={url('body')}>
                  <path d="M23.2 38.4Q24.6 38.4 25.8 39.4M21.6 43.6Q23.4 43.4 24.8 44.6M21.1 47.6Q22.9 47.4 24.3 48.6M40.8 38.4Q39.4 38.4 38.2 39.4M42.4 43.6Q40.6 43.4 39.2 44.6M42.9 47.6Q41.1 47.4 39.7 48.6" {...stripes} />
                  <path d={BODY} fill="none" stroke={url('rim')} strokeWidth="2" />
                </g>
                <path d={CHEST} fill={cream} />
                <path d={TUFTS} fill={cream} />
                <ellipse cx="32" cy="31.6" rx="5.6" ry="1.9" fill={url('chin')} />
                <path d="M21.4 57.4C23.4 59.8 27.2 60.8 32 60.8S40.6 59.8 42.6 57.4C39.6 58.8 36.2 59.4 32 59.4S24.4 58.8 21.4 57.4Z" fill={o.deep} opacity="0.45" />
                {/* Its haunches, and the hind paws before them. */}
                <g className="av-seat">
                  {[0, 1].map((i) => {
                    const cx = i ? 41.4 : 22.6;
                    const px = i ? 44 : 20;
                    return (
                      <g key={i}>
                        <ellipse cx={cx} cy="54" rx="4.6" ry="7" transform={`rotate(${i ? -10 : 10} ${cx} 54)`} fill={fur} />
                        <path d={i ? mirror('M18.9 51.2Q21.2 50.4 23.4 51.6M18.6 54.4Q21 53.6 23.2 54.8') : 'M18.9 51.2Q21.2 50.4 23.4 51.6M18.6 54.4Q21 53.6 23.2 54.8'} {...stripes} />
                        <ellipse cx={px} cy="60" rx="3" ry="1.8" fill={leg} />
                        <path d={`M${px - 1} 60.6v.9M${px + 1} 60.6v.9`} {...toes} />
                      </g>
                    );
                  })}
                </g>
              </g>
              {/* The leap (./life.css shows it in place of or-sit as it jumps): its tail curling out at its side, the
                  bent hind leg behind, the body and its long cream belly, the hind leg hanging straight before it. */}
              <g className="or-leap" opacity="0">
                <Tail d={LEAP_TAIL} url={url} w={2.6} />
                <g>
                  <path d="M42.2 58.4Q42.4 61.8 39.2 62.6" {...round} stroke={leg} strokeWidth="3" />
                  <ellipse cx="38.4" cy="62.7" rx="2.2" ry="1.8" fill={fur} />
                  <ellipse cx="39.4" cy="55.2" rx="3.5" ry="5.2" transform="rotate(-30 39.4 55.2)" fill={fur} />
                  <path d="M38.4 52Q40.4 51.6 42 52.8M38.8 55.4Q40.8 55.2 42.6 56.6" {...stripes} />
                </g>
                <path d={LEAP_BODY} fill={fur} />
                <g clipPath={url('leap-body')}>
                  <path d="M22.4 39.8Q24 39.6 25.2 40.6M22 43.6Q23.6 43.4 24.8 44.4M22 47.4Q23.6 47.2 24.8 48.2M22.6 51Q24.2 50.8 25.4 51.8M41.8 39.4Q40.4 39.4 39.4 40.4M41.2 43.2Q39.8 43.2 38.8 44.2M40.4 47Q39 47 38 48" {...stripes} />
                  <path d={LEAP_BODY} fill="none" stroke={url('rim')} strokeWidth="2" />
                </g>
                <path d={LEAP_CHEST} fill={cream} />
                <path d={LEAP_TUFTS} fill={cream} />
                <ellipse cx="32" cy="31.6" rx="5.6" ry="1.9" fill={url('chin')} />
                <g>
                  <path d={LEAP_SHANK} fill={leg} />
                  <ellipse cx="25.3" cy="55" rx="3.4" ry="6.6" transform="rotate(5 25.3 55)" fill={fur} />
                  <path d={bands(25.2, 50, 25.3, 64.4, [0.18, 0.38, 0.6, 0.8, 0.94], 2.2, 1)} {...stripes} />
                  <path d="M22.6 52.4C22.8 50.4 23.8 49.2 25.2 48.8" {...shine} />
                  <ellipse cx="25.3" cy="65.4" rx="2.1" ry="2.2" fill={fur} />
                  <path d="M24.5 66.5v.9M26.1 66.5v.9" {...toes} />
                </g>
              </g>
            </g>
            {/* Napping, curled up long and low: its back and haunch behind the head, which settles low at the front. */}
            <g className="av-nap" opacity="0">
              <path d={NAP} fill={fur} />
              <g clipPath={url('nap')}>
                <path d="M26.6 43Q28.6 46.6 28 50.4M32.8 41.4Q34.8 45.2 34 49.2M39 41.6Q40.8 45.4 40.2 49.6M45.2 43.4Q46.8 47 46 50.8M50.4 46.6Q51.6 49.6 50.8 52.8" {...stripes} />
                <path d={NAP} fill="none" stroke={url('rim')} strokeWidth="2" />
              </g>
              <path d="M43.4 46C50 47.4 53.8 52 53 57.2" {...shine} />
            </g>
            <g className="av-head">
              <OrangeHead uid={uid} url={url} />
            </g>
            {/* Its long straight forelegs, before the head so a raised paw shows in front of its cheek. */}
            <g className="av-up">
              <g className="or-sit">
                <g className="av-arms">
                  {[0, 1].map((i) => {
                    const cx = i ? 35.8 : 28.2;
                    return (
                      <g className={i ? 'av-arm-right' : 'av-arm-left'} key={i}>
                        <path d={i ? mirror(FORELEG) : FORELEG} fill={leg} />
                        <path d={i ? bands(cx, 41, cx, 58, [0.22, 0.46, 0.7], 0.9, 2.4) : bands(cx, 41, cx, 58, [0.22, 0.46, 0.7], 2.4, 0.9)} {...stripes} />
                        <ellipse cx={cx} cy="59.5" rx="2.9" ry="1.9" fill={fur} />
                        <path d={`M${cx - 1.1} 60.2v1M${cx + 1.1} 60.2v1`} {...toes} />
                        <g className={i ? 'av-palm-right' : 'av-palm'} opacity="0">
                          <ellipse cx={cx} cy="58.6" rx="1.8" ry="1.4" fill={pad} />
                          <circle cx={cx - 1.8} cy="60.3" r="0.7" fill={pad} />
                          <circle cx={cx} cy="61" r="0.7" fill={pad} />
                          <circle cx={cx + 1.8} cy="60.3" r="0.7" fill={pad} />
                        </g>
                      </g>
                    );
                  })}
                </g>
                <path d="M32 48V56" {...round} stroke={o.creamShade} strokeWidth="0.7" opacity="0.8" />
              </g>
              {/* The leap, before the head: one foreleg hanging across its belly, the other bent up, its paw curled at
                  its chest. */}
              <g className="or-leap" opacity="0">
                <path d="M27 38.8C29.4 43.4 32.6 49 35.8 55.4" {...round} stroke={leg} strokeWidth="4.4" />
                <path d={bands(27, 38.8, 35.8, 55.4, [0.3, 0.5, 0.7, 0.86], 2.1, 0.7)} {...stripes} />
                <path d="M25.6 39.8C27.6 43.6 29.6 47.4 31.6 51.2" {...shine} />
                <ellipse cx="36.4" cy="56.8" rx="3" ry="2.5" transform="rotate(-20 36.4 56.8)" fill={fur} />
                <path d="M34.9 58.3l.3.9M36.5 58.8l.1 1M38 58.3l-.1.9" {...toes} />
                <path d="M38.6 37.6L41.2 44.6" {...round} stroke={leg} strokeWidth="4.4" />
                <path d="M41.2 44.6L44.2 41" {...round} stroke={leg} strokeWidth="4" />
                <path d="M39.8 41.6Q41.6 41.2 43 42.2M40.6 39.4Q42 39 43 39.6" {...stripes} />
                <ellipse cx="44.8" cy="39.8" rx="2.8" ry="2.5" transform="rotate(-12 44.8 39.8)" fill={fur} />
                <path d="M42.4 40.8C43.2 42.3 45.1 42.7 46.7 41.7C45.5 42 43.6 41.9 42.4 40.8Z" fill={o.tip} opacity="0.85" />
                <path d="M43.3 37.7Q43.7 38.6 43.5 39.6M44.8 37.3Q45.2 38.3 45 39.4M46.3 37.8Q46.6 38.8 46.2 39.8" {...toes} />
              </g>
            </g>
            {/* Napping: its paws tucked under its chin, and its striped tail wrapped round before them, the dark tip
                by its chin. */}
            <g className="av-nap-front" opacity="0">
              <ellipse cx="14.8" cy="58.6" rx="2.9" ry="1.8" fill={fur} />
              <ellipse cx="22.2" cy="59.2" rx="2.9" ry="1.8" fill={fur} />
              <path d="M13.8 59.2v.9M15.8 59.2v.9M21.2 59.8v.9M23.2 59.8v.9" {...toes} />
              <Tail d={NAP_TAIL} url={url} w={3} tip={0} />
              <g className="av-dream">
                <path d={NAP_TIP} {...round} stroke={url('tail')} strokeWidth="2.4" />
                <path d={NAP_TIP} {...round} stroke={o.tip} strokeWidth="2.4" {...seg(45, 100)} />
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
        {/* Standing and strolling: side on, facing right, a long lean figure on four long legs (../gaits/quadruped.css). */}
        <g className="av-side" opacity="0">
          <g className="av-side-bob">
            <g className="av-side-tail">
              <g className="or-sleek">
                <Tail d={SIDE_TAIL} url={url} w={2.6} />
              </g>
              <g className="or-puff" opacity="0">
                <path d={PUFF_TAIL} {...round} stroke={url('tail')} strokeWidth="7.6" strokeDasharray="0 2.2" />
                <Tail d={PUFF_TAIL} url={url} w={6} rings="4 6" tip={11} />
              </g>
            </g>
            <g className="av-leg-bf">
              <g transform="translate(5.2 0)">
                <path d={HAUNCH} transform="translate(0 2)" fill={far} />
                <path d={SHANK} fill={far} />
                <ellipse cx="20.4" cy="60.5" rx="2.6" ry="1.3" fill={far} />
              </g>
            </g>
            <g className="av-leg-ff">
              <g transform="translate(-4 0)">
                <path d={SIDE_LEG} fill={far} />
                <ellipse cx="41.6" cy="60.5" rx="2.6" ry="1.3" fill={far} />
              </g>
            </g>
            {/* Its body, level as it walks, or arched when it is cross. */}
            <g className="or-level">
              <path className="or-puff" opacity="0" d={ruff(30.6, 42, 16.6, 9.4, 192, 338, 7, 0.14)} fill={side} />
              <path d={SIDE_BODY} fill={side} />
              <g clipPath={url('side-body')}>
                <path d="M19.6 35Q18.6 37.8 19.8 40.6M24.2 34Q23.2 37 24.4 39.8M28.8 33.6Q28 36.8 29 39.6M33.4 33.5Q32.8 36.6 33.8 39.2M37.8 33.6Q37.4 36.4 38.2 38.8" {...stripes} />
                <path d="M14 43.8C20 45.8 24 44.6 28 44.8C32 45 36 46 40.4 45.8C43 45.6 45 44.6 46.6 43V50H14Z" fill={o.deep} opacity="0.28" />
                <path d="M21 45.6C24 44.6 26 44.4 28.4 44.6C32.4 44.9 36.6 46.4 41.2 46.2" {...round} stroke={o.creamMid} strokeWidth="1.5" opacity="0.9" />
              </g>
            </g>
            <g className="or-arch" opacity="0">
              <path d={ruff(27.6, 42, 14.6, 18.4, 194, 318, 8, 0.13)} fill={side} />
              <path d={ARCH} fill={side} />
              <g clipPath={url('arch')}>
                <path d="M17.8 30.8Q20 33.4 20 36.8M22 26.8Q24 30 23.6 33.6M26.8 24.8Q28.2 28.2 27.6 31.8M31.6 25.4Q32.4 28.8 31.6 32.2M36.2 28.2Q36.6 31.4 35.6 34.4" {...stripes} />
                <path d="M14 45.4C17 48.4 21 48 24 45C27 42 31 42 33.4 45C35.6 47.8 38 49.2 41.4 48.8C43.4 48.6 45 47.6 46.6 45.8V52H14Z" fill={cream} />
              </g>
            </g>
            {/* Its long neck, its cream throat running down to its chest. */}
            <path d={SIDE_NECK} fill={side} />
            <path d={THROAT} fill={cream} />
            <path d="M39.4 30.4Q41.6 31 43 32.6M38.4 33.2Q40.4 33.8 41.8 35.4" {...stripes} />
            <g className="av-leg-bn">
              <path d={SHANK} fill={leg} />
              <path d={HAUNCH} fill={side} />
              <path className="or-shine" d="M16.2 38.6C17.2 36.4 19.4 35.2 21.6 35.4" {...shine} />
              <path d="M16.8 40.6Q19.8 39.6 22.8 41M16.4 43.6Q19.4 42.8 22.2 44.2" {...stripes} />
              <path d={bands(19.8, 49.6, 19.6, 59, [0.25, 0.55, 0.82], 1.9, 0.9)} {...stripes} />
              <ellipse cx="20.4" cy="60.5" rx="2.7" ry="1.4" fill={fur} />
              <path d="M19.6 60.9v.8M21.4 60.9v.8" {...toes} />
            </g>
            <g className="av-leg-fn">
              <g className="av-stomp">
                <path d={SIDE_LEG} fill={leg} />
                <path d={bands(41.1, 41, 41, 59, [0.25, 0.48, 0.72, 0.9], 2, 0.8)} {...stripes} />
                <path d="M39.6 41.4V50" {...shine} />
                <ellipse cx="41.8" cy="60.5" rx="2.7" ry="1.4" fill={fur} />
                <path d="M41 60.9v.8M42.8 60.9v.8" {...toes} />
              </g>
            </g>
            <g className="av-side-head">
              <g className="or-duck">
                <g transform="translate(22.88 3.14) scale(0.76)">
                  <OrangeHead uid={`${uid}-side`} url={url} turned />
                </g>
              </g>
            </g>
            <Zs at="translate(-4 -5)" />
          </g>
        </g>
      </g>
    </>
  );
}

export const companion: Avatar = {
  id: 'orange',
  name: 'Orange',
  ownName: 'Orange',
  about: 'Amber-eyed tabby',
  eyes: orangeEyes,
  travel: { x: 0.9, y: 0.65 },
  dilate: { x: 0.2, y: 0.15 },
  pivot: [32, 31],
  Art: OrangeArt,
  lively: true,
  gait: 'quadruped',
  glow: true,
};
