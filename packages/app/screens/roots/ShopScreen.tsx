'use client';

import { StorefrontPage } from '../StorefrontPage';
import { CatalogSection } from '../commerce/CatalogSection';

/** Shop is the browsable Medusa catalog. The Payload editorial page belongs to Home. */
export function ShopScreen() {
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      <CatalogSection />
    </StorefrontPage>
  );
}
