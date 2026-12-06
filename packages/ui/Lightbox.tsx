'use client';
import { useEffect, type ComponentProps } from 'react';
import { widthClassMinDp } from '@acme/theme';
import { useWindowDimensions } from 'react-native';
import { SolitoImage } from 'solito/image';
import { useInstanceStore, useStore } from './use-instance-store';
import { tv } from 'tailwind-variants';
import { useSafeInsets } from './use-safe-insets';
import { useReducedMotion } from './backgrounds/use-reduced-motion';
import { Modal } from './Modal';
import { FOCUS_RING } from './control-look';
import { View, Text, Pressable } from './tw';
import { NIGHT_SCHEME, NightScope } from './NightScope';
import { ChevronLeft, ChevronRight, X } from './icons';
import { TONE_CLASSES, resolveControlTone, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

/**
 * The chrome sits on the night scheme's ink ground in both schemes and is
 * built from the semantic tokens in that scheme: close and the arrows are raised
 * controls at the control radius with a `border-strong` edge and the kit
 * focus ring; the position pips and the counter sit on a raised plate, the
 * current pip in `accent` (selection); the counter is in the display face.
 * The photo sits in a sunken frame at the large-surface radius, inset from
 * the screen edges, and is never tinted. Given its width and height, the
 * frame takes the photo's own proportions, so the picture itself carries the
 * rounded corner; a bare URL is letterboxed inside the frame. `preset` or `tone` (labs) colour the current pip and
 * the keyboard focus edge in the neon tone instead.
 */
const box = /*#__PURE__*/ tv({
  slots: {
    // The night scheme's ground (warm ink), so the scrim and its chrome read as one dark room in both schemes.
    scrim: 'flex-1 bg-bg',
    tile:
      'h-11 w-11 items-center justify-center rounded-control border border-border-strong bg-surface-raised transition-colors duration-fast hover:bg-surface-sunken ' +
      'active:opacity-80 motion-reduce:transition-none',
    close: 'absolute z-20',
    side: 'absolute z-10 w-16 justify-center',
    disabled: 'opacity-30',
    footer: 'absolute inset-x-0 items-center',
    plate: 'flex-row items-center gap-3 rounded-control border border-border bg-surface-raised px-3 py-1.5',
    pips: 'flex-row justify-center gap-1.5',
    pip: 'h-2 w-2 rounded-xs',
    counter: 'font-display text-sm text-text',
    stage: 'absolute overflow-hidden rounded-surface bg-surface-sunken',
  },
});

/** A photograph with its pixel size, so the frame can take its shape. */
export interface LightboxImage {
  /** A URL, Next's StaticImageData on web or a Metro asset id on native (the `PhotoSource` shape). */
  src: string | number | { readonly src: string; readonly width: number; readonly height: number };
  width: number;
  height: number;
  /** Describes the photograph to a screen reader. Default empty (decorative). */
  alt?: string;
}

export interface LightboxProps {
  /** URLs, or images with their size (preferred: the photo then rounds, not just its frame). */
  images: readonly (string | LightboxImage)[];
  initialIndex?: number;
  open: boolean;
  onClose: () => void;
  /** Labs: the current pip and focus edge in a neon tone by preset. Default none (the semantic accent and the kit focus ring). */
  preset?: Preset;
  /** Labs: neon tone; overrides the preset. */
  tone?: ControlTone;
}

export function Lightbox({ images, initialIndex = 0, open, onClose, preset, tone }: LightboxProps) {
  const reducedMotion = useReducedMotion();
  const insets = useSafeInsets();
  const viewport = useWindowDimensions();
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
  const compact = viewport.width - insets.left - insets.right < widthClassMinDp.medium;
  const sideInset = hasMultiple && !compact ? 80 : 16;
  const arrowPosition = compact
    ? { bottom: insets.bottom + 16 }
    : { top: insets.top + 80, bottom: insets.bottom + 80 };
  // The area the chrome leaves for the photo: below the close row, above the pips, between the arrows.
  const area = {
    top: insets.top + 72,
    bottom: insets.bottom + (hasMultiple ? 88 : 24),
    left: insets.left + sideInset,
    right: insets.right + sideInset,
  };
  const frame = typeof current === 'string' ? area : fitFrame(area, viewport, current);
  const src = typeof current === 'string' ? current : current.src;
  const alt = typeof current === 'string' ? '' : current.alt ?? '';

  const t = tone || preset ? TONE_CLASSES[resolveControlTone(tone, preset)] : undefined;
  const s = box();
  const tile = s.tile({ className: t ? t.focusBorder : FOCUS_RING });

  return (
    <Modal transparent visible={open} animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={onClose}>
      <NightScope>
      <View className={s.scrim({ className: NIGHT_SCHEME })}>
        <Pressable style={{ top: insets.top + 16, right: insets.right + 16 }} onPress={onClose} accessibilityLabel="Close image" role="button" className={`${s.close()} ${tile}`}>
          <X size={20} className="text-text" />
        </Pressable>

        {hasMultiple ? (
          <View pointerEvents="box-none" style={{ left: insets.left, ...arrowPosition }} className={`${s.side()} pl-4`}>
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
          // Computed geometry: the frame clears the safe area and the chrome, at the photo's proportions when known.
          style={frame}
        >
          <SolitoImage
            src={src as ComponentProps<typeof SolitoImage>['src']}
            alt={alt}
            fill
            unoptimized
            contentFit={typeof current === 'string' ? 'contain' : 'cover'}
            sizes="100vw"
          />
        </View>

        {hasMultiple ? (
          <View pointerEvents="box-none" style={{ right: insets.right, ...arrowPosition }} className={`${s.side()} items-end pr-4`}>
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
          <View pointerEvents="box-none" style={{ bottom: insets.bottom + 24 }} className={s.footer()}>
            <View className={s.plate()}>
              {(!compact || count <= 6) && <View aria-hidden className={s.pips()}>
                {images.map((_, i) => (
                  <View key={i} className={s.pip({ className: i === index ? (t ? t.face : 'bg-accent') : 'bg-border-strong' })} />
                ))}
              </View>}
              <Text className={s.counter()}>{`${index + 1} / ${count}`}</Text>
            </View>
          </View>
        ) : null}
      </View>
      </NightScope>
    </Modal>
  );
}

type Box = { top: number; bottom: number; left: number; right: number };

/** The largest box of the photo's proportions inside `area`, centred in it. Offsets in px from the viewport edges. */
export function fitFrame(area: Box, viewport: { width: number; height: number }, photo: { width: number; height: number }): Box {
  const w = Math.max(0, viewport.width - area.left - area.right);
  const h = Math.max(0, viewport.height - area.top - area.bottom);
  if (!photo.width || !photo.height || !w || !h) return area;
  const scale = Math.min(w / photo.width, h / photo.height);
  const dx = (w - photo.width * scale) / 2;
  const dy = (h - photo.height * scale) / 2;
  return { top: area.top + dy, bottom: area.bottom + dy, left: area.left + dx, right: area.right + dx };
}
