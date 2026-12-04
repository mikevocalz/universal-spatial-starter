'use client';

import { lazy, Suspense, type ComponentProps } from 'react';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { LinesSkeleton } from './surface';
import type { ConfirmedOrderContent } from './confirmed-order-content';

// The receipt's picture, tracker timeline and delivery band load once the
// order has resolved; until then the page already shows this skeleton.
const Content = lazy(() => import('./confirmed-order-content').then(({ ConfirmedOrderContent }) => ({ default: ConfirmedOrderContent })));

export function ConfirmedOrder(props: ComponentProps<typeof ConfirmedOrderContent>) {
  return <Suspense fallback={<LinesSkeleton label={checkoutCopy.placing} />}><Content {...props} /></Suspense>;
}
