/**
 * Android rail host: the Compose `NavigationRail` from the local
 * `atelier-navigation` Expo module, inside an `@expo/ui` Compose `<Host>`.
 * The shell renders it as the last child of a row, on the physical right.
 * It draws under the system bars and insets its own items, so the shell
 * gives it no safe-area padding.
 */
import { requireNativeView } from 'expo';
import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { navChrome } from '@acme/theme';
import { useSafeInsets } from '@acme/ui';
import { Host } from '@acme/ui/native';
import { navCopy } from './copy';
import { nativeNavPalette, toNativeNavRecords, type NativeNavItemRecord, type NativeNavPalette } from './native-nav';
import type { NativeRailProps } from './native-nav.types';

interface RailViewProps {
  readonly items: readonly NativeNavItemRecord[];
  readonly actions: readonly NativeNavItemRecord[];
  readonly selectedId: string | null;
  readonly showMenu: boolean;
  readonly menuOpen: boolean;
  readonly expanded: boolean;
  readonly menuLabel: string;
  readonly safeArea: { readonly top: number; readonly bottom: number; readonly left: number; readonly right: number };
  readonly spacing: { readonly top: number; readonly menuBottom: number; readonly menuGap: number };
  readonly palette: NativeNavPalette;
  readonly onSelect: (event: { nativeEvent: { id: string } }) => void;
  readonly onMenuPress: () => void;
}

const RailView = requireNativeView<RailViewProps>('AtelierNavigation', 'RailView');

const dp = (token: string) => Number.parseFloat(token);
const SPACING = { top: dp(navChrome.railTop), menuBottom: dp(navChrome.railMenuBottom), menuGap: dp(navChrome.railMenuGap) };

export function NativeRail({
  items, actions, selectedId, badges, showMenu, menuOpen, expanded, menuLabel, onSelect, onMenuPress,
}: NativeRailProps) {
  const { top, bottom, left, right } = useSafeInsets();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const itemRecords = useMemo(() => toNativeNavRecords(items, badges, navCopy.badge), [items, badges]);
  const actionRecords = useMemo(() => toNativeNavRecords(actions, badges, navCopy.badge), [actions, badges]);
  const safeArea = useMemo(() => ({ top, bottom, left, right }), [top, bottom, left, right]);
  const palette = useMemo(() => nativeNavPalette(scheme), [scheme]);
  const width = dp(expanded ? navChrome.railExpanded : navChrome.rail) + right;
  return (
    <Host colorScheme={scheme} style={{ width, alignSelf: 'stretch' }}>
      <RailView
        items={itemRecords}
        actions={actionRecords}
        selectedId={selectedId}
        showMenu={showMenu}
        menuOpen={menuOpen}
        expanded={expanded}
        menuLabel={menuLabel}
        safeArea={safeArea}
        spacing={SPACING}
        palette={palette}
        onSelect={({ nativeEvent }) => onSelect(nativeEvent.id)}
        onMenuPress={onMenuPress}
      />
    </Host>
  );
}
