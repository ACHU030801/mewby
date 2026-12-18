import { defineConfig } from 'vite';

// Bundles the binder's server (Express + node:sqlite) into one file for the Mewby Mac app,
// so the app ships without node_modules. Node built-ins stay external.
export default defineConfig({
  publicDir: false,
  build: {
    ssr: 'server/index.ts',
    outDir: 'desktop/server',
    emptyOutDir: true,
    target: 'node24',
    minify: false,
    rollupOptions: {
      output: { format: 'es', entryFileNames: 'server.mjs' },
    },
  },
  ssr: {
    noExternal: true,
    target: 'node',
  },
});
