import { useColorScheme } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { HeaderBackButton } from 'expo-router/react-navigation';
import { entryPath, type NativeStackScreen } from '@acme/app/navigation/registry';
import { semantic } from '@acme/theme';

/**
 * Each tab root (and compound drawer destination) owns a native stack.
 * Tab stacks survive tab switches, folding and rotation. The title is the screen's
 * copy title; header items come from `ShellHeader` in the root page.
 * `screens` are the tab's pushed screens from the registry (`nestedStackScreens`);
 * one whose business module is off sits behind a closed `Stack.Protected`, so
 * a deep link cannot open it.
 */
export function TabStack({ title, parentBack = false, screens = [] }: { title: string; parentBack?: boolean; screens?: readonly NativeStackScreen[] }) {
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
        <Stack.Protected key={screen.name} guard={screen.enabled}>
          <Stack.Screen name={screen.name} options={{ title: screen.title }} />
        </Stack.Protected>
      ))}
    </Stack>
  );
}
