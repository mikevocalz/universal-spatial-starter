import { entryLabel } from '@acme/app/navigation/registry';
import { TabStack } from '../../../../../navigation/TabStack';

export default function WishlistStack() {
  return <TabStack title={entryLabel('wishlist')} />;
}
