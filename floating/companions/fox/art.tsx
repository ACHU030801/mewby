import './life.css';
import { C, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the fox: a slender red fox, whole, sitting up and facing us, its bushy tail curled round its paws ----------
   Painted rather than flat, like the whole panda and Mewby: warm red-orange fur lit softly from the upper left with a
   sheen on the crown and a warm rim of light on its shaded edges, a cream mask (cheeks flaring into ruffs, a pointed
   chin) with the orange running down the bridge to a small black nose, a fluffy cream chest, big pointed ears with black
   tips and pale tufted insides, amber eyes that glow, with a dark line flicking out at each outer corner and two
   sparkles, rosy cheeks, dark "stockings" on its legs and paws, and a big bushy tail with a cream tip, wrapped round in
   front of its paws (which rest on it). Its own gradients, so no av-fur.
   Its life in the bubble (Cat.tsx, ../life.css, ../gaits/quadruped.css, ./life.css): it breathes (av-breath), and the
   tip of its tail curls now and then (fx-tip). The sitting body is in two layers, av-up behind the head (its tail held
   up behind it, fx-swish, shown only to dance and when cross; its body and chest; haunches and hind feet av-seat, the
   left one stamping av-stomp) and av-up before it (its front legs, av-arms, so a raised paw shows in front of its cheek:
   av-arm-left waves, cheers and stretches with its pad av-palm, and both rise in the dance, the right one's pad
   av-palm-right; and its tail wrapped round before its paws, fx-wrap, which fluffs up in a jump). Parts only the life
   shows start hidden: hind legs to dance on (av-stance, av-step); for a nap, curled in a ring (av-nap behind its head,
   which settles low, and before it, av-nap-front, its dark paws tucked in and its tail laid over its nose like a scarf,
   the cream tip twitching in a dream, av-dream, and a bubble rising from the fluff, av-bubble), eyes shut (av-shut) and
   Zs (av-zzz); an open grin (av-grin), notes to hum (av-notes); and a fox's cross: forelegs folded over its chest
   (av-crossed), heavy brows over narrowed eyes (av-glare), a frown (av-frown), ears laid flat and its tail up and
   lashing (fx-swish, while fx-wrap goes).
   Standing and trotting it turns side on, on four legs (av-side, ../gaits/quadruped.css): its head turned three
   quarters to us wearing the same face (av-side-head), its tail streaming out behind (av-side-tail), and four slim legs
   in their stockings, near and far, front and back (av-leg-fn, av-leg-ff, av-leg-bn, av-leg-bf), all riding on
   av-side-bob. */

export const foxEyes: EyeSpec[] = [25.2, 38.8].map((cx) => ({
  cx,
  cy: 21.8,
  rx: 3.6,
  ry: 3.95,
  pupil: { rx: 1.6, ry: 2.75 },
  glint: { dx: 1.1, dy: -1.45, r: 1 },
  glint2: { dx: -1.2, dy: 1.4, r: 0.48 },
}));

export const FOX = {
  light: '#ffffff',
  furLight: '#ffa565',
  fur: '#ef6631',
  furDeep: '#a9381b',
  farLight: '#c8522a',
  farDeep: '#7a2814',
  cream: '#fff4e8',
  creamShade: '#efcfb5',
  sockLight: '#6a4b4d',
  sock: '#3a2729',
  sockDeep: '#1b1114',
  farSock: '#24181b',
  earLight: '#fff3e8',
  earDeep: '#f2b89b',
  noseLight: '#7a6266',
  nose: '#2a1d21',
  irisLight: '#ffe7a2',
  iris: '#f5a623',
  irisDeep: '#b55f0a',
  blush: '#ff7a6e',
  pad: '#f3b7ae',
  padDeep: '#c77d76',
  line: '#5c2a22',
  mouth: '#3a1a1f',
  tongue: '#ff8b8b',
  brow: '#2b1512',
  browRim: '#c0592f',
  rim: '#ffd0a0',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

// The head, drawn facing us. Side on, the same head is drawn smaller and turned three quarters toward the way it
// trots: each feature slides right (and the far ones narrow), so the face and its moods are the same fox's.
const EAR = 'M15.4 21.6C14 15.6 13.6 9.4 14.6 4.4C14.9 3 16.3 2.4 17.4 3.1C22 6 26.4 9.6 30.2 13.8Z';
const EAR_IN = 'M18 18.8C17 15.2 16.6 11.8 17.2 9.2C17.4 8.4 18.2 8.1 18.8 8.5C22 10.4 25 12.8 27.4 15.4Z';
const EAR_TUFT = 'M18.8 17.8Q19.6 14.8 20.6 12.8M21.6 17.4Q22.8 15.2 24.2 14';
const HEAD =
  'M32 9.6C23.6 9.6 17.6 14.4 16.8 20.8C16.4 23.6 14.8 25.8 12.2 27.6C14 28.2 15.4 28.6 16.4 29.2C15.6 30.2 14.8 30.8 13.6 31.4C18.4 34.8 25 36.4 32 36.4C39 36.4 45.6 34.8 50.4 31.4C49.2 30.8 48.4 30.2 47.6 29.2C48.6 28.6 50 28.2 51.8 27.6C49.2 25.8 47.6 23.6 47.2 20.8C46.4 14.4 40.4 9.6 32 9.6Z';
// The cream mask: under the eyes and out to the cheek ruffs, with the orange running down the bridge to the nose.
const MASK =
  'M6 25.2C10.4 25.6 14.6 27.6 18.6 27.8C22.8 28 26.6 25.6 28.8 23.2C29.8 24.8 30.6 26.4 31.2 27.6L32.8 27.6C33.4 26.4 34.2 24.8 35.2 23.2C37.4 25.6 41.2 28 45.4 27.8C49.4 27.6 53.6 25.6 58 25.2L58 44L6 44Z';
const JAW_SHADE = 'M13.6 31.4C18.4 34.8 25 36.4 32 36.4C39 36.4 45.6 34.8 50.4 31.4C45.6 33.8 39 35 32 35C25 35 18.4 33.8 13.6 31.4Z';
const HAPPY = 'M21.4 23Q25.2 18.6 29 23';
const SHUT = 'M21.4 22.2Q25.2 25.6 29 22.2';
// Cross: the eye cut flat by a lid slanting down to the nose, the pupil narrowed, a heavy brow pressing on it.
const GLARE_EYE = 'M21 20.6L29.4 23.4C29.2 25.4 27.5 26.8 25.3 26.8C22.7 26.8 20.9 24.4 21 20.6Z';
const GLARE_BROW = 'M19.2 18.6C23.2 18.2 27.6 19.8 30.9 22.2C31.2 23.1 30.6 23.8 29.7 23.6C26.6 22.5 23.6 21.5 20.1 20.9C19 20.6 18.6 19.2 19.2 18.6Z';
const GLARE_RIM = 'M19.4 18.5C23.4 18.2 27.6 19.8 30.9 22.2';

/** A transform that slides a feature dx to the right, narrowing it about x = cx when s < 1. */
const slide = (dx: number, cx = 0, s = 1) =>
  s === 1 ? (dx ? `translate(${dx} 0)` : undefined) : `translate(${cx + dx} 0) scale(${s} 1) translate(${-cx} 0)`;

const FRONT = { earL: 0, earR: 0, eyeL: 0, eyeR: 0, far: 1, mid: 0, mask: 0, maskS: 1, blushL: 0, blushR: 0 };
const TURNED = { earL: 2.2, earR: 1.2, eyeL: 2.4, eyeR: 1.9, far: 0.8, mid: 4, mask: 3.4, maskS: 0.94, blushL: 2.4, blushR: 1 };

type Url = (n: string) => string;

/** Its eyes, as kit's Eyes draws them, with a warm glow around each, the top of the iris shaded under the lid, and a
 *  dark line along the lid that flicks out at the outer corner (inside the eye, so it blinks with it). */
function FoxEyes({ uid, k, eyes, url }: { uid: string; k: string; eyes: EyeSpec[]; url: Url }) {
  const clip = (i: number) => `${uid}-fx-${k}-eye-${i}`;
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
          const o = i ? 1 : -1; // the outer corner's side
          const liner = `M${e.cx - o * e.rx * 0.85} ${e.cy - e.ry * 0.62}Q${e.cx} ${e.cy - e.ry * 1.42} ${e.cx + o * e.rx * 1.02} ${e.cy - e.ry * 0.18}L${e.cx + o * (e.rx * 1.02 + 1.2)} ${e.cy - e.ry * 0.5}`;
          return (
            <g className="av-eye" key={i}>
              <ellipse cx={e.cx} cy={e.cy} rx={e.rx + 1.5} ry={e.ry + 1.4} fill={url('halo')} />
              <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={url('iris')} />
              <g clipPath={`url(#${clip(i)})`}>
                <g className={i ? 'av-look-right' : 'av-look-left'}>
                  <ellipse className="av-pupil" cx={e.cx} cy={e.cy} rx={e.pupil!.rx} ry={e.pupil!.ry} fill={C.ink} />
                </g>
                <ellipse cx={e.cx} cy={e.cy - e.ry * 1.05} rx={e.rx * 1.2} ry={e.ry * 0.6} fill={FOX.furDeep} opacity="0.35" />
              </g>
              <path d={liner} {...round} stroke={FOX.sock} strokeWidth="0.8" />
              <circle cx={e.cx + e.glint.dx * (e.rx / 3.6)} cy={e.cy + e.glint.dy} r={e.glint.r} fill={C.white} />
              {e.glint2 && <circle cx={e.cx + e.glint2.dx * (e.rx / 3.6)} cy={e.cy + e.glint2.dy} r={e.glint2.r} fill={C.white} opacity="0.85" />}
            </g>
          );
        })}
      </g>
    </>
  );
}

