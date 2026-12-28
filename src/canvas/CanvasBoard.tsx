// The drawing itself: Excalidraw, and the saving that keeps a canvas in the binder as you draw. The binder
// (components/CanvasView) and the quick note (floating/CanvasPane) each put it in a frame of their own and give it
// their own way to reach the stored canvas (`io`): the binder over HTTP, the quick note through the desktop app.
import { CaptureUpdateAction, Excalidraw, FONT_FAMILY, MainMenu, WelcomeScreen, convertToExcalidrawElements, hashElementsVersion, reconcileElements } from '@excalidraw/excalidraw';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';
import type { OrderedExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { RemoteExcalidrawElement } from '@excalidraw/excalidraw/data/reconcile';
import type { AppState, BinaryFileData, BinaryFiles, ExcalidrawImperativeAPI, ExcalidrawInitialDataState } from '@excalidraw/excalidraw/types';
import '@excalidraw/excalidraw/index.css';
import { Code, Network, Shapes, Workflow } from 'lucide-react';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, type Ref } from 'react';
import { emptyScene, isCanvasScene, loadView, saveView, SCENE_PREFS, type CanvasFile, type CanvasScene } from '../lib/canvas';
import { TEMPLATES, type TemplateName } from '../components/canvasTemplates';
import '../styles/canvas.css';

/** A canvas as it is stored: its scene (anything but a scene reads as empty), the version that is, and its title. */
export interface CanvasCopy {
  content: unknown;
  version: string;
  title: string;
}

/** A save refused because the canvas was drawn on somewhere else since: `theirs` is the canvas as it is now. */
export class CanvasConflict extends Error {
  readonly theirs: CanvasCopy;
  constructor(theirs: CanvasCopy) {
    super('This canvas changed somewhere else.');
    this.theirs = theirs;
  }
}

export type CanvasSave = { title?: string; content?: CanvasScene; baseVersion?: string };

/** How the board reaches the stored canvas. Failures throw; a refused save throws a CanvasConflict. */
export interface CanvasIO {
  /** Saves. A content save carries the version it was drawn on, and is refused if that is old. */
  save(body: CanvasSave, opts?: { keepalive?: boolean }): Promise<{ version: string; title?: string }>;
  /** The stored canvas's version now. */
  version(): Promise<string>;
  get(): Promise<CanvasCopy>;
  /** Keeps a new picture with the binder; returns the address the canvas stores for it. */
  upload(image: Blob): Promise<string>;
  /** A stored picture's bytes, by that address; null when it is missing. */
  image(url: string): Promise<Blob | null>;
}

export type CanvasSaveState = 'idle' | 'saving' | 'saved' | 'error';

export interface CanvasBoardHandle {
  /** Saves what hasn't been saved yet, now. */
  flush(): Promise<void>;
  /** Puts the keyboard on the drawing. */
  focus(): void;
  /** A new title, saved like a drawing change (titles shown from the stored canvas are not passed here). */
  rename(title: string): void;
  /**
   * Esc, pressed on the drawing: finishes or drops what's under way there (a shape half drawn, text being typed, a
   * menu or dialog, a tool picked), else lets go of the selection. False when there was nothing for it to do.
   */
  escape(): boolean;
}

export interface CanvasBoardProps {
  id: string;
  /** The canvas as opened. It is read once; later copies are merged in as they turn up. */
  start: CanvasCopy;
  io: CanvasIO;
  /** The title shown, for Excalidraw's export file names. Changes go through `rename`. */
  title: string;
  onSaveState(state: CanvasSaveState, error?: Error): void;
  onError(message: string): void;
  /** Warns before the page closes with changes that can't go with it. For a browser tab; a desktop window saves first. */
  guardUnload?: boolean;
  /** Leaves out what needs a file dialog or the network (open, export, save as image): the quick note has neither. */
  compact?: boolean;
  /**
   * A drawing to add as the canvas opens (a page's /diagram, see canvas/diagram.ts), as outlines that are measured
   * here, with the canvas's fonts in. `onSeeded` says it is on the canvas, so it isn't added again.
   */
  seed?: readonly ExcalidrawElementSkeleton[] | null;
  onSeeded?(): void;
  /** Takes the keyboard as it opens (default). A canvas in a page's tab waits to be clicked or entered. */
  autoFocus?: boolean;
  /** How long after a change it is saved, in ms (800 by default). A canvas kept in a page saves into the page sooner. */
  saveDelay?: number;
}

