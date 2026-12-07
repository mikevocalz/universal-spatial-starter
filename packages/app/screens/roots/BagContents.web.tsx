'use client';

import { lazy, Suspense, type ComponentProps } from 'react';
import { bagCopy } from '../../storefront/copy/bag';
import { CommercePage, LinesSkeleton } from '../commerce/surface';
import type { BagContents as BagBody } from './BagContentsBody';

const PopulatedBag = lazy(() => import('./BagContentsBody').then((m) => ({ default: m.BagContents })));

export function BagContents(props: ComponentProps<typeof BagBody>) {
  return (
    <Suspense fallback={<CommercePage title={bagCopy.heading}><LinesSkeleton label={bagCopy.loading} /></CommercePage>}>
      <PopulatedBag {...props} />
    </Suspense>
  );
}
