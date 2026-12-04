import { usePathname } from 'expo-router';
import { DrawerContentScrollView, DrawerItem, type DrawerContentComponentProps } from 'expo-router/drawer';
import { useColorScheme } from 'react-native';
import { semantic } from '@acme/theme';
import { H2, Text, View } from '@acme/ui/tw';
import { featureFlags } from '@acme/app/navigation/registry';
import { selectedEntryId, shellModel, storefrontMenuSections } from '@acme/app/navigation/shell-model';
import { useShellStore } from '@acme/app/navigation/shell-store';
import { useNativeShellSurfaces, useSelectStorefrontEntry } from '@acme/app/screens/shell/NativeShell';

const flags = featureFlags({ production: process.env.NODE_ENV === 'production' });

/** Only appearance and registry-driven destinations are customized.
 * Expo Router owns the actual drawer, accessibility modal, gestures and back.
 */
export function StorefrontDrawer({ navigation }: DrawerContentComponentProps) {
  const select = useSelectStorefrontEntry();
  const { placement } = useNativeShellSurfaces();
  const pathname = usePathname();
  const signedIn = useShellStore((s) => s.signedIn);
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  // Existing storefront session signal. Admin destinations must remain absent
  // until the separately tracked verified-role routing gate is implemented.
  const model = shellModel({ app: 'mobile', flags, session: signedIn ? { roles: [] } : null });
  const sections = storefrontMenuSections(model, placement.kind === 'spatial-menu-rail');
  const selected = selectedEntryId(pathname ?? '/', sections.flatMap((section) => section.entries));

  return (
    <DrawerContentScrollView>
      <View className="gap-5 px-3 py-3">
        <View className="gap-2 border-b border-border pb-4">
          <H2 className="font-display text-2xl font-semibold text-text">ATELIER</H2>
          <Text className="font-sans text-sm text-text-muted">Menu</Text>
        </View>
        {sections.map((section) => (
          <View key={section.id} className="gap-1">
            <H2 className="px-3 pb-1 font-sans text-xs font-semibold text-text-muted">{section.label}</H2>
            {section.entries.map((entry) => (
              <DrawerItem
                key={entry.id}
                label={entry.label}
                accessibilityLabel={entry.label}
                focused={selected === entry.id}
                activeTintColor={semantic.accent[scheme]}
                inactiveTintColor={semantic.text[scheme]}
                activeBackgroundColor={semantic['surface-sunken'][scheme]}
                onPress={() => {
                  navigation.closeDrawer();
                  select(entry);
                }}
              />
            ))}
          </View>
        ))}
      </View>
    </DrawerContentScrollView>
  );
}
