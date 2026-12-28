import './life.css';
import { C, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the Dog: a navy puppy with big floppy ears, whole, sitting up and facing us ----------
   Painted rather than flat, like the whole panda and Mewby: a navy coat lit softly from the upper left with a sheen on
   the crown and a cool rim of light on its shaded edges (so it holds its shape on a dark desktop), big floppy ears
   darker than the coat, a white blaze running down into a white muzzle, a black nose with a shine on it, tan spots for
   brows above warm marigold eyes that glow (round pupils, two sparkles), rosy cheeks, a white chest, white-tipped paws,
   and a wagging tail with a white tip. Its own gradients, so no av-fur.
   Its life in the bubble (Cat.tsx, ../life.css, ../gaits/quadruped.css, ./life.css): it breathes (av-breath), its
   tail wags (dg-wag, faster when it is happy, fastest as it jumps and dances) and its ears swing and flop (av-ear).
   The sitting body is in two layers, av-up behind the head (tail, haunches and hind paws av-seat, the left one
   stamping av-stomp, chest) and av-up before it (its front legs, av-arms, so a raised paw shows in front of its cheek:
   av-arm-left waves, cheers and stretches with its pink pad av-palm, and both rise in the dance, the right one's pad
   av-palm-right). Parts only the life shows start hidden: hind legs to dance on (av-stance, av-step); for a nap,
   curled up with its chin on its paws (av-nap behind its head, which settles onto its paws; before it, av-nap-front,
   its white paws and its tail wrapped round, the white tip twitching in a dream, av-dream), eyes shut (av-shut), Zs
   (av-zzz) and a bubble at its nose (av-bubble); an open grin (av-grin) and a little pink tongue to pant with
   (av-tongue); notes to hum (av-notes); and a dog's cross: forelegs folded over its chest (av-crossed), its tan brows
   knitted down over narrowed eyes (av-glare, while av-calm goes), a low frown (av-frown) and ears pulled back.
   Standing and strolling it turns side on, on four legs (av-side, ../gaits/quadruped.css), in a happy trot: its head
   turned three quarters to us wearing the same face (av-side-head), its ears bouncing, its tail up and wagging
   (av-side-tail), and four legs, near and far, front and back (av-leg-fn, av-leg-ff, av-leg-bn, av-leg-bf), all
   riding on av-side-bob. */

export const dogEyes: EyeSpec[] = [25.6, 38.4].map((cx) => ({
  cx,
  cy: 21.8,
  rx: 3.7,
  ry: 4,
  pupil: { rx: 2.15, ry: 2.45 },
  glint: { dx: 1.15, dy: -1.45, r: 1.05 },
  glint2: { dx: -1.2, dy: 1.45, r: 0.5 },
}));

export const DOG = {
  light: '#ffffff',
  fur: '#f4f5f9',
  furShade: '#d3d9e8',
  navyLight: '#404d88',
  navy: C.fur,
  navyDeep: '#0d1226',
  earLight: '#343e6c',
  ear: '#151b32',
  earDeep: '#070a16',
  wrapLight: '#46548f',
  farLight: '#28325a',
  farDeep: '#0a0e1e',
  farPaw: '#d5dae8',
  tanLight: '#ffd79e',
  tan: '#e9a352',
  tanDeep: '#b8702c',
  noseLight: '#5b6390',
  nose: '#181c30',
  noseDeep: '#04060d',
  irisLight: '#ffeaa8',
  irisDeep: '#c4740e',
  blush: '#ff8aa4',
  pad: '#ffdde6',
  padDeep: '#ef9bb1',
  line: '#2c3356',
  mouth: '#3b2440',
  tongueLight: '#ffb7c1',
  tongue: '#ff8597',
  tongueDeep: '#de5f78',
  brow: '#080b19',
  rim: '#8494da',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

type P = readonly [number, number];
type Curve = readonly [P, P, P, P];

const bez = (c: Curve, t: number, k: 0 | 1) => {
  const u = 1 - t;
  return u * u * u * c[0][k] + 3 * u * u * t * c[1][k] + 3 * u * t * t * c[2][k] + t * t * t * c[3][k];
};
const slope = (c: Curve, t: number, k: 0 | 1) => {
  const u = 1 - t;
  return 3 * u * u * (c[1][k] - c[0][k]) + 6 * u * t * (c[2][k] - c[1][k]) + 3 * t * t * (c[3][k] - c[2][k]);
};
const f = (n: number) => n.toFixed(2);

/** A tail along a cubic curve, tapering from w0 wide at its root to w1 at its tip, drawn from t0 to t1 of the way
 *  along with round ends (so a white tip, drawn from t = 0.8, lies exactly over the end of the whole tail). */
function taper(c: Curve, w0: number, w1: number, t0 = 0, t1 = 1, n = 18) {
  const a: string[] = [];
  const b: string[] = [];
  const w = (t: number) => (w0 + (w1 - w0) * t) / 2;
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    const x = bez(c, t, 0);
    const y = bez(c, t, 1);
    const dx = slope(c, t, 0);
    const dy = slope(c, t, 1);
    const l = Math.hypot(dx, dy) || 1;
    const r = w(t);
    a.push(`${f(x - (dy / l) * r)} ${f(y + (dx / l) * r)}`);
    b.push(`${f(x + (dy / l) * r)} ${f(y - (dx / l) * r)}`);
  }
  const r1 = f(w(t1));
  const r0 = f(w(t0));
  return `M${a.join('L')}A${r1} ${r1} 0 0 0 ${b[n]}L${b.reverse().slice(1).join('L')}A${r0} ${r0} 0 0 0 ${a[0]}Z`;
}

/** A transform that slides a feature dx to the right, narrowing it about x = cx when s < 1. */
const slide = (dx: number, cx = 0, s = 1) =>
  s === 1 ? (dx ? `translate(${dx} 0)` : undefined) : `translate(${cx + dx} 0) scale(${s} 1) translate(${-cx} 0)`;

// The head, drawn facing us. Side on, the same head is drawn smaller and turned three quarters toward the way it
// trots: each feature slides right (and the far ones narrow), the muzzle pushing out past the cheek.
const HEAD =
  'M32 8C23.2 8 16 13.4 15.4 21.4C15 26.6 17.2 31.2 21.4 33.6C24.4 35.3 28 35.8 32 35.8C36 35.8 39.6 35.3 42.6 33.6C46.8 31.2 49 26.6 48.6 21.4C48 13.4 40.8 8 32 8Z';
const HEAD_SHADE = 'M18.4 30.4C21 33.6 26 35.8 32 35.8C38 35.8 43 33.6 45.6 30.4C42 32.8 37.4 34 32 34C26.6 34 22 32.8 18.4 30.4Z';
// A floppy ear: folded over where it meets the crown, hanging down beside the cheek, rounded at the end.
const EAR =
  'M25.2 10.6C23.2 8.9 19.6 8.5 16.6 9.8C12.8 11.4 10.3 15.2 9.7 19.8C9.1 24.4 9.4 29 10.9 32.2C12.1 34.6 14.6 35.5 16.6 34.2C18.4 33 18.9 30.4 18.9 27.8C18.9 24.4 19 21.2 19.8 18.6C20.8 15.4 22.8 12.7 25.2 10.6Z';
const EAR_SHEEN = 'M11.9 17.2C13 13.6 15.6 11.2 19.4 10.4';
const EAR_CREASE = 'M18.9 21.4C18.6 25.4 18.8 29.6 17.4 32.6';
const BLAZE = 'M32 11.4C33.2 11.4 33.8 12.6 33.9 14.4L34.5 22.2C34.7 24 33.6 24.8 32 24.8C30.4 24.8 29.3 24 29.5 22.2L30.1 14.4C30.2 12.6 30.8 11.4 32 11.4Z';
const MUZZLE =
  'M32 23C34.6 23 36 24.6 37.2 25.6C40 25.8 42.2 27.8 42 30.6C41.8 33.8 38.4 35.7 32 35.7C25.6 35.7 22.2 33.8 22 30.6C21.8 27.8 24 25.8 26.8 25.6C28 24.6 29.4 23 32 23Z';
// Side on, the muzzle reaches out past the cheek on the near side: a dog's snout.
const SNOUT =
  'M32 23C34.8 23 36.6 24.4 38.2 25.2C42.8 25.2 46.6 27.2 47.2 30.4C47.6 33.4 44.6 35.6 39.4 35.9C36.6 36 34.2 35.9 32 35.7C25.6 35.7 22.2 33.8 22 30.6C21.8 27.8 24 25.8 26.8 25.6C28 24.6 29.4 23 32 23Z';
const NOSE = 'M29.2 25.9C30.6 25.2 33.4 25.2 34.8 25.9C35.8 26.4 35.7 27.6 34.8 28.4L33 29.6C32.4 30 31.6 30 31 29.6L29.2 28.4C28.3 27.6 28.2 26.4 29.2 25.9Z';
const HAPPY = 'M21.8 23Q25.6 18.8 29.4 23';
const SHUT = 'M21.8 22.2Q25.6 25.4 29.4 22.2';
// Cross: the eye cut flat by a lid slanting down to the nose, its tan brow knitted down hard on it.
const GLARE_EYE = 'M21.4 19.8L29.8 22.6C29.6 24.6 27.9 26 25.7 26C23.1 26 21.3 23.6 21.4 19.8Z';
const GLARE_LID = 'M20.6 19.2L30.6 22.6';
const GLARE_BROW = 'M19.8 17.6C23.4 17 27.4 18.6 30.6 21C31.1 21.6 30.7 22.5 29.8 22.3C26.8 21.4 23.6 20.6 20.6 20.2C19.4 19.9 19 18 19.8 17.6Z';

const FRONT = { earL: 0, earR: 0, eyeL: 0, eyeR: 0, far: 1, mid: 0, blushL: 0, blushR: 0 };
const TURNED = { earL: 1.6, earR: -1.2, eyeL: 2.8, eyeR: 2.1, far: 0.78, mid: 4.2, blushL: 2.8, blushR: 1.4 };

/** Its eyes, as kit's Eyes draws them, with a warm glow around each and the top of the iris shaded under the lid. */
function DogEyes({ uid, k, eyes, url }: { uid: string; k: string; eyes: EyeSpec[]; url: (n: string) => string }) {
  const clip = (i: number) => `${uid}-dg-${k}-eye-${i}`;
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
                <ellipse className="av-pupil" cx={e.cx} cy={e.cy} rx={e.pupil!.rx} ry={e.pupil!.ry} fill={C.ink} />
              </g>
              <ellipse cx={e.cx} cy={e.cy - e.ry * 1.05} rx={e.rx * 1.2} ry={e.ry * 0.6} fill={DOG.navyDeep} opacity="0.3" />
            </g>
            <circle cx={e.cx + e.glint.dx * (e.rx / 3.7)} cy={e.cy + e.glint.dy} r={e.glint.r} fill={C.white} />
            {e.glint2 && <circle cx={e.cx + e.glint2.dx * (e.rx / 3.7)} cy={e.cy + e.glint2.dy} r={e.glint2.r} fill={C.white} opacity="0.85" />}
          </g>
        ))}
      </g>
    </>
  );
}

