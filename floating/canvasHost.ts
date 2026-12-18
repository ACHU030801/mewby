// What the card and a canvas showing in it share, without loading the drawing code (CanvasPane loads that): how
// the canvas is saving, the handle the card holds on it, and a mark on the Esc presses the canvas used itself.
import type { PageSync } from './pageSession';

/** How a canvas tab is getting on: as a page's saving, or `waiting` when it can't be opened until Mewby runs. */
export type CanvasSync = PageSync | { kind: 'waiting' };

export interface CanvasPaneHandle {
  /** Puts the keyboard on the drawing. */
  focus(): void;
  /** Saves what hasn't been saved yet, now (Mewby is quitting). */
  flush(): Promise<void>;
  /** A title typed in the card, saved with the canvas. */
  rename(title: string): void;
}

/** Esc presses the canvas used (to drop a selection, stop drawing, close one of its menus): they don't close the card. */
export const canvasTookKey = new WeakSet<Event>();
