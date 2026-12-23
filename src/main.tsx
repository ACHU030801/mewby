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
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
