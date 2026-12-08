'use client';

import { lazy, Suspense } from 'react';
import { Text } from '@acme/ui/tw';
import { useBusinessModule } from '../../business/modules-context';
import { StorefrontPage } from '../StorefrontPage';
import { CatalogSection, type CatalogInitial } from '../commerce/CatalogSection';

const RestaurantMenu = lazy(() => import('../commerce/RestaurantMenu'));

/**
 * Shop is the browsable Medusa catalog. The Payload editorial page belongs to
 * Home. A business with the kitchen module (restaurants and grocers by
 * default) orders from its menu instead, the same gate Medusa's menu API uses.
 */
export function ShopScreen({ initial }: { initial?: CatalogInitial | undefined } = {}) {
  const kitchen = useBusinessModule('kitchen');
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      {kitchen ? (
        <Suspense fallback={<Text accessibilityLiveRegion="polite" className="p-5 text-text-muted">Loading the menu…</Text>}>
          <RestaurantMenu />
        </Suspense>
      ) : <CatalogSection initial={initial} />}
    </StorefrontPage>
  );
}
