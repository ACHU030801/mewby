import type { ReactNode } from 'react';
import { CAT_COLORS } from '../catArt';

// The companions: the characters that can live in the quick-note bubble and the binder's sidebar. Each one is an
// original drawing on Mewby's 64-unit grid, built from parts with shared class names, so both engines that animate
// them (floating/Cat.tsx in the bubble, src/components/AppMark.tsx in the sidebar) and the motion in
// src/styles/avatars.css work for every one of them:
//
//   av-body    the whole figure: the bubble's hop             av-head    what turns toward the pointer (sidebar)
//   av-face    features that slide further than the head      av-back    marks that slide the other way (stripes)
//   av-ear     ears and tufts: perk and flick                 av-eye     one eye: blinks
//   av-look-left / av-look-right  what follows the pointer inside each eye, with av-pupil, which widens
//   av-eyes    both eyes, hidden while av-happy shows         av-happy   the eyes when a note is filed
//   av-fur     navy fur (av-fur-line on a stroke, the tail): lightens under the pointer in the bubble
//
// Each also has a touch of its own: av-tail, av-tongue, av-sparkle, av-wing-left / av-wing-right, av-brow, av-nose,
// av-leaf, av-throat, av-puff, av-antenna, av-glow, av-heart, av-love, av-cheek, av-mane. The whole panda has the
// parts of its life in the bubble too (see SittingPandaArt).
// All of them share Mewby's family look: Pressboard Navy, Marigold eyes, accents from the tab stocks (Tomato, Marigold,
// Jade, Plum), and the same flat shapes with no outlines. The ginger kitten and the rider have palettes of their own
// (drawn from pictures the user gave) and soft gradients, and the whole panda is painted with gradients too; those
// three leave out av-fur, which turns fur navy under the pointer.

//
// Each companion lives in its own folder here (art.tsx: its drawing and its entry); this file holds what they share.

export type AvatarId =
  | 'cat'
  | 'ginger'
  | 'orange'
  | 'rider'
  | 'dog'
  | 'princess'
  | 'snake'
  | 'owl'
  | 'fox'
  | 'bunny'
  | 'sitting-panda'
  | 'penguin'
  | 'frog'
  | 'dragon'
  | 'robot'
  | 'bear'
  | 'hamster'
  | 'unicorn'
  | 'guy'
  | 'gal'
  | 'swimmer';

export interface EyeSpec {
  cx: number;
  cy: number;
  /** The iris; an eye without a pupil (the princess) is a single dot of this size, moving as a whole. */
  rx: number;
  ry: number;
  pupil?: { rx: number; ry: number };
  glint: { dx: number; dy: number; r: number };
  /** A second, smaller sparkle low in the eye, opposite the glint. */
  glint2?: { dx: number; dy: number; r: number };
}

export type Gait = 'biped' | 'quadruped' | 'hop' | 'waddle' | 'slither';

export interface Avatar {
  id: AvatarId;
  name: string;
  /**
   * The name it goes by until the user gives it one, in place of Mewby (src/lib/companionNames.ts): only a companion
   * the user named when asking for it has one (Orange).
   */
  ownName?: string;
  /** One line for the picker. */
  about: string;
  eyes: EyeSpec[];
  /** How far a pupil travels at full gaze, and how much it widens, in grid units; where the head turns about. */
  travel: { x: number; y: number };
  dilate: { x: number; y: number };
  pivot: [number, number];
  Art: (props: { uid: string }) => ReactNode;
  /**
   * A life of its own in the bubble (floating/Cat.tsx): it strolls a little way and back, naps, grins and gets cross
   * at a habit left waiting. Its drawing has the parts for it; desktop/main.mjs lets every companion stroll (WALKERS).
   */
  lively?: boolean;
  /**
   * How it gets about when it strolls, each its natural way (floating/companions/life.css and its own life.css): on two
   * feet (biped, the default), on four legs seen from the side (quadruped), in hops (hop), with a side-to-side waddle
   * (waddle), or slithering (slither). Cat.tsx puts it on the drawing as gait-<kind>.
   */
  gait?: Gait;
  /** In the bubble, a soft glow around it on a dark desktop, in place of the faint hard rim (floating/Cat.tsx). */
  glow?: boolean;
}

