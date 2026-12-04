import { Platform } from 'react-native';
import { Stack, useNavigation, useRouter, type Href } from 'expo-router';
import { navigationCopy } from '@acme/app/copy/navigation';
import { isNavSymbolName } from '@acme/app/navigation/nav-symbols';
import { featureFlags, nativeToolbarActions, type NativeToolbarScreen } from '@acme/app/navigation/registry';
import { APP_BUSINESS } from '@acme/app/business/app-profile';
import { useShellStore } from '@acme/app/navigation/shell-store';
import { useNativeShellSurfaces } from '@acme/app/screens/shell/NativeShell';
import { materialToolbarSource } from './material-symbols';
import { CHECKED_NAV_SYMBOLS } from './symbols';

const FLAGS = featureFlags({ production: process.env.NODE_ENV === 'production' });
const MENU = CHECKED_NAV_SYMBOLS.Menu;

type ToolbarIcon = (typeof CHECKED_NAV_SYMBOLS)[keyof typeof CHECKED_NAV_SYMBOLS];

function toolbarIcon(symbol: ToolbarIcon) {
  return Platform.OS === 'android' ? materialToolbarSource(symbol.md) : symbol.sf;
}

/** iOS uses SF Symbols; Android's native Compose toolbar uses image sources. */
function ContextActions({ screen }: { screen: NativeToolbarScreen }) {
  const router = useRouter();
  const signedIn = useShellStore((state) => state.signedIn);
  const actions = nativeToolbarActions(screen, {
    flags: FLAGS,
    session: signedIn ? { roles: [] } : null,
    modules: APP_BUSINESS.modules,
  }).map((entry) => {
    if (!isNavSymbolName(entry.icon)) throw new Error(`${entry.id}: icon ${entry.icon} has no platform symbol`);
    return { entry, symbol: CHECKED_NAV_SYMBOLS[entry.icon] };
  });
  if (actions.length === 0) return null;

  return (
    <Stack.Toolbar placement="right">
      {actions.map(({ entry, symbol }) => (
        <Stack.Toolbar.Button
          key={entry.id}
          icon={toolbarIcon(symbol)}
          accessibilityLabel={entry.label}
          onPress={() => router.push(entry.path as Href)}
        >
          {entry.label}
        </Stack.Toolbar.Button>
      ))}
    </Stack.Toolbar>
  );
}

/**
 * Native header for tab roots. There is exactly one drawer trigger: the
 * native rail host owns it when requested by policy; otherwise the stack
 * header hosts it. Expo Router inspects each toolbar's direct children.
 */
export function ShellHeader({ screen }: { screen?: NativeToolbarScreen } = {}) {
  const { surfaces } = useNativeShellSurfaces();
  const drawer = useNavigation<{ openDrawer(): void }>('/(storefront)');
  return (
    <>
      {surfaces.menu === 'header' ? (
        <Stack.Toolbar placement="left">
          <Stack.Toolbar.Button
            icon={toolbarIcon(MENU)}
            accessibilityLabel={navigationCopy.openMenu}
            onPress={() => drawer.openDrawer()}
          >
            {navigationCopy.openMenu}
          </Stack.Toolbar.Button>
        </Stack.Toolbar>
      ) : null}
      {screen ? <ContextActions screen={screen} /> : null}
    </>
  );
}
