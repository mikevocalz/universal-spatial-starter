'use client';

import { useEffect, type ReactNode } from 'react';
import { I18nManager } from 'react-native';
import { usePathname, useRouter } from 'solito/navigation';
import { useAdaptiveNavigationPlacement } from '@acme/ui';
import { View } from '@acme/ui/tw';
import { ConsentSlot } from '../consent/ConsentSlot';
import { nativeNavigation } from '../../navigation/NativeNavigation';
import { entryPath, featureFlags, type NavContext, type NavEntryId } from '../../navigation/registry';
import { nativeNavModel, selectedEntryId, shellModel, shellSurfaces } from '../../navigation/shell-model';
import { useShellStore } from '../../navigation/shell-store';
import { SessionEffects } from '../../account/session-effects';
import { useBagCount } from '../../storefront/bag-count';

const NAV_CONTEXT: NavContext = {
  app: 'mobile',
  flags: featureFlags({ production: process.env.NODE_ENV === 'production' }),
  session: null,
};

/** The registry, filtered for this build; read by the tabs layout, the header and the host. */
export const NATIVE_SHELL_MODEL = shellModel(NAV_CONTEXT);
const HOST_MODEL = nativeNavModel(NATIVE_SHELL_MODEL);
const SELECTABLE = [...NATIVE_SHELL_MODEL.rail, ...NATIVE_SHELL_MODEL.actions, ...NATIVE_SHELL_MODEL.drawer.flatMap((section) => section.entries)];

/**
 * Which surfaces show right now, from the placement policy (PR #19, kept)
 * and whether a platform host is installed. `rail` is true only with a host;
 * the tabs layout hides NativeTabs' bar exactly then.
 */
export function useNativeShellSurfaces() {
  const placement = useAdaptiveNavigationPlacement();
  const surfaces = shellSurfaces({
    placement,
    platform: 'native',
    hasNativeHost: nativeNavigation !== null,
    hasDrawerEntries: NATIVE_SHELL_MODEL.drawer.length > 0,
  });
  return { placement, surfaces };
}

/**
 * The native shell around the root stack. The navigator inside never
 * remounts when the window folds, rotates or resizes: the rail and the tab bar
 * are shown or hidden around it, so the selected tab, each tab's stack and
 * their scroll positions stay. The host, when installed, sits on the physical
 * right edge (the outer row is LTR; content keeps the locale's direction) and
 * draws the left drawer.
 */
export function NativeShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const { placement, surfaces } = useNativeShellSurfaces();
  const menuOpen = useShellStore((s) => s.menuOpen);
  const setMenuOpen = useShellStore((s) => s.setMenuOpen);
  const bagCount = useBagCount();
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname, setMenuOpen]);

  const Host = nativeNavigation?.Navigation;
  const onSelect = (id: NavEntryId) => {
    setMenuOpen(false);
    router.push(entryPath(id));
  };

  return (
    <View style={{ direction: 'ltr' }} className="min-h-0 flex-1 flex-row bg-bg">
      <SessionEffects />
      <View style={{ direction: I18nManager.isRTL ? 'rtl' : 'ltr' }} className="min-h-0 min-w-0 flex-1">
        <View className="min-h-0 flex-1">{children}</View>
        {/* Docked under the navigator (and its tab bar), so it covers nothing. */}
        <ConsentSlot hidden={pathname === entryPath('account-privacy')} />
      </View>
      {Host ? (
        <Host
          items={HOST_MODEL.items}
          drawerSections={HOST_MODEL.drawerSections}
          selectedId={selectedEntryId(pathname, SELECTABLE)}
          badges={{ bag: bagCount }}
          menuOpen={menuOpen}
          rail={surfaces.rail}
          menuInRail={surfaces.menu === 'rail'}
          expanded={placement.expanded}
          hardwareWidth={placement.hardwareWidth}
          onSelect={onSelect}
          onMenuPress={() => setMenuOpen(true)}
          onDrawerClose={() => setMenuOpen(false)}
        />
      ) : null}
    </View>
  );
}