/** The head with its ears and face; `turned` draws it three quarters toward the right, for the side-on figure. */
function FoxHead({ uid, k, url, turned }: { uid: string; k: string; url: Url; turned?: boolean }) {
  const f = FOX;
  const t = turned ? TURNED : FRONT;
  const eyes = foxEyes.map((e, i) =>
    i
      ? { ...e, cx: e.cx + t.eyeR, rx: e.rx * t.far, pupil: { rx: e.pupil!.rx * t.far, ry: e.pupil!.ry } }
      : { ...e, cx: e.cx + t.eyeL },
  );
  const left = slide(t.eyeL);
  const right = slide(t.eyeR, 38.8, t.far);
  const mid = slide(t.mid);
  const headClip = `url(#${uid}-fx-${k}-head)`;
  return (
    <>
      <defs>
        <clipPath id={`${uid}-fx-${k}-head`}>
          <path d={HEAD} />
        </clipPath>
        {[0, 1].map((i) => (
          <clipPath id={`${uid}-fx-${k}-ear-${i}`} key={i}>
            <path d={i ? mirror(EAR) : EAR} />
          </clipPath>
        ))}
        {[0, 1].map((i) => (
          <clipPath id={`${uid}-fx-${k}-glare-${i}`} key={i}>
            <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} />
          </clipPath>
        ))}
      </defs>
      <g transform={slide(t.earL)}>
        <g className="av-ear av-ear-left">
          <path d={EAR} fill={url('ear')} />
          <path d={EAR} fill="none" stroke={f.rim} strokeWidth="1.1" opacity="0.4" clipPath={`url(#${uid}-fx-${k}-ear-0)`} />
          <path d={EAR_IN} fill={url('ear-in')} />
          <path d={EAR_TUFT} {...round} stroke={f.light} strokeWidth="0.6" opacity="0.85" />
        </g>
      </g>
      <g transform={slide(t.earR, 39, t.far)}>
        <g className="av-ear av-ear-right">
          <path d={mirror(EAR)} fill={url('ear')} />
          <path d={mirror(EAR)} fill="none" stroke={f.rim} strokeWidth="1.1" opacity="0.4" clipPath={`url(#${uid}-fx-${k}-ear-1)`} />
          <path d={mirror(EAR_IN)} fill={url('ear-in')} />
          <path d={mirror(EAR_TUFT)} {...round} stroke={f.light} strokeWidth="0.6" opacity="0.85" />
        </g>
      </g>
      <path d={HEAD} fill={url('fur')} />
      <g clipPath={headClip}>
        <path d={MASK} transform={slide(t.mask, 32, t.maskS)} fill={url('mask')} />
        <path d={JAW_SHADE} fill={f.creamShade} opacity="0.9" />
      </g>
      <path d={HEAD} fill="none" stroke={url('rim')} strokeWidth="1.8" clipPath={headClip} />
      <ellipse cx="24.4" cy="14.8" rx="6.4" ry="3.1" transform="rotate(-20 24.4 14.8)" fill={url('sheen')} />
      <path className="av-back" d="M29 12.6Q32 15 35 12.6" transform={slide(t.eyeL)} {...round} stroke={f.furDeep} strokeWidth="1" opacity="0.45" />
      <g className="av-face">
        <FoxEyes uid={uid} k={k} eyes={eyes} url={url} />
        <path className="av-happy" d={HAPPY} transform={left} {...round} stroke={f.sock} strokeWidth="1.8" />
        <path className="av-happy" d={mirror(HAPPY)} transform={right} {...round} stroke={f.sock} strokeWidth="1.8" />
        <path className="av-shut" opacity="0" d={SHUT} transform={left} {...round} stroke={f.sock} strokeWidth="1.5" />
        <path className="av-shut" opacity="0" d={mirror(SHUT)} transform={right} {...round} stroke={f.sock} strokeWidth="1.5" />
        <g className="av-glare" opacity="0">
          {[0, 1].map((i) => (
            <g key={i} transform={i ? right : left}>
              <g className="av-eye">
                <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} fill={url('iris')} />
                <g clipPath={`url(#${uid}-fx-${k}-glare-${i})`}>
                  <g className={i ? 'av-look-right' : 'av-look-left'}>
                    <ellipse cx={i ? 38.4 : 25.6} cy="24.3" rx="1.15" ry="2.3" fill={C.ink} />
                  </g>
                </g>
                <circle cx={i ? 37.4 : 26.6} cy="25" r="0.5" fill={C.white} />
              </g>
              <path d={i ? mirror(GLARE_BROW) : GLARE_BROW} fill={f.brow} />
              <path d={i ? mirror(GLARE_RIM) : GLARE_RIM} {...round} stroke={f.browRim} strokeWidth="0.55" />
            </g>
          ))}
        </g>
        <g className="av-blush">
          <g transform={slide(t.blushL)}>
            <ellipse cx="19.6" cy="29.8" rx="2.8" ry="1.7" fill={url('blush')} opacity="0.6" />
          </g>
          <g transform={slide(t.blushR, 44.4, t.far)}>
            <ellipse cx="44.4" cy="29.8" rx="2.8" ry="1.7" fill={url('blush')} opacity="0.6" />
          </g>
        </g>
        <g transform={mid}>
          <path d="M30.3 27.4L33.7 27.4C34.5 27.4 34.8 28.3 34.3 28.8L32.7 30.2C32.3 30.5 31.7 30.5 31.3 30.2L29.7 28.8C29.2 28.3 29.5 27.4 30.3 27.4Z" fill={url('nose')} />
          <ellipse cx="31.2" cy="28" rx="0.85" ry="0.36" fill={f.light} opacity="0.7" />
          <path className="av-smile" d="M32 30.3L32 31.1M32 31.1C31.5 32.2 30.1 32.5 29.2 31.7M32 31.1C32.5 32.2 33.9 32.5 34.8 31.7" {...round} stroke={f.line} strokeWidth="0.8" />
          <g className="av-grin" opacity="0">
            <path d="M32 30.2L32 31.1" {...round} stroke={f.line} strokeWidth="0.8" />
            <path d="M29.3 31.2L34.7 31.2C34.7 33.3 33.5 34.7 32 34.7C30.5 34.7 29.3 33.3 29.3 31.2Z" fill={f.mouth} />
            <path d="M30.5 33.7C30.9 33.2 31.4 33 32 33C32.6 33 33.1 33.2 33.5 33.7C33.1 34.3 32.6 34.6 32 34.6C31.4 34.6 30.9 34.3 30.5 33.7Z" fill={f.tongue} />
          </g>
          <path className="av-frown" opacity="0" d="M32 30.3L32 31.5M29.6 33.6Q32 31 34.4 33.6" {...round} stroke={f.line} strokeWidth="0.9" />
        </g>
      </g>
    </>
  );
}

