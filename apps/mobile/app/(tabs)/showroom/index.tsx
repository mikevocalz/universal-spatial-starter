import { ShowroomScreen } from '@acme/app/screens/roots/ShowroomScreen';
import { ShellHeader } from '../../../navigation/ShellHeader';

export default function ShowroomRoute() {
  return (
    <>
      <ShellHeader />
      <ShowroomScreen />
    </>
  );
}