/** One floppy ear (the right one mirrored), its fold catching the light and a cool rim on its shaded edge. */
function Ear({ right, clip, url }: { right?: boolean; clip: string; url: (n: string) => string }) {
  const m = (d: string) => (right ? mirror(d) : d);
  return (
    <>
      <path d={m(EAR)} fill={url('ear')} />
      <path d={m(EAR)} fill="none" stroke={url(right ? 'rim' : 'rim-left')} strokeWidth="1.6" clipPath={`url(#${clip})`} />
      <path d={m(EAR_SHEEN)} {...round} stroke={DOG.navyLight} strokeWidth="1" opacity="0.8" />
      <path d={m(EAR_CREASE)} {...round} stroke={DOG.earDeep} strokeWidth="0.9" opacity="0.5" />
    </>
  );
}

/** The head with its ears and face; `turned` draws it three quarters toward the right, for the side-on figure. */
function DogHead({ uid, k, url, turned }: { uid: string; k: string; url: (n: string) => string; turned?: boolean }) {
  const d = DOG;
  const t = turned ? TURNED : FRONT;
  const eyes = dogEyes.map((e, i) =>
    i
      ? { ...e, cx: e.cx + t.eyeR, rx: e.rx * t.far, pupil: { rx: e.pupil!.rx * t.far, ry: e.pupil!.ry } }
      : { ...e, cx: e.cx + t.eyeL },
  );
  const left = slide(t.eyeL);
  const right = slide(t.eyeR, 38.4, t.far);
  const mid = slide(t.mid);
  const navy = url('navy');
  const cid = (n: string) => `${uid}-dg-${k}-${n}`;
  const earLeft = (
    <g transform={slide(t.earL)}>
      <g className="av-ear av-ear-left">
        <Ear clip={cid('ear-0')} url={url} />
      </g>
    </g>
  );
  const earRight = (
    <g transform={slide(t.earR, 46, t.far)}>
      <g className="av-ear av-ear-right">
        <Ear right clip={cid('ear-1')} url={url} />
      </g>
    </g>
  );
  return (
    <>
      <defs>
        <clipPath id={cid('head')}>
          <path d={HEAD} />
        </clipPath>
        {[0, 1].map((i) => (
          <clipPath id={cid(`ear-${i}`)} key={`e${i}`}>
            <path d={i ? mirror(EAR) : EAR} />
          </clipPath>
        ))}
        {[0, 1].map((i) => (
          <clipPath id={cid(`glare-${i}`)} key={`g${i}`}>
            <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} />
          </clipPath>
        ))}
      </defs>
      {/* Turned, the far ear hangs behind the head. */}
      {turned && earRight}
      <path d={HEAD} fill={navy} />
      <path d={HEAD_SHADE} fill={d.navyDeep} opacity="0.45" />
      <path d={HEAD} fill="none" stroke={url('rim')} strokeWidth="1.8" clipPath={`url(#${cid('head')})`} />
      <ellipse cx="26" cy="13.4" rx="6.6" ry="3.1" transform="rotate(-16 26 13.4)" fill={url('sheen')} />
      {earLeft}
      {!turned && earRight}
      <g className="av-face">
        <path d={BLAZE} transform={slide(t.mid * 0.8)} fill={url('white')} />
        <path d={turned ? SNOUT : MUZZLE} transform={turned ? slide(t.mid - 1, 32, 0.94) : undefined} fill={url('white')} />
        <path
          d="M23.6 33.4C26 35 28.8 35.7 32 35.7C35.2 35.7 38 35 40.4 33.4C37.8 34.4 35 34.8 32 34.8C29 34.8 26.2 34.4 23.6 33.4Z"
          transform={turned ? slide(t.mid + 1.2, 32, 0.94) : undefined}
          fill={d.furShade}
          opacity="0.9"
        />
        <g className="av-calm">
          <g className="av-brow">
            <g transform={left}>
              <ellipse cx="24.8" cy="15.8" rx="2.35" ry="1.5" transform="rotate(-10 24.8 15.8)" fill={url('tan')} />
            </g>
            <g transform={right}>
              <ellipse cx="39.2" cy="15.8" rx="2.35" ry="1.5" transform="rotate(10 39.2 15.8)" fill={url('tan')} />
            </g>
          </g>
        </g>
        <DogEyes uid={uid} k={k} eyes={eyes} url={url} />
        <path className="av-happy" d={HAPPY} transform={left} {...round} stroke={C.marigold} strokeWidth="1.9" />
        <path className="av-happy" d={mirror(HAPPY)} transform={right} {...round} stroke={C.marigold} strokeWidth="1.9" />
        <path className="av-shut" opacity="0" d={SHUT} transform={left} {...round} stroke={C.smoke} strokeWidth="1.5" />
        <path className="av-shut" opacity="0" d={mirror(SHUT)} transform={right} {...round} stroke={C.smoke} strokeWidth="1.5" />
        <g className="av-glare" opacity="0">
          {[0, 1].map((i) => (
            <g key={i} transform={i ? right : left}>
              <g className="av-eye">
                <path d={i ? mirror(GLARE_EYE) : GLARE_EYE} fill={url('iris')} />
                <g clipPath={`url(#${cid(`glare-${i}`)})`}>
                  <g className={i ? 'av-look-right' : 'av-look-left'}>
                    <ellipse cx={i ? 38.2 : 25.8} cy="23.4" rx="1.25" ry="2.3" fill={C.ink} />
                  </g>
                </g>
                <circle cx={i ? 37.1 : 26.9} cy="24" r="0.5" fill={C.white} />
              </g>
              <path d={i ? mirror(GLARE_LID) : GLARE_LID} {...round} stroke={d.brow} strokeWidth="1.3" />
              <path d={i ? mirror(GLARE_BROW) : GLARE_BROW} fill={url('tan')} />
            </g>
          ))}
          <path d="M31.2 19.4L31.6 21.2M32.8 19.4L32.4 21.2" transform={mid} {...round} stroke={d.furShade} strokeWidth="0.55" />
        </g>
        <g className="av-blush">
          <g transform={slide(t.blushL)}>
            <ellipse cx="20.6" cy="29.6" rx="2.8" ry="1.75" fill={url('blush')} opacity="0.62" />
          </g>
          <g transform={slide(t.blushR, 43.4, t.far)}>
            <ellipse cx="43.4" cy="29.6" rx="2.8" ry="1.75" fill={url('blush')} opacity="0.62" />
          </g>
        </g>
        <g transform={turned ? slide(t.mid + 1.4) : undefined}>
          <path d={NOSE} fill={url('nose')} />
          <ellipse cx="30.9" cy="26.4" rx="1.15" ry="0.5" fill={d.light} opacity="0.7" />
          <path className="av-smile" d="M32 29.7V30.8M32 30.8C31.4 32.1 29.6 32.5 28.4 31.5M32 30.8C32.6 32.1 34.4 32.5 35.6 31.5" {...round} stroke={d.line} strokeWidth="0.85" />
          <g className="av-grin" opacity="0">
            <path d="M32 29.6V30.9" {...round} stroke={d.line} strokeWidth="0.85" />
            <path d="M28.3 30.9C30.6 31.5 33.4 31.5 35.7 30.9C35.7 33.5 34.1 35.1 32 35.1C29.9 35.1 28.3 33.5 28.3 30.9Z" fill={d.mouth} />
            <path d="M29.8 33.9C30.4 33.2 31.2 32.9 32 32.9C32.8 32.9 33.6 33.2 34.2 33.9C33.6 34.6 32.8 35 32 35C31.2 35 30.4 34.6 29.8 33.9Z" fill={url('tongue')} />
          </g>
          {/* A little pink tongue, out to pant when it's happy. */}
          <g className="av-tongue">
            <path d="M30.1 32.2C31.3 32.6 32.7 32.6 33.9 32.2L33.9 35.2C33.9 36.6 33.1 37.6 32 37.6C30.9 37.6 30.1 36.6 30.1 35.2Z" fill={url('tongue')} />
            <path d="M32 32.9V35.6" {...round} stroke={d.tongueDeep} strokeWidth="0.55" />
            <ellipse cx="31.1" cy="34" rx="0.45" ry="0.8" fill={d.light} opacity="0.45" />
          </g>
          <path className="av-frown" opacity="0" d="M32 29.7V31M29.3 33.3Q32 30.6 34.7 33.3" {...round} stroke={d.line} strokeWidth="0.95" />
          {/* Napping: a little bubble from its nose, growing as it breathes out. */}
          <g className="av-bubble" opacity="0">
            <circle cx="36.8" cy="28.6" r="2.6" fill={url('bubble')} stroke={d.bubbleRim} strokeWidth="0.4" />
            <path d="M35.5 27.4Q36 26.6 36.9 26.5" {...round} stroke={d.light} strokeWidth="0.55" />
          </g>
        </g>
      </g>
    </>
  );
}

