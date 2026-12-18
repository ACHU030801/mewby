import { FONT_FAMILY, convertToExcalidrawElements } from '@excalidraw/excalidraw';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';

// Starting points for an empty canvas: a small flowchart and a small architecture diagram, drawn clean (no
// hand-drawn wobble) in Excalidraw's own palette so every colour can be matched from its colour picker.

const GREEN = '#b2f2bb';
const BLUE = '#a5d8ff';
const YELLOW = '#ffec99';
const RED = '#ffc9c9';
const VIOLET = '#d0bfff';
const INK = '#1e1e1e';
const GREY = '#868e96';

const shape = (
  type: 'rectangle' | 'ellipse' | 'diamond',
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  text: string,
  backgroundColor: string,
): ExcalidrawElementSkeleton => ({
  type,
  id,
  x,
  y,
  width,
  height,
  backgroundColor,
  strokeColor: INK,
  fillStyle: 'solid',
  strokeWidth: 2,
  roughness: 0,
  roundness: type === 'rectangle' ? { type: 3 } : type === 'diamond' ? { type: 2 } : null,
  label: { text, fontSize: 18, fontFamily: FONT_FAMILY.Nunito },
});

/** An arrow from one shape to another, drawn through `points` (relative to x, y) and bound to both ends. */
const arrow = (from: string, to: string, x: number, y: number, points: [number, number][], label?: string): ExcalidrawElementSkeleton => {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return {
    type: 'arrow',
    x,
    y,
    points,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
    strokeColor: INK,
    strokeWidth: 2,
    roughness: 0,
    roundness: null,
    start: { id: from },
    end: { id: to },
    ...(label ? { label: { text: label, fontSize: 16, fontFamily: FONT_FAMILY.Nunito } } : {}),
  } as ExcalidrawElementSkeleton;
};

export const TEMPLATES = {
  flowchart: {
    label: 'Start a flowchart',
    build: () =>
      convertToExcalidrawElements(
        [
          shape('ellipse', 'start', 10, 0, 160, 64, 'Start', GREEN),
          shape('rectangle', 'step', -10, 124, 200, 72, 'Do the work', BLUE),
          shape('diamond', 'check', -10, 256, 200, 120, 'Did it work?', YELLOW),
          shape('ellipse', 'done', 10, 456, 160, 64, 'Done', GREEN),
          shape('rectangle', 'fix', 310, 280, 170, 72, 'Fix it', RED),
          arrow('start', 'step', 90, 64, [[0, 0], [0, 60]]),
          arrow('step', 'check', 90, 196, [[0, 0], [0, 60]]),
          arrow('check', 'done', 90, 376, [[0, 0], [0, 80]], 'Yes'),
          arrow('check', 'fix', 190, 316, [[0, 0], [120, 0]], 'No'),
          // Back up to the step, round the corner: fix's top to step's right side.
          arrow('fix', 'step', 395, 280, [[0, 0], [0, -120], [-205, -120]]),
        ],
        { regenerateIds: true },
      ),
  },
  architecture: {
    label: 'Start an architecture diagram',
    build: () =>
      convertToExcalidrawElements(
        [
          // A dashed boundary rather than a frame: a frame clips the arrows that cross into it.
          {
            type: 'rectangle',
            x: 550,
            y: 60,
            width: 520,
            height: 306,
            strokeColor: GREY,
            backgroundColor: 'transparent',
            strokeStyle: 'dashed',
            strokeWidth: 1,
            roughness: 0,
            roundness: { type: 3 },
          },
          { type: 'text', x: 566, y: 70, text: 'Backend', fontSize: 16, fontFamily: FONT_FAMILY.Nunito, strokeColor: GREY },
          shape('ellipse', 'users', 0, 104, 150, 72, 'Users', VIOLET),
          shape('rectangle', 'web', 270, 104, 170, 72, 'Web app', BLUE),
          shape('rectangle', 'api', 580, 104, 170, 72, 'API', BLUE),
          shape('rectangle', 'db', 870, 104, 170, 72, 'Database', YELLOW),
          shape('rectangle', 'queue', 580, 264, 170, 72, 'Queue', GREEN),
          shape('rectangle', 'worker', 870, 264, 170, 72, 'Worker', GREEN),
          arrow('users', 'web', 150, 140, [[0, 0], [120, 0]], 'HTTPS'),
          arrow('web', 'api', 440, 140, [[0, 0], [140, 0]], 'REST'),
          arrow('api', 'db', 750, 140, [[0, 0], [120, 0]]),
          arrow('api', 'queue', 665, 176, [[0, 0], [0, 88]]),
          arrow('queue', 'worker', 750, 300, [[0, 0], [120, 0]]),
          arrow('worker', 'db', 955, 264, [[0, 0], [0, -88]]),
        ],
        { regenerateIds: true },
      ),
  },
} as const;

export type TemplateName = keyof typeof TEMPLATES;
