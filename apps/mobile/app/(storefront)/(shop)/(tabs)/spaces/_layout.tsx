import { entryLabel, nestedStackScreens } from '@acme/app/navigation/registry';
import { TabStack } from '../../../../../navigation/TabStack';

const SCREENS = nestedStackScreens('spaces');

export default function SpacesStack() {
  return <TabStack title={entryLabel('spaces')} screens={SCREENS} />;
}
