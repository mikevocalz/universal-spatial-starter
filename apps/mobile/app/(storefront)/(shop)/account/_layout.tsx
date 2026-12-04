import { APP_BUSINESS } from '@acme/app/business/app-profile';
import { accountCopy } from '@acme/app/copy/account';
import { nestedStackScreens } from '@acme/app/navigation/registry';
import { TabStack } from '../../../../navigation/TabStack';

export const unstable_settings = { initialRouteName: 'index' };

const SCREENS = nestedStackScreens('account', APP_BUSINESS.modules);

export default function AccountStack() {
  return <TabStack parentBack title={accountCopy.title} screens={SCREENS} />;
}
