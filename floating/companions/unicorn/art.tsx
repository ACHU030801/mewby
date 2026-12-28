import './life.css';
import { C, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the Unicorn: a little unicorn foal, whole, sitting up and facing us ----------
   Painted rather than flat, like the whole panda and Mewby: a pearly white coat lit softly from the upper left, with
   a faint iridescent sheen (pink, lilac, sky) and a soft lilac shade on the edges away from the light, so the pale
   coat holds its shape on a light desktop; a navy mane with violet and lilac streaks (a forelock swept over the brow,
   locks falling down one side of the neck) and a flowing tail in the same colours; a gold spiral horn that glints;
   pink inner ears; a lilac muzzle with nostrils; big marigold eyes that glow, with lashes and two sparkles; rosy
   cheeks; slender legs and lilac hooves. Its own gradients, so no av-fur.
   Its life in the bubble (Cat.tsx, ../life.css, ../gaits/quadruped.css, ./life.css): it breathes (av-breath), its
   mane drifts and its tail sways (un-sway). The sitting body is in two layers, av-up behind the head (tail, haunches
   and hind hooves av-seat, chest and neck mane) and av-up before it (its forelegs, av-arms, so a raised foreleg shows
   in front of its cheek: av-arm-left waves, cheers and stretches with its hoof's sole av-palm, and both rise in the
   dance, the right one's sole av-palm-right). Parts only the life shows start hidden: hind legs to dance on
   (av-stance, av-step); for a nap, lying with its legs folded under it (av-nap behind its head, which settles onto
   its forelegs; before it, av-nap-front, the folded forelegs and its tail curled round, the tip twitching in a dream,
   av-dream), eyes shut (av-shut), Zs (av-zzz) and a bubble at its nostril (av-bubble); an open grin (av-grin), notes
   to hum (av-notes), sparkles off the horn (av-sparkle, un-glint, un-aura); and a foal's cross: ears laid back, heavy
   brows over narrowed eyes (av-glare), a frown (av-frown), a toss of the mane, a snort (un-snort), its forelegs
   braced (av-crossed) and a front hoof stamping (av-stomp, with a thud, un-thud).
   Standing and strolling it turns side on, on four legs (av-side, ../gaits/quadruped.css): its head turned three
   quarters to us wearing the same face (av-side-head), its tail streaming behind (av-side-tail), its mane down its
   neck (un-side-mane), and four slender legs, near and far, front and back (av-leg-fn, av-leg-ff, av-leg-bn,
   av-leg-bf), each with a lower leg (un-shin) that folds at the knee or hock as it prances. */

export const unicornEyes: EyeSpec[] = [25.8, 38.2].map((cx) => ({
  cx,
  cy: 21.6,
  rx: 3.6,
  ry: 4.1,
  pupil: { rx: 2, ry: 2.6 },
  glint: { dx: 1.15, dy: -1.5, r: 1.05 },
  glint2: { dx: -1.2, dy: 1.5, r: 0.5 },
}));

export const UNI = {
  light: '#ffffff',
  coat: '#f7f3fd',
  coatShade: '#e8e2f4',
  coatDeep: '#c4b9de',
  edge: '#a99bcc',
  farLight: '#dcd3ec',
  farDeep: '#b3a6cf',
  pearlPink: '#ffd3e8',
  pearlLilac: '#d9ccff',
  pearlSky: '#c7ecfa',
  maneLight: '#424a8c',
  mane: '#262d5c',
  maneDeep: '#121633',
  violet: '#9b6ee0',
  lilac: '#cdb4f6',
  hornLight: '#fff3c4',
  hornDeep: '#c27c12',
  earLight: '#ffdbe5',
  earDeep: '#f09ab4',
  muzzleLight: '#faf6ff',
  muzzle: '#ebe1fb',
  muzzleDeep: '#cdb9f0',
  nostril: '#8f6cc6',
  irisLight: '#ffeaa8',
  irisDeep: '#c4740e',
  lash: '#1f2350',
  blush: '#ff8fb1',
  hoofLight: '#ddcbfb',
  hoof: '#a888e6',
  hoofDeep: '#7656c0',
  farHoof: '#8a6fc4',
  line: '#7a62a8',
  mouth: '#4a2a58',
  tongue: '#ff8ba0',
  brow: '#161a3c',
  browRim: '#5b63a8',
  puff: '#f1effa',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

// The head, drawn facing us. Side on, the same head is drawn smaller and turned three quarters toward the way it
// walks: each feature slides right (the far ones narrow) and the muzzle reaches forward, so the face and its moods are
// the same foal's.
const HEAD =
  'M32 9.4C39.4 9.4 44.8 14.4 45 21.4C45.2 25.6 43.4 28.6 41 30.6C40.6 34.6 36.8 37 32 37C27.2 37 23.4 34.6 23 30.6C20.6 28.6 18.8 25.6 19 21.4C19.2 14.4 24.6 9.4 32 9.4Z';
const MUZZLE = 'M32 26.8C36.9 26.8 40.5 29.1 40.6 32.2C40.7 35.2 37 37 32 37C27 37 23.3 35.2 23.4 32.2C23.5 29.1 27.1 26.8 32 26.8Z';
const EAR = 'M21.4 15.8C19.6 12 18.8 8.4 19 5.2C19.1 4.3 19.9 3.9 20.6 4.4C23.4 6.4 25.8 9 27.2 12Z';
const EAR_IN = 'M21.9 13.4C21 11 20.6 8.8 20.7 6.9C22.4 8.2 23.9 9.9 25 11.8Z';
const HORN = 'M29.6 12.2L31.3 2.2C31.45 1.4 32.55 1.4 32.7 2.2L34.4 12.2C32.8 12.9 31.2 12.9 29.6 12.2Z';
const HORN_GROOVES = 'M29.95 10L34.1 8.6M30.45 7.3L33.65 6.2M30.9 4.8L33.2 4';
const HORN_LIGHT = 'M30.15 9.2L33.9 7.9M30.6 6.5L33.45 5.5M31 4.1L33 3.4';
const BACK_MANE =
  'M31 9.6C24 9 17.4 12.6 15.6 19.6C14.4 24.6 14.8 30 17.2 34.4C17.4 31.8 18.2 30 19.6 28.8C19.2 30.8 19.6 32.8 20.8 34.4C20.6 29.4 20.4 24.4 21.4 19.8C22.4 15.6 25.8 12 31 9.6Z';
const BACK_MANE_STREAKS = 'M18.6 17.4C16.9 21 16.4 25.4 17.4 29.6';
const BACK_MANE_LILAC = 'M20.6 17.4C19.6 20.6 19.3 24 19.7 27.2';
const FORELOCK =
  'M34.8 10.8C30.4 9 24.4 10 21.2 13.6C20.2 14.8 19.8 16 19.9 17.2C20.8 16.2 22 15.6 23.4 15.4C23.4 16 23.7 16.5 24.2 16.9C25.6 15.4 28 14.6 30.8 14C32.6 13.6 34 12.6 34.8 10.8Z';
const FORELOCK_VIOLET = 'M31.6 11.2C27.4 11 23.6 12.6 21.4 15.4';
const FORELOCK_LILAC = 'M33.2 12.4C30 13.2 27 14.4 25 16';
const TUFT = 'M33.4 11.2C36.6 10.2 40.4 11 42.4 13.4C40.4 13 38.4 13.2 36.8 14C36 12.8 34.8 11.8 33.4 11.2Z';
const NOSTRIL = 'M29.4 30.4C28.5 30.6 28.1 31.5 28.6 32.3';
// A snort: a puff of breath from a nostril, down and out, with two little lines.
const SNORT = 'M26.6 33.2C27.4 32.4 28.8 32.6 29 33.6C29.9 33.7 30.3 34.8 29.7 35.4C29.6 36.4 28.4 36.9 27.6 36.3C26.8 37 25.4 36.6 25.4 35.5C24.4 35.2 24.4 33.8 25.4 33.6C25.6 33.2 26.1 33 26.6 33.2Z';
const SNORT_LINES = 'M24 33.4L22.6 32.8M23.8 35.6L22.4 36.2';
const HAPPY = 'M22.2 22.8Q25.8 18.4 29.4 22.8M22.7 21.7L21 20.9M23.5 20.6L22.4 19.2';
const SHUT = 'M22.2 21.8Q25.8 25.4 29.4 21.8M22.7 22.9L21.2 23.9M23.7 23.7L22.8 25';
// Cross: the eye cut flat by a lid slanting down to the nose, a heavy brow pressing on it.
const GLARE_EYE = 'M21.8 19.8L29.7 22.6C29.5 24.8 27.9 26 25.9 26C23.4 26 21.6 23.8 21.8 19.8Z';
const GLARE_BROW = 'M20 18C24.1 17.5 28.3 19.2 31.4 21.6C31.7 22.5 31.1 23.2 30.2 23C27.1 21.9 24 20.9 20.7 20.3C19.6 20 19.3 18.6 20 18Z';
const GLARE_RIM = 'M20.2 17.9C24.1 17.5 28.3 19.2 31.4 21.6';
const SPARKLE = (x: number, y: number, r: number) =>
  `M${x} ${y - r}Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y}Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r}Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y}Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z`;

/** A transform that slides a feature dx to the right, narrowing it about x = cx when s < 1. */
const slide = (dx: number, cx = 0, s = 1) =>
  s === 1 ? (dx ? `translate(${dx} 0)` : undefined) : `translate(${cx + dx} 0) scale(${s} 1) translate(${-cx} 0)`;

const FRONT = { earL: 0, earR: 0, eyeL: 0, eyeR: 0, far: 1, mid: 0, blushL: 0, blushR: 0, horn: 0, lean: 0, lock: 0, back: 0 };
const TURNED = { earL: 1.8, earR: 1.6, eyeL: 2.6, eyeR: 1.9, far: 0.8, mid: 3.6, blushL: 2.6, blushR: 1.1, horn: 2.2, lean: 12, lock: 1.8, back: -0.6 };

type Url = (n: string) => string;

/** Its eyes: as kit's Eyes draws them, with a warm glow around each, the top of the iris shaded under the lid, a lid
 *  line and lashes flicking out at the outer corner (inside the eye, so they blink with it). */
function UniEyes({ uid, k, eyes, url }: { uid: string; k: string; eyes: EyeSpec[]; url: Url }) {
  const clip = (i: number) => `${uid}-un-${k}-eye-${i}`;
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
          const s = e.rx / 3.6;
          const inner = e.cx - out * e.rx * 0.96;
          const outer = e.cx + out * e.rx * 1.02;
          const lid = `M${inner} ${e.cy - 1.1}Q${e.cx} ${e.cy - e.ry * 2 + 1.1} ${outer} ${e.cy - 1.1}`;
          const lashes =
            `M${outer - out * 0.2} ${e.cy - 1.3}L${outer + out * 1.7 * s} ${e.cy - 2.3}` +
            `M${e.cx + out * e.rx * 0.8} ${e.cy - e.ry * 0.66}L${e.cx + out * e.rx * 1.16} ${e.cy - e.ry * 1.06}`;
          return (
            <g className="av-eye" key={i}>
              <ellipse cx={e.cx} cy={e.cy} rx={e.rx + 1.5} ry={e.ry + 1.4} fill={url('halo')} />
              <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={url('iris')} />
              <g clipPath={`url(#${clip(i)})`}>
                <g className={i ? 'av-look-right' : 'av-look-left'}>
                  <ellipse className="av-pupil" cx={e.cx} cy={e.cy} rx={e.pupil!.rx} ry={e.pupil!.ry} fill={C.ink} />
                </g>
                <ellipse cx={e.cx} cy={e.cy - e.ry * 1.05} rx={e.rx * 1.2} ry={e.ry * 0.6} fill={UNI.maneDeep} opacity="0.3" />
              </g>
              <circle cx={e.cx + e.glint.dx * s} cy={e.cy + e.glint.dy} r={e.glint.r} fill={C.white} />
              {e.glint2 && <circle cx={e.cx + e.glint2.dx * s} cy={e.cy + e.glint2.dy} r={e.glint2.r} fill={C.white} opacity="0.85" />}
              <path d={lid} {...round} stroke={UNI.lash} strokeWidth="0.75" />
              <path d={lashes} {...round} stroke={UNI.lash} strokeWidth="0.7" />
            </g>
          );
        })}
      </g>
    </>
  );
}

