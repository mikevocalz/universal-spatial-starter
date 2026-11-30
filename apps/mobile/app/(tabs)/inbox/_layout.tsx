import { inboxCopy } from '@acme/app/copy/inbox';
import { tabStackScreens } from '@acme/app/navigation/registry';
import { TabStack } from '../../../navigation/TabStack';

const SCREENS = tabStackScreens('inbox');

export default function InboxStack() {
  return <TabStack title={inboxCopy.title} screens={SCREENS} />;
}
