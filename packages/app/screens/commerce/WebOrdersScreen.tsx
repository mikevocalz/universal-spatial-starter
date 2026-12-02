'use client';

import { lazy, Suspense } from 'react';
import { auth } from '../../account/auth-client';
import { entryPath } from '../../navigation/registry';
import { ordersCopy } from '../../storefront/copy/orders';
import type { OrdersMode } from './OrdersScreen';
import { CommercePage, LinesSkeleton, StateBlock } from './surface';

const CustomerOrders = lazy(() => import('./OrdersScreen').then(({ OrdersScreen }) => ({ default: OrdersScreen })));

/** The private order tools do not load until the browser has a customer session. */
export function WebOrdersScreen(props: { mode: OrdersMode; orderId?: string }) {
  const { isPending, user } = auth().useSession();
  const { mode } = props;
  const title = mode === 'detail' ? ordersCopy.detailTitle : mode === 'orders' ? ordersCopy.ordersTitle : mode === 'track' ? ordersCopy.trackTitle : ordersCopy.returnsTitle;
  const loading = <CommercePage title={title}><LinesSkeleton label={ordersCopy.loading} /></CommercePage>;

  if (isPending) return loading;
  if (user === null) {
    return (
      <CommercePage title={title}>
        <StateBlock id="orders-signed-out" heading={ordersCopy.signedOutHeading} body={ordersCopy.signedOutBody} action={ordersCopy.signIn} href={entryPath('sign-in')} />
      </CommercePage>
    );
  }

  return <Suspense fallback={loading}><CustomerOrders {...props} /></Suspense>;
}
