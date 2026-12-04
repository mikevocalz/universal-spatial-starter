'use client';
import { tv } from 'tailwind-variants';
import { View } from './tw';
import { PhotoMedia, type PhotoProps } from './photo-media';
export type { PhotoProps, PhotoSource } from './photo-media';

const POSITIONED = /(?:^|\s)(?:absolute|fixed|sticky)(?:\s|$)/;

// tailwind-variants merges the caller's className last, so a caller's own
// `rounded-*` (a round swatch) replaces the default instead of fighting it.
const frame = /*#__PURE__*/ tv({
  base: 'overflow-hidden',
  variants: {
    positioned: { false: 'relative', true: '' },
    rounded: { true: 'rounded-media', false: '' },
  },
});

/**
 * A catalog photograph. next/image on web (responsive srcset from the bundled
 * master) and expo-image on native, both through SolitoImage; both show the
 * 16px blurred preview from the manifest until the photo decodes, so no
 * box is ever empty or grey.
 */
export function Photo({ image, alt, className, sizes, priority, rounded = true }: PhotoProps) {
  return (
    <View className={frame({ positioned: POSITIONED.test(className ?? ''), rounded, className })}>
      <PhotoMedia image={image} alt={alt} sizes={sizes} priority={priority} />
    </View>
  );
}
