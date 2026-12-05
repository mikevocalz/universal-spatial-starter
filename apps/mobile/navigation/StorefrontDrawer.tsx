import { usePathname } from 'expo-router';
import { DrawerContentScrollView, DrawerItem, useDrawerStatus, type DrawerContentComponentProps } from 'expo-router/drawer';
import { useColorScheme } from 'react-native';
import { semantic } from '@acme/theme';
import { H2, Text, View } from '@acme/ui/tw';
import { APP_BUSINESS } from '@acme/app/business/app-profile';
import { NAV_REGISTRY, featureFlags } from '@acme/app/navigation/registry';
import { selectedEntryId, shellModel } from '@acme/app/navigation/shell-model';
import { useShellStore } from '@acme/app/navigation/shell-store';
import { useSelectStorefrontEntry } from '@acme/app/screens/shell/NativeShell';
import { useAdminMenuAccess } from '../admin/use-admin-menu-access';

const flags = featureFlags({ production: process.env.NODE_ENV === 'production' });

/** Only appearance and registry-driven destinations are customized.
 * Expo Router owns the actual drawer, accessibility modal, gestures and back.
 */
export function StorefrontDrawer({ navigation }: DrawerContentComponentProps) {
  const select = useSelectStorefrontEntry();
  const pathname = usePathname();
  const signedIn = useShellStore((s) => s.signedIn);
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const adminAllowed = useAdminMenuAccess(useDrawerStatus() === 'open');
  const adminEntry = NAV_REGISTRY.find((entry) => entry.id === 'admin-workspace');
  const model = shellModel({ app: 'mobile', flags, modules: APP_BUSINESS.modules, session: signedIn ? { roles: [] } : null });
  const sections = model.drawer;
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
        {adminAllowed && adminEntry ? (
          <DrawerItem
            label="Admin"
            accessibilityLabel="Open Atelier Admin"
            inactiveTintColor={semantic.text[scheme]}
            onPress={() => {
              navigation.closeDrawer();
              select(adminEntry);
            }}
          />
        ) : null}
      </View>
    </DrawerContentScrollView>
  );
}
