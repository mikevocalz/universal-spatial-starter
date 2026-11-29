import type { Metadata } from 'next';
import { shopCopy } from '@acme/app/copy/shop-home';
import { ShopScreen } from '@acme/app/screens/roots/ShopScreen';

export const metadata: Metadata = { title: shopCopy.title };

// The route is prerendered; the published home page is read in the browser,
// so a merchant's publish shows on the next load (docs/evidence/W5/DECISIONS.md, D4).
export default function Page() {
  return <ShopScreen />;
}
