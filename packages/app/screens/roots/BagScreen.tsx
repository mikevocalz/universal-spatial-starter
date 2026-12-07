'use client';

import { entryPath } from '../../navigation/registry';
import { bagStore, useBag } from '../../storefront/bag';
import { bagCopy } from '../../storefront/copy/bag';
import { CommercePage, LinesSkeleton, StateBlock } from '../commerce/surface';
import { BagContents } from './BagContents';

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
  return <BagContents cart={cart} items={items} />;
}
