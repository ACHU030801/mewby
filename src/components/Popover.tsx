import { autoUpdate, computePosition, flip, offset, shift, size, type Placement, type VirtualElement } from '@floating-ui/dom';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

type Anchor = Element | VirtualElement | null;

/** The area popovers keep within: the whole window, unless a surface names an element (the quick note's card). */
let boundary: Element | null = null;
const boundaryWatchers = new Set<() => void>();
export function setPopoverBoundary(el: Element | null) {
  boundary = el;
  boundaryWatchers.forEach((fn) => fn());
}
/** The current boundary, for floating things placed outside Popover (TipTap's bubble menus). */
export function usePopoverBoundary() {
  return useSyncExternalStore(
    (fn) => {
      boundaryWatchers.add(fn);
      return () => boundaryWatchers.delete(fn);
    },
    () => boundary,
  );
}

interface PopoverProps {
  anchor: Anchor;
  open: boolean;
  onClose: () => void;
  placement?: Placement;
  gap?: number;
  className?: string;
  children: ReactNode;
  /** Arrow keys move focus between [role=menuitem] (and menuitemcheckbox, menuitemradio) children. */
  menu?: boolean;
  /** Focus the first focusable child on open. */
  autoFocus?: boolean;
  label?: string;
}

export function Popover({
  anchor,
  open,
  onClose,
  placement = 'bottom-start',
  gap = 6,
  className = '',
  children,
  menu,
  autoFocus = true,
  label,
}: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !anchor || !el) return;
    const area = boundary ? { boundary } : {};
    return autoUpdate(anchor, el, () => {
      // Measured at its natural height, so a popover held short on one side can still move to a roomier one.
      el.style.removeProperty('--popover-avail-h');
      computePosition(anchor, el, {
        placement,
        strategy: 'fixed',
        middleware: [
          offset(gap),
          flip({ padding: 8, ...area }),
          // Along both sides: where it fits neither above nor below (a tall box on a short card), it moves over
          // what it points at rather than off the edge.
          shift({ padding: 8, crossAxis: true, ...area }),
          // The height left on the chosen side, for popovers that scroll rather than spill (see .ai-editor.is-edit).
          size({
            padding: 8,
            ...area,
            apply: ({ availableHeight }) => el.style.setProperty('--popover-avail-h', `${Math.floor(availableHeight)}px`),
          }),
        ],
      }).then(({ x, y }) => {
        el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
        el.dataset.ready = 'true';
      });
    });
  }, [open, anchor, placement, gap]);

  useEffect(() => {
    if (!open) return;
    const el = ref.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    if (autoFocus && el) {
      requestAnimationFrame(() => {
        const target = el.querySelector<HTMLElement>('[data-autofocus], input, [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], button');
        target?.focus({ preventScroll: true });
      });
    }
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node;
      if (el?.contains(t)) return;
      if (anchor instanceof Element && anchor.contains(t)) return;
      // Ignore clicks inside nested popovers.
      if ((t as Element).closest?.('.popover')) return;
      closeRef.current();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
        if (autoFocus && previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
      }
    };
    document.addEventListener('pointerdown', onPointer, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open, anchor, autoFocus]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!menu) return;
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>(':is([role=menuitem], [role=menuitemcheckbox], [role=menuitemradio]):not([aria-disabled=true])') ?? []);
    if (!items.length) return;
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(i + 1) % items.length].focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(i - 1 + items.length) % items.length].focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0].focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1].focus();
    }
  };

  if (!open) return null;
  return createPortal(
    <div
      ref={ref}
      className={`popover ${className}`}
      role={menu ? 'menu' : 'dialog'}
      aria-label={label}
      onKeyDown={onKeyDown}
      onMouseDown={(e) => {
        // Keep editor selection when clicking buttons inside popovers.
        const tag = (e.target as HTMLElement).tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') e.preventDefault();
      }}
    >
      {children}
    </div>,
    document.body,
  );
}

/** A button that toggles a popover anchored to itself. */
export function useAnchoredToggle() {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  return {
    open,
    anchor,
    ref: setAnchor,
    toggle: () => setOpen((o) => !o),
    close: () => setOpen(false),
    show: () => setOpen(true),
  };
}

interface MenuItemProps {
  icon?: ReactNode;
  children: ReactNode;
  onSelect: () => void;
  hint?: string;
  danger?: boolean;
  active?: boolean;
  disabled?: boolean;
}

export function MenuItem({ icon, children, onSelect, hint, danger, active, disabled }: MenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`menu-item${danger ? ' is-danger' : ''}${active ? ' is-active' : ''}`}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      onClick={onSelect}
    >
      {icon && <span className="menu-item-icon">{icon}</span>}
      <span className="menu-item-label">{children}</span>
      {hint && <kbd className="menu-item-hint">{hint}</kbd>}
    </button>
  );
}

export const MenuSeparator = () => <div className="menu-separator" role="separator" />;
export const MenuLabel = ({ children }: { children: ReactNode }) => <div className="menu-label">{children}</div>;
