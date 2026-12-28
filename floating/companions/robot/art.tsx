import './life.css';
import { C, EyeClips, Eyes, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the robot: a friendly steel-blue robot standing whole, a dark visor face, an antenna, a heart that glows ----------
   Painted rather than flat, like the panda: soft light from the upper left on brushed steel-blue plates, a metal sheen
   on its rounded head and torso, blue ear pieces with little lights, an antenna with a red bulb, and a glass visor
   where its face is drawn in light: warm marigold eyes with two sparkles, a smile and pink cheeks, all glowing
   (rb-led). Its chest screen shows a red heart that glows with each soft hum of its body. Jointed arms with blue mitten
   hands, legs with a knee joint and round feet, and a soft shadow under it. Its own gradients, so no av-fur.
   It rests standing, so its legs (av-stance, each av-step its own leg, the left one av-stomp) always show and its body
   above them (av-torso) never rises. It hums (av-breath) and its heart pulses all the time; its antenna rises as it
   takes an interest and wobbles where an ear would flick (av-antenna). Each arm is its own group (av-arm-left,
   av-arm-right), its forearm another inside it that bends at the elbow (rb-fore-left, rb-fore-right) for waves and the
   robot dance, and an open hand for a wave, a cheer or the dance (av-palm). Parts only that life shows start hidden:
   for a nap, it sits down on the ground powered low (av-nap: its legs out before it, its hands down beside it, its
   chest screen dim and a foot that twitches in a dream, av-dream) while the standing body (av-up) and its legs go, its
   head drooping with its visor eyes shut (av-shut), Zs (av-zzz), and a little standby light blinking on its ear piece
   (av-bubble); an open grin (av-grin), notes to hum (av-notes), a scan line that sweeps its visor as it boots up on
   waking (rb-scan), and the cross face of a habit left waiting: arms folded across its middle, each mitten on the other
   arm (av-crossed, while its arms, av-arms, go), its visor eyes cut flat under slanted red lids (av-glare, in place of
   av-eyes), a frown (av-frown), red cheeks and its ear lights gone red (rb-ear-hot), and a huff of steam from its ear
   pieces (rb-steam). */

export const robotEyes: EyeSpec[] = [26.7, 37.3].map((cx) => ({
  cx,
  cy: 20.2,
  rx: 3,
  ry: 3.6,
  glint: { dx: 0.95, dy: -1.3, r: 0.95 },
  glint2: { dx: -1, dy: 1.25, r: 0.45 },
}));

// The cross face: each visor eye cut flat by a lid slanting down to the middle, a red lid line over it.
export const GLARE = {
  eye: 'M23.7 17.6L29.7 20.2C29.7 22.6 28.4 23.8 26.7 23.8C24.9 23.8 23.7 22.4 23.7 20.4Z',
  lid: 'M23 16.2L30.2 19.1',
};

export const ROBOT = {
  light: '#f4f8ff',
  metalLight: '#e2ebf8',
  metal: '#a3b8d9',
  metalDeep: '#5d7299',
  jointLight: '#8a9cc2',
  joint: '#56688f',
  jointDeep: '#36425f',
  groove: '#7488b0',
  cobaltLight: '#9cbcff',
  cobaltDeep: '#2a52b8',
  visorLight: '#2e3a6c',
  visor: '#161c36',
  visorDeep: '#0b0f22',
  eyeLight: '#fff6d2',
  eyeDeep: '#e2860f',
  hotLight: '#ffd59a',
  hot: '#f5802e',
  heartLight: '#ffa08b',
  heartDeep: '#b9351c',
  blush: '#ff8a93',
  steam: '#e4ebf6',
  steamDeep: '#a9b8d2',
  standby: '#5fe8a8',
  standbyCore: '#e9fff4',
  zzz: '#8ea4c9',
};

function RobotArt({ uid }: { uid: string }) {
  const p = ROBOT;
  const id = (name: string) => `${uid}-rb-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const metal = url('metal');
  const limb = url('limb');
  const joint = url('joint');
  const cobalt = url('cobalt');
  const visor = url('visor');
  const led = url('led');
  // A jointed arm hanging from its shoulder, drawn for either side (s = 1 left, -1 right) with the light kept on the
  // upper left: upper arm, elbow, and a forearm group that bends at the elbow with its mitten hand.
  const arm = (s: 1 | -1) => {
    const x = (n: number) => (s === 1 ? n : 64 - n);
    const side = s === 1 ? 'left' : 'right';
    return (
      <g className={`av-arm-${side}`}>
        <rect x="-1.75" y="0" width="3.5" height="6.4" rx="1.75" transform={`translate(${x(21.4)} 35.6) rotate(${s * 14})`} fill={limb} />
        <g className={`rb-fore rb-fore-${side}`}>
          <rect x="-1.6" y="0" width="3.2" height="5.6" rx="1.6" transform={`translate(${x(19.85)} 41.6) rotate(${s * 5})`} fill={limb} />
          <path d={s === 1 ? HAND : mirror(HAND)} fill={cobalt} />
          <path d={s === 1 ? HAND_SHEEN : mirror(HAND_SHEEN)} {...round} stroke={p.light} strokeWidth="0.6" opacity="0.55" />
          <g className="av-palm" opacity="0">
            <path d={s === 1 ? PALM : mirror(PALM)} fill={cobalt} />
            <ellipse cx={x(19.3)} cy="48.6" rx="1.7" ry="1.9" fill={p.cobaltLight} opacity="0.75" />
            <path d={s === 1 ? FINGERS : mirror(FINGERS)} {...round} stroke={p.cobaltDeep} strokeWidth="0.5" />
          </g>
          <circle cx={x(19.85)} cy="41.6" r="1.55" fill={joint} />
        </g>
        <circle cx={x(21.5)} cy="35.6" r="2.55" fill={joint} />
        <circle cx={x(20.9)} cy="34.9" r="0.8" fill={p.light} opacity="0.4" />
      </g>
    );
  };
  // A leg from its hip (x the middle of the leg), a knee joint, and a round foot.
  const leg = (cx: number) => (
    <>
      <rect x={cx - 2.05} y="44.6" width="4.1" height="8.4" rx="2.05" fill={limb} />
      <rect x={cx - 1.9} y="52.2" width="3.8" height="5.8" rx="1.9" fill={limb} />
      <ellipse cx={cx} cy="52.7" rx="2.4" ry="1.4" fill={joint} />
      <path d={`M${cx - 4.3} 61.6C${cx - 4.6} 58.4 ${cx - 2.4} 56.4 ${cx} 56.4C${cx + 2.4} 56.4 ${cx + 4.6} 58.4 ${cx + 4.3} 61.6Z`} fill={metal} />
      <rect x={cx - 4.3} y="60.3" width="8.6" height="1.3" rx="0.65" fill={cobalt} />
      <path d={`M${cx - 2.6} 58.4Q${cx - 1.6} 57.3 ${cx - 0.2} 57.2`} {...round} stroke={p.light} strokeWidth="0.6" opacity="0.7" />
    </>
  );
  return (
    <>
      <EyeClips uid={uid} eyes={robotEyes} />
      <defs>
        <radialGradient id={id('metal')} cx="0.34" cy="0.24" r="0.9">
          <stop offset="0" stopColor={p.metalLight} />
          <stop offset="0.55" stopColor={p.metal} />
          <stop offset="1" stopColor={p.metalDeep} />
        </radialGradient>
        <linearGradient id={id('limb')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.metalLight} />
          <stop offset="0.45" stopColor={p.metal} />
          <stop offset="1" stopColor={p.metalDeep} />
        </linearGradient>
        <linearGradient id={id('limbH')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.metalLight} />
          <stop offset="0.45" stopColor={p.metal} />
          <stop offset="1" stopColor={p.metalDeep} />
        </linearGradient>
        <radialGradient id={id('steam')} cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.6" stopColor={p.steam} />
          <stop offset="1" stopColor={p.steamDeep} />
        </radialGradient>
        <radialGradient id={id('joint')} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.jointLight} />
          <stop offset="0.6" stopColor={p.joint} />
          <stop offset="1" stopColor={p.jointDeep} />
        </radialGradient>
        <radialGradient id={id('cobalt')} cx="0.35" cy="0.28" r="0.85">
          <stop offset="0" stopColor={p.cobaltLight} />
          <stop offset="0.55" stopColor={C.cobalt} />
          <stop offset="1" stopColor={p.cobaltDeep} />
        </radialGradient>
        <radialGradient id={id('visor')} cx="0.3" cy="0.18" r="1">
          <stop offset="0" stopColor={p.visorLight} />
          <stop offset="0.55" stopColor={p.visor} />
          <stop offset="1" stopColor={p.visorDeep} />
        </radialGradient>
        <radialGradient id={id('eye')} cx="0.42" cy="0.36" r="0.72">
          <stop offset="0" stopColor={p.eyeLight} />
          <stop offset="0.5" stopColor={C.marigold} />
          <stop offset="1" stopColor={p.eyeDeep} />
        </radialGradient>
        <radialGradient id={id('hot')} cx="0.42" cy="0.5" r="0.7">
          <stop offset="0" stopColor={p.hotLight} />
          <stop offset="1" stopColor={p.hot} />
        </radialGradient>
        <radialGradient id={id('heart')} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.heartLight} />
          <stop offset="0.55" stopColor={C.tomato} />
          <stop offset="1" stopColor={p.heartDeep} />
        </radialGradient>
        <radialGradient id={id('halo')}>
          <stop offset="0" stopColor={C.tomato} stopOpacity="0.75" />
          <stop offset="1" stopColor={C.tomato} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={p.blush} />
          <stop offset="1" stopColor={p.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('standby')}>
          <stop offset="0" stopColor={p.standby} />
          <stop offset="0.45" stopColor={p.standby} stopOpacity="0.8" />
          <stop offset="1" stopColor={p.standby} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('scan')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.marigold} stopOpacity="0" />
          <stop offset="0.8" stopColor={C.marigold} stopOpacity="0.5" />
          <stop offset="1" stopColor={p.eyeLight} stopOpacity="0.95" />
        </linearGradient>
        <clipPath id={id('visor-clip')}>
          <rect x="19.8" y="13.6" width="24.4" height="14.6" rx="6.6" />
        </clipPath>
        {/* The visor's lights glow: each shape with a soft halo of its own colour. */}
        <filter id={id('led')} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="0.75" result="soft" />
          <feMerge>
            <feMergeNode in="soft" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id={id('shadow')}>
          <stop offset="0" stopColor={C.deep} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.deep} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="15" ry="2.2" fill={url('shadow')} />
      <g className="av-body">
        <g className="av-stance">
          <g className="av-step av-step-left">
            <g className="av-stomp">{leg(27)}</g>
          </g>
          <g className="av-step av-step-right">{leg(37)}</g>
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              {/* Its neck, its hips under the body, then the body: a rounded torso with a chest screen. */}
              <rect x="28.6" y="29.4" width="6.8" height="4.6" rx="1.5" fill={joint} />
              <path d="M29.2 31.4H34.8M29.2 32.8H34.8" {...round} stroke={p.jointDeep} strokeWidth="0.45" opacity="0.7" />
              <path d="M24.8 44.4H39.2V47.4C39.2 49.4 37 50.4 32 50.4C27 50.4 24.8 49.4 24.8 47.4Z" fill={joint} />
              <path d={TORSO} fill={metal} />
              <path d="M21.5 42.6C22.8 46.2 26.4 48 32 48C37.6 48 41.2 46.2 42.5 42.6C40.2 45 36.6 46 32 46C27.4 46 23.8 45 21.5 42.6Z" fill={p.metalDeep} opacity="0.4" />
              <path d="M23.4 37.4C23.9 35.3 25.6 33.9 27.9 33.4" {...round} stroke={p.light} strokeWidth="1.1" opacity="0.8" />
              <rect x="25.6" y="33.5" width="12.8" height="7.1" rx="2.4" fill={p.groove} />
              <rect x="26.3" y="34.2" width="11.4" height="5.7" rx="1.9" fill={visor} />
              <circle className="rb-heart-glow" cx="32" cy="37.1" r="3.4" fill={url('halo')} opacity="0.55" />
              <path className="av-heart" d={HEART} fill={url('heart')} />
              <ellipse cx="31.1" cy="36" rx="0.55" ry="0.35" fill={p.light} opacity="0.7" />
              <circle cx="28.4" cy="37.1" r="0.6" fill={C.marigold} />
              <circle cx="35.6" cy="37.1" r="0.6" fill={C.jade} />
              <path d="M27.2 35Q28.3 34.5 29.7 34.5" {...round} stroke={p.light} strokeWidth="0.45" opacity="0.3" />
              <g className="av-arms">
                {arm(1)}
                {arm(-1)}
              </g>
              {/* Cross: arms folded over its tummy, each forearm across the other, a mitten tucked on each arm. */}
              <g className="av-crossed" opacity="0">
                <rect x="-1.75" y="0" width="3.5" height="9" rx="1.75" transform="translate(21.5 35.6) rotate(15)" fill={limb} />
                <rect x="-1.75" y="0" width="3.5" height="9" rx="1.75" transform="translate(42.5 35.6) rotate(-15)" fill={limb} />
                <circle cx="21.5" cy="35.6" r="2.55" fill={joint} />
                <circle cx="42.5" cy="35.6" r="2.55" fill={joint} />
                <circle cx="20.9" cy="34.9" r="0.8" fill={p.light} opacity="0.4" />
                <circle cx="41.9" cy="34.9" r="0.8" fill={p.light} opacity="0.4" />
                {/* The far forearm, from the right elbow up across to its mitten on the left arm. */}
                <rect x="0" y="-1.7" width="21.8" height="3.4" rx="1.7" transform="translate(23.5 39.8) rotate(12.2)" fill={url('limbH')} />
                <rect x="0" y="-1.7" width="21.8" height="3.4" rx="1.7" transform="translate(23.5 39.8) rotate(12.2)" fill={p.jointDeep} opacity="0.2" />
                <path d={mirror(TUCK)} fill={cobalt} />
                {/* The near forearm, from the left elbow up across it to its mitten on the right arm. */}
                <rect x="0" y="-1.8" width="21.8" height="3.6" rx="1.8" transform="translate(19.2 44.4) rotate(-12.2)" fill={url('limbH')} />
                <circle cx="19.2" cy="44.3" r="1.7" fill={joint} />
                <circle cx="44.8" cy="44.3" r="1.7" fill={joint} />
                <path d={TUCK} fill={cobalt} />
                <path d="M38.7 38.6Q39.4 37.8 40.6 37.7" {...round} stroke={p.light} strokeWidth="0.55" opacity="0.6" />
              </g>
            </g>
            {/* Napping: sat down on the ground, powered low; legs out before it with the soles of its feet to us, its
                hands down beside it, its chest screen dim. */}
            <g className="av-nap" opacity="0">
              <rect x="28.6" y="39.8" width="6.8" height="4.6" rx="1.5" fill={joint} />
              <path d="M24.4 53.6H39.6V57.2C39.6 59.6 37.2 60.8 32 60.8C26.8 60.8 24.4 59.6 24.4 57.2Z" fill={joint} />
              <g transform="translate(0 10.4)">
                <path d={TORSO} fill={metal} />
                <path d="M21.5 42.6C22.8 46.2 26.4 48 32 48C37.6 48 41.2 46.2 42.5 42.6C40.2 45 36.6 46 32 46C27.4 46 23.8 45 21.5 42.6Z" fill={p.metalDeep} opacity="0.4" />
                <rect x="25.6" y="33.5" width="12.8" height="7.1" rx="2.4" fill={p.groove} />
                <rect x="26.3" y="34.2" width="11.4" height="5.7" rx="1.9" fill={visor} />
                <path className="rb-nap-heart" d={HEART} fill={url('heart')} opacity="0.45" />
              </g>
              {/* Arms down beside it, mittens resting on the ground. */}
              {[1, -1].map((s) => {
                const x = (n: number) => (s === 1 ? n : 64 - n);
                return (
                  <g key={s}>
                    <rect x="-1.75" y="0" width="3.5" height="11" rx="1.75" transform={`translate(${x(21.6)} 46.2) rotate(${s * 22})`} fill={limb} />
                    <circle cx={x(21.6)} cy="46.2" r="2.5" fill={joint} />
                    <ellipse cx={x(16.6)} cy="58.8" rx="2.7" ry="2.5" fill={cobalt} />
                  </g>
                );
              })}
              <ellipse cx="24.4" cy="57.4" rx="3.7" ry="4.1" fill={metal} />
              <ellipse cx="24.4" cy="57.8" rx="2.3" ry="2.8" fill={cobalt} />
              <g className="av-dream">
                <ellipse cx="39.6" cy="57.4" rx="3.7" ry="4.1" fill={metal} />
                <ellipse cx="39.6" cy="57.8" rx="2.3" ry="2.8" fill={cobalt} />
              </g>
            </g>
            <g className="av-head">
              <g className="av-antenna">
                <rect x="31.15" y="6.6" width="1.7" height="6.4" rx="0.85" fill={limb} />
                <circle className="av-glow" cx="32" cy="5" r="4.4" fill={url('halo')} />
                <circle cx="32" cy="5" r="2.25" fill={url('heart')} />
                <circle cx="31.25" cy="4.25" r="0.7" fill={p.light} opacity="0.85" />
              </g>
              {/* The ear pieces, each with a little light. */}
              {[1, -1].map((s) => {
                const x = (n: number) => (s === 1 ? n : 64 - n);
                return (
                  <g className={`rb-ear rb-ear-${s === 1 ? 'left' : 'right'}`} key={s}>
                    <rect x={x(12.8) - (s === 1 ? 0 : 5)} y="15.6" width="5" height="11.4" rx="2.5" fill={cobalt} />
                    <circle className="rb-ear-light" cx={x(14.7)} cy="21.3" r="1" fill={p.cobaltLight} />
                    <circle className="rb-ear-hot" cx={x(14.7)} cy="21.3" r="1.1" fill={C.tomato} opacity="0" />
                  </g>
                );
              })}
              <rect x="16.4" y="9.8" width="31.2" height="21.6" rx="9.6" ry="9" fill={metal} />
              <path d="M17.3 25.2C18.5 29.4 22.6 31.4 28 31.4H36C41.4 31.4 45.5 29.4 46.7 25.2C44.6 28.2 40.6 29.4 36 29.4H28C23.4 29.4 19.4 28.2 17.3 25.2Z" fill={p.metalDeep} opacity="0.45" />
              <path d="M29.6 10.6C29.6 9.2 30.7 8.6 32 8.6C33.3 8.6 34.4 9.2 34.4 10.6Z" fill={joint} />
              <path d="M19.2 17.6C19.8 14.3 22.4 12.2 26 11.7" {...round} stroke={p.light} strokeWidth="1.3" opacity="0.85" />
              <circle cx="28.6" cy="11.5" r="0.55" fill={p.light} opacity="0.8" />
              <g className="av-face">
                <rect x="19" y="12.8" width="26" height="16.2" rx="7.4" fill={p.groove} />
                <rect x="19.8" y="13.6" width="24.4" height="14.6" rx="6.6" fill={visor} />
                <g filter={led}>
                  <Eyes uid={uid} eyes={robotEyes} dot={url('eye')} />
                  <path className="av-happy" d="M23.9 21.2Q26.7 17.4 29.5 21.2M34.5 21.2Q37.3 17.4 40.1 21.2" {...round} stroke={C.marigold} strokeWidth="1.8" />
                  <path className="av-shut" opacity="0" d="M24 20.4Q26.7 22.6 29.4 20.4M34.6 20.4Q37.3 22.6 40 20.4" {...round} stroke={C.marigold} strokeWidth="1.3" />
                  <g className="av-glare" opacity="0">
                    {[0, 1].map((i) => (
                      <g className="av-eye" key={i}>
                        <path d={i ? mirror(GLARE.eye) : GLARE.eye} fill={url('hot')} />
                      </g>
                    ))}
                    <path d={`${GLARE.lid}${mirror(GLARE.lid)}`} {...round} stroke={C.tomato} strokeWidth="1.3" />
                  </g>
                  <path className="av-smile" d="M29.7 24.3Q32 26.2 34.3 24.3" {...round} stroke={C.marigold} strokeWidth="1.2" />
                  <g className="av-grin" opacity="0">
                    <path d="M29.3 23.9H34.7C34.7 25.9 33.5 27.1 32 27.1C30.5 27.1 29.3 25.9 29.3 23.9Z" fill={url('eye')} />
                    <path d="M30.6 26.3C31.3 25.7 32.7 25.7 33.4 26.3C33 26.8 32.5 27 32 27C31.5 27 31 26.8 30.6 26.3Z" fill={C.tomato} />
                  </g>
                  <path className="av-frown" opacity="0" d="M29.8 26Q32 24.1 34.2 26" {...round} stroke={C.marigold} strokeWidth="1.2" />
                </g>
                <g className="av-blush">
                  <ellipse cx="22.9" cy="24.3" rx="2.2" ry="1.3" fill={url('blush')} opacity="0.6" />
                  <ellipse cx="41.1" cy="24.3" rx="2.2" ry="1.3" fill={url('blush')} opacity="0.6" />
                </g>
                {/* The glass: a faint reflection across the visor from the upper left, and the boot-up scan line. */}
                <g clipPath={url('visor-clip')}>
                  <path d="M19.8 21.4C21.6 17 25.4 14.4 30.6 13.6H24.4C21.6 14.6 19.8 17.6 19.8 21.4Z" fill={p.light} opacity="0.14" />
                  <rect className="rb-scan" x="19.8" y="8" width="24.4" height="5" fill={url('scan')} opacity="0" />
                </g>
              </g>
              {/* Napping: a little standby light blinking on its ear piece. */}
              <g className="av-bubble" opacity="0">
                <circle cx="49.3" cy="21.3" r="2.8" fill={url('standby')} />
                <circle cx="49.3" cy="21.3" r="0.9" fill={p.standbyCore} />
              </g>
              <g className="rb-steam" opacity="0">
                <g>
                  <circle cx="13.4" cy="13.6" r="2" fill={url('steam')} />
                  <circle cx="11.6" cy="11" r="1.5" fill={url('steam')} />
                  <circle cx="12.6" cy="8.6" r="1" fill={url('steam')} />
                </g>
                <g>
                  <circle cx="50.6" cy="13.6" r="2" fill={url('steam')} />
                  <circle cx="52.4" cy="11" r="1.5" fill={url('steam')} />
                  <circle cx="51.4" cy="8.6" r="1" fill={url('steam')} />
                </g>
              </g>
            </g>
            <g className="av-zzz" opacity="0">
              <path d="M48.6 9.4h2.6l-2.6 3h2.6" {...round} stroke={p.zzz} strokeWidth="1.6" />
              <path d="M52.4 4.4h3.2l-3.2 3.6h3.2" {...round} stroke={p.zzz} strokeWidth="1.8" />
              <path d="M56.4-.8h3.8l-3.8 4.2h3.8" {...round} stroke={p.zzz} strokeWidth="2" />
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

const TORSO = 'M32 32.2C38.8 32.2 43 34.8 43 39.8C43 44.8 39.4 48 32 48C24.6 48 21 44.8 21 39.8C21 34.8 25.2 32.2 32 32.2Z';
const HEART = 'M32 39.1c-.28 0-2.4-1.4-2.4-2.9 0-.84.65-1.4 1.3-1.4.46 0 .84.18 1.1.56.28-.38.66-.56 1.1-.56.65 0 1.3.56 1.3 1.4 0 1.5-2.12 2.9-2.4 2.9Z';
// The left mitten, closed, with its thumb toward the body; and its sheen.
const HAND = 'M19.2 46.2C21 46.2 22.3 47.4 22.3 49C22.3 50.8 20.9 52 19.2 52C17.4 52 16.1 50.8 16.1 49C16.1 47.4 17.4 46.2 19.2 46.2Z M21.4 46.8C22.4 46.6 23.2 47.2 23.2 48.1C23.2 48.9 22.6 49.4 21.8 49.4Z';
const HAND_SHEEN = 'M17.2 48.2Q17.6 47.1 18.8 46.9';
// The left hand open to wave: a broad mitten with its thumb out.
const FINGERS = 'M17.9 51.1L17.9 50.3M19.3 51.4L19.3 50.5M20.7 51.1L20.7 50.3';
const PALM = 'M19.3 45.6C21.4 45.6 22.6 47.2 22.6 49.4C22.6 51.4 21.2 52.6 19.3 52.6C17.4 52.6 16 51.4 16 49.4C16 47.2 17.2 45.6 19.3 45.6Z M21.6 47C22.6 45.8 24.2 45.6 24.6 46.4C25 47.2 23.8 48.4 22.4 49Z';
// Folded arms: a mitten on the other arm (this one on the right; mirrored, the other).
const TUCK = 'M40.6 37.1C42.3 37.1 43.5 38.2 43.5 39.7C43.5 41.2 42.3 42.3 40.6 42.3C38.9 42.3 37.6 41.2 37.6 39.7C37.6 38.2 38.8 37.1 40.6 37.1Z M38.2 38.2C37.8 37.2 38.3 36.3 39.3 36.2C40.1 36.2 40.5 36.9 40.4 37.7Z';

export const companion: Avatar = {
  id: 'robot',
  name: 'Robot',
  about: 'Happy to help',
  eyes: robotEyes,
  travel: { x: 1.4, y: 1 },
  dilate: { x: 0.08, y: 0.08 },
  pivot: [32, 31],
  Art: RobotArt,
  lively: true,
  glow: true,
};
