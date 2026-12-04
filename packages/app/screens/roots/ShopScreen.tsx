'use client';

import { lazy, Suspense } from 'react';
import { Text } from '@acme/ui/tw';
import { useBusinessIndustry } from '../../business/modules-context';
import { StorefrontPage } from '../StorefrontPage';
import { CatalogSection } from '../commerce/CatalogSection';

const RestaurantMenu = lazy(() => import('../commerce/RestaurantMenu'));

/** Shop is the browsable Medusa catalog. The Payload editorial page belongs to Home. */
export function ShopScreen() {
  const industry = useBusinessIndustry();
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      {industry === 'restaurant' ? (
        <Suspense fallback={<Text accessibilityLiveRegion="polite" className="p-5 text-text-muted">Loading the menu…</Text>}>
          <RestaurantMenu />
        </Suspense>
      ) : <CatalogSection />}
    </StorefrontPage>
  );
}
