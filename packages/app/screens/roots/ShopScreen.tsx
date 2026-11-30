'use client';

import { Platform } from 'react-native';
import { H1, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { CatalogSection } from '../commerce/CatalogSection';

/** Shop is the browsable Medusa catalog. The Payload editorial page belongs to Home. */
export function ShopScreen() {
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      {Platform.OS === 'web' ? (
        <View className="w-full max-w-content-wide self-center px-4 pt-8 md:px-10">
          <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">Shop</H1>
        </View>
      ) : null}
      <CatalogSection />
    </StorefrontPage>
  );
}