export const C = {
  ...CAT_COLORS,
  deep: '#121729',
  raised: '#262f4f',
  feather: '#3b4875',
  white: '#ffffff',
  jade: '#36a872',
  jadeDeep: '#227a4e',
  plum: '#a06bdb',
  cobalt: '#4a7df0',
  skin: '#f6d4ba',
  skinShade: '#e8b893',
  lip: '#c9553a',
  disc: '#e9ecf5',
  foxDeep: '#c64b2d',
  cream: '#fff4ec',
  pink: '#f0a08b',
  panda: '#f3f4f8',
  pandaShade: '#dfe3ec',
  bamboo: '#5cbf8a',
  frogLight: '#86d3aa',
  plumDeep: '#7a45c2',
  plumLight: '#cdaef2',
  belly: '#f8dca4',
  smoke: '#c9cfdf',
  steel: '#8a93b0',
  steelLight: '#a9b0c8',
  steelDeep: '#6b7493',
  bear: '#9b6a4b',
  bearDeep: '#7d5239',
  bearLight: '#ebc8a6',
  hamster: '#f3ac4f',
  hamsterDeep: '#d98a2b',
  seed: '#3b4875',
  unicorn: '#f8f5fc',
  unicornShade: '#ece2f4',
  muzzlePink: '#f6dbe6',
  marigoldDeep: '#d38f1c',
};

/** Clip paths that keep each pupil inside its iris. */
export function EyeClips({ uid, eyes }: { uid: string; eyes: EyeSpec[] }) {
  return (
    <defs>
      {eyes.map((e, i) =>
        e.pupil ? (
          <clipPath id={`${uid}-eye-${i}`} key={i}>
            <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} />
          </clipPath>
        ) : null,
      )}
    </defs>
  );
}

/** Both eyes: the iris, the pupil that follows the pointer inside it, and a fixed glint. */
export function Eyes({
  uid,
  eyes,
  iris = C.marigold,
  ring,
  dot = C.ink,
}: {
  uid: string;
  eyes: EyeSpec[];
  iris?: string;
  ring?: string;
  /** The colour of an eye without a pupil. */
  dot?: string;
}) {
  return (
    <g className="av-eyes">
      {eyes.map((e, i) => {
        const look = i ? 'av-look-right' : 'av-look-left';
        const glint = (
          <>
            <circle cx={e.cx + e.glint.dx} cy={e.cy + e.glint.dy} r={e.glint.r} fill={C.white} />
            {e.glint2 && <circle cx={e.cx + e.glint2.dx} cy={e.cy + e.glint2.dy} r={e.glint2.r} fill={C.white} opacity="0.8" />}
          </>
        );
        return (
          <g className="av-eye" key={i}>
            {e.pupil ? (
              <>
                <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={iris} stroke={ring} strokeWidth={ring ? 0.9 : undefined} />
                <g clipPath={`url(#${uid}-eye-${i})`}>
                  <g className={look}>
                    <ellipse className="av-pupil" cx={e.cx} cy={e.cy} rx={e.pupil.rx} ry={e.pupil.ry} fill={C.ink} />
                  </g>
                </g>
                {glint}
              </>
            ) : (
              <g className={look}>
                <ellipse className="av-pupil" cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={dot} />
                {glint}
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

export const round = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/**
 * A path of absolute M, L, C and Q points, mirrored across the figure's middle (x = 32). It flips every other number,
 * so it only works where numbers come in x, y pairs: not with H or V (one number each), A (seven) or any relative
 * (lowercase) command. Write those with L, or mirror them by hand.
 */
export const mirror = (d: string) => {
  let i = 0;
  return d.replace(/-?\d*\.?\d+/g, (n) => (i++ % 2 ? n : String(+(64 - Number(n)).toFixed(2))));
};