const BODY = 'M32 30.4C25 30.4 20.4 35.6 19 41.8C17.6 47.8 16.4 52.6 16.6 56.6C16.8 59.8 19.2 61 22.4 61H41.6C44.8 61 47.2 59.8 47.4 56.6C47.6 52.6 46.4 47.8 45 41.8C43.6 35.6 39 30.4 32 30.4Z';
const CHEST = 'M32 32.2C36.6 32.2 39.8 35.4 40 40.2C40.2 45.2 37.2 50.2 32 53.8C26.8 50.2 23.8 45.2 24 40.2C24.2 35.4 27.4 32.2 32 32.2Z';
const LEG = 'M21.3 43C21.3 41.1 22.9 39.6 24.9 39.6C26.9 39.6 28.5 41.1 28.5 43L28.4 57.8L21.4 57.8Z';
const SOCK = 'M21.37 54.6Q24.9 53.2 28.43 54.6L28.4 57.8L21.4 57.8Z';
// Its tail, rising behind its right haunch to wag; side on, up behind it.
const TAIL: Curve = [[43.2, 55.8], [51.8, 56.2], [57.8, 47.6], [53.8, 36.8]];
const SIDE_TAIL: Curve = [[16.8, 40.2], [11.4, 38.4], [8, 30.6], [10.8, 22.8]];
// Napping, its tail wraps round before it, the white tip curling up.
const WRAP: Curve = [[57.2, 53], [60.2, 59.4], [50.4, 60.6], [42.4, 59.6]];
const WRAP_TIP: Curve = [[43, 59.7], [38.4, 59.4], [36, 56.6], [37.8, 53.8]];
const SIDE_BODY =
  'M18.4 35.4C25 34 33.4 33.8 40.4 34.6C45.8 35.2 48.8 39.2 48.4 44C48 48.6 45.2 51.6 40.4 51.8C35.2 52 30.6 50.8 26.6 50.6C22.8 50.4 19.6 51.6 16.8 50.6C14 49.6 12.6 46.6 12.8 43.4C13 39.6 15 36.2 18.4 35.4Z';
