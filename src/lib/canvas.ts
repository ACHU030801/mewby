// A canvas is a node whose content is an Excalidraw scene instead of a TipTap document. This file holds the stored
// shape and the helpers that don't need Excalidraw itself, so the binder can use them without loading the drawing
// code (CanvasView loads that on demand).

/** An image on a canvas. The picture is an upload, like a page's images; only its address is stored in the scene. */
export interface CanvasFile {
  mimeType: string;
  url: string;
  created: number;
}

/** A canvas as the binder stores it: Excalidraw's elements, a few drawing preferences, and its images. */
export interface CanvasScene {
  type: 'excalidraw';
  version: 2;
  elements: readonly Record<string, unknown>[];
  /** Background, grid, snapping and the style the next shape gets. Where you are looking stays on this device. */
  appState: Record<string, unknown>;
  files: Record<string, CanvasFile>;
}

export const isCanvasScene = (value: unknown): value is CanvasScene =>
  !!value && typeof value === 'object' && (value as CanvasScene).type === 'excalidraw' && Array.isArray((value as CanvasScene).elements);

export const emptyScene = (): CanvasScene => ({ type: 'excalidraw', version: 2, elements: [], appState: {}, files: {} });

/** The drawing preferences a canvas keeps with it, from Excalidraw's app state. */
export const SCENE_PREFS = [
  'viewBackgroundColor',
  'currentItemStrokeColor',
  'currentItemBackgroundColor',
  'currentItemFillStyle',
  'currentItemStrokeWidth',
  'currentItemStrokeStyle',
  'currentItemRoughness',
  'currentItemOpacity',
  'currentItemFontFamily',
  'currentItemFontSize',
  'currentItemTextAlign',
  'currentItemRoundness',
  'currentItemArrowType',
  'currentItemStartArrowhead',
  'currentItemEndArrowhead',
  'gridSize',
  'gridStep',
  'gridModeEnabled',
  'objectsSnapModeEnabled',
] as const;

/** Where a canvas was last looked at on this device: its scroll and zoom. */
export interface CanvasView {
  scrollX: number;
  scrollY: number;
  zoom: number;
}

const viewKey = (id: string) => `mewby.canvas.view.${id}`;

export function loadView(id: string): CanvasView | null {
  try {
    const v = JSON.parse(localStorage.getItem(viewKey(id)) ?? 'null');
    return v && Number.isFinite(v.scrollX) && Number.isFinite(v.scrollY) && Number.isFinite(v.zoom) ? v : null;
  } catch {
    return null;
  }
}

export function saveView(id: string, view: CanvasView) {
  try {
    localStorage.setItem(viewKey(id), JSON.stringify(view));
  } catch {
    /* storage full: the canvas opens fitted to its drawing instead */
  }
}
