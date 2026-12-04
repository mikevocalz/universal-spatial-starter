'use client';

import type { ReactNode } from 'react';
import { I18nManager } from 'react-native';
import { useNavigation, useNavigationContainerRef, usePathname, useRouter, type Href } from 'expo-router';
import { useDrawerStatus } from 'expo-router/drawer';
import { useAdaptiveNavigationPlacement, useSafeInsets } from '@acme/ui';
import { KitIconButton } from '@acme/ui/KitIconButton';
import { Menu, X } from '@acme/ui/icons';
import { navigationCopy } from '../../copy/navigation';
import { View } from '@acme/ui/tw';
import { ConsentSlot } from '../consent/ConsentSlot';
import { nativeNavigation } from '../../navigation/NativeNavigation';
import { entryPath, featureFlags, type NavContext, type NavEntry } from '../../navigation/registry';
import { nativeNavModel, navigationBadges, selectedEntryId, shellModel, shellSurfaces } from '../../navigation/shell-model';
import { useShellStore } from '../../navigation/shell-store';
import { SessionEffects } from '../../account/session-effects';
import { railSelection } from '../../navigation/rail-selection';
import { useBagCount } from '../../storefront/bag';

const NAV_CONTEXT: NavContext = {
  app: 'mobile',
  flags: featureFlags({ production: process.env.NODE_ENV === 'production' }),
  session: null,
};

/** The registry, filtered for this build; read by the tabs layout, the header and the host. */
export const NATIVE_SHELL_MODEL = shellModel(NAV_CONTEXT);
const SIGNED_IN_MODEL = shellModel({ ...NAV_CONTEXT, session: { roles: [] } });
function hostData(model: typeof NATIVE_SHELL_MODEL) {
  return {
    host: nativeNavModel(model),
    entries: [...model.rail, ...model.actions, ...model.drawer.flatMap((section) => section.entries)],
  };
}
const PUBLIC_HOST = hostData(NATIVE_SHELL_MODEL);
const SIGNED_IN_HOST = hostData(SIGNED_IN_MODEL);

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
 * right edge (the outer row is LTR; content keeps the locale's direction).
 * Expo Router owns the left drawer and its open/close state.
 */
export function NativeShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const { placement, surfaces } = useNativeShellSurfaces();
  const signedIn = useShellStore((s) => s.signedIn);
  const { host, entries } = signedIn ? SIGNED_IN_HOST : PUBLIC_HOST;
  const drawer = useNavigation<{ openDrawer(): void; closeDrawer(): void; toggleDrawer(): void }>();
  const menuOpen = useDrawerStatus() === 'open';
  const bagCount = useBagCount();

  const Host = nativeNavigation?.Navigation;
  const select = useSelectStorefrontEntry();
  const spatial = placement.kind === 'spatial-menu-rail';
  const insets = useSafeInsets();
  const onSelect = (id: string) => {
    const entry = entries.find(candidate => candidate.id === id);
    if (entry) { drawer.closeDrawer(); select(entry); }
  };

  return (
    <View style={{ direction: 'ltr' }} className="min-h-0 flex-1 flex-row bg-bg">
      <SessionEffects />
      {spatial ? (
        <View style={{ width: 56 + insets.left, paddingLeft: insets.left + 6, paddingRight: 6, paddingTop: insets.top, paddingBottom: insets.bottom }} className="shrink-0 items-center justify-center border-r border-border bg-surface-raised">
          <KitIconButton variant="ghost" aria-label={menuOpen ? navigationCopy.closeMenu : navigationCopy.openMenu}
            icon={menuOpen ? <X size={22} className="text-text" /> : <Menu size={22} className="text-text" />}
            onPress={() => drawer.toggleDrawer()} />
        </View>
      ) : null}
      <View style={{ direction: I18nManager.isRTL ? 'rtl' : 'ltr' }} className="min-h-0 min-w-0 flex-1">
        <View className="min-h-0 flex-1">{children}</View>
        {/* Docked under the navigator (and its tab bar), so it covers nothing. */}
        <ConsentSlot hidden={pathname === entryPath('account-privacy')} />
      </View>
      {!spatial && Host ? (
        <Host
          items={host.items}
          selectedId={selectedEntryId(pathname, entries)}
          badges={navigationBadges(entries, { bagCount })}
          menuOpen={menuOpen}
          rail={surfaces.rail}
          menuInRail={surfaces.menu === 'rail'}
          expanded={placement.expanded}
          hardwareWidth={placement.hardwareWidth}
          onSelect={onSelect}
          onMenuPress={() => drawer.toggleDrawer()}
        />
      ) : null}
    </View>
  );
}

/** Shared destination selection preserves the existing tab stacks, including
 * when a headset exposes the five destinations through its menu. */
export function useSelectStorefrontEntry() {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const navigation = useNavigationContainerRef();
  return (entry: NavEntry) => {
    if (NATIVE_SHELL_MODEL.tabs.some(tab => tab.id === entry.id)) {
      const tree = navigation.getRootState();
      const actions = tree && railSelection(tree, entry.path.slice(1));
      if (actions) {
        for (const action of actions) navigation.dispatch(action);
        return;
      }
      if (pathname !== entry.path) router.dismissTo(entry.path as Href);
      return;
    }
    if (pathname !== entry.path) router.navigate(entry.path as Href);
  };
}
