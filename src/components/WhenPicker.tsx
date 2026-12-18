import { useMemo, useState, type ReactNode } from 'react';
import { Repeat as RepeatIcon } from 'lucide-react';
import { REPEATS, REPEAT_LABEL, type Repeat } from '../lib/repeat';
import { formatWhen, parseWhen, quickPicks, whenIn, type QuickPick } from '../lib/when';

/**
 * Choosing when to be reminded: a time typed in words, or one of the usual picks, and how it repeats. Used by the
 * reminder chip in the text and by Change time in the Reminders view.
 */
export function WhenPicker({
  at,
  repeat,
  line,
  onPick,
  onRepeat,
  footer,
  idPrefix = 'when',
}: {
  at: number | null;
  repeat: Repeat;
  /** The line the reminder is on, which may say a time itself ("Call mom at 5pm"). */
  line?: string;
  onPick: (at: number) => void;
  onRepeat: (repeat: Repeat) => void;
  footer?: ReactNode;
  idPrefix?: string;
}) {
  const [typed, setTyped] = useState('');
  const now = Date.now();
  const parsed = typed.trim() ? parseWhen(typed, now) : null;
  const picks = useMemo(() => {
    const out: (QuickPick & { from?: boolean })[] = [];
    const found = line ? whenIn(line, now) : null;
    if (found) out.push({ label: `“${found.text}”`, at: found.ms, from: true });
    for (const p of quickPicks(now)) if (!out.some((o) => o.at === p.at)) out.push(p);
    return out;
    // Worked out once, as the picker opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line]);

  return (
    <div className="when-picker">
      <input
        id={`${idPrefix}-input`}
        data-autofocus
        className="field when-input"
        value={typed}
        aria-label="Remind me when"
        placeholder="When? fri 5pm, in 2 hours…"
        autoComplete="off"
        spellCheck={false}
        aria-describedby={`${idPrefix}-read`}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (parsed) onPick(parsed);
          }
        }}
      />
      <p id={`${idPrefix}-read`} className={`when-read${typed.trim() && !parsed ? ' is-unknown' : ''}`} aria-live="polite">
        {typed.trim() ? (parsed ? <>{formatWhen(parsed, now)} · press Return</> : 'No time in that yet. Try “tomorrow 4pm”.') : at ? <>Set for {formatWhen(at, now)}</> : ' '}
      </p>
      <ul className="when-picks" aria-label="Quick picks">
        {picks.map((p) => (
          <li key={p.label}>
            <button type="button" className={`when-pick${at === p.at ? ' is-current' : ''}${p.from ? ' is-from-line' : ''}`} onClick={() => onPick(p.at)}>
              <span className="when-pick-label">{p.label}</span>
              <span className="when-pick-time">{formatWhen(p.at, now)}</span>
            </button>
          </li>
        ))}
      </ul>
      <label className="when-repeat">
        <RepeatIcon size={14} aria-hidden />
        <select className="when-repeat-select" aria-label="Repeat" value={repeat} onChange={(e) => onRepeat(e.target.value as Repeat)}>
          {REPEATS.map((r) => (
            <option key={r} value={r}>
              {REPEAT_LABEL[r]}
            </option>
          ))}
        </select>
      </label>
      {footer && <div className="when-foot">{footer}</div>}
    </div>
  );
}
