'use client';
import { useEffect } from 'react';
import { useInstanceStore, useStore } from '@acme/ui';
import { Text, View } from '@acme/ui/tw';
import { commerceClient } from '../../storefront/bag';
import { ordersCopy } from '../../storefront/copy/orders';

type Booking = { date: string; window: string | null; confirmed: boolean };

/**
 * The delivery promise band: the white-glove window Medusa booked for a cart
 * (`GET /store/carts/:id/delivery-slots`, `hold`), set as a dated card with
 * the day of the month large. A parcel order, a cart outside every zone, or
 * a read that fails shows nothing: the band only ever states a booking
 * Medusa holds. Once the day has passed the slot leaves `slots`, and the
 * band keeps the date from `hold.slot_id` without the hours.
 */
export function DeliveryPromise({ cartId }: { cartId: string | null | undefined }) {
  const store = useInstanceStore<{ promise: Booking | null }>(() => ({ promise: null }));
  const promise = useStore(store, (s) => s.promise);

  useEffect(() => {
    if (!cartId) return;
    let live = true;
    void (async () => {
      try {
        const api = await commerceClient();
        const slots = await api.cart.deliverySlots(cartId);
        if (!live || !slots.available || !slots.hold) return;
        const hold = slots.hold;
        const slot = slots.slots.find((s) => s.id === hold.slot_id);
        const date = slot?.date ?? hold.slot_id.split('@')[1];
        if (date) store.setState({ promise: { date, window: slot?.window.label ?? null, confirmed: hold.status === 'confirmed' } });
      } catch {
        // No band. The order's own status and tracker still show where it is.
      }
    })();
    return () => {
      live = false;
    };
  }, [cartId, store]);

  if (!promise) return null;
  const day = new Date(`${promise.date}T12:00:00Z`);
  const part = (o: Intl.DateTimeFormatOptions) => day.toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });
  const weekday = part({ weekday: 'long' });
  return (
    <View role="group" aria-label={`${promise.confirmed ? ordersCopy.windowBooked : ordersCopy.windowHeld}: ${part({ weekday: 'long', month: 'long', day: 'numeric' })}${promise.window ? `, ${promise.window}` : ''}`} className="flex-row items-center gap-5 rounded-media bg-surface-sunken px-5 py-4">
      <View aria-hidden className="w-16 items-center rounded-sm border border-border-strong bg-surface-raised py-2">
        <Text className="font-sans text-xs font-semibold text-text-muted">{part({ month: 'short' })}</Text>
        <Text className="font-display text-3xl font-bold tabular-nums lining-nums text-text">{part({ day: 'numeric' })}</Text>
      </View>
      <View aria-hidden className="min-w-0 flex-1 gap-1">
        <Text className="font-sans text-sm text-text-muted">{promise.confirmed ? ordersCopy.windowBooked : ordersCopy.windowHeld}</Text>
        <Text className="font-display text-lg font-semibold text-text">{promise.window ? ordersCopy.windowValue(weekday, promise.window) : weekday}</Text>
      </View>
    </View>
  );
}
