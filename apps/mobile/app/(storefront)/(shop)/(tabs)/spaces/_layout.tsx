import { APP_BUSINESS } from '@acme/app/business/app-profile';
import { entryLabel, nestedStackScreens } from '@acme/app/navigation/registry';
import { TabStack } from '../../../../../navigation/TabStack';

const SCREENS = nestedStackScreens('spaces', APP_BUSINESS.modules);

export default function SpacesStack() {
  return <TabStack title={entryLabel('spaces')} screens={SCREENS} />;
}
