import { defineConfig } from 'vite';

// Bundles Mewby's MCP server (mcp/) into one file inside the Claude plugin (plugins/mewby), so the plugin works
// wherever Claude Code installs it, without node_modules. Node built-ins stay external.
export default defineConfig({
  publicDir: false,
  build: {
    ssr: 'mcp/server.ts',
    outDir: 'plugins/mewby/server',
    emptyOutDir: true,
    target: 'node20',
    minify: false,
    rollupOptions: {
      output: { format: 'es', entryFileNames: 'mewby-mcp.mjs' },
    },
  },
  ssr: {
    noExternal: true,
    target: 'node',
  },
});
