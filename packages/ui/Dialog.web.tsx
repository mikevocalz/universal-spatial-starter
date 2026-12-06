'use client';
import { NativeDialog as DomNativeDialog, View as DomView } from './html/elements.web';
import { useLayoutEffect, useRef, type MouseEvent, type PointerEvent, type SyntheticEvent } from 'react';
import { tv } from 'tailwind-variants';
import { DialogSurface } from './dialog-card';
import { lockPageScroll } from './modal-scroll-lock.web';
// Type-only, so the explicit `.tsx` names the native file's types and is
// erased from the web build.
import type { DialogCardProps, DialogProps } from './Dialog.tsx';

export type { DialogCardProps, DialogProps };

/** The presentational dialog surface, rendered inline without a modal. */
export function DialogCard(props: DialogCardProps) {
  return <DialogSurface {...props} />;
}

const dialog = /*#__PURE__*/ tv({
  slots: {
    // The <DomNativeDialog> fills the viewport and centres the card. UA dialog styles
    // (margin, max size, border, Canvas colours) are reset; the scrim below
    // stands in for ::backdrop so the overlay and blur props keep working.
    // `open:flex` only: a closed or not-yet-opened element keeps the UA
    // display:none (server HTML, hydration).
    root:
      'fixed inset-0 m-0 h-full max-h-none w-full max-w-none flex-col items-center open:flex ' +
      'overflow-y-auto border-0 bg-transparent p-6 text-inherit backdrop:bg-transparent',
    scrim: 'fixed inset-0',
    // Clicks around the card fall through to the scrim. Auto margins centre
    // it and, unlike justify-center, keep the top of a tall card scrollable.
    frame: 'pointer-events-none relative z-10 flex w-full flex-col items-center',
  },
  variants: {
    position: { center: { frame: 'my-auto' }, bottom: { frame: 'mt-auto' } },
    overlay: { true: { scrim: 'bg-ink-950/70' }, false: { scrim: 'bg-transparent' } },
    blur: { true: { scrim: 'backdrop-blur-[3px]' }, false: {} },
  },
  defaultVariants: { position: 'center', overlay: true, blur: true },
});

/**
 * The modal on web: a real `<DomNativeDialog>` opened with `showModal()`. The browser
 * puts it in the top layer, makes the rest of the page inert (so Tab stays
 * inside), and fires `cancel` on Escape. Focus returns to the opener on close.
 */
export function Dialog(props: DialogProps) {
  if (!props.open) return null;
  return <OpenDialog {...props} />;
}

function OpenDialog({
  open: _open, onClose, position = 'center', showCloseButton = true, closeOnBackdrop = true, closeOnEscape = true,
  backdropOverlay = true, backdropBlur = true, className, ...cardProps
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  // A press that starts in the card and ends on the scrim (a text-selection
  // drag) must not close; only a press that starts on the scrim does.
  const pressedScrim = useRef(false);
  const s = dialog({ position, overlay: backdropOverlay, blur: backdropBlur });

  // Layout effect: showModal runs before paint, so the card never shows as a
  // non-modal frame first.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const opener = document.activeElement;
    const unlock = lockPageScroll();
    if (!el.open) el.showModal();
    return () => {
      unlock();
      if (el.open) el.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  // Escape. The default would close the element behind React's back.
  const onCancel = (e: SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();
    if (closeOnEscape) onClose();
  };
  // A browser can still close the element itself (Chrome's close watcher lets
  // a second Escape through without user activation). Sync the owner, or
  // reopen when Escape is not allowed to close.
  const onDomClose = () => {
    const el = ref.current;
    if (!el || el.open) return;
    if (!closeOnEscape) {
      el.showModal();
      return;
    }
    onClose();
    // An owner that ignores onClose keeps this mounted: show it again.
    queueMicrotask(() => {
      const still = ref.current;
      if (still && still.isConnected && !still.open) still.showModal();
    });
  };
  const onScrimDown = (e: PointerEvent) => {
    pressedScrim.current = e.target === e.currentTarget;
  };
  const onScrim = (e: MouseEvent) => {
    const fromScrim = pressedScrim.current;
    pressedScrim.current = false;
    if (closeOnBackdrop && fromScrim && e.target === e.currentTarget) onClose();
  };

  return (
    <DomNativeDialog
      ref={ref}
      aria-label={cardProps.ariaLabel ?? cardProps.title}
      onCancel={onCancel}
      onClose={onDomClose}
      className={s.root()}
    >
      <DomView aria-hidden className={s.scrim()} onPointerDown={onScrimDown} onClick={onScrim} />
      <DomView className={s.frame()}>
        <DialogSurface
          {...cardProps}
          contained
          className={`pointer-events-auto ${className ?? ''}`}
          onClose={showCloseButton ? onClose : undefined}
        />
      </DomView>
    </DomNativeDialog>
  );
}
