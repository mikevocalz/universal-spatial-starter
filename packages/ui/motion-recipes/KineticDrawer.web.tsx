'use client';
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { GsapMotionProvider, Motion } from 'kinetrell/web/react';
import { compiledDrawer } from './grammar.ts';
import { usePresence } from './presence.web.ts';
import { lockPageScroll } from '../modal-scroll-lock.web.ts';
import { NativeDialog, View } from '../html/elements.web';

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
 * the left and never moves the rail). A real `<NativeDialog>` opened with
 * `showModal()`: the page behind it is inert, focus moves to the panel, Tab
 * wraps inside it, Escape and the scrim close it, and focus returns to the
 * opener. The page behind it, a right rail included, is inert while the
 * drawer is open: `overlayClassName` insets the scrim and panel so the rail
 * stays visible, and a click on it lands on the dialog box and closes the
 * drawer like the scrim does. The element stays modal until Kinetrell has
 * reversed the timeline, then closes and unmounts.
 * Native platforms use their own drawer control instead.
 */
export function KineticDrawer({ open, onClose, label, children, className, overlayClassName, id }: KineticDrawerProps) {
  const { mounted, onTimeline } = usePresence(open);
  const panel = useRef<HTMLDivElement | null>(null);
  const box = useRef<HTMLDialogElement | null>(null);
  const opener = useRef<Element | null>(null);

  // The element opens modal when it mounts and closes when it unmounts, after
  // the exit timeline: the page stays inert while the drawer animates out, and
  // the element never leaves the top layer mid-exit. The opener is saved here,
  // before showModal() moves focus in (this runs before the passive focus
  // effect below, also on a drawer that mounts already open), and gets focus
  // back once the element has closed and the page is live again.
  useLayoutEffect(() => {
    const el = box.current;
    if (!mounted || !el) return;
    opener.current = document.activeElement;
    const unlock = lockPageScroll();
    if (!el.open) el.showModal();
    return () => {
      unlock();
      if (el.open) el.close();
      if (opener.current instanceof HTMLElement && opener.current.isConnected) opener.current.focus({ preventScroll: true });
    };
  }, [mounted]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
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
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // The opener was saved in the layout effect, which always runs before this
  // passive one, so moving focus here cannot overwrite it.
  useEffect(() => {
    if (open && mounted) panel.current?.focus({ preventScroll: true });
  }, [open, mounted]);

  if (!mounted) return null;
  return (
    <GsapMotionProvider motion={compiledDrawer} reducedMotion="system" onTimeline={onTimeline}>
      <NativeDialog
        ref={box}
        id={id}
        aria-label={label}
        // Escape (and any other close request) arrives as `cancel` on the
        // topmost modal only, so a Dialog opened from the drawer closes alone.
        // The default would close the element behind React's back.
        onCancel={(e) => {
          e.preventDefault();
          if (open) onClose();
        }}
        // A browser can still close it itself (a second Escape with no user
        // activation); tell the owner while it still thinks the drawer is open.
        onClose={(e) => {
          if (open && !e.currentTarget.open) onClose();
        }}
        onClick={(e) => {
          if (open && e.target === e.currentTarget) onClose();
        }}
        // Resets the UA dialog box to a transparent full-viewport layer.
        className="fixed inset-0 m-0 h-auto max-h-none w-auto max-w-none overflow-visible border-0 bg-transparent p-0 text-inherit backdrop:bg-transparent"
      >
        <View className={`absolute inset-0 ${overlayClassName ?? ''}`}>
          <Motion.div target="scrim" aria-hidden className="absolute inset-0 bg-bg/70" onClick={() => open && onClose()} />
          <Motion.div
            target="panel"
            ref={panel}
            tabIndex={-1}
            className={`absolute inset-y-0 left-0 overflow-y-auto outline-none ${className ?? ''}`}
          >
            {children}
          </Motion.div>
        </View>
      </NativeDialog>
    </GsapMotionProvider>
  );
}
