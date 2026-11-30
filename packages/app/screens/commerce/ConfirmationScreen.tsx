'use client';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { Text, View } from '@acme/ui/tw';
import { entryPath } from '../../navigation/registry';
import { bagStore, checkoutStore, hydrateBag, useCheckout } from '../../storefront/bag';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { ACTION, Amount, Block, CommercePage, LinesSkeleton, StateBlock, SummaryRow } from './parts';

/**
 * After the order: its number, where the confirmation went, what was bought
 * and Medusa's totals. The order id is kept on the device, so a reload shows
 * the same order. On web, a payment method that left the page for the bank
 * (3-D Secure) comes back here with `redirect_status=succeeded`, and the
 * cart is completed now.
 */
export function ConfirmationScreen() {
  const order = useCheckout((s) => s.order);
  const orderId = useCheckout((s) => s.orderId);
  const busy = useCheckout((s) => s.busy);

  useEffect(() => {
    void Promise.resolve(checkoutStore.persist.rehydrate()).then(async () => {
      const returned = Platform.OS === 'web' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('redirect_status') === 'succeeded';
      if (returned && !checkoutStore.getState().orderId) {
        await hydrateBag();
        if (bagStore.getState().cartId) await checkoutStore.getState().place();
        return;
      }
      await checkoutStore.getState().loadOrder();
    });
  }, []);

  if (!order && (busy || orderId)) {
    return (
      <CommercePage title={checkoutCopy.confirmedTitle}>
        <LinesSkeleton label={checkoutCopy.placing} />
      </CommercePage>
    );
  }
  if (!order) {
    return (
      <CommercePage title={checkoutCopy.confirmedTitle}>
        <StateBlock id="confirm-missing" heading={checkoutCopy.confirmMissingHeading} body={checkoutCopy.confirmMissingBody} action={checkoutCopy.confirmedOrders} href={entryPath('orders')} />
      </CommercePage>
    );
  }
  const c = order.currency_code;
  return (
    <CommercePage title={checkoutCopy.confirmedTitle}>
      <Block id="confirmed" heading={checkoutCopy.confirmedHeading(order.display_id ?? order.id)} body={order.email ? checkoutCopy.confirmedBody(order.email) : undefined}>
        <View className="gap-1">
          {(order.items ?? []).map((item) => (
            <View key={item.id} className="flex-row items-baseline justify-between gap-4">
              <Text className="min-w-0 flex-1 font-sans text-base text-text">
                {item.product_title ?? item.title}
                {item.variant_title ? `, ${item.variant_title}` : ''} × {item.quantity}
              </Text>
              <Amount amount={item.total} currency={c} />
            </View>
          ))}
        </View>
        <View className="border-t border-border pt-2">
          {order.discount_total ? <SummaryRow label={checkoutCopy.discount} amount={order.discount_total} currency={c} negative /> : null}
          <SummaryRow label={checkoutCopy.delivery} amount={order.shipping_total} currency={c} />
          <SummaryRow label={checkoutCopy.tax} amount={order.tax_total} currency={c} />
          <SummaryRow label={checkoutCopy.total} amount={order.total} currency={c} strong />
        </View>
        <View className="flex-row flex-wrap gap-4">
          <Link href={entryPath('orders')}>
            <View className={ACTION}>
              <Text className="font-sans text-base font-semibold text-on-cta">{checkoutCopy.confirmedOrders}</Text>
            </View>
          </Link>
          <Link href={entryPath('shop')}>
            <View className="min-h-12 justify-center px-2">
              <Text className="font-sans text-base text-text underline">{checkoutCopy.confirmedShop}</Text>
            </View>
          </Link>
        </View>
      </Block>
    </CommercePage>
  );
}
