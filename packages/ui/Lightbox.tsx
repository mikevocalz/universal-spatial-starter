'use client';
import { useEffect } from 'react';
import { SolitoImage } from 'solito/image';
import { useInstanceStore, useStore } from './use-instance-store';
import { tv } from 'tailwind-variants';
import { useSafeInsets } from './use-safe-insets';
import { Modal } from './Modal';
import { View, Text, Pressable } from './tw';
import { ChevronLeft, ChevronRight, X } from './icons';
import { TONE_CLASSES, resolveControlTone, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

/**
 * Lightbox chrome: night tiles at the control radius with a heavy keyline
 * for close and the arrows (the keyline brightens on hover and takes the tone
 * on keyboard focus), small pips for the position, and a counter in the
 * display face. The photo sits in a frame at the large-surface radius, inset
 * from the screen edges, and is never tinted.
 */
const box = /*#__PURE__*/ tv({
  slots: {
    scrim: 'flex-1 bg-ink-950/95',
    tile:
      'h-11 w-11 items-center justify-center rounded-control border-2 border-ink-700 bg-ink-900 transition-colors duration-fast hover:border-ink-400 ' +
      'active:opacity-80 motion-reduce:transition-none',
    close: 'absolute z-20',
    side: 'absolute z-10 w-16 justify-center',
    disabled: 'opacity-30',
    footer: 'absolute inset-x-0 bottom-6 items-center gap-3',
    pips: 'flex-row justify-center gap-1.5',
    pip: 'h-2 w-2 rounded-xs',
    counter: 'font-display text-sm text-ink-50',
    stage: 'absolute overflow-hidden rounded-surface bg-ink-900',
  },
});

export interface LightboxProps {
  images: string[];
  initialIndex?: number;
  open: boolean;
  onClose: () => void;
  /** Accent (hover/focus ring, active pip) by preset. Default amber. */
  preset?: Preset;
  /** Accent tone; overrides the preset. */
  tone?: ControlTone;
}

export function Lightbox({ images, initialIndex = 0, open, onClose, preset, tone }: LightboxProps) {
  const insets = useSafeInsets();
  const store = useInstanceStore<{ index: number }>(() => ({ index: initialIndex }));
  const index = useStore(store, (s) => s.index);
  const setIndex = (updater: (i: number) => number) =>
    store.setState((s) => ({ index: updater(s.index) }));

  // Re-sync when reopened on a different image — initialIndex is otherwise
  // only read at mount.
  useEffect(() => {
    if (open) store.setState({ index: initialIndex });
  }, [open, initialIndex, store]);

  const count = images.length;

  // Keyboard navigation (web): ← → move. Escape is not handled here: the kit
  // Modal already routes Escape (web) and the Android back button to
  // onRequestClose, and a second listener would call onClose twice.
  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') store.setState((s) => ({ index: Math.max(0, s.index - 1) }));
      else if (e.key === 'ArrowRight') store.setState((s) => ({ index: Math.min(count - 1, s.index + 1) }));
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, count, store]);

  if (!images.length) return null;
  const current = images[index] ?? '';
  const hasMultiple = images.length > 1;

  const t = TONE_CLASSES[resolveControlTone(tone, preset)];
  const s = box();
  const tile = s.tile({ className: t.focusBorder });

  return (
    <Modal transparent visible={open} animationType="fade" onRequestClose={onClose}>
      <View className={s.scrim()}>
        <Pressable style={{ top: insets.top + 16, right: insets.right + 16 }} onPress={onClose} accessibilityLabel="Close image" role="button" className={`${s.close()} ${tile}`}>
          <X size={20} className="text-ink-50" />
        </Pressable>

        {hasMultiple ? (
          <View pointerEvents="box-none" style={{ left: insets.left, top: insets.top + 80, bottom: insets.bottom + 80 }} className={`${s.side()} pl-4`}>
            <Pressable
              onPress={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={index === 0}
              accessibilityLabel="Previous image"
              role="button"
              className={`${tile} ${index === 0 ? s.disabled() : ''}`}
            >
              <ChevronLeft size={22} className="text-ink-50" />
            </Pressable>
          </View>
        ) : null}

        <View
          className={s.stage()}
          // Computed geometry: the frame clears the safe area and the chrome rows above and below it.
          style={{ top: insets.top + 72, bottom: insets.bottom + (hasMultiple ? 88 : 24), left: insets.left + (hasMultiple ? 80 : 16), right: insets.right + (hasMultiple ? 80 : 16) }}
        >
          <SolitoImage src={current} alt="" fill unoptimized contentFit="contain" sizes="100vw" />
        </View>

        {hasMultiple ? (
          <View pointerEvents="box-none" style={{ right: insets.right, top: insets.top + 80, bottom: insets.bottom + 80 }} className={`${s.side()} items-end pr-4`}>
            <Pressable
              onPress={() => setIndex((i) => Math.min(images.length - 1, i + 1))}
              disabled={index === images.length - 1}
              accessibilityLabel="Next image"
              role="button"
              className={`${tile} ${index === images.length - 1 ? s.disabled() : ''}`}
            >
              <ChevronRight size={22} className="text-ink-50" />
            </Pressable>
          </View>
        ) : null}

        {hasMultiple ? (
          <View pointerEvents="box-none" className={s.footer()}>
            <View aria-hidden className={s.pips()}>
              {images.map((_, i) => (
                <View key={i} className={s.pip({ className: i === index ? t.face : 'bg-ink-600' })} />
              ))}
            </View>
            <Text className={s.counter()}>{`${index + 1} / ${count}`}</Text>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