/** The head with its mane, ears, horn and face; `turned` draws it three quarters toward the right, for the side-on
 *  figure. */
function UniHead({ uid, k, url, turned }: { uid: string; k: string; url: Url; turned?: boolean }) {
  const u = UNI;
  const t = turned ? TURNED : FRONT;
  const eyes = unicornEyes.map((e, i) =>
    i
      ? { ...e, cx: e.cx + t.eyeR, rx: e.rx * t.far, pupil: { rx: e.pupil!.rx * t.far, ry: e.pupil!.ry } }
      : { ...e, cx: e.cx + t.eyeL },
  );
  const left = slide(t.eyeL);
  const right = slide(t.eyeR, 38.2, t.far);
  const mid = slide(t.mid);
  const mane = url('mane');
  const streak = { ...round, strokeWidth: 0.9 };
  const horn = t.horn ? `translate(${t.horn} 0) rotate(${t.lean} 32 12.4)` : undefined;
  return (
    <>
      <defs>
        <clipPath id={`${uid}-un-${k}-head`}>
          <path d={HEAD} />
        </clipPath>
        {[0, 1].map((i) => (
          <clipPath id={`${uid}-un-${k}-glare-${i}`} key={i}>
            <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} />
          </clipPath>
        ))}
      </defs>
      {/* The mane falling behind its head, down one side. */}
      <g className="av-mane un-mane-back">
        <g transform={slide(t.back)}>
          <path d={BACK_MANE} fill={mane} />
          <path d={BACK_MANE_STREAKS} {...streak} stroke={u.violet} />
          <path d={BACK_MANE_LILAC} {...streak} stroke={u.lilac} strokeWidth="0.75" />
        </g>
      </g>
      <g transform={slide(t.earL)}>
        <g className="av-ear av-ear-left">
          <path d={EAR} fill={url('coat')} />
          <path d={EAR_IN} fill={url('ear')} />
        </g>
      </g>
      <g transform={slide(t.earR, 42.5, t.far)}>
        <g className="av-ear av-ear-right">
          <path d={mirror(EAR)} fill={url('coat')} />
          <path d={mirror(EAR_IN)} fill={url('ear')} />
        </g>
      </g>
      <path d={HEAD} fill={url('coat')} />
      <path d={HEAD} fill="none" stroke={url('edge')} strokeWidth="2.2" clipPath={`url(#${uid}-un-${k}-head)`} />
      <ellipse cx="25.6" cy="14.6" rx="6.2" ry="3.4" transform="rotate(-24 25.6 14.6)" fill={url('pearl')} opacity="0.8" />
      {/* Its forelock swept over its brow, and the horn rising through it. */}
      <g className="av-mane un-lock">
        <g transform={slide(t.lock)}>
          <path d={TUFT} fill={mane} />
          <path d="M35.2 11.6C37.6 11.4 39.8 12 41.2 13.2" {...streak} stroke={u.violet} strokeWidth="0.75" />
          <path d={FORELOCK} fill={mane} />
          <path d={FORELOCK_VIOLET} {...streak} stroke={u.violet} />
          <path d={FORELOCK_LILAC} {...streak} stroke={u.lilac} strokeWidth="0.75" />
        </g>
      </g>
      <g transform={horn}>
        <ellipse className="un-aura" opacity="0" cx="32" cy="7" rx="6.4" ry="8.4" fill={url('aura')} />
        <g className="av-horn">
          <path d={HORN} fill={url('horn')} />
          <path d={HORN_GROOVES} {...round} stroke={u.hornDeep} strokeWidth="0.7" />
          <path d={HORN_LIGHT} {...round} stroke={u.hornLight} strokeWidth="0.45" opacity="0.85" />
        </g>
        <path className="un-glint" opacity="0" d={SPARKLE(31.2, 5.2, 2.6)} fill={u.light} />
        <path className="av-sparkle un-sp1" d={SPARKLE(40.8, 4.6, 2)} fill={C.marigold} />
        <path className="av-sparkle un-sp2" d={SPARKLE(23.6, 3.6, 1.5)} fill={u.lilac} />
        <path className="av-sparkle un-sp3" d={SPARKLE(37.2, -0.6, 1.2)} fill={u.hornLight} />
      </g>
      <g className="av-face">
        <path d={MUZZLE} transform={slide(t.mid, 32, turned ? 0.94 : 1)} fill={url('muzzle')} />
        <UniEyes uid={uid} k={k} eyes={eyes} url={url} />
        <path className="av-happy" d={HAPPY} transform={left} {...round} stroke={u.lash} strokeWidth="1.5" />
        <path className="av-happy" d={mirror(HAPPY)} transform={right} {...round} stroke={u.lash} strokeWidth="1.5" />
        <path className="av-shut" opacity="0" d={SHUT} transform={left} {...round} stroke={u.lash} strokeWidth="1.3" />
        <path className="av-shut" opacity="0" d={mirror(SHUT)} transform={right} {...round} stroke={u.lash} strokeWidth="1.3" />
        <g className="av-glare" opacity="0">
          {[0, 1].map((i) => (
            <g key={i} transform={i ? right : left}>
              <g className="av-eye">
                <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} fill={url('iris')} />
                <g clipPath={`url(#${uid}-un-${k}-glare-${i})`}>
                  <g className={i ? 'av-look-right' : 'av-look-left'}>
                    <ellipse cx={i ? 37.8 : 26.2} cy="23.6" rx="1.25" ry="2.3" fill={C.ink} />
                  </g>
                </g>
                <circle cx={i ? 36.8 : 27.2} cy="24.3" r="0.5" fill={C.white} />
              </g>
              <path d={i ? mirror(GLARE_BROW) : GLARE_BROW} fill={u.brow} />
              <path d={i ? mirror(GLARE_RIM) : GLARE_RIM} {...round} stroke={u.browRim} strokeWidth="0.55" />
            </g>
          ))}
        </g>
        <g className="av-blush">
          <g transform={slide(t.blushL)}>
            <ellipse cx="21.4" cy="27.6" rx="2.8" ry="1.7" fill={url('blush')} opacity="0.62" />
          </g>
          <g transform={slide(t.blushR, 42.6, t.far)}>
            <ellipse cx="42.6" cy="27.6" rx="2.8" ry="1.7" fill={url('blush')} opacity="0.62" />
          </g>
        </g>
        <g transform={mid}>
          <path d={`${NOSTRIL}${mirror(NOSTRIL)}`} {...round} stroke={u.nostril} strokeWidth="1.15" />
          <ellipse cx="29.4" cy="28.6" rx="2.6" ry="0.85" fill={u.light} opacity="0.6" />
          <path className="av-smile" d="M29.4 33.8Q32 35.8 34.6 33.8" {...round} stroke={u.line} strokeWidth="0.85" />
          <g className="av-grin" opacity="0">
            <path d="M29.2 33.4H34.8C34.8 35.4 33.6 36.5 32 36.5S29.2 35.4 29.2 33.4Z" fill={u.mouth} />
            <path d="M30.5 35.7C30.9 35.2 31.4 35 32 35S33.1 35.2 33.5 35.7C33.1 36.2 32.6 36.5 32 36.5S30.9 36.2 30.5 35.7Z" fill={u.tongue} />
          </g>
          <path className="av-frown" opacity="0" d="M29.8 35.2Q32 33.2 34.2 35.2" {...round} stroke={u.line} strokeWidth="0.9" />
          {/* Cross, it snorts: a puff from each nostril. */}
          <g className="un-snort" opacity="0">
            {[0, 1].map((i) => (
              <g key={i}>
                <path d={i ? mirror(SNORT) : SNORT} fill={u.puff} stroke={u.coatDeep} strokeWidth="0.35" />
                <path d={i ? mirror(SNORT_LINES) : SNORT_LINES} {...round} stroke={u.coatDeep} strokeWidth="0.5" />
              </g>
            ))}
          </g>
          {/* Napping: a little bubble from its nostril, growing as it breathes out. */}
          <g className="av-bubble" opacity="0">
            <circle cx="37.6" cy="31.6" r="2.6" fill={url('bubble')} stroke={u.bubbleRim} strokeWidth="0.4" />
            <path d="M36.3 30.4Q36.8 29.6 37.7 29.5" {...round} stroke={u.light} strokeWidth="0.55" />
          </g>
        </g>
      </g>
    </>
  );
}

