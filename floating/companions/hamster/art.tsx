import './life.css';
import { C, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the hamster: a plump golden hamster, whole, sitting up and facing us, a sunflower seed in its paws ----------
   Painted rather than flat, like the whole panda: golden fur lit softly from the upper left with a sheen on the crown
   and a darker stripe down it, a cream face, cheek pouches and tummy, round ears lined in pink, shiny dark eyes with a
   warm depth, a faint glow and two sparkles, a pink nose, rosy cheeks, fine whiskers, little pink paws and feet, and a
   tiny tail. Its own gradients, so no av-fur.
   Its life in the bubble (Cat.tsx, ../life.css, ../gaits/quadruped.css, ./life.css): it breathes (av-breath) and now
   and then nibbles its seed (hm-nibble, below). The sitting body is in two layers: av-up behind the head (its tail,
   body, tummy, and its haunches and feet av-seat, the left one stamping av-stomp) and av-up before it (its short
   forelegs, av-arms, so a raised paw shows in front of its cheek: av-arm-left waves, cheers and stretches with its pink
   pad av-palm, and av-arm-right holds the seed, and both rise in the dance, the right one's pad av-palm-right). Its
   cheek pouches (av-cheek) puff round as it hums and hugely when it is cross. Parts only the life shows start hidden:
   short hind legs to dance on (av-stance, av-step); for a nap, curled up in a fluffy ball (av-nap behind its head, which
   settles onto its paws; before it, av-nap-front, the paws hugging the seed and a hind foot that twitches in a dream,
   av-dream), eyes shut (av-shut), Zs (av-zzz) and a bubble at its nose (av-bubble); an open grin with two little teeth
   (av-grin), notes to hum (av-notes); and its cross pose: paws gripping the seed tight to its chest (av-crossed), heavy
   brows over flattened eyes (av-glare) and a frown (av-frown).
   Standing and strolling it turns side on, on four short legs (av-side, ../gaits/quadruped.css), a quick scurry: its
   round body low, its head turned three quarters to us wearing the same face (av-side-head), the seed tucked into the
   near cheek pouch (it bulges), its tiny tail (av-side-tail) and four little legs, near and far, front and back
   (av-leg-fn, av-leg-ff, av-leg-bn, av-leg-bf), all riding on av-side-bob. */

export const hamsterEyes: EyeSpec[] = [24.4, 39.6].map((cx) => ({
  cx,
  cy: 21.4,
  rx: 3.2,
  ry: 3.5,
  pupil: { rx: 2.3, ry: 2.6 },
  glint: { dx: 1.1, dy: -1.35, r: 1.1 },
  glint2: { dx: -1.15, dy: 1.3, r: 0.5 },
}));

const HAM = {
  light: '#ffffff',
  furLight: '#ffd894',
  fur: C.hamster,
  furDeep: '#c77722',
  furDark: '#9c5814',
  farLight: '#dc9442',
  farDeep: '#9f5a18',
  cream: '#fffaf1',
  creamMid: '#fdedd6',
  creamShade: '#eccb9a',
  earLight: '#ffdcd6',
  earDeep: '#ec9590',
  pawLight: '#ffd6d0',
  paw: '#f8aba5',
  pawDeep: '#e5807c',
  noseLight: '#ffcccb',
  nose: '#f4949a',
  noseDeep: '#d76f79',
  irisGlow: '#a3643a',
  iris: '#4c2813',
  irisDeep: '#1e0e06',
  pupil: '#120804',
  blush: '#ff8d88',
  line: '#8a4f2e',
  mouth: '#5b2a22',
  tongue: '#ff8b90',
  brow: '#6b3613',
  browRim: '#b8742e',
  happy: '#4a2713',
  shut: '#7e4a26',
  whisker: '#b47c50',
  seedLight: '#6a79ad',
  seed: C.seed,
  seedDeep: '#1c2241',
  stripe: '#eef0f8',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

// The head, drawn facing us: a round bun, wider at the cheeks. Side on, the same head is drawn smaller and turned
// three quarters toward the way it walks: each feature slides right (and the far ones narrow), so the face and its
// moods are the same hamster's.
const HEAD =
  'M32 7.4C22.2 7.4 15.6 13.4 14.8 21.2C13.4 23.4 12.4 26.2 12.6 29C13 33.8 17.2 37.2 22.6 38C25.8 38.5 28.9 38.7 32 38.7C35.1 38.7 38.2 38.5 41.4 38C46.8 37.2 51 33.8 51.4 29C51.6 26.2 50.6 23.4 49.2 21.2C48.4 13.4 41.8 7.4 32 7.4Z';
// The cream of its face: up between the eyes in a narrow blaze, out under them, over the cheeks and round the chin.
const MASK =
  'M32 19.6C33.9 19.6 35.2 22.4 37.2 24.2C39.8 26.4 44.8 24.8 48.6 25.6C51 26.2 51.8 28.8 51.2 31C50 35.2 46.2 37.4 41.4 38C38.2 38.5 35.1 38.7 32 38.7C28.9 38.7 25.8 38.5 22.6 38C17.8 37.4 14 35.2 12.8 31C12.2 28.8 13 26.2 15.4 25.6C19.2 24.8 24.2 26.4 26.8 24.2C28.8 22.4 30.1 19.6 32 19.6Z';
const CHEEK_SHADE = 'M12.4 32.6Q14.2 36 18.2 36.3Q21.8 36.4 23.8 33.6';
const CROWN = 'M32 8.6C33.2 9.9 33.4 12.2 32.6 14.2C32.3 14.8 31.7 14.8 31.4 14.2C30.6 12.2 30.8 9.9 32 8.6Z';
const HAPPY = 'M21 22.6Q24.4 18.6 27.8 22.6';
const SHUT = 'M21 21.6Q24.4 24.8 27.8 21.6';
const WHISKERS = 'M27.2 28.4L19.4 27.2M27.4 29.8L19.8 30.8';
// Cross: the eye cut flat by a lid slanting down to the nose, a heavy brow pressing on it.
const GLARE_EYE = 'M20.9 20L28 22.3C27.9 24.4 26.4 25.7 24.4 25.7C22.3 25.7 20.8 23.6 20.9 20Z';
const GLARE_BROW =
  'M19 18.2C22.8 17.8 26.8 19.4 29.8 21.8C30.1 22.7 29.5 23.4 28.6 23.2C25.8 22 22.9 21.1 19.9 20.6C18.8 20.4 18.4 18.8 19 18.2Z';
const GLARE_RIM = 'M19.3 18.1C22.9 17.8 26.8 19.4 29.8 21.8';

/** A transform that slides a feature dx to the right, narrowing it about x = cx when s < 1. */
const slide = (dx: number, cx = 0, s = 1) =>
  s === 1 ? (dx ? `translate(${dx} 0)` : undefined) : `translate(${cx + dx} 0) scale(${s} 1) translate(${-cx} 0)`;

const FRONT = { earL: 0, earR: 0, eyeL: 0, eyeR: 0, far: 1, mid: 0, cheekL: 0, cheekR: 0, crown: 0, whiskL: 0, whiskR: 0, whiskS: 1 };
const TURNED = { earL: 2.6, earR: 1.2, eyeL: 2.8, eyeR: 2.3, far: 0.8, mid: 4.4, cheekL: 2, cheekR: 2.2, crown: 2.8, whiskL: 3, whiskR: 3.6, whiskS: 0.7 };

/** Its eyes, as kit's Eyes draws them: dark and shiny, with a warm depth low in the iris, a faint glow around each,
 *  the top shaded under the lid, and two sparkles. */
function HamsterEyes({ uid, k, eyes, url }: { uid: string; k: string; eyes: EyeSpec[]; url: (n: string) => string }) {
  const clip = (i: number) => `${uid}-hm-${k}-eye-${i}`;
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
            <ellipse cx={e.cx} cy={e.cy} rx={e.rx + 1.5} ry={e.ry + 1.4} fill={url('halo')} />
            <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={url('iris')} />
            <g clipPath={`url(#${clip(i)})`}>
              <g className={i ? 'av-look-right' : 'av-look-left'}>
                <ellipse className="av-pupil" cx={e.cx} cy={e.cy - 0.1} rx={e.pupil!.rx} ry={e.pupil!.ry} fill={HAM.pupil} />
              </g>
              <ellipse cx={e.cx} cy={e.cy - e.ry * 1.08} rx={e.rx * 1.25} ry={e.ry * 0.6} fill={HAM.irisDeep} opacity="0.45" />
            </g>
            <circle cx={e.cx + e.glint.dx * (e.rx / 3.2)} cy={e.cy + e.glint.dy} r={e.glint.r} fill={C.white} />
            {e.glint2 && <circle cx={e.cx + e.glint2.dx * (e.rx / 3.2)} cy={e.cy + e.glint2.dy} r={e.glint2.r} fill={C.white} opacity="0.85" />}
          </g>
        ))}
      </g>
    </>
  );
}

