'use client';
import { useEffect } from 'react';
import { Card, useInstanceStore, useStore } from '@acme/ui';
import { H2, Text, View } from '@acme/ui/tw';
import { pickupTimeLabel } from '@acme/commerce/storefront/restaurant';
import type { CheckoutKitchenStatus } from '@acme/commerce/storefront/client';
import { useBusinessIndustry } from '../../business/modules-context';
import { commerceClient } from '../../storefront/bag';

const TERMINAL = new Set<CheckoutKitchenStatus['status']>(['handed_off', 'rejected', 'cancelled']);
const POLL_MS = 15_000;
const MAX_SILENT_READS = 8;

/** Shared native/web receipt panel. A disabled or unrelated order has no kitchen card. */
export function KitchenStatus({ cartId }: { cartId: string | null }) {
  const industry = useBusinessIndustry();
  const enabled = industry === 'restaurant' || industry === 'grocery';
  const store = useInstanceStore<{ cartId: string | null; kitchen: CheckoutKitchenStatus | null }>(() => ({ cartId: null, kitchen: null }));
  const kitchen = useStore(store, (s) => s.cartId === cartId ? s.kitchen : null);

  useEffect(() => {
    if (!cartId || !enabled) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let silentReads = 0;
    const refresh = async () => {
      try {
        const found = await (await commerceClient()).cart.kitchenStatus(cartId);
        if (stopped) return;
        if (found) {
          silentReads = 0;
          store.setState({ cartId, kitchen: found });
          if (TERMINAL.has(found.status)) return;
        } else if (++silentReads >= MAX_SILENT_READS) return;
      } catch (error) {
        if (error instanceof Error && 'kind' in error && error.kind !== 'unavailable') {
          if (!stopped) store.setState({ cartId, kitchen: null });
          return;
        }
        if (++silentReads >= MAX_SILENT_READS) return;
      }
      if (!stopped) timer = setTimeout(() => void refresh(), POLL_MS);
    };
    void refresh();
    return () => {
      stopped = true;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [cartId, enabled, store]);

  if (!enabled || !kitchen) return null;
  const pickup = kitchen.scheduled_for && !TERMINAL.has(kitchen.status) ? pickupTimeLabel(kitchen.scheduled_for) : null;
  return (
    <Card size="md" aria-labelledby="receipt-kitchen-heading" className="gap-2">
      <H2 id="receipt-kitchen-heading" className="my-0 font-display text-xl font-semibold text-text">Kitchen status</H2>
      <Text accessibilityLiveRegion="polite" className="font-sans text-base text-text">{kitchen.status_text}</Text>
      {pickup ? <Text className="font-sans text-sm text-text-muted">Requested pickup: {pickup}</Text> : null}
      {kitchen.rejected_items.length > 0 ? (
        <View role="list" aria-label="Unavailable items" className="gap-1">
          {kitchen.rejected_items.map((item, index) => (
            <Text role="listitem" key={`${item.title}-${index}`} className="font-sans text-sm text-text-muted">
              Unavailable: {item.title} × {item.quantity}
            </Text>
          ))}
        </View>
      ) : null}
    </Card>
  );
}
