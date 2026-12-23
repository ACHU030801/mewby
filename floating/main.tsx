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
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
