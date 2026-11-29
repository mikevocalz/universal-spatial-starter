'use client';
import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react';
import { GsapMotionProvider, Motion } from 'kinetrell/web/react';
import { compiledDrawer } from './grammar.ts';
import { usePresence } from './presence.web.ts';

export interface KineticDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Accessible name of the dialog. */
  label: string;
  children?: ReactNode;
  /** Panel classes: width, surface, padding. */
  className?: string;
  /**
   * Overlay classes, added to its `fixed inset-0`. A shell with a right rail
   * passes a `right-*` inset so neither the scrim nor the panel covers the
   * rail (navigation spec: the drawer never moves or covers the rail).
   */
  overlayClassName?: string;
  /** `id` of the dialog, for the opener's `aria-controls`. */
  id?: string;
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';
/** Rendered and not hidden by CSS (`display: none`, `visibility: hidden`), so Tab can reach it. */
const isReachable = (el: HTMLElement) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';

/**
 * Web drawer from the left edge (navigation spec: the drawer always opens from
 * the left and never moves the rail). A modal dialog: focus moves in on open,
 * Tab stays inside, Escape and the scrim close it, and focus returns to the
 * opener. Native platforms use their own drawer control instead.
 */
export function KineticDrawer({ open, onClose, label, children, className, overlayClassName, id }: KineticDrawerProps) {
  const { mounted, onTimeline } = usePresence(open);
  const panel = useRef<HTMLDivElement | null>(null);
  const opener = useRef<Element | null>(null);
  // An inline onClose changes identity every render; keying the listener on
  // it would re-run the effect, whose cleanup returns focus to the opener.
  const close = useEffectEvent(() => onClose());

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== 'Tab' || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(isReachable);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener.current instanceof HTMLElement) opener.current.focus();
    };
  }, [open]);

  // Declared after the effect above so that, on a mount that is already open
  // (a lazily loaded drawer), the opener is saved before focus moves in.
  useEffect(() => {
    if (open && mounted) panel.current?.focus();
  }, [open, mounted]);

  if (!mounted) return null;
  return (
    <GsapMotionProvider motion={compiledDrawer} reducedMotion="system" onTimeline={onTimeline}>
      <div className={`fixed inset-0 z-(--z-modal) ${overlayClassName ?? ''}`}>
        <Motion.div target="scrim" aria-hidden className="absolute inset-0 bg-bg/70" onClick={onClose} />
        <Motion.div
          target="panel"
          ref={panel}
          id={id}
          role="dialog"
          aria-modal="true"
          aria-label={label}
          tabIndex={-1}
          className={`absolute inset-y-0 left-0 overflow-y-auto outline-none ${className ?? ''}`}
        >
          {children}
        </Motion.div>
      </div>
    </GsapMotionProvider>
  );
}
