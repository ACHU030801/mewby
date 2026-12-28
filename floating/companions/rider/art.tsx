import './life.css';
import { C, EyeClips, Eyes, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the rider: a man standing whole in his riding gear, drawn from a photo the user gave ----------
   Warm brown skin, short black hair with a coiled texture running down into his sideburns, thick brows, a full black
   beard with a moustache, and warm amber-brown eyes that glow with two sparkles. A black leather motorcycle jacket with
   wide lapels and silver studs, an asymmetric silver zip, the silver reflective chevrons on its chest, reflective bands
   and zips at the cuffs and a belted hem with its buckle; bare hands, dark indigo jeans, and black riding boots with a
   buckled strap. Painted, like the whole panda: light from the upper left on the skin, the leather's sheen and the
   denim, a darker edge away from it, a faint cool rim on the hair and beard so they keep their shape on a dark desktop,
   rosy cheeks, and a soft shadow under him. Its own gradients, so no av-fur.
   He rests standing, so his legs (av-stance, each av-step swinging from its hip) always show; he breathes
   (av-breath) all the time. Each arm (av-arm-left, av-arm-right) bends at the elbow (rd-forearm), so a wave lifts the
   hand beside his head with its palm out (av-palm), a jump punches a fist up (rd-fist), and waking he stretches both
   arms up with a yawn (rd-yawn). Parts only that life shows start hidden: for a nap, he sits down on the ground with
   his boots out in front, soles to us, and his hands in his lap (av-nap, while the standing body, av-up, and his legs
   go), his head lolling onto his shoulder with eyes shut (av-shut), Zs (av-zzz), a bubble at his nose (av-bubble) and a
   boot that twitches in a dream (av-dream); an open grin (av-grin), notes to hum (av-notes), and the cross face and
   folded arms of a habit left waiting: arms folded over his chest, one hand gripping each arm (av-crossed, while his
   arms, av-arms, go), heavy brows slanting down to the nose over eyes cut flat beneath, with creases between them
   (av-glare, in place of his brows and eyes, av-calm and av-eyes), a frown (av-frown), his left boot stamping
   (av-stomp) and a huff of steam from his nose (rd-huff). */

const RIDER = {
  skin: '#a26a45',
  skinLight: '#c88d60',
  skinShade: '#7c4a2b',
  palm: '#d29d77',
  palmDeep: '#b27852',
  hair: '#141317',
  hairLight: '#45404a',
  beard: '#1b1819',
  beardLight: '#3d3739',
  lip: '#a85d4a',
  mouth: '#3b1714',
  tongue: '#d76a5c',
  teeth: '#fbf6f0',
  irisLight: '#f6c27a',
  iris: '#b06a2e',
  irisDeep: '#4f2810',
  jacketLight: '#5c616b',
  jacket: '#25272c',
  jacketDeep: '#0e0f12',
  silver: '#e3e7ec',
  silverDeep: '#9aa2ad',
  jeansLight: '#526a9a',
  jeans: '#2e3e66',
  jeansDeep: '#19223d',
  crotch: '#1f2946',
  stitch: '#c99a5b',
  bootLight: '#57524f',
  boot: '#201d1e',
  bootDeep: '#0a0909',
  sole: '#3a3536',
  soleDeep: '#151314',
  tread: '#6d6566',
  napSole: '#4a4446',
  blush: '#e0705a',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
  puff: '#f7f9fc',
  rim: '#a4aecb',
};

const riderEyes: EyeSpec[] = [27, 37].map((cx) => ({
  cx,
  cy: 18.9,
  rx: 2.4,
  ry: 2.8,
  pupil: { rx: 1.35, ry: 1.6 },
  glint: { dx: 0.8, dy: -1, r: 0.78 },
  glint2: { dx: -0.8, dy: 1, r: 0.38 },
}));

// His left side as we see it; the right is the mirror (kit's mirror flips x about the middle).
const P = {
  thigh: 'M23.8 39.4L32.2 39.4C32.1 43.6 31.6 48.4 30.7 53.6L24.3 53.6C24.1 48.6 23.9 44 23.8 39.4Z',
  shin: 'M24.3 51.6L30.7 51.6L30.5 55.6L24.5 55.6Z',
  boot: 'M24.1 55C24.1 54.6 24.4 54.3 24.9 54.3L30 54.3C30.5 54.3 30.8 54.6 30.8 55L30.7 58.3C31.6 58.7 31.9 59.5 31.7 60.4L31.5 61.4L23.3 61.4L23.1 60.4C22.9 59.5 23.2 58.7 24.1 58.3Z',
  sole: 'M23.1 60.5L31.7 60.5L31.6 61.6C31.6 61.9 31.4 62 31.1 62L23.7 62C23.4 62 23.2 61.9 23.2 61.6Z',
  strap: 'M24.12 56.6L30.77 56.6L30.75 57.5L24.14 57.5Z',
  bootRim: 'M24.4 54.8Q27.45 54.3 30.5 54.8',
  bootSheen: 'M25 55.6L25.1 58',
  seam: 'M24.6 46.8L25 53.4',
  upper: 'M20.3 34.6C20.3 32.9 21.6 31.8 23.2 31.8C24.8 31.8 26.1 33 26.1 34.6L24.6 41.2C24.4 42.6 23.3 43.6 21.9 43.6C20.4 43.6 19.2 42.5 19.3 41Z',
  fore: 'M19.3 41C19.3 39.5 20.5 38.4 21.9 38.4C23.4 38.4 24.6 39.6 24.5 41.2L24.1 46C24.1 46.6 23.6 47 23 47L20.4 47C19.8 47 19.3 46.6 19.3 46Z',
  cuff: 'M19.3 44.8L24.2 44.8L24.1 46C24.1 46.6 23.6 47 23 47L20.4 47C19.8 47 19.3 46.6 19.3 46Z',
  stripe: 'M19.5 44.1L24.2 44.1',
  cuffZip: 'M23.3 45L23.5 46.6',
  sleeveSheen: 'M21.1 34.2C20.7 36.6 20.3 39 20.2 40.8M20.3 41.9L20.2 43.5',
  hand: 'M19.9 46.6L23.5 46.6C24 47.6 24 49 23.3 49.9C22.5 50.8 20.9 50.8 20.1 49.9C19.4 49 19.4 47.6 19.9 46.6Z',
  thumb: 'M23.4 47.2C24.4 47.6 24.6 48.6 24 49.2',
  knuckles: 'M20.4 49.4Q21.7 50 23 49.4',
  palm: 'M19.8 46.5L23.6 46.5C23.9 47.5 23.9 48.6 23.5 49.5L19.9 49.5C19.6 48.6 19.6 47.5 19.8 46.5Z',
  fingers: 'M20.3 49.2L20.1 51.3M21.3 49.4L21.3 51.9M22.3 49.4L22.4 51.8M23.2 49.2L23.5 51',
  palmThumb: 'M23.5 47.6L25 46.7',
  palmLine: 'M20.4 47.8Q21.6 48.6 23 47.6',
  fist: 'M19.7 46.5L23.7 46.5C24.3 47.5 24.3 49.1 23.6 49.9C22.7 50.7 20.7 50.7 19.8 49.9C19.2 49.1 19.2 47.5 19.7 46.5Z',
  fistLines: 'M20.7 49.8L20.7 49M21.7 50.1L21.7 49.2M22.7 49.8L22.7 49M19.9 47.7Q21.6 47.2 23.4 48.3',
  lapel: 'M24 33.3L29.9 34.9L28.9 37.2L26.5 39.4C24.9 38.2 24 36.2 24 33.3Z',
  lapelEdge: 'M24.4 33.6L29.6 35M29.4 35.6L26.8 38.9',
  chevrons: 'M27.3 39.9L25.8 41.15L27.3 42.4M29.1 39.9L27.6 41.15L29.1 42.4',
  ear: 'M21.8 18Q20.8 19.2 21.5 20.8',
  brow: 'M23.2 15.6C24.4 14 27 13.2 29.6 13.8C30.2 14 30.3 14.8 29.8 15.2C27.6 14.8 25.4 15 23.6 16C23.3 16.1 23.1 15.8 23.2 15.6Z',
  glareBrow: 'M22.8 14.6C25.4 14.4 28.4 15.4 30.8 17.4L30.2 18.6C28 17.4 25.4 16.6 23 16.4C22.4 16.2 22.3 14.8 22.8 14.6Z',
  glareEye: 'M24.6 17.4L29.4 18.9C29.3 20.7 28.3 21.6 27 21.6C25.5 21.6 24.6 20.1 24.6 17.4Z',
  // Folded arms: each upper arm hangs to its elbow; the forearms cross over the chest.
  xUpper: 'M20.3 34.6C20.3 32.9 21.6 31.8 23.2 31.8C24.8 31.8 26.1 33 26.1 34.6L24.4 42.4C24.1 43.8 22.9 44.8 21.4 44.7C19.8 44.6 18.7 43.3 18.9 41.8Z',
  // Napping, sitting down: arms resting, forearms in toward his lap; legs out to the boots, soles to us.
  napUpper: 'M20.3 46.6C20.3 44.9 21.6 43.8 23.2 43.8C24.8 43.8 26.1 45 26.1 46.6L24.6 52.8C24.3 54.2 23.1 55 21.8 55C20.2 55 19.1 53.8 19.2 52.4Z',
  napFore: 'M20.6 50.6L29.4 54C30.8 54.6 31.2 56.6 30.2 57.6C29.6 58.2 28.6 58.4 27.8 58.1L20.2 55C18.6 54.3 18.6 51.4 20.6 50.6Z',
  napCuff: 'M27.6 53.3L29.4 54C30.8 54.6 31.2 56.6 30.2 57.6C29.6 58.2 28.6 58.4 27.8 58.1L26.4 57.5Z',
  napLeg: 'M32.6 54L22 53.4C19.2 53.3 17.4 55.4 17.4 57.7C17.4 60.1 19.4 61.8 22 61.8L32.6 61.8Z',
  napBoot: 'M20.6 52C23 52 24.2 53.8 24 56C23.8 57.4 23.2 58 23.2 58.8L23.2 60.6C23.2 61.6 22.4 62 21.4 62L19.8 62C18.8 62 18 61.6 18 60.6L18 58.8C18 58 17.4 57.4 17.2 56C17 53.8 18.2 52 20.6 52Z',
  napSole: 'M20.6 52.7C22.4 52.7 23.4 54.1 23.3 55.9C23.1 57.1 22.6 57.7 22.6 58.5L22.6 60.4C22.6 61 22.1 61.4 21.4 61.4L19.8 61.4C19.1 61.4 18.6 61 18.6 60.4L18.6 58.5C18.6 57.7 18.1 57.1 17.9 55.9C17.8 54.1 18.8 52.7 20.6 52.7Z',
  napTread: 'M19 54.6L22.2 54.6M18.7 56L22.5 56M19.2 60L22 60',
  napHeel: 'M18.7 58.7L22.5 58.7',
  napHand: 'M29.6 55C31 54.4 32.8 54.8 33.4 56C34 57.2 33.4 58.6 32 58.9C30.6 59.2 29.4 58.4 29.2 57.2Z',
};

function RiderArt({ uid }: { uid: string }) {
  const r = RIDER;
  const id = (name: string) => `${uid}-rd-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const skin = url('skin');
  const skinX = url('skinX');
  const sleeve = url('sleeve');
  const jeans = url('jeans');
  const boot = url('boot');

  /** One leg, from under the jacket to the boot's sole; the shin and boot are their own group (the stamp). */
  const leg = (side: 0 | 1) => {
    const m = (d: string) => (side ? mirror(d) : d);
    const x = (v: number) => (side ? 64 - v : v);
    const lower = (
      <>
        <path d={m(P.shin)} fill={jeans} />
        <path d={m(P.boot)} fill={boot} />
        <path d={m(P.strap)} fill="#3a3638" />
        <rect x={side ? 64 - 24.6 - 1.2 : 24.6} y="56.45" width="1.2" height="1.2" rx="0.3" fill="none" stroke={r.silverDeep} strokeWidth="0.38" />
        <path d={m(P.bootRim)} {...round} stroke={r.bootLight} strokeWidth="0.5" />
        <path d={m(P.bootSheen)} {...round} stroke={C.white} strokeWidth="0.55" opacity="0.16" />
        <path d={m(P.sole)} fill={r.sole} />
        <ellipse cx={x(26.4)} cy="59.5" rx="1.5" ry="0.6" fill={C.white} opacity="0.24" />
      </>
    );
    return (
      <g className={`av-step av-step-${side ? 'right' : 'left'}`}>
        <path d={m(P.thigh)} fill={jeans} />
        <path d={m(P.seam)} {...round} stroke={r.stitch} strokeWidth="0.3" opacity="0.45" />
        <ellipse cx={x(26.2)} cy="50.8" rx="0.9" ry="2.2" fill={C.white} opacity="0.07" />
        {side ? <g className="rd-shin">{lower}</g> : <g className="av-stomp">{lower}</g>}
      </g>
    );
  };

  /** The jacket's body, collar, lapels, zip and chevrons; drawn standing (dy 0) and sitting for a nap. */
  const jacket = (dy: number) => (
    <g transform={dy ? `translate(0 ${dy})` : undefined}>
      <path
        d="M22.6 33.2C24.8 31.9 28.2 31.2 32 31.2C35.8 31.2 39.2 31.9 41.4 33.2C42.7 33.9 43.4 35 43.3 36.4L42.6 45.4C42.6 46 42.2 46.4 41.6 46.4L22.4 46.4C21.8 46.4 21.4 46 21.4 45.4L20.7 36.4C20.6 35 21.3 33.9 22.6 33.2Z"
        fill={url('jacket')}
      />
      <path d="M21.27 44.6L42.73 44.6L42.6 45.4C42.6 46 42.2 46.4 41.6 46.4L22.4 46.4C21.8 46.4 21.4 46 21.4 45.4Z" fill={r.jacketDeep} />
      <path d="M21.6 44.6L42.4 44.6" {...round} stroke="#40434b" strokeWidth="0.4" />
      <path d="M31.2 35.4C32.1 38.4 33.6 41.6 35 44.6" {...round} stroke={r.jacketDeep} strokeWidth="0.7" />
      <path d="M30.6 35.4C31.5 38.4 33 41.6 34.4 44.6" {...round} stroke={r.silver} strokeWidth="0.5" />
      <rect x="35.6" y="44.75" width="1.9" height="1.5" rx="0.3" fill="none" stroke={r.silverDeep} strokeWidth="0.4" />
      <path d="M26.2 30.8C28 32.2 29.9 32.8 32 32.8C34.1 32.8 36 32.2 37.8 30.8L39.2 33.2C37.2 34.5 34.7 35.1 32 35.1C29.3 35.1 26.8 34.5 24.8 33.2Z" fill={url('lapel')} />
      <path d="M25.3 33.1C27.3 34.3 29.6 34.8 32 34.8C34.4 34.8 36.7 34.3 38.7 33.1" {...round} stroke={r.jacketDeep} strokeWidth="0.5" opacity="0.8" />
      <path d={P.lapel} fill={url('lapel')} />
      <path d={mirror(P.lapel)} fill={url('lapel')} />
      <path d={`${P.lapelEdge}${mirror(P.lapelEdge)}`} {...round} stroke={C.white} strokeWidth="0.4" opacity="0.25" />
      <circle cx="26.4" cy="38.5" r="0.5" fill={r.silver} />
      <circle cx="37.6" cy="38.5" r="0.5" fill={r.silver} />
      <rect x="30.5" y="36.1" width="1" height="1.8" rx="0.45" transform="rotate(-18 31 37)" fill={r.silver} />
      <path d={`${P.chevrons}${mirror(P.chevrons)}`} {...round} stroke={r.silver} strokeWidth="0.7" />
      <path d="M26.2 32.2C28 31.6 30 31.4 32 31.4" {...round} stroke={C.white} strokeWidth="0.5" opacity="0.2" />
    </g>
  );

  /** A sleeve with its forearm (which bends at the elbow) and the hands that forearm can show. */
  const arm = (side: 0 | 1) => {
    const m = (d: string) => (side ? mirror(d) : d);
    const name = side ? 'right' : 'left';
    return (
      <g className={`av-arm-${name}`}>
        <path d={m(P.upper)} fill={sleeve} />
        <path d={m(P.sleeveSheen)} {...round} stroke={C.white} strokeWidth="0.7" opacity="0.16" />
        <g className={`rd-forearm rd-forearm-${name}`}>
          <path d={m(P.fore)} fill={sleeve} />
          <path d={m(P.cuff)} fill={r.jacketDeep} />
          <path d={`${m(P.stripe)}${m(P.cuffZip)}`} {...round} stroke={r.silver} strokeWidth="0.55" />
          <g className={`rd-hand rd-hand-${name}`}>
            <path d={m(P.hand)} fill={skinX} />
            <path d={m(P.thumb)} {...round} stroke={r.skin} strokeWidth="1" />
            <path d={m(P.knuckles)} {...round} stroke={r.skinShade} strokeWidth="0.4" opacity="0.6" />
          </g>
          {!side && (
            <>
              <g className="av-palm" opacity="0">
                <path d={P.fingers} {...round} stroke={r.palm} strokeWidth="1" />
                <path d={P.palmThumb} {...round} stroke={r.palm} strokeWidth="1.1" />
                <path d={P.palm} fill={url('palm')} />
                <path d={P.palmLine} {...round} stroke={r.palmDeep} strokeWidth="0.3" opacity="0.7" />
              </g>
              <g className="rd-fist" opacity="0">
                <path d={P.fist} fill={skinX} />
                <path d={P.fistLines} {...round} stroke={r.skinShade} strokeWidth="0.42" />
              </g>
            </>
          )}
        </g>
      </g>
    );
  };

  return (
    <>
      <EyeClips uid={uid} eyes={riderEyes} />
      <defs>
        <radialGradient id={id('skin')} cx="0.36" cy="0.28" r="0.8">
          <stop offset="0" stopColor={r.skinLight} />
          <stop offset="0.55" stopColor={r.skin} />
          <stop offset="1" stopColor={r.skinShade} />
        </radialGradient>
        <linearGradient id={id('skinX')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={r.skinLight} />
          <stop offset="0.5" stopColor={r.skin} />
          <stop offset="1" stopColor={r.skinShade} />
        </linearGradient>
        <radialGradient id={id('palm')} cx="0.45" cy="0.4" r="0.7">
          <stop offset="0" stopColor={r.palm} />
          <stop offset="1" stopColor={r.palmDeep} />
        </radialGradient>
        <radialGradient id={id('hair')} cx="0.35" cy="0.25" r="0.9">
          <stop offset="0" stopColor="#38333c" />
          <stop offset="0.55" stopColor={r.hair} />
          <stop offset="1" stopColor="#0a090b" />
        </radialGradient>
        <radialGradient id={id('beard')} cx="0.3" cy="0.05" r="1.05">
          <stop offset="0" stopColor="#3b3537" />
          <stop offset="0.45" stopColor={r.beard} />
          <stop offset="1" stopColor="#0c0b0c" />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.4" cy="0.32" r="0.8">
          <stop offset="0" stopColor={r.irisLight} />
          <stop offset="0.55" stopColor={r.iris} />
          <stop offset="1" stopColor={r.irisDeep} />
        </radialGradient>
        <radialGradient id={id('jacket')} cx="0.3" cy="0.18" r="1">
          <stop offset="0" stopColor={r.jacketLight} />
          <stop offset="0.5" stopColor={r.jacket} />
          <stop offset="1" stopColor={r.jacketDeep} />
        </radialGradient>
        <linearGradient id={id('sleeve')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={r.jacketLight} />
          <stop offset="0.45" stopColor={r.jacket} />
          <stop offset="1" stopColor={r.jacketDeep} />
        </linearGradient>
        <linearGradient id={id('lapel')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#62676f" />
          <stop offset="1" stopColor={r.jacket} />
        </linearGradient>
        <linearGradient id={id('jeans')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={r.jeansLight} />
          <stop offset="0.5" stopColor={r.jeans} />
          <stop offset="1" stopColor={r.jeansDeep} />
        </linearGradient>
        <linearGradient id={id('jeansV')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={r.jeansLight} />
          <stop offset="1" stopColor={r.jeansDeep} />
        </linearGradient>
        <linearGradient id={id('boot')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={r.bootLight} />
          <stop offset="0.45" stopColor={r.boot} />
          <stop offset="1" stopColor={r.bootDeep} />
        </linearGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={r.blush} />
          <stop offset="1" stopColor={r.blush} stopOpacity="0" />
        </radialGradient>
        {[0, 1].map((i) => (
          <clipPath id={id(`glare-${i}`)} key={i}>
            <path d={i ? mirror(P.glareEye) : P.glareEye} />
          </clipPath>
        ))}
        <radialGradient id={id('bubble')} cx="0.38" cy="0.34" r="0.7">
          <stop offset="0" stopColor={C.white} stopOpacity="0.35" />
          <stop offset="0.7" stopColor={r.bubble} stopOpacity="0.45" />
          <stop offset="1" stopColor={r.bubbleRim} stopOpacity="0.7" />
        </radialGradient>
        <radialGradient id={id('shadow')}>
          <stop offset="0" stopColor={C.deep} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.deep} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="14" ry="2.2" fill={url('shadow')} />
      <g className="av-body">
        <g className="av-stance">
          {leg(0)}
          {leg(1)}
          <path d="M30.1 43.4L33.9 43.4L32 49.4Z" fill={r.crotch} />
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              <path d="M28.6 25L35.4 25L35.4 32.6L28.6 32.6Z" fill={r.skinShade} />
              {jacket(0)}
              <g className="av-arms">
                {arm(0)}
                {arm(1)}
              </g>
              {/* Cross: arms folded over his chest, elbows at his sides; the forearm on top grips his left arm, the
                  hand of the one beneath grips his right. */}
              <g className="av-crossed" opacity="0">
                <path d={P.xUpper} fill={sleeve} />
                <path d={mirror(P.xUpper)} fill={sleeve} />
                <path d="M19.6 41.4C24 40 31.6 39.4 38.4 39.4L38.8 43C32.4 43.2 26.2 43.8 21.2 44.8C19.4 45 18.6 42.4 19.6 41.4Z" fill={r.jacket} />
                <path d="M38.2 38.8C39.4 38.2 41 38.4 41.6 39.4C42.2 40.4 41.8 41.8 40.8 42.4C39.8 43 38.6 42.8 38.2 42Z" fill={skinX} />
                <path d="M40.1 39.3L41.3 39.7M40.3 40.4L41.5 40.7M40.2 41.5L41.2 41.7" {...round} stroke={r.skinShade} strokeWidth="0.35" />
                <path d="M44.4 41.4C40 39.8 32.4 39.6 25.6 40.4L25.2 44C31.6 43.4 37.8 43.8 42.8 44.8C44.6 45 45.4 42.4 44.4 41.4Z" fill={sleeve} />
                <path d="M25.6 40.4L28 40.2L27.8 43.7L25.2 44Z" fill={r.jacketDeep} />
                <path d="M28.6 40.2L28.4 43.7" {...round} stroke={r.silver} strokeWidth="0.55" />
                <path d="M27.2 40.7C32 40.1 38 40.3 43 41.3" {...round} stroke={C.white} strokeWidth="0.5" opacity="0.2" />
                <path d="M25.8 40C24.6 39.4 23 39.6 22.4 40.6C21.8 41.6 22.2 43 23.2 43.6C24.2 44.2 25.4 44 25.8 43.2Z" fill={skinX} />
                <path d="M23.9 39.9L22.7 40.3M23.7 41L22.5 41.3M23.8 42.1L22.8 42.3" {...round} stroke={r.skinShade} strokeWidth="0.35" />
              </g>
            </g>
            {/* Napping: sat down on the ground, his jacket settled over his hips, legs out with the boots' soles to us,
                and his hands in his lap; his head lolls onto his shoulder (life.css). */}
            <g className="av-nap" opacity="0">
              <path d="M22.4 54.4C25 53.2 39 53.2 41.6 54.4L42.6 59.8C42.6 61 41.6 61.8 40.4 61.8L23.6 61.8C22.4 61.8 21.4 61 21.4 59.8Z" fill={jeans} />
              {jacket(11.6)}
              <path d={P.napLeg} fill={url('jeansV')} />
              <path d={mirror(P.napLeg)} fill={url('jeansV')} />
              <g transform="translate(-3 -0.8) rotate(-16 20.6 61)">
                <path d={P.napBoot} fill={boot} />
                <path d={P.napSole} fill={r.napSole} />
                <path d={P.napTread} {...round} stroke={r.tread} strokeWidth="0.35" />
                <path d={P.napHeel} {...round} stroke={r.soleDeep} strokeWidth="0.5" />
              </g>
              <g className="av-dream">
                <g transform="translate(3 -0.8) rotate(16 43.4 61)">
                  <path d={mirror(P.napBoot)} fill={boot} />
                  <path d={mirror(P.napSole)} fill={r.napSole} />
                  <path d={mirror(P.napTread)} {...round} stroke={r.tread} strokeWidth="0.35" />
                  <path d={mirror(P.napHeel)} {...round} stroke={r.soleDeep} strokeWidth="0.5" />
                </g>
              </g>
              <path d={P.napUpper} fill={sleeve} />
              <path d={mirror(P.napUpper)} fill={sleeve} />
              <path d={P.napFore} fill={sleeve} />
              <path d={mirror(P.napFore)} fill={sleeve} />
              <path d={P.napCuff} fill={r.jacketDeep} />
              <path d={mirror(P.napCuff)} fill={r.jacketDeep} />
            </g>
            <g className="av-head">
              <ellipse cx="21.4" cy="19.4" rx="2" ry="2.8" fill={skin} />
              <ellipse cx="42.6" cy="19.4" rx="2" ry="2.8" fill={skin} />
              <path d={`${P.ear}${mirror(P.ear)}`} {...round} stroke={r.skinShade} strokeWidth="0.6" />
              <path d="M32 6.6C38.7 6.6 42.9 11.3 42.9 17.8C42.9 25.2 38.6 30.6 32 30.6C25.4 30.6 21.1 25.2 21.1 17.8C21.1 11.3 25.3 6.6 32 6.6Z" fill={skin} />
              {/* Short textured hair, rounded over the crown with a soft hairline. */}
              <path
                d="M21.3 16.6C20.6 12.4 21.6 8.8 24.4 6.6C25.2 5.6 26.4 5.2 27.4 5.3C28.4 4.4 30 4 31.2 4.4C32.4 3.9 34 4 35 4.8C36.4 4.6 37.8 5.2 38.6 6.2C41.6 7.8 43.2 11.6 42.7 16.6C42.2 15 41.6 13.6 40.8 12.6C38.6 11 35.6 10.6 32 10.8C28.4 10.6 25.4 11 23.2 12.6C22.4 13.6 21.8 15 21.3 16.6Z"
                fill={url('hair')}
              />
              <path d="M24.2 8.4C26.2 6.2 28.8 5.2 31.6 5.1" {...round} stroke={C.white} strokeWidth="0.9" opacity="0.1" />
              <path d="M35.2 4.9C36.5 4.8 37.8 5.3 38.6 6.2C41.4 7.7 43 11.2 42.8 15.6" {...round} stroke={r.rim} strokeWidth="0.5" opacity="0.4" />
              <path
                d="M24.4 9.2q.4-.5 1-.3M26.9 7.4q.6-.4 1 .1M29.6 6.1q.5-.3.9.2M33.1 5.9q.5-.4 1-.1M36.3 6.6q.4-.4.9 0M39 8.3q.3-.5.9-.4M23.1 12q.3-.5.8-.5M25.9 10.4q.5-.5 1-.2M28.4 8.9q.6-.3 1 .2M31.4 8.2q.5-.5 1 0M34.6 8.5q.6-.3 1 .1M37.6 9.6q.4-.5 1-.2M40.4 11.6q.2-.5.7-.6M30.1 10.2q.4-.4.9-.1M33.6 10.1q.5-.4.9 0"
                {...round}
                stroke={r.hairLight}
                strokeWidth="0.5"
                opacity="0.85"
              />
              {/* A full beard from the sideburns round the jaw, with a moustache over the mouth. */}
              <path
                d="M21.3 16.4C21.5 15.7 22.5 15.6 22.9 16.2C22.9 20.2 23.4 22 24.8 23.2C26.2 24 27.8 23.8 29.2 23.6C30.1 23.2 31 23 32 23.2C33 23 33.9 23.2 34.8 23.6C36.2 23.8 37.8 24 39.2 23.2C40.6 22 41.1 20.2 41.1 16.2C41.5 15.6 42.5 15.7 42.7 16.4C43 25.4 38.8 31.8 32 31.8C25.2 31.8 21 25.4 21.3 16.4Z"
                fill={url('beard')}
              />
              <path d="M42.5 19.6C42.2 25.8 38.4 31.4 32.6 31.7" {...round} stroke={r.rim} strokeWidth="0.5" opacity="0.32" />
              <path d="M24.2 26.6q.6.7 1.4.6M27.4 29.4q.7.5 1.4.3M36.6 29.4q-.7.5-1.4.3M39.8 26.6q-.6.7-1.4.6M31.4 30.8q.6.4 1.2 0" {...round} stroke={r.beardLight} strokeWidth="0.45" />
              <g className="av-face">
                <g className="av-calm">
                  <path className="av-brow av-brow-left" d={P.brow} fill={r.hair} />
                  <path className="av-brow av-brow-right" d={mirror(P.brow)} fill={r.hair} />
                </g>
                <Eyes uid={uid} eyes={riderEyes} iris={url('iris')} />
                <path className="av-happy" d="M24.6 19.6Q27 16.7 29.4 19.6M34.6 19.6Q37 16.7 39.4 19.6" {...round} stroke="#1c1210" strokeWidth="1.45" />
                <path className="av-shut" opacity="0" d="M24.6 18.8Q27 21.1 29.4 18.8M34.6 18.8Q37 21.1 39.4 18.8" {...round} stroke="#1c1210" strokeWidth="1.25" />
                <g className="av-glare" opacity="0">
                  <path d={P.glareBrow} fill={r.hair} />
                  <path d={mirror(P.glareBrow)} fill={r.hair} />
                  {[27, 37].map((cx, i) => (
                    <g className="av-eye" key={i}>
                      <path d={i ? mirror(P.glareEye) : P.glareEye} fill={url('iris')} />
                      <g clipPath={url(`glare-${i}`)}>
                        <g className={i ? 'av-look-right' : 'av-look-left'}>
                          <circle cx={cx + (i ? -0.2 : 0.2)} cy="19.8" r="1.35" fill={C.ink} />
                          <circle cx={cx + (i ? -0.2 : 0.2) + 0.6} cy="19.4" r="0.4" fill={C.white} />
                        </g>
                      </g>
                    </g>
                  ))}
                  <path d="M31.1 16.2L31.5 17.6M32.9 16.2L32.5 17.6" {...round} stroke={r.skinShade} strokeWidth="0.5" />
                </g>
                <g className="av-blush">
                  <ellipse cx="24.3" cy="21.7" rx="2.1" ry="1.15" fill={url('blush')} opacity="0.45" />
                  <ellipse cx="39.7" cy="21.7" rx="2.1" ry="1.15" fill={url('blush')} opacity="0.45" />
                </g>
                <path d="M33 18.4C33.3 19.6 33.5 20.4 33.4 21.2" {...round} stroke={r.skinShade} strokeWidth="0.5" opacity="0.5" />
                <ellipse cx="31.6" cy="21" rx="0.6" ry="0.4" fill={r.skinLight} opacity="0.7" />
                <path d="M30.5 21.6C30.6 22.6 31.2 23 32 23C32.8 23 33.4 22.6 33.5 21.6" {...round} stroke={r.skinShade} strokeWidth="0.7" />
                <path className="av-smile" d="M29.4 25.4Q32 27.2 34.6 25.4Q32 28.6 29.4 25.4Z" fill={r.lip} />
                <g className="av-grin" opacity="0">
                  <path d="M28.8 25.2Q32 26.4 35.2 25.2C35 27.8 33.8 29.4 32 29.4C30.2 29.4 29 27.8 28.8 25.2Z" fill={r.mouth} stroke={r.lip} strokeWidth="0.55" strokeLinejoin="round" />
                  <path d="M29.3 25.5Q32 26.6 34.7 25.5L34.5 26.7Q32 27.6 29.5 26.7Z" fill={r.teeth} />
                  <path d="M30.2 28.4Q32 27.4 33.8 28.4Q33 29.2 32 29.2Q31 29.2 30.2 28.4Z" fill={r.tongue} />
                </g>
                {/* Waking: a yawn. */}
                <g className="rd-yawn" opacity="0">
                  <ellipse cx="32" cy="27" rx="1.7" ry="2.1" fill={r.mouth} stroke={r.lip} strokeWidth="0.55" />
                  <path d="M30.8 28.3Q32 27.6 33.2 28.3Q32.7 29 32 29Q31.3 29 30.8 28.3Z" fill={r.tongue} />
                </g>
                <path className="av-frown" opacity="0" d="M29.6 27.6Q32 25.4 34.4 27.6" {...round} stroke={r.lip} strokeWidth="1.2" />
                {/* Napping: a little bubble from his nose, growing as he breathes out. */}
                <g className="av-bubble" opacity="0">
                  <circle cx="35.4" cy="24.4" r="2.2" fill={url('bubble')} stroke={r.bubbleRim} strokeWidth="0.4" />
                  <path d="M34.3 23.4Q34.7 22.7 35.5 22.6" {...round} stroke={C.white} strokeWidth="0.5" />
                </g>
                {/* Cross: a huff of steam from his nose. */}
                <g className="rd-huff" opacity="0">
                  {[0, 1].map((i) => {
                    const x = (v: number) => (i ? 64 - v : v);
                    return (
                      <g className={`rd-puff rd-puff-${i ? 'right' : 'left'}`} key={i} fill={r.puff}>
                        <circle cx={x(29.6)} cy="24.1" r="0.95" />
                        <circle cx={x(28.6)} cy="24.6" r="0.8" />
                        <circle cx={x(29.3)} cy="25.2" r="0.7" />
                      </g>
                    );
                  })}
                </g>
              </g>
            </g>
            {/* Napping: his hands folded in his lap, in front of all. */}
            <g className="av-nap-front" opacity="0">
              <path d={P.napHand} fill={skinX} />
              <path d={mirror(P.napHand)} fill={skinX} />
              <path d="M31.6 56.2L33.4 56.4M31.4 57.3L33.2 57.6" {...round} stroke={r.skinShade} strokeWidth="0.35" />
            </g>
            <g className="av-zzz" opacity="0">
              <path d="M46.6 9.4h2.6l-2.6 3h2.6" {...round} stroke={C.steel} strokeWidth="1.6" />
              <path d="M50.6 4.4h3.2l-3.2 3.6h3.2" {...round} stroke={C.steel} strokeWidth="1.8" />
              <path d="M55-.8h3.8l-3.8 4.2h3.8" {...round} stroke={C.steel} strokeWidth="2" />
            </g>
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
      </g>
    </>
  );
}

export const companion: Avatar = {
  id: 'rider',
  name: 'Rider',
  about: 'Ready to ride',
  eyes: riderEyes,
  travel: { x: 0.85, y: 0.9 },
  dilate: { x: 0.1, y: 0.1 },
  pivot: [32, 30],
  Art: RiderArt,
  lively: true,
  glow: true,
};
