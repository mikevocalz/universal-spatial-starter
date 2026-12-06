'use client';
import { lazy, Suspense } from 'react';
import { View } from '@acme/ui/tw';
import type { PhotoProps } from '@acme/ui/Photo';

type SectionImage = 'heroes/showroom-hero' | 'products/arc-sofa-lifestyle' | 'products/form-lounge-chair-lifestyle';
interface SectionPhotoProps extends Omit<PhotoProps, 'image' | 'alt' | 'sizes'> {
  asset: SectionImage;
  sizes?: string;
}

const SectionPhoto = lazy(() => Promise.all([import('@acme/ui/Photo'), import('@acme/assets/images')]).then(([kit, assets]) => ({
  default: ({ asset, ...props }: SectionPhotoProps & { sizes: string }) => <kit.Photo {...props} image={assets.imageByKey(asset)} alt="" />,
})));

/** Keep the room photograph out of the initial form and directory bundles while preserving its space. */
export function StorefrontSectionPhoto({ className = 'h-20 w-full bg-surface-sunken md:h-32 lg:aspect-[4/3] lg:h-auto',
  sizes = '(min-width: 64rem) 32vw, 100vw', ...props }: SectionPhotoProps) {
  return <Suspense fallback={<View aria-hidden className={className} />}>
    <SectionPhoto {...props} className={className} sizes={sizes} />
  </Suspense>;
}
