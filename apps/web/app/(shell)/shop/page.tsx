import type { Metadata } from 'next';
import { shopCopy } from '@acme/app/copy/shop-home';
import { ShopScreen } from '@acme/app/screens/roots/ShopScreen';

export const metadata: Metadata = { title: shopCopy.title };

export default function Page() {
  return <ShopScreen />;
}
