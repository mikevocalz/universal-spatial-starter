import { accountCopy } from '@acme/app/copy/account';
import { tabStackScreens } from '@acme/app/navigation/registry';
import { TabStack } from '../../../navigation/TabStack';

const SCREENS = tabStackScreens('account');

export default function AccountStack() {
  return <TabStack title={accountCopy.title} screens={SCREENS} />;
}
