import type { Editor } from '@tiptap/react';
import { Loader2, Mic, Square } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { onDictationLevel, toggleDictation, useDictation } from './dictation';

/**
 * The toolbar's microphone: click to speak (any language), click again to have it written down in English.
 * While listening it turns red, its ring follows your voice, and a label under it counts the time.
 */
export function DictateButton({ editor }: { editor: Editor }) {
  const { phase, since, available } = useDictation();
  const ref = useRef<HTMLButtonElement>(null);
  const [now, setNow] = useState(() => Date.now());
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => onDictationLevel((level) => ref.current?.style.setProperty('--level', level.toFixed(3))), []);
  useEffect(() => {
    if (phase !== 'listening') return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [phase]);
  // The label floats above the page (in <body>), since the toolbar may scroll sideways and clip it.
  useLayoutEffect(() => {
    if (phase !== 'listening' && phase !== 'working') return setSpot(null);
    const place = () => {
      const r = ref.current?.getBoundingClientRect();
      if (r) setSpot({ x: r.left + r.width / 2, y: r.bottom + 8 });
    };
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [phase]);

  if (!available) return null;
  const busy = phase === 'starting' || phase === 'working';
  const secs = Math.max(0, Math.floor((now - since) / 1000));
  const label =
    phase === 'listening' ? 'Stop and write it down' : phase === 'working' ? 'Writing it down in English' : phase === 'starting' ? 'Starting the microphone' : 'Dictate';

  return (
    <>
      <button
        ref={ref}
        type="button"
        className={`tool-btn dictate-btn is-${phase}`}
        aria-label={label}
        aria-pressed={phase === 'listening'}
        // While it's live, the label below says what's happening; a tooltip would sit on top of it.
        data-tip={phase === 'idle' ? 'Dictate: speak any language, get English' : undefined}
        disabled={busy}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => toggleDictation(editor)}
      >
        {busy ? <Loader2 size={17} className="spin" /> : phase === 'listening' ? <Square size={11} fill="currentColor" strokeWidth={0} /> : <Mic size={17} />}
      </button>
      {spot &&
        createPortal(
          <div className="dictate-chip" role="status" style={{ left: spot.x, top: spot.y }}>
            {phase === 'listening' ? (
              <>
                <span className="dictate-dot" aria-hidden />
                Listening {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}
                <span className="dictate-hint">Esc to discard</span>
              </>
            ) : (
              'Writing it down in English…'
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
