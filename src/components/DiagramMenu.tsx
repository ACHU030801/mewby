import { posToDOMRect, type Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { GitBranch, Loader2, Network, Repeat, Workflow, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { handOver, mermaidToSkeleton, readMermaid } from '../canvas/diagram';
import { aiAvailable, aiService, insertReply, normalizeRange, selectionMarkdown, wholeNoteMarkdown, withoutPlaceholders } from '../editor/ai';
import { editorBus } from '../editor/bus';
import { Popover } from './Popover';

/**
 * Where a drawing goes, which the binder and the quick note each say: a new canvas next to the note, and a way to
 * open it once the link to it is in.
 */
export interface DiagramPlace {
  /** Makes the canvas, named `name`, and gives its id. Throws with a message to show when it can't be made. */
  make(name: string): Promise<string>;
  /** Opens the canvas with the drawing on it (the drawing waits for it in handOver). */
  open(canvasId: string, name: string): void;
}

/* ---------------- what Claude is asked ---------------- */

interface Kind {
  id: string;
  label: string;
  icon: LucideIcon;
  ask: string;
}

const KINDS: Kind[] = [
  { id: 'flowchart', label: 'Flowchart: steps and decisions', icon: Workflow, ask: 'Draw it as a flowchart of its steps and decisions.' },
  { id: 'sequence', label: 'Sequence: who sends what to whom', icon: Repeat, ask: 'Draw it as a sequence diagram of who sends what to whom, in order.' },
  { id: 'state', label: 'States: how something changes', icon: GitBranch, ask: 'Draw it as a state diagram of the states something goes through and what moves it between them.' },
  { id: 'entities', label: 'Entities: things and how they relate', icon: Network, ask: 'Draw it as an entity-relationship diagram of the things it describes and how they relate.' },
];
const BEST_FIT = 'Draw it as the diagram that best shows how it works: its steps, parts or flow.';
const words = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

/**
 * /diagram (and the page's More menu): Claude draws the page, or the selected part of it, as a diagram on a new
 * canvas beside it. Claude writes Mermaid; it is checked here (and Claude asked once more if it doesn't parse), the
 * canvas is made where `place` says (in the binder, the page's folder), a link to it goes in at the cursor (under
 * the selection), and the canvas opens with the drawing on it, as shapes to edit like any other. Closing the box
 * (Esc, Stop) stops the request.
 */
export function DiagramMenu({ editor, title, place, noun = 'page' }: { editor: Editor; title: string; place: DiagramPlace; noun?: 'page' | 'note' }) {
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState<null | 'asking' | 'drawing'>(null);
  const [prompt, setPrompt] = useState('');
  const [hi, setHi] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const [about, setAbout] = useState(0);
  // Where the link goes, kept in step with edits while the box is open; and the selected text, when there is some.
  const target = useRef({ from: 0, to: 0 });
  const selected = useRef('');
  const request = useRef<AbortController | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const input = useRef<HTMLTextAreaElement>(null);
  const placeRef = useRef(place);
  placeRef.current = place;

  const show = () => {
    if (!editor.isEditable || !aiAvailable() || openRef.current) return;
    const { selection, doc } = editor.state;
    const some = selection instanceof TextSelection && !selection.empty && doc.textBetween(selection.from, selection.to, ' ', ' ').trim().length > 0;
    if (some) {
      const range = normalizeRange(doc, selection.from, selection.to);
      selected.current = withoutPlaceholders(selectionMarkdown(doc, range.from, range.to).markdown);
      // The link goes under the selection, leaving the text itself as it was.
      target.current = { from: range.to, to: range.to };
      setAbout(words(doc.textBetween(range.from, range.to, ' ', ' ')));
    } else {
      selected.current = '';
      target.current = { from: selection.from, to: selection.from };
      setAbout(0);
    }
    setPrompt('');
    setHi(-1);
    setError(null);
    setWorking(null);
    setOpen(true);
  };

  useEffect(() => editorBus.on('diagram', show), [editor]); // (show reads only refs and the editor)

  useEffect(() => {
    if (!open) return;
    const follow = ({ transaction }: { transaction: import('@tiptap/pm/state').Transaction }) => {
      if (!transaction.docChanged) return;
      const t = target.current;
      target.current = { from: transaction.mapping.map(t.from, -1), to: transaction.mapping.map(t.to, -1) };
    };
    editor.on('transaction', follow);
    return () => {
      editor.off('transaction', follow);
    };
  }, [editor, open]);

  useEffect(() => {
    if (open && !working) input.current?.focus({ preventScroll: true });
  }, [open, working]);
  useEffect(() => () => request.current?.abort(), []);

  const close = () => {
    request.current?.abort();
    request.current = null;
    setOpen(false);
    setWorking(null);
    requestAnimationFrame(() => {
      if (editor.isDestroyed) return;
      const now = document.activeElement;
      if (!now || now === document.body) editor.commands.focus(undefined, { scrollIntoView: false });
    });
  };

  const draw = async (wanted: string) => {
    if (request.current) return;
    const page = title.trim() ? ` “${title.trim()}”` : '';
    const text = selected.current || withoutPlaceholders(wholeNoteMarkdown(editor.state.doc).markdown);
    if (!words(text)) return setError(`There’s nothing ${noun === 'page' ? 'on this page' : 'in this note'} to draw yet. Write a little first, or select some text.`);
    const ctrl = new AbortController();
    request.current = ctrl;
    setError(null);
    setWorking('asking');
    try {
      // However this surface reaches Claude: the binder asks its server; the quick note, the desktop app.
      const ai = aiService();
      const unavailable = ai ? await ai.check() : 'Claude isn’t available.';
      if (unavailable || !ai) throw new Error(unavailable ?? 'Claude isn’t available.');
      if (ctrl.signal.aborted) return;
      const claude = (prompt: string) => ai.ask({ prompt, task: 'diagram' }, ctrl.signal);
      const about = selected.current ? `Part of the note${page}:` : `The note${page}:`;
      const base = `${wanted}\n\n${about}\n"""\n${text}\n"""`;
      let reply = await claude(base);
      let drawing = readMermaid(reply);
      let elements;
      try {
        elements = await mermaidToSkeleton(drawing.definition);
      } catch (err) {
        // Once more, with what went wrong, for Claude to mend.
        if (ctrl.signal.aborted) return;
        const why = (err as Error).message.split('\n').slice(0, 6).join('\n');
        reply = await claude(`${base}\n\nYour last diagram can’t be drawn:\n"""\n${why}\n"""\nIt was:\n"""\n${reply}\n"""\nReply with the corrected diagram, in the same form.`);
        drawing = readMermaid(reply);
        elements = await mermaidToSkeleton(drawing.definition).catch(() => {
          throw new Error('Claude’s diagram came out in a form that can’t be drawn. Try again, or say more about what it should show.');
        });
      }
      if (ctrl.signal.aborted) return;

      setWorking('drawing');
      const name = drawing.title || (title.trim() ? `${title.trim()} diagram` : 'Diagram');
      const canvasId = await placeRef.current.make(name);
      if (ctrl.signal.aborted || editor.isDestroyed) return;
      handOver(canvasId, elements);
      insertReply(editor, [{ type: 'paragraph', content: [{ type: 'text', text: 'Diagram: ' }, { type: 'text', text: name, marks: [{ type: 'link', attrs: { href: `#/c/${canvasId}` } }] }] }], target.current);
      request.current = null;
      setOpen(false);
      setWorking(null);
      placeRef.current.open(canvasId, name);
    } catch (err) {
      if (ctrl.signal.aborted) return;
      setError((err as Error).message || 'Claude couldn’t draw it. Try again.');
      setWorking(null);
    } finally {
      if (request.current === ctrl) request.current = null;
    }
  };

  const items = useMemo(() => {
    const q = prompt.trim().toLowerCase();
    return q ? KINDS.filter((k) => k.label.toLowerCase().includes(q)) : KINDS;
  }, [prompt]);

  const submit = () => {
    if (working) return;
    if (hi >= 0 && items[hi]) return draw(items[hi].ask);
    const typed = prompt.trim();
    draw(typed ? `${typed}\n\n(Draw what is asked, from the note below.)` : BEST_FIT);
  };

  const anchor = useMemo(
    () => ({
      getBoundingClientRect: () => {
        const size = editor.state.doc.content.size;
        return posToDOMRect(editor.view, Math.min(target.current.from, size), Math.min(target.current.to, size));
      },
      contextElement: editor.view.dom,
    }),
    [editor],
  );

  return (
    <Popover anchor={anchor} open={open && editor.isEditable} onClose={close} className="ai-editor" label="Draw a diagram with Claude" placement="bottom-start">
      <div className="ai-head">
        <Workflow size={15} strokeWidth={2} aria-hidden />
        <span>Draw a diagram</span>
        {about > 0 && <span className="ai-about">Of the selection · {about === 1 ? '1 word' : `${about} words`}</span>}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <textarea
          ref={input}
          data-autofocus
          className="field ai-input"
          aria-label="What should the diagram show?"
          aria-controls={items.length ? 'diagram-kinds' : undefined}
          aria-activedescendant={hi >= 0 && items[hi] ? `diagram-kind-${items[hi].id}` : undefined}
          rows={2}
          placeholder={about ? 'What should it show? Or press ↵ and Claude picks' : `What should it show? Or press ↵ to draw the whole ${noun}`}
          value={prompt}
          readOnly={!!working}
          onChange={(e) => {
            setPrompt(e.target.value);
            const q = e.target.value.trim().toLowerCase();
            setHi(q && KINDS.some((k) => k.label.toLowerCase().includes(q)) ? 0 : -1);
          }}
          onKeyDown={(e) => {
            if (!working && e.key === 'ArrowDown' && items.length) {
              e.preventDefault();
              setHi((h) => Math.min(items.length - 1, h + 1));
            } else if (!working && e.key === 'ArrowUp' && hi >= 0) {
              e.preventDefault();
              setHi((h) => h - 1);
            } else if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        {!working && items.length > 0 && (
          <div className="ai-choices" id="diagram-kinds" role="listbox" aria-label="Kinds of diagram">
            {items.map((k, i) => {
              const Icon = k.icon;
              return (
                <button
                  key={k.id}
                  id={`diagram-kind-${k.id}`}
                  type="button"
                  role="option"
                  aria-selected={i === hi}
                  tabIndex={-1}
                  className={`ai-choice${i === hi ? ' is-active' : ''}`}
                  // Only a pointer that moves picks: the box can open under one resting there, and Enter would then
                  // draw that kind instead of what was typed or the best fit.
                  onMouseMove={(e) => (e.movementX || e.movementY) && hi !== i && setHi(i)}
                  onClick={() => draw(k.ask)}
                >
                  <Icon size={15} strokeWidth={1.9} aria-hidden />
                  <span>{k.label}</span>
                </button>
              );
            })}
          </div>
        )}
        {error && (
          <p className="ai-error" role="alert">
            {error}
          </p>
        )}
        <div className="ai-foot">
          {working ? (
            <span className="ai-working" role="status">
              <Loader2 size={14} className="spin" aria-hidden />
              {working === 'asking' ? 'Claude is drawing…' : 'Putting it on a canvas…'}
            </span>
          ) : (
            <span className="ai-note">Sent to Claude with your Claude login · ↵ to draw</span>
          )}
          {working ? (
            <button key="stop" type="button" className="btn btn-quiet" onClick={close}>
              Stop
            </button>
          ) : (
            <button key="draw" type="submit" className="btn btn-primary">
              Draw
            </button>
          )}
        </div>
      </form>
    </Popover>
  );
}
