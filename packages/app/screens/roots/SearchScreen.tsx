'use client';
import { ScrollView } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { CatalogSection } from '../commerce/CatalogSection';

export function SearchScreen() {
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      <CatalogSection title="Find furniture" />
    </StorefrontPage>
  );
}
