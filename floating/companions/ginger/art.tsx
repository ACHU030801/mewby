import './life.css';
import { C, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- Ginger, the blue-eyed kitten: a ginger tabby kitten, whole, sitting up and facing us ----------
   Painted rather than flat, like the whole panda and Mewby: ginger fur lit softly from the upper left, a deeper edge
   away from the light and tabby stripes (on the brow, the cheeks, the haunches, the back and in rings down the tail),
   a cream blaze running down between the eyes into a cream muzzle, chin and chest, cream forelegs and paws, big ears
   with pink insides and cream tufts, a pink nose, rosy cheeks, and big blue eyes with round pupils, two sparkles and a
   fine lash that flicks out at each outer corner; a pink collar with a gold bell. A kitten beside Mewby: a bigger,
   rounder head with fluffy cheeks, a smaller body, a shorter, fluffier tail. Its own gradients, so no av-fur.
   Its life in the bubble (Cat.tsx, ../life.css, ../gaits/quadruped.css, ./life.css): it breathes (av-breath), its
   tail sways (gn-sway) and swishes (av-tail), and its bell (gn-bell) jingles when it hops, jumps and dances and swings
   as it trots. The sitting body is in two layers, av-up behind the head (tail, body, chest, the haunches and hind paws
   av-seat) and av-up before it (its cream forelegs, av-arms, so a raised paw shows in front of its cheek: av-arm-left
   waves, cheers and stretches with its pink pad av-palm, and both rise in the dance, the right one's pad
   av-palm-right). Parts only the life shows start hidden: hind legs to dance on (av-stance, av-step); for a nap, curled
   up in a ball (av-nap behind its head, which settles low; before it, av-nap-front, its paws tucked under its chin and
   its striped tail wrapped round under its nose, the tip twitching in a dream, av-dream), eyes shut (av-shut), Zs
   (av-zzz) and a bubble at its nose (av-bubble); an open grin (av-grin), notes to hum (av-notes).
   Standing and strolling it turns side on, on four legs (av-side, ../gaits/quadruped.css): its head turned three
   quarters to us wearing the same face (av-side-head), its tail up with a curl at the tip (av-side-tail), and four
   legs, near and far, front and back (av-leg-fn, av-leg-ff, av-leg-bn, av-leg-bf), all riding on av-side-bob.
   Cross, a kitten's cross: it stays side on (./life.css) and arches its back (gn-arch in place of gn-level), bristling
   (gn-puff: a ruff along its back and round its cheeks, its tail puffed up straight like a bottle brush while the
   sleek tail gn-sleek goes), ears laid back, heavy brows over narrowed eyes (av-glare), a frown (av-frown), stamping
   its near forepaw (av-stomp). */

export const gingerEyes: EyeSpec[] = [25.2, 38.8].map((cx) => ({
  cx,
  cy: 23.6,
  rx: 4.3,
  ry: 4.6,
  pupil: { rx: 2.15, ry: 2.85 },
  glint: { dx: 1.3, dy: -1.6, r: 1.1 },
  glint2: { dx: -1.4, dy: 1.75, r: 0.52 },
}));

export const GINGER = {
  light: '#ffdcab',
  fur: '#f6a65d',
  deep: '#d6703a',
  stripe: '#c35e2b',
  farLight: '#de8c50',
  farDeep: '#a45028',
  cream: '#fffaf3',
  creamMid: '#fcefe2',
  creamShade: '#e9ccb5',
  farCream: '#d9bba3',
  earLight: '#ffd8ce',
  earDeep: '#ec8e8a',
  noseLight: '#ffc6bc',
  nose: '#f08e86',
  noseDeep: '#d0665f',
  irisLight: '#c2f3fb',
  iris: '#45b4da',
  irisDeep: '#196a98',
  ring: '#2a6688',
  lash: '#5a3326',
  blush: '#ff8a84',
  pad: '#ffdbe1',
  padDeep: '#ee9aaa',
  toe: '#dcb099',
  line: '#94492e',
  happy: '#7c3b22',
  shut: '#985638',
  mouth: '#6b2c2a',
  tongue: '#ff8b98',
  brow: '#6e2f15',
  browRim: '#c8703f',
  whisker: '#c49880',
  collarLight: '#ffb6c6',
  collar: '#ee7391',
  collarDeep: '#c4536d',
  goldLight: '#fff4bd',
  gold: '#f5c043',
  goldDeep: '#bf7e18',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

// The head, drawn facing us. Side on, the same head is drawn smaller and turned three quarters toward the way it
// walks: each feature slides right (and the far ones narrow), so the face and its moods are the same kitten's.
const EAR = 'M15.4 20C14.8 14.4 15.4 9 17.2 4.8C17.8 3.4 19.4 3 20.6 3.9C23.8 6.3 26.8 9.1 29.4 12.4Z';
const EAR_IN = 'M18 16.4C17.8 12.8 18.4 9.6 19.4 7.4C19.8 6.7 20.5 6.6 21 7C23 8.6 24.9 10.4 26.6 12.6Z';
const EAR_TUFT = 'M19.4 15.6Q19.9 12.6 20.9 10.4M21.8 15.2Q22.9 13 24.3 11.7M18.9 12.6Q18.9 11 19.5 9.6';
const HEAD =
  'M32 8.4C23.2 8.4 15.6 13.8 14.6 21.6C14.3 24 14 25.8 12.9 27.6Q14.6 27.9 15.9 28.3Q15.2 29.6 14.3 30.9Q16 31.1 17.6 31.2C20.6 34 25.6 35.6 32 35.6C38.4 35.6 43.4 34 46.4 31.2Q48 31.1 49.7 30.9Q48.8 29.6 48.1 28.3Q49.4 27.9 51.1 27.6C50 25.8 49.7 24 49.4 21.6C48.4 13.8 40.8 8.4 32 8.4Z';
const HEAD_SHADE =
  'M17.6 31.2C20.6 34 25.6 35.6 32 35.6C38.4 35.6 43.4 34 46.4 31.2C42.6 33.4 37.8 34.4 32 34.4C26.2 34.4 21.4 33.4 17.6 31.2Z';
// The cream blaze: a narrow stripe down the brow, widening under the eyes into the muzzle, cheeks and chin.
const BLAZE =
  'M32 14.4C33.4 14.4 34.2 16.6 34.8 19.4C35.6 23.2 39.8 25.4 44 27.2C47 28.5 49.6 29.6 52 30.6L52 37L12 37L12 30.6C14.4 29.6 17 28.5 20 27.2C24.2 25.4 28.4 23.2 29.2 19.4C29.8 16.6 30.6 14.4 32 14.4Z';
const CHEEK_STRIPES = 'M14.6 20.8Q16.9 21.1 18.6 22.4M14.4 24Q16.5 24.1 18.1 25.2';
const HAPPY = 'M21.2 24.6Q25.2 19.8 29.2 24.6';
const SHUT = 'M21.2 23.4Q25.2 27 29.2 23.4';
const WHISKERS = 'M25.2 30.6L14.6 29.2M25.4 32.2L15.2 33.8';
// Cross: the eye cut flat by a lid slanting down to the nose, the pupil narrowed, a heavy brow pressing on it.
const GLARE_EYE = 'M20.7 21.4L29.9 24.2C29.7 26.4 27.9 28 25.4 28C22.6 28 20.6 25.4 20.7 21.4Z';
const GLARE_BROW =
  'M19 19.6C23.3 19.2 27.8 20.8 31.3 23.2C31.6 24.1 31 24.8 30.1 24.6C26.8 23.4 23.6 22.4 20.1 21.8C18.9 21.5 18.4 20.1 19 19.6Z';
const GLARE_RIM = 'M19.2 19.5C23.3 19.2 27.8 20.8 31.3 23.2M31.2 21.2C31.7 20.6 31.8 19.8 31.6 19';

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

const FRONT = { earL: 0, earR: 0, eyeL: 0, eyeR: 0, far: 1, mid: 0, blushL: 0, blushR: 0, whiskL: 0, whiskR: 0, whiskS: 1, stripeL: 0, stripeR: 0 };
const TURNED = { earL: 2.4, earR: 1.4, eyeL: 2.6, eyeR: 2, far: 0.8, mid: 3.8, blushL: 2.4, blushR: 1.2, whiskL: 3, whiskR: 3.4, whiskS: 0.7, stripeL: 1.4, stripeR: 0.6 };

type Url = (n: string) => string;

/** Its eyes, as kit's Eyes draws them, with a dark rim, the top of the iris shaded under the lid, two sparkles and a
 *  fine lash flicking out at the outer corner, all inside av-eye so they blink together. */
function GingerEyes({ uid, eyes, url }: { uid: string; eyes: EyeSpec[]; url: Url }) {
  const g = GINGER;
  const clip = (i: number) => `${uid}-gn-eye-${i}`;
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
          const out = i ? 1 : -1; // the outer corner's side
          const w = e.rx / 4.3;
          const lash = `M${e.cx - out * 3.6 * w} ${e.cy - 2.9}Q${e.cx} ${e.cy - 7.3} ${e.cx + out * 4.3 * w} ${e.cy - 1.7}L${e.cx + out * 5.5 * w} ${e.cy - 2.9}`;
          return (
            <g className="av-eye" key={i}>
              <ellipse cx={e.cx} cy={e.cy} rx={e.rx + 0.45} ry={e.ry + 0.45} fill={g.ring} />
              <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={url('iris')} />
              <g clipPath={`url(#${clip(i)})`}>
                <g className={i ? 'av-look-right' : 'av-look-left'}>
                  <ellipse className="av-pupil" cx={e.cx} cy={e.cy} rx={e.pupil!.rx} ry={e.pupil!.ry} fill={C.ink} />
                </g>
                <ellipse cx={e.cx} cy={e.cy - e.ry * 1.08} rx={e.rx * 1.2} ry={e.ry * 0.6} fill={g.irisDeep} opacity="0.4" />
              </g>
              <circle cx={e.cx + e.glint.dx * w} cy={e.cy + e.glint.dy} r={e.glint.r} fill={C.white} />
              {e.glint2 && <circle cx={e.cx + e.glint2.dx * w} cy={e.cy + e.glint2.dy} r={e.glint2.r} fill={C.white} opacity="0.85" />}
              <path d={lash} {...round} stroke={g.lash} strokeWidth="0.85" />
            </g>
          );
        })}
      </g>
    </>
  );
}

