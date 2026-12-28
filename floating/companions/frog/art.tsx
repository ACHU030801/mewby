import './life.css';
import { C, EyeClips, Eyes, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the whole frog: a bright green frog sitting up, golden eyes on top of its head, a throat that puffs ----------
   Painted rather than flat, like the whole panda: soft light from the upper left on glossy bright green skin with a
   sheen on its head, back and knees, a few soft darker spots, a pale tummy and a paler throat, big golden eyes up on
   their domes with two sparkles, a wide smile, rosy cheeks, darker green webbed feet with round pale toe pads, and a
   soft shadow under it. Its own gradients, so no av-fur.
   It sits facing us, its front legs straight down between its knees and its long hind legs folded at its sides, the
   webbed feet fanned out on the ground. It breathes (av-breath); now and then its tongue flicks out (fr-tongue) or its
   throat gulps (av-throat, in its life.css). Parts only its life shows start hidden: legs to stand and dance on (av-stance,
   av-step); a pale pad on the hand it waves (av-palm); an open grin (av-grin) and notes to hum (av-notes), its throat
   puffing round with each note; for a nap, eyes shut (av-shut), Zs (av-zzz), a bubble at its nostril (av-bubble) and
   its body lying flat on its tummy behind its head (av-nap), its hind leg folded and a webbed foot behind that twitches
   in a dream (av-dream), its hands under its chin (av-nap-front), while the sitting body (av-up) goes; and the cross
   face of a habit left waiting: its arms folded over its tummy (av-crossed, while av-arms go), its eyes cut flat under
   heavy slanted brows (av-glare, in place of av-eyes and the glow about them, av-calm), a frown (av-frown), and its
   throat puffed out big and pink (fr-throat-pink). The body above the legs is av-torso; the folded legs and feet are
   av-seat, and its left foot stamps (av-stomp).
   It gets about in hops (gait-hop, ../gaits/hop.css), seen side on: av-side, facing right, crouched, with its own head
   and face (av-side-head, wearing the face classes so its moods show side on), front legs (av-leg-front) and long hind
   legs (av-leg-back) whose shin and foot unfold at the knee in the air (av-leg-back-low), the foot unfolding again at
   the heel (fr-foot, in its life.css); the far legs are drawn behind it and darker. */

export const frogEyes: EyeSpec[] = [21.4, 42.6].map((cx) => ({
  cx,
  cy: 15,
  rx: 4.5,
  ry: 4.5,
  pupil: { rx: 2.75, ry: 1.8 },
  glint: { dx: 1.45, dy: -1.6, r: 1.05 },
  glint2: { dx: -1.4, dy: 1.5, r: 0.5 },
}));

// Side on, facing right: the one eye we see, up on its dome.
const sideEye: EyeSpec[] = [
  { cx: 46, cy: 31.6, rx: 3.4, ry: 3.4, pupil: { rx: 2.1, ry: 1.4 }, glint: { dx: 1.1, dy: -1.2, r: 0.85 }, glint2: { dx: -1.05, dy: 1.15, r: 0.4 } },
];

// The cross face: each eye cut flat under a lid slanting down to the middle, the pupil pressed up under it, a heavy
// brow along the top of its dome; side on, the same for its one eye.
export const GLARE = {
  eye: 'M17.17 13.26L25.75 15.96C25.22 17.93 23.44 19.3 21.4 19.3C18.28 19.3 16.1 16.19 17.17 13.26Z',
  brow: 'M15.4 11.2C18.8 11.3 23.2 12.8 27.4 15.6',
  crease: 'M30.2 17.6C30.8 17.1 31 16.4 30.9 15.7',
  sideEye: 'M42.8 30.44L49.28 32.48C48.88 33.97 47.54 35 46 35C43.64 35 41.99 32.66 42.8 30.44Z',
  sideBrow: 'M41.6 28.8C43.8 29 46.6 30 49.9 32.2',
};

export const FROG = {
  light: '#ffffff',
  skinLight: '#a6ef9b',
  skin: '#41bb6a',
  skinDeep: '#1c7044',
  farLight: '#2c8f55',
  farDeep: '#124a2c',
  footLight: '#3aa767',
  foot: C.jadeDeep,
  footDeep: '#12492b',
  web: '#3f9e68',
  padLight: '#e6fbd2',
  pad: '#9fdcae',
  bellyLight: '#f7fde3',
  belly: '#d6efb4',
  throatLight: '#f1fdee',
  throat: '#c3efcf',
  throatDeep: C.frogLight,
  sacDeep: '#6fc596',
  throatPink: '#ff9fb6',
  spot: '#17603a',
  line: '#155c37',
  irisLight: '#ffe6a3',
  irisDeep: '#c27812',
  blush: '#ff8c9e',
  mouth: '#5a1d34',
  tongue: '#ff7f9c',
  tongueLight: '#ffb3c5',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

type Pt = [number, number];
const n2 = (n: number) => String(+n.toFixed(2));

/** A fan of toes from a base point to their tips, with webbing between them (a closed path). */
function webPath(ax: number, ay: number, tips: Pt[], pull = 0.4) {
  let d = `M${n2(ax)} ${n2(ay)}L${n2(tips[0][0])} ${n2(tips[0][1])}`;
  for (let i = 1; i < tips.length; i++) {
    const mx = (tips[i - 1][0] + tips[i][0]) / 2;
    const my = (tips[i - 1][1] + tips[i][1]) / 2;
    d += `Q${n2(mx + (ax - mx) * pull)} ${n2(my + (ay - my) * pull)} ${n2(tips[i][0])} ${n2(tips[i][1])}`;
  }
  return `${d}Z`;
}

/** Toes from a base point out to each tip, as one stroked path. */
const toePath = (bx: number, by: number, tips: Pt[]) => tips.map(([x, y]) => `M${n2(bx)} ${n2(by)}L${n2(x)} ${n2(y)}`).join('');

/** A webbed hind foot from the front, flat on the ground: four long toes fanning out from the ankle (ax, ay) toward
    side s (-1 to the left, 1 to the right), webbing between them and a round pad on each tip. */
function WebFoot({ ax, ay, s, fill, web, pad }: { ax: number; ay: number; s: number; fill: string; web: string; pad: string }) {
  const tips: Pt[] = [
    [10.4, 1.5],
    [8.2, 3.2],
    [5, 3.8],
    [1.7, 3.6],
  ].map(([dx, dy]) => [ax + s * dx, ay + dy]);
  return (
    <>
      <path d={webPath(ax + s * 1.2, ay + 0.6, tips)} fill={web} opacity="0.9" />
      <path d={toePath(ax + s * 1.4, ay + 0.8, tips)} {...round} stroke={fill} strokeWidth="1.5" />
      <ellipse cx={n2(ax + s * 1.4)} cy={n2(ay + 1.1)} rx="3.3" ry="2.2" fill={fill} />
      {tips.map(([x, y], i) => (
        <circle key={i} cx={n2(x)} cy={n2(y - 0.25)} r="1.05" fill={pad} />
      ))}
    </>
  );
}

/** A front foot from the front, resting on the ground: four slim fingers spread from the wrist, a pad on each tip. */
function Hand({ wx, wy, s, fill, pad }: { wx: number; wy: number; s: number; fill: string; pad: string }) {
  const tips: Pt[] = [
    [-3.2, 2.9],
    [-1.1, 3.8],
    [1.3, 3.8],
    [3.2, 2.8],
  ].map(([dx, dy]) => [wx + s * dx, wy + dy]);
  return (
    <>
      <path d={toePath(wx, wy, tips)} {...round} stroke={fill} strokeWidth="1.3" />
      <ellipse cx={wx} cy={n2(wy + 0.9)} rx="2.3" ry="1.7" fill={fill} />
      {tips.map(([x, y], i) => (
        <circle key={i} cx={n2(x)} cy={n2(y - 0.2)} r="0.85" fill={pad} />
      ))}
    </>
  );
}

/** A soft darker spot on the skin. */
const Spot = ({ cx, cy, r, fill }: { cx: number; cy: number; r: number; fill: string }) => <circle cx={cx} cy={cy} r={r} fill={fill} />;

function FrogArt({ uid }: { uid: string }) {
  const p = FROG;
  const id = (name: string) => `${uid}-fr-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const skin = url('skin');
  const side = url('side');
  const limb = url('limb');
  const foot = url('foot');
  const far = url('far');
  const web = url('web');
  const pad = url('pad');
  const spot = url('spot');
  const sheen = { ...round, stroke: p.light, opacity: 0.55 } as const;
  return (
    <>
      <EyeClips uid={uid} eyes={frogEyes} />
      <EyeClips uid={`${uid}-side`} eyes={sideEye} />
      <defs>
        <radialGradient id={id('skin')} cx="0.35" cy="0.25" r="0.9">
          <stop offset="0" stopColor={p.skinLight} />
          <stop offset="0.5" stopColor={p.skin} />
          <stop offset="1" stopColor={p.skinDeep} />
        </radialGradient>
        {/* Side on, one light for the whole figure, so the head and the body it overlaps meet without a seam. */}
        <radialGradient id={id('side')} gradientUnits="userSpaceOnUse" cx="30" cy="36" r="30">
          <stop offset="0" stopColor={p.skinLight} />
          <stop offset="0.5" stopColor={p.skin} />
          <stop offset="1" stopColor={p.skinDeep} />
        </radialGradient>
        <linearGradient id={id('limb')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.skinLight} />
          <stop offset="0.45" stopColor={p.skin} />
          <stop offset="1" stopColor={p.skinDeep} />
        </linearGradient>
        <linearGradient id={id('foot')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.footLight} />
          <stop offset="0.6" stopColor={p.foot} />
          <stop offset="1" stopColor={p.footDeep} />
        </linearGradient>
        <linearGradient id={id('web')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.footLight} />
          <stop offset="1" stopColor={p.web} />
        </linearGradient>
        <linearGradient id={id('far')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.farLight} />
          <stop offset="1" stopColor={p.farDeep} />
        </linearGradient>
        <radialGradient id={id('pad')} cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor={p.padLight} />
          <stop offset="1" stopColor={p.pad} />
        </radialGradient>
        <radialGradient id={id('spot')}>
          <stop offset="0" stopColor={p.spot} stopOpacity="0.5" />
          <stop offset="0.6" stopColor={p.spot} stopOpacity="0.32" />
          <stop offset="1" stopColor={p.spot} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('belly')} cx="0.44" cy="0.4" r="0.66">
          <stop offset="0" stopColor={p.bellyLight} stopOpacity="0.98" />
          <stop offset="0.66" stopColor={p.belly} stopOpacity="0.9" />
          <stop offset="1" stopColor={p.belly} stopOpacity="0.1" />
        </radialGradient>
        <linearGradient id={id('jaw')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.throatLight} />
          <stop offset="0.6" stopColor={p.throat} />
          <stop offset="1" stopColor={p.throatDeep} />
        </linearGradient>
        {/* The throat sac: only its lower half shows below the chin when it swells, so its light sits low. */}
        <radialGradient id={id('sac')} cx="0.4" cy="0.6" r="0.62">
          <stop offset="0" stopColor={p.throatLight} />
          <stop offset="0.55" stopColor={p.throat} />
          <stop offset="1" stopColor={p.sacDeep} />
        </radialGradient>
        <radialGradient id={id('throat-pink')} cx="0.45" cy="0.4" r="0.7">
          <stop offset="0" stopColor={p.throatPink} stopOpacity="0.85" />
          <stop offset="1" stopColor={p.throatPink} stopOpacity="0.35" />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.irisLight} />
          <stop offset="0.5" stopColor={C.marigold} />
          <stop offset="1" stopColor={p.irisDeep} />
        </radialGradient>
        {/* A warm glow about each eye, as if lit from within. */}
        <radialGradient id={id('glow')}>
          <stop offset="0.78" stopColor="#ffe08a" stopOpacity="0" />
          <stop offset="0.84" stopColor="#ffe08a" stopOpacity="0.6" />
          <stop offset="1" stopColor="#ffe08a" stopOpacity="0" />
        </radialGradient>
        {/* A soft shade in the socket about each eye, so it sits down in its dome. */}
        <radialGradient id={id('socket')}>
          <stop offset="0.7" stopColor={p.skinDeep} stopOpacity="0" />
          <stop offset="0.84" stopColor={p.skinDeep} stopOpacity="0.5" />
          <stop offset="1" stopColor={p.skinDeep} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={p.blush} />
          <stop offset="1" stopColor={p.blush} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('tongue')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.tongueLight} />
          <stop offset="1" stopColor={p.tongue} />
        </linearGradient>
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
        <clipPath id={id('nap-body')}>
          <path d={NAP_BODY} />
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
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="18" ry="2.2" fill={url('shadow')} />
      <g className="av-body">
        {/* Up on its long hind legs, to dance: knees bent out, webbed feet fanned on the ground. */}
        <g className="av-stance" opacity="0">
          {[0, 1].map((i) => {
            const s = i ? 1 : -1;
            const x = (v: number) => n2(32 + s * (32 - v));
            return (
              <g className={`av-step av-step-${i ? 'right' : 'left'}`} key={i}>
                <path d={`M${x(25.6)} 47.4C${x(20.6)} 49.4 ${x(17.4)} 52.8 ${x(19)} 55.8C${x(19.7)} 57.2 ${x(20.6)} 58.2 ${x(21.4)} 59`} {...round} stroke={limb} strokeWidth="4.6" />
                <path d={`M${x(22.6)} 49.4C${x(20.2)} 50.8 ${x(18.8)} 52.6 ${x(19)} 54.4`} {...sheen} strokeWidth="0.7" opacity="0.4" />
                <WebFoot ax={+x(21.6)} ay={58.4} s={s} fill={foot} web={web} pad={pad} />
              </g>
            );
          })}
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              <path d={BODY} fill={skin} />
              <path d={TUMMY} fill={url('belly')} />
              <g className="av-seat">
                {/* Its long hind legs folded at its sides, knees up, and its webbed feet fanned out on the ground. */}
                {[0, 1].map((i) => (
                  <g key={i}>
                    <path d={i ? mirror(THIGH) : THIGH} fill={skin} />
                    <path d={i ? mirror(THIGH_FOLD) : THIGH_FOLD} {...round} stroke={p.skinDeep} strokeWidth="0.75" opacity="0.55" />
                    <path d={i ? mirror(THIGH_SHEEN) : THIGH_SHEEN} {...sheen} strokeWidth="0.9" />
                    <Spot cx={i ? 45.4 : 18.6} cy={49} r={1.7} fill={spot} />
                    <Spot cx={i ? 50 : 14} cy={53.2} r={1.2} fill={spot} />
                  </g>
                ))}
                <g className="av-stomp">
                  <WebFoot ax={14.6} ay={58} s={-1} fill={foot} web={web} pad={pad} />
                </g>
                <WebFoot ax={49.4} ay={58} s={1} fill={foot} web={web} pad={pad} />
              </g>
              <g className="av-arms">
                <g className="av-arm-left">
                  <path d={ARM} fill={limb} />
                  <path d="M22.5 40.4L22.8 51.4" {...sheen} strokeWidth="0.7" opacity="0.4" />
                  <Hand wx={24.6} wy={57.6} s={1} fill={foot} pad={pad} />
                  <g className="av-palm" opacity="0">
                    <ellipse cx="24.6" cy="58.9" rx="1.7" ry="1.2" fill={pad} />
                  </g>
                </g>
                <g className="av-arm-right">
                  <path d={mirror(ARM)} fill={limb} />
                  <Hand wx={39.4} wy={57.6} s={-1} fill={foot} pad={pad} />
                </g>
              </g>
              {/* Cross: its arms folded over its tummy, the right one on top. */}
              <g className="av-crossed" opacity="0">
                <path d={UPPER_ARM} fill={limb} />
                <path d={mirror(UPPER_ARM)} fill={limb} />
                {/* The left forearm behind, its fingers peeking out past the right elbow; the right one on top. */}
                <path d={FOREARM} fill={limb} />
                <path d="M41.4 46.2l1.9-.9M41.8 47.8l2.1-.2" {...round} stroke={foot} strokeWidth="1.1" />
                <circle cx="43.5" cy="45.2" r="0.8" fill={pad} />
                <circle cx="44.1" cy="47.6" r="0.8" fill={pad} />
                <path d={mirror(FOREARM)} fill={limb} />
                <path d="M26 49.4C28.6 48.2 32 47.6 36.4 47.6" {...sheen} strokeWidth="0.6" opacity="0.4" />
                <path d="M22.6 46.2l-1.9-.9M22.2 47.8l-2.1-.2" {...round} stroke={foot} strokeWidth="1.1" />
                <circle cx="20.5" cy="45.2" r="0.8" fill={pad} />
                <circle cx="19.9" cy="47.6" r="0.8" fill={pad} />
              </g>
            </g>
            {/* Napping, flat on its tummy: its body lying behind its head, its hind leg folded at its side and a webbed
                foot out behind, soft spots on its back. */}
            <g className="av-nap" opacity="0">
              <path d={NAP_BODY} fill={skin} />
              <g clipPath={url('nap-body')}>
                <ellipse cx="34" cy="62" rx="18" ry="3.8" fill={url('belly')} />
              </g>
              <path d="M31.6 47.8C36.4 44.4 42.6 42.6 48.4 43.2" {...sheen} strokeWidth="1" />
              <Spot cx={40.6} cy={46.6} r={2} fill={spot} />
              <Spot cx={47.6} cy={44.8} r={1.5} fill={spot} />
              <Spot cx={33.6} cy={50.6} r={1.4} fill={spot} />
              <g className="av-dream">
                <path d={webPath(55.6, 59.2, NAP_TOES)} fill={web} opacity="0.9" />
                <path d={toePath(55.4, 59.4, NAP_TOES)} {...round} stroke={foot} strokeWidth="1.4" />
                {NAP_TOES.map(([x, y], i) => (
                  <circle key={i} cx={x} cy={y} r="1" fill={pad} />
                ))}
              </g>
              <path d={NAP_THIGH} fill={skin} />
              <path d="M43.6 58.6C46.8 60 51.2 60.2 54.6 59.2" {...round} stroke={p.skinDeep} strokeWidth="0.7" opacity="0.55" />
              <path d="M44.6 50.6C46.4 48.8 49 48.2 51.4 48.6" {...sheen} strokeWidth="0.85" />
              <Spot cx={52} cy={52.6} r={1.4} fill={spot} />
            </g>
            <g className="av-head">
              <path d={HEAD} fill={skin} />
              <path d={`${DOME_SHEEN}${mirror(DOME_SHEEN)}`} {...sheen} strokeWidth="0.9" opacity="0.6" />
              <ellipse cx="16.4" cy="21" rx="3" ry="1.3" transform="rotate(-38 16.4 21)" fill={p.light} opacity="0.32" />
              <Spot cx={32} cy={16.2} r={1.6} fill={spot} />
              <Spot cx={12.6} cy={21.4} r={1.1} fill={spot} />
              <Spot cx={51.6} cy={20.8} r={1.3} fill={spot} />
              <g className="av-face">
                {frogEyes.map((e) => (
                  <circle key={e.cx} cx={e.cx} cy={e.cy + 0.3} r="5.4" fill={url('socket')} />
                ))}
                <g className="av-calm">
                  {frogEyes.map((e) => (
                    <circle key={e.cx} cx={e.cx} cy={e.cy} r="5.3" fill={url('glow')} />
                  ))}
                </g>
                <Eyes uid={uid} eyes={frogEyes} iris={url('iris')} />
                <path className="av-happy" d="M17.4 16.4Q21.4 11.4 25.4 16.4M38.6 16.4Q42.6 11.4 46.6 16.4" {...round} stroke={C.marigold} strokeWidth="1.8" />
                <path className="av-shut" opacity="0" d="M17.2 15Q21.4 18.8 25.6 15M38.4 15Q42.6 18.8 46.8 15" {...round} stroke={p.line} strokeWidth="1.4" />
                <g className="av-glare" opacity="0">
                  {[21.4, 42.6].map((cx, i) => (
                    <g className="av-eye" key={i}>
                      <path d={i ? mirror(GLARE.eye) : GLARE.eye} fill={url('iris')} />
                      <g clipPath={url(`glare-${i}`)}>
                        <g className={i ? 'av-look-right' : 'av-look-left'}>
                          <ellipse cx={cx + (i ? -0.6 : 0.6)} cy="16.4" rx="2.5" ry="1.7" fill={C.ink} />
                        </g>
                      </g>
                      <circle cx={cx + (i ? -1.6 : 1.6)} cy="17.6" r="0.5" fill={p.light} />
                    </g>
                  ))}
                  <path d={`${GLARE.brow}${mirror(GLARE.brow)}`} {...round} stroke={p.line} strokeWidth="2.3" />
                  <path d={`${GLARE.crease}${mirror(GLARE.crease)}`} {...round} stroke={p.skinDeep} strokeWidth="0.6" />
                </g>
                <g className="av-blush">
                  <ellipse cx="14.6" cy="23.4" rx="2.9" ry="1.8" fill={url('blush')} opacity="0.6" />
                  <ellipse cx="49.4" cy="23.4" rx="2.9" ry="1.8" fill={url('blush')} opacity="0.6" />
                </g>
                <ellipse cx="29.4" cy="21.4" rx="0.62" ry="0.42" fill={p.line} />
                <ellipse cx="34.6" cy="21.4" rx="0.62" ry="0.42" fill={p.line} />
                {/* Its pale throat: the whole jaw under its wide mouth, and tucked behind it the sac that swells out round
                    below its chin to hum, gulps now and then, and puffs up big and pink when it is cross. */}
                <g className="av-throat">
                  <ellipse cx="32" cy="32.7" rx="6.6" ry="2.45" fill={p.skinDeep} opacity="0.35" />
                  <ellipse cx="32" cy="32.4" rx="6.4" ry="2.4" fill={url('sac')} />
                  <ellipse className="fr-throat-pink" cx="32" cy="32.4" rx="6.4" ry="2.4" fill={url('throat-pink')} opacity="0" />
                  <path d="M28.4 33.5Q29.4 33 30.6 32.9" {...round} stroke={p.light} strokeWidth="0.45" opacity="0.8" />
                </g>
                <path d={JAW} fill={url('jaw')} />
                <path className="fr-throat-pink" d={JAW} fill={url('throat-pink')} opacity="0" />
                <g className="av-smile">
                  <path d="M14.6 25.4C17.6 28.6 24 30.4 32 30.4S46.4 28.6 49.4 25.4" {...round} stroke={p.line} strokeWidth="1.15" />
                  <path d="M14.6 25.4C14.1 24.9 14 24.2 14.3 23.6M49.4 25.4C49.9 24.9 50 24.2 49.7 23.6" {...round} stroke={p.line} strokeWidth="0.9" />
                </g>
                <g className="av-grin" opacity="0">
                  <path d="M15.4 25.4C19.4 28.2 25 29.4 32 29.4S44.6 28.2 48.6 25.4C47.8 30.6 41 34.2 32 34.2S16.2 30.6 15.4 25.4Z" fill={p.mouth} />
                  <path d="M25.6 32.6C27.6 31 29.8 30.6 32 30.6S36.4 31 38.4 32.6C36.4 33.6 34.2 34 32 34S27.6 33.6 25.6 32.6Z" fill={url('tongue')} />
                </g>
                <path className="av-frown" opacity="0" d="M18.6 29.6C22.2 27.4 27 26.8 32 26.8S41.8 27.4 45.4 29.6" {...round} stroke={p.line} strokeWidth="1.2" />
                {/* Now and then its tongue flicks out, off to the side. */}
                <g className="fr-tongue fr-tongue-front" opacity="0">
                  <path d="M27.4 29.8C22.6 31.4 15.6 33.6 8.2 33.4" {...round} stroke={url('tongue')} strokeWidth="1.9" />
                  <circle cx="7.4" cy="33.2" r="1.9" fill={p.tongue} />
                  <circle cx="6.9" cy="32.6" r="0.6" fill={p.light} opacity="0.7" />
                </g>
                {/* Napping: a little bubble from its nostril, growing as it breathes out. */}
                <g className="av-bubble" opacity="0">
                  <circle cx="37.8" cy="22.6" r="2.6" fill={url('bubble')} stroke={p.bubbleRim} strokeWidth="0.4" />
                  <path d="M36.5 21.4Q37 20.6 37.9 20.5" {...round} stroke={p.light} strokeWidth="0.55" />
                </g>
              </g>
            </g>
            {/* Napping: its hands on the ground under its chin. */}
            <g className="av-nap-front" opacity="0">
              <Hand wx={17} wy={57.4} s={1} fill={foot} pad={pad} />
              <Hand wx={30.6} wy={57.6} s={-1} fill={foot} pad={pad} />
            </g>
            <g className="av-zzz" opacity="0">
              <path d="M40 27.4h2.4l-2.4 2.8h2.4" {...round} stroke={C.steel} strokeWidth="1.5" />
              <path d="M44 21.8h3l-3 3.4h3" {...round} stroke={C.steel} strokeWidth="1.7" />
              <path d="M48.4 15.4h3.6l-3.6 4h3.6" {...round} stroke={C.steel} strokeWidth="1.9" />
            </g>
            <g className="av-notes" opacity="0">
              <g>
                <ellipse cx="53.6" cy="13.4" rx="1.5" ry="1.1" transform="rotate(-22 53.6 13.4)" fill={C.marigold} />
                <path d="M54.9 12.9V7.8q1.7.5 2.3 2.3" {...round} stroke={C.marigold} strokeWidth="0.9" />
              </g>
              <g>
                <ellipse cx="58.6" cy="7.6" rx="1.3" ry="0.95" transform="rotate(-22 58.6 7.6)" fill={C.marigold} />
                <path d="M59.7 7.2V2.8q1.5.4 2 2" {...round} stroke={C.marigold} strokeWidth="0.8" />
              </g>
            </g>
          </g>
        </g>
        {/* Side on, facing right, crouched to hop (../gaits/hop.css): the far legs behind and darker. */}
        <g className="av-side" opacity="0">
          <g transform="translate(2.6 -0.6)">
            <g className="av-leg-back av-far">
              <g className="av-leg-back-low">
                <path d={SIDE_SHIN} fill={far} />
                <g className="fr-foot">
                  <SideFoot fill={far} web={far} pad={far} />
                </g>
              </g>
              <path d={SIDE_THIGH} fill={far} />
            </g>
          </g>
          <g transform="translate(-2.4 -0.4)">
            <g className="av-leg-front av-far">
              <path d={SIDE_ARM} fill={far} />
              <SideHand fill={far} pad={far} />
            </g>
          </g>
          <path d={SIDE_BODY} fill={side} />
          <g clipPath={url('side-body')}>
            <ellipse cx="31" cy="61.4" rx="12" ry="4.8" fill={url('belly')} />
          </g>
          <path d="M16.4 44.4C19.2 41.8 23.6 40.4 28 39.8" {...sheen} strokeWidth="1.1" />
          <Spot cx={23} cy={42.4} r={2} fill={spot} />
          <Spot cx={30.4} cy={40.2} r={1.5} fill={spot} />
          <g className="av-leg-back">
            <g className="av-leg-back-low">
              <path d={SIDE_SHIN} fill={limb} />
              <g className="fr-foot">
                <SideFoot fill={foot} web={web} pad={pad} />
              </g>
            </g>
            <path d={SIDE_THIGH} fill={side} />
            <path d="M15.4 49C16.4 47.4 18.2 46.6 20.2 46.8" {...sheen} strokeWidth="0.9" />
            <path d="M17.4 55.8C20.6 56.6 24.6 56.6 28 55.8" {...round} stroke={p.skinDeep} strokeWidth="0.7" opacity="0.5" />
            <Spot cx={21.2} cy={50} r={1.7} fill={spot} />
            <Spot cx={26.2} cy={52.6} r={1.1} fill={spot} />
          </g>
          <g className="av-side-head">
            <path d={SIDE_HEAD} fill={side} />
            <path d="M34.4 37.4C36.2 36 38.2 35 40 34.6M42.4 29.8C43.4 28.4 44.8 27.8 46.4 27.9" {...sheen} strokeWidth="0.9" />
            <Spot cx={37.2} cy={38.6} r={1.2} fill={spot} />
            <circle cx={sideEye[0].cx} cy={sideEye[0].cy + 0.3} r="4.1" fill={url('socket')} />
            <g className="av-calm">
              <circle cx={sideEye[0].cx} cy={sideEye[0].cy} r="4.1" fill={url('glow')} />
            </g>
            <Eyes uid={`${uid}-side`} eyes={sideEye} iris={url('iris')} />
            <path className="av-happy" d="M42.6 32.6Q46 28.6 49.4 32.6" {...round} stroke={C.marigold} strokeWidth="1.6" />
            <path className="av-shut" opacity="0" d="M42.6 31.6Q46 34.6 49.4 31.6" {...round} stroke={p.line} strokeWidth="1.3" />
            <g className="av-glare" opacity="0">
              <g className="av-eye">
                <path d={GLARE.sideEye} fill={url('iris')} />
                <g clipPath={url('glare-side')}>
                  <g className="av-look-left">
                    <ellipse cx="46.6" cy="32.8" rx="2" ry="1.4" fill={C.ink} />
                  </g>
                </g>
              </g>
              <path d={GLARE.sideBrow} {...round} stroke={p.line} strokeWidth="2.1" />
            </g>
            <g className="av-blush">
              <ellipse cx="46.4" cy="38.2" rx="2.4" ry="1.5" fill={url('blush')} opacity="0.6" />
            </g>
            <ellipse cx="52.6" cy="35.4" rx="0.55" ry="0.38" fill={p.line} />
            <g className="av-throat">
              <ellipse cx="47.4" cy="44.6" rx="3.9" ry="1.65" fill={p.skinDeep} opacity="0.35" />
              <ellipse cx="47.4" cy="44.4" rx="3.8" ry="1.6" fill={url('sac')} />
              <ellipse className="fr-throat-pink" cx="47.4" cy="44.4" rx="3.8" ry="1.6" fill={url('throat-pink')} opacity="0" />
              <path d="M45.6 45.1Q46.2 44.8 46.9 44.7" {...round} stroke={p.light} strokeWidth="0.4" opacity="0.8" />
            </g>
            <path d={SIDE_JAW} fill={url('jaw')} />
            <path className="fr-throat-pink" d={SIDE_JAW} fill={url('throat-pink')} opacity="0" />
            <path className="av-smile" d="M55.2 40.4C52.2 41.8 47.6 42 43.4 40.8C42.6 40.6 42 40 41.8 39.2" {...round} stroke={p.line} strokeWidth="1" />
            <g className="av-grin" opacity="0">
              <path d="M55.2 40C51.8 41 47.2 41 43 40C44 43.4 47 45.4 50.2 45.2C53 45 54.8 42.8 55.2 40Z" fill={p.mouth} />
              <path d="M46.6 43.6C48 42.6 50 42.4 51.8 43C51 44.4 49.8 44.9 48.6 44.9C47.8 44.9 47.1 44.4 46.6 43.6Z" fill={url('tongue')} />
            </g>
            <path className="av-frown" opacity="0" d="M55.2 41C52 41.4 47.6 41.4 44.2 41.4C43.2 41.6 42.6 42.4 42.4 43.2" {...round} stroke={p.line} strokeWidth="1" />
            <g className="fr-tongue fr-tongue-side" opacity="0">
              <path d="M54.6 40.6C57.6 40.4 60.6 39.6 63 38" {...round} stroke={url('tongue')} strokeWidth="1.6" />
              <circle cx="63.4" cy="37.8" r="1.6" fill={p.tongue} />
            </g>
          </g>
          <g className="av-leg-front">
            <path d={SIDE_ARM} fill={limb} />
            <SideHand fill={foot} pad={pad} />
          </g>
          <g className="av-zzz" opacity="0">
            <path d="M47.4 22h2.4l-2.4 2.8h2.4" {...round} stroke={C.steel} strokeWidth="1.5" />
            <path d="M51 16.6h3l-3 3.4h3" {...round} stroke={C.steel} strokeWidth="1.7" />
            <path d="M54.8 10.4h3.6l-3.6 4h3.6" {...round} stroke={C.steel} strokeWidth="1.9" />
          </g>
        </g>
      </g>
    </>
  );
}

/** Side on: the long hind foot from the heel forward along the ground, its webbed toes spread at the front. */
function SideFoot({ fill, web, pad }: { fill: string; web: string; pad: string }) {
  return (
    <>
      <path d={webPath(25.6, 60.4, SIDE_TOES, 0.35)} fill={web} opacity="0.9" />
      <path d={toePath(25.8, 60.6, SIDE_TOES)} {...round} stroke={fill} strokeWidth="1.2" />
      <path d={SIDE_FOOT} fill={fill} />
      {SIDE_TOES.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="0.85" fill={pad} />
      ))}
    </>
  );
}

/** Side on: the front foot, its slim fingers pointing ahead. */
function SideHand({ fill, pad }: { fill: string; pad: string }) {
  return (
    <>
      <path d={toePath(41, 60.4, SIDE_FINGERS)} {...round} stroke={fill} strokeWidth="1.15" />
      <ellipse cx="41.2" cy="60.4" rx="2.1" ry="1.3" fill={fill} />
      {SIDE_FINGERS.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="0.75" fill={pad} />
      ))}
    </>
  );
}

// From the front: the head, broad and flat, its eyes up on two domes; the round body; a folded hind leg (knee up)
// with its shin tucked under; a front leg from shoulder to wrist; a shine on each dome.
const HEAD =
  'M21.4 7.8C25.4 7.8 28.4 10.4 29 13.8C30 13.4 31 13.3 32 13.3S34 13.4 35 13.8C35.6 10.4 38.6 7.8 42.6 7.8C47 7.8 50.2 11 50.2 15.2C53 17.8 54.4 21.4 54 25.4C53.4 31.4 44.6 35.6 32 35.6S10.6 31.4 10 25.4C9.6 21.4 11 17.8 13.8 15.2C13.8 11 17 7.8 21.4 7.8Z';
const JAW = 'M14.6 25.4C17.6 28.6 24 30.4 32 30.4S46.4 28.6 49.4 25.4C48.6 31 41.6 35.2 32 35.2S15.4 31 14.6 25.4Z';
const DOME_SHEEN = 'M15.8 11.8C16.6 10 18.4 8.9 20.4 8.8';
const TUMMY = 'M26.6 35.2C28.6 34.4 35.4 34.4 37.4 35.2C40.6 38.6 42.2 43.8 42.2 49.4C42.2 55.8 37.8 60.2 32 60.2S21.8 55.8 21.8 49.4C21.8 43.8 23.4 38.6 26.6 35.2Z';
const BODY = 'M32 31.4C23.4 31.4 18 39.4 18 48.4C18 56 23.4 60.8 32 60.8S46 56 46 48.4C46 39.4 40.6 31.4 32 31.4Z';
const THIGH = 'M9.6 51.4C9 45.4 12.6 41.4 17.4 41.6C22 41.8 24.6 46.2 24 51.4C23.4 56.4 20 59.8 15.6 59.6C12 59.4 10 55.8 9.6 51.4Z';
const THIGH_FOLD = 'M10.8 54.4C12.6 57.2 16.2 58.4 19.8 57.4';
const THIGH_SHEEN = 'M12.2 46.6C13.2 44.4 15.4 43.2 17.6 43.4';
const ARM = 'M21.2 38.8C21.2 36.4 26 36.2 26.2 38.8L25.9 57.2C25.9 58.6 23.3 58.6 23.3 57.2Z';
const UPPER_ARM = 'M21.2 38.8C21.2 36.4 26 36.2 26.2 38.8L24.6 49.4C24.2 51.4 20.4 51.2 20.4 49.2Z';
const FOREARM = 'M22.2 51.6C20.4 51.2 20 48.6 21.8 48.2C28 46.8 35.2 45.8 41.2 45.4C43.2 45.3 43.6 48.2 41.6 48.6C35.6 49.6 28.4 50.8 22.2 51.6Z';
// Napping: its body flat on its tummy, its hind leg folded at its side, the webbed toes of a foot out behind.
const NAP_BODY = 'M17.6 60.8H52.4C56.6 60.8 59.6 57.8 59.4 53.6C59.2 47.4 54.6 42.4 47.6 41.6C41 40.8 33.6 42.4 28.2 45.8C22.8 49.2 18.8 53.4 17.8 57C17.4 58.8 17.2 60.8 17.6 60.8Z';
const NAP_THIGH = 'M41.6 55.4C41.2 50.6 45.2 47.4 50.2 47.8C55 48.2 58.2 51.8 57.8 56C57.4 59.4 54.4 61 50.4 60.8C45.4 60.6 41.8 59 41.6 55.4Z';
const NAP_TOES: Pt[] = [
  [61.8, 56.4],
  [63, 58.6],
  [62.8, 60.8],
];
// Side on: its body, rump at the left, back rising to the head; the head, flat on top with its eye up on a dome and a
// long mouth to the round snout; the haunch (thigh) from the hip to the knee, the shin folded back under it to the
// heel, and the long foot forward along the ground; a front leg straight down.
const SIDE_BODY =
  'M10.6 52.4C10.6 45.6 15.8 41 22.4 39.6C28 38.4 33.4 37.2 38.4 36.2C41.6 35.6 44.4 38 44.4 41.6C44.4 45 42.4 48.4 40.6 51.6C39 54.8 38.2 57.6 35.2 59.2C32.6 60.6 29 60.8 25 60.8H17.4C13.4 60.8 10.6 57.4 10.6 52.4Z';
const SIDE_HEAD =
  'M31.4 38.6C34 36 37.4 34.2 40.4 33.4C40.6 29.6 43.4 27 46.6 27.2C49.6 27.4 51.4 29.8 51.2 32.8C53.6 34.2 55.2 36.6 55.4 39.4C55.6 42.2 53.6 44.4 50.6 45.2C47.2 46.2 43 46.6 39.8 47C36.4 47.4 33 46 31.8 43.2C31.2 41.8 31 40 31.4 38.6Z';
const SIDE_JAW = 'M55.2 40.4C52.2 41.8 47.6 42 43.4 40.8C42 42.4 41.6 44.6 42 46.4C44.8 46.2 47.8 45.8 50.6 45C53.4 44.2 55.2 42.6 55.2 40.4Z';
// The haunch is round about the hip (19, 51.4), so it stays put as the thigh swings back; the knee is at (28.6, 54.4)
// and the heel at (19.4, 59).
const SIDE_THIGH = 'M19 46C22.6 46 26.8 49 29.6 51.6C31.4 53.2 30.8 56.4 28.4 56.8C25.4 57.2 22.2 56.8 19 56.8C16 56.8 13.6 54.4 13.6 51.4C13.6 48.4 16 46 19 46Z';
const SIDE_SHIN = 'M27.7 52.6C29.6 52 31 53.6 30.4 55.2C30.2 55.8 29.9 56.1 29.5 56.2L20 60.2C18.8 60.6 17.8 59.6 18.2 58.6C18.3 58.2 18.5 58 18.8 57.8Z';
const SIDE_FOOT = 'M17.6 59.6C17.4 57.8 19.4 57.2 21 57.8C23 58.6 25 59.4 26.6 59.8C27.6 60.1 27.8 61.6 26.4 61.6H19C18.2 61.6 17.7 60.8 17.6 59.6Z';
const SIDE_TOES: Pt[] = [
  [30.6, 60.4],
  [29.8, 61.4],
  [28.1, 61.9],
];
const SIDE_ARM = 'M37.6 47.6C37.6 45.4 41.6 45.2 41.8 47.6L41.4 58.8C41.4 60 39.2 60 39.2 58.8Z';
const SIDE_FINGERS: Pt[] = [
  [45.2, 60.8],
  [44.2, 61.6],
  [42.4, 61.9],
];

export const companion: Avatar = {
  id: 'frog',
  name: 'Frog',
  about: 'Puffy throat',
  eyes: frogEyes,
  travel: { x: 1.5, y: 1.6 },
  dilate: { x: 0.15, y: 0.6 },
  pivot: [32, 34],
  Art: FrogArt,
  lively: true,
  gait: 'hop',
  glow: true,
};
