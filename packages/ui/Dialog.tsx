'use client';
import { tv } from 'tailwind-variants';
import { Modal } from './Modal';
import { View, Pressable } from './tw';
import { useReducedMotion } from './backgrounds/use-reduced-motion';
import { DialogSurface, type DialogCardProps as SurfaceCardProps } from './dialog-card';

// Defined here, not re-exported, so platform forks can import these types
// from './Dialog.tsx' without going through a barrel (lint rule).
export type DialogCardProps = SurfaceCardProps;

/**
 * The presentational dialog surface, rendered inline (stories, previews)
 * without a modal.
 */
export function DialogCard(props: DialogCardProps) {
  return <DialogSurface {...props} />;
}

export interface DialogProps extends DialogCardProps {
  open: boolean;
  onClose: () => void;
  /** 'bottom' pins the card to the window's foot (a tabletop fold's bottom segment). Default center. */
  position?: 'center' | 'bottom';
  /** neon: show the close control on the sign. Default true. */
  showCloseButton?: boolean;
  /** Close when the scrim is pressed. Default true. */
  closeOnBackdrop?: boolean;
  /** Close on Escape (web) and the Android back button. Default true. */
  closeOnEscape?: boolean;
  /** Dim the page behind the dialog. Default true. */
  backdropOverlay?: boolean;
  /** Blur the page behind the dialog (web). Default true. */
  backdropBlur?: boolean;
}

const dialog = /*#__PURE__*/ tv({
  slots: {
    // Modal content is portal-rendered; the wrapper centers the surface.
    wrapper: 'flex-1 items-center justify-center p-6',
    scrim: 'absolute inset-0',
  },
  variants: {
    overlay: { true: { scrim: 'bg-ink-950/70' }, false: { scrim: 'bg-transparent' } },
    blur: { true: { scrim: 'backdrop-blur-[3px]' }, false: {} },
  },
  defaultVariants: { overlay: true, blur: true },
});

/**
 * The modal on native: the kit Modal (an RN Modal) with a scrim and the card.
 * Web loads Dialog.web.tsx, a real `<dialog>`. Platform files
 * (Dialog.android.tsx, Dialog.ios.tsx) take precedence over this one on
 * their platform.
 */
export function Dialog({
  open, onClose, position = 'center', showCloseButton = true, closeOnBackdrop = true, closeOnEscape = true,
  backdropOverlay = true, backdropBlur = true, ...cardProps
}: DialogProps) {
  const reduced = useReducedMotion();
  const s = dialog({ overlay: backdropOverlay, blur: backdropBlur });
  return (
    <Modal
      transparent
      visible={open}
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={closeOnEscape ? onClose : () => {}}
    >
      <View className={`${s.wrapper()} ${position === 'bottom' ? 'justify-end' : ''}`}>
        {/* The card comes first so the Modal's focus trap lands inside it, not
            on the scrim (focus on the scrim made Enter close the dialog). */}
        <View className="z-10 w-full items-center">
          <DialogSurface {...cardProps} onClose={showCloseButton ? onClose : undefined} />
        </View>
        <Pressable
          aria-label="Close dialog"
          onPress={closeOnBackdrop ? onClose : undefined}
          className={s.scrim()}
        />
      </View>
    </Modal>
  );
}
