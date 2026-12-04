import { shopCopy } from '@acme/app/copy/shop-home';
import { TabStack } from '../../../../../navigation/TabStack';

export default function ShopStack() {
  return <TabStack title={shopCopy.title} />;
}
