import Image from '@tiptap/extension-image';
import { NodeSelection } from '@tiptap/pm/state';
import type { Editor } from '@tiptap/react';

/**
 * Images in the editor, shared by the binder and the quick note. Each surface decides where an image is kept
 * (the binder uploads it to the notes server; the quick note keeps it on the Mac until the note is filed),
 * so this file never talks to the server itself.
 */

/** Gives an image a home and returns the address the editor shows it from. */
export type ImageStore = (file: File) => Promise<string>;

/** The image block: resizable from its bottom corners, never a pasted data: URL. */
export const imageBlock = () =>
  Image.configure({
    allowBase64: false,
    resize: { enabled: true, alwaysPreserveAspectRatio: true, minWidth: 80, directions: ['bottom-right', 'bottom-left'] },
  });

export const imageFiles = (list: FileList | null | undefined) => Array.from(list ?? []).filter((f) => f.type.startsWith('image/'));

/**
 * A newly added image is left selected, and a selected image is replaced by whatever comes next: the next image
 * pasted, or the first key typed. So the cursor moves to the line below it, adding a line when there is none.
 */
function cursorBelow(editor: Editor) {
  const { selection } = editor.state;
  if (!(selection instanceof NodeSelection)) return;
  if (selection.$to.nodeAfter?.isTextblock) editor.commands.setTextSelection(selection.to + 1);
  else editor.chain().insertContentAt(selection.to, { type: 'paragraph' }).run();
}

/**
 * Stores each image and inserts it, in order: the first at `pos` (where it was dropped) or the cursor, the rest
 * below it. `onError` hears about any that could not be kept.
 */
export async function insertImages(editor: Editor, files: File[], store: ImageStore, onError: (file: File, err: Error) => void, pos?: number) {
  const images = files.filter((f) => f.type.startsWith('image/'));
  let at = pos;
  for (const file of images) {
    try {
      const src = await store(file);
      if (editor.isDestroyed) break;
      const image = { type: 'image', attrs: { src, alt: file.name } };
      const { selection, doc } = editor.state;
      const chain = editor.chain().focus();
      if (at != null) chain.insertContentAt(Math.min(at, doc.content.size), image);
      // Next to a selected block (a table, another image), never in place of it.
      else if (selection instanceof NodeSelection) chain.insertContentAt(selection.to, image);
      else chain.insertContent(image);
      chain.run();
      at = undefined;
      cursorBelow(editor);
    } catch (err) {
      onError(file, err as Error);
    }
  }
  return images.length > 0;
}

/** Opens the system's file picker for images. */
export function pickImages(onPick: (files: File[]) => void) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.multiple = true;
  input.onchange = () => {
    const files = imageFiles(input.files);
    if (files.length) onPick(files);
  };
  input.click();
}