/** The head with its ears and face; `turned` draws it three quarters toward the right, for the side-on figure, and
 *  `pouch` fills the near cheek with the seed. */
function HamsterHead({ uid, k, url, turned, pouch }: { uid: string; k: string; url: (n: string) => string; turned?: boolean; pouch?: boolean }) {
  const h = HAM;
  const t = turned ? TURNED : FRONT;
  const eyes = hamsterEyes.map((e, i) =>
    i ? { ...e, cx: e.cx + t.eyeR, rx: e.rx * t.far, pupil: { rx: e.pupil!.rx * t.far, ry: e.pupil!.ry } } : { ...e, cx: e.cx + t.eyeL },
  );
  const left = slide(t.eyeL);
  const right = slide(t.eyeR, 39.6, t.far);
  const mid = slide(t.mid);
  const fur = url('fur');
  const headClip = `url(#${uid}-hm-${k}-head)`;
  return (
    <>
      <defs>
        <clipPath id={`${uid}-hm-${k}-head`}>
          <path d={HEAD} />
        </clipPath>
        {[0, 1].map((i) => (
          <clipPath id={`${uid}-hm-${k}-glare-${i}`} key={i}>
            <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} />
          </clipPath>
        ))}
      </defs>
      <g transform={slide(t.earL)}>
        <g className="av-ear av-ear-left">
          <ellipse cx="18.4" cy="11.2" rx="5.7" ry="5.9" transform="rotate(-16 18.4 11.2)" fill={fur} />
          <ellipse cx="18.9" cy="11.9" rx="3.5" ry="3.8" transform="rotate(-16 18.9 11.9)" fill={url('ear')} />
          <path d="M15.6 9.4Q16.6 7.2 18.8 6.6" {...round} stroke={h.light} strokeWidth="0.6" opacity="0.55" />
        </g>
      </g>
      <g transform={slide(t.earR, 45.6, t.far)}>
        <g className="av-ear av-ear-right">
          <ellipse cx="45.6" cy="11.2" rx="5.7" ry="5.9" transform="rotate(16 45.6 11.2)" fill={fur} />
          <ellipse cx="45.1" cy="11.9" rx="3.5" ry="3.8" transform="rotate(16 45.1 11.9)" fill={url('ear')} />
        </g>
      </g>
      <path d={HEAD} fill={fur} />
      <ellipse cx="24.2" cy="13.4" rx="6.8" ry="3.4" transform="rotate(-22 24.2 13.4)" fill={url('sheen')} />
      <g transform={slide(t.crown)}>
        <path className="av-back" d={CROWN} fill={h.furDeep} opacity="0.45" />
      </g>
      <g className="av-face">
        <g clipPath={headClip}>
          <g transform={slide(t.mid, 32, turned ? 0.9 : 1)}>
            <path d={MASK} fill={url('cream')} />
          </g>
        </g>
        {/* Its cheek pouches, rosy; side on, the near one is full of seed. */}
        <g transform={slide(t.cheekL)}>
          <g className="av-cheek av-cheek-left">
            <g transform={pouch ? 'translate(18.6 31.4) scale(1.22) translate(-18.6 -31.4)' : undefined}>
              <ellipse cx="17.8" cy="30.8" rx="6.4" ry="5.6" fill={url('cheek')} />
              <path d={CHEEK_SHADE} {...round} stroke={h.creamShade} strokeWidth="0.9" opacity="0.75" />
              <g className="av-blush">
                <ellipse cx="18.4" cy="31.4" rx="3.3" ry="2.1" fill={url('blush')} opacity="0.6" />
              </g>
            </g>
          </g>
        </g>
        <g transform={slide(t.cheekR, 46.2, t.far)}>
          <g className="av-cheek av-cheek-right">
            <ellipse cx="46.2" cy="30.8" rx="6.4" ry="5.6" fill={url('cheek')} />
            <path d={mirror(CHEEK_SHADE)} {...round} stroke={h.creamShade} strokeWidth="0.9" opacity="0.75" />
            <g className="av-blush">
              <ellipse cx="45.6" cy="31.4" rx="3.3" ry="2.1" fill={url('blush')} opacity="0.6" />
            </g>
          </g>
        </g>
        <HamsterEyes uid={uid} k={k} eyes={eyes} url={url} />
        <path className="av-happy" d={HAPPY} transform={left} {...round} stroke={h.happy} strokeWidth="1.8" />
        <path className="av-happy" d={mirror(HAPPY)} transform={right} {...round} stroke={h.happy} strokeWidth="1.8" />
        <path className="av-shut" opacity="0" d={SHUT} transform={left} {...round} stroke={h.shut} strokeWidth="1.5" />
        <path className="av-shut" opacity="0" d={mirror(SHUT)} transform={right} {...round} stroke={h.shut} strokeWidth="1.5" />
        <g className="av-glare" opacity="0">
          {[0, 1].map((i) => (
            <g key={i} transform={i ? right : left}>
              <g className="av-eye">
                <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} fill={url('iris')} />
                <g clipPath={`url(#${uid}-hm-${k}-glare-${i})`}>
                  <g className={i ? 'av-look-right' : 'av-look-left'}>
                    <ellipse cx={i ? 39.4 : 24.6} cy="23.4" rx="1.7" ry="2.2" fill={h.pupil} />
                  </g>
                </g>
                <circle cx={i ? 38.4 : 25.6} cy="23.9" r="0.55" fill={C.white} />
              </g>
              <path d={i ? mirror(GLARE_BROW) : GLARE_BROW} fill={h.brow} />
              <path d={i ? mirror(GLARE_RIM) : GLARE_RIM} {...round} stroke={h.browRim} strokeWidth="0.5" />
            </g>
          ))}
        </g>
        <g transform={mid}>
          <path d="M30.5 25.3H33.5C34.2 25.3 34.5 26.1 34.1 26.6L32.6 27.9C32.3 28.2 31.7 28.2 31.4 27.9L29.9 26.6C29.5 26.1 29.8 25.3 30.5 25.3Z" fill={url('nose')} />
          <ellipse cx="31.3" cy="25.8" rx="0.85" ry="0.34" fill={h.light} opacity="0.8" />
          <path className="av-smile" d="M32 27.9v.8m0 0c-.4 1-1.6 1.2-2.4.6m2.4-.6c.4 1 1.6 1.2 2.4.6" {...round} stroke={h.line} strokeWidth="0.75" />
          <g className="av-grin" opacity="0">
            <path d="M32 27.8v.9" {...round} stroke={h.line} strokeWidth="0.75" />
            <path d="M29.4 28.9h5.2c0 2.2-1.2 3.6-2.6 3.6s-2.6-1.4-2.6-3.6Z" fill={h.mouth} />
            <path d="M30.6 31.5c.4-.5.9-.7 1.4-.7s1 .2 1.4.7c-.4.6-.9.9-1.4.9s-1-.3-1.4-.9Z" fill={h.tongue} />
            <path d="M31.05 28.9h.9v1.15c0 .3-.2.45-.45.45s-.45-.15-.45-.45ZM32.05 28.9h.9v1.15c0 .3-.2.45-.45.45s-.45-.15-.45-.45Z" fill={h.light} />
          </g>
          <path className="av-frown" opacity="0" d="M32 27.9v1.1M29.8 31.3Q32 28.9 34.2 31.3" {...round} stroke={h.line} strokeWidth="0.85" />
          {/* Napping: a little bubble from its nose, growing as it breathes out. */}
          <g className="av-bubble" opacity="0">
            <circle cx="35.8" cy="27.4" r="2.6" fill={url('bubble')} stroke={h.bubbleRim} strokeWidth="0.4" />
            <path d="M34.5 26.2Q35 25.4 35.9 25.3" {...round} stroke={h.light} strokeWidth="0.55" />
          </g>
        </g>
        <path d={WHISKERS} transform={slide(t.whiskL)} {...round} stroke={h.whisker} strokeWidth="0.45" opacity="0.7" />
        <path d={mirror(WHISKERS)} transform={slide(t.whiskR, 39, t.whiskS)} {...round} stroke={h.whisker} strokeWidth="0.45" opacity="0.7" />
      </g>
    </>
  );
}

