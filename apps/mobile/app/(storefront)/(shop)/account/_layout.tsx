import { accountCopy } from '@acme/app/copy/account';
import { nestedStackScreens } from '@acme/app/navigation/registry';
import { TabStack } from '../../../../navigation/TabStack';

export const unstable_settings = { initialRouteName: 'index' };

const SCREENS = nestedStackScreens('account');

export default function AccountStack() {
  return <TabStack parentBack title={accountCopy.title} screens={SCREENS} />;
}
