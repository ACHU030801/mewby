import './life.css';
import { C, EyeClips, Eyes, round, mirror, type Avatar, type EyeSpec } from '../kit';

/* ---------- the dragon: a little purple dragon sitting on its haunches, golden horns, bat wings, a spade-tipped tail ----------
   Painted like the whole panda: soft light from the upper left on its plum scales, a darker edge away from it, a pale
   lilac belly crossed with stripes, a paler snout with two nostrils and a tiny fang, golden horns with ridges, a coral
   crest, lilac ear-fins with spines, small bat wings behind its shoulders, short arms and stubby feet with cream claws
   and lilac soles, warm golden eyes with two sparkles, rosy cheeks, and a soft shadow under it. Its own gradients, so
   no av-fur.
   Its life in the bubble is the panda's (../life.css), with touches of its own (life.css): it breathes (av-breath), its
   wings (av-wing, each fluttering in its dr-flap) beat now and then and spread when it stands, flaps them when it jumps
   and dances, and stretches them when it wakes; its ear-fins lift and flick in place of ears (av-ear); its tail
   (dr-tail) sways and its spade tip curls (dr-tip); and it puffs smoke from its nostrils (av-puff) when a note is filed
   and at every huff when it's cross, and blows a smoke ring (dr-ring) when it hums. Parts only that life shows start
   hidden: legs to stand and stroll on (av-stance, av-step); for a nap, eyes shut (av-shut), Zs (av-zzz), a puff of
   smoke at its nose that swells and fades as it breathes (av-bubble), and its body curled up behind its head, wings
   folded on its back and tail wrapped round the front with the spade tip that twitches in a dream (av-nap, av-dream),
   its front paws under its chin (av-nap-front), while the sitting body (av-up) goes; an open grin (av-grin), a lilac
   palm to wave with (av-palm), notes to hum (av-notes), and the cross face and folded arms of a habit left waiting:
   arms folded over its chest with claws peeking out (av-crossed, while its arms, av-arms, go), heavy brows slanting
   down to its snout over golden eyes cut flat beneath them (av-glare, in place of its soft eye shadows and eyes,
   av-calm and av-eyes) and a frown with the fang still showing (av-frown). The body above the legs is av-torso, which
   rises to stand; the sitting legs are av-seat, and the left foot stamps (av-stomp). */

export const dragonEyes: EyeSpec[] = [25.2, 38.8].map((cx) => ({
  cx,
  cy: 20.2,
  rx: 3.6,
  ry: 3.95,
  pupil: { rx: 1.7, ry: 2.45 },
  glint: { dx: 1.2, dy: -1.5, r: 1.05 },
  glint2: { dx: -1.15, dy: 1.4, r: 0.5 },
}));

export const DRAGON = {
  light: '#fbf5ff',
  scaleLight: '#c9a3f5',
  scale: '#9e67dc',
  scaleDeep: '#6a3cb0',
  scaleDeeper: '#4b2686',
  ink: '#34175f',
  bellyLight: '#fefbff',
  belly: '#f0e3fd',
  bellyShade: '#d6bdf3',
  stripe: '#c7a4ee',
  snoutLight: '#eddcfd',
  snout: '#c9a8f2',
  wingLight: '#e7c0f5',
  wing: '#bf8ae6',
  wingDeep: '#8c55cc',
  hornLight: '#fff2bf',
  horn: '#f4b83e',
  hornDeep: '#c47a12',
  crestLight: '#ffb59d',
  crest: '#f2775b',
  crestDeep: '#c64a34',
  irisLight: '#fff3b3',
  irisDeep: '#d5671a',
  blush: '#ff8db4',
  claw: '#fff6e4',
  pad: '#f7ebff',
  padDeep: '#d9b8f5',
  tongue: '#f27a8c',
  smoke: '#f1eff7',
  smokeRim: '#c4bfd6',
};

