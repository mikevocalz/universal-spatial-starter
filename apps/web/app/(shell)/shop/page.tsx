import type { Metadata } from 'next';
import { shopCopy } from '@acme/app/copy/shop-home';
import { ShopScreen } from '@acme/app/screens/roots/ShopScreen';

export const metadata: Metadata = { title: shopCopy.title };

// The shell is prerendered; Shop reads the live Medusa catalog in the browser.
export default function Page() {
  return <ShopScreen />;
}
