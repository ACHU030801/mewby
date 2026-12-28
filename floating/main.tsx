import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/hanken-grotesk';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/jetbrains-mono/wght-italic.css';
import '../src/styles/tokens.css';
import '../src/styles/avatars.css';
// The binder's styles, as in src/main.tsx: its toolbar, menus, pickers and tooltips are shared with the quick note.
import '../src/styles/app.css';
import '../src/styles/editor.css';
import '../src/styles/habit-art.css';
import './floating.css';
// Before any canvas loads: where Excalidraw finds its fonts.
import '../src/canvas/excalidrawAssets';
import { setBoardHost } from '../src/editor/extensions/Boards';
import { App } from './App';
import { bridge } from './bridge';

// A canvas in a page's tab keeps its pictures with the binder, through the desktop app, as a canvas tab does.
setBoardHost({
  upload: async (image) => {
    const res = await bridge.addImage({ type: image.type, data: await image.arrayBuffer() }, { toBinder: true });
    if ('src' in res) return res.src;
    throw new Error(res.error);
  },
  image: async (url) => {
    const res = await bridge.canvasImage(url);
    if ('data' in res) return new Blob([res.data], { type: res.type });
    if (res.offline) throw new Error(res.error);
    return null;
  },
  compact: true,
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
