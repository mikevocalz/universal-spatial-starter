import { AccountScreen } from '@acme/app/screens/roots/AccountScreen';
import { ShellHeader } from '../../../navigation/ShellHeader';

export default function AccountRoute() {
  return (
    <>
      <ShellHeader />
      <AccountScreen />
    </>
  );
}
