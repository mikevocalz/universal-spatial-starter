/** Android right-side Material 3 rail only. Expo Router owns the drawer. */
import { requireNativeView } from 'expo';
import { useMemo } from 'react';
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

const RailView = requireNativeView<RailViewProps>('AtelierNavigation', 'RailView');

const dp = (token: string) => Number.parseFloat(token);
const RAIL_WIDTH = dp(navChrome.rail);
const EXPANDED_RAIL_WIDTH = dp(navChrome.railExpanded);

function AndroidNavigation({
  items, selectedId, badges, menuOpen, rail, menuInRail, expanded, hardwareWidth, onSelect, onMenuPress,
}: NativeNavProps) {
  const { top, bottom, left, right } = useSafeInsets();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const safeArea = useMemo(() => ({ top, bottom, left, right }), [top, bottom, left, right]);
  const palette = useMemo(() => nativeNavPalette(scheme), [scheme]);
  const railRecords = useMemo(() => toNativeNavRecords(items, badges, navCopy.badge), [items, badges]);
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
    </>
  );
}

export const nativeNavigation: NativeNavigationHost = { Navigation: AndroidNavigation };
