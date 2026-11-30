'use client';
import { Link } from 'solito/link';
import type { StoreCart, StoreCartLineItem } from '@acme/commerce/storefront/types';
import { ErrorMessage } from '@acme/ui';
import { Pressable, Text, View } from '@acme/ui/tw';
import { entryPath } from '../../navigation/registry';
import { bagStore, useBag } from '../../storefront/bag';
import { bagCopy } from '../../storefront/copy/bag';
import { QuantityStepper } from '../../storefront/parts';
import { ACTION, Amount, Block, CommercePage, LineThumbnail, LinesSkeleton, StateBlock, SummaryRow } from '../commerce/parts';

/**
 * The bag behind the header action: the Medusa cart this device holds
 * (docs/evidence/M2/DECISIONS.md decision 3). Every amount is Medusa's; a
 * change sends the line and the new quantity and shows the cart Medusa
 * answers with. A failed change keeps the last cart on screen and says so.
 * Delivery and tax are priced at checkout, from the ZIP code.
 */
export function BagScreen() {
  const cart = useBag((s) => s.cart);
  const status = useBag((s) => s.status);
  const cartId = useBag((s) => s.cartId);
  const items = cart?.items ?? [];

  // `idle` is before the device's cart id is read: not yet "empty".
  if (!cart && (status === 'idle' || (cartId && status !== 'error'))) {
    return (
      <CommercePage title={bagCopy.heading}>
        <LinesSkeleton label={bagCopy.loading} />
      </CommercePage>
    );
  }
  if (!cart && status === 'error') {
    return (
      <CommercePage title={bagCopy.heading}>
        <StateBlock id="bag-failed" heading={bagCopy.loadFailedHeading} body={bagCopy.loadFailedBody} action={bagCopy.retry} onPress={() => void bagStore.getState().load()} />
      </CommercePage>
    );
  }
  if (!cart || items.length === 0) {
    return (
      <CommercePage title={bagCopy.heading}>
        <StateBlock id="bag-empty" heading={bagCopy.emptyHeading} body={bagCopy.emptyBody} action={bagCopy.rootEmptyAction} href={entryPath('shop')} />
      </CommercePage>
    );
  }
  return (
    <CommercePage title={bagCopy.heading} wide>
      <View className="gap-10 lg:flex-row lg:items-start">
        <BagLines items={items} currency={cart.currency_code} />
        <BagSummary cart={cart} />
      </View>
    </CommercePage>
  );
}

function BagLines({ items, currency }: { items: readonly StoreCartLineItem[]; currency: string }) {
  const busy = useBag((s) => s.busy);
  const error = useBag((s) => s.error);
  return (
    <View className="gap-4 lg:basis-7/12">
      <View role="list" aria-busy={busy} className="border-t border-border">
        {items.map((item) => (
          <BagLine key={item.id} item={item} currency={currency} />
        ))}
      </View>
      <View aria-live="polite">{busy ? <Text className="font-sans text-sm text-text-muted">{bagCopy.updating}</Text> : null}</View>
      <ErrorMessage message={error ? (error.kind === 'refused' ? error.message : bagCopy.changeFailed) : undefined} />
    </View>
  );
}

function BagLine({ item, currency }: { item: StoreCartLineItem; currency: string }) {
  const title = item.product_title ?? item.title;
  const { setQuantity, remove } = bagStore.getState();
  return (
    <View role="listitem" className="flex-row gap-4 border-b border-border py-4">
      <LineThumbnail handle={item.product_handle} alt="" />
      <View className="min-w-0 flex-1 gap-2">
        <View className="flex-row items-baseline justify-between gap-4">
          <Text className="min-w-0 flex-1 font-display text-lg font-semibold text-text">{title}</Text>
          <Amount amount={item.total ?? item.subtotal} currency={currency} className="text-lg" />
        </View>
        {item.variant_title ? (
          <Text className="font-sans text-base text-text-muted">
            {bagCopy.materialLabel}: {item.variant_title}
          </Text>
        ) : null}
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          <QuantityStepper quantity={item.quantity} label={title} onChange={(next) => void setQuantity(item.id, next)} />
          <Pressable
            role="button"
            aria-label={bagCopy.removeLine(title)}
            onPress={() => void remove(item.id)}
            className="min-h-11 justify-center px-2 focus-visible:outline-2 focus-visible:outline-focus"
          >
            <Text className="font-sans text-base text-text underline">{bagCopy.remove}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function BagSummary({ cart }: { cart: StoreCart }) {
  const currency = cart.currency_code;
  return (
    <View className="gap-4 bg-surface-raised p-6 lg:sticky lg:top-6 lg:flex-1">
      <Block id="bag-summary" heading={bagCopy.summaryHeading}>
        <SummaryRow label={bagCopy.subtotal} amount={cart.item_subtotal} currency={currency} />
        {cart.discount_total ? <SummaryRow label={bagCopy.discount} amount={cart.discount_total} currency={currency} negative /> : null}
        <SummaryRow label={bagCopy.delivery} note={bagCopy.deliveryValue} />
        <SummaryRow label={bagCopy.tax} note={bagCopy.taxValue} />
        <View className="border-t border-border pt-2">
          <SummaryRow label={bagCopy.subtotalAfterDiscount} amount={cart.item_total} currency={currency} strong />
        </View>
      </Block>
      <Link href={entryPath('checkout')}>
        <View className={`${ACTION} self-stretch`}>
          <Text className="font-sans text-base font-semibold text-on-cta">{bagCopy.checkout}</Text>
        </View>
      </Link>
    </View>
  );
}