const BODY =
  'M32 30.6C22.6 30.6 16.4 37.2 14.8 45C13.6 50.8 14.4 55.8 17.4 58.6C20.2 61 25.6 61.2 32 61.2C38.4 61.2 43.8 61 46.6 58.6C49.6 55.8 50.4 50.8 49.2 45C47.6 37.2 41.4 30.6 32 30.6Z';
const TUMMY = 'M32 37.4C37.6 37.4 41.6 42.2 42 48.2C42.4 54.6 38.8 59.8 32 59.8C25.2 59.8 21.6 54.6 22 48.2C22.4 42.2 26.4 37.4 32 37.4Z';
// A short foreleg from under the cheek to the paw at its chest; the right one is its mirror and holds the seed.
const ARM = 'M18.8 40.6C18.6 38.6 20.6 37.2 22.8 37.8C25 38.4 27.4 40.8 29.4 43.2L27.6 46.8C25 45.8 22.6 44.6 20.6 43.6C19.4 43 18.9 41.8 18.8 40.6Z';
// Cross: the forelegs drawn in tight, elbows out, fists gripping the seed.
const CROSS_ARM = 'M17 42.2C16.8 39.8 19.4 38.4 21.8 39.2C24.6 40.2 27.6 41.2 30.4 42.2L29.4 45.8C26.4 45.6 22.6 45.4 19.8 45C18.2 44.6 17.1 43.6 17 42.2Z';
const SEED = 'M32 36.8C33.9 38.1 34.8 40.6 34.7 43C34.6 45.4 33.5 47.2 32 47.2C30.5 47.2 29.4 45.4 29.3 43C29.2 40.6 30.1 38.1 32 36.8Z';
const SEED_STRIPES = 'M32 37.9V46.4M30.4 40.2Q30.1 43.2 30.9 45.8M33.6 40.2Q33.9 43.2 33.1 45.8';

