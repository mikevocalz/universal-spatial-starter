'use client';
import { useEffect } from 'react';
import { SolitoImage } from 'solito/image';
import { useInstanceStore, useStore } from './use-instance-store';
import { tv } from 'tailwind-variants';
import { useSafeInsets } from './use-safe-insets';
import { Modal } from './Modal';
import { FOCUS_RING } from './control-look';
import { View, Text, Pressable } from './tw';
import { ChevronLeft, ChevronRight, X } from './icons';
import { TONE_CLASSES, resolveControlTone, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

/**
 * The chrome sits on a dark scrim in both schemes and is built from the
 * semantic tokens, so it follows the page: close and the arrows are raised
 * controls at the control radius with a `border-strong` edge and the kit
 * focus ring; the position pips and the counter sit on a raised plate, the
 * current pip in `accent` (selection); the counter is in the display face.
 * The photo sits in a sunken frame at the large-surface radius, inset from
 * the screen edges, and is never tinted. `preset` or `tone` (labs) colour the current pip and
 * the keyboard focus edge in the neon tone instead.
 */
const box = /*#__PURE__*/ tv({
  slots: {
    scrim: 'flex-1 bg-ink-950/95',
    tile:
      'h-11 w-11 items-center justify-center rounded-control border border-border-strong bg-surface-raised transition-colors duration-fast hover:bg-surface-sunken ' +
      'active:opacity-80 motion-reduce:transition-none',
    close: 'absolute z-20',
    side: 'absolute z-10 w-16 justify-center',
    disabled: 'opacity-30',
    footer: 'absolute inset-x-0 bottom-6 items-center',
    plate: 'flex-row items-center gap-3 rounded-control border border-border bg-surface-raised px-3 py-1.5',
    pips: 'flex-row justify-center gap-1.5',
    pip: 'h-2 w-2 rounded-xs',
    counter: 'font-display text-sm text-text',
    stage: 'absolute overflow-hidden rounded-surface bg-surface-sunken',
  },
});

export interface LightboxProps {
  images: string[];
  initialIndex?: number;
  open: boolean;
  onClose: () => void;
  /** Labs: the current pip and focus edge in a neon tone by preset. Default none (the semantic accent and the kit focus ring). */
  preset?: Preset;
  /** Labs: neon tone; overrides the preset. */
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

  const t = tone || preset ? TONE_CLASSES[resolveControlTone(tone, preset)] : undefined;
  const s = box();
  const tile = s.tile({ className: t ? t.focusBorder : FOCUS_RING });

  return (
    <Modal transparent visible={open} animationType="fade" onRequestClose={onClose}>
      <View className={s.scrim()}>
        <Pressable style={{ top: insets.top + 16, right: insets.right + 16 }} onPress={onClose} accessibilityLabel="Close image" role="button" className={`${s.close()} ${tile}`}>
          <X size={20} className="text-text" />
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
              <ChevronLeft size={22} className="text-text" />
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
              <ChevronRight size={22} className="text-text" />
            </Pressable>
          </View>
        ) : null}

        {hasMultiple ? (
          <View pointerEvents="box-none" className={s.footer()}>
            <View className={s.plate()}>
              <View aria-hidden className={s.pips()}>
                {images.map((_, i) => (
                  <View key={i} className={s.pip({ className: i === index ? (t ? t.face : 'bg-accent') : 'bg-border-strong' })} />
                ))}
              </View>
              <Text className={s.counter()}>{`${index + 1} / ${count}`}</Text>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
