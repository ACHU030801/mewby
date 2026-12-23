import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import { Check, Copy, PaintBucket } from 'lucide-react';
import { useState } from 'react';
import { Popover } from '../../components/Popover';
import { TINTS } from '../tints';

export const CODE_LANGUAGES: { value: string; label: string }[] = [
  { value: 'plaintext', label: 'Plain text' },
  { value: 'bash', label: 'Bash' },
  { value: 'c', label: 'C' },
  { value: 'cpp', label: 'C++' },
  { value: 'csharp', label: 'C#' },
  { value: 'css', label: 'CSS' },
  { value: 'diff', label: 'Diff' },
  { value: 'go', label: 'Go' },
  { value: 'graphql', label: 'GraphQL' },
  { value: 'xml', label: 'HTML / XML' },
  { value: 'java', label: 'Java' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'json', label: 'JSON' },
  { value: 'kotlin', label: 'Kotlin' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'php', label: 'PHP' },
  { value: 'python', label: 'Python' },
  { value: 'ruby', label: 'Ruby' },
  { value: 'rust', label: 'Rust' },
  { value: 'scss', label: 'SCSS' },
  { value: 'sql', label: 'SQL' },
  { value: 'swift', label: 'Swift' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'yaml', label: 'YAML' },
];

export function CodeBlockView({ node, updateAttributes, editor }: ReactNodeViewProps) {
  const [copied, setCopied] = useState(false);
  const [tintBtn, setTintBtn] = useState<HTMLButtonElement | null>(null);
  const [tinting, setTinting] = useState(false);
  const language = (node.attrs.language as string) || 'plaintext';
  const background = (node.attrs.background as string | null) ?? null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(node.textContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <NodeViewWrapper className="code-block" data-background={background ?? undefined}>
      <div className="code-block-bar" contentEditable={false}>
        <select
          className="code-lang"
          value={language}
          disabled={!editor.isEditable}
          onChange={(e) => updateAttributes({ language: e.target.value })}
          aria-label="Code language"
        >
          {CODE_LANGUAGES.map((l) => (
            <option key={l.value} value={l.value}>
              {l.label}
            </option>
          ))}
        </select>
        <span className="code-tools">
          {editor.isEditable && (
            <>
              <button
                type="button"
                ref={setTintBtn}
                className={`code-tint${tinting ? ' is-open' : ''}`}
                aria-label="Code block colour"
                aria-haspopup="dialog"
                aria-expanded={tinting}
                data-tip="Code block colour"
                onClick={() => setTinting((o) => !o)}
              >
                <PaintBucket size={14} />
              </button>
              <Popover anchor={tintBtn} open={tinting} onClose={() => setTinting(false)} className="swatch-popover" label="Code block colour" placement="bottom-end">
                <div className="swatch-grid cells">
                  {TINTS.map((t) => (
                    <button
                      key={t.label}
                      type="button"
                      className={`cell-swatch${t.key ? ` cell-${t.key}` : ' is-none'}${t.key === background ? ' is-current' : ''}`}
                      aria-label={t.label}
                      aria-pressed={t.key === background}
                      data-tip={t.label}
                      onClick={() => {
                        updateAttributes({ background: t.key });
                        setTinting(false);
                      }}
                    />
                  ))}
                </div>
              </Popover>
            </>
          )}
          <button type="button" className="code-copy" onClick={copy} aria-label="Copy code">
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </span>
      </div>
      <pre spellCheck={false}>
        <NodeViewContent<'code'> as="code" className={`hljs language-${language}`} />
      </pre>
    </NodeViewWrapper>
  );
}