const BODY =
  'M32 30.8C26.6 30.8 22.8 34.8 21.6 40.6C20.4 46.2 18.8 51.2 18.6 55.4C18.4 59.2 20.6 60.9 23.8 60.9L40.2 60.9C43.4 60.9 45.6 59.2 45.4 55.4C45.2 51.2 43.6 46.2 42.4 40.6C41.2 34.8 37.4 30.8 32 30.8Z';
const CHEST = 'M32 31.6C35.6 31.6 38.4 34.4 38.8 38.6C39.2 43.2 37.2 47.8 33.4 51.8L32 50.6L30.6 51.8C26.8 47.8 24.8 43.2 25.2 38.6C25.6 34.4 28.4 31.6 32 31.6Z';
// A front leg, slim, its stocking darkening from the elbow down; its paw rests on the tail.
const LEG = 'M24.1 44C24.1 42.4 25.3 41.2 26.8 41.2C28.3 41.2 29.5 42.4 29.5 44L29.1 56.2L24.5 56.2Z';
// Its tail, wrapped round before its paws: from behind its right haunch, down round the paw, and along the ground
// to the cream tip at the left.
const WRAP =
  'M47.6 49.8C52.6 50.2 55.6 53.6 55.4 57.2C55.2 60.4 52 61.6 47.4 61.6L21.6 61.6C16.4 61.6 12.2 61 10.2 59.2C8.4 57.6 8.6 55 10.8 54.2C12.6 53.6 14.6 54.2 16.6 54.8C20.6 55.8 25.6 55.8 31 55.6C37 55.4 42.4 55.2 45.6 54.6C47.6 54.2 48.6 52.8 48.6 51.6C48.6 50.8 48.2 50.2 47.6 49.8Z';
