import { Platform, useColorScheme } from 'react-native';
import { Stack, useRouter, type Href } from 'expo-router';
import { navigationCopy } from '@acme/app/copy/navigation';
import { isNavSymbolName } from '@acme/app/navigation/nav-symbols';
import { useShellStore } from '@acme/app/navigation/shell-store';
import { NATIVE_SHELL_MODEL, useNativeShellSurfaces } from '@acme/app/screens/shell/NativeShell';
import { useBagCount } from '@acme/app/storefront/bag-count';
import { semantic } from '@acme/theme';
import { useMaterialSymbolSources } from './material-symbols';
import { CHECKED_NAV_SYMBOLS } from './symbols';

const ACTIONS = NATIVE_SHELL_MODEL.actions.map((entry) => {
  if (!isNavSymbolName(entry.icon)) throw new Error(`${entry.id}: icon ${entry.icon} has no platform symbol`);
  return { entry, symbol: CHECKED_NAV_SYMBOLS[entry.icon] };
});
const MENU = CHECKED_NAV_SYMBOLS.Menu;
const MATERIAL = [MENU.md, ...ACTIONS.map((action) => action.symbol.md)];

function bagLabel(count: number) {
  return count === 0 ? navigationCopy.bagEmpty : count === 1 ? navigationCopy.bagOne : navigationCopy.bagMany(count);
}

/**
 * Header items for a tab root: the menu button on the leading side when the
 * placement puts it in the header, and the store actions on the trailing
 * side, as native toolbar items (`Stack.Toolbar`,
 * expo-router/build/layouts/stack-utils/toolbar/StackToolbarClient.js). The
 * toolbar reads its direct children, so the buttons are written out here
 * rather than wrapped in components.
 */
export function ShellHeader() {
  const router = useRouter();
  const { surfaces } = useNativeShellSurfaces();
  const setMenuOpen = useShellStore((s) => s.setMenuOpen);
  const bagCount = useBagCount();
  const tint = semantic.text[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const [menuImage, ...actionImages] = useMaterialSymbolSources(MATERIAL, tint);
  const android = Platform.OS === 'android';
  return (
    <>
      {surfaces.menu === 'header' ? (
        <Stack.Toolbar placement="left">
          <Stack.Toolbar.Button icon={android ? menuImage : MENU.sf} accessibilityLabel={navigationCopy.openMenu} onPress={() => setMenuOpen(true)} />
        </Stack.Toolbar>
      ) : null}
      <Stack.Toolbar placement="right">
        {ACTIONS.map(({ entry, symbol }, i) => {
          const isBag = entry.id === 'bag';
          return (
            <Stack.Toolbar.Button
              key={entry.id}
              icon={android ? actionImages[i] : symbol.sf}
              accessibilityLabel={isBag ? bagLabel(bagCount) : entry.label}
              onPress={() => router.push(entry.path as Href)}
            >
              {isBag && bagCount > 0 ? <Stack.Toolbar.Badge>{String(bagCount)}</Stack.Toolbar.Badge> : null}
            </Stack.Toolbar.Button>
          );
        })}
      </Stack.Toolbar>
    </>
  );
}