// Drawn once for its left side (as we look at it) and mirrored for the right.
// A bat wing behind the shoulder: the arm along its top edge to a little claw at the tip, three fingers fanning down,
// and the membrane scalloped between them.
const WING = 'M21.6 33.4C18.2 30.6 13.8 27.6 9.8 25.6C8.8 25.1 7.8 25.7 8 26.8C7.6 28.6 6.8 30 5.8 31.4Q9.6 33 8.8 36.8Q12.6 37.6 13.8 40.8Q17 38.6 20.8 40.6Z';
const WING_ARM = 'M21.2 33.6C17.6 30.8 13.6 28 9.4 26';
const WING_FINGERS = 'M12.4 27.8Q9 29.2 6.2 31.2M12.4 27.8Q10.4 32 9 36.4M12.4 27.8Q13 34 13.8 40.2';
const WING_CLAW = 'M9.2 25.8Q8 24.6 7.4 23.4Q8.8 24 9.8 25.2Z';
// An ear-fin on the side of its head, three spines holding a webbed frill.
const FIN = 'M19.6 13.6C16.4 11.6 13.4 10.6 10.4 10.4Q12 13.2 8.8 15.4Q12 16.8 10.4 19.8Q13.8 20.2 17 21.4Z';
const FIN_SPINES = 'M18.4 14.6L10.8 10.8M17.6 17.2L9.6 15.4M17.2 19.6L10.8 19.6';
// A horn curving up and out, with two ridges and a gleam.
const HORN = 'M21.2 13.2C19.4 10.2 18.6 6.6 19.4 3.4C19.6 2.6 20.6 2.4 20.9 3.2C21.9 6 24 8.6 26.8 10.4Z';
const HORN_RIDGES = 'M19.5 9.3Q21.6 9.4 23.6 8.2M19.3 6.3Q20.6 6.4 21.8 5.6';
const HORN_GLEAM = 'M20.1 4.6C19.8 6.6 20 8.6 20.9 10.6';
// The spade at the tip of its tail: a point, round lobes either side, and the tail coming in between them.
const SPADE = 'M55.3 49.6C54.6 50.8 53.2 51.4 52.1 50.8C50.9 50.2 50.7 48.6 51.5 47.4C52.5 46 54.6 45 55.3 42.4C56 45 58.1 46 59.1 47.4C59.9 48.6 59.7 50.2 58.5 50.8C57.4 51.4 56 50.8 55.3 49.6Z';
const CREST_SIDE = 'M27 11C27.3 9.8 27.9 8.7 28.7 7.9C29.3 8.8 29.8 9.8 30.1 10.8Z';
// A short arm, round at the shoulder (so it turns there without a corner showing) and at the paw, with three claws.
const ARM = 'M18.9 34.2C18 37.4 17 40.6 16.8 43.7C16.6 46 18 47.4 19.8 47.3C21.6 47.2 22.6 46.2 22.4 45.1C22.6 42 23.8 38.8 25.1 35.8C25.8 33.8 24.4 31.8 22 31.8C20.4 31.8 19.2 32.8 18.9 34.2Z';
const ARM_CLAWS = 'M18 46.6L17.7 47.4M19.9 47.2L19.9 48M21.7 46.6L22 47.3';

// The cross face: a heavy brow slanting down to the snout, the golden eye cut flat beneath it with the pupil pressed up
// under the lid, and a crease between the brows.
export const DRAGON_GLARE = {
  brow: 'M20.2 15.4C24.2 14.6 28.4 16.4 31.2 19.4C31.6 20.4 30.8 21.2 29.8 20.8C27 19.4 23.8 18.4 20.6 18.4C19.2 18.4 18.8 15.8 20.2 15.4Z',
  eye: 'M21.6 18.8L29.8 21.6C29.6 23.8 27.8 24.8 25.8 24.8C23.2 24.8 21.6 22.6 21.6 18.8Z',
  lines: 'M30.4 18.2C30.9 17.6 31 16.8 30.7 16',
};

