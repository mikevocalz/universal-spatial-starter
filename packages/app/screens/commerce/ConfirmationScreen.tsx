'use client';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { ErrorMessage, useInstanceStore, useStore } from '@acme/ui';
import { Text, View } from '@acme/ui/tw';
import { entryPath } from '../../navigation/registry';
import { bagStore, restoreBag } from '../../storefront/bag';
import { checkoutStore, restoreCheckout, useCheckout } from '../../storefront/checkout';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { ACTION, Amount, Block, CommercePage, LinesSkeleton, StateBlock, SummaryRow } from './parts';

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
          {typeof order.shipping_total === 'number' ? <SummaryRow label={checkoutCopy.delivery} amount={order.shipping_total} currency={c} /> : null}
          {typeof order.tax_total === 'number' ? <SummaryRow label={checkoutCopy.tax} amount={order.tax_total} currency={c} /> : null}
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