const WRAP_TIP = 'M17.4 55C15.2 54.4 13 53.6 11 54.2C8.6 55 8.4 57.6 10.2 59.2C12.2 61 16 61.6 19.4 61.6C17.6 59.6 16.8 57.2 17.4 55Z';
// Napping, its tail laid round its front and over its nose like a scarf.
const NAP_TAIL =
  'M57.4 53.2C57.6 57.6 53.6 60.4 46 60.6C38 60.8 30.6 58.8 24.6 55.6C19.6 53 15 51.6 10.6 51.4C7.4 51.2 5.6 49.4 6.4 47.2C7.2 45 10 44.4 13.2 45C18.4 46 23.2 46.4 28 47.6C36 49.6 44.4 53.6 50.4 53.4C53.6 53.2 55.6 51.6 57.4 53.2Z';
// Its tail held up behind it (to dance, and lashing when it is cross).
const SWISH =
  'M41.4 57.2C47.8 57.4 54.6 54.2 57.4 47.6C59.6 42.2 59.2 35.6 56.8 31.2C55.4 28.6 52.6 28 51.2 29.8C50 31.4 51.2 34.6 51.8 37.6C52.6 42.4 50.8 46.8 46.8 49.4C44.8 50.8 43 51.4 41 51.6Z';

// Side on: a slender body, the haunch blending into it with the shank below, the foreleg tapering to its paw.
const SIDE_BODY =
  'M19 37.8C24.8 36.2 33.6 35.8 40.4 36.4C45 36.8 47.8 39.6 47.6 43.4C47.4 47 45 49.6 41 50C36.8 50.4 33.6 48.4 29.6 48.2C25.8 48 22.6 49.8 19 49.6C15.6 49.4 13.6 46.8 13.8 43.6C14 40.6 16 38.6 19 37.8Z';
const BELLY = 'M46.8 46.2C44.8 48.8 42.2 50 38.8 49.9C35.4 49.8 32.8 48.4 29.6 48.2L30 47C33.2 47.2 36 48.2 39 48.3C42.2 48.4 44.8 47.6 46.8 46.2Z';
const NECK = 'M37.6 39.6C38.4 34.4 41 30.6 44.8 30.6C48.6 30.6 50.4 33.8 49.6 38.2C49 41.2 47 43.4 44.2 43.8Z';
// The cream ruff at its throat, ending in a tuft on its chest.
const THROAT =
  'M43.6 31.2C47.2 31.2 49.6 33.8 49.4 37.6C49.2 40.8 47.8 43.4 45.4 45.2L44.8 43.8L43.8 45.4L43.2 43.6C42.2 41.4 41.8 38.8 42 36.2C42.1 34.2 42.6 32.4 43.6 31.2Z';
const HAUNCH = 'M14.6 42C15 37.8 18.6 35.8 22.2 36.6C25.8 37.4 27.4 40.8 26.6 44.6C26 47.6 24 50 21.8 51.6L17.6 51.6C15.6 49.4 14.4 45.6 14.6 42Z';
// The hind shank bends back at the hock, as a fox's does.
const SHANK = 'M18.4 47.2C19.8 46.8 21.6 47 22.6 47.8L20.6 54.8L20.8 58.8C20.8 59.8 20.3 60.4 19.6 60.5L18.7 60.5C18 60.3 17.7 59.7 17.7 58.8L17.1 54.6C16.8 52 17.2 49.2 18.4 47.2Z';
const FORELEG = 'M39.2 42.2C39.2 41 40.4 40.4 41.6 40.4C42.8 40.4 44 41 44 42.2C44 45 43.3 47.6 43 50.2L42.8 58.8C42.8 59.8 42.3 60.4 41.6 60.5L40.7 60.5C40.1 60.3 39.7 59.7 39.7 58.8L39.8 50.2C39.6 47.6 39.2 45 39.2 42.2Z';
// Its tail streaming out behind, the cream tip to the left.
const SIDE_TAIL =
  'M19.4 38.4C16.2 35.4 12 33.2 8 33.2C5 33.2 3.4 35.4 3.8 37.8C4.2 40.4 6.6 42.6 9.6 43.8C12.8 45 16.6 44.6 19.8 42.6Z';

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

