import { useEffect, useId, useRef, type RefObject } from 'react';
import { avatarById, avatarStyle } from './avatars';
import { bridge } from './bridge';

/** `angry`: a habit nudge left waiting (only the whole panda draws it; see App.tsx). */
export type CatMood = 'idle' | 'happy' | 'sleepy' | 'angry';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const between = (min: number, max: number) => min + Math.random() * (max - min);

/** The test copy of the app (FLOAT_TEST_ISOLATE) loads the page with ?test=1, and may then set a life going by hand. */
const TESTING = new URLSearchParams(location.search).get('test') === '1';

// A lively companion's clock: a quiet spell long enough for a nap, how long the nap lasts, how often, awake and
// idle, it gets up to something, and how long the pointer must have been away for it to wave hello when it comes.
const NAP_AFTER = 12 * 60_000;
const NAP_FOR: [number, number] = [6 * 60_000, 10 * 60_000];
const ACT_EVERY: [number, number] = [24_000, 60_000];
const HELLO_AFTER = 45_000;

// The happy dance is only ever asked for, from the menu's Actions; the others it also does in its own time.
type Act = 'stroll' | 'hop' | 'smile' | 'look' | 'wave' | 'tilt' | 'hum' | 'dance';
const ACTS: string[] = ['stroll', 'hop', 'smile', 'look', 'wave', 'tilt', 'hum', 'dance'] satisfies Act[];
/** What an act leaves on the svg while it lasts. */
const ACTING = ['is-smile', 'is-hop', 'is-wave', 'is-tilt', 'is-hum', 'is-dance'];
type Rest = RefObject<{ x: number; y: number }>;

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
  roam = true,
}: {
  mood: CatMood;
  open: boolean;
  look: { h: 'left' | 'right'; v: 'up' | 'down' };
  avatar?: string | null;
  /** Whether a lively companion may stroll away from its spot (the menu's Whole Panda Strolls About). */
  roam?: boolean;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const uid = `bubble-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const a = avatarById(avatar);
  const Art = a.Art;
  const rest = useRef({ x: 0, y: 0 });
  useLife(ref, a.lively === true, mood, open, roam, rest);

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
            so no line shows where an ear or a tail meets the body. A painted companion (a.glow) has a soft glow
            instead, which fades out rather than drawing a line. */}
        <filter id={`${uid}-rim`} filterUnits="userSpaceOnUse" x="-8" y="-14" width="80" height="86">
          {a.glow ? (
            <>
              <feMorphology in="SourceAlpha" operator="dilate" radius="0.5" result="grown" />
              <feGaussianBlur in="grown" stdDeviation="1.1" result="soft" />
              <feFlood floodColor="#eef1ff" floodOpacity="0.3" />
              <feComposite in2="soft" operator="in" result="rim" />
            </>
          ) : (
            <>
              <feMorphology in="SourceAlpha" operator="dilate" radius="1" result="grown" />
              <feFlood floodColor="#fff" floodOpacity="0.16" />
              <feComposite in2="grown" operator="in" result="rim" />
            </>
          )}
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

/**
 * A lively companion's life in the bubble (the whole panda). Sitting is its rest. Now and then, awake and idle, it
 * strolls a little way along the screen and back, hops, grins, looks about, waves, tilts its head or hums a tune;
 * the pointer coming back after a quiet spell gets a wave hello. After a long quiet spell it naps, and
 * the pointer coming over it wakes it with a stretch and a yawn. A mood comes first: cross, happy, or the binder away
 * (it sleeps) stops whatever it was doing, and if it's out on a stroll it hurries home. So does the pointer coming
 * over it mid-stroll: it stops and looks, and walks home once the pointer has gone. desktop/main.mjs moves the window
 * and says when it is walking; opening the note brings it home at once. The bubble menu's Actions ask for any of it
 * now, to try it out.
 */
function useLife(ref: RefObject<SVGSVGElement | null>, lively: boolean, mood: CatMood, open: boolean, roam: boolean, rest: Rest) {
  const away = useRef(false); // off its spot, or on the way
  const busy = useRef(false); // in the middle of a stroll
  const trip = useRef(0); // the stroll going on; a newer one (or a stop) makes an older one give up
  const asleep = useRef(false);
  const napFor = useRef(0);
  const sleptAt = useRef(0);
  const poked = useRef(Date.now()); // the last sign of someone about: the pointer over it, the note opened, a mood
  const held = useRef(false); // a nap asked for from the menu: the pointer wakes it only once it has left and come back
  const was = useRef(mood);

  // Walking, while the desktop app moves the window: standing, the legs going, eyes on the way ahead.
  useEffect(() => {
    const el = ref.current;
    if (!el || !lively) return;
    const off = bridge.onWalk((w) => {
      el.classList.toggle('is-walking', Boolean(w));
      el.classList.toggle('is-walk-left', w?.dir === 'left');
      el.classList.toggle('is-hurry', Boolean(w?.hurry));
      if (w) {
        el.classList.add('is-standing');
        setLook(el, w.dir === 'left' ? -1 : 1, 0.15);
      }
    });
    return () => {
      off();
      el.classList.remove('is-walking', 'is-walk-left', 'is-hurry', 'is-standing', 'is-asleep', 'is-waking', ...ACTING);
      if (asleep.current) bridge.napping(false);
      asleep.current = false;
      away.current = false;
      busy.current = false;
      trip.current++;
    };
  }, [ref, lively]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !lively) return;
    const timers = new Set<number>();
    let live = true;
    const later = (ms: number, fn: () => void) => {
      const t = window.setTimeout(() => {
        timers.delete(t);
        if (live) fn();
      }, ms);
      timers.add(t);
    };
    const pause = (ms: number) => new Promise<void>((resolve) => later(ms, resolve));
    const flash = (cls: string, ms: number) => {
      el.classList.add(cls);
      later(ms, () => el.classList.remove(cls));
    };
    const settle = () => setLook(el, rest.current.x, rest.current.y);
    poked.current = Date.now();

    const sitDown = () => {
      el.classList.remove('is-standing');
      settle();
    };
    const goHome = async (hurry: boolean) => {
      const my = ++trip.current;
      busy.current = true;
      el.classList.add('is-standing');
      const r = await bridge.stroll(hurry ? 'hurry' : 'home');
      if (my !== trip.current || !live) return;
      away.current = r.away;
      busy.current = false;
      if (r.away) return;
      await pause(220);
      if (my === trip.current) sitDown();
    };
    // Asked for from the menu, it goes even with strolls turned off.
    const stroll = async (asked = false) => {
      const my = ++trip.current;
      busy.current = true;
      el.classList.add('is-standing');
      await pause(320);
      if (my !== trip.current) return;
      away.current = true;
      const out = await bridge.stroll(asked ? 'go' : 'away');
      if (my !== trip.current || !live) return;
      away.current = out.away;
      if (!out.away) {
        busy.current = false;
        return sitDown();
      }
      // A look about before heading back.
      setLook(el, Math.random() < 0.5 ? -0.8 : 0.8, between(-0.2, 0.3));
      await pause(between(900, 1500));
      if (my !== trip.current) return;
      setLook(el, 0, 0.2);
      await pause(between(700, 1300));
      if (my !== trip.current) return;
      await goHome(false);
    };
    const sleep = () => {
      if (asleep.current) return;
      asleep.current = true;
      sleptAt.current = Date.now();
      napFor.current = between(...NAP_FOR);
      el.classList.remove(...ACTING);
      el.classList.add('is-asleep');
      bridge.napping(true);
    };
    const wake = (stretch: boolean) => {
      poked.current = Date.now();
      held.current = false;
      if (!asleep.current) return;
      asleep.current = false;
      el.classList.remove('is-asleep');
      bridge.napping(false);
      if (stretch) flash('is-waking', 1100);
    };
    const act = (name: Act) => {
      if (name === 'stroll') void stroll();
      else if (name === 'hop') flash('is-hop', 560);
      else if (name === 'smile') flash('is-smile', 1800);
      else if (name === 'wave') flash('is-wave', 1900);
      else if (name === 'hum') flash('is-hum', 2900);
      else if (name === 'dance') flash('is-dance', 3250);
      else if (name === 'tilt') {
        // Head on one side, eyes up the same way, as if wondering about something.
        const side = Math.random() < 0.5 ? -1 : 1;
        el.style.setProperty('--pd-tilt', String(side));
        setLook(el, side * 0.5, -0.5);
        flash('is-tilt', 2000);
        later(2000, settle);
      } else {
        setLook(el, -0.9, 0);
        later(1100, () => setLook(el, 0.9, 0));
        later(2200, settle);
      }
    };
    const choose = (): Act => {
      const r = Math.random();
      if (calm()) return r < 0.6 ? 'smile' : 'look';
      if (roam && r < 0.3) return 'stroll';
      const w = roam ? (r - 0.3) / 0.7 : r;
      return w < 0.14 ? 'hop' : w < 0.32 ? 'smile' : w < 0.46 ? 'look' : w < 0.64 ? 'wave' : w < 0.82 ? 'tilt' : 'hum';
    };
    const idle = mood === 'idle' && !open;
    const wasAsleep = was.current === 'sleepy';
    was.current = mood;
    if (TESTING) {
      Object.assign(window, {
        __mewbyLife: {
          act: (name: Act | 'nap' | 'wake') => (name === 'nap' ? sleep() : name === 'wake' ? wake(true) : act(name)),
          state: () => ({ away: away.current, asleep: asleep.current, busy: busy.current, mood, open, classes: el.getAttribute('class') }),
          // As if nobody had been about for this long.
          quiet: (ms: number) => void (poked.current = Date.now() - ms),
        },
      });
    }

    if (open) {
      // Opening the note brought it home (desktop/main.mjs); it sits, awake.
      away.current = false;
      busy.current = false;
      trip.current++;
      wake(false);
      sitDown();
    } else if (mood === 'sleepy') {
      if (away.current) void goHome(true);
      sleep();
    } else if (!idle) {
      wake(false);
      el.classList.remove(...ACTING);
      if (away.current) void goHome(true);
      else if (!busy.current) sitDown();
    } else {
      // Idle again: the binder back (it wakes), or a mood over; out on a stroll that was cut short, it heads home.
      if (wasAsleep) wake(!calm());
      if (away.current) void goHome(false);
      else sitDown();
    }

    // The pointer over it: a sleeper wakes; back after a quiet spell, it waves hello; out on a stroll, it stops to
    // look, and heads home once left alone. Only
    // the pointer moving, over the companion itself, counts: a window walking under a still pointer brings mouse
    // moves too, and so does the pointer crossing the window's see-through margin.
    const homeTimer: number[] = [];
    let seen = { x: NaN, y: NaN };
    const onMove = (e: MouseEvent) => {
      if (e.screenX === seen.x && e.screenY === seen.y) return;
      seen = { x: e.screenX, y: e.screenY };
      const r = el.getBoundingClientRect();
      if (e.clientX < r.left - 6 || e.clientX > r.right + 6 || e.clientY < r.top - 6 || e.clientY > r.bottom + 6) {
        held.current = false;
        return;
      }
      const quiet = Date.now() - poked.current;
      poked.current = Date.now();
      if (!idle) return;
      if (asleep.current) {
        if (!held.current) wake(!calm());
      } else if (quiet > HELLO_AFTER && !busy.current && !away.current && !calm()) flash('is-wave', 1900);
      if (busy.current && away.current) {
        trip.current++;
        busy.current = false;
        void bridge.stroll('stop').then((r) => (away.current = r.away));
      }
      if (away.current) {
        for (const t of homeTimer) clearTimeout(t);
        homeTimer.length = 0;
        const t = window.setTimeout(() => live && away.current && !busy.current && void goHome(false), 2500);
        homeTimer.push(t);
        timers.add(t);
      }
    };
    // The pointer leaving the window has left it too.
    const onOut = (e: MouseEvent) => {
      if (!e.relatedTarget) held.current = false;
    };
    if (idle) {
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseout', onOut);
    }

    // The menu's Actions: one thing, now. Asleep, it wakes for it first; asked to nap while out on a stroll, it
    // hurries home and naps there, and stays asleep (the pointer likely still over it from the menu) until the pointer
    // has gone and come back. The jump and the cross face are moods, so App.tsx does those.
    const ask = async (name: string) => {
      poked.current = Date.now();
      if (!idle) return;
      if (name === 'nap') {
        if (asleep.current) return wake(true);
        if (busy.current || away.current) await goHome(true);
        if (asleep.current) return;
        sleep();
        held.current = true;
        return;
      }
      if (!ACTS.includes(name)) return;
      if (asleep.current) {
        wake(false);
        await pause(450);
      }
      if (name !== 'stroll') act(name as Act);
      else if (!busy.current && !away.current) void stroll(true);
    };
    const offAct = bridge.onAct((name) => void ask(name));

    // Its clock, while idle: something to do now and then, a nap after a quiet spell, and waking after it.
    if (idle) {
      const tick = () =>
        later(between(...ACT_EVERY), () => {
          if (!asleep.current && !busy.current && !away.current && !el.dataset.watching) act(choose());
          tick();
        });
      tick();
      const clock = () =>
        later(15_000, () => {
          const now = Date.now();
          if (asleep.current) {
            if (now - sleptAt.current > napFor.current) wake(!calm());
          } else if (!busy.current && !away.current && now - poked.current > NAP_AFTER) sleep();
          clock();
        });
      clock();
    }

    return () => {
      live = false;
      timers.forEach(clearTimeout);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseout', onOut);
      offAct();
      el.classList.remove('is-waking', ...ACTING);
      if (busy.current) {
        trip.current++;
        busy.current = false;
      }
    };
  }, [ref, lively, mood, open, roam, rest]);
}

/** Both eyes look the same way here; the sidebar mark aims each one on its own. */
function setLook(el: SVGSVGElement | null, x: number, y: number) {
  if (!el) return;
  for (const k of ['--lx', '--rx']) el.style.setProperty(k, x.toFixed(3));
  for (const k of ['--ly', '--ry']) el.style.setProperty(k, y.toFixed(3));
}
