import { useEffect, useId, useRef, useSyncExternalStore, type RefObject } from 'react';
import { avatarById, avatarStyle } from '../../floating/avatars';

// Mewby in the sidebar, or whichever companion was chosen (floating/avatars.tsx): the same drawings as the bubble,
// alive to the pointer. What follows is written for the cat; the others do the same with their own eyes and ears
// (the snake and the princess flick a tongue or a crown instead), all mapped in src/styles/avatars.css.
//
// It watches the pointer anywhere in the window: the eyes snap to it, and the head turns after them, a beat later.
// Each eye aims on its own, so the eyes cross a little when the pointer is on the cat's nose. The pupils widen when
// the pointer comes close or moves fast, the ears perk as it arrives, and the ear on that side flicks. It blinks now
// and then while the pointer is moving. After a while with no pointer movement it dozes off, and it wakes when the
// pointer moves again. Nothing moves under reduced motion.
//
// Given a field to watch (the reminder composer's), it reads along while you type there: the eyes follow the text
// cursor rather than the pointer, and the ears stay up. Each new `cheer` is a celebration: the happy eyes for 1.6s
// and a hop (just the eyes under reduced motion), with each companion's own flourish from avatars.css. While
// `thinking` (Claude suggesting habits), it looks up and away, towards the thought bubbles beside its head, and
// stays awake however long it takes.

const DOZE_AFTER = 40_000;
/** Where it looks while thinking: up and to the right, where the page draws its thought bubbles. */
const THINK = { lx: 0.5, ly: -0.85, rx: 0.5, ry: -0.85, hx: 0.3, hy: -0.45 };
/** How long each value takes to catch up, in ms: the eyes lead and the head follows. */
const TAU = { lx: 55, ly: 55, rx: 55, ry: 55, hx: 280, hy: 280, dil: 220, perk: 160 };
type Key = keyof typeof TAU;
const KEYS = Object.keys(TAU) as Key[];

const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const subscribeReduce = (cb: () => void) => {
  reduceQuery.addEventListener('change', cb);
  return () => reduceQuery.removeEventListener('change', cb);
};
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Where the text cursor of a one-line field is on screen, measured with the field's own font. */
let measure: CanvasRenderingContext2D | null = null;
function caretPoint(input: HTMLInputElement): { x: number; y: number } {
  const box = input.getBoundingClientRect();
  const cs = getComputedStyle(input);
  measure ??= document.createElement('canvas').getContext('2d');
  let w = 0;
  const upto = input.value.slice(0, input.selectionEnd ?? input.value.length);
  if (measure && upto) {
    measure.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    w = measure.measureText(upto).width;
  }
  const left = box.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
  const right = box.right - parseFloat(cs.paddingRight);
  return { x: Math.min(right, left + w - input.scrollLeft), y: box.top + box.height / 2 };
}

