'use client';
import { atelierDemo } from '../../storefront/demo-mode';
import { DemoTracking } from './DemoTracking';
import { Card, Divider } from '@acme/ui';
import { H2, Text, View } from '@acme/ui/tw';
import { MOTIF } from '@acme/assets/motif';
import type { StoreOrder } from '@acme/commerce/storefront/types';
import { entryPath } from '../../navigation/registry';
import type { checkoutStore } from '../../storefront/checkout';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { Amount, LineThumbnail, PanelBlock, SummaryRow, TextAction, lineMaterial, materialName } from './parts';
import { ActionLink } from './surface';
import { DeliveryPromise } from './delivery-window';
import { Tracker } from './tracker';
import { KitchenStatus } from './kitchen-status';

type PlacedOrder = NonNullable<ReturnType<typeof checkoutStore.getState>['order']>;

/** The placed order's receipt: picture, delivery promise, tracker, lines and totals. */
export function ConfirmedOrderContent({ order, receiptCartId }: { order: PlacedOrder; receiptCartId: string | null }) {
  const c = order.currency_code;
  // The first piece the catalog can picture leads the sample-book card.
  const lead = (order.items ?? []).find((item) => lineMaterial(item.variant_title) !== null) ?? null;
  const cartId = receiptCartId ?? (order as { cart?: { id?: string } | null }).cart?.id ?? null;
  return (
    <>
      <View className="gap-8 md:flex-row md:items-center md:gap-12">
        {lead ? <LineThumbnail handle={lead.product_handle} variantTitle={lead.variant_title} alt={lead.product_title ?? lead.title} size="lg" /> : null}
        <View className="min-w-0 flex-1 gap-3">
          <H2 className="my-0 font-display text-3xl font-semibold leading-tight text-text md:text-4xl">{checkoutCopy.confirmedHeading(order.display_id ?? order.id)}</H2>
          {lead ? <Text className="font-display text-xl text-text">{checkoutCopy.confirmedFor(materialName(lead.variant_title), lead.product_title ?? lead.title)}</Text> : null}
          {!atelierDemo && order.email ? <Text className="font-sans text-base text-text-muted">{checkoutCopy.confirmedBody(order.email)}</Text> : null}
          {!atelierDemo && <DeliveryPromise cartId={cartId} />}
        </View>
      </View>
      <Divider art={MOTIF.divider} spacing="none" />
      {atelierDemo ? <DemoTracking receipt={order.id} /> : <><Card size="md" aria-labelledby="confirmed-next-heading" className="gap-4">
        <H2 id="confirmed-next-heading" className="my-0 font-display text-xl font-semibold text-text">{checkoutCopy.confirmedNextHeading}</H2>
        <Tracker order={{ ...order, fulfillment_status: order.fulfillment_status ?? 'not_fulfilled' } as StoreOrder} status={null} />
      </Card>
      <KitchenStatus cartId={cartId} /></>}
      <PanelBlock id="confirmed" heading={checkoutCopy.confirmedItems}>
        <View role="list" aria-label={checkoutCopy.confirmedItems} className="gap-3">
          {(order.items ?? []).map((item) => (
            <View role="listitem" key={item.id} className="flex-row items-center gap-3">
              <LineThumbnail handle={item.product_handle} variantTitle={item.variant_title} alt="" size="sm" />
              <Text className="min-w-0 flex-1 font-sans text-base text-text">
                {item.product_title ?? item.title}
                {item.variant_title ? `, ${materialName(item.variant_title)}` : ''} × {item.quantity}
              </Text>
              <Amount amount={item.total} currency={c} />
            </View>
          ))}
        </View>
        <View className="border-t border-border pt-3">
          {order.discount_total ? <SummaryRow label={checkoutCopy.discount} amount={order.discount_total} currency={c} negative /> : null}
          {typeof order.shipping_total === 'number' ? <SummaryRow label={checkoutCopy.delivery} amount={order.shipping_total} currency={c} /> : null}
          {typeof order.tax_total === 'number' ? <SummaryRow label={checkoutCopy.tax} amount={order.tax_total} currency={c} /> : null}
        </View>
        <View className="border-t border-border pt-3">
          <SummaryRow label={checkoutCopy.total} amount={order.total} currency={c} strong />
        </View>
      </PanelBlock>
      <View className="flex-row flex-wrap items-center gap-6">
        {!atelierDemo && <ActionLink href={entryPath('orders')} label={checkoutCopy.confirmedOrders} />}
        <TextAction href={entryPath('shop')} label={checkoutCopy.confirmedShop} />
      </View>
    </>
  );
}
