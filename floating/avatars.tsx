import type { CSSProperties, ReactNode } from 'react';
import { CAT, CAT_COLORS } from './catArt';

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

export type AvatarId =
  | 'cat'
  | 'sitting-cat'
  | 'ginger'
  | 'rider'
  | 'dog'
  | 'princess'
  | 'snake'
  | 'owl'
  | 'fox'
  | 'bunny'
  | 'panda'
  | 'sitting-panda'
  | 'penguin'
  | 'frog'
  | 'dragon'
  | 'robot'
  | 'bear'
  | 'hamster'
  | 'unicorn';
export const DEFAULT_AVATAR: AvatarId = 'cat';

interface EyeSpec {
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

export interface Avatar {
  id: AvatarId;
  name: string;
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
   * at a habit left waiting. Its drawing has the parts for it; desktop/main.mjs lets only these ids stroll (WALKERS).
   */
  lively?: boolean;
  /** In the bubble, a soft glow around it on a dark desktop, in place of the faint hard rim (floating/Cat.tsx). */
  glow?: boolean;
}

const C = {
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
function EyeClips({ uid, eyes }: { uid: string; eyes: EyeSpec[] }) {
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
function Eyes({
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

const round = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/* ---------- Mewby, the cat: the original head, the same shapes as the app icon ---------- */

const catEyes: EyeSpec[] = CAT.eyes.map((cx) => ({
  cx,
  cy: CAT.eye.cy,
  rx: CAT.eye.irisRx,
  ry: CAT.eye.irisRy,
  pupil: { rx: CAT.eye.pupilRx, ry: CAT.eye.pupilRy },
  glint: { dx: CAT.eye.glintDx, dy: CAT.eye.glintY - CAT.eye.cy, r: CAT.eye.glintR },
}));

function CatArt({ uid }: { uid: string }) {
  const m = CAT.muzzle;
  return (
    <>
      <EyeClips uid={uid} eyes={catEyes} />
      <g className="av-body">
        <g className="av-head">
          <g className="av-ear av-ear-left">
            <path className="av-fur" d={CAT.earLeft} fill={C.fur} />
            <path d={CAT.innerEarLeft} fill={C.tomato} />
          </g>
          <g className="av-ear av-ear-right">
            <path className="av-fur" d={CAT.earRight} fill={C.fur} />
            <path d={CAT.innerEarRight} fill={C.marigold} />
          </g>
          <path className="av-fur" d={CAT.head} fill={C.fur} />
          <path className="av-back" d={CAT.stripes} {...round} stroke={C.stripe} strokeWidth="2" />
          <g className="av-face">
            <Eyes uid={uid} eyes={catEyes} />
            <path className="av-happy" d={CAT.happyEyes} {...round} stroke={C.marigold} strokeWidth="2.4" />
            <ellipse cx={m.cx} cy={m.cy} rx={m.rx} ry={m.ry} fill={C.white} />
            <path d={CAT.nose} fill={C.nose} />
            <path d={CAT.mouth} {...round} stroke={C.fur} strokeWidth="1.2" />
            <path d={CAT.whiskers} {...round} stroke={C.whiskers} strokeWidth="0.9" />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the sitting cat: Mewby, whole, with a tail that swishes ---------- */

const sittingEyes: EyeSpec[] = [26.2, 37.8].map((cx) => ({
  cx,
  cy: 21.6,
  rx: 3.5,
  ry: 3.8,
  pupil: { rx: 1.15, ry: 2.85 },
  glint: { dx: 1.2, dy: -1.5, r: 0.85 },
}));

function SittingCatArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={sittingEyes} />
      <g className="av-body">
        <path className="av-tail av-fur-line" d="M44 56.5c9.6.2 14.6-5.6 13.8-13.6-.5-5.4-3.6-8.6-7-9.2" {...round} stroke={C.fur} strokeWidth="4.6" />
        <path
          className="av-fur"
          d="M23.4 32.6c-7 5.6-10.4 14.4-9 22.2.6 3.4 3.4 5.4 6.8 5.4h21.6c3.4 0 6.2-2 6.8-5.4 1.4-7.8-2-16.6-9-22.2Z"
          fill={C.fur}
        />
        <path d="M32 36.4c4 0 6.4 3.4 6.4 8.2 0 5.2-2.9 9.4-6.4 9.4s-6.4-4.2-6.4-9.4c0-4.8 2.4-8.2 6.4-8.2Z" fill={C.white} />
        <path d="M27 50.6v7.6M37 50.6v7.6" {...round} stroke={C.stripe} strokeWidth="1.4" />
        <ellipse cx="25.4" cy="59.4" rx="4.4" ry="2.4" fill={C.white} />
        <ellipse cx="38.6" cy="59.4" rx="4.4" ry="2.4" fill={C.white} />
        <g className="av-head">
          <g className="av-ear av-ear-left">
            <path className="av-fur" d="M18.4 19.8 19.6 5.4c.1-1.5 1.7-2.1 2.8-1.2l7.8 7.2Z" fill={C.fur} />
            <path d="M21.4 16.2 22.3 8.4l5.1 3.8Z" fill={C.tomato} />
          </g>
          <g className="av-ear av-ear-right">
            <path className="av-fur" d="M45.6 19.8 44.4 5.4c-.1-1.5-1.7-2.1-2.8-1.2l-7.8 7.2Z" fill={C.fur} />
            <path d="M42.6 16.2 41.7 8.4l-5.1 3.8Z" fill={C.marigold} />
          </g>
          <path className="av-fur" d="M32 9.4c8.6 0 15 5.4 15 12.8S40.6 35 32 35 17 29.6 17 22.2 23.4 9.4 32 9.4Z" fill={C.fur} />
          <path className="av-back" d="M28.7 11.8 29.3 14.6M32 11.4V14.4M35.3 11.8 34.7 14.6" {...round} stroke={C.stripe} strokeWidth="1.5" />
          <g className="av-face">
            <Eyes uid={uid} eyes={sittingEyes} />
            <path className="av-happy" d="M23.2 22.8Q26.2 19 29.2 22.8M34.8 22.8Q37.8 19 40.8 22.8" {...round} stroke={C.marigold} strokeWidth="1.8" />
            <ellipse cx="32" cy="28.8" rx="6" ry="4.2" fill={C.white} />
            <path d="M30.5 25.9h3c.5 0 .7.5.4.9l-1.5 1.4a.6.6 0 0 1-.8 0l-1.5-1.4c-.3-.4-.1-.9.4-.9Z" fill={C.nose} />
            <path d="M32 27.5v.8m0 0c-.5 1-1.7 1.2-2.5.6m2.5-.6c.5 1 1.7 1.2 2.5.6" {...round} stroke={C.fur} strokeWidth="0.9" />
            <path d="M26 28.2 19.6 27M26.2 30 19.9 30.6M38 28.2 44.4 27M37.8 30 44.1 30.6" {...round} stroke={C.whiskers} strokeWidth="0.7" />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the dog: floppy ears, a white blaze, tan brows, a tongue when happy ---------- */

const dogEyes: EyeSpec[] = [24.6, 39.4].map((cx) => ({
  cx,
  cy: 29.4,
  rx: 4.1,
  ry: 4.3,
  pupil: { rx: 2.3, ry: 2.45 },
  glint: { dx: 1.4, dy: -1.6, r: 1.05 },
}));

function DogArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={dogEyes} />
      <g className="av-body">
        <g className="av-head">
          <path className="av-fur" d="M32 13c12.4 0 21 8.6 21 20.4 0 12.6-9.2 22.6-21 22.6S11 46 11 33.4 19.6 13 32 13Z" fill={C.fur} />
          <path d="M32 17.6c1.7 0 2.5 1.4 2.5 3.5v10.4h-5v-10.4c0-2.1.8-3.5 2.5-3.5Z" fill={C.white} />
          <g className="av-ear av-ear-left">
            <path
              d="M20.8 15.4c-7-1.6-14.4 2.8-15.6 11.8-.9 6.6 1.2 12.8 4.8 14.6 3.4 1.7 6.6-1.2 8-6.6l3.6-12.8c.8-3.2.9-5.6-.8-7Z"
              fill={C.deep}
            />
          </g>
          <g className="av-ear av-ear-right">
            <path
              d="M43.2 15.4c7-1.6 14.4 2.8 15.6 11.8.9 6.6-1.2 12.8-4.8 14.6-3.4 1.7-6.6-1.2-8-6.6l-3.6-12.8c-.8-3.2-.9-5.6.8-7Z"
              fill={C.deep}
            />
          </g>
          <g className="av-face">
            <g className="av-brow">
              <ellipse cx="24.2" cy="22.9" rx="2.1" ry="1.25" fill={C.marigold} />
              <ellipse cx="39.8" cy="22.9" rx="2.1" ry="1.25" fill={C.marigold} />
            </g>
            <Eyes uid={uid} eyes={dogEyes} />
            <path className="av-happy" d="M20.6 30.6Q24.6 25.8 28.6 30.6M35.4 30.6Q39.4 25.8 43.4 30.6" {...round} stroke={C.marigold} strokeWidth="2.2" />
            <path d="M32 33.2c7.4 0 12.6 4.2 12.6 9.6 0 5.8-5.6 9.4-12.6 9.4s-12.6-3.6-12.6-9.4c0-5.4 5.2-9.6 12.6-9.6Z" fill={C.white} />
            <path className="av-tongue" d="M29.3 45.4h5.4v2.4c0 1.9-1.2 3.2-2.7 3.2s-2.7-1.3-2.7-3.2Z" fill={C.tomato} />
            <path d="M27.4 37.8c0-1.9 2.1-2.8 4.6-2.8s4.6.9 4.6 2.8c0 2-2.6 4-4.6 4s-4.6-2-4.6-4Z" fill={C.ink} />
            <ellipse cx="30.5" cy="36.7" rx="1.2" ry="0.6" fill={C.white} opacity="0.55" />
            <path d="M32 41.8v2.4m0 0c-1.1 2-3.9 2.4-5.4.9m5.4-.9c1.1 2 3.9 2.4 5.4.9" {...round} stroke={C.ink} strokeWidth="1.3" />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the princess: navy hair, a marigold crown that sparkles, a plum dress ---------- */

const princessEyes: EyeSpec[] = [26.3, 37.7].map((cx) => ({ cx, cy: 34.6, rx: 2.2, ry: 2.9, glint: { dx: 0.8, dy: -1, r: 0.8 } }));

function PrincessArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={princessEyes} />
      <g className="av-body">
        <path d="M15.4 60c1.7-5.8 7.6-8.6 16.6-8.6s14.9 2.8 16.6 8.6Z" fill={C.plum} />
        <path d="M28.6 45.6h6.8v7c0 1.6-1.5 2.4-3.4 2.4s-3.4-.8-3.4-2.4Z" fill={C.skinShade} />
        <path d="M26.4 52.8q5.6 3.4 11.2 0" {...round} stroke={C.marigold} strokeWidth="1.2" />
        <circle cx="32" cy="55.4" r="1.15" fill={C.marigold} />
        <g className="av-head">
          <path
            className="av-fur"
            d="M32 10.6c-12.8 0-20.4 9.6-20.4 22.4 0 9 1.4 17.2 3.6 23h33.6c2.2-5.8 3.6-14 3.6-23 0-12.8-7.6-22.4-20.4-22.4Z"
            fill={C.fur}
          />
          <path d="M32 18.4c8.6 0 14.6 6.6 14.6 15.4 0 9.2-6.4 15.6-14.6 15.6s-14.6-6.4-14.6-15.6c0-8.8 6-15.4 14.6-15.4Z" fill={C.skin} />
          <path className="av-fur" d="M17.5 31.6c.6-8.6 6.6-14.4 14.5-14.4 7.6 0 13.6 5.4 14.5 13.8-3.7-2.2-7.9-5.6-10.3-9.4-2.6 4.4-10.3 8.6-18.7 10Z" fill={C.fur} />
          <g className="av-ear av-crown">
            <path
              d="M22.6 16.4 21.4 7.4l5.4 4.4L32 5l5.2 6.8 5.4-4.4-1.2 9c-2.6-1.2-5.8-1.9-9.4-1.9s-6.8.7-9.4 1.9Z"
              fill={C.marigold}
            />
            <circle cx="21.4" cy="7.2" r="1.15" fill={C.marigold} />
            <circle cx="32" cy="4.8" r="1.15" fill={C.marigold} />
            <circle cx="42.6" cy="7.2" r="1.15" fill={C.marigold} />
            <circle cx="32" cy="11.6" r="1.7" fill={C.tomato} />
            <circle cx="25.4" cy="12.9" r="1" fill={C.cobalt} />
            <circle cx="38.6" cy="12.9" r="1" fill={C.cobalt} />
          </g>
          <path className="av-sparkle" d="M48 3.6l.9 2.5 2.5.9-2.5.9-.9 2.5-.9-2.5-2.5-.9 2.5-.9Z" fill={C.marigold} />
          <g className="av-face">
            <path d="M23.4 30q2.6-1.4 5.1-.3M35.5 29.7q2.5-1.1 5.1.3" {...round} stroke={C.fur} strokeWidth="1.1" />
            <Eyes uid={uid} eyes={princessEyes} />
            <path d="M24 32.6l-1.5-1.1M40 32.6l1.5-1.1" {...round} stroke={C.ink} strokeWidth="1" />
            <path className="av-happy" d="M23.6 35.4Q26.3 32.4 29 35.4M35 35.4Q37.7 32.4 40.4 35.4" {...round} stroke={C.ink} strokeWidth="1.6" />
            <ellipse cx="22.4" cy="40.4" rx="2.6" ry="1.5" fill={C.tomato} opacity="0.3" />
            <ellipse cx="41.6" cy="40.4" rx="2.6" ry="1.5" fill={C.tomato} opacity="0.3" />
            <path d="M32.2 37.8q-1 2 .3 2.4" {...round} stroke={C.skinShade} strokeWidth="1" />
            <path d="M29.6 43.4q2.4 2 4.8 0" {...round} stroke={C.lip} strokeWidth="1.3" />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the snake: a jade coil, slit eyes, a tongue that flicks ---------- */

const snakeEyes: EyeSpec[] = [25.2, 38.8].map((cx) => ({
  cx,
  cy: 21.8,
  rx: 4.4,
  ry: 4.4,
  pupil: { rx: 1.05, ry: 3.4 },
  glint: { dx: 1.5, dy: -1.6, r: 1 },
}));
const SNAKE_COIL = 'M32 30c0 8-6 10-11.5 13-6 3.3-5.9 10.5.5 13.2 5.5 2.3 17.5 2.4 23-.4 6.6-3.4 6-10.4-.4-12.2';
const SNAKE_TAIL = 'M43.6 43.6c-4.2-1.2-8.2 1-8 4.6';

function SnakeArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={snakeEyes} />
      <g className="av-body">
        <path d={SNAKE_COIL} {...round} stroke={C.jade} strokeWidth="7.4" />
        <path d={SNAKE_TAIL} {...round} stroke={C.jade} strokeWidth="4.4" />
        <path d={SNAKE_COIL} {...round} stroke={C.jadeDeep} strokeWidth="2.2" strokeDasharray="0.01 6.4" />
        <g className="av-head">
          <path
            d="M32 12.4c7.6 0 13.2 4.6 13.2 10.6 0 4.6-3.2 8.2-7.6 10.2-1.8.8-3.6 1.2-5.6 1.2s-3.8-.4-5.6-1.2c-4.4-2-7.6-5.6-7.6-10.2 0-6 5.6-10.6 13.2-10.6Z"
            fill={C.jade}
          />
          <path className="av-back" d="M28.4 15.4q3.6-1.6 7.2 0M30.2 18.4h3.6" {...round} stroke={C.jadeDeep} strokeWidth="1.5" />
          <g className="av-face">
            <Eyes uid={uid} eyes={snakeEyes} />
            <path className="av-happy" d="M21.2 23Q25.2 18.6 29.2 23M34.8 23Q38.8 18.6 42.8 23" {...round} stroke={C.ink} strokeWidth="2" />
            <circle cx="30" cy="28.4" r="0.65" fill={C.jadeDeep} />
            <circle cx="34" cy="28.4" r="0.65" fill={C.jadeDeep} />
            <path d="M27.6 30.6q4.4 2.4 8.8 0" {...round} stroke={C.jadeDeep} strokeWidth="1.2" />
            <path className="av-tongue" d="M32 31.6v4.8m0 0-1.6 2.2m1.6-2.2 1.6 2.2" {...round} stroke={C.tomato} strokeWidth="1.2" />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the owl: ear tufts, a pale face, big marigold eyes, wings that flap ---------- */

const owlEyes: EyeSpec[] = [23.4, 40.6].map((cx) => ({
  cx,
  cy: 30.6,
  rx: 6.2,
  ry: 6.2,
  pupil: { rx: 3.1, ry: 3.1 },
  glint: { dx: 2, dy: -2.2, r: 1.35 },
}));

function OwlArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={owlEyes} />
      <g className="av-body">
        <g className="av-head">
          <g className="av-ear av-ear-left">
            <path className="av-fur" d="M20.4 18.8 14.6 7.8c-.6-1.1-2-.9-2.2.3-.7 3.6-.7 8.4.6 13.2Z" fill={C.fur} />
          </g>
          <g className="av-ear av-ear-right">
            <path className="av-fur" d="M43.6 18.8 49.4 7.8c.6-1.1 2-.9 2.2.3.7 3.6.7 8.4-.6 13.2Z" fill={C.fur} />
          </g>
          <path className="av-fur" d="M32 14c12.4 0 21.6 9.6 21.6 22.4S44.4 59.6 32 59.6 10.4 49.2 10.4 36.4 19.6 14 32 14Z" fill={C.fur} />
          <ellipse cx="32" cy="48.4" rx="10.6" ry="9" fill={C.raised} />
          <path className="av-back" d="M26.8 45.4l1.6 1.4 1.6-1.4M34 45.4l1.6 1.4 1.6-1.4M30.4 50.2l1.6 1.4 1.6-1.4" {...round} stroke={C.feather} strokeWidth="1.1" />
          <g className="av-face">
            <path
              d="M32 25.2c-2.4-3.8-6.2-5.6-10-5.2-5.4.6-9.2 5.2-8.8 10.8.4 5.4 4.8 9.6 10.4 9.6 3.6 0 6.6-1.6 8.4-4.4 1.8 2.8 4.8 4.4 8.4 4.4 5.6 0 10-4.2 10.4-9.6.4-5.6-3.4-10.2-8.8-10.8-3.8-.4-7.6 1.4-10 5.2Z"
              fill={C.disc}
            />
            <Eyes uid={uid} eyes={owlEyes} />
            <path className="av-happy" d="M18.2 31.8Q23.4 25.8 28.6 31.8M35.4 31.8Q40.6 25.8 45.8 31.8" {...round} stroke={C.ink} strokeWidth="2.2" />
            <path d="M29.8 36.6h4.4c.6 0 .9.6.6 1.1l-2.2 3.6c-.3.5-.9.5-1.2 0l-2.2-3.6c-.3-.5 0-1.1.6-1.1Z" fill={C.tomato} />
          </g>
        </g>
        <g className="av-wing av-wing-left">
          <path d="M12.2 32.4c-3.6 5.8-3.8 14.4.2 20.8 1.2 1.8 3.2 1.4 3.6-.6.9-4.6.6-11-1.2-16.6-.6-1.8-1.6-3.2-2.6-3.6Z" fill={C.deep} />
        </g>
        <g className="av-wing av-wing-right">
          <path d="M51.8 32.4c3.6 5.8 3.8 14.4-.2 20.8-1.2 1.8-3.2 1.4-3.6-.6-.9-4.6-.6-11 1.2-16.6.6-1.8 1.6-3.2 2.6-3.6Z" fill={C.deep} />
        </g>
        <ellipse cx="27.6" cy="59.6" rx="2.9" ry="1.6" fill={C.marigold} />
        <ellipse cx="36.4" cy="59.6" rx="2.9" ry="1.6" fill={C.marigold} />
      </g>
    </>
  );
}

/* ---------- the fox: tall dark-tipped ears, a white ruff, a bushy tail curled under the chin ---------- */

const foxEyes: EyeSpec[] = [23.4, 40.6].map((cx) => ({
  cx,
  cy: 32.4,
  rx: 3.7,
  ry: 3.5,
  pupil: { rx: 1.3, ry: 2.8 },
  glint: { dx: 1.3, dy: -1.4, r: 0.9 },
}));

function FoxArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={foxEyes} />
      <g className="av-body">
        <g className="av-tail">
          <path d="M50.4 46.6c7.6 3.6 9.4 10.6 3.4 13.8-5.6 3-17.4 2.8-27.6 2.2-8.6-.5-15.4-1.6-17.6-4.4-1.6-2 .2-4.6 3.4-4 4 .8 10.6 2 17.6 1.8 9.6-.2 17-3 20.8-9.4Z" fill={C.tomato} />
          <path d="M8 58.2c-1.6-2 .2-4.6 3.4-4 2 .4 4.6.9 7.4 1.3-1.4 2.4-1.8 4.8-1 7-4.4-.7-8-2-9.8-4.3Z" fill={C.cream} />
        </g>
        <g className="av-head">
          <g className="av-ear av-ear-left">
            <path d="M12.8 28.6 11.4 6.8c-.1-1.8 1.8-2.8 3.2-1.6l13.4 13.4Z" fill={C.tomato} />
            <path d="M15.4 23.8 14.9 11l8.6 8.2Z" fill={C.cream} />
            <path d="M11.7 11.4 11.4 6.8c-.1-1.8 1.8-2.8 3.2-1.6l3.9 3.9c-2.5.3-4.8 1.1-6.8 2.3Z" fill={C.deep} />
          </g>
          <g className="av-ear av-ear-right">
            <path d="M51.2 28.6 52.6 6.8c.1-1.8-1.8-2.8-3.2-1.6L36 18.6Z" fill={C.tomato} />
            <path d="M48.6 23.8 49.1 11l-8.6 8.2Z" fill={C.cream} />
            <path d="M52.3 11.4 52.6 6.8c.1-1.8-1.8-2.8-3.2-1.6l-3.9 3.9c2.5.3 4.8 1.1 6.8 2.3Z" fill={C.deep} />
          </g>
          <path
            d="M32 16.6c11.6 0 19.6 6.8 21.8 16.6l5.4 7.6c-3.4 1.6-6.4 2.8-9 3.8-3.8 6.8-10.2 10.8-18.2 10.8s-14.4-4-18.2-10.8c-2.6-1-5.6-2.2-9-3.8l5.4-7.6C12.4 23.4 20.4 16.6 32 16.6Z"
            fill={C.tomato}
          />
          <path className="av-back" d="M29.4 19.4q2.6 2.6 5.2 0" {...round} stroke={C.foxDeep} strokeWidth="1.4" />
          <g className="av-face">
            <path
              d="M4.8 40.8c3.4 1.6 6.4 2.8 9 3.8 3.8 6.8 10.2 10.8 18.2 10.8s14.4-4 18.2-10.8c2.6-1 5.6-2.2 9-3.8-5-1.6-10.4-2.6-14.6-1.6-3.4.8-5.6 3.6-7.6 6.6h-10c-2-3-4.2-5.8-7.6-6.6-4.2-1-9.6 0-14.6 1.6Z"
              fill={C.cream}
            />
            <Eyes uid={uid} eyes={foxEyes} ring={C.ink} />
            <path className="av-happy" d="M19.6 33.4Q23.4 29 27.2 33.4M36.8 33.4Q40.6 29 44.4 33.4" {...round} stroke={C.ink} strokeWidth="2" />
            <path d="M29.5 43.6h5c.9 0 1.3 1 .7 1.6l-2.5 2.3c-.4.4-1 .4-1.4 0l-2.5-2.3c-.6-.6-.2-1.6.7-1.6Z" fill={C.ink} />
            <path d="M32 47.6v1.1m0 0c-.6 1.3-2.3 1.6-3.4.8m3.4-.8c.6 1.3 2.3 1.6 3.4.8" {...round} stroke={C.ink} strokeWidth="1.1" />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the bunny: long ears, puffy cheeks, two front teeth, a nose that wiggles ---------- */

const bunnyEyes: EyeSpec[] = [25, 39].map((cx) => ({
  cx,
  cy: 38.6,
  rx: 3.8,
  ry: 4.1,
  pupil: { rx: 2.2, ry: 2.4 },
  glint: { dx: 1.3, dy: -1.5, r: 1 },
}));

function BunnyArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={bunnyEyes} />
      <g className="av-body">
        <g className="av-head">
          <g className="av-ear av-ear-left">
            <path className="av-fur" d="M22.6 27.6c-3.8-6.6-6-15.4-5-21.4.6-3.6 4.2-4.2 6-1 2.8 5.2 4.6 13.6 4.6 21Z" fill={C.fur} />
            <path d="M23.4 22.8c-2.2-4.8-3.4-10.4-2.8-14.4.2-1.6 1.6-1.8 2.4-.4 1.8 3.6 2.8 9.4 2.8 14.4Z" fill={C.pink} />
          </g>
          <g className="av-ear av-ear-right">
            <path className="av-fur" d="M41.4 27.6c3.8-6.6 6-15.4 5-21.4-.6-3.6-4.2-4.2-6-1-2.8 5.2-4.6 13.6-4.6 21Z" fill={C.fur} />
            <path d="M40.6 22.8c2.2-4.8 3.4-10.4 2.8-14.4-.2-1.6-1.6-1.8-2.4-.4-1.8 3.6-2.8 9.4-2.8 14.4Z" fill={C.pink} />
          </g>
          <path className="av-fur" d="M32 22.8c10.8 0 19 7.2 19 16.8S42.8 57.6 32 57.6 13 49.2 13 39.6 21.2 22.8 32 22.8Z" fill={C.fur} />
          <g className="av-face">
            <Eyes uid={uid} eyes={bunnyEyes} />
            <path className="av-happy" d="M21.2 39.8Q25 35 28.8 39.8M35.2 39.8Q39 35 42.8 39.8" {...round} stroke={C.marigold} strokeWidth="2" />
            <ellipse cx="20.6" cy="46.4" rx="2.6" ry="1.5" fill={C.pink} opacity="0.4" />
            <ellipse cx="43.4" cy="46.4" rx="2.6" ry="1.5" fill={C.pink} opacity="0.4" />
            <path d="M29.9 50.2h4.2v2.3c0 .8-.6 1.4-1.4 1.4h-1.4c-.8 0-1.4-.6-1.4-1.4Z" fill={C.white} />
            <path d="M32 51.2v2.6" stroke={C.pandaShade} strokeWidth="0.6" />
            <ellipse cx="29.1" cy="48.6" rx="4" ry="3" fill={C.white} />
            <ellipse cx="34.9" cy="48.6" rx="4" ry="3" fill={C.white} />
            <path className="av-nose" d="M30.5 44.6h3c.6 0 .9.7.5 1.1l-1.5 1.4c-.3.3-.7.3-1 0L30 45.7c-.4-.4-.1-1.1.5-1.1Z" fill={C.pink} />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the panda: navy ears and eye patches, rosy cheeks, a bamboo sprig whose leaves sway ---------- */

const pandaEyes: EyeSpec[] = [24.6, 39.4].map((cx) => ({
  cx,
  cy: 29.8,
  rx: 3.1,
  ry: 3.3,
  pupil: { rx: 1.8, ry: 2 },
  glint: { dx: 1.1, dy: -1.3, r: 0.85 },
}));

function PandaArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={pandaEyes} />
      <g className="av-body">
        <path className="av-fur" d="M13.6 63c0-9.4 7.6-15.4 18.4-15.4S50.4 53.6 50.4 63Z" fill={C.fur} />
        <path d="M24.6 63c0-5.4 3.2-8.6 7.4-8.6s7.4 3.2 7.4 8.6Z" fill={C.panda} />
        <g className="av-leaf">
          <path d="M46.2 38.6c3.8-3.4 8.4-4 11.6-2.4-2 3.4-6.6 5-11.6 2.4ZM45.4 42.6c-4.2-1.6-6.6-5.4-6.2-9 3.8.4 6.6 4 6.2 9Z" fill={C.bamboo} />
        </g>
        <path d="M46 37v26" stroke={C.jade} strokeWidth="3.2" strokeLinecap="round" />
        <path d="M44.4 45.6h3.2M44.4 55h3.2" stroke={C.jadeDeep} strokeWidth="1" strokeLinecap="round" />
        <ellipse cx="45.2" cy="51.4" rx="4.2" ry="3.6" fill={C.deep} />
        <g className="av-head">
          <g className="av-ear av-ear-left">
            <circle cx="15.6" cy="16" r="6.2" fill={C.deep} />
          </g>
          <g className="av-ear av-ear-right">
            <circle cx="48.4" cy="16" r="6.2" fill={C.deep} />
          </g>
          <path d="M32 12.6c11.6 0 20.4 7.6 20.4 17.6S43.6 47.6 32 47.6 11.6 40.2 11.6 30.2 20.4 12.6 32 12.6Z" fill={C.panda} />
          <path d="M14 36.6c2.6 6.6 9.4 11 18 11s15.4-4.4 18-11c-4 3.6-10.4 5.8-18 5.8s-14-2.2-18-5.8Z" fill={C.pandaShade} />
          <g className="av-face">
            <ellipse cx="23.4" cy="30.4" rx="5.6" ry="7" transform="rotate(32 23.4 30.4)" fill={C.fur} />
            <ellipse cx="40.6" cy="30.4" rx="5.6" ry="7" transform="rotate(-32 40.6 30.4)" fill={C.fur} />
            <Eyes uid={uid} eyes={pandaEyes} />
            <path className="av-happy" d="M21.2 31Q24.6 27 28 31M36 31Q39.4 27 42.8 31" {...round} stroke={C.marigold} strokeWidth="1.9" />
            <ellipse cx="17.6" cy="38.2" rx="2.6" ry="1.5" fill={C.tomato} opacity="0.32" />
            <ellipse cx="46.4" cy="38.2" rx="2.6" ry="1.5" fill={C.tomato} opacity="0.32" />
            <path d="M29.4 36.4h5.2c.9 0 1.3 1 .7 1.6l-2.4 2.2c-.4.4-1.1.4-1.5 0L29 38c-.6-.6-.2-1.6.7-1.6Z" fill={C.fur} />
            <path d="M32 40.2v1m0 0c-.6 1.3-2.3 1.6-3.4.8m3.4-.8c.6 1.3 2.3 1.6 3.4.8" {...round} stroke={C.fur} strokeWidth="1.1" />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the whole panda: the panda sitting up, navy arms and legs, pink paw pads, a bamboo stalk in one paw ----------
   Painted rather than flat, like the ginger kitten: soft light from the upper left on the white fur and the navy, warm
   glowing eyes with two sparkles, a pale muzzle, rosy cheeks, inner ears, a tuft on the crown, a rounded stalk with
   veined leaves, and a soft shadow under it. Its own gradients, so no av-fur.
   The one companion with a life of its own in the bubble (Cat.tsx, floating.css). It breathes (av-breath) and its
   leaves stir (pd-leaflet) all the time. Parts only that life shows start hidden: legs to stand and stroll on
   (av-stance, av-step); for a nap, eyes shut (av-shut), Zs (av-zzz), a bubble at its nose (pd-bubble) and its body
   lying down like a baby panda's (pd-nap behind its head, its paws and bamboo pd-nap-front before it, a back foot
   pd-dream), while the sitting body (pd-up) goes; an open grin (av-grin), a pink palm to wave
   with (pd-palm), notes to hum (pd-notes), and the grumpy face and folded arms of a habit left waiting, drawn from a
   picture the user gave: arms crossed over its chest (pd-crossed, while its arms and bamboo, pd-arms, go), heavy
   slanted brows over white glaring eyes with creases between them (pd-glare, in place of its patches and eyes,
   pd-patches and av-eyes) and a frown (av-frown). The body above the legs is av-torso, which rises to stand; the
   sitting legs are av-seat, and the left one stamps (av-stomp). */

const sittingPandaEyes: EyeSpec[] = [26.2, 37.8].map((cx) => ({
  cx,
  cy: 21.8,
  rx: 3,
  ry: 3.2,
  pupil: { rx: 1.75, ry: 1.95 },
  glint: { dx: 1.05, dy: -1.25, r: 0.85 },
  glint2: { dx: -1, dy: 1.15, r: 0.42 },
}));

/** A path of absolute M, L, C and Q points, mirrored across the panda's middle (x = 32). */
const mirror = (d: string) => {
  let i = 0;
  return d.replace(/-?\d*\.?\d+/g, (n) => (i++ % 2 ? n : String(+(64 - Number(n)).toFixed(2))));
};

// The grumpy face: a heavy brow slanting down to the nose, the eye cut flat beneath it with the pupil pressed up under
// the lid (a crescent of white below), the brow's inner end flicking up, and a wrinkle over the nose.
const GLARE = {
  patch: 'M18.6 18.6C21.6 17 26 18.6 30.6 21C30.8 24.4 28.8 27.6 25 27.8C21.2 28 18.2 25.4 18 22.2C17.9 20.8 18.1 19.4 18.6 18.6Z',
  eye: 'M21.4 20.2L29.6 22.6C29.2 24.6 27.6 25.6 25.6 25.6C23 25.6 21.4 23.4 21.4 20.2Z',
  lines: 'M29.6 21.5C30.3 21.2 30.6 20.6 30.5 19.7',
};

const PANDA = {
  light: '#ffffff',
  fur: C.panda,
  furShade: '#d9deea',
  navyLight: '#36427a',
  navy: C.fur,
  navyDeep: '#10142a',
  inner: '#4b5487',
  irisLight: '#ffe6a3',
  irisDeep: '#c27812',
  blush: '#ff8f80',
  pad: '#fde8ee',
  padDeep: '#eeaabd',
  stalkLight: '#8fdcb0',
  stalk: '#43b07b',
  leafLight: '#9be6bb',
  bubble: '#d6ecff',
  bubbleRim: '#9cc4ee',
};

function SittingPandaArt({ uid }: { uid: string }) {
  const p = PANDA;
  const id = (name: string) => `${uid}-pd-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const fur = url('fur');
  const navy = url('navy');
  const leg = url('leg');
  const pad = url('pad');
  return (
    <>
      <EyeClips uid={uid} eyes={sittingPandaEyes} />
      <defs>
        <radialGradient id={id('fur')} cx="0.38" cy="0.26" r="0.85">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.6" stopColor={p.fur} />
          <stop offset="1" stopColor={p.furShade} />
        </radialGradient>
        <radialGradient id={id('navy')} cx="0.32" cy="0.22" r="0.95">
          <stop offset="0" stopColor={p.navyLight} />
          <stop offset="0.5" stopColor={p.navy} />
          <stop offset="1" stopColor={p.navyDeep} />
        </radialGradient>
        <linearGradient id={id('leg')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.navyLight} />
          <stop offset="0.45" stopColor={p.navy} />
          <stop offset="1" stopColor={p.navyDeep} />
        </linearGradient>
        <radialGradient id={id('inner')} cx="0.5" cy="0.55" r="0.6">
          <stop offset="0" stopColor={p.inner} />
          <stop offset="1" stopColor={p.navy} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={p.irisLight} />
          <stop offset="0.5" stopColor={C.marigold} />
          <stop offset="1" stopColor={p.irisDeep} />
        </radialGradient>
        <radialGradient id={id('muzzle')}>
          <stop offset="0" stopColor={p.light} stopOpacity="0.95" />
          <stop offset="0.65" stopColor={p.light} stopOpacity="0.7" />
          <stop offset="1" stopColor={p.light} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('blush')}>
          <stop offset="0" stopColor={p.blush} />
          <stop offset="1" stopColor={p.blush} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('pad')} cx="0.42" cy="0.35" r="0.75">
          <stop offset="0" stopColor={p.pad} />
          <stop offset="1" stopColor={p.padDeep} />
        </radialGradient>
        <linearGradient id={id('stalk')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.stalkLight} />
          <stop offset="0.45" stopColor={p.stalk} />
          <stop offset="1" stopColor={C.jadeDeep} />
        </linearGradient>
        <linearGradient id={id('leaf')} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={C.jade} />
          <stop offset="1" stopColor={p.leafLight} />
        </linearGradient>
        {[0, 1].map((i) => (
          <clipPath id={id(`glare-${i}`)} key={i}>
            <path d={i ? mirror(GLARE.eye) : GLARE.eye} />
          </clipPath>
        ))}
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
      <ellipse className="pd-shadow" cx="32" cy="61.6" rx="17" ry="2.2" fill={url('shadow')} />
      <g className="av-body">
        <g className="av-stance" opacity="0">
          <g className="av-step av-step-left">
            <path d="M21.6 44h7.6v13.2c0 1.4-.4 2.4-1.2 3h-5.2c-.8-.6-1.2-1.6-1.2-3Z" fill={leg} />
            <ellipse cx="25.4" cy="60.5" rx="4.9" ry="2.7" fill={leg} />
            <path d="M22.4 62.2q3 1.1 6 0" {...round} stroke={p.padDeep} strokeWidth="0.9" />
          </g>
          <g className="av-step av-step-right">
            <path d="M34.8 44h7.6v13.2c0 1.4-.4 2.4-1.2 3h-5.2c-.8-.6-1.2-1.6-1.2-3Z" fill={leg} />
            <ellipse cx="38.6" cy="60.5" rx="4.9" ry="2.7" fill={leg} />
            <path d="M35.6 62.2q3 1.1 6 0" {...round} stroke={p.padDeep} strokeWidth="0.9" />
          </g>
        </g>
        <g className="av-torso">
          <g className="av-breath">
            <g className="pd-up">
              <path d="M32 28.6c-9.4 0-15.4 8.6-15.4 18 0 7.6 4.6 12.4 15.4 12.4s15.4-4.8 15.4-12.4c0-9.4-6-18-15.4-18Z" fill={fur} />
              <path d="M18.2 52.4c2.2 4.4 7 6.6 13.8 6.6s11.6-2.2 13.8-6.6c-3.6 2.4-8.4 3.4-13.8 3.4s-10.2-1-13.8-3.4Z" fill={C.pandaShade} opacity="0.7" />
              <g className="pd-arms">
                <g className="av-arm-left">
                  <path d="M24.6 30.4c-4.6 1.2-8.4 5.4-9.4 10.6-.6 3.2.2 6.2 2.6 7.2 2.4 1 5-.2 5.8-2.8l1.8-6.2c.6-2.2 1.4-4.4 2.4-6.4Z" fill={navy} />
                  <g className="pd-palm" opacity="0">
                    <ellipse cx="19.8" cy="45.2" rx="2.3" ry="1.9" fill={pad} />
                    <path d="M17 42.4h.01M19.2 41.7h.01M21.4 42.1h.01" {...round} stroke={p.padDeep} strokeWidth="1.2" />
                  </g>
                </g>
                <g className="pd-arm-right">
                  <path d="M39.4 30.4c4.6 1.2 8.4 5.4 9.4 10.6.6 3.2-.2 6.2-2.6 7.2-2.4 1-5-.2-5.8-2.8l-1.8-6.2c-.6-2.2-1.4-4.4-2.4-6.4Z" fill={navy} />
                  {/* The stalk, drawn upright from its foot and leaned over to the paw. */}
                  <g transform="translate(43.4 56) rotate(17.38)">
                    <rect x="-1.5" y="-27.6" width="3" height="27.6" rx="1.5" fill={url('stalk')} />
                    <path d="M-.7-2.4v-5.6M-.7-10.8v-8.2M-.7-22v-3.8" {...round} stroke={p.light} strokeWidth="0.55" opacity="0.45" />
                    <path d="M-1.55-9.4h3.1M-1.55-20.4h3.1" {...round} stroke={C.jadeDeep} strokeWidth="0.85" />
                    <path d="M-1.1-10.3h2.2M-1.1-21.3h2.2" {...round} stroke={p.stalkLight} strokeWidth="0.5" opacity="0.8" />
                  </g>
                  <g className="av-leaf">
                    <g className="pd-leaflet">
                      <path d="M51.4 30.4c-1.2-3.4-.4-6.8 2-8.8 1 3-.2 6.4-2 8.8Z" fill={url('leaf')} />
                      <path d="M51.7 29.4Q52.1 25.6 53.1 22.8" {...round} stroke={p.light} strokeWidth="0.4" opacity="0.5" />
                    </g>
                    <g className="pd-leaflet">
                      <path d="M51.8 31.2c2.4-3.8 6.2-5.6 9.4-4.8-1.2 3.6-5 6-9.4 4.8Z" fill={url('leaf')} />
                      <path d="M52.6 30.6Q56.4 29.4 60.2 26.9" {...round} stroke={p.light} strokeWidth="0.4" opacity="0.5" />
                    </g>
                    <g className="pd-leaflet">
                      <path d="M50.2 36.4c3.2-1.8 7-1.4 9.4.8-2.8 2.2-6.8 2-9.4-.8Z" fill={url('leaf')} />
                      <path d="M51 36.4Q55 36.2 58.6 37.1" {...round} stroke={p.light} strokeWidth="0.4" opacity="0.5" />
                    </g>
                  </g>
                  <ellipse cx="45.4" cy="44.8" rx="4.1" ry="3.7" fill={navy} />
                </g>
              </g>
              {/* Cross: arms folded over its chest, elbows out past its sides; the forearm on top ends in a round paw
                  tucked in at the middle, the other forearm's edge showing beyond it. */}
              <g className="pd-crossed" opacity="0">
                <path
                  d="M20.4 30.6C16.4 32.2 13.4 36 13.4 40.2C13.4 43.8 15.8 46 19.2 45.8C24 45.6 28.4 44.8 32.6 45.4C37 46 41 46.8 44.8 46.4C48.6 46 50.6 43.8 50.6 40.4C50.6 36 47.8 32.4 43.6 30.6Z"
                  fill={navy}
                />
                <path
                  d="M25 36.6C29.4 35.4 34 35.2 36.6 35.8C38.6 36.4 39 38.8 37.6 40.8C36.6 42.4 35 43.6 33 44.4M39.6 37C40.4 36.8 41 36.9 41.4 37.2"
                  {...round}
                  stroke={p.inner}
                  strokeWidth="0.7"
                />
              </g>
              <g className="av-seat">
                <g className="av-stomp">
                  <ellipse cx="21" cy="55.4" rx="7" ry="6" transform="rotate(-18 21 55.4)" fill={navy} />
                  <ellipse cx="19.6" cy="56.6" rx="3.3" ry="2.9" fill={pad} />
                  <circle cx="16.6" cy="52.6" r="1" fill={pad} />
                  <circle cx="19.4" cy="51.6" r="1" fill={pad} />
                  <circle cx="22.2" cy="52.2" r="1" fill={pad} />
                </g>
                <ellipse cx="43" cy="55.4" rx="7" ry="6" transform="rotate(18 43 55.4)" fill={navy} />
                <ellipse cx="44.4" cy="56.6" rx="3.3" ry="2.9" fill={pad} />
                <circle cx="47.4" cy="52.6" r="1" fill={pad} />
                <circle cx="44.6" cy="51.6" r="1" fill={pad} />
                <circle cx="41.8" cy="52.2" r="1" fill={pad} />
              </g>
            </g>
            {/* Napping, like a baby panda: lying on its tummy behind its head, which rests on its paws (floating.css
                lays the head down); the shoulders' navy band, the forearms along the ground under its chin, and a back
                foot up behind with its pink sole showing. */}
            <g className="pd-nap" opacity="0">
              <path d="M20 60.8H50.4C55.6 60.8 59.6 57.4 59.6 52.4C59.6 46 55 41.2 48.4 40.8C42.4 40.4 36.4 42 31.6 44.4C25 47.6 19.6 51.6 19 56C18.7 58.6 19 60.8 20 60.8Z" fill={fur} />
              <path d="M24 59C32 60.4 44 60.4 52.4 58.8C55.8 58 58.2 56.4 59.2 54.2C58.4 58.4 55 60.8 50.4 60.8H20C20.4 60 21.8 58.8 24 59Z" fill={C.pandaShade} opacity="0.6" />
              <path d="M35 43.6C37.6 42 40.6 41.2 43.4 41C44.8 46.4 44.6 54.6 43.4 60.8H33C34.4 55 35.4 49.4 35 43.6Z" fill={navy} />
              <path d="M43.4 54C36 55.4 26 55.6 17 56C15 56.2 14.2 58.4 15.2 59.8C15.8 60.6 16.6 60.8 17.6 60.8H43.4Z" fill={navy} />
              <g className="pd-dream">
                <path d="M47.6 50C50.4 46.6 56 46.2 58.8 49.6C61 52.4 60.8 57.2 57.8 59.6C56.6 60.6 55 60.8 53.6 60.8H47C45 57.6 45.4 52.6 47.6 50Z" fill={navy} />
                <ellipse cx="55.8" cy="56.4" rx="2.7" ry="2.3" fill={pad} />
                <circle cx="52.9" cy="52.9" r="0.9" fill={pad} />
                <circle cx="55.3" cy="51.9" r="0.9" fill={pad} />
                <circle cx="57.7" cy="52.6" r="0.9" fill={pad} />
              </g>
            </g>
            <g className="av-head">
              <g className="av-ear av-ear-left">
                <circle cx="19" cy="11.2" r="5" fill={navy} />
                <circle cx="18.5" cy="10.7" r="2.5" fill={url('inner')} />
              </g>
              <g className="av-ear av-ear-right">
                <circle cx="45" cy="11.2" r="5" fill={navy} />
                <circle cx="45.5" cy="10.7" r="2.5" fill={url('inner')} />
              </g>
              <path d="M32 8.4c9.2 0 16.4 5.6 16.4 13.4S41.2 34.2 32 34.2 15.6 29.6 15.6 21.8 22.8 8.4 32 8.4Z" fill={fur} />
              <path d="M30.4 9C30 6.8 31.4 5 33.6 4.8 32.6 5.8 32.2 7.2 32.6 8.8Z" fill={p.light} />
              <path d="M17.2 27.4c2.4 4.2 8 6.8 14.8 6.8s12.4-2.6 14.8-6.8c-3.6 2.6-9 4-14.8 4s-11.2-1.4-14.8-4Z" fill={C.pandaShade} opacity="0.75" />
              <g className="av-face">
                <ellipse cx="32" cy="29.6" rx="5.6" ry="3.9" fill={url('muzzle')} />
                <g className="pd-patches">
                  <ellipse cx="25.2" cy="22.3" rx="4.6" ry="5.8" transform="rotate(32 25.2 22.3)" fill={navy} />
                  <ellipse cx="38.8" cy="22.3" rx="4.6" ry="5.8" transform="rotate(-32 38.8 22.3)" fill={navy} />
                </g>
                <Eyes uid={uid} eyes={sittingPandaEyes} iris={url('iris')} />
                <path className="av-happy" d="M23.4 22.8Q26.2 19.4 29 22.8M35 22.8Q37.8 19.4 40.6 22.8" {...round} stroke={C.marigold} strokeWidth="1.7" />
                <path className="av-shut" opacity="0" d="M23.2 22.4Q26.2 25.4 29.2 22.4M34.8 22.4Q37.8 25.4 40.8 22.4" {...round} stroke={C.smoke} strokeWidth="1.4" />
                <g className="pd-glare" opacity="0">
                  <path d={GLARE.patch} fill={navy} />
                  <path d={mirror(GLARE.patch)} fill={navy} />
                  {[25.8, 38.2].map((cx, i) => (
                    <g className="av-eye" key={i}>
                      <path d={i ? mirror(GLARE.eye) : GLARE.eye} fill={p.light} />
                      <g clipPath={url(`glare-${i}`)}>
                        <g className={i ? 'av-look-right' : 'av-look-left'}>
                          <circle cx={cx} cy="22.3" r="2.3" fill={C.ink} />
                          <circle cx={cx + 0.8} cy="22.5" r="0.45" fill={p.light} />
                        </g>
                      </g>
                    </g>
                  ))}
                  <path d={`${GLARE.lines}${mirror(GLARE.lines)}M31.2 23.6H32.8`} {...round} stroke={C.fur} strokeWidth="0.55" />
                </g>
                <g className="av-blush">
                  <ellipse cx="20.8" cy="28.8" rx="2.7" ry="1.75" fill={url('blush')} opacity="0.6" />
                  <ellipse cx="43.2" cy="28.8" rx="2.7" ry="1.75" fill={url('blush')} opacity="0.6" />
                </g>
                <path d="M30 27h4c.8 0 1.1.9.6 1.4l-1.9 1.7c-.4.3-1 .3-1.4 0l-1.9-1.7c-.5-.5-.2-1.4.6-1.4Z" fill={navy} />
                <ellipse cx="31.3" cy="27.7" rx="0.95" ry="0.42" fill={p.light} opacity="0.6" />
                <path className="av-smile" d="M32 30.1v.8m0 0c-.5 1-1.8 1.3-2.7.6m2.7-.6c.5 1 1.8 1.3 2.7.6" {...round} stroke={C.fur} strokeWidth="0.9" />
                <g className="av-grin" opacity="0">
                  <path d="M29.5 30.5h5c0 1.8-1.1 3-2.5 3s-2.5-1.2-2.5-3Z" fill={C.fur} />
                  <path d="M30.6 32.7c.4-.5.9-.7 1.4-.7s1 .2 1.4.7c-.4.5-.9.8-1.4.8s-1-.3-1.4-.8Z" fill={C.tomato} />
                </g>
                <path className="av-frown" opacity="0" d="M32 30.2V31.6M29.7 33Q32 30.6 34.3 33" {...round} stroke={C.fur} strokeWidth="1" />
                {/* Napping: a little bubble from its nose, growing as it breathes out. */}
                <g className="pd-bubble" opacity="0">
                  <circle cx="36.7" cy="28.6" r="2.6" fill={url('bubble')} stroke={p.bubbleRim} strokeWidth="0.4" />
                  <path d="M35.4 27.4Q35.9 26.6 36.8 26.5" {...round} stroke={p.light} strokeWidth="0.55" />
                </g>
              </g>
            </g>
            {/* Napping: its front paws under its chin, hugging the bamboo like a teddy. */}
            <g className="pd-nap-front" opacity="0">
              <g transform="translate(43.6 59.2) rotate(90)">
                <rect x="-1.5" y="0" width="3" height="38" rx="1.5" fill={url('stalk')} />
                <path d="M-1.55 9.4h3.1M-1.55 24h3.1" {...round} stroke={C.jadeDeep} strokeWidth="0.85" />
              </g>
              <path d="M5.8 58C3.4 55.8 2.6 52.4 3.6 49.4 6 51.4 6.8 55 5.8 58Z" fill={url('leaf')} />
              <path d="M5 58.6C2.4 58.2.6 56.4 0 54 2.6 54.2 4.6 56 5 58.6Z" fill={url('leaf')} />
              <ellipse cx="17.2" cy="56.6" rx="4.7" ry="3.8" transform="rotate(-8 17.2 56.6)" fill={navy} />
              <ellipse cx="29.8" cy="57.2" rx="4.7" ry="3.8" transform="rotate(6 29.8 57.2)" fill={navy} />
            </g>
            <g className="av-zzz" opacity="0">
              <path d="M46.6 9.4h2.6l-2.6 3h2.6" {...round} stroke={C.steel} strokeWidth="1.6" />
              <path d="M50.6 4.4h3.2l-3.2 3.6h3.2" {...round} stroke={C.steel} strokeWidth="1.8" />
              <path d="M55-.8h3.8l-3.8 4.2h3.8" {...round} stroke={C.steel} strokeWidth="2" />
            </g>
            <g className="pd-notes" opacity="0">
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

/* ---------- the penguin: a navy coat, a white face, rosy cheeks, flippers that flap ---------- */

const penguinEyes: EyeSpec[] = [26.4, 37.6].map((cx) => ({ cx, cy: 23.6, rx: 2.2, ry: 2.6, glint: { dx: 0.8, dy: -0.9, r: 0.8 } }));

function PenguinArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={penguinEyes} />
      <g className="av-body">
        <g className="av-wing av-wing-left">
          <path d="M15.6 29.6c-4.4 3.8-6.8 10.6-6.4 17 .1 1.8 2.2 2.6 3.4 1.2 2.8-3.6 4.2-9.6 4.4-15.2Z" fill={C.deep} />
        </g>
        <g className="av-wing av-wing-right">
          <path d="M48.4 29.6c4.4 3.8 6.8 10.6 6.4 17-.1 1.8-2.2 2.6-3.4 1.2-2.8-3.6-4.2-9.6-4.4-15.2Z" fill={C.deep} />
        </g>
        <ellipse cx="26.4" cy="60.4" rx="4.2" ry="1.9" fill={C.marigold} />
        <ellipse cx="37.6" cy="60.4" rx="4.2" ry="1.9" fill={C.marigold} />
        <g className="av-head">
          <path className="av-fur" d="M32 5.6c11.8 0 19 9.8 19 23.6 0 16.4-7.6 30.4-19 30.4S13 45.6 13 29.2 20.2 5.6 32 5.6Z" fill={C.fur} />
          <path
            d="M32 17.4c-3-3.4-9.4-4-12.4.4-2.8 4.2-1.6 10 2.8 13.4-3.2 4.2-4.8 9.4-4.8 14.8 0 7.6 6.2 11.6 14.4 11.6s14.4-4 14.4-11.6c0-5.4-1.6-10.6-4.8-14.8 4.4-3.4 5.6-9.2 2.8-13.4-3-4.4-9.4-3.8-12.4-.4Z"
            fill={C.white}
          />
          <g className="av-face">
            <Eyes uid={uid} eyes={penguinEyes} />
            <path className="av-happy" d="M23.8 24.4Q26.4 21.4 29 24.4M35 24.4Q37.6 21.4 40.2 24.4" {...round} stroke={C.ink} strokeWidth="1.6" />
            <ellipse cx="22.6" cy="29.2" rx="2.4" ry="1.4" fill={C.tomato} opacity="0.35" />
            <ellipse cx="41.4" cy="29.2" rx="2.4" ry="1.4" fill={C.tomato} opacity="0.35" />
            <path d="M28.6 27.6c2-1.4 4.8-1.4 6.8 0-1 2-2.2 3.2-3.4 3.2s-2.4-1.2-3.4-3.2Z" fill={C.marigold} />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the frog: eyes up on top, a wide smile, a throat that puffs ---------- */

const frogEyes: EyeSpec[] = [20.6, 43.4].map((cx) => ({
  cx,
  cy: 22.8,
  rx: 5,
  ry: 5,
  pupil: { rx: 3, ry: 1.5 },
  glint: { dx: 1.7, dy: -1.9, r: 1.15 },
}));

function FrogArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={frogEyes} />
      <g className="av-body">
        <ellipse cx="19.4" cy="57.6" rx="5.4" ry="2.4" fill={C.jadeDeep} />
        <ellipse cx="44.6" cy="57.6" rx="5.4" ry="2.4" fill={C.jadeDeep} />
        <g className="av-head">
          <path
            d="M20.6 14.4c4 0 7.2 2.6 8 6.2 1.1-.1 2.2-.2 3.4-.2s2.3.1 3.4.2c.8-3.6 4-6.2 8-6.2 4.6 0 8.2 3.4 8.2 7.8 0 1.2-.3 2.4-.8 3.4 4.4 3.2 7 7.8 7 13 0 10-10.4 17-25.8 17S6.2 48.6 6.2 38.6c0-5.2 2.6-9.8 7-13-.5-1-.8-2.2-.8-3.4 0-4.4 3.6-7.8 8.2-7.8Z"
            fill={C.jade}
          />
          <g className="av-back">
            <circle cx="27.6" cy="30.6" r="1.3" fill={C.jadeDeep} opacity="0.55" />
            <circle cx="36.8" cy="29.8" r="1.1" fill={C.jadeDeep} opacity="0.55" />
            <circle cx="32.2" cy="33.4" r="0.9" fill={C.jadeDeep} opacity="0.55" />
          </g>
          <g className="av-face">
            <Eyes uid={uid} eyes={frogEyes} ring={C.jadeDeep} />
            <path className="av-happy" d="M16.2 24Q20.6 18.6 25 24M39 24Q43.4 18.6 47.8 24" {...round} stroke={C.ink} strokeWidth="2" />
            <circle cx="29.8" cy="37.6" r="0.75" fill={C.jadeDeep} />
            <circle cx="34.2" cy="37.6" r="0.75" fill={C.jadeDeep} />
            <ellipse className="av-throat" cx="32" cy="50.2" rx="8.6" ry="3.6" fill={C.frogLight} />
            <path d="M17.4 42.2q14.6 9.4 29.2 0" {...round} stroke={C.jadeDeep} strokeWidth="1.6" />
            <ellipse cx="15.4" cy="44.6" rx="2.8" ry="1.6" fill={C.tomato} opacity="0.35" />
            <ellipse cx="48.6" cy="44.6" rx="2.8" ry="1.6" fill={C.tomato} opacity="0.35" />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the dragon: plum scales, marigold horns, little wings, a puff of smoke ---------- */

const dragonEyes: EyeSpec[] = [23.8, 40.2].map((cx) => ({
  cx,
  cy: 29.6,
  rx: 4.4,
  ry: 4.6,
  pupil: { rx: 1.15, ry: 3.5 },
  glint: { dx: 1.5, dy: -1.7, r: 1 },
}));

function DragonArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={dragonEyes} />
      <g className="av-body">
        <g className="av-wing av-wing-left">
          <path d="M20.6 50.4c-4.6-5.4-10.6-8.4-16.4-7.6 1.2 1.2 1.8 2.8 1.6 4.4 1.8-.4 3.6.2 4.6 1.6 1.4-.6 3.2-.2 4.2 1 1.6-.8 3.6-.4 4.6.8Z" fill={C.plumDeep} />
        </g>
        <g className="av-wing av-wing-right">
          <path d="M43.4 50.4c4.6-5.4 10.6-8.4 16.4-7.6-1.2 1.2-1.8 2.8-1.6 4.4-1.8-.4-3.6.2-4.6 1.6-1.4-.6-3.2-.2-4.2 1-1.6-.8-3.6-.4-4.6.8Z" fill={C.plumDeep} />
        </g>
        <path d="M19.6 63c0-7.4 5.4-12.2 12.4-12.2S44.4 55.6 44.4 63Z" fill={C.plum} />
        <path d="M26.2 63c.2-4.4 2.6-7.2 5.8-7.2s5.6 2.8 5.8 7.2Z" fill={C.belly} />
        <path d="M27.6 58.6h8.8M27 61.2h10" stroke={C.marigold} strokeWidth="0.8" strokeLinecap="round" opacity="0.7" />
        <g className="av-head">
          <g className="av-ear av-ear-left">
            <path d="M21.6 18.6c-2.6-3.8-3.4-8.2-2-12 .4-1 1.7-1 2.1 0 1.2 3.2 3.4 5.8 6.4 8Z" fill={C.marigold} />
          </g>
          <g className="av-ear av-ear-right">
            <path d="M42.4 18.6c2.6-3.8 3.4-8.2 2-12-.4-1-1.7-1-2.1 0-1.2 3.2-3.4 5.8-6.4 8Z" fill={C.marigold} />
          </g>
          <path d="M28.8 15.8 32 10.4l3.2 5.4ZM24.4 17.6l2.2-3.8 2.4 3.2ZM39.6 17.6l-2.2-3.8-2.4 3.2Z" fill={C.tomato} />
          <path
            d="M32 15c11.8 0 20 7.8 20 18.4 0 6.4-3 11.6-7.8 15-3.4 2.4-7.6 3.6-12.2 3.6s-8.8-1.2-12.2-3.6C15 45 12 39.8 12 33.4 12 22.8 20.2 15 32 15Z"
            fill={C.plum}
          />
          <g className="av-face">
            <Eyes uid={uid} eyes={dragonEyes} ring={C.plumDeep} />
            <path className="av-happy" d="M19.6 30.8Q23.8 25.8 28 30.8M36 30.8Q40.2 25.8 44.4 30.8" {...round} stroke={C.ink} strokeWidth="2" />
            <path d="M32 36.6c6.8 0 11.4 3.2 11.4 7.4S38.8 51 32 51s-11.4-2.8-11.4-7 4.6-7.4 11.4-7.4Z" fill={C.plumLight} />
            <ellipse cx="28.8" cy="40.6" rx="1.1" ry="0.8" fill={C.plumDeep} />
            <ellipse cx="35.2" cy="40.6" rx="1.1" ry="0.8" fill={C.plumDeep} />
            <path d="M26.6 45.4q5.4 3.6 10.8 0" {...round} stroke={C.plumDeep} strokeWidth="1.3" />
            <path d="M34.4 46.5l.8 1.9.9-2.3Z" fill={C.white} />
            <ellipse cx="17.4" cy="39" rx="2.4" ry="1.4" fill={C.tomato} opacity="0.32" />
            <ellipse cx="46.6" cy="39" rx="2.4" ry="1.4" fill={C.tomato} opacity="0.32" />
          </g>
          <g className="av-puff">
            <circle cx="27.4" cy="35.4" r="1.6" fill={C.smoke} />
            <circle cx="25.8" cy="31.8" r="1.2" fill={C.smoke} />
            <circle cx="36.6" cy="35.4" r="1.6" fill={C.smoke} />
            <circle cx="38.2" cy="31.8" r="1.2" fill={C.smoke} />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the robot: a steel head, glowing eyes on a navy visor, an antenna, a heart that pulses ---------- */

const robotEyes: EyeSpec[] = [25.4, 38.6].map((cx) => ({ cx, cy: 28.4, rx: 3, ry: 3.6, glint: { dx: 0.9, dy: -1.2, r: 0.85 } }));

function RobotArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={robotEyes} />
      <g className="av-body">
        <g className="av-wing av-wing-left">
          <rect x="12.4" y="50.6" width="5.8" height="10.4" rx="2.9" fill={C.steelDeep} />
        </g>
        <g className="av-wing av-wing-right">
          <rect x="45.8" y="50.6" width="5.8" height="10.4" rx="2.9" fill={C.steelDeep} />
        </g>
        <rect x="28.4" y="45" width="7.2" height="5" fill={C.steelDeep} />
        <rect x="18" y="49" width="28" height="14.4" rx="6" fill={C.steel} />
        <rect x="24.8" y="52.6" width="14.4" height="7.6" rx="2.4" fill={C.deep} />
        <path className="av-heart" d="M32 58.6c-.3 0-2.6-1.5-2.6-3.1 0-.9.7-1.5 1.4-1.5.5 0 .9.2 1.2.6.3-.4.7-.6 1.2-.6.7 0 1.4.6 1.4 1.5 0 1.6-2.3 3.1-2.6 3.1Z" fill={C.tomato} />
        <circle cx="27.4" cy="56.4" r="0.8" fill={C.marigold} />
        <circle cx="36.6" cy="56.4" r="0.8" fill={C.jade} />
        <g className="av-head">
          <g className="av-antenna">
            <path d="M32 15V7.4" stroke={C.steelDeep} strokeWidth="1.8" strokeLinecap="round" />
            <circle className="av-glow" cx="32" cy="5.8" r="5" fill={C.tomato} />
            <circle cx="32" cy="5.8" r="2.6" fill={C.tomato} />
            <circle cx="31.2" cy="5" r="0.75" fill={C.white} opacity="0.7" />
          </g>
          <rect x="7.4" y="23.4" width="6.4" height="12.4" rx="2.8" fill={C.cobalt} />
          <rect x="50.2" y="23.4" width="6.4" height="12.4" rx="2.8" fill={C.cobalt} />
          <rect x="12" y="13.6" width="40" height="32.4" rx="10" fill={C.steel} />
          <path d="M16.4 20.6c.8-2.6 2.8-4.4 5.6-4.8" {...round} stroke={C.steelLight} strokeWidth="1.6" />
          <g className="av-face">
            <rect x="16.6" y="19.8" width="30.8" height="18.6" rx="7" fill={C.deep} />
            <Eyes uid={uid} eyes={robotEyes} dot={C.marigold} />
            <path className="av-happy" d="M22.2 29.6Q25.4 25.6 28.6 29.6M35.4 29.6Q38.6 25.6 41.8 29.6" {...round} stroke={C.marigold} strokeWidth="1.8" />
            <circle cx="20.8" cy="34.2" r="1.1" fill={C.tomato} opacity="0.6" />
            <circle cx="43.2" cy="34.2" r="1.1" fill={C.tomato} opacity="0.6" />
            <path d="M28.6 33.8q3.4 2.4 6.8 0" {...round} stroke={C.marigold} strokeWidth="1.3" />
          </g>
          <circle cx="16" cy="42.2" r="0.9" fill={C.steelDeep} />
          <circle cx="48" cy="42.2" r="0.9" fill={C.steelDeep} />
        </g>
      </g>
    </>
  );
}

/* ---------- the bear: cocoa fur, round ears, a soft muzzle, a heart that floats up ---------- */

const bearEyes: EyeSpec[] = [24, 40].map((cx) => ({
  cx,
  cy: 32.8,
  rx: 3.4,
  ry: 3.6,
  pupil: { rx: 2, ry: 2.2 },
  glint: { dx: 1.2, dy: -1.3, r: 0.95 },
}));

function BearArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={bearEyes} />
      <g className="av-body">
        <g className="av-head">
          <g className="av-ear av-ear-left">
            <circle cx="14.6" cy="18" r="7.2" fill={C.bear} />
            <circle cx="15" cy="18.6" r="3.9" fill={C.bearLight} />
          </g>
          <g className="av-ear av-ear-right">
            <circle cx="49.4" cy="18" r="7.2" fill={C.bear} />
            <circle cx="49" cy="18.6" r="3.9" fill={C.bearLight} />
          </g>
          <path d="M32 15c12.8 0 22 8.4 22 20.4S44.8 57 32 57 10 47.4 10 35.4 19.2 15 32 15Z" fill={C.bear} />
          <path className="av-back" d="M28.8 18.2q3.2-1.4 6.4 0" {...round} stroke={C.bearDeep} strokeWidth="1.4" />
          <g className="av-face">
            <Eyes uid={uid} eyes={bearEyes} ring={C.ink} />
            <path className="av-happy" d="M20.4 33.8Q24 29.6 27.6 33.8M36.4 33.8Q40 29.6 43.6 33.8" {...round} stroke={C.ink} strokeWidth="2" />
            <ellipse cx="17.6" cy="42" rx="2.8" ry="1.6" fill={C.tomato} opacity="0.3" />
            <ellipse cx="46.4" cy="42" rx="2.8" ry="1.6" fill={C.tomato} opacity="0.3" />
            <ellipse cx="32" cy="45.4" rx="9.2" ry="7.2" fill={C.bearLight} />
            <path d="M28.8 39.8h6.4c1 0 1.5 1.2.8 1.9l-3 2.8c-.5.5-1.3.5-1.8 0l-3-2.8c-.7-.7-.2-1.9.8-1.9Z" fill={C.ink} />
            <ellipse cx="30.8" cy="40.8" rx="1.1" ry="0.5" fill={C.white} opacity="0.5" />
            <path d="M32 44.4v1.6m0 0c-.8 1.6-2.8 2-4.2 1m4.2-1c.8 1.6 2.8 2 4.2 1" {...round} stroke={C.ink} strokeWidth="1.2" />
          </g>
        </g>
        <path className="av-love" d="M51.4 14.6c-.4 0-3.6-2-3.6-4.3 0-1.2 1-2.1 2-2.1.7 0 1.3.3 1.6.8.3-.5.9-.8 1.6-.8 1 0 2 .9 2 2.1 0 2.3-3.2 4.3-3.6 4.3Z" fill={C.tomato} />
      </g>
    </>
  );
}

/* ---------- the hamster: round and apricot, a sunflower seed in its paws, cheeks that puff ---------- */

const hamsterEyes: EyeSpec[] = [25.6, 38.4].map((cx) => ({ cx, cy: 29.8, rx: 2.3, ry: 2.6, glint: { dx: 0.8, dy: -0.9, r: 0.8 } }));

function HamsterArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={hamsterEyes} />
      <g className="av-body">
        <ellipse cx="25" cy="59" rx="3.4" ry="1.7" fill={C.pink} />
        <ellipse cx="39" cy="59" rx="3.4" ry="1.7" fill={C.pink} />
        <g className="av-head">
          <g className="av-ear av-ear-left">
            <circle cx="19.4" cy="16" r="4.8" fill={C.hamster} />
            <circle cx="19.6" cy="16.4" r="2.6" fill={C.pink} />
          </g>
          <g className="av-ear av-ear-right">
            <circle cx="44.6" cy="16" r="4.8" fill={C.hamster} />
            <circle cx="44.4" cy="16.4" r="2.6" fill={C.pink} />
          </g>
          <path
            d="M32 13c12 0 20 8.6 20 21 0 7-2 13-5.4 17.4C43 56 38 59 32 59s-11-3-14.6-7.6C14 47 12 41 12 34c0-12.4 8-21 20-21Z"
            fill={C.hamster}
          />
          <path className="av-back" d="M32 15.4v4.2" {...round} stroke={C.hamsterDeep} strokeWidth="2" />
          <path d="M32 32c8.4 0 14.2 5.8 14.2 13.2S40.2 59 32 59s-14.2-6.4-14.2-13.8S23.6 32 32 32Z" fill={C.cream} />
          <g className="av-face">
            <g className="av-cheek av-cheek-left">
              <ellipse cx="20.4" cy="38.6" rx="5.8" ry="4.8" fill={C.cream} />
              <ellipse cx="19.6" cy="38.8" rx="2.4" ry="1.4" fill={C.tomato} opacity="0.3" />
            </g>
            <g className="av-cheek av-cheek-right">
              <ellipse cx="43.6" cy="38.6" rx="5.8" ry="4.8" fill={C.cream} />
              <ellipse cx="44.4" cy="38.8" rx="2.4" ry="1.4" fill={C.tomato} opacity="0.3" />
            </g>
            <Eyes uid={uid} eyes={hamsterEyes} />
            <path className="av-happy" d="M23 30.6Q25.6 27.6 28.2 30.6M35.8 30.6Q38.4 27.6 41 30.6" {...round} stroke={C.ink} strokeWidth="1.6" />
            <path d="M30.9 35h2.2c.5 0 .7.5.4.8l-1.1 1c-.2.2-.6.2-.8 0l-1.1-1c-.3-.3-.1-.8.4-.8Z" fill={C.pink} />
            <path d="M32 36.9v.8m0 0c-.5 1-1.6 1.2-2.4.6m2.4-.6c.5 1 1.6 1.2 2.4.6" {...round} stroke={C.ink} strokeWidth="0.9" />
            <ellipse cx="32" cy="46.6" rx="2.6" ry="3.8" fill={C.seed} />
            <path d="M32 43.2v6.8M30.6 44.4l.4 4.6M33.4 44.4l-.4 4.6" stroke={C.disc} strokeWidth="0.5" strokeLinecap="round" opacity="0.8" />
            <ellipse cx="28.4" cy="47.4" rx="2.4" ry="1.9" fill={C.pink} />
            <ellipse cx="35.6" cy="47.4" rx="2.4" ry="1.9" fill={C.pink} />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the unicorn: a pale face, a navy mane with streaks, a marigold horn that sparkles ---------- */

const unicornEyes: EyeSpec[] = [24.8, 39.2].map((cx) => ({
  cx,
  cy: 32.6,
  rx: 3.5,
  ry: 4,
  pupil: { rx: 2, ry: 2.4 },
  glint: { dx: 1.2, dy: -1.5, r: 1 },
}));

function UnicornArt({ uid }: { uid: string }) {
  return (
    <>
      <EyeClips uid={uid} eyes={unicornEyes} />
      <g className="av-body">
        <g className="av-head">
          <g className="av-mane">
            <path
              className="av-fur"
              d="M25 16.6c-7.4.8-12.6 6-14 13.2-1.2 6.2.4 12.4 3.6 17 .2-3.2 1.4-5.6 3.6-6.8-.6 3.4.2 6.6 2.2 9.2-.2-6.4-.4-13 .8-18.8 1-4.8 2.4-9 3.8-13.8Z"
              fill={C.fur}
            />
            <path d="M15.4 28.4c-1.6 3.6-2 7.6-1 11.4M18.6 26.6c-1.2 3.2-1.6 6.6-1.2 10" {...round} stroke={C.plum} strokeWidth="1.2" />
            <path d="M13.4 34.6c-.2 1.8 0 3.6.6 5.2" {...round} stroke={C.cobalt} strokeWidth="1.1" />
          </g>
          <g className="av-ear av-ear-left">
            <path d="M19.4 23c-2.2-4.8-2.2-10.4-.4-14.6.4-.9 1.6-.9 2.1-.1 2.4 3.6 4 8.4 4.4 12.6Z" fill={C.unicorn} />
            <path d="M20.6 19.4c-1-2.8-1-6 0-8.6 1.4 2.4 2.4 5.2 2.6 7.8Z" fill={C.muzzlePink} />
          </g>
          <g className="av-ear av-ear-right">
            <path d="M44.6 23c2.2-4.8 2.2-10.4.4-14.6-.4-.9-1.6-.9-2.1-.1-2.4 3.6-4 8.4-4.4 12.6Z" fill={C.unicorn} />
            <path d="M43.4 19.4c1-2.8 1-6 0-8.6-1.4 2.4-2.4 5.2-2.6 7.8Z" fill={C.muzzlePink} />
          </g>
          <path
            d="M32 15.4c10.6 0 17.6 7.6 17.6 17.6 0 5.2-1.4 9.4-3.6 12.6-2 6-7.4 10.4-14 10.4s-12-4.4-14-10.4c-2.2-3.2-3.6-7.4-3.6-12.6 0-10 7-17.6 17.6-17.6Z"
            fill={C.unicorn}
          />
          <g className="av-horn">
            <path d="M29.4 17.8 31.2 4.6c.1-.9 1.5-.9 1.6 0l1.8 13.2c-1.7.5-3.5.5-5.2 0Z" fill={C.marigold} />
            <path d="M29.9 14.8l4.2-1.4M30.4 10.9l3.2-1.1M30.9 7.4l2.1-.7" {...round} stroke={C.marigoldDeep} strokeWidth="0.9" />
          </g>
          <path className="av-sparkle" d="M41.8 4.4l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z" fill={C.marigold} />
          <g className="av-mane">
            <path
              className="av-fur"
              d="M33.6 16.4c-5-.6-10 1.2-12.4 5.6-1.4 2.8-1.2 5.8.6 8 .8-3.4 3.2-6 6.2-7.2-.2 2.4.4 4.6 2 6 1.2-4.4 2.8-8 3.6-12.4Z"
              fill={C.fur}
            />
            <path d="M28.4 18.8c-2.4 1-4.2 3.2-4.8 6M31.4 18.4c-1 2.6-1.8 5-2.2 7.6" {...round} stroke={C.plum} strokeWidth="1.2" />
            <path d="M26 17.6c-1.6.8-2.8 2-3.6 3.4" {...round} stroke={C.cobalt} strokeWidth="1.1" />
          </g>
          <g className="av-face">
            <Eyes uid={uid} eyes={unicornEyes} />
            <path d="M21.2 30.4l-1.6-1.2M21.8 28.8l-1.2-1.6M42.8 30.4l1.6-1.2M42.2 28.8l1.2-1.6" {...round} stroke={C.ink} strokeWidth="0.9" />
            <path className="av-happy" d="M21.2 33.6Q24.8 29.4 28.4 33.6M35.6 33.6Q39.2 29.4 42.8 33.6" {...round} stroke={C.ink} strokeWidth="1.9" />
            <ellipse cx="19.6" cy="40.2" rx="2.6" ry="1.5" fill={C.tomato} opacity="0.3" />
            <ellipse cx="44.4" cy="40.2" rx="2.6" ry="1.5" fill={C.tomato} opacity="0.3" />
            <ellipse cx="32" cy="48.2" rx="8.2" ry="6" fill={C.unicornShade} />
            <ellipse cx="29.2" cy="47" rx="0.8" ry="1.1" fill={C.plum} opacity="0.5" />
            <ellipse cx="34.8" cy="47" rx="0.8" ry="1.1" fill={C.plum} opacity="0.5" />
            <path d="M29.4 50.6q2.6 1.7 5.2 0" {...round} stroke={C.ink} strokeWidth="1.1" />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the ginger kitten: ginger and white, sitting, big teal eyes; soft shading, its own palette ---------- */

const GINGER = {
  light: '#f8c287',
  mid: '#f0a35e',
  deep: '#d9773a',
  cream: '#fffaf4',
  creamShade: '#f2dccb',
  pink: '#f4a7a0',
  nose: '#ec8a80',
  line: '#b86a4e',
  whisker: '#d9b59c',
};

const gingerEyes: EyeSpec[] = [26, 38].map((cx) => ({
  cx,
  cy: 22.6,
  rx: 3.8,
  ry: 4.1,
  pupil: { rx: 1.9, ry: 2.5 },
  glint: { dx: 1.2, dy: -1.5, r: 0.95 },
}));

/** The kitten's eyes: as Eyes draws them, with a fine lash line that flicks out at the outer corner and a second,
 *  smaller sparkle, both inside the eye so they blink with it. */
function GingerEyes({ uid, iris }: { uid: string; iris: string }) {
  return (
    <g className="av-eyes">
      {gingerEyes.map((e, i) => {
        const out = i ? 1 : -1; // the outer corner's side
        const lash = `M${e.cx - out * 3.5} ${e.cy - 1.9}Q${e.cx} ${e.cy - 5.7} ${e.cx + out * 3.7} ${e.cy - 1.5}l${out * 1.1} -0.9`;
        return (
          <g className="av-eye" key={i}>
            <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={iris} stroke="#3a7d9c" strokeWidth="0.7" />
            <g clipPath={`url(#${uid}-eye-${i})`}>
              <g className={i ? 'av-look-right' : 'av-look-left'}>
                <ellipse className="av-pupil" cx={e.cx} cy={e.cy} rx={e.pupil!.rx} ry={e.pupil!.ry} fill={C.ink} />
              </g>
            </g>
            <circle cx={e.cx + e.glint.dx} cy={e.cy + e.glint.dy} r={e.glint.r} fill={C.white} />
            <circle cx={e.cx - 1.3} cy={e.cy + 1.7} r="0.45" fill={C.white} opacity="0.85" />
            <path d={lash} {...round} stroke="#5b3a2e" strokeWidth="0.75" />
          </g>
        );
      })}
    </g>
  );
}

