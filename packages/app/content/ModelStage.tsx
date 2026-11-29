'use client';
import { lazy, Suspense } from 'react';
import { View } from '@acme/ui/tw';
import type { ApprovedModel } from './model';
import { contentCopy } from './copy';

// The Viro renderer is large, so it loads only when a screen has an approved
// model to show: a page or product without one never downloads it.
const ProductModelStage = lazy(() => import('@acme/spatial/product-model').then((m) => ({ default: m.ProductModelStage })));

export function ModelStage({ model, title }: { model: ApprovedModel; title: string }) {
  return (
    <Suspense fallback={<View aria-busy className="aspect-square w-full bg-surface-sunken md:aspect-[4/3]" />}>
      <ProductModelStage model={model} label={contentCopy.modelLabel(title)} unavailable={contentCopy.modelUnavailable} />
    </Suspense>
  );
}