// The sitting body, facing us.
const BODY =
  'M32 31.4C26.6 31.4 23.4 35.2 22.4 40.6C21.2 46.6 19.6 51.4 19.6 55.6C19.6 59 21.8 60.8 24.8 60.8H39.2C42.2 60.8 44.4 59 44.4 55.6C44.4 51.4 42.8 46.6 41.6 40.6C40.6 35.2 37.4 31.4 32 31.4Z';
const CHEST = 'M32 33.6C35.4 33.6 37.8 36.2 38 40C38.2 44 35.8 47.8 32 50.2C28.2 47.8 25.8 44 26 40C26.2 36.2 28.6 33.6 32 33.6Z';
const NECK_MANE = 'M17.6 30C15.6 34.6 15.8 40 18.4 44.6C19.2 42.6 20.4 41.4 21.8 40.8C21.4 42.6 21.8 44.4 23 45.6C23.4 40.6 23.4 35.6 24.4 31.4Z';
const TAIL =
  'M41.6 58C47 60.6 54.6 59.8 57.6 55C60 51 59.2 45.4 55.6 41.8C54.4 40.6 52.6 40.2 51.6 41.2C54 42.8 55.6 45.6 55.4 48.8C55.2 52 52.8 54.6 49 55.2C46.6 55.6 44 55.4 41.8 54.6Z';
