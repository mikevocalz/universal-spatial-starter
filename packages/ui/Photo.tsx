'use client';
import type { ComponentProps } from 'react';
import { SolitoImage } from 'solito/image';
import { View } from './tw';

/** A bundled photograph, as `@acme/assets/images` describes one. */
export interface PhotoSource {
  /** Next's StaticImageData on web, a Metro asset id on native, or a URL. */
  readonly src: number | string | { readonly src: string; readonly width: number; readonly height: number };
  /** A tiny data URL, shown blurred until the photo decodes. */
  readonly placeholder: string;
}

export interface PhotoProps {
  image: PhotoSource;
  /** Describes the photograph; `""` marks it decorative (a swatch beside its own name). */
  alt: string;
  /** Size the box here: the photo fills it and crops with `object-fit: cover`. */
  className?: string;
  /** The `sizes` attribute for web srcset selection, e.g. `(min-width: 64rem) 50vw, 100vw`. */
  sizes: string;
  /** The LCP photo in the first view: loaded eagerly at high fetch priority. */
  priority?: boolean;
}

/**
 * A catalog photograph. next/image on web (responsive srcset from the bundled
 * master) and expo-image on native, both through SolitoImage; both show the
 * 16px blurred preview from the manifest until the photo decodes, so no
 * box is ever empty or grey.
 */
export function Photo({ image, alt, className, sizes, priority }: PhotoProps) {
  return (
    <View className={`${/(?:^|\s)(?:absolute|fixed|sticky)(?:\s|$)/.test(className ?? '') ? '' : 'relative '}overflow-hidden ${className ?? ''}`}>
      <SolitoImage
        // solito types `src` from next/image; on native its expo-image path takes the
        // Metro asset id (a number) as is (solito/build/image/expo/image.native.js).
        src={image.src as ComponentProps<typeof SolitoImage>['src']}
        alt={alt}
        fill
        sizes={sizes}
        // Next 16's `priority` only adds a preload link, which Chromium fetches at
        // Low priority behind fonts and scripts. For the LCP photo Next's docs ask
        // for loading="eager" with fetchPriority="high" instead
        // (next/dist/docs/01-app/03-api-reference/02-components/image.md, `preload`).
        // solito's web image spreads these into next/image; its prop types omit them.
        {...((priority ? { loading: 'eager', fetchPriority: 'high' } : {}) as object)}
        placeholder="blur"
        blurDataURL={image.placeholder}
        contentFit="cover"
      />
    </View>
  );
}
