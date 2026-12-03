'use client';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Card, Divider, ErrorMessage, useInstanceStore, useStore } from '@acme/ui';
import { H2, Text, View } from '@acme/ui/tw';
import { entryPath } from '../../navigation/registry';
import { bagStore, restoreBag } from '../../storefront/bag';
import { checkoutStore, restoreCheckout, useCheckout } from '../../storefront/checkout';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { MOTIF } from '@acme/assets/motif';
import type { StoreOrder } from '@acme/commerce/storefront/types';
import { Amount, LineThumbnail, PanelBlock, SummaryRow, TextAction, lineMaterial, materialName } from './parts';
import { ActionLink, CommercePage, LinesSkeleton, StateBlock } from './surface';
import { DeliveryPromise } from './delivery-window';
import { Tracker } from './tracker';

/**
 * After the order: its number, where the confirmation went, what was bought
 * and Medusa's totals. A reload gets the full order only for the signed-in
 * owner; a completed guest cart can restore only a reduced receipt. On web,
 * a payment method that left the page
 * for the bank (3-D Secure) comes back here with `redirect_status=succeeded`,
 * and the cart is completed now.
 */
export function ConfirmationScreen() {
  const order = useCheckout((s) => s.order);
  const receiptCartId = useCheckout((s) => s.receiptCartId);
  const busy = useCheckout((s) => s.busy);
  const error = useCheckout((s) => s.error);
  const ready = useInstanceStore(() => ({ done: false }));
  const settled = useStore(ready, (s) => s.done);

  useEffect(() => {
    void restoreCheckout().then(async () => {
      const returned = Platform.OS === 'web' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('redirect_status') === 'succeeded';
      if (returned && !checkoutStore.getState().order) {
        // The stored cart id, not a fresh cart read: a cart Medusa already completed would be forgotten by a read.
        await restoreBag();
        if (bagStore.getState().cartId) await checkoutStore.getState().place();
      } else {
        await checkoutStore.getState().loadOrder();
      }
      ready.setState({ done: true });
    });
  }, [ready]);

  if (!order && (busy || !settled)) {
    return (
      <CommercePage title={checkoutCopy.confirmStatusTitle}>
        <LinesSkeleton label={checkoutCopy.placing} />
      </CommercePage>
    );
  }
  if (!order) {
    return (
      <CommercePage title={checkoutCopy.confirmStatusTitle}>
        {error ? <ErrorMessage message={checkoutCopy.paymentReturnFailed} /> : null}
        <StateBlock id="confirm-missing" heading={checkoutCopy.confirmMissingHeading} body={checkoutCopy.confirmMissingBody} action={checkoutCopy.confirmedOrders} href={entryPath('orders')} />
      </CommercePage>
    );
  }
  const c = order.currency_code;
  // The first piece the catalog can picture leads the sample-book card.
  const lead = (order.items ?? []).find((item) => lineMaterial(item.variant_title) !== null) ?? null;
  const cartId = receiptCartId ?? (order as { cart?: { id?: string } | null }).cart?.id ?? null;
  return (
    <CommercePage title={checkoutCopy.confirmedTitle}>
      <View className="gap-8 md:flex-row md:items-center md:gap-12">
        {lead ? <LineThumbnail handle={lead.product_handle} variantTitle={lead.variant_title} alt={lead.product_title ?? lead.title} size="lg" /> : null}
        <View className="min-w-0 flex-1 gap-3">
          <H2 className="my-0 font-display text-3xl font-semibold leading-tight text-text md:text-4xl">{checkoutCopy.confirmedHeading(order.display_id ?? order.id)}</H2>
          {lead ? <Text className="font-display text-xl text-text">{checkoutCopy.confirmedFor(materialName(lead.variant_title), lead.product_title ?? lead.title)}</Text> : null}
          {order.email ? <Text className="font-sans text-base text-text-muted">{checkoutCopy.confirmedBody(order.email)}</Text> : null}
          <DeliveryPromise cartId={cartId} />
        </View>
      </View>
      <Divider art={MOTIF.divider} spacing="none" />
      <Card size="md" aria-labelledby="confirmed-next-heading" className="gap-4">
        <H2 id="confirmed-next-heading" className="my-0 font-display text-xl font-semibold text-text">{checkoutCopy.confirmedNextHeading}</H2>
        <Tracker order={{ ...order, fulfillment_status: order.fulfillment_status ?? 'not_fulfilled' } as StoreOrder} status={null} />
      </Card>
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
        <ActionLink href={entryPath('orders')} label={checkoutCopy.confirmedOrders} />
        <TextAction href={entryPath('shop')} label={checkoutCopy.confirmedShop} />
      </View>
    </CommercePage>
  );
}
