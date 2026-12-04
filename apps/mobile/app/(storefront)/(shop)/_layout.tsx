import { Stack } from 'expo-router';
import { useColorScheme } from 'react-native';
import { APP_BUSINESS } from '@acme/app/business/app-profile';
import { nativeRootScreens } from '@acme/app/navigation/registry';
import { NativeShell } from '@acme/app/screens/shell/NativeShell';
import { semantic } from '@acme/theme';
import spatialMainWindow from '../../../spatial-window.json';

export const unstable_settings = { initialRouteName: '(tabs)' };
/** Pushed screens; those of a module this business has off stay behind a closed guard. */
const PUSHED = nativeRootScreens(APP_BUSINESS.modules);

export default function ShopLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <NativeShell mainWindow={spatialMainWindow}>
      <Stack screenOptions={{ contentStyle: { backgroundColor: semantic.bg[scheme] }, headerBackButtonDisplayMode: 'minimal' }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        {PUSHED.map((screen) => (
          <Stack.Protected key={screen.name} guard={screen.enabled}>
            <Stack.Screen name={screen.name} options={{ title: screen.title, headerShown: screen.headerShown }} />
          </Stack.Protected>
        ))}
      </Stack>
    </NativeShell>
  );
}
