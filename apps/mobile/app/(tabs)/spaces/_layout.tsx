import { spacesCopy } from '@acme/app/copy/spaces';
import { TabStack } from '../../../navigation/TabStack';

export default function SpacesStack() {
  return <TabStack title={spacesCopy.title} />;
}
