import { useId, type CSSProperties, type ReactNode } from 'react';
import type { HabitKind } from '../lib/habits';

/*
 * A small drawing for each kind of habit, drawn here rather than taken from an icon set: a glass, an eye, a figure
 * stretching, someone sitting up straight, an arrow in a target, a steaming bowl, a moon, a sprout. Each has a moment it
 * plays once: the glass fills, the eye blinks and looks far off, the arms go up. It plays when shown with `play`
 * (a card arriving, the companion holding it up) and when the row it's in is hovered (`.ha-host`); it never loops.
 * The resting drawing is the moment's last frame. Styles in src/styles/habit-art.css.
 */

const sparkle = (x: number, y: number, s: number) => `M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`;

const STROKE = { stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const LINE = { fill: 'none', ...STROKE } as const;
const GLASS = 'M15.5 12.5h17l-2.3 25.2a2.6 2.6 0 0 1-2.6 2.3h-7.2a2.6 2.6 0 0 1-2.6-2.3Z';

const ART: Record<HabitKind, (uid: string) => ReactNode> = {
  water: (uid) => (
    <>
      <defs>
        <clipPath id={`${uid}-glass`}>
          <path d={GLASS} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid}-glass)`}>
        <g className="ha-level">
          <path className="ha-wave" d="M0 22q4-2.4 8 0t8 0 8 0 8 0 8 0 8 0 8 0V44H0Z" fill="currentColor" opacity="0.3" />
        </g>
      </g>
      <path d={GLASS} {...LINE} />
      <path className="ha-drop" d="M24 2.5c1.6 2.2 2.4 3.6 2.4 4.6a2.4 2.4 0 0 1-4.8 0c0-1 .8-2.4 2.4-4.6Z" fill="currentColor" />
    </>
  ),
  eyes: () => (
    <g className="ha-eye">
      <path d="M5.5 24c4.6-7.4 10.8-11 18.5-11s13.9 3.6 18.5 11c-4.6 7.4-10.8 11-18.5 11S10.1 31.4 5.5 24Z" {...LINE} />
      <g className="ha-pupil">
        <circle cx="24" cy="24" r="6.2" fill="currentColor" opacity="0.28" />
        <circle cx="24" cy="24" r="3.3" fill="currentColor" />
        <circle cx="25.7" cy="22.3" r="1.15" fill="var(--ha-soft)" />
      </g>
    </g>
  ),
  move: () => (
    <>
      <g className="ha-body">
        <circle cx="24" cy="10" r="3.7" fill="currentColor" />
        <path d="M24 16.5v12.5M24 29l-5.5 11M24 29l5.5 11" {...LINE} />
        <path className="ha-arm-l" d="M24 18.5l-7-9" {...LINE} />
        <path className="ha-arm-r" d="M24 18.5l7-9" {...LINE} />
      </g>
      <path className="ha-spark" d="M11 8.5l-2.5-1.5M10.5 13.5H7.5M37 8.5l2.5-1.5M37.5 13.5h3" {...LINE} strokeWidth={2} />
    </>
  ),
  posture: () => (
    <>
      <path d="M15 31.5h16M17 31.5l-1 9.5M29 31.5l1 9.5" {...LINE} />
      <path d="M20 28.5h10.5l1.5 10" {...LINE} />
      <g className="ha-torso">
        <path d="M20 28.5V15" {...LINE} />
        <circle cx="20" cy="9.5" r="3.7" fill="currentColor" />
        <path d="M20 18.5l6.5 5" {...LINE} />
      </g>
    </>
  ),
  focus: () => (
    <>
      <g className="ha-target">
        <circle cx="21" cy="27" r="14" {...LINE} />
        <circle cx="21" cy="27" r="8.2" {...LINE} opacity="0.55" />
        <circle cx="21" cy="27" r="3.2" fill="currentColor" />
      </g>
      <g className="ha-arrow">
        <path d="M21.5 26.5L37 11" {...LINE} />
        <path d="M37 11V6M37 11h5" {...LINE} strokeWidth={2.2} />
      </g>
    </>
  ),
  meal: () => (
    <>
      <path d="M8 25h32a16 13 0 0 1-32 0Z" {...STROKE} fill="currentColor" fillOpacity="0.16" />
      <path d="M19 40.5h10" {...LINE} />
      <path className="ha-steam ha-s1" d="M17 19.5c-2.2-2.6 2.2-4.6 0-7.8" {...LINE} strokeWidth={2.2} />
      <path className="ha-steam ha-s2" d="M24 18c-2.2-2.6 2.2-4.6 0-7.8" {...LINE} strokeWidth={2.2} />
      <path className="ha-steam ha-s3" d="M31 19.5c-2.2-2.6 2.2-4.6 0-7.8" {...LINE} strokeWidth={2.2} />
    </>
  ),
  winddown: () => (
    <>
      <path className="ha-moon" d="M23.44 12.01A14 14 0 1 0 37.74 28.69A11 11 0 0 1 23.44 12.01Z" {...STROKE} fill="currentColor" fillOpacity="0.2" />
      <path className="ha-star ha-st1" d={sparkle(38, 9, 3.6)} fill="currentColor" />
      <path className="ha-star ha-st2" d={sparkle(43, 17.5, 2.3)} fill="currentColor" />
    </>
  ),
  other: () => (
    <>
      <path d="M12 41h24" {...LINE} />
      <path className="ha-stem" d="M24 41V21" {...LINE} />
      <path className="ha-leaf ha-leaf-l" d="M24 28c-1.4-6-6-9.2-12-9.2 0 6.2 4.6 9.6 12 9.2Z" {...STROKE} fill="currentColor" fillOpacity="0.2" />
      <path className="ha-leaf ha-leaf-r" d="M24 23.5c1-6.6 5.6-10.6 12.6-10.6 0 7-5 10.9-12.6 10.6Z" {...STROKE} fill="currentColor" fillOpacity="0.2" />
    </>
  ),
};

export function HabitArt({ kind, size = 40, play = false, bare = false, className }: { kind: HabitKind; size?: number; play?: boolean; bare?: boolean; className?: string }) {
  const uid = `ha${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const style = { '--ha-size': `${size}px` } as CSSProperties;
  return (
    <span className={`ha ha-${kind}${bare ? ' is-bare' : ''}${play ? ' is-play' : ''}${className ? ` ${className}` : ''}`} style={style} aria-hidden>
      <svg viewBox="0 0 48 48">{ART[kind](uid)}</svg>
    </span>
  );
}
