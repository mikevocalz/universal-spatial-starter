import type { Metadata } from 'next';
import { wishlistCopy } from '@acme/app/storefront/copy/wishlist';
import { WishlistScreen } from '@acme/app/screens/commerce/WishlistScreen';

export const metadata: Metadata = { title: wishlistCopy.title, robots: { index: false } };

export default function Page() {
  return <WishlistScreen />;
}
