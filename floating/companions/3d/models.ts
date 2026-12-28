/**
 * The companions that have a hand-built 3D model: each companion folder with a model.ts exporting `model` (runtime.ts
 * runs it). One without a model shows its flat drawing.
 */
import type { ModelFactory } from './kit';
export { startModel } from './runtime';

const found = import.meta.glob<{ model: ModelFactory }>('../*/model.ts', { eager: true });

export const MODELS: Partial<Record<string, ModelFactory>> = Object.fromEntries(
  Object.entries(found).map(([path, m]) => [path.split('/')[1], m.model]),
);
