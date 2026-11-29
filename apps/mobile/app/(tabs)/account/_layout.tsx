import { accountCopy } from '@acme/app/copy/account';
import { TabStack } from '../../../navigation/TabStack';

export default function AccountStack() {
  return <TabStack title={accountCopy.title} />;
}
