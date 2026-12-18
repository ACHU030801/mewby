import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { excalidrawFonts } from './build/excalidrawFonts.ts';

// The floating quick-note window, bundled for the desktop app (loaded from disk, so paths stay relative). A canvas
// tab draws with Excalidraw, whose fonts ship with the window.
export default defineConfig({
  root: fileURLToPath(new URL('./floating', import.meta.url)),
  base: './',
  plugins: [react(), excalidrawFonts()],
  build: {
    outDir: fileURLToPath(new URL('./desktop/renderer', import.meta.url)),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1200,
  },
  server: { port: 5180 },
});
