'use client';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { ErrorMessage, useInstanceStore, useStore } from '@acme/ui';
import { entryPath } from '../../navigation/registry';
import { bagStore, restoreBag } from '../../storefront/bag';
import { checkoutStore, restoreCheckout, useCheckout } from '../../storefront/checkout';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { CommercePage, LinesSkeleton, StateBlock } from './surface';
import { ConfirmedOrder } from './confirmed-order';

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
  return (
    <CommercePage title={checkoutCopy.confirmedTitle}>
      <ConfirmedOrder order={order} receiptCartId={receiptCartId} />
    </CommercePage>
  );
}
