import { showroomCopy } from '@acme/app/copy/showroom';
import { tabStackScreens } from '@acme/app/navigation/registry';
import { TabStack } from '../../../navigation/TabStack';

const SCREENS = tabStackScreens('showroom');

export default function ShowroomStack() {
  return <TabStack title={showroomCopy.title} screens={SCREENS} />;
}
