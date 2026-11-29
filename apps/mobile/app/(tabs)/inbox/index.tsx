import { InboxScreen } from '@acme/app/screens/roots/InboxScreen';
import { ShellHeader } from '../../../navigation/ShellHeader';

export default function InboxRoute() {
  return (
    <>
      <ShellHeader />
      <InboxScreen />
    </>
  );
}
