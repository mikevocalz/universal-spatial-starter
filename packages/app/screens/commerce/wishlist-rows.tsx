'use client';

import { lazy, Suspense, type ComponentProps } from 'react';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { LinesSkeleton } from './surface';
import type { WishlistRowsContent } from './wishlist-rows-content';

const Rows = lazy(() => import('./wishlist-rows-content').then(({ WishlistRowsContent }) => ({ default: WishlistRowsContent })));

export function WishlistRows(props: ComponentProps<typeof WishlistRowsContent>) {
  return <Suspense fallback={<LinesSkeleton label={wishlistCopy.loading} />}><Rows {...props} /></Suspense>;
}
