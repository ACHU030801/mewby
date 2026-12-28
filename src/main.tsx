import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/hanken-grotesk';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/jetbrains-mono/wght-italic.css';
import './styles/tokens.css';
import './styles/avatars.css';
import './styles/app.css';
import './styles/editor.css';
import './styles/habit-art.css';
import './styles/habits.css';
// Before any canvas loads: where Excalidraw finds its fonts.
import './canvas/excalidrawAssets';
import { setBoardHost } from './editor/extensions/Boards';
import { api } from './lib/api';
import App from './App';

// A canvas in a page's tab keeps its pictures with the binder, as a canvas of its own does.
setBoardHost({
  upload: async (image) => (await api.upload(new File([image], 'canvas-image', { type: image.type }))).url,
  image: async (url) => {
    const res = await fetch(url);
    return res.ok ? res.blob() : null;
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
