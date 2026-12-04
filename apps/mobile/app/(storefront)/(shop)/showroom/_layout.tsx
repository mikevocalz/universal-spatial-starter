import { showroomCopy } from '@acme/app/copy/showroom';
import { nestedStackScreens } from '@acme/app/navigation/registry';
import { TabStack } from '../../../../navigation/TabStack';

export const unstable_settings = { initialRouteName: 'index' };

const SCREENS = nestedStackScreens('showroom');

export default function ShowroomStack() {
  return <TabStack parentBack title={showroomCopy.title} screens={SCREENS} />;
}