// Side on: the hind leg is its haunch (blending into the body) and the shank below it; the foreleg tapers to the paw.
const HAUNCH = 'M13.8 42.4C14.2 37.8 18.2 35.6 22 36.4C25.8 37.2 27.4 40.8 26.6 44.8C26 48 23.8 50.4 21.6 52L17 52C15 49.8 13.6 46 13.8 42.4Z';
const SHANK = 'M17 48.6C18.6 48.2 20.4 48.2 22 48.6L21.5 58.2C21.5 59.4 20.9 60.2 19.9 60.4H18.5C17.7 60.2 17.3 59.4 17.3 58.2Z';
const BOOT = 'M17.18 55.4Q19.4 54.4 21.66 55.4L21.5 58.2C21.5 59.4 20.9 60.2 19.9 60.4H18.5C17.7 60.2 17.3 59.4 17.3 58.2Z';
const FORELEG = 'M38.5 42.6C38.5 41.4 39.7 40.6 41.15 40.6C42.6 40.6 43.8 41.4 43.8 42.6L43.3 58.2C43.3 59.4 42.7 60.2 41.7 60.4H40.4C39.6 60.2 39 59.4 39 58.2Z';
const MITTEN = 'M38.9 55.8Q41.15 54.8 43.4 55.8L43.3 58.2C43.3 59.4 42.7 60.2 41.7 60.4H40.4C39.6 60.2 39 59.4 39 58.2Z';
// The near shoulder, from which the foreleg swings: it covers the side of the white chest.
const SHOULDER = 'M36.2 41C36.3 37.8 38.8 36 41.6 36.3C44 36.6 45.2 38.6 44.8 41.6L43.9 47.4H38.4C37 45.6 36.1 43.4 36.2 41Z';

