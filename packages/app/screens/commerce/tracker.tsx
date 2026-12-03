'use client';
import type { OrderStatus } from '@acme/commerce/storefront/client';
import type { StoreOrder } from '@acme/commerce/storefront/types';
import { Timeline } from '@acme/ui/elements';
import { ordersCopy } from '../../storefront/copy/orders';
import { formatDate } from './parts';

// The four-stop delivery tracker (Walmart's order tracker in
// docs/design/mobbin/orders-account.md) on Track delivery, the order detail
// and the confirmation's "What happens next".

type Step = keyof typeof ordersCopy.trackerSteps;
const STEPS: readonly Step[] = ['placed', 'packed', 'shipped', 'delivered'];
const STEP_NOTE: Record<Step, string> = {
  placed: ordersCopy.trackerPlacedNote,
  packed: ordersCopy.trackerPackedNote,
  shipped: ordersCopy.trackerShippedNote,
  delivered: ordersCopy.trackerDeliveredNote,
};

/** Where the order is, read from Medusa's fulfilment status and its fulfilments. */
function currentStep(order: StoreOrder, status: OrderStatus | null): { step: Step; dates: Partial<Record<Step, string>> } {
  const shipments = (status?.fulfillments ?? []).filter((f) => !f.canceled_at);
  const fs = order.fulfillment_status ?? '';
  const delivered = shipments.find((f) => f.delivered_at)?.delivered_at ?? null;
  const shipped = shipments.find((f) => f.shipped_at)?.shipped_at ?? null;
  const packed = shipments[0]?.created_at ?? null;
  const dates: Partial<Record<Step, string>> = { placed: order.created_at as string };
  if (packed) dates.packed = packed;
  if (shipped) dates.shipped = shipped;
  if (delivered) dates.delivered = delivered;
  const step: Step =
    delivered || fs === 'delivered' ? 'delivered' : shipped || fs === 'shipped' || fs === 'partially_shipped' || fs === 'partially_delivered' ? 'shipped' : packed || fs === 'fulfilled' || fs === 'partially_fulfilled' ? 'packed' : 'placed';
  return { step, dates };
}

/** Four stops, Walmart's order tracker: placed, packed, on its way, delivered. The current stop carries its note. */
export function Tracker({ order, status }: { order: StoreOrder; status: OrderStatus | null }) {
  if (order.status === 'canceled') return null;
  const { step, dates } = currentStep(order, status);
  return (
    <Timeline
      dotStyle="circle"
      variant="minimal"
      accessibilityLabel={ordersCopy.trackerLabel(order.display_id ?? order.id)}
      items={STEPS.map((s) => ({
        title: ordersCopy.trackerSteps[s],
        date: dates[s] ? formatDate(dates[s]) : undefined,
        dateTime: dates[s],
        description: s === step ? STEP_NOTE[s] : undefined,
        active: s === step,
      }))}
    />
  );
}

