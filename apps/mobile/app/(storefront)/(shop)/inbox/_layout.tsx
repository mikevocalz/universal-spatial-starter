import { APP_BUSINESS } from '@acme/app/business/app-profile';
import { inboxCopy } from '@acme/app/copy/inbox';
import { nestedStackScreens } from '@acme/app/navigation/registry';
import { TabStack } from '../../../../navigation/TabStack';

export const unstable_settings = { initialRouteName: 'index' };

const SCREENS = nestedStackScreens('inbox', APP_BUSINESS.modules);

export default function InboxStack() {
  return <TabStack parentBack title={inboxCopy.title} screens={SCREENS} />;
}
