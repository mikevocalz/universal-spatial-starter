'use client';
import type { StoreCart, StoreCartLineItem } from '@acme/commerce/storefront/types';
import { ErrorMessage } from '@acme/ui';
import { Text, View } from '@acme/ui/tw';
import { entryPath } from '../../navigation/registry';
import { bagStore, useBag } from '../../storefront/bag';
import { bagCopy } from '../../storefront/copy/bag';
import { QuantityStepper } from '../../storefront/QuantityStepper';
import { Amount, Block, ChangeLink, LineThumbnail, SummaryAside, SummaryRow, amountText, materialName } from '../commerce/parts';
import { ActionLink, CommercePage, LinesSkeleton, StateBlock } from '../commerce/surface';

/**
 * The bag behind the header action: the Medusa cart this device holds
 * (docs/evidence/M2/DECISIONS.md decision 3). Every amount is Medusa's; a
 * change sends the line and the new quantity and shows the cart Medusa
 * answers with. A failed change keeps the last cart on screen and says so.
 * Delivery and tax are priced at checkout, from the ZIP code.
 *
 * Layout (docs/design/ui-pass/bag/02-handoff.md): lines split by hairlines
 * on the page, the summary in a rounded card beside them from 1024 px and
 * under them on phones, one solid action (Continue to checkout).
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
  const count = items.reduce((n, item) => n + item.quantity, 0);
  return (
    <CommercePage title={bagCopy.heading} wide>
      <View className="gap-8 lg:flex-row lg:items-start lg:gap-12">
        <BagLines items={items} currency={cart.currency_code} count={count} />
        <BagSummary cart={cart} />
      </View>
    </CommercePage>
  );
}

function BagLines({ items, currency, count }: { items: readonly StoreCartLineItem[]; currency: string; count: number }) {
  const busy = useBag((s) => s.busy);
  const error = useBag((s) => s.error);
  return (
    <View className="min-w-0 gap-4 lg:flex-1">
      <Text className="font-sans text-base tabular-nums lining-nums text-text-muted">{count === 1 ? bagCopy.countOne : bagCopy.countMany(count)}</Text>
      <View role="list" aria-busy={busy} className="border-t border-border">
        {items.map((item) => (
          <BagLine key={item.id} item={item} currency={currency} />
        ))}
      </View>
      <View aria-live="polite" className="empty:hidden">{busy ? <Text className="font-sans text-sm text-text-muted">{bagCopy.updating}</Text> : null}</View>
      <ErrorMessage message={error ? (error.kind === 'refused' ? error.message : bagCopy.changeFailed) : undefined} />
    </View>
  );
}

function BagLine({ item, currency }: { item: StoreCartLineItem; currency: string }) {
  const title = item.product_title ?? item.title;
  const { setQuantity, remove } = bagStore.getState();
  return (
    <View role="listitem" className="flex-row gap-4 border-b border-border py-5 md:gap-6">
      <LineThumbnail handle={item.product_handle} variantTitle={item.variant_title} alt="" />
      <View className="min-w-0 flex-1 gap-2">
        <View className="flex-row items-baseline justify-between gap-4">
          <Text className="min-w-0 flex-1 font-display text-lg font-semibold text-text">{title}</Text>
          <View className="items-end">
            <Amount amount={item.total ?? item.subtotal} currency={currency} className="text-lg" />
            {item.quantity > 1 ? <Text className="font-sans text-sm tabular-nums lining-nums text-text-muted">{bagCopy.unitPrice(amountText(item.unit_price, currency))}</Text> : null}
          </View>
        </View>
        {item.variant_title ? <Text className="font-sans text-base text-text-muted">{materialName(item.variant_title)}</Text> : null}
        <View className="flex-row flex-wrap items-center justify-between gap-3 pt-1">
          <QuantityStepper quantity={item.quantity} label={title} onChange={(next) => void setQuantity(item.id, next)} />
          <ChangeLink label={bagCopy.remove} accessibilityLabel={bagCopy.removeLine(title)} onPress={() => void remove(item.id)} />
        </View>
      </View>
    </View>
  );
}

function BagSummary({ cart }: { cart: StoreCart }) {
  const currency = cart.currency_code;
  return (
    <SummaryAside labelledBy="bag-summary-heading">
      <Block id="bag-summary" heading={bagCopy.summaryHeading} flush>
        <View>
          <SummaryRow label={bagCopy.subtotal} amount={cart.item_subtotal} currency={currency} />
          {cart.discount_total ? <SummaryRow label={bagCopy.discount} amount={cart.discount_total} currency={currency} negative /> : null}
          <SummaryRow label={bagCopy.delivery} note={bagCopy.deliveryValue} />
          <SummaryRow label={bagCopy.tax} note={bagCopy.taxValue} />
        </View>
        <View className="border-t border-border pt-3">
          <SummaryRow label={bagCopy.subtotalAfterDiscount} amount={cart.item_total} currency={currency} strong />
        </View>
      </Block>
      <ActionLink href={entryPath('checkout')} label={bagCopy.checkout} fullWidth />
    </SummaryAside>
  );
}
