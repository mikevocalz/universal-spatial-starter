import { useColorScheme } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { HeaderBackButton } from 'expo-router/react-navigation';
import { entryPath } from '@acme/app/navigation/registry';
import { semantic } from '@acme/theme';

/**
 * Each tab root (and compound drawer destination) owns a native stack.
 * Tab stacks survive tab switches, folding and rotation. The title is the screen's
 * copy title; header items come from `ShellHeader` in the root page.
 * `screens` are the tab's pushed screens from the registry (`nestedStackScreens`).
 */
export function TabStack({ title, parentBack = false, screens = [] }: { title: string; parentBack?: boolean; screens?: readonly { readonly name: string; readonly title: string }[] }) {
  const router = useRouter();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: semantic.bg[scheme] }, headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="index" options={{
        title,
        ...(parentBack ? {
          headerLeft: ({ tintColor }) => (
            <HeaderBackButton tintColor={tintColor} onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace(entryPath('home'));
            }} />
          ),
        } : {}),
      }} />
      {screens.map((screen) => (
        <Stack.Screen key={screen.name} name={screen.name} options={{ title: screen.title }} />
      ))}
    </Stack>
  );
}