/** The head with its ears, face and collar; `turned` draws it three quarters toward the right, for the side figure.
 *  `uid` names its own clips (the side head gets its own), `url` the drawing's gradients. */
function GingerHead({ uid, url, turned }: { uid: string; url: Url; turned?: boolean }) {
  const g = GINGER;
  const t = turned ? TURNED : FRONT;
  const eyes = gingerEyes.map((e, i) =>
    i
      ? { ...e, cx: e.cx + t.eyeR, rx: e.rx * t.far, pupil: { rx: e.pupil!.rx * t.far, ry: e.pupil!.ry } }
      : { ...e, cx: e.cx + t.eyeL },
  );
  const left = slide(t.eyeL);
  const right = slide(t.eyeR, 38.8, t.far);
  const mid = slide(t.mid);
  const fur = url('fur');
  const headClip = `url(#${uid}-gn-head)`;
  return (
    <>
      <defs>
        <clipPath id={`${uid}-gn-head`}>
          <path d={HEAD} />
        </clipPath>
        {[0, 1].map((i) => (
          <clipPath id={`${uid}-gn-glare-${i}`} key={i}>
            <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} />
          </clipPath>
        ))}
      </defs>
      {/* Its pink collar, under the chin, and the gold bell hanging from it. */}
      <g transform={slide(t.mid, 32, turned ? 0.84 : 1)}>
        <path d="M22.6 33.4Q32 40 41.4 33.4" {...round} stroke={url('collar')} strokeWidth="2.4" />
        <path d="M25.8 36.6Q32 38.9 38.2 36.6" {...round} stroke={g.collarLight} strokeWidth="0.5" opacity="0.75" />
        <g className="gn-bell">
          <circle cx="32" cy="37.5" r="0.62" fill="none" stroke={g.goldDeep} strokeWidth="0.5" />
          <circle cx="32" cy="39.5" r="1.85" fill={url('gold')} />
          <path d="M30.45 39.9Q32 40.6 33.55 39.9" {...round} stroke={g.goldDeep} strokeWidth="0.45" />
          <circle cx="32" cy="40.75" r="0.3" fill={g.goldDeep} />
          <circle cx="31.3" cy="38.75" r="0.52" fill={C.white} opacity="0.9" />
        </g>
      </g>
      <g transform={slide(t.earL)}>
        <g className="av-ear av-ear-left">
          <path d={EAR} fill={fur} />
          <path d={EAR_IN} fill={url('ear')} />
          <path d={EAR_TUFT} {...round} stroke={g.cream} strokeWidth="0.55" opacity="0.85" />
        </g>
      </g>
      <g transform={slide(t.earR, 39, t.far)}>
        <g className="av-ear av-ear-right">
          <path d={mirror(EAR)} fill={fur} />
          <path d={mirror(EAR_IN)} fill={url('ear')} />
          <path d={mirror(EAR_TUFT)} {...round} stroke={g.cream} strokeWidth="0.55" opacity="0.85" />
        </g>
      </g>
      {/* Cross, its cheek fur bristles. */}
      <path className="gn-puff" opacity="0" d={ruff(32, 24.4, 18.4, 12.8, 140, 222, 5, 0.15) + ruff(32, 24.4, 18.4, 12.8, -42, 40, 5, 0.15)} fill={fur} />
      <path d={HEAD} fill={fur} />
      <g clipPath={headClip}>
        <path d={BLAZE} transform={slide(t.mid, 32, turned ? 0.9 : 1)} fill={url('cream')} />
        <g transform={slide(t.stripeL)}>
          <path d={CHEEK_STRIPES} {...round} stroke={g.stripe} strokeWidth="1.15" opacity="0.6" />
        </g>
        <g transform={slide(t.stripeR, 48, t.far)}>
          <path d={mirror(CHEEK_STRIPES)} {...round} stroke={g.stripe} strokeWidth="1.15" opacity="0.6" />
        </g>
      </g>
      <path d={HEAD_SHADE} fill={g.deep} opacity="0.28" />
      <ellipse cx="24.4" cy="14.2" rx="6.6" ry="3.2" transform="rotate(-20 24.4 14.2)" fill={url('sheen')} />
      <path
        className="av-back"
        d="M28.5 10.4Q29 12 29.6 13.5M32 9.8V12.9M35.5 10.4Q35 12 34.4 13.5"
        transform={slide(t.eyeL)}
        {...round}
        stroke={g.stripe}
        strokeWidth="1.2"
        opacity="0.75"
      />
      <g className="av-face">
        <GingerEyes uid={uid} eyes={eyes} url={url} />
        <path className="av-happy" d={HAPPY} transform={left} {...round} stroke={g.happy} strokeWidth="1.8" />
        <path className="av-happy" d={mirror(HAPPY)} transform={right} {...round} stroke={g.happy} strokeWidth="1.8" />
        <path className="av-shut" opacity="0" d={SHUT} transform={left} {...round} stroke={g.shut} strokeWidth="1.5" />
        <path className="av-shut" opacity="0" d={mirror(SHUT)} transform={right} {...round} stroke={g.shut} strokeWidth="1.5" />
        <g className="av-glare" opacity="0">
          {[0, 1].map((i) => (
            <g key={i} transform={i ? right : left}>
              <g className="av-eye">
                <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} fill={url('iris')} />
                <g clipPath={`url(#${uid}-gn-glare-${i})`}>
                  <g className={i ? 'av-look-right' : 'av-look-left'}>
                    <ellipse cx={i ? 38.4 : 25.6} cy="24.8" rx="1.25" ry="2.4" fill={C.ink} />
                  </g>
                </g>
                <circle cx={i ? 37.3 : 26.7} cy="25.6" r="0.55" fill={C.white} />
              </g>
              <path d={i ? mirror(GLARE_BROW) : GLARE_BROW} fill={g.brow} />
              <path d={i ? mirror(GLARE_RIM) : GLARE_RIM} {...round} stroke={g.browRim} strokeWidth="0.55" />
            </g>
          ))}
        </g>
        <g className="av-blush">
          <g transform={slide(t.blushL)}>
            <ellipse cx="19.8" cy="29.6" rx="2.9" ry="1.8" fill={url('blush')} opacity="0.6" />
          </g>
          <g transform={slide(t.blushR, 44.2, t.far)}>
            <ellipse cx="44.2" cy="29.6" rx="2.9" ry="1.8" fill={url('blush')} opacity="0.6" />
          </g>
        </g>
        <g transform={mid}>
          <path d="M30.4 27.6H33.6C34.3 27.6 34.6 28.4 34.2 28.9L32.6 30.3C32.3 30.6 31.7 30.6 31.4 30.3L29.8 28.9C29.4 28.4 29.7 27.6 30.4 27.6Z" fill={url('nose')} />
          <ellipse cx="31.3" cy="28.2" rx="0.85" ry="0.36" fill={C.white} opacity="0.7" />
          <path className="av-smile" d="M32 30.4v.8m0 0c-.5 1.1-1.9 1.4-2.8.6m2.8-.6c.5 1.1 1.9 1.4 2.8.6" {...round} stroke={g.line} strokeWidth="0.8" />
          <g className="av-grin" opacity="0">
            <path d="M32 30.3v.9" {...round} stroke={g.line} strokeWidth="0.8" />
            <path d="M29.3 31.3h5.4c0 2.1-1.2 3.5-2.7 3.5s-2.7-1.4-2.7-3.5Z" fill={g.mouth} />
            <path d="M30.5 33.8c.4-.5.9-.7 1.5-.7s1.1.2 1.5.7c-.4.6-.9.9-1.5.9s-1.1-.3-1.5-.9Z" fill={g.tongue} />
          </g>
          <path className="av-frown" opacity="0" d="M32 30.4V31.6M29.6 33.8Q32 31.2 34.4 33.8" {...round} stroke={g.line} strokeWidth="0.9" />
          {/* Napping: a little bubble from its nose, growing as it breathes out (above the tail round its muzzle). */}
          <g className="av-bubble" opacity="0">
            <circle cx="36.6" cy="27.4" r="2.6" fill={url('bubble')} stroke={g.bubbleRim} strokeWidth="0.4" />
            <path d="M35.3 26.2Q35.8 25.4 36.7 25.3" {...round} stroke={C.white} strokeWidth="0.55" />
          </g>
        </g>
        <path d={WHISKERS} transform={slide(t.whiskL)} {...round} stroke={g.whisker} strokeWidth="0.55" opacity="0.85" />
        <path d={mirror(WHISKERS)} transform={slide(t.whiskR, 39, t.whiskS)} {...round} stroke={g.whisker} strokeWidth="0.55" opacity="0.85" />
      </g>
    </>
  );
}