/** The app mark: Mewby, the cat from the floating bubble and the app icon, or the companion chosen instead. */
export function AppMark({
  size = 30,
  avatar,
  cheer = 0,
  watch,
  thinking = false,
}: {
  size?: number;
  avatar?: string | null;
  /** Raise it to celebrate once more. */
  cheer?: number;
  /** A field to read along with while it has the keyboard. */
  watch?: RefObject<HTMLInputElement | null>;
  /** Lost in thought: looking up and away, ignoring the pointer. */
  thinking?: boolean;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const thinkingRef = useRef(thinking);
  const cheered = useRef(cheer);
  const calm = useSyncExternalStore(subscribeReduce, () => reduceQuery.matches);
  const uid = `mark-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const a = avatarById(avatar);
  const Art = a.Art;
  const eyes = a.eyes;

  useEffect(() => {
    const el = ref.current;
    if (calm || !el) return;

    const cur: Record<Key, number> = { lx: 0, ly: 0, rx: 0, ry: 0, hx: 0, hy: 0, dil: 0, perk: 0 };
    const tgt: Record<Key, number> = { ...cur };
    let pointer: { x: number; y: number; t: number } | null = null;
    let dirty = false;
    let near = 0; // 0 far away … 1 on the cat
    let excite = 0; // a fast pointer, fading over a second or so
    let dozing = false;
    let listening = false;
    let lastTwitch = 0;
    let raf = 0;
    let last = 0;
    const timers = new Set<number>();
    const later = (ms: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
      return id;
    };
    const flash = (cls: string, ms: number) => {
      el.classList.add(cls);
      later(ms, () => el.classList.remove(cls));
    };
    // The sidebar can be collapsed (visibility: hidden) or, on a phone, off the screen.
    const shown = (box: DOMRect) => box.width > 0 && box.right > 0 && (el.checkVisibility?.({ visibilityProperty: true }) ?? true);

    // Where to look, from the latest pointer position; read once per frame.
    const aim = () => {
      dirty = false;
      if (thinkingRef.current) {
        Object.assign(tgt, THINK);
        return;
      }
      if (!pointer) return;
      const box = el.getBoundingClientRect();
      if (!shown(box)) return;
      const unit = box.width / 64;
      const toward = (ux: number, uy: number, reachPx: number) => {
        const dx = pointer!.x - (box.left + ux * unit);
        const dy = pointer!.y - (box.top + uy * unit);
        const d = Math.hypot(dx, dy) || 1;
        const reach = Math.min(1, d / reachPx);
        return { x: (dx / d) * reach, y: (dy / d) * reach, d, dx };
      };
      const left = toward(eyes[0].cx, eyes[0].cy, 40);
      const right = toward(eyes[1].cx, eyes[1].cy, 40);
      const head = toward(32, 37, 360);
      tgt.lx = left.x;
      tgt.ly = left.y;
      tgt.rx = right.x;
      tgt.ry = right.y;
      tgt.hx = head.x * 0.85;
      tgt.hy = head.y * 0.85;
      const wasNear = near;
      near = clamp01((280 - head.d) / 240);
      // The pointer has just arrived: the ear on its side flicks.
      if (wasNear < 0.55 && near >= 0.55 && pointer.t - lastTwitch > 4000) {
        lastTwitch = pointer.t;
        flash(head.dx < 0 ? 'is-twitch-left' : 'is-twitch-right', 320);
      }
    };

    const write = () => {
      for (const k of KEYS) el.style.setProperty(`--${k}`, cur[k].toFixed(3));
    };
    const step = (t: number) => {
      const dt = last ? Math.min(64, t - last) : 16;
      last = t;
      if (dirty) aim();
      excite *= Math.exp(-dt / 700);
      const deep = thinkingRef.current;
      tgt.dil = dozing ? 0 : deep ? 0.2 : Math.max(near, excite * 0.8, listening ? 0.5 : 0);
      tgt.perk = dozing ? -0.6 : deep ? 0.4 : near > 0.85 || listening ? 1 : Math.max(near * 0.6, excite * 0.6);
      let moving = excite > 0.01;
      for (const k of KEYS) {
        const gap = tgt[k] - cur[k];
        cur[k] += gap * (1 - Math.exp(-dt / TAU[k]));
        if (Math.abs(gap) > 0.002) moving = true;
      }
      write();
      raf = moving ? requestAnimationFrame(step) : 0;
      if (!raf) last = 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(step);
    };

    // With no pointer to watch, the cat looks back down at the page.
    const rest = (chinDown: number) => {
      pointer = null;
      near = 0;
      Object.assign(tgt, thinkingRef.current ? THINK : { lx: 0, ly: 0.3, rx: 0, ry: 0.3, hx: 0, hy: chinDown });
      kick();
    };

    let dozeTimer = 0;
    let leaveTimer = 0;
    const doze = () => {
      // Never mid-thought.
      if (thinkingRef.current) {
        dozeTimer = window.setTimeout(doze, DOZE_AFTER);
        return;
      }
      dozing = true;
      el.classList.add('is-dozing');
      rest(0.4);
    };
    const wake = () => {
      dozing = false;
      el.classList.remove('is-dozing');
      later(420, () => flash('is-blink', 150));
    };

    const onMove = (e: PointerEvent) => {
      const t = performance.now();
      if (pointer) {
        const speed = Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) / Math.max(8, t - pointer.t);
        excite = Math.max(excite, clamp01((speed - 1.4) / 2.6));
      }
      pointer = { x: e.clientX, y: e.clientY, t };
      dirty = true;
      if (dozing) wake();
      clearTimeout(leaveTimer);
      clearTimeout(dozeTimer);
      dozeTimer = window.setTimeout(doze, DOZE_AFTER);
      kick();
    };
    // Gone off the window (or to another app): the cat keeps staring where it was, then gives up.
    const giveUp = () => {
      clearTimeout(leaveTimer);
      leaveTimer = window.setTimeout(() => !dozing && rest(0), 1500);
    };
    const onLeave = (e: PointerEvent) => !e.relatedTarget && giveUp();
    const onBlur = () => giveUp();

    // Blinks, only while awake: every 4.5–9s, sometimes twice.
    const blink = () => {
      if (!dozing && shown(el.getBoundingClientRect())) {
        flash('is-blink', 150);
        if (Math.random() < 0.2) later(300, () => flash('is-blink', 130));
      }
      later(between(4500, 9000), blink);
    };
    later(between(2500, 6000), blink);

    // Reading along: each keystroke, click or selection in the watched field puts the gaze on its text cursor.
    const field = watch?.current ?? null;
    const read = () => {
      if (!field || document.activeElement !== field) return;
      listening = true;
      pointer = { ...caretPoint(field), t: performance.now() };
      dirty = true;
      if (dozing) wake();
      clearTimeout(leaveTimer);
      clearTimeout(dozeTimer);
      dozeTimer = window.setTimeout(doze, DOZE_AFTER);
      kick();
    };
    const stopReading = () => {
      listening = false;
      kick();
    };
    const fieldEvents = ['focus', 'input', 'keyup', 'click', 'select'] as const;
    if (field) {
      for (const type of fieldEvents) field.addEventListener(type, read);
      field.addEventListener('blur', stopReading);
      if (document.activeElement === field) read();
    }

    // Starting or stopping a thought: up and away, or back to the pointer (or the page, with no pointer about).
    const onThink = () => {
      if (dozing) wake();
      if (thinkingRef.current) dirty = true;
      else if (pointer) dirty = true;
      else rest(0);
      kick();
    };
    el.addEventListener('mark-think', onThink);

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onMove, { passive: true });
    document.addEventListener('pointerout', onLeave);
    window.addEventListener('blur', onBlur);
    dozeTimer = window.setTimeout(doze, DOZE_AFTER);
    if (thinkingRef.current) {
      dirty = true;
      kick();
    } else if (!listening) rest(0);

    return () => {
      if (field) {
        for (const type of fieldEvents) field.removeEventListener(type, read);
        field.removeEventListener('blur', stopReading);
      }
      el.removeEventListener('mark-think', onThink);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      document.removeEventListener('pointerout', onLeave);
      window.removeEventListener('blur', onBlur);
      cancelAnimationFrame(raf);
      clearTimeout(dozeTimer);
      clearTimeout(leaveTimer);
      timers.forEach(clearTimeout);
      el.classList.remove('is-dozing', 'is-blink', 'is-twitch-left', 'is-twitch-right');
      for (const k of KEYS) el.style.removeProperty(`--${k}`);
    };
  }, [calm, eyes, watch]);

  useEffect(() => {
    if (thinkingRef.current === thinking) return;
    thinkingRef.current = thinking;
    ref.current?.dispatchEvent(new Event('mark-think'));
  }, [thinking]);

  // A celebration: the happy eyes, and a hop unless motion is reduced.
  useEffect(() => {
    const el = ref.current;
    if (!el || cheer === cheered.current) return;
    cheered.current = cheer;
    el.classList.remove('is-happy', 'is-hop');
    void el.getBoundingClientRect();
    el.classList.add('is-happy');
    if (!calm) el.classList.add('is-hop');
    const hop = window.setTimeout(() => el.classList.remove('is-hop'), 560);
    const happy = window.setTimeout(() => el.classList.remove('is-happy'), 1600);
    return () => {
      clearTimeout(hop);
      clearTimeout(happy);
      el.classList.remove('is-happy', 'is-hop');
    };
  }, [cheer, calm]);

  return (
    <svg ref={ref} className={`app-mark av av-${a.id}${thinking ? ' is-thinking' : ''}`} style={avatarStyle(a)} width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <Art uid={uid} />
    </svg>
  );
}
