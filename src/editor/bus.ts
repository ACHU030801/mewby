type EditorEvent = 'link' | 'emoji' | 'image' | 'ai' | 'summarize' | 'actions' | 'chat' | 'diagram' | 'comment';
/** 'summarize' and 'actions' may say where from: 'page' (the page's More menu) rather than the cursor. */
type Handler = (arg?: string) => void;
const listeners: Partial<Record<EditorEvent, Set<Handler>>> = {};

/**
 * Tiny event bus so slash commands and the toolbar can open UI that lives in React (the link, emoji and image
 * pickers). Each editor surface listens for what it supports, and keeps images its own way: the binder uploads
 * them, the quick note keeps them on the Mac until the note is filed.
 */
export const editorBus = {
  on(event: EditorEvent, fn: Handler) {
    (listeners[event] ??= new Set()).add(fn);
    return () => {
      listeners[event]?.delete(fn);
    };
  },
  emit(event: EditorEvent, arg?: string) {
    listeners[event]?.forEach((fn) => fn(arg));
  },
  /** Whether anything here answers an event (the chat beside a page, and drawing a page on a canvas, are the binder's alone). */
  listens(event: EditorEvent) {
    return (listeners[event]?.size ?? 0) > 0;
  },
};

/** Whether an editor has a given node, so menus offer only what this editor can hold (images, page links). */
export const supports = (editor: { schema: { nodes: Record<string, unknown> } }, node: string) => Boolean(editor.schema.nodes[node]);
