'use client';
import { tv } from 'tailwind-variants';
import { Modal } from './Modal';
import { View, Pressable } from './tw';
import { useReducedMotion } from './backgrounds/use-reduced-motion';
import { DialogSurface } from './dialog-card';
import type { DialogProps } from './Dialog.types';

export { DialogCard, type DialogCardProps } from './dialog-card';
export type { DialogProps } from './Dialog.types';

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