const TAIL_WISP = 'M44.6 55.6C49.2 55 52.4 52 52.2 48.2C52.1 46.6 51.4 45.2 50.2 44.4C50.8 46.8 50.6 49.4 49.2 51.4C48 53.2 46.4 54.6 44.6 55.6Z';
// Napping, lying down: her back and haunch, the mane along her neck, and the tail curled round before her.
const NAP_BODY = 'M12.4 60.8C11.2 55.6 13.4 50.4 18 47.2C23.6 43.4 31.4 41.4 39.4 41.4C47.6 41.4 54.6 45 57.4 50.8C59 54.2 58.6 58.2 56.6 60.8Z';
const NAP_MANE = 'M14.8 48.8C18.4 44.8 24.4 42.2 31.4 41.8C28.2 43.6 25.6 45.6 24 48C23 47 21.8 46.6 20.6 46.6C20.4 48 19.6 49 18.4 49.6C17.4 49 16 48.8 14.8 48.8Z';
const NAP_TAIL = 'M56.8 50.2C59.6 54.2 58.8 58.6 54.6 60.2C51.8 61.2 48.8 60.8 46.4 59.8';
// A foreleg facing us (the left; mirror() makes the right), its hoof, and a hind hoof peeking out by its haunch.
const LEG = 'M25.2 41.4C25.2 40 26.2 39.2 27.4 39.2C28.6 39.2 29.6 40 29.6 41.4L29.2 49.6C29.4 50.6 29.3 51.6 29 52.6L28.8 58.6L26 58.6L25.8 52.6C25.5 51.6 25.4 50.6 25.6 49.6Z';
const HOOF = 'M25.7 58.2L29.1 58.2L29.8 61C29.8 61.4 29.5 61.7 29.1 61.7L25.7 61.7C25.3 61.7 25 61.4 25 61Z';
const HIND_HOOF = 'M14.8 58.4L19.6 58.4L20.2 61C20.2 61.4 19.9 61.7 19.5 61.7L14.9 61.7C14.5 61.7 14.2 61.4 14.2 61Z';

