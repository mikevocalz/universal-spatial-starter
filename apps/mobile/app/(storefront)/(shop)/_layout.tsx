import { Stack } from 'expo-router';
import { useColorScheme } from 'react-native';
import { nativeRootScreens } from '@acme/app/navigation/registry';
import { NativeShell } from '@acme/app/screens/shell/NativeShell';
import { semantic } from '@acme/theme';

export const unstable_settings = { initialRouteName: '(tabs)' };
const PUSHED = nativeRootScreens();

export default function ShopLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <NativeShell>
      <Stack screenOptions={{ contentStyle: { backgroundColor: semantic.bg[scheme] }, headerBackButtonDisplayMode: 'minimal' }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        {PUSHED.map((screen) => (
          <Stack.Screen key={screen.name} name={screen.name} options={{ title: screen.title, headerShown: screen.headerShown }} />
        ))}
      </Stack>
    </NativeShell>
  );
}
