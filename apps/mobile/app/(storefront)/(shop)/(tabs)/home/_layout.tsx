import { entryLabel } from '@acme/app/navigation/registry';
import { TabStack } from '../../../../../navigation/TabStack';

export default function HomeStack() {
  return <TabStack title={entryLabel('home')} />;
}
