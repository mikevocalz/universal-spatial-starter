import { entryLabel } from '@acme/app/navigation/registry';
import { TabStack } from '../../../../../navigation/TabStack';

export default function BagStack() {
  return <TabStack title={entryLabel('bag')} />;
}
