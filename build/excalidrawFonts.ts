import { createReadStream, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

/**
 * Serves Excalidraw's fonts from the app itself, at excalidraw/fonts beside the page (the binder's CanvasView and the
 * quick note's CanvasPane point Excalidraw there), so a canvas draws its text without reaching a CDN. The build
 * leaves out Xiaolai, the 12 MB Chinese face: Excalidraw fetches it from its CDN only when a canvas has Chinese text.
 */
export function excalidrawFonts(): Plugin {
  const root = fileURLToPath(new URL('../node_modules/@excalidraw/excalidraw/dist/prod/fonts', import.meta.url));
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? walk(path) : [path];
    });
  return {
    name: 'excalidraw-fonts',
    configureServer(server) {
      server.middlewares.use('/excalidraw/fonts', (req, res, next) => {
        const file = resolve(root, `.${decodeURIComponent((req.url ?? '/').split('?')[0])}`);
        if (!file.startsWith(root + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) return next();
        res.setHeader('Content-Type', file.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        createReadStream(file).pipe(res);
      });
    },
    generateBundle() {
      for (const file of walk(root)) {
        const rel = relative(root, file).split(sep).join('/');
        if (rel.startsWith('Xiaolai/')) continue;
        this.emitFile({ type: 'asset', fileName: `excalidraw/fonts/${rel}`, source: readFileSync(file) });
      }
    },
  };
}