// Side on: a round body low over short legs, facing right.
const SIDE_BODY =
  'M10.8 47.6C10.4 38.8 18.4 32.2 28.8 32C38.6 31.8 46.4 37 48 44.6C49.4 51 46 56.8 39.6 58C34.6 58.9 27.4 59 21.6 58.6C14.8 58.2 11 53.8 10.8 47.6Z';
// Its cream underside, coming up the flank in a soft wave to the chest, under the cheek.
const SIDE_BELLY =
  'M12.4 52.4C15.8 55 20.2 55.2 24.4 54C28.6 52.8 32.4 54.4 36.4 53C40 51.8 42.4 48.8 44.4 45.2C46.8 46 48.4 48.8 47.8 52C47 55.4 43.8 57.4 39.6 58C34.6 58.9 27.4 59 21.6 58.6C17 58.4 13.8 55.8 12.4 52.4Z';
const HAUNCH = 'M13.4 50C13.4 45.2 17 42.6 21 43C25 43.4 27.2 46.8 26.6 50.8C26.2 53.8 24.4 56.4 22.2 57.6L17.4 57.6C15 56 13.4 53.2 13.4 50Z';
const SHANK = 'M17.2 54.4C18.7 53.9 20.7 53.9 22.2 54.4L21.8 59.8C21.8 60.4 21.3 60.8 20.7 60.8L18.7 60.8C18.1 60.8 17.6 60.4 17.6 59.8Z';
const HIND_FOOT = 'M17.2 60.4C17.2 59.4 18.2 58.9 19.8 58.9C21.7 58.9 23.6 59.5 24 60.5C24.2 61.2 23.5 61.6 22.5 61.6L18.3 61.6C17.6 61.6 17.2 61.1 17.2 60.4Z';
const FORELEG = 'M38.3 51.6C38.3 50.4 39.6 49.8 40.9 49.8C42.2 49.8 43.5 50.4 43.5 51.6L42.9 59.6C42.9 60.2 42.4 60.6 41.8 60.6L40 60.6C39.4 60.6 38.9 60.2 38.9 59.6Z';
const FORE_FOOT = 'M38.8 60.7C38.8 59.9 39.6 59.5 40.8 59.5C42.2 59.5 43.6 59.9 43.8 60.8C43.9 61.3 43.4 61.6 42.6 61.6L39.6 61.6C39.1 61.6 38.8 61.2 38.8 60.7Z';