function FoxArt({ uid }: { uid: string }) {
  const f = FOX;
  const id = (name: string) => `${uid}-fx-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const fur = url('fur');
  const sock = url('sock');
  const pad = url('pad');
  const toes = { ...round, stroke: f.sockLight, strokeWidth: 0.6 };
  return (
    <>
      <defs>
        <radialGradient id={id('fur')} cx="0.34" cy="0.24" r="0.9">
          <stop offset="0" stopColor={f.furLight} />
          <stop offset="0.52" stopColor={f.fur} />
          <stop offset="1" stopColor={f.furDeep} />
        </radialGradient>
        <radialGradient id={id('side')} gradientUnits="userSpaceOnUse" cx="22" cy="36" r="30">
          <stop offset="0" stopColor={f.furLight} />
          <stop offset="0.5" stopColor={f.fur} />
          <stop offset="1" stopColor={f.furDeep} />
        </radialGradient>
        <linearGradient id={id('ear')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={f.sockDeep} />
          <stop offset="0.17" stopColor={f.sock} />
          <stop offset="0.32" stopColor={f.furDeep} />
          <stop offset="0.5" stopColor={f.fur} />
          <stop offset="1" stopColor={f.fur} />
        </linearGradient>
        <linearGradient id={id('ear-in')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={f.earLight} />
          <stop offset="1" stopColor={f.earDeep} />
        </linearGradient>
        {/* A leg, orange at the top and darkening into its stocking. */}
        <linearGradient id={id('leg')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={f.fur} />
          <stop offset="0.3" stopColor={f.furDeep} />
          <stop offset="0.52" stopColor={f.sock} />
          <stop offset="1" stopColor={f.sockDeep} />
        </linearGradient>
        <linearGradient id={id('far-leg')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={f.farLight} />
          <stop offset="0.3" stopColor={f.farDeep} />
          <stop offset="0.52" stopColor={f.farSock} />
          <stop offset="1" stopColor={f.sockDeep} />
        </linearGradient>
        {/* The folded forelegs: orange at the elbow, the stocking toward the paw. */}
        <linearGradient id={id('fold')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={f.fur} />
          <stop offset="0.24" stopColor={f.fur} />
          <stop offset="0.42" stopColor={f.furDeep} />
          <stop offset="0.6" stopColor={f.sock} />
          <stop offset="1" stopColor={f.sockDeep} />
        </linearGradient>
        <linearGradient id={id('fold-back')} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor={f.furDeep} />
          <stop offset="0.3" stopColor={f.furDeep} />
          <stop offset="0.55" stopColor={f.sock} />
          <stop offset="1" stopColor={f.sockDeep} />
        </linearGradient>
        <radialGradient id={id('sock')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={f.sockLight} />
          <stop offset="0.55" stopColor={f.sock} />
          <stop offset="1" stopColor={f.sockDeep} />
        </radialGradient>
        <radialGradient id={id('cream')} cx="0.38" cy="0.26" r="0.85">
          <stop offset="0" stopColor={f.light} />
          <stop offset="0.6" stopColor={f.cream} />
          <stop offset="1" stopColor={f.creamShade} />
        </radialGradient>
        <radialGradient id={id('mask')} cx="0.42" cy="0.3" r="0.7">
          <stop offset="0" stopColor={f.light} />
          <stop offset="0.55" stopColor={f.cream} />
          <stop offset="1" stopColor={f.creamShade} />
        </radialGradient>
        {/* The tails: cream at the tip, orange to the root. */}
        <linearGradient id={id('wrap')} gradientUnits="userSpaceOnUse" x1="9" y1="0" x2="55.4" y2="0">
          <stop offset="0" stopColor={f.cream} />
          <stop offset="0.12" stopColor={f.cream} />
          <stop offset="0.24" stopColor={f.furLight} />
          <stop offset="0.6" stopColor={f.fur} />
          <stop offset="1" stopColor={f.furDeep} />
        </linearGradient>
        <linearGradient id={id('swish')} gradientUnits="userSpaceOnUse" x1="0" y1="28.4" x2="0" y2="57.4">
          <stop offset="0" stopColor={f.cream} />
          <stop offset="0.13" stopColor={f.cream} />
          <stop offset="0.26" stopColor={f.furLight} />
          <stop offset="0.65" stopColor={f.fur} />
          <stop offset="1" stopColor={f.furDeep} />
        </linearGradient>
        <linearGradient id={id('side-tail')} gradientUnits="userSpaceOnUse" x1="4" y1="35.6" x2="19.6" y2="40.6">
          <stop offset="0" stopColor={f.cream} />
          <stop offset="0.2" stopColor={f.cream} />
          <stop offset="0.34" stopColor={f.furLight} />
          <stop offset="0.8" stopColor={f.fur} />
          <stop offset="1" stopColor={f.fur} />
        </linearGradient>
        <linearGradient id={id('nap-tail')} gradientUnits="userSpaceOnUse" x1="6" y1="0" x2="58" y2="0">
          <stop offset="0" stopColor={f.cream} />
          <stop offset="0.12" stopColor={f.cream} />
          <stop offset="0.24" stopColor={f.furLight} />
          <stop offset="0.6" stopColor={f.fur} />
          <stop offset="1" stopColor={f.furDeep} />
        </linearGradient>
        <linearGradient id={id('rim')} x1="0" y1="0.85" x2="1" y2="0.15">
          <stop offset="0.55" stopColor={f.rim} stopOpacity="0" />
          <stop offset="1" stopColor={f.rim} stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id={id('under')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.45" stopColor={f.furDeep} stopOpacity="0" />
          <stop offset="1" stopColor={f.furDeep} stopOpacity="0.55" />
        </linearGradient>
        <clipPath id={id('body')}>
          <path d={BODY} />
        </clipPath>
        <clipPath id={id('side-body')}>
          <path d={SIDE_BODY} />
        </clipPath>
        <clipPath id={id('wrap-clip')}>
          <path d={WRAP} />
        </clipPath>
        <clipPath id={id('side-tail-clip')}>
          <path d={SIDE_TAIL} />
        </clipPath>
        <radialGradient id={id('sheen')}>
          <stop offset="0" stopColor={f.light} stopOpacity="0.28" />
          <stop offset="1" stopColor={f.light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('chin')}>
          <stop offset="0" stopColor={f.furDeep} stopOpacity="0.35" />
          <stop offset="1" stopColor={f.furDeep} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('nose')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={f.noseLight} />
          <stop offset="0.5" stopColor={f.nose} />
          <stop offset="1" stopColor={f.sockDeep} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.42" cy="0.34" r="0.75">
          <stop offset="0" stopColor={f.irisLight} />
          <stop offset="0.55" stopColor={f.iris} />
          <stop offset="1" stopColor={f.irisDeep} />
        </radialGradient>
        <radialGradient id={id('halo')}>
          <stop offset="0.6" stopColor={f.irisLight} stopOpacity="0.4" />
          <stop offset="1" stopColor={f.irisLight} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={f.blush} />
          <stop offset="1" stopColor={f.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('pad')} cx="0.42" cy="0.35" r="0.75">
          <stop offset="0" stopColor={f.pad} />
          <stop offset="1" stopColor={f.padDeep} />
        </radialGradient>
        <radialGradient id={id('bubble')} cx="0.38" cy="0.34" r="0.7">
          <stop offset="0" stopColor={f.light} stopOpacity="0.35" />
          <stop offset="0.7" stopColor={f.bubble} stopOpacity="0.45" />
          <stop offset="1" stopColor={f.bubbleRim} stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id={id('shadow')}>
          <stop offset="0" stopColor={C.deep} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.deep} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="19" ry="2.3" fill={url('shadow')} />
      <g className="av-body">
        {/* Up on its hind legs to dance, in their stockings. */}
        <g className="av-stance" opacity="0">
          {[0, 1].map((i) => (
            <g className={`av-step ${i ? 'av-step-right' : 'av-step-left'}`} key={i}>
              <path d={i ? mirror('M22.6 50L27.8 50L27.4 58.6L23 58.6Z') : 'M22.6 50L27.8 50L27.4 58.6L23 58.6Z'} fill={url('leg')} />
              <ellipse cx={i ? 38.6 : 25.4} cy="51.2" rx="4.6" ry="5.2" fill={fur} />
              <ellipse cx={i ? 38.8 : 25.2} cy="59.8" rx="4.1" ry="2.2" fill={sock} />
              <path d={i ? 'M37.4 60.6L37.4 61.6M40.2 60.6L40.2 61.6' : 'M23.8 60.6L23.8 61.6M26.6 60.6L26.6 61.6'} {...toes} />
            </g>
          ))}
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              {/* Its tail up behind it: shown to dance, and lashing when it is cross. */}
              <g className="fx-swish" opacity="0">
                <path d={SWISH} fill={url('swish')} />
                <path d="M55.6 33.4C57.6 37.6 57.8 42.6 56 46.8" {...round} stroke={f.light} strokeWidth="0.8" opacity="0.5" />
                <path d="M47.6 52.4C51 51 53.6 48.4 54.6 45.2M52.8 40.6C53.4 38 53 35.4 52.2 33.2" {...round} stroke={f.furDeep} strokeWidth="0.7" opacity="0.45" />
              </g>
              <path d={BODY} fill={fur} />
              <path d={BODY} fill="none" stroke={url('rim')} strokeWidth="1.8" clipPath={url('body')} />
              <path d={CHEST} fill={url('cream')} />
              <path d="M29.6 42.6Q30.4 44.8 30 46.8M34.4 42.6Q33.6 44.8 34 46.8M32 46.4L32 49" {...round} stroke={f.creamShade} strokeWidth="0.7" />
              <ellipse cx="32" cy="35.6" rx="5.6" ry="2.1" fill={url('chin')} />
              {/* The root of its wrapped tail, going behind its right haunch. */}
              <g className="fx-wrap">
                <path d="M43.2 48.2C45.8 47.8 48.6 48.4 50.2 50L48.6 54.6L44 54Z" fill={url('wrap')} />
              </g>
              {/* Its haunches, and the hind feet before them. */}
              <g className="av-seat">
                <g className="av-stomp">
                  <ellipse cx="21.6" cy="52.4" rx="5.8" ry="7.6" transform="rotate(14 21.6 52.4)" fill={fur} />
                  <path d="M17.4 47.6C16.6 50 16.8 53 18 55.4" {...round} stroke={f.furLight} strokeWidth="0.8" opacity="0.6" />
                  <ellipse cx="18" cy="59.6" rx="4.1" ry="2.2" fill={sock} />
                  <path d="M16.4 60.4L16.4 61.4M19.4 60.4L19.4 61.4" {...toes} />
                </g>
                <ellipse cx="42.4" cy="52.4" rx="5.8" ry="7.6" transform="rotate(-14 42.4 52.4)" fill={fur} />
                <path d="M46.6 47.6C47.4 50 47.2 53 46 55.4" {...round} stroke={f.furDeep} strokeWidth="0.8" opacity="0.5" />
                <ellipse cx="46" cy="59.6" rx="4.1" ry="2.2" fill={sock} />
                <path d="M44.6 60.4L44.6 61.4M47.6 60.4L47.6 61.4" {...toes} />
              </g>
            </g>
            {/* Napping, curled in a ring: its back and haunch behind the head, which settles low. */}
            <g className="av-nap" opacity="0">
              <path d="M12.4 60.8C10.2 53.6 13.6 45.4 20.8 41.2C28 37 38.6 35.8 46.6 39.2C54.8 42.6 59 49.8 58.2 56.4C57.8 59.2 56.2 60.8 53.6 60.8Z" fill={fur} />
              <path d="M43 41.6C51.2 43.6 55.6 49.6 54.4 56" {...round} stroke={f.furDeep} strokeWidth="0.9" opacity="0.5" />
              <path d="M24 42.4C29.4 39.6 36 38.6 42 39.4" {...round} stroke={f.furLight} strokeWidth="0.9" opacity="0.6" />
            </g>
            <g className="av-head">
              <FoxHead uid={uid} k="f" url={url} />
            </g>
            {/* Its front legs, before the head so a raised paw shows in front of its cheek, and its tail wrapped round
                before its paws. */}
            <g className="av-up">
              <g className="fx-wrap">
                <path d={WRAP} fill={url('wrap')} />
                <g clipPath={url('wrap-clip')}>
                  <path d="M8 58.4C16 60.4 30 60.6 44 60.4C50 60.2 54 58.8 56 56L56 62L8 62Z" fill={f.furDeep} opacity="0.35" />
                  <path d="M20 55.4C28 56.6 38 56.2 46 54.8" {...round} stroke={f.furLight} strokeWidth="1" opacity="0.7" />
                  <path d="M50.4 52C53 53.4 54.2 55.4 54 57.6" {...round} stroke={f.furLight} strokeWidth="0.8" opacity="0.6" />
                  <path d="M24 58.2Q28 59 32 58.4M36 58.6Q40.4 59.2 44.4 58.2" {...round} stroke={f.furDeep} strokeWidth="0.6" opacity="0.5" />
                </g>
                <g className="fx-tip">
                  <path d={WRAP_TIP} fill={url('cream')} />
                </g>
              </g>
              <g className="av-arms">
                {[0, 1].map((i) => {
                  const cx = i ? 37.2 : 26.8;
                  return (
                    <g className={i ? 'av-arm-right' : 'av-arm-left'} key={i}>
                      <path d={i ? mirror(LEG) : LEG} fill={url('leg')} />
                      <path d={i ? 'M38.6 43.4L38.5 47.6' : 'M25.2 43.4L25.3 47.6'} {...round} stroke={i ? f.furDeep : f.furLight} strokeWidth="0.7" opacity="0.6" />
                      <ellipse cx={cx} cy="56.8" rx="3.3" ry="2.1" fill={sock} />
                      <path d={`M${cx - 1.4} 57.8L${cx - 1.4} 58.8M${cx + 1.4} 57.8L${cx + 1.4} 58.8`} {...toes} />
                      <g className={i ? 'av-palm-right' : 'av-palm'} opacity="0">
                        <ellipse cx={cx} cy="56.4" rx="1.9" ry="1.4" fill={pad} />
                        <circle cx={cx - 1.9} cy="58.2" r="0.7" fill={pad} />
                        <circle cx={cx} cy="58.8" r="0.7" fill={pad} />
                        <circle cx={cx + 1.9} cy="58.2" r="0.7" fill={pad} />
                      </g>
                    </g>
                  );
                })}
              </g>
              {/* Cross: forelegs folded over its chest, elbows out past its sides, dark paws tucked in. */}
              <g className="av-crossed" opacity="0">
                <path d="M44 45.4C45.4 45.6 46.6 46.8 46.4 48.2C46.2 49.6 45 50.4 43.6 50.4C36 50.4 30 51 25.8 51.4C24.4 51.6 23.2 50.6 23.2 49.2C23.2 47.8 24.2 47 25.6 46.8C31 46.4 38 45.2 44 45.4Z" fill={url('fold-back')} />
                <ellipse cx="25" cy="49.2" rx="2.8" ry="2.2" fill={sock} />
                <path d="M20 42C22.8 41.6 30.2 42.8 37.4 43.6C39.1 43.8 40.1 44.9 39.9 46.2C39.7 47.5 38.5 48.2 37 48C30 47.4 23 47 20 46.6C18.6 46.4 17.6 45.4 17.8 44.2C18 43 18.8 42.2 20 42Z" fill={url('fold')} />
                <path d="M20.4 42.9C24.6 42.9 30.4 43.6 36.4 44.4" {...round} stroke={f.light} strokeWidth="0.6" opacity="0.3" />
                <ellipse cx="39.2" cy="46" rx="2.8" ry="2.3" fill={sock} />
                <path d="M40.3 44.7L40.3 45.7M40.5 46.5L40.5 47.5" {...toes} />
              </g>
            </g>
            {/* Napping: its dark paws tucked in, and its tail laid over its nose like a scarf, the cream tip twitching
                in a dream and a bubble rising from the fluff. */}
            <g className="av-nap-front" opacity="0">
              <ellipse cx="15.8" cy="58.4" rx="3.4" ry="2.1" fill={sock} />
              <ellipse cx="23" cy="59.2" rx="3.4" ry="2.1" fill={sock} />
              <path d="M14.4 59.4L14.4 60.4M17.2 59.4L17.2 60.4M21.6 60.2L21.6 61.2M24.4 60.2L24.4 61.2" {...toes} />
              <path d={NAP_TAIL} transform="translate(0.6 1.5)" fill={f.furDeep} opacity="0.4" />
              <path d={NAP_TAIL} fill={url('nap-tail')} />
              <path d="M33 57.6Q35.4 58.8 38 58.8M42.6 59.4Q45.6 59.8 48.4 59.2M27.4 55.2Q29.4 56.4 31.4 56.8" {...round} stroke={f.furDeep} strokeWidth="0.6" opacity="0.45" />
              <path d="M14 46.2C19.6 47 24.6 47.8 29.4 49.2C36.8 51.4 44 54.4 50 54.4" {...round} stroke={f.furLight} strokeWidth="0.9" opacity="0.7" />
              <path d="M24.8 54.6C30 57.2 37 59 44.6 59.2" {...round} stroke={f.furDeep} strokeWidth="0.8" opacity="0.5" />
              <g className="av-dream">
                <path d="M14.6 45.4C12 44.8 9.6 44.4 7.6 45C6.4 45.4 5 45.6 3.8 45.2C4.4 46.2 5 46.8 5.8 47.2C5.4 48.4 5.8 49.6 7 50.4C8.4 51.4 11 51.6 13.4 51.6C12.4 49.6 12.8 47.2 14.6 45.4Z" fill={url('cream')} />
              </g>
              <g className="av-bubble" opacity="0">
                <circle cx="27.6" cy="47.6" r="2.6" fill={url('bubble')} stroke={f.bubbleRim} strokeWidth="0.4" />
                <path d="M26.3 46.4Q26.8 45.6 27.7 45.5" {...round} stroke={f.light} strokeWidth="0.55" />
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
        {/* Standing and trotting: side on, facing right, on four legs (../gaits/quadruped.css). */}
        <g className="av-side" opacity="0">
          <g className="av-side-bob">
            <g className="av-side-tail">
              <path d={SIDE_TAIL} fill={url('side-tail')} />
              <g clipPath={url('side-tail-clip')}>
                <path d="M3 39.6C7.6 43 13.6 44 20 41.4L20 46L3 46Z" fill={f.furDeep} opacity="0.32" />
                <path d="M7.4 34.6C11.4 34.6 15.2 36.4 18.2 38.6" {...round} stroke={f.light} strokeWidth="0.8" opacity="0.55" />
                <path d="M9.4 39.8Q12.8 41.4 16.4 41.2M12 37.2Q14.8 38 17.4 39.6" {...round} stroke={f.furDeep} strokeWidth="0.6" opacity="0.4" />
              </g>
            </g>
            <g className="av-leg-bf">
              <g transform="translate(5.6 0)">
                <ellipse cx="20.6" cy="44.6" rx="5" ry="5.6" fill={f.farDeep} />
                <path d={SHANK} fill={url('far-leg')} />
                <ellipse cx="19.8" cy="60.5" rx="2.5" ry="1.2" fill={f.farSock} />
              </g>
            </g>
            <g className="av-leg-ff">
              <g transform="translate(-4.4 0)">
                <path d={FORELEG} fill={url('far-leg')} />
                <ellipse cx="41.8" cy="60.5" rx="2.5" ry="1.2" fill={f.farSock} />
              </g>
            </g>
            <path d={NECK} fill={url('side')} />
            <path d={SIDE_BODY} fill={url('side')} />
            <path d={SIDE_BODY} fill="none" stroke={url('rim')} strokeWidth="1.8" clipPath={url('side-body')} />
            <path d={SIDE_BODY} fill={url('under')} />
            <path d={BELLY} fill={f.cream} opacity="0.6" />
            <path d="M21 38.8C27.4 37.4 34 37.2 40 37.8" {...round} stroke={f.furLight} strokeWidth="0.8" opacity="0.6" />
            <path d="M40.2 40.4C38.8 42.8 38.6 45.6 39.4 48" {...round} stroke={f.furDeep} strokeWidth="0.7" opacity="0.4" />
            <path d={THROAT} fill={url('cream')} />
            <path d="M45.8 36.4Q46.6 38.8 46 41" {...round} stroke={f.creamShade} strokeWidth="0.6" />
            <g className="av-leg-bn">
              <path d={HAUNCH} fill={url('side')} />
              <path d="M24.6 38.8C27 41 27.2 45 25 48.6" {...round} stroke={f.furDeep} strokeWidth="0.8" opacity="0.5" />
              <path d="M16.4 40.6C17.4 38.6 19.4 37.4 21.6 37.6" {...round} stroke={f.furLight} strokeWidth="0.8" opacity="0.7" />
              <path d={SHANK} fill={url('leg')} />
              <ellipse cx="19.8" cy="60.5" rx="2.7" ry="1.3" fill={sock} />
            </g>
            <g className="av-leg-fn">
              <path d={FORELEG} fill={url('leg')} />
              <ellipse cx="41.8" cy="60.5" rx="2.7" ry="1.3" fill={sock} />
            </g>
            <g className="av-side-head">
              <g transform="translate(22.6 10.4) scale(0.7)">
                <FoxHead uid={uid} k="s" url={url} turned />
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
  id: 'fox',
  name: 'Fox',
  about: 'Bushy tail',
  eyes: foxEyes,
  travel: { x: 1.3, y: 0.9 },
  dilate: { x: 0.5, y: 0.08 },
  pivot: [32, 34],
  Art: FoxArt,
  lively: true,
  gait: 'quadruped',
  glow: true,
};