function GingerArt({ uid }: { uid: string }) {
  const g = GINGER;
  const id = (name: string) => `${uid}-ginger-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  return (
    <>
      <EyeClips uid={uid} eyes={gingerEyes} />
      <defs>
        <linearGradient id={id('head')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={g.light} />
          <stop offset="1" stopColor={g.mid} />
        </linearGradient>
        <linearGradient id={id('body')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={g.mid} />
          <stop offset="1" stopColor={g.deep} />
        </linearGradient>
        <linearGradient id={id('cream')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={g.cream} />
          <stop offset="1" stopColor={g.creamShade} />
        </linearGradient>
        <linearGradient id={id('ear')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f9c4ba" />
          <stop offset="1" stopColor="#ee8f8a" />
        </linearGradient>
        <radialGradient id={id('iris')} cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#9be6f3" />
          <stop offset="0.55" stopColor="#3fb0d4" />
          <stop offset="1" stopColor="#1d74a0" />
        </radialGradient>
      </defs>
      <g className="av-body">
        <g className="av-tail">
          <path d="M41.6 58.4c8.6 1.2 15.4-2.4 16-9.2.4-4.2-1.8-7-4.6-7.6" {...round} stroke={g.mid} strokeWidth="3.8" />
          <path d="M57.4 46.8c-.1-2.4-1.8-4.4-4.4-5" {...round} stroke={g.deep} strokeWidth="3.9" />
        </g>
        <path d="M24.4 31.4c-5.6 5-8.2 13-7.2 20 .6 4.8 3.9 7.8 8.4 7.8h12.8c4.5 0 7.8-3 8.4-7.8 1-7-1.6-15-7.2-20Z" fill={url('body')} />
        <path d="M19.8 56c-1.7-3.6-.5-8.6 3.4-9.8M44.2 56c1.7-3.6.5-8.6-3.4-9.8" {...round} stroke={g.deep} strokeWidth="1" opacity="0.5" />
        <path d="M32 31c5.6 0 8.6 5.6 8.6 12.6S37 58.8 32 58.8s-8.6-8.2-8.6-15.2S26.4 31 32 31Z" fill={url('cream')} />
        <path d="M27.6 46.4c-.6 3.8-.7 7.6-.4 11M36.4 46.4c.6 3.8.7 7.6.4 11M32 48.6v8.6" {...round} stroke={g.creamShade} strokeWidth="0.9" />
        <path d="M24.6 33.6Q32 37.8 39.4 33.6" {...round} stroke="#e7867f" strokeWidth="1.2" />
        <circle cx="32" cy="36.9" r="1.35" fill="#f2b33d" />
        <circle cx="31.6" cy="36.5" r="0.45" fill={C.white} opacity="0.9" />
        <ellipse cx="27.4" cy="58.6" rx="3.6" ry="2.1" fill={g.cream} />
        <ellipse cx="36.6" cy="58.6" rx="3.6" ry="2.1" fill={g.cream} />
        <path d="M26.2 59.5v.6M28.6 59.5v.6M35.4 59.5v.6M37.8 59.5v.6" {...round} stroke={g.pink} strokeWidth="0.6" />
        <g className="av-head">
          <g className="av-ear av-ear-left">
            <path d="M17.6 18.6 19.2 4.6c.2-1.2 1.4-1.7 2.4-1l7.4 6.6Z" fill={g.mid} />
            <path d="M20.4 14.8 21.3 7l5.1 4.2Z" fill={url('ear')} />
          </g>
          <g className="av-ear av-ear-right">
            <path d="M46.4 18.6 44.8 4.6c-.2-1.2-1.4-1.7-2.4-1l-7.4 6.6Z" fill={g.mid} />
            <path d="M43.6 14.8 42.7 7l-5.1 4.2Z" fill={url('ear')} />
          </g>
          <path d="M32 9c9.5 0 15 6 15 13.5 0 7-6.5 12-15 12s-15-5-15-12C17 15 22.5 9 32 9Z" fill={url('head')} />
          <path d="M32 12.6c1.6 0 2.4 2.4 3 5.4.9 4.4 5.8 5.9 9.4 8.9-2.5 4.9-7 7.6-12.4 7.6s-9.9-2.7-12.4-7.6c3.6-3 8.5-4.5 9.4-8.9.6-3 1.4-5.4 3-5.4Z" fill={url('cream')} />
          <path className="av-back" d="M29.7 10.9l.4 1.8M32 10.3v1.8M34.3 10.9l-.4 1.8" {...round} stroke={g.deep} strokeWidth="0.9" opacity="0.6" />
          <g className="av-face">
            <GingerEyes uid={uid} iris={url('iris')} />
            <path className="av-happy" d="M22.4 23.6Q26 19.6 29.6 23.6M34.4 23.6Q38 19.6 41.6 23.6" {...round} stroke={g.line} strokeWidth="1.6" />
            <ellipse cx="21.8" cy="28.8" rx="2.2" ry="1.2" fill={g.pink} opacity="0.4" />
            <ellipse cx="42.2" cy="28.8" rx="2.2" ry="1.2" fill={g.pink} opacity="0.4" />
            <path d="M30.7 27h2.6c.5 0 .7.5.4.9l-1.3 1.2a.6.6 0 0 1-.8 0l-1.3-1.2c-.3-.4-.1-.9.4-.9Z" fill={g.nose} />
            <path d="M32 28.6v.6m0 0c-.5.9-1.6 1.1-2.3.5m2.3-.5c.5.9 1.6 1.1 2.3.5" {...round} stroke={g.line} strokeWidth="0.7" />
            <path d="M25.6 28.9 17.8 27.6M25.8 30.3l-7.6.8M38.4 28.9l7.8-1.3M38.2 30.3l7.6.8" {...round} stroke={g.whisker} strokeWidth="0.5" opacity="0.85" />
          </g>
        </g>
      </g>
    </>
  );
}

/* ---------- the rider: a chibi bust of a man in riding gear, drawn from a photo the user gave ---------- */
// Short black hair, textured on top and faded at the sides; a neat full beard; thick brows; warm brown skin. A black
// mesh riding jacket with silver reflective chevrons, a hydration pack's harness with its chest buckle, and the
// pack's blue drinking tube. Its own palette, like the ginger kitten; no av-fur.

const RIDER = {
  skin: '#a26a45',
  skinShade: '#86522f',
  skinLight: '#b57d56',
  hair: '#141317',
  beard: '#1b1819',
  lip: '#7c4134',
  iris: '#4a2c1d',
  sclera: '#fbf7f2',
  jacket: '#222428',
  jacketDeep: '#141518',
  strap: '#35383d',
  silver: '#d8dce1',
  tube: '#2d5fd3',
};

const riderEyes: EyeSpec[] = [26.4, 37.6].map((cx) => ({
  cx,
  cy: 27.4,
  rx: 2.9,
  ry: 2.3,
  pupil: { rx: 1.75, ry: 1.75 },
  glint: { dx: 0.6, dy: -0.7, r: 0.55 },
}));

/** Human eyes: white, with a brown iris (and its pupil) that follows the pointer inside, and a lid line above. */
function RiderEyes({ uid }: { uid: string }) {
  const r = RIDER;
  return (
    <g className="av-eyes">
      {riderEyes.map((e, i) => (
        <g className="av-eye" key={i}>
          <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill={r.sclera} />
          <g clipPath={`url(#${uid}-eye-${i})`}>
            <g className={i ? 'av-look-right' : 'av-look-left'}>
              <g className="av-pupil">
                <circle cx={e.cx} cy={e.cy} r={e.pupil!.rx} fill={r.iris} />
                <circle cx={e.cx} cy={e.cy} r="0.85" fill={C.ink} />
              </g>
              <circle cx={e.cx + e.glint.dx} cy={e.cy + e.glint.dy} r={e.glint.r} fill={C.white} />
            </g>
          </g>
          <path d={`M${e.cx - 3.1} ${e.cy - 0.4}Q${e.cx} ${e.cy - 3.3} ${e.cx + 3.1} ${e.cy - 0.4}`} {...round} stroke={r.hair} strokeWidth="0.8" />
        </g>
      ))}
    </g>
  );
}

