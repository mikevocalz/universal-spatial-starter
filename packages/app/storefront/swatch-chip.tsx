'use client';
import { lazy, Suspense, useEffect } from 'react';
import { swatchImage } from '@acme/assets/images';
import { create } from 'zustand';
import { Photo } from '@acme/ui/Photo';
import type { MaterialId } from './materials.ts';

/**
 * Kinetrell's swatch crossfade (docs/motion/GRAMMAR.md) pulls GSAP. It is
 * fetched after the page has hydrated, never in the first-load bundle: until
 * it arrives, and in the server HTML, the chip is the plain photo, which is
 * also the crossfade's resting frame. Reduced motion is the recipe's own
 * (`reducedMotion="system"`): the swap happens with no fade.
 */
const SwatchCrossfade = lazy(() => import('@acme/ui/motion-recipes').then((m) => ({ default: m.SwatchCrossfade })));

/** Shared by every chip on the page: set once the first one has mounted. */
const useMotionReady = create<{ ready: boolean }>(() => ({ ready: false }));

export function SwatchChip({ id, alt, className, sizes }: { id: MaterialId; alt: string; className: string; sizes: string }) {
  const ready = useMotionReady((s) => s.ready);
  useEffect(() => {
    if (!useMotionReady.getState().ready) useMotionReady.setState({ ready: true });
  }, []);
  const still = <Photo image={swatchImage(id)} alt={alt} className={className} sizes={sizes} />;
  if (!ready) return still;
  return (
    <Suspense fallback={still}>
      <SwatchCrossfade
        swatchKey={id}
        className={className}
        renderSwatch={(key) => <Photo image={swatchImage(key as MaterialId)} alt={key === id ? alt : ''} className="h-full w-full" sizes={sizes} />}
      />
    </Suspense>
  );
}
