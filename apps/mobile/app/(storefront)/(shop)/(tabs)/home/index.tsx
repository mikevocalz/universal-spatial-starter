import { HomeScreen } from '@acme/app/screens/roots/HomeScreen';
import { ShellHeader } from '../../../../../navigation/ShellHeader';

export default function HomeRoute() {
  return (
    <>
      <ShellHeader screen="home" />
      <HomeScreen />
    </>
  );
}