/** How a new canvas draws until you pick otherwise: clean lines, the plain font, and arrows that turn corners. */
const DEFAULT_PREFS: Partial<AppState> = {
  viewBackgroundColor: '#ffffff',
  currentItemRoughness: 0,
  currentItemFontFamily: FONT_FAMILY.Nunito,
  currentItemArrowType: 'elbow',
};

/** A save as the tab closes goes with `keepalive`, which browsers cap at 64 KiB; bigger canvases warn instead. */
const KEEPALIVE_MAX = 60_000;

/* ---------------- images ---------------- */

const toDataURL = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** A data: URL's bytes, read here rather than fetched: the quick note's window may not fetch at all. */
function fromDataURL(url: string): Blob {
  const comma = url.indexOf(',');
  const meta = url.slice(url.indexOf(':') + 1, comma);
  const body = url.slice(comma + 1);
  const bytes = meta.endsWith(';base64') ? Uint8Array.from(atob(body), (c) => c.charCodeAt(0)) : new TextEncoder().encode(decodeURIComponent(body));
  return new Blob([bytes], { type: meta.split(';')[0] });
}

/** Loads a canvas's stored pictures into the form Excalidraw draws from. A missing one is left out. */
async function loadFiles(io: CanvasIO, files: Record<string, CanvasFile>): Promise<BinaryFileData[]> {
  const loaded = await Promise.all(
    Object.entries(files).map(async ([id, f]) => {
      try {
        const blob = await io.image(f.url);
        if (!blob) return null;
        return { id, mimeType: f.mimeType, created: f.created, dataURL: await toDataURL(blob) } as BinaryFileData;
      } catch {
        return null;
      }
    }),
  );
  return loaded.filter((f): f is BinaryFileData => !!f);
}

/* ---------------- the board ---------------- */

const pickPrefs = (appState: Partial<AppState>) => {
  const prefs: Record<string, unknown> = {};
  for (const k of SCENE_PREFS) if (appState[k] !== undefined) prefs[k] = appState[k];
  return prefs;
};

const sceneOf = (copy: CanvasCopy) => (isCanvasScene(copy.content) ? copy.content : emptyScene());

/** A drawn diagram in the canvas's own look, as the templates are: clean lines and the plain font. */
function cleanly(el: ExcalidrawElementSkeleton): ExcalidrawElementSkeleton {
  const out = { ...el, roughness: 0 } as ExcalidrawElementSkeleton & { label?: Record<string, unknown>; fontFamily?: number };
  if (out.type === 'text') out.fontFamily = FONT_FAMILY.Nunito;
  if (out.label) out.label = { ...out.label, fontFamily: FONT_FAMILY.Nunito };
  return out;
}