/** A Z for each of three rising, as the panda's; `at` moves them (side on, nearer its lower head). */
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

/** The seed, striped, its tip up. */
function Seed({ url, transform }: { url: (n: string) => string; transform?: string }) {
  return (
    <g transform={transform}>
      <path d={SEED} fill={url('seed')} />
      <path d={SEED_STRIPES} {...round} stroke={HAM.stripe} strokeWidth="0.55" opacity="0.85" />
      <path d="M30.6 41.4Q30.6 39.4 31.6 38.2" {...round} stroke={HAM.light} strokeWidth="0.5" opacity="0.5" />
    </g>
  );
}

function HamsterArt({ uid }: { uid: string }) {
  const h = HAM;
  const id = (name: string) => `${uid}-hm-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const fur = url('fur');
  const leg = url('leg');
  const far = url('far');
  const cream = url('cream');
  const paw = url('paw');
  const toes = { ...round, stroke: h.pawDeep, strokeWidth: 0.5 };
  return (
    <>
      <defs>
        <radialGradient id={id('fur')} cx="0.36" cy="0.24" r="0.9">
          <stop offset="0" stopColor={h.furLight} />
          <stop offset="0.5" stopColor={h.fur} />
          <stop offset="1" stopColor={h.furDeep} />
        </radialGradient>
        <radialGradient id={id('side')} gradientUnits="userSpaceOnUse" cx="22" cy="38" r="30">
          <stop offset="0" stopColor={h.furLight} />
          <stop offset="0.5" stopColor={h.fur} />
          <stop offset="1" stopColor={h.furDeep} />
        </radialGradient>
        <linearGradient id={id('leg')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={h.furLight} />
          <stop offset="0.45" stopColor={h.fur} />
          <stop offset="1" stopColor={h.furDeep} />
        </linearGradient>
        {[0, 1].map((i) => (
          <linearGradient id={id(i ? 'arm-r' : 'arm-l')} key={i} x1={i ? 1 : 0} y1="0" x2={i ? 0 : 1} y2="0.6">
            <stop offset="0" stopColor={h.furLight} />
            <stop offset="0.4" stopColor={h.fur} />
            <stop offset="1" stopColor={h.furDeep} />
          </linearGradient>
        ))}
        <linearGradient id={id('far')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={h.farLight} />
          <stop offset="1" stopColor={h.farDeep} />
        </linearGradient>
        <radialGradient id={id('cream')} cx="0.4" cy="0.28" r="0.85">
          <stop offset="0" stopColor={h.light} />
          <stop offset="0.6" stopColor={h.creamMid} />
          <stop offset="1" stopColor={h.creamShade} />
        </radialGradient>
        <radialGradient id={id('cheek')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={h.light} />
          <stop offset="0.6" stopColor={h.cream} />
          <stop offset="1" stopColor={h.creamMid} />
        </radialGradient>
        <radialGradient id={id('ear')} cx="0.45" cy="0.42" r="0.7">
          <stop offset="0" stopColor={h.earLight} />
          <stop offset="1" stopColor={h.earDeep} />
        </radialGradient>
        <radialGradient id={id('paw')} cx="0.4" cy="0.32" r="0.8">
          <stop offset="0" stopColor={h.pawLight} />
          <stop offset="0.55" stopColor={h.paw} />
          <stop offset="1" stopColor={h.pawDeep} />
        </radialGradient>
        <radialGradient id={id('nose')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={h.noseLight} />
          <stop offset="0.5" stopColor={h.nose} />
          <stop offset="1" stopColor={h.noseDeep} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.5" cy="0.78" r="0.8">
          <stop offset="0" stopColor={h.irisGlow} />
          <stop offset="0.5" stopColor={h.iris} />
          <stop offset="1" stopColor={h.irisDeep} />
        </radialGradient>
        <radialGradient id={id('halo')}>
          <stop offset="0.6" stopColor={C.marigold} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.marigold} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={h.blush} />
          <stop offset="1" stopColor={h.blush} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('seed')} x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" stopColor={h.seedLight} />
          <stop offset="0.5" stopColor={h.seed} />
          <stop offset="1" stopColor={h.seedDeep} />
        </linearGradient>
        <radialGradient id={id('sheen')}>
          <stop offset="0" stopColor={h.light} stopOpacity="0.45" />
          <stop offset="1" stopColor={h.light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('chin')}>
          <stop offset="0" stopColor={h.furDark} stopOpacity="0.3" />
          <stop offset="1" stopColor={h.furDark} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('bubble')} cx="0.38" cy="0.34" r="0.7">
          <stop offset="0" stopColor={h.light} stopOpacity="0.35" />
          <stop offset="0.7" stopColor={h.bubble} stopOpacity="0.45" />
          <stop offset="1" stopColor={h.bubbleRim} stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id={id('shadow')}>
          <stop offset="0" stopColor={C.deep} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.deep} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="18" ry="2.3" fill={url('shadow')} />
      <g className="av-body">
        {/* Up on its short hind legs to dance. */}
        <g className="av-stance" opacity="0">
          {[0, 1].map((i) => (
            <g className={`av-step ${i ? 'av-step-right' : 'av-step-left'}`} key={i}>
              <path d={i ? mirror('M20.6 50.8L28.2 50.8L27.4 59.2L21.4 59.2Z') : 'M20.6 50.8L28.2 50.8L27.4 59.2L21.4 59.2Z'} fill={leg} />
              <ellipse cx={i ? 39.4 : 24.6} cy="54.6" rx="4.6" ry="4.4" fill={fur} />
              <ellipse cx={i ? 39.6 : 24.4} cy="60.2" rx="3.7" ry="1.8" fill={paw} />
              <path d={i ? 'M37.9 61v.6M39.6 61.3v.5M41.3 61v.6' : 'M22.7 61v.6M24.4 61.3v.5M26.1 61v.6'} {...toes} />
            </g>
          ))}
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              {/* Its tiny tail, just peeping out behind. */}
              <g className="hm-tail">
                <ellipse cx="49.6" cy="57.4" rx="2.7" ry="2" transform="rotate(-24 49.6 57.4)" fill={fur} />
              </g>
              <path d={BODY} fill={fur} />
              <path d={TUMMY} fill={cream} />
              <ellipse cx="32" cy="38.6" rx="10" ry="2.6" fill={url('chin')} />
              <path d="M18.4 56.8C21 59.8 26 60.8 32 60.8S43 59.8 45.6 56.8C42 58.8 37.4 59.4 32 59.4S22 58.8 18.4 56.8Z" fill={h.furDark} opacity="0.3" />
              {/* Its haunches, and the little pink feet before them. */}
              <g className="av-seat">
                <g className="av-stomp">
                  <ellipse cx="19.2" cy="53.2" rx="5.8" ry="6.8" transform="rotate(18 19.2 53.2)" fill={fur} />
                  <path d="M15.4 49.4Q17.2 47.4 19.8 47.4" {...round} stroke={h.furLight} strokeWidth="0.8" opacity="0.7" />
                  <ellipse cx="23" cy="60.1" rx="3.7" ry="1.8" fill={paw} />
                  <path d="M21.3 61v.6M23 61.3v.5M24.7 61v.6" {...toes} />
                </g>
                <ellipse cx="44.8" cy="53.2" rx="5.8" ry="6.8" transform="rotate(-18 44.8 53.2)" fill={fur} />
                <ellipse cx="41" cy="60.1" rx="3.7" ry="1.8" fill={paw} />
                <path d="M39.3 61v.6M41 61.3v.5M42.7 61v.6" {...toes} />
              </g>
            </g>
            {/* Napping, curled up in a fluffy ball: its round back behind the head, which rests on its paws. */}
            <g className="av-nap" opacity="0">
              <path d="M13.6 60.8C10.6 55 12 47 18 41.6C24 36.2 33.6 33.8 42.4 35.2C51.4 36.6 57.8 43.4 58 51.4C58.2 56 56.4 59.6 53 60.8Z" fill={fur} />
              <path d="M16.4 60.8C20.6 58.6 28 58 36 58.2C43 58.4 49 59.4 53 60.8Z" fill={cream} />
              <ellipse cx="34" cy="40" rx="11" ry="4" transform="rotate(-6 34 40)" fill={url('sheen')} />
              <path d="M30.4 36.4C35.8 35.4 42 35.8 46.8 38.2" {...round} stroke={h.furDeep} strokeWidth="2.2" opacity="0.3" />
              <path d="M22.4 40.4Q25 38.4 28.2 37.6M43 36.8Q47 37.6 50 39.8M52.4 42.8Q55 45.4 56 48.4" {...round} stroke={h.furLight} strokeWidth="0.8" opacity="0.7" />
              <path d="M44.4 45.6C50.2 46.8 53.6 51.4 52.8 57" {...round} stroke={h.furDeep} strokeWidth="0.9" opacity="0.4" />
              <ellipse cx="57.8" cy="53.4" rx="2.2" ry="1.6" transform="rotate(20 57.8 53.4)" fill={fur} />
            </g>
            <g className="av-head">
              <HamsterHead uid={uid} k="f" url={url} />
            </g>
            {/* Its forelegs, before the head so a raised paw shows in front of its cheek. */}
            <g className="av-up">
              <g className="av-arms">
                <g className="av-arm-right">
                  <Seed url={url} />
                  <path d={mirror(ARM)} fill={url('arm-r')} />
                  <ellipse cx="34.8" cy="45" rx="2.4" ry="2.1" fill={paw} />
                  <circle cx="32.9" cy="43.9" r="0.62" fill={paw} />
                  <circle cx="32.5" cy="45.1" r="0.62" fill={paw} />
                  <circle cx="32.9" cy="46.3" r="0.58" fill={paw} />
                  <g className="av-palm-right" opacity="0">
                    <ellipse cx="35" cy="45.3" rx="1.3" ry="1.1" fill={h.pawDeep} opacity="0.55" />
                  </g>
                </g>
                <g className="av-arm-left">
                  <path d={ARM} fill={url('arm-l')} />
                  <ellipse cx="29.2" cy="45" rx="2.4" ry="2.1" fill={paw} />
                  <circle cx="31.1" cy="43.9" r="0.62" fill={paw} />
                  <circle cx="31.5" cy="45.1" r="0.62" fill={paw} />
                  <circle cx="31.1" cy="46.3" r="0.58" fill={paw} />
                  <g className="av-palm" opacity="0">
                    <ellipse cx="29" cy="45.3" rx="1.3" ry="1.1" fill={h.pawDeep} opacity="0.55" />
                  </g>
                </g>
              </g>
              {/* Cross: its paws gripping the seed tight to its chest, elbows out. */}
              <g className="av-crossed" opacity="0">
                <Seed url={url} transform="translate(32 41.6) scale(1.08) translate(-32 -42.6)" />
                <path d={CROSS_ARM} fill={url('arm-l')} />
                <path d={mirror(CROSS_ARM)} fill={url('arm-r')} />
                <ellipse cx="30.1" cy="43.6" rx="2.6" ry="2.4" fill={paw} />
                <ellipse cx="33.9" cy="43.6" rx="2.6" ry="2.4" fill={paw} />
                <path d="M30.6 42.2Q31.4 42.4 31.6 43.1M30.8 43.6Q31.6 43.8 31.7 44.5M33.4 42.2Q32.6 42.4 32.4 43.1M33.2 43.6Q32.4 43.8 32.3 44.5" {...round} stroke={h.pawDeep} strokeWidth="0.5" />
                <path d="M28.2 37.8L27.2 37M27.6 39.4L26.4 39.4M35.8 37.8L36.8 37M36.4 39.4L37.6 39.4" {...round} stroke={h.furDark} strokeWidth="0.55" opacity="0.8" />
              </g>
            </g>
            {/* Napping: its paws hugging the seed under its chin, and a hind foot peeping out behind. */}
            <g className="av-nap-front" opacity="0">
              <Seed url={url} transform="translate(24.6 58.4) rotate(-96) scale(0.9) translate(-32 -42)" />
              <ellipse cx="19.4" cy="58.4" rx="2.9" ry="2.2" fill={paw} />
              <ellipse cx="29.2" cy="59" rx="2.9" ry="2.2" fill={paw} />
              <path d="M20.6 57.2v.01M21.4 58.4v.01M28 57.8v.01M27.4 59v.01" {...round} stroke={h.pawDeep} strokeWidth="0.8" />
              <g className="av-dream">
                <path d="M50.6 58.6C51.2 56.4 53.6 55.4 55.8 56C57.8 56.6 58.6 58.6 57.8 60.2C57.4 60.8 56.6 61 55.8 61L51.6 61C50.8 60.6 50.4 59.6 50.6 58.6Z" fill={paw} />
                <path d="M56.6 57.2v.01M57.6 58.4v.01" {...round} stroke={h.pawDeep} strokeWidth="0.9" />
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
        {/* Standing and strolling: side on, facing right, on four short legs (../gaits/quadruped.css). */}
        <g className="av-side" opacity="0">
          <g className="av-side-bob">
            <g className="av-side-tail">
              <ellipse cx="11.2" cy="46" rx="2.5" ry="1.7" transform="rotate(-30 11.2 46)" fill={fur} />
            </g>
            <g className="av-leg-bf">
              <g transform="translate(5.2 0)">
                <path d={HAUNCH} fill={far} />
                <path d={SHANK} fill={far} />
                <path d={HIND_FOOT} fill={h.pawDeep} />
              </g>
            </g>
            <g className="av-leg-ff">
              <g transform="translate(-4.4 0)">
                <path d={FORELEG} fill={far} />
                <path d={FORE_FOOT} fill={h.pawDeep} />
              </g>
            </g>
            <path d={SIDE_BODY} fill={url('side')} />
            <path d={SIDE_BELLY} fill={cream} />
            <ellipse cx="24" cy="37.4" rx="8" ry="3.2" transform="rotate(-12 24 37.4)" fill={url('sheen')} />
            <path d="M17.4 37.8Q22 34.4 28.4 33.8" {...round} stroke={h.furLight} strokeWidth="0.8" opacity="0.6" />
            <g className="av-leg-bn">
              <path d={HAUNCH} fill={url('side')} />
              <path d="M15.4 46.6C16.4 44.6 18.4 43.6 20.6 43.8" {...round} stroke={h.furLight} strokeWidth="0.8" opacity="0.65" />
              <path d="M25.2 48.4C25.8 51 25 53.8 23.2 56" {...round} stroke={h.furDeep} strokeWidth="0.7" opacity="0.35" />
              <path d={SHANK} fill={leg} />
              <path d={HIND_FOOT} fill={paw} />
            </g>
            <g className="av-leg-fn">
              <path d={FORELEG} fill={leg} />
              <path d={FORE_FOOT} fill={paw} />
            </g>
            <g className="av-side-head">
              <g transform="translate(18.4 14.2) scale(0.78)">
                <HamsterHead uid={`${uid}-side`} k="s" url={url} turned pouch />
              </g>
            </g>
            <Zs at="translate(-3 7)" />
          </g>
        </g>
      </g>
    </>
  );
}

export const companion: Avatar = {
  id: 'hamster',
  name: 'Hamster',
  about: 'Chubby cheeks',
  eyes: hamsterEyes,
  travel: { x: 0.8, y: 0.7 },
  dilate: { x: 0.12, y: 0.1 },
  pivot: [32, 36],
  Art: HamsterArt,
  lively: true,
  gait: 'quadruped',
  glow: true,
};