// Side on, facing right: the barrel and neck in one, the tail streaming from the rump, the mane down the neck.
const SIDE_BODY =
  'M17.4 36.6C22 35.2 28.4 35.2 32.6 35.8C34.4 31.6 37 28.2 40.4 26.2L47.6 28.4C47.2 31.6 46.6 34.6 46.2 37.4C47 39.6 47.2 42.2 46.4 44.4C45.4 47.4 43 49 39.6 49.2C35 49.4 30.6 48.4 26.8 48.4C22.8 48.4 19.6 49.4 17 48.2C14.4 47 13.2 44.4 13.4 41.6C13.6 38.8 15 37.2 17.4 36.6Z';
const SIDE_TAIL =
  'M16.4 37.4C11.6 36.6 7.4 39.4 6.2 44.4C5.2 48.6 6.4 53 9.4 55.8C8.8 52.6 9.2 49.6 10.8 47.6C10.6 50.4 11.6 52.8 13.4 54.2C12.4 49.8 13 45.6 15.4 42.6C16.4 41.2 17.2 39.4 16.4 37.4Z';
const SIDE_MANE =
  'M38.6 16.6C34.6 19.6 32.6 24.6 32.4 30C32.2 33.4 31.2 36 29.6 38C32.4 37.8 34.4 36.4 35.6 34.4C35.8 36 35.4 37.4 34.6 38.6C37.4 37.6 38.8 35.2 39 32.4C39.6 28 40.8 24 43 20.8Z';
// Its legs side on: the foreleg (upper, and the lower leg below the knee that folds), the hind leg (the haunch and the
// lower leg below the hock), and a hoof with its toe forward.
const FORE_TOP = 'M38.2 41.4C38.2 39.4 39.4 38.4 40.8 38.4C42.2 38.4 43.2 39.4 43.2 41.4L42.6 51.6C42.6 52.8 41.8 53.6 40.8 53.6C39.8 53.6 39 52.8 38.9 51.6Z';
const FORE_SHIN = 'M39.3 52.2C39.3 51.3 40 50.8 40.8 50.8C41.6 50.8 42.3 51.3 42.3 52.2L42 58.6L39.6 58.6Z';
const FORE_HOOF = 'M39.4 58.2L42.1 58.2L43.4 61.1C43.5 61.5 43.2 61.7 42.9 61.7L39.3 61.7C39 61.7 38.9 61.5 38.9 61.2Z';
const HAUNCH = 'M14.4 42C14.6 38 18 36 21.6 36.6C25.2 37.2 27 40.4 26.4 44C25.8 47.2 24 49.8 22.2 51.6L18.6 51.6C16.2 49.2 14.2 45.6 14.4 42Z';
const HIND_SHIN = 'M18.6 50.6C18.6 49.8 19.4 49.2 20.3 49.2C21.2 49.2 21.9 49.8 21.9 50.6L21.6 58.6L19.1 58.6L18.9 54.6C18.3 53.6 18.2 52.4 18.6 50.6Z';
const HIND_HOOF_SIDE = 'M18.9 58.2L21.7 58.2L23 61.1C23.1 61.5 22.8 61.7 22.5 61.7L18.8 61.7C18.5 61.7 18.4 61.5 18.4 61.2Z';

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

