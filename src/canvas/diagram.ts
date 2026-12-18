// /diagram: a drawing Claude made of a page, on its way to the canvas made for it. The page turns Claude's Mermaid
// into outlines of Excalidraw elements (no fonts needed), checking it parses before any canvas is made. The canvas
// measures and adds them once it has opened, with its fonts in (CanvasBoard's `seed`), as it adds a template.
// Nothing here loads Excalidraw itself, so the page stays light; the Mermaid parser loads when first used.
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';

/** The kinds the converter draws as shapes you can edit; any other kind would arrive as a flat picture. */
export const DIAGRAM_KINDS = /^(flowchart|graph|sequenceDiagram|classDiagram|erDiagram|stateDiagram(-v2)?)\b/;

/** Claude's reply, read: its title (from the first-line comment it is asked for) and the diagram itself. */
export function readMermaid(reply: string): { title: string; definition: string } {
  let text = reply.trim();
  // Fenced anyway, perhaps with words around it: keep what is inside the fence.
  const fence = text.match(/```(?:mermaid)?[^\n]*\n([\s\S]*?)```/);
  if (fence) text = fence[1].trim();
  let title = '';
  const lines = text.split('\n');
  const head = lines[0]?.match(/^\s*%%\s*title\s*:\s*(.+?)\s*$/i);
  if (head) {
    title = head[1].replace(/^["“]|["”]$/g, '').slice(0, 80);
    lines.shift();
  }
  return { title, definition: lines.join('\n').trim() };
}

/**
 * The diagram as element outlines for a canvas. Throws with the parser's own words when the Mermaid doesn't parse
 * (Claude is shown them and asked again), or when it is a kind that would only come out as a picture.
 */
export async function mermaidToSkeleton(definition: string): Promise<ExcalidrawElementSkeleton[]> {
  const kind = definition.replace(/^\s*%%.*$/gm, '').trim();
  if (!DIAGRAM_KINDS.test(kind)) throw new Error('It must start with flowchart, sequenceDiagram, classDiagram, erDiagram or stateDiagram-v2.');
  const { parseMermaidToExcalidraw } = await import('@excalidraw/mermaid-to-excalidraw');
  let parsed;
  try {
    parsed = await parseMermaidToExcalidraw(definition);
  } catch (first) {
    // As Excalidraw's own Mermaid box does: double quotes trip some versions of the parser, single ones don't.
    try {
      parsed = await parseMermaidToExcalidraw(definition.replace(/"/g, "'"));
    } catch {
      throw first instanceof Error ? first : new Error(String(first));
    }
  }
  if (Object.keys(parsed.files ?? {}).length) throw new Error('That kind of diagram can only be drawn as a picture.');
  if (!parsed.elements.length) throw new Error('The diagram came out empty.');
  return parsed.elements as ExcalidrawElementSkeleton[];
}

/* ---------------- handing it to the canvas ---------------- */

const waiting = new Map<string, readonly ExcalidrawElementSkeleton[]>();

/** Leaves a drawing for a canvas about to open. */
export const handOver = (canvasId: string, elements: readonly ExcalidrawElementSkeleton[]) => void waiting.set(canvasId, elements);
/** The drawing left for this canvas, if any. */
export const handedOver = (canvasId: string) => waiting.get(canvasId) ?? null;
/** The canvas has it now: it isn't added again the next time the canvas opens. */
export const received = (canvasId: string) => void waiting.delete(canvasId);
