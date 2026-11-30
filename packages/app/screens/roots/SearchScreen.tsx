'use client';
import { ScrollView } from '@acme/ui/tw';
import { CatalogSection } from '../commerce/CatalogSection';

export function SearchScreen() {
  return (
    <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      <CatalogSection title="Find furniture" />
    </ScrollView>
  );
}
