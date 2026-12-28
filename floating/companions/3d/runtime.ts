/**
 * A companion in 3D, for the bubble: runs a hand-built model (a companion's model.ts) in place of its flat drawing
 * wherever WebGL works.
 *
 * Its life stays in Cat.tsx. useLife and the eye engine set the same state classes on the bubble's svg as always
 * (is-standing, is-walking, is-asleep, is-wave …), and the same gaze numbers (--lx, --ly, --life-tilt). This reads them
 * off that element every frame into a LifeFrame (kit.ts), eased and timed on the shared life's keyframes, and the
 * model poses its parts from it, the way the companion's CSS poses the flat drawing. So a model does everything the
 * flat drawing does, in three dimensions: it turns to face the way it walks, its head turns toward the pointer, and the
 * dance's twirl is a real spin.
 *
 * The runtime holds what every model shares: the renderer, soft light from the upper left as the flat drawings are
 * painted with a cool rim from behind for dark desktops, the camera (seeing nearly as the flat drawing is), the shadow,
 * the Zs and the notes, the face's state, and the pace. It draws only while something moves: every frame during an act,
 * a walk or a change of pose; 30 times a second while it just breathes; and not at all once reduced motion leaves it
 * still.
 */
import {
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
  type Texture,
} from 'three';
import { GROUND, ROOM, glyph, shadowTexture, type Face, type LifeFrame, type ModelFactory } from './kit';
import {
  BUBBLE,
  BUBBLE_SHOW,
  CHEER,
  DANCE_HEAD,
  DANCE_LEAN,
  DANCE_PAW,
  DANCE_RISE,
  DANCE_STALK,
  DREAM,
  FLICK,
  GAIT_RISE,
  GAIT_ROCK,
  HOP_SHADE,
  HOP_SHADOW,
  HOP_SX,
  HOP_SY,
  HOP_Y,
  HUFF,
  HUM,
  IN,
  IN_OUT,
  JUMP_SHADE,
  JUMP_SHADOW,
  JUMP_SX,
  JUMP_SY,
  JUMP_Y,
  KICK_LEFT,
  KICK_RIGHT,
  LIN,
  OUT,
  RISE_SHOW,
  SHAKE,
  STEP,
  STOMP,
  STRETCH,
  STRIDE,
  TUCK,
  TWIRL,
  WAVE,
  approach,
  clamp01,
  keys,
  rad,
} from './motion';

export interface Companion3D {
  dispose(): void;
  /** Turns the camera about the companion, to look at it from any side (for checking a model; the bubble never does). */
  orbit(yaw: number, pitch: number): void;
  /** Its pose now, in round numbers, for tests: how high it is, which way it faces, its left arm raised, and so on. */
  state(): Record<string, number | string>;
  /**
   * For tests: stops its acts' clocks this many seconds into whatever it is doing now (poses still settle), so a
   * picture shows a chosen moment; null lets the clocks run again.
   */
  hold(seconds: number | null): void;
  /** For tests: brings every eased pose to where the classes put it now, so a picture needn't wait for it to settle. */
  settle(): void;
}

/** State classes whose start is timed: an act's motion plays from when its class arrives. */
const TIMED = ['is-hop', 'is-happy', 'is-wave', 'is-hum', 'is-dance', 'is-waking', 'is-twitch-left', 'is-twitch-right', 'is-asleep', 'is-angry'];
/** Flicks Cat.tsx shows for less time than their motion takes: these play to the end once begun (in seconds). */
const LATCH: Record<string, number> = { 'is-twitch-left': 0.9, 'is-twitch-right': 0.9 };
/** The panda's standing height, in which the shared keyframes' rises (GAIT_RISE, DANCE_RISE) are written. */
const STAND_UNITS = 8.5;

