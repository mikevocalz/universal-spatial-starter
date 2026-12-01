import { useColorScheme } from 'react-native';
import { navChrome } from '@acme/theme';
import { useSafeInsets } from '@acme/ui';
import { nativeNavTint } from './native-nav';
import type { NativeNavigationHost, NativeNavProps } from './native-nav.types';
import { NativeDrawer } from './NativeDrawer.ios';
import { NativeRail } from './NativeRail.ios';

const RAIL_WIDTH = Number.parseFloat(navChrome.rail);
const EXPANDED_RAIL_WIDTH = Number.parseFloat(navChrome.railExpanded);

/**
 * The Apple host. The shell places it as the right-hand column of its row; it
 * is the rail when `rail` is set and zero wide otherwise. On an iPhone Duo the
 * rail is the hardware column (`hardwareWidth`), so the trailing inset is not
 * added again; elsewhere the rail grows by the trailing inset and the SwiftUI
 * view pads it once (RailColumn.swift).
 *
 * The drawer is a sibling overlay over the content column only, so the drawer
 * can receive touches across that column without covering the rail.
 *
 * Both take the ATELIER tint for the scheme on screen, so the selected item
 * matches the kit controls (KitHost.ios.tsx) instead of the system accent.
 */
function Navigation(props: NativeNavProps) {
  const insets = useSafeInsets();
  const tint = nativeNavTint(useColorScheme() === 'dark' ? 'dark' : 'light');
  const railWidth = props.rail
    ? props.hardwareWidth || (props.expanded ? EXPANDED_RAIL_WIDTH : RAIL_WIDTH) + insets.right
    : 0;
  return (
    <>
      <NativeRail {...props} tint={tint} style={{ width: railWidth, alignSelf: 'stretch', flexShrink: 0 }} />
      <NativeDrawer {...props} tint={tint} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: railWidth, zIndex: 1 }} />
    </>
  );
}

export const nativeNavigation: NativeNavigationHost = { Navigation };
