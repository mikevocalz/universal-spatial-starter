'use client';
import { StorefrontPage } from '../StorefrontPage';
import { CatalogSection } from '../commerce/CatalogSection';

export function SearchScreen() {
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      <CatalogSection defaultOrder="relevance" />
    </StorefrontPage>
  );
}