export function startModel(canvas: HTMLCanvasElement, el: SVGSVGElement, build: ModelFactory, onLost: () => void): Companion3D | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new Scene();
  // Soft light from the upper left, as the flat drawings are painted; a cool rim from behind for dark desktops.
  scene.add(new HemisphereLight('#ffffff', '#a3abcb', 2.1));
  const key = new DirectionalLight('#fff8f0', 2.4);
  key.position.set(-30, 60, 55);
  const rim = new DirectionalLight('#eef2ff', 1.3);
  rim.position.set(45, 35, -55);
  const fill = new DirectionalLight('#ffffff', 1);
  fill.position.set(40, 5, 45);
  scene.add(key, rim, fill);

  // Seen nearly as the flat drawing is: the canvas shows the 64-unit box and ROOM more on each side.
  const camera = new PerspectiveCamera(18, 1, 100, 600);
  const target = new Vector3(0, GROUND - 32, 0);
  const place = (yaw: number, pitch: number) => {
    const d = (32 + ROOM) / Math.tan(rad(9));
    camera.position.set(target.x + d * Math.sin(yaw) * Math.cos(pitch), target.y + d * Math.sin(pitch), target.z + d * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(target);
  };
  place(0, rad(4));

  const model = build({ anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
  const cfg = model.config;
  scene.add(model.root);

  const shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.05, cfg.shadow.z);
  shadow.renderOrder = -1;
  scene.add(shadow);

  const zTexture = glyph('z');
  const zs = cfg.zs.at.map((at, i) => {
    const s = new Sprite(new SpriteMaterial({ map: zTexture, transparent: true, depthWrite: false }));
    s.scale.setScalar(cfg.zs.size[i]);
    s.userData.base = new Vector3(...at);
    s.visible = false;
    scene.add(s);
    return s;
  });
  const noteTexture = glyph('note');
  const notes = cfg.notes.at.map((at, i) => {
    const s = new Sprite(new SpriteMaterial({ map: noteTexture, transparent: true, depthWrite: false }));
    s.scale.setScalar(cfg.notes.size[i]);
    s.userData.base = new Vector3(...at);
    s.visible = false;
    scene.add(s);
    return s;
  });

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const since = new Map<string, number>();
  const present = new Set<string>();
  let frozen: number | null = null; // a test's stopped clock (see hold)
  const S = { stand: 0, lie: 0, facing: 0, yaw: 0, pitch: 0, roll: 0, perk: 0, crossed: 0, px: 0, py: 0, lid: 0, gait: 0 };
  // An act's motion, eased a touch so one cut short (a drag, a mood) settles instead of snapping.
  const M = { rise: 0, sway: 0, raiseL: 0, raiseR: 0, headRoll: 0 };
  let faceKey = '';
  let dpr = 0;
  let dirty = true;

  const fit = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    dpr = window.devicePixelRatio || 1;
    renderer.setPixelRatio(Math.min(3, dpr));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dirty = true;
  };
  const resize = new ResizeObserver(fit);
  resize.observe(canvas);
  fit();

  /** Poses the model for this frame; says whether something is moving quickly, slowly, or not at all. */
  const pose = (now: number, dt: number): 'fast' | 'slow' | 'still' => {
    const cls = el.classList;
    for (const c of TIMED) {
      if (cls.contains(c)) {
        if (!present.has(c)) since.set(c, now);
        present.add(c);
      } else {
        present.delete(c);
        const from = since.get(c);
        if (from !== undefined && !(now - from < (LATCH[c] ?? 0) * 1000)) since.delete(c);
      }
    }
    const on = (c: string) => cls.contains(c);
    const motion = !still.matches;
    const age = (c: string) => {
      const t = since.get(c);
      return t === undefined ? -1 : (now - t) / 1000;
    };
    /** An act's progress, 0…1, while it plays (never under reduced motion). */
    const once = (c: string, seconds: number) => {
      const a = age(c);
      return motion && a >= 0 && a <= seconds ? a / seconds : -1;
    };
    const t = now / 1000;
    const carried = el.dataset.carried !== undefined;
    const walking = motion && on('is-walking');
    const dir = on('is-walk-left') ? -1 : 1;
    const asleep = on('is-asleep');
    const lying = asleep && !on('is-standing');
    const angry = on('is-angry');
    const tilting = on('is-tilt');
    const hover = el.closest('.bubble')?.matches(':hover') ?? false;
    const lx = Number(el.style.getPropertyValue('--lx')) || 0;
    const ly = Number(el.style.getPropertyValue('--ly')) || 0;
    const tilt = Number(el.style.getPropertyValue('--life-tilt')) || -1;
    let fast = walking || carried;

    // Poses it moves between, each easing toward where the classes put it.
    const before = { ...S };
    S.stand = approach(S.stand, on('is-standing') ? 1 : 0, dt, 0.09);
    S.lie = approach(S.lie, lying ? 1 : 0, dt, lying ? 0.32 : 0.2);
    S.facing = approach(S.facing, walking || carried ? dir * cfg.turn.walk : lying ? cfg.turn.nap : on('is-standing') ? dir * (cfg.turn.stand ?? 0) : 0, dt, lying ? 0.3 : 0.13);
    S.crossed = approach(S.crossed, angry ? 1 : 0, dt, 0.07);
    S.perk = approach(S.perk, asleep ? -0.6 : tilting ? 0.8 : on('is-dance') ? 0.6 : on('is-open') || hover ? 0.7 : 0, dt, 0.06);
    S.yaw = approach(S.yaw, walking || carried || lying ? 0 : lx * cfg.turn.yaw, dt, 0.14);
    S.pitch = approach(S.pitch, lying ? 0 : ly * cfg.turn.pitch, dt, 0.14);
    S.roll = approach(S.roll, tilting ? -rad(9) * tilt : asleep && !lying ? -rad(7) : 0, dt, 0.2);
    S.px = approach(S.px, lx, dt, 0.08);
    S.py = approach(S.py, ly * 0.9, dt, 0.08);
    S.lid = approach(S.lid, on('is-blink') ? 1 : 0, dt, 0.025);
    const settling = (Object.keys(S) as (keyof typeof S)[]).some((k) => k !== 'gait' && Math.abs(S[k] - before[k]) > 2e-4);
    const moved = { ...M };

    let lift = 0;
    let sx = 1;
    let sy = 1;
    let shadowSize = 1;
    let shadowShade = 1;
    let rise = S.stand * STAND_UNITS;
    let roll = 0; // the torso's sway, in the flat drawing's degrees
    let forward = 0;
    let shake = 0;
    let raiseL = 0;
    let raiseR = 0;
    let swing = 0;
    let tuck = 0;
    let stomp = 0;
    let headRoll = 0;
    let spin = 0;
    let kickL = 0;
    let kickR = 0;
    const stride: [number, number] = [0, 0];
    const step: [number, number] = [0, 0];
    let bx = 1;
    let by = 1;
    let rustle = -1;
    let bob = 0;

    const jump = once('is-happy', 0.78);
    if (jump >= 0) {
      lift += keys(JUMP_Y, jump, OUT);
      sx *= keys(JUMP_SX, jump, OUT);
      sy *= keys(JUMP_SY, jump, OUT);
      raiseL += keys(CHEER, jump, OUT);
      tuck = keys(TUCK, jump, OUT);
      shadowSize *= keys(JUMP_SHADOW, jump, OUT);
      shadowShade *= keys(JUMP_SHADE, jump, OUT);
      rustle = age('is-happy') / 0.9;
      fast = true;
    }
    const hop = once('is-hop', 0.52);
    if (hop >= 0) {
      lift += keys(HOP_Y, hop, OUT);
      sx *= keys(HOP_SX, hop, OUT);
      sy *= keys(HOP_SY, hop, OUT);
      shadowSize *= keys(HOP_SHADOW, hop, OUT);
      shadowShade *= keys(HOP_SHADE, hop, OUT);
      fast = true;
    }
    const wave = once('is-wave', 1.9);
    if (wave >= 0) {
      raiseL += keys(WAVE, wave, OUT);
      fast = true;
    }
    const stretch = once('is-waking', 1.1);
    if (stretch >= 0) {
      raiseL += keys(STRETCH, stretch, OUT);
      fast = true;
    }
    const hum = once('is-hum', 2.8);
    if (hum >= 0) {
      roll += keys(HUM, hum, IN_OUT);
      fast = true;
    }
    const dance = once('is-dance', 3.2);
    if (dance >= 0) {
      rise = keys(DANCE_RISE, dance, LIN);
      roll += keys(DANCE_LEAN, dance, LIN);
      headRoll += keys(DANCE_HEAD, dance, IN_OUT);
      kickL = keys(KICK_LEFT, dance, OUT);
      kickR = keys(KICK_RIGHT, dance, OUT);
      raiseL += keys(DANCE_PAW, dance, IN_OUT);
      raiseR += keys(DANCE_STALK, dance, IN_OUT);
      spin = keys(TWIRL, dance, IN_OUT);
      if (dance >= 0.08 && dance <= 0.9) bob = keys(DANCE_RISE, dance, LIN) - STAND_UNITS;
      fast = true;
    }
    if (walking) {
      const period = on('is-hurry') ? 0.34 : 0.6;
      S.gait = frozen === null ? (S.gait + dt / period) % 1 : (now / 1000 / period) % 1;
      const g = S.gait;
      rise = keys(GAIT_RISE, g, LIN) * S.stand;
      bob = keys(GAIT_RISE, g, LIN) - STAND_UNITS;
      roll += keys(GAIT_ROCK, g, LIN);
      forward = 0.07;
      stride[0] = keys(STRIDE, g, LIN);
      stride[1] = keys(STRIDE, (g + 0.5) % 1, LIN);
      step[0] = keys(STEP, g, LIN);
      step[1] = keys(STEP, (g + 0.5) % 1, LIN);
      swing = 0.28 * -Math.cos(g * Math.PI * 2);
      rustle = (t % 1.12) / 1.12;
    }
    if (angry && motion) {
      const c = (age('is-angry') % 3.2) / 3.2;
      stomp = keys(STOMP, c, IN);
      shake = keys(SHAKE, c, LIN);
      if (!walking) {
        const h = keys(HUFF, c, IN_OUT);
        bx = 1 + 0.02 * h;
        by = 1 + 0.04 * h;
      }
    } else if (asleep && motion) {
      const b = 0.5 - 0.5 * Math.cos(((age('is-asleep') % 3.6) / 3.6) * Math.PI * 2);
      bx = 1 + 0.02 * b;
      by = 1 + 0.035 * b;
    } else if (motion && !walking) {
      const b = 0.5 - 0.5 * Math.cos(((t % 4.8) / 4.8) * Math.PI * 2);
      bx = 1 + 0.01 * b;
      by = 1 + 0.022 * b;
    }
    for (const side of ['left', 'right']) {
      const a = once(`is-twitch-${side}`, 0.9);
      if (a >= 0) {
        rustle = a;
        fast = true;
      }
    }

    M.rise = approach(M.rise, rise, dt, 0.045);
    M.sway = approach(M.sway, roll, dt, 0.045);
    M.raiseL = approach(M.raiseL, raiseL, dt, 0.045);
    M.raiseR = approach(M.raiseR, raiseR, dt, 0.045);
    M.headRoll = approach(M.headRoll, headRoll, dt, 0.045);
    const easing = settling || (Object.keys(M) as (keyof typeof M)[]).some((k) => Math.abs(M[k] - moved[k]) > 1e-3);

    const flickL = once('is-twitch-left', 0.32);
    const flickR = once('is-twitch-right', 0.32);
    const life: LifeFrame = {
      now,
      t,
      dt,
      motion,
      on,
      age,
      once,
      walking,
      dir,
      carried,
      asleep,
      lying,
      angry,
      ...S,
      lift,
      sx,
      sy,
      spin,
      rise: M.rise / STAND_UNITS,
      up: clamp01(M.rise / STAND_UNITS),
      bob,
      sway: M.sway,
      forward,
      shake,
      bx,
      by,
      raiseL: M.raiseL,
      raiseR: M.raiseR,
      swing,
      tuck,
      stomp,
      kickL,
      kickR,
      stride,
      step,
      headRoll: M.headRoll,
      flickL: flickL >= 0 ? keys(FLICK, flickL, OUT) : 0,
      flickR: flickR >= 0 ? keys(FLICK, flickR, OUT) : 0,
      rustle,
      dream: lying && motion ? keys(DREAM, (age('is-asleep') % 9) / 9, IN_OUT) : 0,
      jump,
      hop,
      wave,
      stretch,
      hum,
      dance,
    };

    // The whole figure: hops and jumps, squash and stretch, which way it faces, the twirl. The model poses the rest.
    model.root.position.y = lift;
    model.root.scale.set(sx, sy, sx);
    model.root.rotation.y = S.facing + spin;
    model.apply(life);

    // Its shadow shrinks as it leaves the ground and spreads when it lies down.
    const lie = S.lie;
    shadow.scale.set(cfg.shadow.w * shadowSize * (1 + cfg.shadow.napGrow[0] * lie), cfg.shadow.d * shadowSize * (1 + cfg.shadow.napGrow[1] * lie), 1);
    shadow.position.z = cfg.shadow.z + lie * cfg.shadow.napZ;
    (shadow.material as MeshBasicMaterial).opacity = shadowShade;

    // Napping: Zs rising one after another, and a bubble at its nose.
    const [nx, ny, nz] = cfg.zs.nap;
    zs.forEach((z, i) => {
      z.visible = asleep;
      if (!asleep) return;
      const c = motion ? (((age('is-asleep') - i * 1.2) % 3.6) + 3.6) % 3.6 / 3.6 : 0.5;
      const base = z.userData.base as Vector3;
      // Rising as the flat drawing's life-z does (its y runs down the page, this world's up).
      z.position.set(base.x + lie * nx + c * 2, base.y + lie * ny - 1.5 + c * 5, base.z + lie * nz);
      (z.material as SpriteMaterial).opacity = motion ? keys(RISE_SHOW, c, LIN) : 1;
    });
    if (model.bubble) {
      const bubbling = lie > 0.9 && motion;
      model.bubble.visible = bubbling;
      if (bubbling) {
        const c = (age('is-asleep') % 10.8) / 10.8;
        model.bubble.scale.setScalar(Math.max(0.01, keys(BUBBLE, c, IN_OUT)));
        ((model.bubble.children[0] as Sprite).material as SpriteMaterial).opacity = keys(BUBBLE_SHOW, c, LIN);
      }
    }

    // Humming or dancing: notes popping up.
    const tune = hum >= 0 ? { a: age('is-hum'), every: 1.4, n: [2, 1], lag: 0.7, low: 0 } : dance >= 0 ? { a: age('is-dance'), every: 0.8, n: [4, 3], lag: 0.4, low: cfg.notes.danceLow ?? 7 } : null;
    notes.forEach((note, i) => {
      const a = tune ? tune.a - i * tune.lag : -1;
      const n = tune ? tune.n[i] : 0;
      const shown = tune !== null && a >= 0 && a < tune.every * n;
      note.visible = shown;
      if (!shown || !tune) return;
      const c = (a % tune.every) / tune.every;
      const base = note.userData.base as Vector3;
      note.position.set(base.x - (tune.low ? 1 : 0) + c * 1.5, base.y - tune.low - 1.5 * (1 - c) + c * 4, base.z);
      (note.material as SpriteMaterial).opacity = keys(RISE_SHOW, c, LIN);
      (note.material as SpriteMaterial).rotation = -rad(10 * c);
    });

    // The face, redrawn only when it changes.
    const smiling = on('is-smile') || on('is-dance') || on('is-hum') || on('is-happy');
    const f: Face = {
      eyes: angry ? 'glare' : asleep || on('is-waking') ? 'shut' : smiling ? 'happy' : 'open',
      lid: S.lid,
      px: S.px,
      py: S.py,
      mouth: angry ? 'frown' : on('is-smile') || on('is-waking') || on('is-dance') || on('is-wave') ? 'grin' : 'smile',
      blush: angry ? 1 : on('is-smile') || on('is-happy') || on('is-dance') ? 0.9 : lying || on('is-wave') || on('is-hum') ? 0.85 : 0.6,
      swell: angry ? 1.3 : 1,
    };
    const k = `${f.eyes}${f.lid.toFixed(2)}${f.px.toFixed(2)}${f.py.toFixed(2)}${f.mouth}${f.blush}${f.swell}`;
    if (k !== faceKey) {
      faceKey = k;
      model.drawFace?.(f);
      dirty = true;
    }

    // Asleep it only breathes and the Zs drift, so 30 frames a second will do, as at rest.
    if (easing || (motion && (fast || notes.some((n) => n.visible)))) return 'fast';
    return motion ? 'slow' : 'still';
  };

  let raf = 0;
  let prev = performance.now();
  let drawn = 0;
  let lost = false;
  let drawnFrames = 0;
  const frame = (raw: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (raw - prev) / 1000));
    prev = raw;
    const now = frozen ?? raw;
    if ((window.devicePixelRatio || 1) !== dpr) fit();
    const pace = pose(now, dt);
    const gap = pace === 'fast' ? 0 : pace === 'slow' ? 1000 / 30 - 4 : Infinity;
    if (!dirty && raw - drawn < gap) return;
    dirty = false;
    drawn = raw;
    drawnFrames++;
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(frame);

  const onContextLost = (e: Event) => {
    e.preventDefault();
    if (lost) return;
    lost = true;
    cancelAnimationFrame(raf);
    onLost();
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  return {
    orbit(yaw, pitch) {
      place(yaw, pitch);
      dirty = true;
    },
    hold(seconds) {
      if (seconds === null) {
        frozen = null;
        return;
      }
      frozen = performance.now();
      for (const c of since.keys()) since.set(c, frozen - seconds * 1000);
      dirty = true;
    },
    settle() {
      const now = frozen ?? performance.now();
      for (let i = 0; i < 4; i++) pose(now, 10);
      dirty = true;
    },
    state() {
      const r = (v: number) => Math.round(v * 100) / 100;
      return {
        lift: r(model.root.position.y),
        facing: r(model.root.rotation.y),
        look: r(S.yaw),
        stand: r(S.stand),
        lie: r(S.lie),
        crossed: r(S.crossed),
        face: faceKey,
        bubble: model.bubble?.visible ? r(model.bubble.scale.x) : 0,
        frames: drawnFrames,
        ...model.state?.(),
      };
    },
    dispose() {
      cancelAnimationFrame(raf);
      resize.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      const geometries = new Set<BufferGeometry>();
      const materials = new Set<Material>();
      scene.traverse((o) => {
        const m = o as Mesh | Sprite;
        if (m.geometry) geometries.add(m.geometry);
        const mat = m.material as Material | Material[] | undefined;
        for (const one of Array.isArray(mat) ? mat : mat ? [mat] : []) materials.add(one);
      });
      for (const g of geometries) g.dispose();
      for (const mat of materials) {
        for (const v of Object.values(mat)) if (v && typeof v === 'object' && 'isTexture' in v) (v as Texture).dispose();
        mat.dispose();
      }
      renderer.dispose();
      // Let the GL context go now rather than whenever the page tidies up (already gone if the GPU dropped it).
      if (!lost) {
        try {
          renderer.forceContextLoss();
        } catch {
          /* gone already */
        }
      }
    },
  };
}