function UnicornArt({ uid }: { uid: string }) {
  const u = UNI;
  const id = (name: string) => `${uid}-un-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const coat = url('coat');
  const leg = url('leg');
  const far = url('far');
  const hoof = url('hoof');
  const mane = url('mane');
  const streak = { ...round, strokeWidth: 0.9 };
  const hoofLine = { ...round, stroke: u.hoofLight, strokeWidth: 0.5, opacity: 0.8 };
  return (
    <>
      <defs>
        <radialGradient id={id('coat')} cx="0.36" cy="0.26" r="0.9">
          <stop offset="0" stopColor={u.light} />
          <stop offset="0.55" stopColor={u.coat} />
          <stop offset="0.88" stopColor={u.coatShade} />
          <stop offset="1" stopColor={u.coatDeep} />
        </radialGradient>
        <radialGradient id={id('side')} gradientUnits="userSpaceOnUse" cx="24" cy="36" r="30">
          <stop offset="0" stopColor={u.light} />
          <stop offset="0.45" stopColor={u.coat} />
          <stop offset="0.85" stopColor={u.coatShade} />
          <stop offset="1" stopColor={u.coatDeep} />
        </radialGradient>
        <linearGradient id={id('leg')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={u.light} />
          <stop offset="0.5" stopColor={u.coat} />
          <stop offset="0.86" stopColor={u.coatShade} />
          <stop offset="1" stopColor={u.coatDeep} />
        </linearGradient>
        <linearGradient id={id('far')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={u.farLight} />
          <stop offset="1" stopColor={u.farDeep} />
        </linearGradient>
        <linearGradient id={id('edge')} x1="0.15" y1="0.1" x2="0.85" y2="0.95">
          <stop offset="0.45" stopColor={u.edge} stopOpacity="0" />
          <stop offset="1" stopColor={u.edge} stopOpacity="0.85" />
        </linearGradient>
        {/* A pearly sheen: a soft highlight with rings of pink, lilac and sky, as on a pearl or a soap bubble. */}
        <radialGradient id={id('pearl')}>
          <stop offset="0" stopColor={u.light} stopOpacity="0.95" />
          <stop offset="0.38" stopColor={u.pearlPink} stopOpacity="0.75" />
          <stop offset="0.62" stopColor={u.pearlLilac} stopOpacity="0.6" />
          <stop offset="0.82" stopColor={u.pearlSky} stopOpacity="0.45" />
          <stop offset="1" stopColor={u.pearlSky} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('chin')}>
          <stop offset="0" stopColor={u.coatDeep} stopOpacity="0.55" />
          <stop offset="1" stopColor={u.coatDeep} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('sheen')}>
          <stop offset="0" stopColor={u.light} stopOpacity="0.9" />
          <stop offset="1" stopColor={u.light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('chest')} cx="0.45" cy="0.35" r="0.7">
          <stop offset="0" stopColor={u.light} />
          <stop offset="1" stopColor={u.light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('mane')} cx="0.34" cy="0.22" r="0.95">
          <stop offset="0" stopColor={u.maneLight} />
          <stop offset="0.5" stopColor={u.mane} />
          <stop offset="1" stopColor={u.maneDeep} />
        </radialGradient>
        <linearGradient id={id('horn')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={u.hornLight} />
          <stop offset="0.45" stopColor={C.marigold} />
          <stop offset="1" stopColor={u.hornDeep} />
        </linearGradient>
        <radialGradient id={id('aura')}>
          <stop offset="0" stopColor={u.hornLight} stopOpacity="0.9" />
          <stop offset="0.55" stopColor={C.marigold} stopOpacity="0.35" />
          <stop offset="1" stopColor={C.marigold} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('ear')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={u.earLight} />
          <stop offset="1" stopColor={u.earDeep} />
        </linearGradient>
        <radialGradient id={id('muzzle')} cx="0.38" cy="0.28" r="0.8">
          <stop offset="0" stopColor={u.muzzleLight} />
          <stop offset="0.55" stopColor={u.muzzle} />
          <stop offset="1" stopColor={u.muzzleDeep} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.42" cy="0.34" r="0.75">
          <stop offset="0" stopColor={u.irisLight} />
          <stop offset="0.55" stopColor={C.marigold} />
          <stop offset="1" stopColor={u.irisDeep} />
        </radialGradient>
        <radialGradient id={id('halo')}>
          <stop offset="0.6" stopColor={C.marigold} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.marigold} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={u.blush} />
          <stop offset="1" stopColor={u.blush} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('hoof')} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0" stopColor={u.hoofLight} />
          <stop offset="0.45" stopColor={u.hoof} />
          <stop offset="1" stopColor={u.hoofDeep} />
        </linearGradient>
        <radialGradient id={id('bubble')} cx="0.38" cy="0.34" r="0.7">
          <stop offset="0" stopColor={u.light} stopOpacity="0.35" />
          <stop offset="0.7" stopColor={u.bubble} stopOpacity="0.45" />
          <stop offset="1" stopColor={u.bubbleRim} stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id={id('shadow')}>
          <stop offset="0" stopColor={C.deep} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.deep} stopOpacity="0" />
        </radialGradient>
        <clipPath id={id('body')}>
          <path d={BODY} />
        </clipPath>
        <clipPath id={id('nap')}>
          <path d={NAP_BODY} />
        </clipPath>
        <clipPath id={id('side-body')}>
          <path d={SIDE_BODY} />
        </clipPath>
      </defs>
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="18" ry="2.3" fill={url('shadow')} />
      <g className="av-body">
        {/* Up on its hind legs to dance. */}
        <g className="av-stance" opacity="0">
          {[0, 1].map((i) => {
            const SHANK = 'M23.6 50.8L27.2 50.8L26.8 58.6L24 58.6Z';
            return (
              <g className={`av-step ${i ? 'av-step-right' : 'av-step-left'}`} key={i}>
                <path d={i ? mirror(SHANK) : SHANK} fill={leg} />
                <ellipse cx={i ? 38.8 : 25.2} cy="50.6" rx="4.6" ry="5.4" fill={coat} />
                <path d={i ? mirror('M23.7 58.2L27.1 58.2L27.8 61C27.8 61.4 27.5 61.7 27.1 61.7L23.7 61.7C23.3 61.7 23 61.4 23 61Z') : 'M23.7 58.2L27.1 58.2L27.8 61C27.8 61.4 27.5 61.7 27.1 61.7L23.7 61.7C23.3 61.7 23 61.4 23 61Z'} fill={hoof} />
              </g>
            );
          })}
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              <g className="un-sway">
                <g className="un-tail">
                  <path d={TAIL} fill={mane} />
                  <path d="M44 56.8C49 58.6 54.4 57.8 56.6 54C58.2 51.2 58 47 56 44" {...streak} stroke={u.violet} />
                  <path d="M45.6 58.6C49 59.6 52.8 59.2 55.4 57.6" {...streak} stroke={u.lilac} strokeWidth="0.7" />
                  <path d={TAIL_WISP} fill={mane} />
                  <path d="M46.4 54.6C49 53.4 50.8 51 51 48.2" {...streak} stroke={u.lilac} strokeWidth="0.7" />
                </g>
              </g>
              <path d={BODY} fill={coat} />
              <path d={BODY} fill="none" stroke={url('edge')} strokeWidth="2.2" clipPath={url('body')} />
              <path d={CHEST} fill={url('chest')} opacity="0.85" />
              <ellipse cx="27.6" cy="39.6" rx="3.4" ry="5.6" transform="rotate(16 27.6 39.6)" fill={url('pearl')} opacity="0.7" />
              <ellipse cx="32" cy="37.4" rx="7.2" ry="2.6" fill={url('chin')} />
              <path d="M20.2 57C22.2 59.8 26.6 60.8 32 60.8S41.8 59.8 43.8 57C40.4 58.6 36.4 59.2 32 59.2S23.6 58.6 20.2 57Z" fill={u.coatDeep} opacity="0.45" />
              {/* Its mane falls down the side of its neck. */}
              <g className="un-neck-mane">
                <path d={NECK_MANE} fill={mane} />
                <path d="M18.4 33.6C17.4 36.8 17.6 40 18.8 42.6" {...streak} stroke={u.violet} />
                <path d="M21.4 33.4C20.8 36.4 20.8 39.4 21.6 42" {...streak} stroke={u.lilac} strokeWidth="0.75" />
              </g>
              {/* Its haunches, the hind legs folded at its sides, and the hind hooves peeking out before them. */}
              <g className="av-seat">
                <path d={`M15.4 47.4C17.4 45 21 44.2 24.2 45.4${mirror('M15.4 47.4C17.4 45 21 44.2 24.2 45.4')}`} {...round} stroke={u.coatDeep} strokeWidth="1.2" opacity="0.5" />
                <ellipse cx="20.8" cy="52.4" rx="6.4" ry="7.6" transform="rotate(14 20.8 52.4)" fill={coat} />
                <ellipse cx="18.8" cy="50" rx="2.8" ry="4.2" transform="rotate(14 18.8 50)" fill={url('pearl')} opacity="0.75" />
                <path d={HIND_HOOF} fill={hoof} />
                <path d="M15.2 59.4L19.2 59.4" {...hoofLine} />
                <ellipse cx="43.2" cy="52.4" rx="6.4" ry="7.6" transform="rotate(-14 43.2 52.4)" fill={coat} />
                <ellipse cx="41.8" cy="49.6" rx="2.2" ry="3.4" transform="rotate(-14 41.8 49.6)" fill={url('pearl')} opacity="0.5" />
                <path d={mirror(HIND_HOOF)} fill={hoof} />
                <path d="M44.8 59.4L48.8 59.4" {...hoofLine} />
              </g>
            </g>
            {/* Napping, lying down with its legs folded under it: its back, haunch and folded hind leg behind the head,
                which rests on its forelegs. */}
            <g className="av-nap" opacity="0">
              <path d={NAP_BODY} fill={coat} />
              <path d={NAP_BODY} fill="none" stroke={url('edge')} strokeWidth="2.2" clipPath={url('nap')} />
              <ellipse cx="36" cy="44.8" rx="8.4" ry="2.4" fill={url('pearl')} opacity="0.75" />
              <path d="M38.6 55.6C38.6 49.6 43.2 45.6 48.8 45.6C53.2 45.6 56.6 48.6 57.4 52.6" {...round} stroke={u.coatDeep} strokeWidth="1" opacity="0.5" />
              <path d="M41.6 48.6C43.8 46.8 47 46.2 50 46.8" {...round} stroke={u.light} strokeWidth="0.9" />
              {/* The hind leg tucked forward under her, its hoof peeking out. */}
              <path d="M39.2 57.4C42.6 56.2 47.2 56.4 50.4 57.6L50.4 60.8L39.8 60.8C38.6 60.8 37.8 59.8 38 58.8C38.1 58.1 38.5 57.6 39.2 57.4Z" fill={leg} />
              <path d="M38.2 57.4C36.6 57.6 35.6 58.8 35.8 59.8C36 60.4 36.6 60.8 37.4 60.8L39.6 60.8L39.4 57.4Z" fill={hoof} />
              <path d={NAP_MANE} fill={mane} />
              <path d="M17.4 47.6C21 44.8 25.4 43 30 42.4" {...streak} stroke={u.violet} />
            </g>
            <g className="av-head">
              <UniHead uid={uid} k="f" url={url} />
            </g>
            {/* Its forelegs, before the head so a raised one shows in front of its cheek. */}
            <g className="av-up">
              <g className="av-arms">
                {[0, 1].map((i) => {
                  const cx = i ? 36.6 : 27.4;
                  return (
                    <g className={i ? 'av-arm-right' : 'av-arm-left'} key={i}>
                      <path d={i ? mirror(LEG) : LEG} fill={leg} />
                      <path d={`M${cx - 1.4} 51.2Q${cx} 52 ${cx + 1.4} 51.2`} {...round} stroke={u.coatDeep} strokeWidth="0.6" opacity="0.6" />
                      <path d={i ? mirror(HOOF) : HOOF} fill={hoof} />
                      <path d={`M${cx - 1.6} 59.2L${cx + 1.6} 59.2`} {...hoofLine} />
                      <g className={i ? 'av-palm-right' : 'av-palm'} opacity="0">
                        <ellipse cx={cx} cy="61.2" rx="2.3" ry="1" fill={u.hoofDeep} />
                        <path d={`M${cx - 0.9} 61L${cx} 61.6L${cx + 0.9} 61`} {...round} stroke={u.hoofLight} strokeWidth="0.45" />
                      </g>
                    </g>
                  );
                })}
              </g>
              {/* Cross: forelegs braced apart, the right one stamping. */}
              <g className="av-crossed" opacity="0">
                <g transform="rotate(5 27.4 41)">
                  <path d={LEG} fill={leg} />
                  <path d={HOOF} fill={hoof} />
                </g>
                <ellipse cx="36.6" cy="61.4" rx="2.8" ry="0.75" fill={u.coatDeep} opacity="0.55" />
                <g className="av-stomp">
                  <path d={mirror(LEG)} fill={leg} />
                  <path d={mirror(HOOF)} fill={hoof} />
                  <path d="M35 59.2L38.2 59.2" {...hoofLine} />
                </g>
                <path className="un-thud" opacity="0" d="M33.4 60.4L31.8 59.4M39.8 60.4L41.4 59.4M33.8 58.4L32.6 56.8M39.4 58.4L40.6 56.8" {...round} stroke={u.coatDeep} strokeWidth="0.7" />
              </g>
            </g>
            {/* Napping: its forelegs folded under its chin, hooves tucked, and its tail curled round before them. */}
            <g className="av-nap-front" opacity="0">
              <path d="M12.6 56.4C12.6 54.4 14.4 53.2 16.6 53.4L24.6 54C26.6 54.2 27.6 55.6 27.4 57.2C27.2 58.8 25.8 59.8 24 59.6L16 59.4C14 59.2 12.6 58.2 12.6 56.4Z" fill={leg} />
              <path d="M11.2 57.6C10.6 56 11.4 54.6 13 54.4L14.2 54.4L15 59.6L13.4 59.6C12.4 59.6 11.6 58.8 11.2 57.6Z" fill={hoof} />
              <path d="M23 57.6C23 55.6 24.8 54.4 27 54.6L35 55.2C37 55.4 38 56.8 37.8 58.4C37.6 60 36.2 61 34.4 60.8L26.4 60.6C24.4 60.4 23 59.4 23 57.6Z" fill={leg} />
              <path d="M21.6 58.8C21 57.2 21.8 55.8 23.4 55.6L24.6 55.6L25.4 60.8L23.8 60.8C22.8 60.8 22 60 21.6 58.8Z" fill={hoof} />
              <path d={NAP_TAIL} {...round} stroke={u.maneDeep} strokeWidth="3.4" opacity="0.25" transform="translate(0 0.8)" />
              <path d={NAP_TAIL} {...round} stroke={mane} strokeWidth="3.4" />
              <path d="M57.4 53.6C58 56.8 56.4 58.8 53.6 59.6C51.4 60.2 49 60 47 59.4" {...round} stroke={u.violet} strokeWidth="0.8" />
              <g className="av-dream">
                <path d="M46.4 59.8C43.8 59 42.8 56.8 44 55.2C44.8 54.2 46.2 54.2 46.8 55.2" {...round} stroke={mane} strokeWidth="3.2" />
                <path d="M44.4 57.4C44.2 56.6 44.4 55.8 45 55.4" {...round} stroke={u.lilac} strokeWidth="0.75" />
              </g>
            </g>
            <Zs />
            <g className="av-notes" opacity="0">
              <g>
                <ellipse cx="52.4" cy="14.2" rx="1.5" ry="1.1" transform="rotate(-22 52.4 14.2)" fill={u.violet} />
                <path d="M53.7 13.7V8.6q1.7.5 2.3 2.3" {...round} stroke={u.violet} strokeWidth="0.9" />
              </g>
              <g>
                <ellipse cx="57.4" cy="8.4" rx="1.3" ry="0.95" transform="rotate(-22 57.4 8.4)" fill={C.marigold} />
                <path d="M58.5 8V3.6q1.5.4 2 2" {...round} stroke={C.marigold} strokeWidth="0.8" />
              </g>
            </g>
          </g>
        </g>
        {/* Standing and strolling: side on, facing right, on four slender legs (../gaits/quadruped.css). */}
        <g className="av-side" opacity="0">
          <g className="av-side-bob">
            <g className="av-side-tail">
              <path d={SIDE_TAIL} fill={mane} />
              <path d="M14.2 39C10.6 39.6 8.2 42.4 7.6 46.2C7.2 49 7.8 51.6 9.2 53.6" {...streak} stroke={u.violet} />
              <path d="M15 41.6C12.8 44.2 12 47.6 12.6 51" {...streak} stroke={u.lilac} strokeWidth="0.75" />
            </g>
            <g className="av-leg-bf">
              <g transform="translate(3.4 0)">
                <path d={HAUNCH} fill={far} />
                <g className="un-shin">
                  <path d={HIND_SHIN} fill={far} />
                  <path d={HIND_HOOF_SIDE} fill={u.farHoof} />
                </g>
              </g>
            </g>
            <g className="av-leg-ff">
              <g transform="translate(-3 0)">
                <path d={FORE_TOP} fill={far} />
                <g className="un-shin">
                  <path d={FORE_SHIN} fill={far} />
                  <path d={FORE_HOOF} fill={u.farHoof} />
                </g>
              </g>
            </g>
            <path d={SIDE_BODY} fill={url('side')} />
            <path d={SIDE_BODY} fill="none" stroke={url('edge')} strokeWidth="2.2" clipPath={url('side-body')} />
            <path d="M16.4 47.6C20 49.6 24 48.8 27.4 48.8C31.4 48.8 36 50.2 40.6 50C43 49.8 44.8 49 46.2 47.6C45 49.6 43 50.8 40.4 50.8C35.2 51 30.6 49.8 26.6 49.6C22.8 49.4 19.6 50.6 16.8 49.6Z" fill={u.coatDeep} opacity="0.45" transform="translate(0 -1.2)" />
            <ellipse cx="27.4" cy="38.8" rx="8" ry="2.4" fill={url('pearl')} opacity="0.75" />
            <g className="un-side-mane">
              <path d={SIDE_MANE} fill={mane} />
              <path d="M37.2 19.8C34.8 23 33.8 27 33.8 31C33.8 33.6 33 35.6 31.8 37.2" {...streak} stroke={u.violet} />
              <path d="M40.2 21.6C38.6 24.6 37.6 28.4 37.4 32.4" {...streak} stroke={u.lilac} strokeWidth="0.75" />
            </g>
            <g className="av-leg-bn">
              <path d={HAUNCH} fill={url('side')} />
              <ellipse cx="18.6" cy="41" rx="3" ry="3.8" transform="rotate(-20 18.6 41)" fill={url('pearl')} opacity="0.7" />
              <path d="M16.2 40.6C17.2 38.6 19.2 37.4 21.4 37.6" {...round} stroke={u.light} strokeWidth="0.8" opacity="0.8" />
              <path d="M24.6 39.4C26.8 41.6 26.8 45.4 24.6 48.6" {...round} stroke={u.coatDeep} strokeWidth="0.8" opacity="0.5" />
              <g className="un-shin">
                <path d={HIND_SHIN} fill={leg} />
                <path d={HIND_HOOF_SIDE} fill={hoof} />
                <path d="M19.2 59.2L21.9 59.2" {...hoofLine} />
              </g>
            </g>
            <g className="av-leg-fn">
              <path d={FORE_TOP} fill={leg} />
              <g className="un-shin">
                <path d={FORE_SHIN} fill={leg} />
                <path d={FORE_HOOF} fill={hoof} />
                <path d="M39.7 59.2L42.4 59.2" {...hoofLine} />
              </g>
            </g>
            <g className="av-side-head">
              <g transform="translate(21.5 6.5) scale(0.72)">
                <UniHead uid={uid} k="s" url={url} turned />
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
  id: 'unicorn',
  name: 'Unicorn',
  about: 'Magic horn',
  eyes: unicornEyes,
  travel: { x: 1.3, y: 1 },
  dilate: { x: 0.24, y: 0.2 },
  pivot: [32, 34],
  Art: UnicornArt,
  lively: true,
  gait: 'quadruped',
  glow: true,
};
