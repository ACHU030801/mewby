import { useEffect, useId, useRef } from 'react';
import { avatarById, avatarStyle } from './avatars';

export type CatMood = 'idle' | 'happy' | 'sleepy';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const between = (min: number, max: number) => min + Math.random() * (max - min);

/**
 * The bubble's companion: Mewby the cat unless another was chosen (floating/avatars.tsx draws them all).
 * It blinks, now and then flicks an ear (or its tongue, or its crown) or glances aside, watches the pointer, and
 * hops when a note is filed. Idle motion is quick and rare because the bubble sits in the corner of the eye all day.
 */
export function Cat({
  mood,
  open,
  look,
  avatar,
}: {
  mood: CatMood;
  open: boolean;
  look: { h: 'left' | 'right'; v: 'up' | 'down' };
  avatar?: string | null;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const uid = `bubble-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const a = avatarById(avatar);
  const Art = a.Art;
  const rest = useRef({ x: 0, y: 0 });

  // Where the eyes rest: toward the note card while it is open, straight ahead otherwise.
  useEffect(() => {
    rest.current = open ? { x: look.h === 'right' ? -0.7 : 0.7, y: look.v === 'up' ? -0.8 : 0.8 } : { x: 0, y: 0 };
    setLook(ref.current, rest.current.x, rest.current.y);
  }, [open, look.h, look.v]);

  // Blinks, ear twitches and the odd glance, each on its own unhurried random clock.
  useEffect(() => {
    if (calm()) return;
    const el = ref.current;
    if (!el) return;
    const timers: number[] = [];
    const flash = (cls: string, ms: number) => {
      el.classList.add(cls);
      timers.push(window.setTimeout(() => el.classList.remove(cls), ms));
    };
    const loop = (min: number, max: number, act: () => void) => {
      const tick = () => {
        act();
        timers.push(window.setTimeout(tick, between(min, max)));
      };
      timers.push(window.setTimeout(tick, between(min, max)));
    };
    loop(3500, 7500, () => {
      flash('is-blink', 140);
      if (Math.random() < 0.2) timers.push(window.setTimeout(() => flash('is-blink', 120), 260));
    });
    loop(14000, 30000, () => flash(Math.random() < 0.5 ? 'is-twitch-left' : 'is-twitch-right', 260));
    loop(20000, 40000, () => {
      if (el.dataset.watching) return;
      setLook(el, Math.random() < 0.5 ? -1 : 1, between(-0.3, 0.3));
      timers.push(window.setTimeout(() => !el.dataset.watching && setLook(el, rest.current.x, rest.current.y), 1300));
    });
    return () => timers.forEach(clearTimeout);
  }, []);

  // The eyes follow the pointer while it moves over the bubble or the card, then settle back.
  useEffect(() => {
    if (calm()) return;
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    let settle = 0;
    const onMove = (e: MouseEvent) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const box = el.getBoundingClientRect();
        const dx = e.clientX - (box.left + box.width / 2);
        const dy = e.clientY - (box.top + box.height * 0.55);
        const dist = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, dist / 90);
        el.dataset.watching = '1';
        setLook(el, (dx / dist) * reach, (dy / dist) * reach);
        clearTimeout(settle);
        settle = window.setTimeout(() => {
          delete el.dataset.watching;
          setLook(el, rest.current.x, rest.current.y);
        }, 2200);
      });
    };
    window.addEventListener('mousemove', onMove);
    return () => {
      window.removeEventListener('mousemove', onMove);
      cancelAnimationFrame(frame);
      clearTimeout(settle);
    };
  }, []);

  return (
    <svg
      ref={ref}
      className={`cat av av-${a.id} is-${mood}${open ? ' is-open' : ''}`}
      style={avatarStyle(a)}
      viewBox="0 0 64 64"
      width="64"
      height="64"
      aria-hidden
    >
      <defs>
        {/* A faint rim around the whole figure keeps it visible on dark desktops. It follows the outline as one shape,
            so no line shows where an ear or a tail meets the body. */}
        <filter id={`${uid}-rim`} filterUnits="userSpaceOnUse" x="-8" y="-14" width="80" height="86">
          <feMorphology in="SourceAlpha" operator="dilate" radius="1" result="grown" />
          <feFlood floodColor="#fff" floodOpacity="0.16" />
          <feComposite in2="grown" operator="in" result="rim" />
          <feMerge>
            <feMergeNode in="rim" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g filter={`url(#${uid}-rim)`}>
        <Art uid={uid} />
      </g>
    </svg>
  );
}

/** Both eyes look the same way here; the sidebar mark aims each one on its own. */
function setLook(el: SVGSVGElement | null, x: number, y: number) {
  if (!el) return;
  for (const k of ['--lx', '--rx']) el.style.setProperty(k, x.toFixed(3));
  for (const k of ['--ly', '--ry']) el.style.setProperty(k, y.toFixed(3));
}
