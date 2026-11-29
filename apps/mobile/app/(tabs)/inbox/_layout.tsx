import { inboxCopy } from '@acme/app/copy/inbox';
import { TabStack } from '../../../navigation/TabStack';

export default function InboxStack() {
  return <TabStack title={inboxCopy.title} />;
}