// The sitting body: small and round, with a cream chest; the haunches either side, the cream forelegs before it.
const BODY =
  'M32 30.8C25.8 30.8 21.8 35.6 20.6 41.4C19.4 47.2 18.6 52.2 18.8 56.2C19 59.6 21.2 60.8 24.2 60.8H39.8C42.8 60.8 45 59.6 45.2 56.2C45.4 52.2 44.6 47.2 43.4 41.4C42.2 35.6 38.2 30.8 32 30.8Z';
const CHEST = 'M32 33.4C36.4 33.4 39.4 36.6 39.8 41.2C40.2 46.4 37.8 51.8 32 57.2C26.2 51.8 23.8 46.4 24.2 41.2C24.6 36.6 27.6 33.4 32 33.4Z';
const FORELEG = 'M22.6 44C22.6 42.2 24 40.8 25.8 40.8C27.6 40.8 29 42.2 29 44L28.9 57.8L22.7 57.8Z';
// Side on: a short body, the hind leg its haunch (blending into the body) and the shank below, the foreleg tapering.
const SIDE_BODY =
  'M20.4 38.2C26 36.8 33 36.6 38.8 37.4C43.8 38 46.6 41.6 46.2 45.6C45.8 49.4 43.4 51.8 39.6 52C35.2 52.2 31.2 51.2 27.6 51C24.2 50.8 21.6 51.8 19 51C16.4 50.2 14.8 47.6 15 44.8C15.2 41.4 17.4 38.8 20.4 38.2Z';
