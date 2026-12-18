// Where Excalidraw finds its fonts: excalidraw/ beside the page, which both the binder and the quick note ship
// (build/excalidrawFonts.ts), so canvases draw their text offline. Excalidraw reads this as its code loads, and the
// bundler runs that code before anything else in the canvas chunk, so each app's entry (main.tsx) imports this at
// startup. Set any later, Excalidraw goes to its CDN for fonts, which the quick note's window refuses.
(window as unknown as { EXCALIDRAW_ASSET_PATH?: string }).EXCALIDRAW_ASSET_PATH = new URL('./excalidraw/', document.baseURI).href;
