import { Check, Maximize2, PanelLeft, PanelRight, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Popover } from '../src/components/Popover';

/**
 * Where a chat sits in the quick note's card: over the whole note, as it always has (`full`), or docked along the
 * card's left or right edge. Docked, the card grows by the chat's width (as it does for the sidebar), so the note
 * stays in view and can be written in while the conversation goes on. One choice serves both chats, the one about a
 * note and the one with the companion, and is kept on this Mac (the window's storage).
 */
export type ChatLayout = 'full' | 'left' | 'right';

/** A docked chat's width, which the card grows by. Must match floating.css (--chat-dock). */
export const CHAT_DOCK_WIDTH = 340;

const KEY = 'tabs.chatLayout';
const LAYOUTS: { id: ChatLayout; label: string; Icon: LucideIcon }[] = [
  { id: 'full', label: 'Fill the card', Icon: Maximize2 },
  { id: 'left', label: 'Dock left', Icon: PanelLeft },
  { id: 'right', label: 'Dock right', Icon: PanelRight },
];

export function loadChatLayout(): ChatLayout {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === 'left' || saved === 'right' ? saved : 'full';
  } catch {
    return 'full';
  }
}

export function saveChatLayout(layout: ChatLayout) {
  try {
    localStorage.setItem(KEY, layout);
  } catch {
    /* no room: the choice lasts as long as the window does */
  }
}

/**
 * The chat header's layout button and its menu. `value` is what was chosen; `shown` is how the chat sits right now,
 * which is `full` whatever was chosen when there's no room beside the note (`canDock` false).
 */
export function ChatLayoutMenu({
  value,
  shown,
  canDock,
  onChange,
}: {
  value: ChatLayout;
  shown: ChatLayout;
  canDock: boolean;
  onChange: (layout: ChatLayout) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const Shown = LAYOUTS.find((l) => l.id === shown)!.Icon;
  return (
    <>
      <button
        ref={setAnchor}
        type="button"
        className={`icon-btn${open ? ' is-on' : ''}`}
        aria-label="Chat layout"
        // No tip while its menu is open: the tip would peek out from behind it.
        data-tip={open ? undefined : 'Chat layout'}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Shown size={16} />
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} placement="bottom-end" className="menu chat-layout-menu" menu label="Chat layout">
        <div className="menu-label">Show the chat</div>
        {LAYOUTS.map(({ id, label, Icon }) => {
          const off = id !== 'full' && !canDock;
          return (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={value === id}
              aria-disabled={off || undefined}
              disabled={off}
              className="menu-item"
              onClick={() => {
                setOpen(false);
                onChange(id);
                // The menu took the keyboard; it goes back to the button, which stays in the header either way.
                anchor?.focus({ preventScroll: true });
              }}
            >
              <span className="menu-item-icon">
                <Icon size={16} />
              </span>
              <span className="menu-item-label">{label}</span>
              {value === id && <Check size={15} strokeWidth={2.4} className="chat-layout-check" aria-hidden />}
            </button>
          );
        })}
        {!canDock && <p className="chat-layout-note">There’s no room beside the note here. Move the companion nearer the screen’s edge, or try a smaller card.</p>}
      </Popover>
    </>
  );
}