// Cross: the same body with its back arched high, the belly drawn up under it.
const ARCH =
  'M14.4 48.4C12.6 42.2 14 34.6 18.4 30.2C22 26.6 27.8 26 32.6 28.6C38.8 32 45.2 38.8 46.2 44.6C46.8 48.8 44.4 51.8 40.4 52C37 52.2 35 50.2 33.2 47.6C31.4 45 28.2 44.4 25.6 46.2C23.4 47.8 22.2 51.4 18.8 51.6C16.6 51.7 14.8 50.6 14.4 48.4Z';
const HAUNCH = 'M15.2 43.2C15.6 39 19.2 37 22.6 37.8C26 38.6 27.6 41.8 26.8 45.4C26.2 48.2 24.4 50.4 22.4 51.8L18.4 51.8C16.4 49.8 15 46.6 15.2 43.2Z';
const SHANK = 'M18.2 48.6C19.6 48.2 21.2 48.2 22.6 48.6L22 58.2C22 59.4 21.4 60.2 20.4 60.4H19.2C18.4 60.2 18 59.4 18 58.2Z';
const BOOT = 'M18.05 55.8H22.15L22 58.2C22 59.4 21.4 60.2 20.4 60.4H19.2C18.4 60.2 18 59.4 18 58.2Z';
const SIDE_LEG = 'M38.6 43C38.6 42 39.6 41.4 40.9 41.4C42.2 41.4 43.2 42 43.2 43L42.8 58.2C42.8 59.4 42.2 60.2 41.2 60.4H40C39.2 60.2 38.8 59.4 38.8 58.2Z';
// The curled-up nap: a ball of kitten behind its head, and its tail wrapped round the front, up under its nose.
const NAP = 'M13.6 60.8C11.6 54.6 14 47.6 19.8 43.6C26 39.4 35.6 38.2 43.4 41C51.6 44 56.4 50.4 56 56.6C55.8 59.2 54.2 60.8 51.8 60.8Z';
// A fluffy tail, filled: round from behind its haunch, along the ground before its paws, up round the left and back
// under its chin; the tip (which twitches in a dream) lies under its nose.
const NAP_TAIL =
  'M54.2 54.2C54.6 52.4 57.8 52 58.6 54.2C59.4 59.4 55 61.6 47 61.6L36 61.6C26 61.6 17.6 61.4 13 60C9.4 58.8 8.4 55 10 52.4C11.6 49.8 16 49.2 21.4 49.8L20 53.8C16.8 53.6 14.6 53.6 14.2 55C13.8 56.4 15.6 57.2 18 57.4C24 57.8 36 57.6 46 57.6C51 57.6 53.6 57.2 54.2 54.2Z';
