'use client';
import { lazy, Suspense } from 'react';
import type { MotifName } from '@acme/assets/motif';
import { View } from '@acme/ui/tw';

// Decorative art: the kit Image (and next/image under it) and the motif
// module load after first paint, outside the route's first-load JS. The box
// is sized from the start, so nothing moves when the art arrives.
const Art = lazy(() =>
  // The subpath, never the barrel: a dynamic import escapes the barrel rewrite, and on native
  // Metro inlines it, so `import('@acme/ui')` put the whole kit (three.js included) in the Hermes bundle.
  Promise.all([import('@acme/ui/Image'), import('@acme/assets/motif')]).then(([kit, motif]) => ({
    default: ({ name }: { name: MotifName }) => {
      const art = motif.motifImage(name);
      return (
        <kit.Image
          src={art.light as never}
          darkSrc={art.dark as never}
          alt=""
          unoptimized
          className="h-full w-full"
          sizes="(min-width: 40rem) 40rem, 100vw"
        />
      );
    },
  })),
);

/** A Plainsawn motif in a box of its own proportions (`ratio` = width / height), hidden from assistive tech. */
export function MotifArt({ name, ratio, className = '' }: { name: MotifName; ratio: number; className?: string }) {
  return (
    // Computed geometry: the box keeps the art's own proportions.
    <View aria-hidden className={`w-full ${className}`} style={{ aspectRatio: ratio }}>
      <Suspense fallback={null}>
        <Art name={name} />
      </Suspense>
    </View>
  );
}
