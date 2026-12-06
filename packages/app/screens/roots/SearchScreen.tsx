'use client';
import { StorefrontPage } from '../StorefrontPage';
import { CatalogSection } from '../commerce/CatalogSection';
import { catalogCopy } from '../../copy/catalog';

export function SearchScreen() {
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      <CatalogSection title={catalogCopy.searchTitle} defaultOrder="relevance" />
    </StorefrontPage>
  );
}