const NAP_TIP = 'M19.8 49.8C22.4 49.8 25 50.2 26.8 50.6C28.4 51 28.4 52.6 26.8 52.8C24.8 53.2 22.4 54 19.6 53.8Z';
const NAP_TIP_END = 'M25 50.4C25.7 50.5 26.3 50.5 26.8 50.6C28.4 51 28.4 52.6 26.8 52.8C26.2 52.9 25.6 53 25 53.1Z';

// Its tails: sitting, curling up at its side; side on, up behind it with a curl at the tip; cross, puffed up straight.
const TAIL = 'M42.6 58.4C48.6 59.6 54.2 58 55.8 52.4C57 48 56.2 43.6 53.8 41.2C52.4 39.8 50.4 40 49.8 41.6';
const SIDE_TAIL = 'M17.6 41.4C12.8 40.8 9.8 37 9.6 32C9.4 27.8 11.4 24.8 14.4 24.8C16.6 24.8 17.6 26.8 16.4 28.4';
const PUFF_TAIL = 'M18.4 42.4C16.2 38.4 15.2 33.4 15.4 27.8C15.6 24.2 16.2 21.2 17.2 19';

/** A fluffy striped tail: rings down its length (pathLength 100) and a darker tip. */
function Tail({ d, url, w, rings = '3.4 7.2', ringOpacity = 0.5, tip = true }: { d: string; url: Url; w: number; rings?: string; ringOpacity?: number; tip?: boolean }) {
  const g = GINGER;
  return (
    <>
      <path d={d} {...round} stroke={url('tail')} strokeWidth={w} />
      <path d={d} pathLength={100} fill="none" stroke={g.stripe} strokeWidth={w} strokeDasharray={rings} strokeDashoffset="-5" opacity={ringOpacity} />
      {tip && <path d={d} pathLength={100} {...round} stroke={g.stripe} strokeWidth={w} strokeDasharray="7 93" strokeDashoffset="7" opacity="0.8" />}
      <path d={d} pathLength={100} {...round} stroke={g.light} strokeWidth={w * 0.22} strokeDasharray="68 32" strokeDashoffset="-8" opacity="0.55" transform="translate(-0.5 -0.6)" />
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

function GingerArt({ uid }: { uid: string }) {
  const g = GINGER;
  const id = (name: string) => `${uid}-gn-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const fur = url('fur');
  const leg = url('leg');
  const side = url('side');
  const far = url('far');
  const cream = url('cream');
  const creamLeg = url('cream-leg');
  const pad = url('pad');
  const toes = { ...round, stroke: g.toe, strokeWidth: 0.6 };
  const stripes = { ...round, stroke: g.stripe, strokeWidth: 1.25, opacity: 0.5 };
  return (
    <>
      <defs>
        <radialGradient id={id('fur')} cx="0.34" cy="0.24" r="0.9">
          <stop offset="0" stopColor={g.light} />
          <stop offset="0.5" stopColor={g.fur} />
          <stop offset="1" stopColor={g.deep} />
        </radialGradient>
        <linearGradient id={id('leg')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={g.light} />
          <stop offset="0.45" stopColor={g.fur} />
          <stop offset="1" stopColor={g.deep} />
        </linearGradient>
        <radialGradient id={id('side')} gradientUnits="userSpaceOnUse" cx="23" cy="36" r="28">
          <stop offset="0" stopColor={g.light} />
          <stop offset="0.5" stopColor={g.fur} />
          <stop offset="1" stopColor={g.deep} />
        </radialGradient>
        <linearGradient id={id('far')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={g.farLight} />
          <stop offset="1" stopColor={g.farDeep} />
        </linearGradient>
        <linearGradient id={id('tail')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={g.light} />
          <stop offset="0.5" stopColor={g.fur} />
          <stop offset="1" stopColor={g.deep} />
        </linearGradient>
        <radialGradient id={id('cream')} cx="0.38" cy="0.26" r="0.85">
          <stop offset="0" stopColor={g.cream} />
          <stop offset="0.6" stopColor={g.creamMid} />
          <stop offset="1" stopColor={g.creamShade} />
        </radialGradient>
        <linearGradient id={id('cream-leg')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={g.cream} />
          <stop offset="0.55" stopColor={g.creamMid} />
          <stop offset="1" stopColor={g.creamShade} />
        </linearGradient>
        <clipPath id={id('body')}>
          <path d={BODY} />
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
        <radialGradient id={id('sheen')}>
          <stop offset="0" stopColor={C.white} stopOpacity="0.32" />
          <stop offset="1" stopColor={C.white} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('chin')}>
          <stop offset="0" stopColor={g.deep} stopOpacity="0.3" />
          <stop offset="1" stopColor={g.deep} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('ear')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={g.earLight} />
          <stop offset="1" stopColor={g.earDeep} />
        </linearGradient>
        <radialGradient id={id('nose')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={g.noseLight} />
          <stop offset="0.5" stopColor={g.nose} />
          <stop offset="1" stopColor={g.noseDeep} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.4" cy="0.36" r="0.75">
          <stop offset="0" stopColor={g.irisLight} />
          <stop offset="0.5" stopColor={g.iris} />
          <stop offset="1" stopColor={g.irisDeep} />
        </radialGradient>
        <linearGradient id={id('collar')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={g.collarLight} />
          <stop offset="0.5" stopColor={g.collar} />
          <stop offset="1" stopColor={g.collarDeep} />
        </linearGradient>
        <radialGradient id={id('gold')} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={g.goldLight} />
          <stop offset="0.5" stopColor={g.gold} />
          <stop offset="1" stopColor={g.goldDeep} />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={g.blush} />
          <stop offset="1" stopColor={g.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('pad')} cx="0.42" cy="0.35" r="0.75">
          <stop offset="0" stopColor={g.pad} />
          <stop offset="1" stopColor={g.padDeep} />
        </radialGradient>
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
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="17.5" ry="2.3" fill={url('shadow')} />
      <g className="av-body">
        {/* Up on its hind legs to dance. */}
        <g className="av-stance" opacity="0">
          {[0, 1].map((i) => (
            <g className={`av-step ${i ? 'av-step-right' : 'av-step-left'}`} key={i}>
              <path d={i ? mirror('M22.4 50L28 50L27.6 58.4L22.8 58.4Z') : 'M22.4 50L28 50L27.6 58.4L22.8 58.4Z'} fill={leg} />
              <ellipse cx={i ? 38.6 : 25.4} cy="51.4" rx="4.7" ry="5.1" fill={fur} />
              <path d={i ? 'M40.6 49.2Q38.6 48.6 36.8 49.6M41 52Q39 51.4 37.2 52.4' : 'M23.4 49.2Q25.4 48.6 27.2 49.6M23 52Q25 51.4 26.8 52.4'} {...stripes} />
              <ellipse cx={i ? 38.8 : 25.2} cy="59.6" rx="4" ry="2.3" fill={cream} />
              <path d={i ? 'M37.4 60.4v1.1M40.2 60.4v1.1' : 'M23.8 60.4v1.1M26.6 60.4v1.1'} {...toes} />
            </g>
          ))}
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              <g className="gn-sway">
                <g className="av-tail">
                  <Tail d={TAIL} url={url} w={4.8} />
                </g>
              </g>
              <path d={BODY} fill={fur} />
              <g clipPath={url('body')}>
                <path d="M19.4 40.4Q22 40.8 23.6 42.6M19 44.2Q21.6 44.4 23.2 46M44.6 40.4Q42 40.8 40.4 42.6M45 44.2Q42.4 44.4 40.8 46" {...stripes} />
              </g>
              <path d={CHEST} fill={cream} />
              <ellipse cx="32" cy="36.4" rx="6.4" ry="2.4" fill={url('chin')} />
              <path d="M20.8 57C22.8 59.6 27 60.8 32 60.8S41.2 59.6 43.2 57C40 58.6 36.4 59.2 32 59.2S24 58.6 20.8 57Z" fill={g.deep} opacity="0.45" />
              {/* Its haunches, and the cream hind paws before them. */}
              <g className="av-seat">
                {[0, 1].map((i) => (
                  <g key={i}>
                    <ellipse cx={i ? 42.6 : 21.4} cy="53.2" rx="5.8" ry="7.2" transform={`rotate(${i ? -14 : 14} ${i ? 42.6 : 21.4} 53.2)`} fill={fur} />
                    <path d={i ? mirror('M17.2 50.2Q19.8 49.2 22.2 50.4M16.8 53.6Q19.4 52.6 21.8 53.8') : 'M17.2 50.2Q19.8 49.2 22.2 50.4M16.8 53.6Q19.4 52.6 21.8 53.8'} {...stripes} />
                    <ellipse cx={i ? 45.6 : 18.4} cy="59.5" rx="3.9" ry="2.3" fill={cream} />
                    <path d={i ? 'M44.2 60.3v1.1M47 60.3v1.1' : 'M17 60.3v1.1M19.8 60.3v1.1'} {...toes} />
                  </g>
                ))}
              </g>
            </g>
            {/* Napping, curled up in a ball: its back and haunch behind the head, which settles low at the front. */}
            <g className="av-nap" opacity="0">
              <path d={NAP} fill={fur} />
              <g clipPath={url('nap')}>
                <path d="M26.6 41.2Q28.8 45 28 49.2M32.8 39.8Q35 44 34 48.4M39 40Q41 44 40.2 48.4M45 42.2Q46.6 45.8 45.8 49.8" {...stripes} />
              </g>
              <path d="M42.6 43.8C50.4 46 54.6 51.6 53.4 57.2" {...round} stroke={g.light} strokeWidth="0.9" opacity="0.6" />
            </g>
            <g className="av-head">
              <GingerHead uid={uid} url={url} />
            </g>
            {/* Its cream forelegs, before the head so a raised paw shows in front of its cheek. */}
            <g className="av-up">
              <g className="av-arms">
                {[0, 1].map((i) => {
                  const cx = i ? 38.2 : 25.8;
                  return (
                    <g className={i ? 'av-arm-right' : 'av-arm-left'} key={i}>
                      <path d={i ? mirror(FORELEG) : FORELEG} fill={creamLeg} />
                      <ellipse cx={cx} cy="58.9" rx="3.8" ry="2.5" fill={cream} />
                      <path d={`M${cx - 1.4} 59.9v1.2M${cx + 1.4} 59.9v1.2`} {...toes} />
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
              <path d="M32 46.4V57.6" {...round} stroke={g.creamShade} strokeWidth="0.8" opacity="0.8" />
            </g>
            {/* Napping: its cream paws tucked under its chin, and its tail wrapped round before them, up under its nose. */}
            <g className="av-nap-front" opacity="0">
              <ellipse cx="18.2" cy="57" rx="3.6" ry="2.4" fill={cream} />
              <ellipse cx="26.6" cy="57.6" rx="3.6" ry="2.4" fill={cream} />
              <path d="M16.8 58.2v1M19.6 58.2v1M25.2 58.8v1M28 58.8v1" {...toes} />
              <path d="M14.4 54.6C15.6 53.8 17.4 53.8 20 54.2C22.6 54.4 24.8 53.8 26.8 53.4" {...round} stroke={g.deep} strokeWidth="1.4" opacity="0.3" />
              <path d={NAP_TAIL} fill={url('fur')} />
              <path d="M51.6 57.8Q51 59.7 51.6 61.4M45.4 57.7Q44.8 59.6 45.4 61.5M39.2 57.7Q38.6 59.6 39.2 61.5M33 57.7Q32.4 59.6 33 61.5M11.4 54.8Q13.2 55.6 14.4 55.2M16.2 49.7Q15.6 51.6 16.4 53.6" {...stripes} />
              <path d="M53.4 57.2C50 57.8 44 57.9 36 57.9C27 57.9 20 57.8 16.6 57.4M10.4 53.8C11.8 50.8 15.6 50.2 19.8 50.4" {...round} stroke={g.light} strokeWidth="0.8" opacity="0.65" />
              <g className="av-dream">
                <path d={NAP_TIP} fill={url('fur')} />
                <path d={NAP_TIP_END} fill={g.stripe} opacity="0.75" />
                <path d="M21.4 51Q23.2 50.9 24.8 51.2" {...round} stroke={g.light} strokeWidth="0.8" opacity="0.7" />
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
              <g className="gn-sleek">
                <Tail d={SIDE_TAIL} url={url} w={4.6} />
              </g>
              <g className="gn-puff" opacity="0">
                <path d={PUFF_TAIL} {...round} stroke={url('tail')} strokeWidth="8.6" strokeDasharray="0 2.3" />
                <Tail d={PUFF_TAIL} url={url} w={6.8} rings="4 6.4" tip={false} />
              </g>
            </g>
            <g className="av-leg-bf">
              <g transform="translate(5.4 0)">
                <path d={HAUNCH} transform="translate(0 2.2)" fill={far} />
                <path d={SHANK} fill={far} />
                <path d={BOOT} fill={g.farCream} />
                <ellipse cx="20.6" cy="60.3" rx="2.9" ry="1.4" fill={g.farCream} />
              </g>
            </g>
            <g className="av-leg-ff">
              <g transform="translate(-4.4 0)">
                <path d={SIDE_LEG} fill={g.farCream} />
                <ellipse cx="41.4" cy="60.3" rx="2.9" ry="1.4" fill={g.farCream} />
              </g>
            </g>
            {/* Its body, level as it walks, or arched when it is cross. */}
            <g className="gn-level">
              <path className="gn-puff" opacity="0" d={ruff(30.6, 46, 16.4, 9.6, 192, 338, 7, 0.14)} fill={side} />
              <path d={SIDE_BODY} fill={side} />
              <g clipPath={url('side-body')}>
                <path d="M19.6 38.6Q18.6 41.4 19.8 44.2M24.2 37.6Q23.2 40.6 24.4 43.4M28.8 37Q28 40.4 29 43.2M33.4 36.9Q32.8 40.2 33.8 42.8" {...stripes} />
                <path d="M14 47.6C20 49.6 24 48.4 28 48.6C32 48.8 36 49.8 40.4 49.6C43 49.4 45 48.4 46.6 46.8V53H14Z" fill={g.deep} opacity="0.22" />
                <path d="M18 51.4C22 50.2 25 50.2 28 50.4C32 50.6 36 51.4 40 51.2" {...round} stroke={g.creamMid} strokeWidth="1.6" opacity="0.85" />
              </g>
              <path d="M41.2 37.8C44.6 38.6 46.6 41.6 46.4 45.4C46.2 48.4 44.8 50.8 42.6 51.8C41.2 49.4 40.4 46.4 40.2 43.2C40.1 41.2 40.5 39.4 41.2 37.8Z" fill={cream} />
            </g>
            <g className="gn-arch" opacity="0">
              <path d={ruff(27, 45, 14.6, 17.2, 194, 318, 8, 0.13)} fill={side} />
              <path d={ARCH} fill={side} />
              <g clipPath={url('arch')}>
                <path d="M17.6 33.2Q19.8 35.8 19.8 39.2M21.8 29.4Q23.8 32.6 23.4 36.2M26.6 27.6Q28 31 27.4 34.6M31.4 28.2Q32.2 31.6 31.4 35" {...stripes} />
                <path d="M14 47.4C17 50.4 21 50 24 47C27 44 31 44 33.4 47C35.6 49.8 38 51.2 41.4 50.8C43.4 50.6 45 49.6 46.6 47.8V53H14Z" fill={cream} />
              </g>
              <path d="M41.2 35.4C44.6 37.6 46.6 41.2 46.4 45.4C46.2 48.4 44.8 50.8 42.6 51.8C41.2 49.4 40.4 46.4 40.2 43.2C40.1 40.4 40.4 37.6 41.2 35.4Z" fill={cream} />
            </g>
            <g className="av-leg-bn">
              <path d={HAUNCH} fill={side} />
              <path className="gn-shine" d="M16.4 41.4C17.4 39.2 19.6 38 21.8 38.2" {...round} stroke={g.light} strokeWidth="0.8" opacity="0.7" />
              <path d="M17.6 43.4Q20.4 42.4 23.4 43.6M17.2 46.4Q20 45.6 22.8 46.8" {...stripes} />
              <path d={SHANK} fill={leg} />
              <path d={BOOT} fill={cream} />
              <ellipse cx="20.6" cy="60.3" rx="3.1" ry="1.5" fill={cream} />
            </g>
            <g className="av-leg-fn">
              <g className="av-stomp">
                <path d={SIDE_LEG} fill={creamLeg} />
                <ellipse cx="41.4" cy="60.3" rx="3.1" ry="1.5" fill={cream} />
                <path d="M40.4 60.6v.9M42.4 60.6v.9" {...toes} />
              </g>
            </g>
            <g className="av-side-head">
              <g className="gn-duck">
                <g transform="translate(15.6 8.2) scale(0.86)">
                  <GingerHead uid={`${uid}-side`} url={url} turned />
                </g>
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
  id: 'ginger',
  name: 'Ginger',
  about: 'Blue-eyed kitten',
  eyes: gingerEyes,
  travel: { x: 1.4, y: 1.1 },
  dilate: { x: 0.22, y: 0.18 },
  pivot: [32, 34],
  Art: GingerArt,
  lively: true,
  gait: 'quadruped',
  glow: true,
};