function CanvasBoard(
  { id, start: opened, io, title, onSaveState, onError, guardUnload, compact, seed, onSeeded, autoFocus = true, saveDelay = 800 }: CanvasBoardProps,
  ref: Ref<CanvasBoardHandle>,
) {
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  // The callbacks can change from render to render; the saving below always reaches the newest ones.
  const hooks = useRef({ io, onSaveState, onError, saveDelay });
  hooks.current = { io, onSaveState, onError, saveDelay };

  const start = useMemo(() => sceneOf(opened), [opened]);

  // What the server has, and what this board holds on top of it.
  const version = useRef(opened.version);
  const files = useRef<Record<string, CanvasFile>>({ ...start.files });
  const uploading = useRef(new Set<string>());
  const latest = useRef<{ elements: readonly OrderedExcalidrawElement[]; appState: AppState | null }>({ elements: [], appState: null });
  const signature = useRef<string | null>(null);
  // Changes count only once you have touched the canvas: loading it, or bringing in another copy's edits, is not an edit.
  const armed = useRef(false);

  const pending = useRef<{ title?: string; content?: true }>({});
  const timer = useRef<number | undefined>(undefined);
  const inflight = useRef(false);
  const attempts = useRef(0);

  useEffect(() => hooks.current.onSaveState('idle'), []);

  /** The canvas as it should be stored, from what Excalidraw shows now. */
  const sceneNow = useCallback((): CanvasScene => {
    const elements = latest.current.elements.filter((e) => !e.isDeleted);
    const used: Record<string, CanvasFile> = {};
    for (const e of elements) {
      const fileId = (e as { fileId?: string | null }).fileId;
      if (e.type === 'image' && fileId && files.current[fileId]) used[fileId] = files.current[fileId];
    }
    return {
      type: 'excalidraw',
      version: 2,
      elements: elements as unknown as CanvasScene['elements'],
      appState: latest.current.appState ? pickPrefs(latest.current.appState) : start.appState,
      files: used,
    };
  }, [start.appState]);

  /** Brings another copy of this canvas (edits made somewhere else) into the drawing, keeping what was drawn here too. */
  const bringIn = useCallback(async (theirs: CanvasCopy) => {
    const ex = apiRef.current;
    const scene = sceneOf(theirs);
    version.current = theirs.version;
    const fresh = Object.fromEntries(Object.entries(scene.files).filter(([fid]) => !files.current[fid]));
    files.current = { ...files.current, ...scene.files };
    if (!ex) return;
    const merged = reconcileElements(
      ex.getSceneElementsIncludingDeleted(),
      scene.elements as unknown as RemoteExcalidrawElement[],
      ex.getAppState(),
    );
    ex.updateScene({ elements: merged, captureUpdate: CaptureUpdateAction.NEVER });
    if (Object.keys(fresh).length) ex.addFiles(await loadFiles(hooks.current.io, fresh));
  }, []);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    if (inflight.current) {
      timer.current = window.setTimeout(() => flush(), 300);
      return;
    }
    const want = pending.current;
    if (!Object.keys(want).length) return;
    pending.current = {};
    inflight.current = true;
    hooks.current.onSaveState('saving');
    const body: CanvasSave = {};
    if (want.title !== undefined) body.title = want.title;
    if (want.content) Object.assign(body, { content: sceneNow(), baseVersion: version.current });
    try {
      const saved = await hooks.current.io.save(body);
      attempts.current = 0;
      if (want.content) version.current = saved.version;
      if (!Object.keys(pending.current).length) hooks.current.onSaveState('saved');
    } catch (err) {
      pending.current = { ...want, ...pending.current };
      if (err instanceof CanvasConflict) {
        // Changed somewhere else since: bring that in, then save the two together straight away.
        await bringIn(err.theirs);
        timer.current = window.setTimeout(() => flush(), 0);
        return;
      }
      attempts.current += 1;
      hooks.current.onSaveState('error', err as Error);
      timer.current = window.setTimeout(() => flush(), Math.min(30000, 1000 * 2 ** attempts.current));
    } finally {
      inflight.current = false;
    }
  }, [sceneNow, bringIn]);

  const schedule = useCallback(
    (patch: { title?: string; content?: true }, delay = hooks.current.saveDelay) => {
      pending.current = { ...pending.current, ...patch };
      hooks.current.onSaveState('saving');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => flush(), delay);
    },
    [flush],
  );

  // Leaving: closing the board saves what's left. Closing a browser tab saves with keepalive when it fits, and warns
  // when not.
  useEffect(() => {
    const body = () => {
      const want = pending.current;
      if (!Object.keys(want).length) return null;
      return { ...(want.title !== undefined ? { title: want.title } : {}), ...(want.content ? { content: sceneNow() } : {}) };
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const b = body();
      if (!b && !inflight.current) return;
      if (!b || JSON.stringify(b).length > KEEPALIVE_MAX) {
        e.preventDefault();
        e.returnValue = '';
        if (b) void flush();
        return;
      }
      pending.current = {};
      void hooks.current.io.save(b, { keepalive: true }).catch(() => {});
    };
    if (guardUnload) window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.clearTimeout(timer.current);
      const b = body();
      if (b) void hooks.current.io.save(b).catch(() => hooks.current.onError('Your last canvas change may not be saved.'));
    };
  }, [flush, sceneNow, guardUnload]);

  // Coming back to the window: bring in what was saved somewhere else meanwhile, unless edits here are still on their way.
  useEffect(() => {
    const check = async () => {
      if (document.visibilityState !== 'visible' || inflight.current || Object.keys(pending.current).length) return;
      try {
        const now = await hooks.current.io.version();
        if (now === version.current || inflight.current || Object.keys(pending.current).length) return;
        await bringIn(await hooks.current.io.get());
      } catch {
        /* offline: the next save sorts it out */
      }
    };
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [bringIn]);

  /** New pictures go up to the binder; the canvas keeps only their addresses. */
  const uploadNew = useCallback(
    (elements: readonly OrderedExcalidrawElement[], binary: BinaryFiles) => {
      for (const e of elements) {
        const fileId = (e as { fileId?: string | null }).fileId;
        if (e.isDeleted || e.type !== 'image' || !fileId || files.current[fileId] || uploading.current.has(fileId)) continue;
        const data = binary[fileId];
        if (!data?.dataURL) continue;
        uploading.current.add(fileId);
        Promise.resolve()
          .then(() => hooks.current.io.upload(fromDataURL(data.dataURL)))
          .then((url) => {
            files.current[fileId] = { mimeType: data.mimeType, url, created: data.created };
            schedule({ content: true }, 0);
          })
          .catch((err) => hooks.current.onError(`Couldn’t save the image: ${(err as Error).message}`))
          .finally(() => uploading.current.delete(fileId));
      }
    },
    [schedule],
  );

  const onChange = useCallback(
    (elements: readonly OrderedExcalidrawElement[], appState: AppState, binary: BinaryFiles) => {
      latest.current = { elements, appState };
      const sig = `${hashElementsVersion(elements)}|${JSON.stringify(pickPrefs(appState))}`;
      if (sig === signature.current) return;
      const first = signature.current === null;
      signature.current = sig;
      if (first || !armed.current) return;
      uploadNew(elements, binary);
      schedule({ content: true });
    },
    [schedule, uploadNew],
  );

  // Where you were looking, kept on this device.
  const viewTimer = useRef<number | undefined>(undefined);
  const onScrollChange = useCallback(
    (scrollX: number, scrollY: number, zoom: { value: number }) => {
      window.clearTimeout(viewTimer.current);
      viewTimer.current = window.setTimeout(() => saveView(id, { scrollX, scrollY, zoom: zoom.value }), 400);
    },
    [id],
  );
  useEffect(() => () => window.clearTimeout(viewTimer.current), []);

  const initialData = useMemo<() => Promise<ExcalidrawInitialDataState>>(() => {
    const view = loadView(id);
    return async () => ({
      elements: start.elements as unknown as ExcalidrawInitialDataState['elements'],
      appState: {
        ...DEFAULT_PREFS,
        ...(start.appState as Partial<AppState>),
        ...(view ? { scrollX: view.scrollX, scrollY: view.scrollY, zoom: { value: view.zoom as AppState['zoom']['value'] } } : {}),
      },
      files: Object.fromEntries((await loadFiles(hooks.current.io, start.files)).map((f) => [f.id, f])),
      scrollToContent: !view && start.elements.length > 0,
    });
    // The scene is read once, when the canvas opens; later copies arrive through bringIn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useImperativeHandle(
    ref,
    () => ({
      flush,
      focus: () => stageRef.current?.querySelector<HTMLElement>('.excalidraw-container')?.focus(),
      rename: (next) => schedule({ title: next }, 400),
      escape: () => {
        const ex = apiRef.current;
        const s = ex?.getAppState();
        if (!ex || !s) return false;
        // Excalidraw itself handles these.
        const busy = !!(
          (s.activeTool.type !== 'selection' && s.activeTool.type !== 'hand') ||
          s.newElement ||
          s.multiElement ||
          s.selectionElement ||
          s.editingTextElement ||
          s.editingLinearElement ||
          s.croppingElementId ||
          s.openDialog ||
          s.openMenu ||
          s.openPopup ||
          s.openSidebar ||
          s.contextMenu ||
          s.showHyperlinkPopup
        );
        if (busy) return true;
        // It keeps a selection through Esc; here Esc lets go of it, as elsewhere on a Mac. After Excalidraw has had the
        // key, which would otherwise put back the selection it started with.
        if (!Object.values(s.selectedElementIds).some(Boolean)) return false;
        window.setTimeout(() =>
          apiRef.current?.updateScene({ appState: { selectedElementIds: {}, selectedGroupIds: {}, editingGroupId: null }, captureUpdate: CaptureUpdateAction.NEVER }),
        );
        return true;
      },
    }),
    [flush, schedule],
  );

  const insertTemplate = async (name: TemplateName) => {
    const ex = apiRef.current;
    if (!ex) return;
    armed.current = true;
    // Labels are measured as they are made, so their font must be ready first, or the words come out clipped.
    await Promise.all([16, 18].map((px) => document.fonts.load(`${px}px Nunito`).catch(() => [])));
    const added = TEMPLATES[name].build();
    ex.updateScene({ elements: [...ex.getSceneElementsIncludingDeleted(), ...added], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    ex.scrollToContent(added, { fitToContent: true, animate: true });
  };

  const openMermaid = () => {
    armed.current = true;
    apiRef.current?.updateScene({ appState: { openDialog: { name: 'ttd', tab: 'mermaid' } } });
  };

  // A drawing handed over as the canvas opens: added once its scene and fonts are in, as a template is, so it is
  // saved as a change and can be undone.
  const seeded = useRef(onSeeded);
  seeded.current = onSeeded;
  useEffect(() => {
    if (!seed?.length) return;
    let stopped = false;
    const add = async () => {
      const ex = apiRef.current;
      if (stopped) return;
      if (!ex || ex.getAppState().isLoading) return void window.setTimeout(add, 50);
      await document.fonts.load('20px Nunito').catch(() => []);
      if (stopped) return;
      armed.current = true;
      const added = convertToExcalidrawElements(seed.map(cleanly), { regenerateIds: true });
      ex.updateScene({ elements: [...ex.getSceneElementsIncludingDeleted(), ...added], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
      // Fitted between the toolbar along the top and the zoom and undo buttons along the bottom.
      ex.scrollToContent(added, { fitToContent: true, animate: false, viewportZoomFactor: 0.95, canvasOffsets: { top: 104, bottom: 72, left: 24, right: 24 } });
      seeded.current?.();
    };
    add();
    return () => {
      stopped = true;
    };
    // The drawing is read once, as the canvas opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={stageRef}
      className="canvas-stage"
      onPointerDownCapture={() => (armed.current = true)}
      onKeyDownCapture={() => (armed.current = true)}
      onPasteCapture={() => (armed.current = true)}
      onDropCapture={() => (armed.current = true)}
    >
      <Excalidraw
        excalidrawAPI={(ex) => (apiRef.current = ex)}
        initialData={initialData}
        onChange={onChange}
        onScrollChange={onScrollChange}
        name={title || 'Untitled canvas'}
        theme="light"
        langCode="en"
        autoFocus={autoFocus}
        aiEnabled={false}
        UIOptions={{
          canvasActions: compact
            ? { toggleTheme: null, saveToActiveFile: false, loadScene: false, export: false, saveAsImage: false }
            : { toggleTheme: null, saveToActiveFile: false, loadScene: true, export: { saveFileToDisk: true }, saveAsImage: true },
        }}
      >
        <MainMenu>
          {!compact && <MainMenu.DefaultItems.LoadScene />}
          {!compact && <MainMenu.DefaultItems.Export />}
          {!compact && <MainMenu.DefaultItems.SaveAsImage />}
          <MainMenu.DefaultItems.SearchMenu />
          <MainMenu.DefaultItems.CommandPalette />
          <MainMenu.DefaultItems.Help />
          <MainMenu.DefaultItems.ClearCanvas />
          <MainMenu.Separator />
          <MainMenu.DefaultItems.ChangeCanvasBackground />
        </MainMenu>
        <WelcomeScreen>
          <WelcomeScreen.Hints.ToolbarHint>Pick a shape and start drawing</WelcomeScreen.Hints.ToolbarHint>
          <WelcomeScreen.Hints.MenuHint>{compact ? 'Search, shortcuts and canvas settings' : 'Export, open a file, and canvas settings'}</WelcomeScreen.Hints.MenuHint>
          <WelcomeScreen.Hints.HelpHint>Shortcuts and help</WelcomeScreen.Hints.HelpHint>
          <WelcomeScreen.Center>
            <WelcomeScreen.Center.Logo>
              <Shapes size={44} strokeWidth={1.5} className="canvas-welcome-mark" aria-hidden />
            </WelcomeScreen.Center.Logo>
            <WelcomeScreen.Center.Heading>Draw a flowchart, a diagram or a quick sketch.</WelcomeScreen.Center.Heading>
            <WelcomeScreen.Center.Menu>
              <WelcomeScreen.Center.MenuItem icon={<Workflow size={16} />} onSelect={() => insertTemplate('flowchart')}>
                {TEMPLATES.flowchart.label}
              </WelcomeScreen.Center.MenuItem>
              <WelcomeScreen.Center.MenuItem icon={<Network size={16} />} onSelect={() => insertTemplate('architecture')}>
                {TEMPLATES.architecture.label}
              </WelcomeScreen.Center.MenuItem>
              <WelcomeScreen.Center.MenuItem icon={<Code size={16} />} onSelect={openMermaid}>
                Write it as text (Mermaid)
              </WelcomeScreen.Center.MenuItem>
              <WelcomeScreen.Center.MenuItemHelp />
            </WelcomeScreen.Center.Menu>
          </WelcomeScreen.Center>
        </WelcomeScreen>
      </Excalidraw>
    </div>
  );
}

export default forwardRef(CanvasBoard);
