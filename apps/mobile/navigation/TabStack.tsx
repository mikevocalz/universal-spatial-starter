import { useColorScheme } from 'react-native';
import { Stack } from 'expo-router';
import { semantic } from '@acme/theme';

/**
 * Each tab root owns a native stack, so pushed screens nest inside their tab
 * and survive tab switches, folding and rotation. The title is the screen's
 * copy title; header items come from `ShellHeader` in the root page.
 */
export function TabStack({ title }: { title: string }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: semantic.bg[scheme] }, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
