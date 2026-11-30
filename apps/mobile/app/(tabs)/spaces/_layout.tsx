import { spacesCopy } from '@acme/app/copy/spaces';
import { tabStackScreens } from '@acme/app/navigation/registry';
import { TabStack } from '../../../navigation/TabStack';

const SCREENS = tabStackScreens('spaces');

export default function SpacesStack() {
  return <TabStack title={spacesCopy.title} screens={SCREENS} />;
}
