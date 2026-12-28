import { useEffect, useRef, type RefObject } from 'react';
import type { Avatar } from './avatars';

/** The test copy of the app (FLOAT_TEST_ISOLATE) loads the page with ?test=1; there the model can be asked its pose. */
const TESTING = new URLSearchParams(location.search).get('test') === '1';

/**
 * The bubble's companion in 3D, over the bubble, loaded with three.js only once it is shown: its hand-built model
 * (companions/<id>/model.ts, found by companions/3d/models.ts) run on companions/3d/runtime.ts. Cat.tsx mounts it
 * only for a companion that has one.
 *
 * The model reads its state off the companion's svg (`host`), which keeps its classes, gaze and size. So Cat.tsx's
 * life and the pointer's hover over the svg go on exactly as for the flat drawing. It says when its first frame is
 * up, so Cat.tsx can put the flat drawing away, and gives up if WebGL won't start or is lost, so the flat one comes
 * back.
 */
export function Companion3D({
  avatar,
  host,
  onReady,
  onFail,
}: {
  avatar: Avatar;
  host: RefObject<SVGSVGElement | null>;
  onReady: (ready: boolean) => void;
  onFail: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let model: { dispose(): void } | null = null;
    let live = true;
    let frame = 0;
    const fail = () => live && onFail();
    // Its first frame is drawn on the next one; the one after, it is on screen.
    const shown = () => (frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => live && onReady(true)))));
    const place = () => {
      const c = canvas.current;
      const el = host.current;
      return live && c && el ? { c, el } : null;
    };
    import('./companions/3d/models').then(({ MODELS, startModel }) => {
      const build = MODELS[avatar.id];
      const at = place();
      if (!build) return fail();
      if (!at) return;
      const solid = startModel(at.c, at.el, build, fail);
      if (!solid) return onFail();
      model = solid;
      if (TESTING) Object.assign(window, { __mewbyModel: solid, ...(avatar.id === 'sitting-panda' ? { __mewbyPanda: solid } : {}) });
      shown();
    }, fail);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      model?.dispose();
      onReady(false);
    };
  }, [avatar, host, onReady, onFail]);

  return <canvas ref={canvas} className="cat-3d" aria-hidden />;
}