function DragonArt({ uid }: { uid: string }) {
  const p = DRAGON;
  const id = (name: string) => `${uid}-dr-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const scale = url('scale');
  const limb = url('limb');
  const pad = url('pad');
  const leg = (x: number) => (
    <>
      <path d={`M${x - 4} 43.4c0-1 .8-1.6 1.8-1.6h4.4c1 0 1.8.6 1.8 1.6l-.4 13.4c0 1.2-.6 2.2-1.4 2.8h-4.4c-.8-.6-1.4-1.6-1.4-2.8Z`} fill={limb} />
      <ellipse cx={x} cy="60" rx="4.9" ry="2.5" fill={limb} />
      <path d={`M${x - 1.5} 60.4v1.3M${x + 1.5} 60.4v1.3`} {...round} stroke={p.scaleDeeper} strokeWidth="0.5" opacity="0.6" />
      {[-2.9, 0, 2.9].map((dx) => (
        <ellipse key={dx} cx={x + dx} cy={dx ? 61.9 : 62.3} rx="0.8" ry="0.6" fill={p.claw} />
      ))}
    </>
  );
  return (
    <>
      <EyeClips uid={uid} eyes={dragonEyes} />
      <defs>
        <radialGradient id={id('scale')} cx="0.35" cy="0.25" r="0.85">
          <stop offset="0" stopColor={p.scaleLight} />
          <stop offset="0.55" stopColor={p.scale} />
          <stop offset="1" stopColor={p.scaleDeep} />
        </radialGradient>
        <linearGradient id={id('limb')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.scaleLight} />
          <stop offset="0.45" stopColor={p.scale} />
          <stop offset="1" stopColor={p.scaleDeep} />
        </linearGradient>
        <radialGradient id={id('belly')} cx="0.4" cy="0.28" r="0.85">
          <stop offset="0" stopColor={p.bellyLight} />
          <stop offset="0.55" stopColor={p.belly} />
          <stop offset="1" stopColor={p.bellyShade} />
        </radialGradient>
        <radialGradient id={id('snout')} cx="0.42" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.snoutLight} />
          <stop offset="1" stopColor={p.snout} />
        </radialGradient>
        <linearGradient id={id('wing')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.wingLight} />
          <stop offset="0.6" stopColor={p.wing} />
          <stop offset="1" stopColor={p.wingDeep} />
        </linearGradient>
        <linearGradient id={id('horn')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.hornLight} />
          <stop offset="0.5" stopColor={p.horn} />
          <stop offset="1" stopColor={p.hornDeep} />
        </linearGradient>
        <linearGradient id={id('crest')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.crestLight} />
          <stop offset="0.5" stopColor={p.crest} />
          <stop offset="1" stopColor={p.crestDeep} />
        </linearGradient>
        <radialGradient id={id('iris')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.irisLight} />
          <stop offset="0.5" stopColor={C.marigold} />
          <stop offset="1" stopColor={p.irisDeep} />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={p.blush} />
          <stop offset="1" stopColor={p.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('pad')} cx="0.42" cy="0.35" r="0.75">
          <stop offset="0" stopColor={p.pad} />
          <stop offset="1" stopColor={p.padDeep} />
        </radialGradient>
        <radialGradient id={id('smoke')} cx="0.38" cy="0.34" r="0.75">
          <stop offset="0" stopColor={C.white} />
          <stop offset="0.6" stopColor={p.smoke} />
          <stop offset="1" stopColor={p.smokeRim} />
        </radialGradient>
        {[0, 1].map((i) => (
          <clipPath id={id(`glare-${i}`)} key={i}>
            <path d={i ? mirror(DRAGON_GLARE.eye) : DRAGON_GLARE.eye} />
          </clipPath>
        ))}
        <radialGradient id={id('shadow')}>
          <stop offset="0" stopColor={C.deep} stopOpacity="0.3" />
          <stop offset="1" stopColor={C.deep} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="av-shadow" cx="32" cy="61.6" rx="18" ry="2.2" fill={url('shadow')} />
      <g className="av-body">
        <g className="av-stance" opacity="0">
          <g className="av-step av-step-left">{leg(26)}</g>
          <g className="av-step av-step-right">{leg(38)}</g>
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="av-up">
              {/* Its wings, behind its shoulders. */}
              {[0, 1].map((i) => {
                const m = (d: string) => (i ? mirror(d) : d);
                return (
                  <g className={`av-wing av-wing-${i ? 'right' : 'left'}`} key={i}>
                    <g className="dr-flap">
                      <path d={m(WING)} fill={url('wing')} />
                      <path d={m(WING_FINGERS)} {...round} stroke={p.wingDeep} strokeWidth="0.7" />
                      <path d={m(WING_ARM)} {...round} stroke={i ? p.scaleDeep : p.scale} strokeWidth="1.6" />
                      <path d={m(WING_CLAW)} fill={p.claw} />
                    </g>
                  </g>
                );
              })}
              {/* Its tail, from behind it, out along the ground and curling up to a coral spade. */}
              <g className="dr-tail">
                <path d="M40.4 59.4C46.4 61.2 52.4 60.8 55 57.2C56.6 55 56.8 52.6 56.2 49.4L54.4 49.6C54.8 52.6 54.4 54.4 53 55.6C50.4 57.8 46 57.6 41.4 54.8Z" fill={scale} />
                <path d="M46 59.6C50.2 59.8 53.2 58.6 54.8 55.8" {...round} stroke={p.scaleDeep} strokeWidth="0.6" opacity="0.5" />
                <g className="dr-tip">
                  <path d={SPADE} fill={url('crest')} />
                  <path d="M55.3 45V48.6" {...round} stroke={p.crestDeep} strokeWidth="0.5" opacity="0.55" />
                </g>
              </g>
              <path d="M32 28.4C22.4 28.4 16 37.2 16 46.8C16 54.6 21 59.4 32 59.4C43 59.4 48 54.6 48 46.8C48 37.2 41.6 28.4 32 28.4Z" fill={scale} />
              <path d="M17.6 52.6C19.8 57 24.8 59.4 32 59.4C39.2 59.4 44.2 57 46.4 52.6C42.6 55.2 37.6 56.4 32 56.4C26.4 56.4 21.4 55.2 17.6 52.6Z" fill={p.scaleDeep} opacity="0.45" />
              {/* Its pale belly, crossed with stripes. */}
              <path d="M32 34.4C26.6 34.4 23 40.4 23 46.8C23 53.4 26.6 57.8 32 57.8C37.4 57.8 41 53.4 41 46.8C41 40.4 37.4 34.4 32 34.4Z" fill={url('belly')} />
              <path d="M25 39.8Q32 41.6 39 39.8M23.8 44Q32 46 40.2 44M23.4 48.4Q32 50.4 40.6 48.4M24.4 52.8Q32 54.6 39.6 52.8" {...round} stroke={p.stripe} strokeWidth="0.75" />
              <g className="av-seat">
                {/* Its haunches, and its feet with lilac soles and claws. */}
                <ellipse cx="21.2" cy="53.4" rx="6.4" ry="6" fill={scale} />
                <ellipse cx="42.8" cy="53.4" rx="6.4" ry="6" fill={scale} />
                <g className="av-stomp">
                  <ellipse cx="19.8" cy="56.4" rx="5.8" ry="5" transform="rotate(-16 19.8 56.4)" fill={scale} />
                  <ellipse cx="19" cy="57.4" rx="2.8" ry="2.4" fill={pad} />
                  <circle cx="16" cy="53.8" r="0.95" fill={pad} />
                  <circle cx="18.6" cy="52.9" r="0.95" fill={pad} />
                  <circle cx="21.3" cy="53.4" r="0.95" fill={pad} />
                  <path d="M15.6 52.4L15.3 51.6M18.4 51.5L18.3 50.7M21.5 51.9L21.6 51.1" {...round} stroke={p.claw} strokeWidth="0.95" />
                </g>
                <ellipse cx="44.2" cy="56.4" rx="5.8" ry="5" transform="rotate(16 44.2 56.4)" fill={scale} />
                <ellipse cx="45" cy="57.4" rx="2.8" ry="2.4" fill={pad} />
                <circle cx="48" cy="53.8" r="0.95" fill={pad} />
                <circle cx="45.4" cy="52.9" r="0.95" fill={pad} />
                <circle cx="42.7" cy="53.4" r="0.95" fill={pad} />
                <path d={mirror('M15.6 52.4L15.3 51.6M18.4 51.5L18.3 50.7M21.5 51.9L21.6 51.1')} {...round} stroke={p.claw} strokeWidth="0.95" />
              </g>
              <g className="av-arms">
                <g className="av-arm-left">
                  <path d={ARM} fill={scale} />
                  <path d={ARM_CLAWS} {...round} stroke={p.claw} strokeWidth="1.05" />
                  <g className="av-palm" opacity="0">
                    <ellipse cx="19.8" cy="44.2" rx="2" ry="1.7" fill={pad} />
                    <path d="M18.2 46.1h.01M19.8 46.6h.01M21.4 46.1h.01" {...round} stroke={p.padDeep} strokeWidth="1.1" />
                  </g>
                </g>
                <g className="av-arm-right">
                  <path d={mirror(ARM)} fill={scale} />
                  <path d={mirror(ARM_CLAWS)} {...round} stroke={p.claw} strokeWidth="1.05" />
                </g>
              </g>
              {/* Cross: arms folded over its chest, elbows out past its sides; the forearm on top ends in a paw tucked
                  under the other arm, claws curled over it, and the other paw's claws peek out at the far side. */}
              <g className="av-crossed" opacity="0">
                <path d="M21.4 33.6C17.6 35 15 38.6 15 42.4C15 45.6 17.2 47.6 20.4 47.4C24.6 47.2 28.4 46.4 32.4 47C36.6 47.6 40.2 48.2 43.8 47.8C47.2 47.4 49 45.4 49 42.4C49 38.6 46.4 35 42.6 33.6Z" fill={scale} />
                <path d="M24.4 39C28.8 37.6 34 37.4 37 38C39.4 38.6 39.8 41 38.2 43.2C37.2 44.6 35.6 45.6 33.6 46.2" {...round} stroke={p.scaleDeep} strokeWidth="0.7" />
                <path d="M39.4 39.2L40.6 38.9M39.8 41.1L41 41.1M39.2 43L40.3 43.4M24.2 39.6L23 39.5M23.9 41.6L22.8 41.8" {...round} stroke={p.claw} strokeWidth="1.05" />
              </g>
            </g>
            {/* Napping, curled up: its body lying behind its head with its wing folded on its back and a haunch at the
                far end, and its tail wrapped round the front, the spade tip curled up beyond its head. */}
            <g className="av-nap" opacity="0">
              <path d="M51.2 42.4L53.8 39.8L54.6 43.8ZM55.2 44.8L58.4 44L57.4 47.6ZM57.6 48.8L59.8 49.4L58.2 52Z" fill={url('crest')} />
              <path d="M22 61H50.6C55.4 61 58.6 57.6 58.6 53C58.6 46.8 54.2 41.8 47.6 41.2C41.6 40.6 35.4 42 30.6 44.6C25 47.6 21 51.6 20.4 56C20.1 58.6 20.6 61 22 61Z" fill={scale} />
              <path d="M24 59.2C32 60.4 44 60.4 52.4 58.8C55.6 58 57.8 56.6 58.6 54.6C57.8 58.6 54.6 61 50.6 61H22C22.4 60.2 23 59.2 24 59.2Z" fill={p.scaleDeep} opacity="0.5" />
              {/* The tail, from behind the haunch round the front along the ground. */}
              <path d="M58.4 54.2C58.4 58.8 55 61.4 49 61.4H14.6C11.8 61.4 9.4 60.6 8.2 58.8L9.6 57.6C10.6 58.2 12.2 58.4 14.2 58.4H47.8C53 58.4 56 57.4 56.8 54Z" fill={limb} />
              <path d="M10 57.9C11 58.4 12.4 58.6 14.2 58.6H47.8C52.6 58.6 55.6 57.6 56.6 54.6" {...round} stroke={p.scaleDeeper} strokeWidth="0.6" opacity="0.45" />
              <path d="M14.6 59.6H46" {...round} stroke={p.scaleLight} strokeWidth="0.6" opacity="0.8" />
              <ellipse cx="49.4" cy="52" rx="7.4" ry="7" fill={scale} />
              <path d="M42.6 55C43.8 58 46.6 59.4 49.8 59.4" {...round} stroke={p.scaleDeep} strokeWidth="0.6" opacity="0.5" />
              <ellipse cx="46.6" cy="58.4" rx="4.4" ry="2.3" fill={limb} />
              <path d="M42.6 57.6L41.8 57.4M42.3 58.7L41.5 58.8M42.7 59.8L42 60.1" {...round} stroke={p.claw} strokeWidth="0.9" />
              {/* Its wing folded on its back. */}
              <path d="M32.8 45.6C36 42 40 39.8 44.4 39.2C47.6 38.8 51 39.6 53.4 41.4Q52 43 52.4 45.2Q50 45 49 47.2Q46.6 46.2 45 48.4C41.6 46.2 37.4 45.4 32.8 45.6Z" fill={url('wing')} />
              <path d="M44.4 39.6Q48.6 41.4 52.4 45M44.4 39.6Q46.8 43 49 46.8M44.4 39.6Q44.8 44 45 48" {...round} stroke={p.wingDeep} strokeWidth="0.6" />
              <path d="M33.4 45C36.6 42 40.4 40.2 44.4 39.6" {...round} stroke={p.scale} strokeWidth="1.5" />
              <path d="M44 39.4Q44.4 38 45.4 37.4Q45.2 38.6 45.2 39.4Z" fill={p.claw} />
              <g className="av-dream">
                <path d={SPADE} transform="translate(8.8 58) rotate(-24) scale(0.82) translate(-55.3 -50)" fill={url('crest')} />
              </g>
            </g>
            <g className="av-head">
              {[0, 1].map((i) => {
                const m = (d: string) => (i ? mirror(d) : d);
                return (
                  <g className={`av-ear av-ear-${i ? 'right' : 'left'}`} key={i}>
                    <path d={m(FIN)} fill={url('wing')} />
                    <path d={m(FIN_SPINES)} {...round} stroke={p.scaleDeep} strokeWidth="0.75" />
                  </g>
                );
              })}
              {[0, 1].map((i) => {
                const m = (d: string) => (i ? mirror(d) : d);
                return (
                  <g key={i}>
                    <path d={m(HORN)} fill={url('horn')} />
                    <path d={m(HORN_RIDGES)} {...round} stroke={p.hornDeep} strokeWidth="0.55" opacity="0.7" />
                    <path d={m(HORN_GLEAM)} {...round} stroke={p.hornLight} strokeWidth="0.55" opacity="0.8" />
                  </g>
                );
              })}
              <path d={`M29.8 10C30.4 8.2 31.2 6.6 32 5.4C32.8 6.6 33.6 8.2 34.2 10Z${CREST_SIDE}${mirror(CREST_SIDE)}`} fill={url('crest')} />
              <path d="M32 8.6C41.6 8.6 49 14.6 49 22.4C49 29.6 42 34.6 32 34.6C22 34.6 15 29.6 15 22.4C15 14.6 22.4 8.6 32 8.6Z" fill={scale} />
              <path d="M16.6 27.6C19.2 31.8 25 34.6 32 34.6C39 34.6 44.8 31.8 47.4 27.6C43.6 30.4 38.2 31.8 32 31.8C25.8 31.8 20.4 30.4 16.6 27.6Z" fill={p.scaleDeep} opacity="0.4" />
              <g className="av-face">
                <ellipse cx="32" cy="29" rx="7.6" ry="4.6" fill={url('snout')} />
                <g className="av-calm">
                  <ellipse cx="25.2" cy="20.4" rx="4.7" ry="5" fill={p.scaleDeep} opacity="0.28" />
                  <ellipse cx="38.8" cy="20.4" rx="4.7" ry="5" fill={p.scaleDeep} opacity="0.28" />
                </g>
                <Eyes uid={uid} eyes={dragonEyes} iris={url('iris')} ring={p.scaleDeeper} />
                <path className="av-happy" d="M22 21.2Q25.2 17.2 28.4 21.2M35.6 21.2Q38.8 17.2 42 21.2" {...round} stroke={p.ink} strokeWidth="1.7" />
                <path className="av-shut" opacity="0" d="M21.8 20.4Q25.2 23.6 28.6 20.4M35.4 20.4Q38.8 23.6 42.2 20.4" {...round} stroke={p.ink} strokeWidth="1.4" />
                <g className="av-glare" opacity="0">
                  {[0, 1].map((i) => (
                    <g className="av-eye" key={i}>
                      <path d={i ? mirror(DRAGON_GLARE.eye) : DRAGON_GLARE.eye} fill={url('iris')} stroke={p.scaleDeeper} strokeWidth="0.8" />
                      <g clipPath={url(`glare-${i}`)}>
                        <g className={i ? 'av-look-right' : 'av-look-left'}>
                          <ellipse cx={i ? 38.2 : 25.8} cy="21.8" rx="1.6" ry="2" fill={C.ink} />
                          <circle cx={i ? 38.8 : 26.4} cy="21.4" r="0.45" fill={p.light} />
                        </g>
                      </g>
                    </g>
                  ))}
                  <path d={DRAGON_GLARE.brow} fill={p.scaleDeeper} />
                  <path d={mirror(DRAGON_GLARE.brow)} fill={p.scaleDeeper} />
                  <path d={`${DRAGON_GLARE.lines}${mirror(DRAGON_GLARE.lines)}`} {...round} stroke={p.scaleDeeper} strokeWidth="0.55" />
                </g>
                <g className="av-blush">
                  <ellipse cx="20.2" cy="26.4" rx="2.8" ry="1.75" fill={url('blush')} opacity="0.6" />
                  <ellipse cx="43.8" cy="26.4" rx="2.8" ry="1.75" fill={url('blush')} opacity="0.6" />
                </g>
                <ellipse cx="29.5" cy="27.3" rx="0.85" ry="0.6" transform="rotate(20 29.5 27.3)" fill={p.scaleDeeper} />
                <ellipse cx="34.5" cy="27.3" rx="0.85" ry="0.6" transform="rotate(-20 34.5 27.3)" fill={p.scaleDeeper} />
                <ellipse cx="30.4" cy="25.6" rx="1.6" ry="0.5" fill={p.light} opacity="0.5" />
                <g className="av-smile">
                  <path d="M28.6 30.9Q32 33.2 35.4 30.9" {...round} stroke={p.ink} strokeWidth="0.9" />
                  <path d="M33.3 31.95L34 33.4L34.6 31.7Z" fill={p.light} />
                </g>
                <g className="av-grin" opacity="0">
                  <path d="M28.4 30.6Q32 31.5 35.6 30.6Q35 34.4 32 34.4Q29 34.4 28.4 30.6Z" fill={p.ink} />
                  <path d="M30.2 33.6Q32 32.5 33.8 33.6Q33 34.3 32 34.3Q31 34.3 30.2 33.6Z" fill={p.tongue} />
                  <path d="M33.3 31.2L34 32.7L34.7 31Z" fill={p.light} />
                </g>
                <g className="av-frown" opacity="0">
                  <path d="M29.4 32.8Q32 30.8 34.6 32.8" {...round} stroke={p.ink} strokeWidth="1" />
                  <path d="M33.4 32L33.8 33.3L34.4 32.4Z" fill={p.light} />
                </g>
                {/* A smoke ring, blown while it hums. */}
                <ellipse className="dr-ring" opacity="0" cx="37.6" cy="31" rx="1.5" ry="1.15" fill="none" stroke={p.smoke} strokeWidth="0.9" />
                {/* Napping: a little puff of smoke at its nose, swelling as it breathes out. */}
                <g className="av-bubble" opacity="0">
                  <circle cx="37.8" cy="28.6" r="2.1" fill={url('smoke')} />
                  <circle cx="40.8" cy="26.8" r="2.8" fill={url('smoke')} />
                  <circle cx="42.6" cy="29.8" r="2" fill={url('smoke')} />
                </g>
              </g>
              {/* Puffs of smoke from its nostrils. */}
              <g className="av-puff">
                <g className="dr-puff dr-puff-left" opacity="0">
                  <circle cx="27.6" cy="28" r="1.2" fill={url('smoke')} />
                  <circle cx="25.6" cy="27.2" r="1.6" fill={url('smoke')} />
                  <circle cx="24.4" cy="28.8" r="1.1" fill={url('smoke')} />
                </g>
                <g className="dr-puff dr-puff-right" opacity="0">
                  <circle cx="36.4" cy="28" r="1.2" fill={url('smoke')} />
                  <circle cx="38.4" cy="27.2" r="1.6" fill={url('smoke')} />
                  <circle cx="39.6" cy="28.8" r="1.1" fill={url('smoke')} />
                </g>
              </g>
            </g>
            {/* Napping: its front paws under its chin, claws out. */}
            <g className="av-nap-front" opacity="0">
              <ellipse cx="17.4" cy="57" rx="4.6" ry="3.4" transform="rotate(-8 17.4 57)" fill={scale} />
              <ellipse cx="29.6" cy="57.6" rx="4.6" ry="3.4" transform="rotate(6 29.6 57.6)" fill={scale} />
              <path d="M14.6 59.6L14.2 60.6M16.8 60.2L16.7 61.2M19 60L19.2 61M27.2 60.4L27 61.4M29.4 60.9L29.5 61.9M31.6 60.6L32 61.5" {...round} stroke={p.claw} strokeWidth="1" />
            </g>
            <g className="av-zzz" opacity="0">
              <path d="M48.2 5.4h2.6l-2.6 3h2.6" {...round} stroke={C.steel} strokeWidth="1.6" />
              <path d="M52.2.6h3.2l-3.2 3.6h3.2" {...round} stroke={C.steel} strokeWidth="1.8" />
              <path d="M56.2-4h3.8l-3.8 4.2h3.8" {...round} stroke={C.steel} strokeWidth="2" />
            </g>
            <g className="av-notes" opacity="0">
              <g>
                <ellipse cx="53.4" cy="9" rx="1.5" ry="1.1" transform="rotate(-22 53.4 9)" fill={C.marigold} />
                <path d="M54.7 8.5V3.4q1.7.5 2.3 2.3" {...round} stroke={C.marigold} strokeWidth="0.9" />
              </g>
              <g>
                <ellipse cx="58.2" cy="3.6" rx="1.3" ry="0.95" transform="rotate(-22 58.2 3.6)" fill={C.marigold} />
                <path d="M59.3 3.2V-1.2q1.5.4 2 2" {...round} stroke={C.marigold} strokeWidth="0.8" />
              </g>
            </g>
          </g>
        </g>
      </g>
    </>
  );
}

export const companion: Avatar = {
  id: 'dragon',
  name: 'Dragon',
  about: 'Little and fiery',
  eyes: dragonEyes,
  travel: { x: 1.1, y: 1 },
  dilate: { x: 0.2, y: 0.15 },
  pivot: [32, 34],
  Art: DragonArt,
  lively: true,
  glow: true,
};
