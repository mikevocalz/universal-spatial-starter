'use client';
import { lazy, Suspense } from 'react';
import type { StoreCart, StoreCartLineItem } from '@acme/commerce/storefront/types';
import { menuLineDetails, readRestaurantContext, RESTAURANT_MODES } from '@acme/commerce/storefront/restaurant';
import { ErrorMessage } from '@acme/ui';
import { Text, View } from '@acme/ui/tw';
import { useGrocerySubstitutions } from '../../business/modules-context';
import { entryPath } from '../../navigation/registry';
import { bagStore, useBag } from '../../storefront/bag';
import { bagCopy } from '../../storefront/copy/bag';
import { QuantityStepper } from '../../storefront/QuantityStepper';
import { Amount, Block, ChangeLink, LineThumbnail, MaterialCard, SummaryAside, SummaryRow, amountText, materialName } from '../commerce/parts';
import { ActionLink, CommercePage, LinesSkeleton, StateBlock } from '../commerce/surface';

const GroceryPreference = lazy(() => import('../commerce/GroceryPreference'));

/**
 * The bag behind the header action: the Medusa cart this device holds
 * (a guest cart moves to the customer on sign-in). Every amount is Medusa's; a
 * change sends the line and the new quantity and shows the cart Medusa
 * answers with. A failed change keeps the last cart on screen and says so.
 * Delivery and tax are priced at checkout, from the ZIP code.
 *
 * Layout: material-first lines
 * (the swatch crosses the packshot and the material name leads), the
 * summary card opening on the bag's sample card, beside the lines from
 * 1024 px. One solid action, Continue to checkout: in the summary from
 * 1024 px, in a bar held at the foot of the screen below it.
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
  const groceryLocation = readRestaurantContext(cart.metadata)?.location_id;
  const count = items.reduce((n, item) => n + item.quantity, 0);
  return (
    <CommercePage title={bagCopy.heading} wide>
      <View className="gap-8 lg:flex-row lg:items-start lg:gap-12">
        <BagLines items={items} currency={cart.currency_code} count={count} cartId={cart.id} locationId={groceryLocation} />
        <BagSummary cart={cart} />
      </View>
      <CheckoutBar cart={cart} />
    </CommercePage>
  );
}

function BagLines({ items, currency, count, cartId, locationId }: { items: readonly StoreCartLineItem[]; currency: string; count: number; cartId: string; locationId?: string }) {
  const grocery = useGrocerySubstitutions() && locationId ? { cartId, locationId } : undefined;
  const busy = useBag((s) => s.busy);
  const error = useBag((s) => s.error);
  return (
    <View className="min-w-0 gap-4 lg:flex-1">
      <Text className="font-sans text-base tabular-nums lining-nums text-text-muted">{count === 1 ? bagCopy.countOne : bagCopy.countMany(count)}</Text>
      <View role="list" aria-busy={busy} className="border-t border-border">
        {items.map((item) => (
          <BagLine key={item.id} item={item} currency={currency} grocery={grocery} />
        ))}
      </View>
      <View aria-live="polite" className="empty:hidden">{busy ? <Text className="font-sans text-sm text-text-muted">{bagCopy.updating}</Text> : null}</View>
      <ErrorMessage message={error ? (error.kind === 'refused' ? error.message : bagCopy.changeFailed) : undefined} />
    </View>
  );
}

function BagLine({ item, currency, grocery }: { item: StoreCartLineItem; currency: string; grocery?: { cartId: string; locationId: string } }) {
  const title = item.product_title ?? item.title;
  const menu = menuLineDetails(item.metadata);
  const { setQuantity, remove } = bagStore.getState();
  return (
    <View role="listitem" className="flex-row gap-4 border-b border-border py-5 md:gap-6">
      <LineThumbnail handle={item.product_handle} variantTitle={item.variant_title} alt="" />
      <View className="min-w-0 flex-1 gap-2">
        {item.variant_title ? <Text className="font-sans text-sm font-semibold text-text">{menu ? item.variant_title : materialName(item.variant_title)}</Text> : null}
        <View className="flex-row items-baseline justify-between gap-4">
          <Text className="min-w-0 flex-1 font-display text-lg font-semibold text-text">{title}</Text>
          <View className="items-end">
            <Amount amount={item.total ?? item.subtotal} currency={currency} className="text-lg" />
            {item.quantity > 1 ? <Text className="font-sans text-sm tabular-nums lining-nums text-text-muted">{bagCopy.unitPrice(amountText(item.unit_price, currency))}</Text> : null}
          </View>
        </View>
        {menu?.names.length ? <Text className="font-sans text-sm text-text-muted">{menu.names.join(' · ')}</Text> : null}
        {menu?.note ? <Text className="font-sans text-sm text-text-muted">{menu.note}</Text> : null}
        {grocery && menu && !menu.names.length && !menu.note && item.product_handle && item.product_id && item.variant_id ? (
          <Suspense fallback={null}>
            <GroceryPreference key={`${grocery.cartId}:${grocery.locationId}:${item.id}:${item.quantity}:${item.unit_price}`}
              {...grocery} lineId={item.id} title={title} variantId={item.variant_id} productId={item.product_id}
              handle={item.product_handle} currency={currency} quantity={item.quantity} unitPrice={item.unit_price} />
          </Suspense>
        ) : null}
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
  const restaurant = readRestaurantContext(cart.metadata);
  return (
    <SummaryAside labelledBy="bag-summary-heading">
      {restaurant ? (
        <Block id="restaurant-handoff" heading="Order handoff" body={RESTAURANT_MODES[restaurant.fulfillment_mode]}>
          {restaurant.handoff_detail ? <Text className="font-sans text-sm text-text-muted">{restaurant.handoff_detail}</Text> : null}
        </Block>
      ) : <MaterialCard heading={bagCopy.materialsHeading} variantTitles={(cart.items ?? []).map((item) => item.variant_title)} />}
      <Block id="bag-summary" heading={bagCopy.summaryHeading}>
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
      <View className="hidden lg:flex">
        <ActionLink href={entryPath('checkout')} label={bagCopy.checkout} fullWidth />
      </View>
    </SummaryAside>
  );
}

/**
 * Below 1024 px: Medusa's pieces total and the one action, held at the foot
 * of the screen on web (`sticky`), so the action is on the first screen
 * however many lines the bag holds. Native has no sticky footer in a scroll
 * view; there the bar sits after the summary (W4 docks it).
 */
function CheckoutBar({ cart }: { cart: StoreCart }) {
  return (
    <View className="sticky bottom-0 z-10 -mx-4 flex-row items-center justify-between gap-4 border-t border-border bg-surface-raised px-4 py-3 md:-mx-10 md:px-10 lg:hidden">
      <View className="min-w-0">
        <Text className="font-sans text-sm text-text-muted">{bagCopy.subtotalAfterDiscount}</Text>
        <Amount amount={cart.item_total} currency={cart.currency_code} className="text-xl font-semibold" />
      </View>
      <ActionLink href={entryPath('checkout')} label={bagCopy.checkout} />
    </View>
  );
}
