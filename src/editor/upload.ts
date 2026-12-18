import type { Editor } from '@tiptap/react';
import { api } from '../lib/api';
import { useStore } from '../store';
import { insertImages as insert, pickImages } from './images';

/** The binder's images: uploaded to the notes server as they are added. */
const upload = async (file: File) => (await api.upload(file)).url;
const report = (file: File, err: Error) => useStore.getState().toast({ message: `Couldn’t upload ${file.name}: ${err.message}`, tone: 'error' });

/** Uploads images to the notes server and inserts them at `pos` (or the cursor). */
export const insertImages = (editor: Editor, files: File[], pos?: number) => insert(editor, files, upload, report, pos);

export const pickImage = (editor: Editor) => pickImages((files) => insertImages(editor, files));