function RiderArt({ uid }: { uid: string }) {
  const r = RIDER;
  const id = (name: string) => `${uid}-rider-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  return (
    <>
      <EyeClips uid={uid} eyes={riderEyes} />
      <defs>
        <linearGradient id={id('skin')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={r.skinLight} />
          <stop offset="1" stopColor={r.skin} />
        </linearGradient>
        <linearGradient id={id('jacket')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={r.jacket} />
          <stop offset="1" stopColor={r.jacketDeep} />
        </linearGradient>
        <linearGradient id={id('fade')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={r.hair} stopOpacity="0.75" />
          <stop offset="1" stopColor={r.hair} stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="av-body">
        <path d="M12 63c.6-8.6 5.5-13.6 13-15.4L32 46.6l7 1c7.5 1.8 12.4 6.8 13 15.4Z" fill={url('jacket')} />
        <path d="M28.2 39.6h7.6v7.2c0 1.6-1.7 2.6-3.8 2.6s-3.8-1-3.8-2.6Z" fill={r.skinShade} />
        <path d="M25.2 47c.6-2 2.8-2.9 6.8-2.9s6.2.9 6.8 2.9l-.9 2.6c-2.2-.9-9.6-.9-11.8 0Z" fill="#2c2f34" />
        <path d="M32 49.6V63" {...round} stroke="#4b4f56" strokeWidth="0.7" />
        <path d="M21.6 48.6c1.6 4.4 2.6 9.4 2.8 14.4M42.4 48.6c-1.6 4.4-2.6 9.4-2.8 14.4" {...round} stroke={r.strap} strokeWidth="3.4" />
        <path d="M22.4 51.4h2.2M22.9 54.2h2.2M23.3 57h2.2M41.6 51.4h-2.2M41.1 54.2h-2.2M40.7 57h-2.2" {...round} stroke="#26292d" strokeWidth="0.5" />
        <path d="M24.8 55h14.4" {...round} stroke={r.strap} strokeWidth="1.4" />
        <rect x="30.2" y="53.6" width="3.6" height="2.8" rx="0.6" fill="#45494f" />
        <path d="M30.9 54.2l2.2 1.6M33.1 54.2l-2.2 1.6" {...round} stroke={r.silver} strokeWidth="0.5" />
        <path d="M19.4 50.8l-2.2 1.5 2.2 1.5M21.4 50.8l-2.2 1.5 2.2 1.5M44.6 50.8l2.2 1.5-2.2 1.5M42.6 50.8l2.2 1.5-2.2 1.5" {...round} stroke={r.silver} strokeWidth="0.9" />
        <path d="M14 59.6h3.4" {...round} stroke={r.silver} strokeWidth="1.1" />
        <path d="M27 46.4c-2.6.8-4.4 3-4.9 6.6-.4 2.8-.6 5-1.5 6.6" {...round} stroke={r.tube} strokeWidth="0.9" />
        <circle cx="20.5" cy="60" r="0.9" fill={r.jacketDeep} />
        <g className="av-wing av-wing-right">
          <path d="M46.2 50.4c2.8.6 4.8 3.4 5.6 7.4l.6 4.6h-5.2l-1.4-6Z" fill={r.jacket} />
          <path d="M47.4 59.4h4.6" {...round} stroke={r.silver} strokeWidth="1.1" />
          <ellipse cx="49.8" cy="62.7" rx="2" ry="1.7" fill={r.skin} />
        </g>
        <g className="av-head">
          <ellipse cx="18.3" cy="29.4" rx="2.4" ry="3.5" fill={r.skin} />
          <ellipse cx="45.7" cy="29.4" rx="2.4" ry="3.5" fill={r.skin} />
          <path d="M18.6 28.4q.9-1 1.6.2M45.4 28.4q-.9-1-1.6.2" {...round} stroke={r.skinShade} strokeWidth="0.7" />
          <path d="M32 13c8.5 0 13.6 6 13.6 14.6 0 8.9-5.2 16-13.6 16s-13.6-7.1-13.6-16C18.4 19 23.5 13 32 13Z" fill={url('skin')} />
          <path d="M18.6 27.8c-.4-5 .8-7.9 2.8-9.1l2.6.2c-1.6 2-2.4 5-2.4 8.9ZM45.4 27.8c.4-5-.8-7.9-2.8-9.1l-2.6.2c1.6 2 2.4 5 2.4 8.9Z" fill={url('fade')} />
          <path
            d="M19.6 22.6c-.7-4.4.6-8.2 3.4-10.2 1-1.6 2.8-2.2 4.4-1.8 1.4-1.2 3.2-1.4 4.8-.8 1.6-.6 3.6-.2 4.8 1 1.8-.2 3.6.8 4.2 2.2 2.6 1.8 3.8 5.4 3.2 9.6-1.2-2.6-2.8-4-4.6-4.6-2.6-.6-5 .4-7.8-.2-2.8.6-5.2-.4-7.8.2-1.8.6-3.4 2-4.6 4.6Z"
            fill={r.hair}
          />
          <path
            d="M24.6 14.4q.8-.8 1.6 0M28.4 12.8q.8-.8 1.6 0M32.4 12.4q.8-.8 1.6 0M36.2 13.2q.8-.8 1.6 0M39.4 15.2q.8-.8 1.6 0M22.6 17.4q.8-.8 1.6 0M26.4 16.4q.8-.8 1.6 0M30.4 15.6q.8-.8 1.6 0M34.4 15.8q.8-.8 1.6 0M38 16.8q.8-.8 1.6 0"
            {...round}
            stroke="#3a3540"
            strokeWidth="0.6"
          />
          <path
            d="M18.8 28.6c0 8.6 5.4 15.8 13.2 15.8s13.2-7.2 13.2-15.8l-1.1.2c.1 3.6-1.6 6.4-4.6 7.6-1.6-.6-3.2-.9-4.8-.8-1-.3-1.8-.3-2.7-.2-.9-.1-1.7-.1-2.7.2-1.6-.1-3.2.2-4.8.8-3-1.2-4.7-4-4.6-7.6Z"
            fill={r.beard}
            opacity="0.9"
          />
          <path d="M28.4 41.6q1.8.8 3.6.8t3.6-.8M24.4 39.2q.6 1.2 1.4 2M39.6 39.2q-.6 1.2-1.4 2" {...round} stroke="#3b3335" strokeWidth="0.5" />
          <g className="av-face">
            <path className="av-brow av-brow-left" d="M22.4 23.4q3.4-2 7-.6" {...round} stroke={r.hair} strokeWidth="1.8" />
            <path className="av-brow av-brow-right" d="M41.6 23.4q-3.4-2-7-.6" {...round} stroke={r.hair} strokeWidth="1.8" />
            <RiderEyes uid={uid} />
            <path className="av-happy" d="M23.6 28.2Q26.4 25.4 29.2 28.2M34.8 28.2Q37.6 25.4 40.4 28.2" {...round} stroke={r.hair} strokeWidth="1.4" />
            <path d="M31.5 27.6c-.2 1.4-.4 2.6-.7 3.6" {...round} stroke={r.skinShade} strokeWidth="0.6" opacity="0.6" />
            <path d="M30.6 31.8c-.5.9-.3 1.7.5 1.8.4 0 .6-.2.9-.3.3.1.5.3.9.3.8-.1 1-.9.5-1.8" {...round} stroke={r.skinShade} strokeWidth="0.8" />
            <g className="av-mouth">
              <ellipse cx="32" cy="38.4" rx="2.3" ry="1" fill={r.lip} />
              <path d="M29.4 37.7Q32 38.5 34.6 37.7" {...round} stroke="#3a1f1a" strokeWidth="0.6" />
            </g>
            <g className="av-happy">
              <path d="M28.2 37.2Q32 42.6 35.8 37.2Z" fill={C.white} stroke={r.lip} strokeWidth="0.8" strokeLinejoin="round" />
              <path d="M28.8 38.6Q32 39.4 35.2 38.6" {...round} stroke="#e7ded6" strokeWidth="0.4" />
            </g>
          </g>
        </g>
      </g>
    </>
  );
}

export const AVATARS: Avatar[] = [
  { id: 'cat', name: 'Mewby', about: 'The cat', eyes: catEyes, travel: { x: 2.3, y: 1.6 }, dilate: { x: 0.95, y: 0.06 }, pivot: [32, 58], Art: CatArt },
  {
    id: 'sitting-cat',
    name: 'Whole cat',
    about: 'Mewby, sitting',
    eyes: sittingEyes,
    travel: { x: 1.5, y: 1 },
    dilate: { x: 0.9, y: 0.06 },
    pivot: [32, 34],
    Art: SittingCatArt,
  },
  {
    id: 'ginger',
    name: 'Ginger',
    about: 'Blue-eyed kitten',
    eyes: gingerEyes,
    travel: { x: 1.5, y: 1.1 },
    dilate: { x: 0.22, y: 0.18 },
    pivot: [32, 34],
    Art: GingerArt,
  },
  {
    id: 'rider',
    name: 'Rider',
    about: 'Ready to ride',
    eyes: riderEyes,
    travel: { x: 0.9, y: 0.6 },
    dilate: { x: 0.08, y: 0.08 },
    pivot: [32, 46],
    Art: RiderArt,
  },
  { id: 'dog', name: 'Dog', about: 'Floppy ears', eyes: dogEyes, travel: { x: 1.6, y: 1.5 }, dilate: { x: 0.22, y: 0.22 }, pivot: [32, 56], Art: DogArt },
  {
    id: 'princess',
    name: 'Princess',
    about: 'With a crown',
    eyes: princessEyes,
    travel: { x: 1.1, y: 0.8 },
    dilate: { x: 0.12, y: 0.12 },
    pivot: [32, 50],
    Art: PrincessArt,
  },
  { id: 'snake', name: 'Snake', about: 'Coiled up', eyes: snakeEyes, travel: { x: 2.1, y: 0.9 }, dilate: { x: 1.1, y: 0.04 }, pivot: [32, 34], Art: SnakeArt },
  { id: 'owl', name: 'Owl', about: 'Big eyes', eyes: owlEyes, travel: { x: 2.6, y: 2.4 }, dilate: { x: 0.25, y: 0.25 }, pivot: [32, 58], Art: OwlArt },
  { id: 'fox', name: 'Fox', about: 'Bushy tail', eyes: foxEyes, travel: { x: 1.9, y: 0.7 }, dilate: { x: 0.9, y: 0.06 }, pivot: [32, 54], Art: FoxArt },
  { id: 'bunny', name: 'Bunny', about: 'Long ears', eyes: bunnyEyes, travel: { x: 1.4, y: 1.4 }, dilate: { x: 0.24, y: 0.24 }, pivot: [32, 56], Art: BunnyArt },
  { id: 'panda', name: 'Panda', about: 'Loves bamboo', eyes: pandaEyes, travel: { x: 1.1, y: 1.1 }, dilate: { x: 0.24, y: 0.24 }, pivot: [32, 47], Art: PandaArt },
  {
    id: 'sitting-panda',
    name: 'Whole panda',
    about: 'Panda, sitting',
    eyes: sittingPandaEyes,
    travel: { x: 1, y: 0.9 },
    dilate: { x: 0.2, y: 0.2 },
    pivot: [32, 34],
    Art: SittingPandaArt,
    lively: true,
    glow: true,
  },
  { id: 'penguin', name: 'Penguin', about: 'Flappy wings', eyes: penguinEyes, travel: { x: 1, y: 0.8 }, dilate: { x: 0.12, y: 0.12 }, pivot: [32, 58], Art: PenguinArt },
  { id: 'frog', name: 'Frog', about: 'Puffy throat', eyes: frogEyes, travel: { x: 1.7, y: 2.1 }, dilate: { x: 0.2, y: 0.9 }, pivot: [32, 55], Art: FrogArt },
  { id: 'dragon', name: 'Dragon', about: 'Little and fiery', eyes: dragonEyes, travel: { x: 2.2, y: 0.9 }, dilate: { x: 1.1, y: 0.04 }, pivot: [32, 52], Art: DragonArt },
  { id: 'bear', name: 'Bear', about: 'Big hugs', eyes: bearEyes, travel: { x: 1.3, y: 1.3 }, dilate: { x: 0.24, y: 0.24 }, pivot: [32, 56], Art: BearArt },
  { id: 'hamster', name: 'Hamster', about: 'Chubby cheeks', eyes: hamsterEyes, travel: { x: 1, y: 0.8 }, dilate: { x: 0.1, y: 0.1 }, pivot: [32, 57], Art: HamsterArt },
  { id: 'unicorn', name: 'Unicorn', about: 'Magic horn', eyes: unicornEyes, travel: { x: 1.4, y: 1.5 }, dilate: { x: 0.24, y: 0.24 }, pivot: [32, 55], Art: UnicornArt },
  { id: 'robot', name: 'Robot', about: 'Happy to help', eyes: robotEyes, travel: { x: 1.8, y: 1.3 }, dilate: { x: 0.1, y: 0.1 }, pivot: [32, 47], Art: RobotArt },
];

export const avatarById = (id: string | null | undefined): Avatar => AVATARS.find((a) => a.id === id) ?? AVATARS[0];

/** The numbers each avatar's CSS reads: pupil travel and widening, and where the head turns about. */
export const avatarStyle = (a: Avatar): CSSProperties =>
  ({
    '--av-tx': a.travel.x,
    '--av-ty': a.travel.y,
    '--av-dx': a.dilate.x,
    '--av-dy': a.dilate.y,
    '--av-pivot': `${a.pivot[0]}px ${a.pivot[1]}px`,
  }) as CSSProperties;
