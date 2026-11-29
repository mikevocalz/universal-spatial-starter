'use client';
import { Platform } from 'react-native';
import { Text, View } from '@acme/ui/tw';
import { productBySlug } from '../../storefront/catalog';
import { bagCopy } from '../../storefront/copy/bag';
import { MATERIALS } from '../../storefront/materials';
import { pieceCount, useHydratedBag } from '../../storefront/bag-count';
import { RootEmptyState } from './RootEmptyState';

/**
 * The bag behind the header action. It lists the choices the bag store holds
 * (piece, material, quantity) and no prices: pricing is a server quote
 * (`quoteBag`), which this route gets with checkout (Prompt 3, M5). In
 * production builds nothing can add to the bag yet, so shoppers see the
 * empty state.
 */
export function BagScreen() {
  const lines = useHydratedBag();
  const count = lines.reduce((n, line) => n + line.quantity, 0);
  const copy = {
    title: bagCopy.heading,
    emptyHeading: count === 0 ? bagCopy.emptyHeading : pieceCount(count),
    emptyBody: count === 0 ? (Platform.OS === 'web' ? bagCopy.emptyBody : bagCopy.rootEmptyBodyApp) : bagCopy.rootPricesNote,
    emptyAction: bagCopy.rootEmptyAction,
  };
  return (
    <RootEmptyState id="bag" copy={copy} exit="shop">
      {lines.length > 0 ? (
        <View role="list" className="border-t border-border">
          {lines.map((line) => (
            <View role="listitem" key={`${line.slug}:${line.material}`} className="flex-row items-baseline justify-between gap-4 border-b border-border py-4">
              <View className="min-w-0 flex-1 gap-1">
                <Text className="font-display text-lg font-semibold text-text">{productBySlug(line.slug)?.title ?? line.slug}</Text>
                <Text className="font-sans text-base text-text-muted">
                  {bagCopy.materialLabel}: {MATERIALS.find((m) => m.id === line.material)?.name ?? line.material}
                </Text>
              </View>
              <Text className="font-sans text-base tabular-nums text-text">
                {bagCopy.quantityLabel} {line.quantity}
              </Text>
            </View>
          ))}
          <Text className="pt-4 font-sans text-sm text-text-muted">{bagCopy.checkoutNote}</Text>
        </View>
      ) : null}
    </RootEmptyState>
  );
}
