import { AccountScreen } from '@acme/app/screens/account/AccountScreen';
import { ShellHeader } from '../../../navigation/ShellHeader';

export default function AccountRoute() {
  return (
    <>
      <ShellHeader />
      <AccountScreen />
    </>
  );
}