/** Its tail along a curve, navy with a white tip. */
function Tail({ c, w0, w1, url, tip = 0.8 }: { c: Curve; w0: number; w1: number; url: (n: string) => string; tip?: number }) {
  return (
    <>
      <path d={taper(c, w0, w1)} fill={url('tail')} />
      <path d={taper(c, w0 * 0.34, w1 * 0.3, 0.12, tip - 0.06)} fill={DOG.navyLight} opacity="0.4" transform="translate(-0.5 -0.4)" />
      <path d={taper(c, w0, w1, tip)} fill={url('white')} />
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

function DogArt({ uid }: { uid: string }) {
  const d = DOG;
  const id = (name: string) => `${uid}-dg-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const navy = url('navy');
  const leg = url('leg');
  const far = url('far');
  const white = url('white');
  const pad = url('pad');
  const toes = { ...round, stroke: d.furShade, strokeWidth: 0.6 };
  return (
    <>
      <defs>
        <radialGradient id={id('navy')} cx="0.34" cy="0.24" r="0.9">
          <stop offset="0" stopColor={d.navyLight} />
          <stop offset="0.52" stopColor={d.navy} />
          <stop offset="1" stopColor={d.navyDeep} />
        </radialGradient>
        <radialGradient id={id('ear')} cx="0.3" cy="0.18" r="0.95">
          <stop offset="0" stopColor={d.earLight} />
          <stop offset="0.5" stopColor={d.ear} />
          <stop offset="1" stopColor={d.earDeep} />
        </radialGradient>
        <linearGradient id={id('leg')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={d.navyLight} />
          <stop offset="0.45" stopColor={d.navy} />
          <stop offset="1" stopColor={d.navyDeep} />
        </linearGradient>
        <radialGradient id={id('side')} gradientUnits="userSpaceOnUse" cx="22" cy="35" r="30">
          <stop offset="0" stopColor={d.navyLight} />
          <stop offset="0.5" stopColor={d.navy} />
          <stop offset="1" stopColor={d.navyDeep} />
        </radialGradient>
        <linearGradient id={id('wrap')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={d.wrapLight} />
          <stop offset="1" stopColor={d.navy} />
        </linearGradient>
        <linearGradient id={id('far')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={d.farLight} />
          <stop offset="1" stopColor={d.farDeep} />
        </linearGradient>
        <linearGradient id={id('tail')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={d.navyLight} />
          <stop offset="0.5" stopColor={d.navy} />
          <stop offset="1" stopColor={d.navyDeep} />
        </linearGradient>
        <radialGradient id={id('white')} cx="0.38" cy="0.26" r="0.85">
          <stop offset="0" stopColor={d.light} />
          <stop offset="0.6" stopColor={d.fur} />
          <stop offset="1" stopColor={d.furShade} />
        </radialGradient>
        <linearGradient id={id('rim')} x1="0" y1="0.85" x2="1" y2="0.15">
          <stop offset="0.55" stopColor={d.rim} stopOpacity="0" />
          <stop offset="1" stopColor={d.rim} stopOpacity="0.6" />
        </linearGradient>
        {/* The left ear's shaded edge is its inner one, toward the face, and the bottom. */}
        <linearGradient id={id('rim-left')} x1="0" y1="0.2" x2="0.9" y2="1">
          <stop offset="0.6" stopColor={d.rim} stopOpacity="0" />
          <stop offset="1" stopColor={d.rim} stopOpacity="0.5" />
        </linearGradient>
        <radialGradient id={id('tan')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={d.tanLight} />
          <stop offset="0.55" stopColor={d.tan} />
          <stop offset="1" stopColor={d.tanDeep} />
        </radialGradient>
        <clipPath id={id('body')}>
          <path d={BODY} />
        </clipPath>
        <clipPath id={id('side-body')}>
          <path d={SIDE_BODY} />
        </clipPath>
        <radialGradient id={id('sheen')}>
          <stop offset="0" stopColor={d.light} stopOpacity="0.2" />
          <stop offset="1" stopColor={d.light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('chin')}>
          <stop offset="0" stopColor={d.navyDeep} stopOpacity="0.3" />
          <stop offset="1" stopColor={d.navyDeep} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('nose')} cx="0.38" cy="0.28" r="0.8">
          <stop offset="0" stopColor={d.noseLight} />
          <stop offset="0.45" stopColor={d.nose} />
          <stop offset="1" stopColor={d.noseDeep} />
        </radialGradient>
        <radialGradient id={id('tongue')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={d.tongueLight} />
          <stop offset="0.55" stopColor={d.tongue} />
          <stop offset="1" stopColor={d.tongueDeep} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.42" cy="0.34" r="0.75">
          <stop offset="0" stopColor={d.irisLight} />
          <stop offset="0.55" stopColor={C.marigold} />
          <stop offset="1" stopColor={d.irisDeep} />
        </radialGradient>
        <radialGradient id={id('halo')}>
          <stop offset="0.6" stopColor={C.marigold} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.marigold} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={d.blush} />
          <stop offset="1" stopColor={d.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('pad')} cx="0.42" cy="0.35" r="0.75">
          <stop offset="0" stopColor={d.pad} />
          <stop offset="1" stopColor={d.padDeep} />
        </radialGradient>
        <radialGradient id={id('bubble')} cx="0.38" cy="0.34" r="0.7">
          <stop offset="0" stopColor={d.light} stopOpacity="0.35" />
          <stop offset="0.7" stopColor={d.bubble} stopOpacity="0.45" />
          <stop offset="1" stopColor={d.bubbleRim} stopOpacity="0.7" />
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
              <path d={i ? mirror('M22.1 50L28.3 50L27.9 58.4L22.5 58.4Z') : 'M22.1 50L28.3 50L27.9 58.4L22.5 58.4Z'} fill={leg} />
              <ellipse cx={i ? 38.6 : 25.4} cy="51.4" rx="5" ry="5.4" fill={navy} />
              <ellipse cx={i ? 38.8 : 25.2} cy="59.6" rx="4.4" ry="2.4" fill={white} />
              <path d={i ? 'M37.3 60.4v1.2M40.3 60.4v1.2' : 'M23.7 60.4v1.2M26.7 60.4v1.2'} {...toes} />
            </g>
          ))}
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              <g className="dg-wag">
                <g className="av-tail">
                  <Tail c={TAIL} w0={6} w1={3.2} url={url} />
                </g>
              </g>
              <path d={BODY} fill={navy} />
              <path d={BODY} fill="none" stroke={url('rim')} strokeWidth="1.8" clipPath={url('body')} />
              <path d={CHEST} fill={white} />
              <path d="M28.6 46.2Q32 48.4 35.4 46.2M29.4 49.6Q32 51.2 34.6 49.6" {...round} stroke={d.furShade} strokeWidth="0.7" opacity="0.8" />
              <ellipse cx="32" cy="35.6" rx="6.4" ry="2.4" fill={url('chin')} />
              <path d="M19 56.6C21 59.6 26 61 32 61S43 59.6 45 56.6C41.4 58.4 37 59.2 32 59.2S22.6 58.4 19 56.6Z" fill={d.navyDeep} opacity="0.5" />
              {/* Its haunches, and the white-tipped hind paws before them. */}
              <g className="av-seat">
                <g className="av-stomp">
                  <ellipse cx="20.2" cy="52.6" rx="6.4" ry="7.8" transform="rotate(14 20.2 52.6)" fill={navy} />
                  <ellipse cx="17.2" cy="59.4" rx="4.5" ry="2.5" fill={white} />
                  <path d="M15.6 60.2v1.2M18.8 60.2v1.2" {...toes} />
                </g>
                <ellipse cx="43.8" cy="52.6" rx="6.4" ry="7.8" transform="rotate(-14 43.8 52.6)" fill={navy} />
                <ellipse cx="46.8" cy="59.4" rx="4.5" ry="2.5" fill={white} />
                <path d="M45.2 60.2v1.2M48.4 60.2v1.2" {...toes} />
              </g>
            </g>
            {/* Napping, curled up: its back and haunch behind the head, which rests on its paws. */}
            <g className="av-nap" opacity="0">
              <path d="M16.4 60.8C14.6 55.6 16.2 47.4 22.2 42.6C28.6 37.6 38.8 36 46.6 39.2C54.8 42.6 58.8 49.8 58 56.4C57.6 59.2 56 60.8 53.4 60.8Z" fill={navy} />
              <path d="M42.8 41.6C51 43.6 55.4 49.6 54.2 56" {...round} stroke={d.navyLight} strokeWidth="0.9" opacity="0.55" />
              <path d="M24.4 41C30 38.2 37.6 37.4 43.6 38.8" {...round} stroke={d.navyLight} strokeWidth="0.9" opacity="0.5" />
            </g>
            <g className="av-head">
              <DogHead uid={uid} k="f" url={url} />
            </g>
            {/* Its front legs, before the head so a raised paw shows in front of its cheek. */}
            <g className="av-up">
              <g className="av-arms">
                {[0, 1].map((i) => {
                  const cx = i ? 39.1 : 24.9;
                  return (
                    <g className={i ? 'av-arm-right' : 'av-arm-left'} key={i}>
                      <path d={i ? mirror(LEG) : LEG} fill={navy} />
                      <path d={i ? mirror(SOCK) : SOCK} fill={white} />
                      <ellipse cx={cx} cy="58.9" rx="4.1" ry="2.7" fill={white} />
                      <path d={`M${cx - 1.5} 59.9v1.3M${cx + 1.5} 59.9v1.3`} {...toes} />
                      <g className={i ? 'av-palm-right' : 'av-palm'} opacity="0">
                        <ellipse cx={cx} cy="58.3" rx="2.2" ry="1.7" fill={pad} />
                        <circle cx={cx - 2.2} cy="60.4" r="0.85" fill={pad} />
                        <circle cx={cx} cy="61.1" r="0.85" fill={pad} />
                        <circle cx={cx + 2.2} cy="60.4" r="0.85" fill={pad} />
                      </g>
                    </g>
                  );
                })}
              </g>
              {/* Cross: forelegs folded over its chest, elbows out past its sides, white paws tucked in. */}
              <g className="av-crossed" opacity="0">
                <path d="M44.6 44.4C46.2 44.6 47.6 46 47.4 47.8C47.2 49.6 45.8 50.6 44.2 50.6C36 50.6 30 51.4 25.6 51.8C24 52 22.6 50.8 22.6 49.2C22.6 47.6 23.8 46.6 25.4 46.4C31 45.8 38 44.2 44.6 44.4Z" fill={leg} />
                <ellipse cx="24.8" cy="49.6" rx="3.3" ry="2.6" fill={white} />
                <path d="M19.4 41C21.8 40.4 30 42 37.8 43C39.6 43.2 40.6 44.6 40.4 46.2C40.2 47.8 38.8 48.8 37.2 48.6C30 47.8 22.6 47.6 19.2 47.2C17.4 47 16.2 45.6 16.4 44C16.6 42.4 17.8 41.4 19.4 41Z" fill={navy} />
                <path d="M18 42.6C19.4 41.6 21.4 41.4 23.6 41.8" {...round} stroke={d.navyLight} strokeWidth="0.7" opacity="0.7" />
                <ellipse cx="39.4" cy="45.8" rx="3.4" ry="2.8" fill={white} />
                <path d="M40.6 44.2v1.2M40.8 46.4v1.2" {...toes} />
              </g>
            </g>
            {/* Napping: its white paws under its chin, and its tail wrapped round before them. */}
            <g className="av-nap-front" opacity="0">
              <ellipse cx="17.6" cy="57.6" rx="4" ry="2.6" fill={white} />
              <ellipse cx="26.6" cy="58.4" rx="4" ry="2.6" fill={white} />
              <path d="M16.2 58.8v1.1M19 58.8v1.1M25.2 59.6v1.1M28 59.6v1.1" {...toes} />
              <path d={taper(WRAP, 4.8, 3.8)} fill={d.navyDeep} opacity="0.35" transform="translate(0 0.9)" />
              <path d={taper(WRAP, 4.8, 3.8)} fill={url('wrap')} />
              <path d="M56.6 57.4C55 58.6 52.6 59.1 50 59.2C47.4 59.2 45.2 58.9 43.2 58.6" {...round} stroke={d.navyLight} strokeWidth="0.8" opacity="0.8" />
              <g className="av-dream">
                <path d={taper(WRAP_TIP, 3.8, 2.8)} fill={d.navyDeep} opacity="0.35" transform="translate(0.4 0.9)" />
                <path d={taper(WRAP_TIP, 3.8, 2.8)} fill={url('wrap')} />
                <path d={taper(WRAP_TIP, 3.8, 2.8, 0.42)} fill={white} />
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
              <Tail c={SIDE_TAIL} w0={5.2} w1={2.9} url={url} tip={0.78} />
            </g>
            <g className="av-leg-bf">
              <g transform="translate(5.6 0)">
                <path d={HAUNCH} fill={far} />
                <path d={SHANK} fill={far} />
                <path d={BOOT} fill={d.farPaw} />
                <ellipse cx="19.7" cy="60.3" rx="3.1" ry="1.4" fill={d.farPaw} />
              </g>
            </g>
            <g className="av-leg-ff">
              <g transform="translate(-4.4 0)">
                <path d={FORELEG} fill={far} />
                <path d={MITTEN} fill={d.farPaw} />
                <ellipse cx="41.4" cy="60.3" rx="3.1" ry="1.4" fill={d.farPaw} />
              </g>
            </g>
            <path d={SIDE_BODY} fill={url('side')} />
            <path d={SIDE_BODY} fill="none" stroke={url('rim')} strokeWidth="1.8" clipPath={url('side-body')} />
            <path d="M16.4 48.4C20 50.4 24 49.6 27.4 49.6C31.4 49.6 36 51 40.6 50.8C43 50.6 44.8 49.8 46.2 48.4C45 50.4 43 51.6 40.4 51.8C35.2 52 30.6 50.8 26.6 50.6C22.8 50.4 19.6 51.6 16.8 50.6Z" fill={d.navyDeep} opacity="0.45" />
            <path d="M41.4 35.4C45.4 36.2 48.4 39.2 48.4 44C48.4 47.6 46.4 50.4 43 51.6C41.6 49.2 40.8 46 40.6 42.6C40.5 40 40.8 37.4 41.4 35.4Z" fill={white} />
            <g className="av-leg-bn">
              <path d={HAUNCH} fill={url('side')} />
              <path d="M24.2 38.8C26.6 41 26.8 45 24.6 48.6" {...round} stroke={d.navyDeep} strokeWidth="0.8" opacity="0.5" />
              <path d="M16 40.6C17 38.6 19 37.4 21.2 37.6" {...round} stroke={d.navyLight} strokeWidth="0.8" opacity="0.6" />
              <path d={SHANK} fill={leg} />
              <path d={BOOT} fill={white} />
              <ellipse cx="19.7" cy="60.3" rx="3.3" ry="1.5" fill={white} />
            </g>
            <g className="av-leg-fn">
              <path d={SHOULDER} fill={url('side')} />
              <path d="M37.2 39.6C38 37.6 39.8 36.6 41.8 36.8" {...round} stroke={d.navyLight} strokeWidth="0.8" opacity="0.6" />
              <path d="M44.2 40.4C44.6 43 44 45.4 43.2 47" {...round} stroke={d.navyDeep} strokeWidth="0.7" opacity="0.45" />
              <path d={FORELEG} fill={leg} />
              <path d={MITTEN} fill={white} />
              <ellipse cx="41.5" cy="60.3" rx="3.3" ry="1.5" fill={white} />
            </g>
            <g className="av-side-head">
              <g transform="translate(19.2 10.2) scale(0.8)">
                <DogHead uid={uid} k="s" url={url} turned />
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
  id: 'dog',
  name: 'Dog',
  about: 'Floppy ears',
  eyes: dogEyes,
  travel: { x: 1.3, y: 1 },
  dilate: { x: 0.22, y: 0.22 },
  pivot: [32, 34],
  Art: DogArt,
  lively: true,
  gait: 'quadruped',
  glow: true,
};
