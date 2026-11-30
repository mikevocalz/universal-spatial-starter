import { Stack } from 'expo-router';
import { privacyCopy } from '@acme/app/copy/privacy';
import { PrivacyScreen } from '@acme/app/screens/account/PrivacyScreen';

export default function PrivacyRoute() {
  return (
    <>
      <Stack.Screen options={{ title: privacyCopy.title }} />
      <PrivacyScreen />
    </>
  );
}
