import { Node, mergeAttributes } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import { Check, Copy, Eye, EyeOff, KeyRound } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Popover } from '../../components/Popover';

/*
 * A secret: a password, key or code kept in a note but not shown. On the page it is a row of dots, always the same
 * length so they don't give the length away. The eye shows it for a while; the copy button puts it on the clipboard
 * without showing it at all. It is hidden on screen only: the note is stored as it is, on this machine.
 * It is never part of a page's searchable text, and copied along with other text it comes out as dots.
 */

const DOTS = '••••••••';
/** How long a shown secret stays shown. */
const SHOW_FOR = 30_000;

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    secret: {
      insertSecret: (value?: string) => ReturnType;
    };
  }
}

/** Marks a freshly inserted secret so its editor opens straight away. */
const pendingSecret = { pos: -1 };

/**
 * A secret just put in, until its editor has the keyboard (a frame or two). Whatever is typed or pasted in that
 * moment goes into the secret rather than onto the page, where it would show.
 */
const opening = { pos: -1, until: 0 };
const stillOpening = (view: EditorView) => {
  if (opening.pos < 0 || Date.now() > opening.until) return false;
  if (view.state.doc.nodeAt(opening.pos)?.type.name === 'secret') return true;
  opening.pos = -1;
  return false;
};
function feedOpening(view: EditorView, text: string) {
  if (!stillOpening(view)) return false;
  const node = view.state.doc.nodeAt(opening.pos)!;
  view.dispatch(view.state.tr.setNodeAttribute(opening.pos, 'value', `${node.attrs.value ?? ''}${text}`));
  return true;
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Where the clipboard API is refused, the older way still works within the click.
    const area = Object.assign(document.createElement('textarea'), { value: text });
    area.setAttribute('readonly', '');
    Object.assign(area.style, { position: 'fixed', opacity: '0', pointerEvents: 'none' });
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

function SecretView({ node, updateAttributes, selected, editor, getPos }: ReactNodeViewProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [editing, setEditing] = useState(false);
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);
  const value = (node.attrs.value as string) || '';

  // A secret just put in opens its editor at once.
  useEffect(() => {
    const pos = typeof getPos === 'function' ? getPos() : -1;
    if (pos === pendingSecret.pos) {
      pendingSecret.pos = -1;
      setEditing(true);
    }
  }, [getPos]);

  // Shown, it hides itself again after a while; copied, the tick goes back to the copy icon.
  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(false), SHOW_FOR);
    return () => clearTimeout(t);
  }, [shown]);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  const finish = () => {
    setEditing(false);
    const pos = typeof getPos === 'function' ? getPos() : undefined;
    if (pos != null) editor.chain().focus().setTextSelection(pos + node.nodeSize).run();
  };
  const copy = async () => {
    if (value && (await copyText(value))) setCopied(true);
  };

  return (
    <NodeViewWrapper as="span" className="secret-node">
      <span ref={ref} className={`secret-chip${selected ? ' is-selected' : ''}${value ? '' : ' is-unset'}`}>
        <KeyRound size={13} strokeWidth={2.2} className="secret-key" aria-hidden />
        <span
          className={`secret-value${shown && value ? ' is-shown' : ''}`}
          onClick={() => editor.isEditable && setEditing(true)}
          aria-label={value ? (shown ? `Secret: ${value}` : 'Secret, hidden') : 'Empty secret'}
        >
          {value ? (shown ? value : DOTS) : 'Set secret'}
        </span>
        {value && (
          <>
            <button
              type="button"
              className="secret-btn"
              aria-label={shown ? 'Hide secret' : 'Show secret'}
              aria-pressed={shown}
              data-tip={shown ? 'Hide' : 'Show'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setShown((s) => !s)}
            >
              {shown ? <EyeOff size={14} strokeWidth={2} /> : <Eye size={14} strokeWidth={2} />}
            </button>
            <button
              type="button"
              className={`secret-btn${copied ? ' is-copied' : ''}`}
              aria-label={copied ? 'Copied' : 'Copy secret'}
              data-tip={copied ? 'Copied' : 'Copy'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={copy}
            >
              {copied ? <Check size={14} strokeWidth={2.4} /> : <Copy size={14} strokeWidth={2} />}
            </button>
          </>
        )}
      </span>
      <Popover anchor={ref.current} open={editing && editor.isEditable} onClose={() => setEditing(false)} className="secret-editor" label="Edit secret">
        <div className="secret-field">
          <input
            data-autofocus
            className="field secret-input"
            value={value}
            placeholder="Paste or type the secret"
            aria-label="Secret"
            autoComplete="off"
            spellCheck={false}
            // Dots as you type, without a password field, so browsers don't offer to save or fill it.
            style={{ WebkitTextSecurity: shown ? 'none' : 'disc' } as CSSProperties}
            onFocus={() => (opening.pos = -1)}
            onChange={(e) => updateAttributes({ value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                finish();
              }
            }}
          />
          <button type="button" className="secret-btn" aria-label={shown ? 'Hide secret' : 'Show secret'} aria-pressed={shown} onClick={() => setShown((s) => !s)}>
            {shown ? <EyeOff size={15} strokeWidth={2} /> : <Eye size={15} strokeWidth={2} />}
          </button>
        </div>
        <p className="secret-hint">Shown as dots on the page. Copy it from there without showing it.</p>
      </Popover>
    </NodeViewWrapper>
  );
}

export const Secret = Node.create({
  name: 'secret',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      value: {
        default: '',
        parseHTML: (el) => (el as HTMLElement).getAttribute('data-secret') ?? '',
        renderHTML: (attrs) => ({ 'data-secret': attrs.value }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-secret]' }];
  },

  // Copied with other text, the value travels only in an attribute, so pasting back into a page keeps the secret
  // while anywhere else shows the dots.
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { class: 'secret' }), DOTS];
  },

  renderText() {
    return DOTS;
  },

  addNodeView() {
    return ReactNodeViewRenderer(SecretView);
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('secretOpening'),
        props: {
          handleTextInput: (view, _from, _to, text) => feedOpening(view, text),
          handlePaste: (view, event) => {
            const text = event.clipboardData?.getData('text/plain');
            return text ? feedOpening(view, text) : false;
          },
          handleKeyDown: (view, event) => event.key === 'Enter' && stillOpening(view),
        },
      }),
    ];
  },

  addCommands() {
    return {
      insertSecret:
        (value = '') =>
        ({ chain, state }) => {
          const pos = state.selection.from;
          pendingSecret.pos = pos;
          Object.assign(opening, { pos, until: Date.now() + 1500 });
          // The cursor waits after it rather than selecting it, so a key pressed before its editor has the focus
          // lands beside the secret instead of replacing it.
          return chain().insertContent({ type: this.name, attrs: { value } }).run();
        },
    };
  },
});
