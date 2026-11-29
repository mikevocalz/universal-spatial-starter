import { useColorScheme } from 'react-native';
import { Stack } from 'expo-router';
import { semantic } from '@acme/theme';

/**
 * Each tab root owns a native stack, so pushed screens nest inside their tab
 * and survive tab switches, folding and rotation. The title is the screen's
 * copy title; header items come from `ShellHeader` in the root page.
 * `screens` are the tab's pushed screens from the registry (`tabStackScreens`).
 */
export function TabStack({ title, screens = [] }: { title: string; screens?: readonly { readonly name: string; readonly title: string }[] }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: semantic.bg[scheme] }, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{ title }} />
      {screens.map((screen) => (
        <Stack.Screen key={screen.name} name={screen.name} options={{ title: screen.title }} />
      ))}
    </Stack>
  );
}
