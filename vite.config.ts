import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { excalidrawFonts } from './build/excalidrawFonts.ts';

const api = `http://127.0.0.1:${process.env.API_PORT ?? process.env.PORT ?? 3001}`;

export default defineConfig({
  plugins: [react(), excalidrawFonts()],
  server: {
    port: 5173,
    proxy: { '/api': api, '/uploads': api },
  },
});
