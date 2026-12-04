/**
 * Android navigation host (W2a): the Compose `NavigationRail` and Material 3
 * `ModalNavigationDrawer` from the local `atelier-navigation` Expo module,
 * each inside an `@expo/ui` Compose `<Host>` (ADR 0004).
 *
 * Layout, given that the shell renders `Navigation` as the last child of the
 * row that fills the window:
 * - the rail Host is an in-flow column on the physical right, reaching the
 *   top, bottom and right edges; it insets its own items, so the shell gives
 *   it no safe-area padding;
 * - the drawer Host is laid absolutely over the row from the left edge to the
 *   rail's left edge, so neither the sheet nor its scrim covers the rail. It
 *   is mounted only while the drawer is open or animating closed: a closed
 *   full-window Compose view would still sit over the content.
 */
import { requireNativeView } from 'expo';
import { useLayoutEffect, useMemo } from 'react';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { useColorScheme } from 'react-native';
import { navChrome } from '@acme/theme';
import { useSafeInsets } from '@acme/ui';
import { Host } from '@acme/ui/native';
import { navCopy } from './copy';
import { nativeNavPalette, toNativeNavRecords, type NativeNavItemRecord, type NativeNavPalette } from './native-nav';
import { RAIL_SPACING, type NativeNavProps, type NativeNavigationHost } from './native-nav.types';

interface SafeArea {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
}

interface IdEvent {
  readonly nativeEvent: { readonly id: string };
}

interface RailViewProps {
  readonly items: readonly NativeNavItemRecord[];
  readonly selectedId: string | null;
  readonly showMenu: boolean;
  readonly menuOpen: boolean;
  readonly expanded: boolean;
  readonly menuLabel: string;
  readonly safeArea: SafeArea;
  readonly spacing: typeof RAIL_SPACING;
  readonly palette: NativeNavPalette;
  readonly onSelect: (event: IdEvent) => void;
  readonly onMenuPress: () => void;
}

interface DrawerViewProps {
  readonly sections: readonly { readonly id: string; readonly label: string; readonly items: readonly NativeNavItemRecord[] }[];
  readonly selectedId: string | null;
  readonly title: string;
  readonly menuOpen: boolean;
  readonly safeArea: SafeArea;
  readonly palette: NativeNavPalette;
  readonly onSelect: (event: IdEvent) => void;
  readonly onDrawerClose: () => void;
  readonly onDrawerHidden: () => void;
}

const RailView = requireNativeView<RailViewProps>('AtelierNavigation', 'RailView');
const DrawerView = requireNativeView<DrawerViewProps>('AtelierNavigation', 'DrawerView');

const dp = (token: string) => Number.parseFloat(token);
const RAIL_WIDTH = dp(navChrome.rail);
const EXPANDED_RAIL_WIDTH = dp(navChrome.railExpanded);

function AndroidNavigation({
  items, drawerSections, selectedId, badges, menuOpen, rail, menuInRail, expanded, hardwareWidth, onSelect, onMenuPress, onDrawerClose,
}: NativeNavProps) {
  const { top, bottom, left, right } = useSafeInsets();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const safeArea = useMemo(() => ({ top, bottom, left, right }), [top, bottom, left, right]);
  const palette = useMemo(() => nativeNavPalette(scheme), [scheme]);
  const railRecords = useMemo(() => toNativeNavRecords(items, badges, navCopy.badge), [items, badges]);
  const sectionRecords = useMemo(
    () => drawerSections.map((section) => ({ id: section.id, label: section.label, items: toNativeNavRecords(section.items, badges, navCopy.badge) })),
    [drawerSections, badges],
  );

  // True from the moment the drawer opens until Compose reports the close animation settled.
  const drawerLifecycle = useInstanceStore(() => ({ shown: menuOpen }));
  const drawerShown = useStore(drawerLifecycle, (state) => state.shown);
  useLayoutEffect(() => {
    if (menuOpen) drawerLifecycle.setState({ shown: true });
  }, [drawerLifecycle, menuOpen]);

  const railWidth = rail ? hardwareWidth || (expanded ? EXPANDED_RAIL_WIDTH : RAIL_WIDTH) + right : 0;
  const select = ({ nativeEvent }: IdEvent) => onSelect(nativeEvent.id as Parameters<typeof onSelect>[0]);

  return (
    <>
      {rail ? (
        <Host colorScheme={scheme} style={{ width: railWidth, alignSelf: 'stretch' }}>
          <RailView
            items={railRecords}
            selectedId={selectedId}
            showMenu={menuInRail}
            menuOpen={menuOpen}
            expanded={expanded}
            menuLabel={navCopy.menu}
            safeArea={safeArea}
            spacing={RAIL_SPACING}
            palette={palette}
            onSelect={select}
            onMenuPress={onMenuPress}
          />
        </Host>
      ) : null}
      {menuOpen || drawerShown ? (
        <Host colorScheme={scheme} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: railWidth }}>
          <DrawerView
            sections={sectionRecords}
            selectedId={selectedId}
            title={navCopy.drawerTitle}
            menuOpen={menuOpen}
            safeArea={safeArea}
            palette={palette}
            onSelect={select}
            onDrawerClose={onDrawerClose}
            onDrawerHidden={() => drawerLifecycle.setState({ shown: false })}
          />
        </Host>
      ) : null}
    </>
  );
}

export const nativeNavigation: NativeNavigationHost = { Navigation: AndroidNavigation };
