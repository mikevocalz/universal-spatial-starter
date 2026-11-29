import { useWindowDimensions } from 'react-native';
import { navChrome } from '@acme/theme';
import { useSafeInsets } from '@acme/ui';
import { View } from '@acme/ui/tw';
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
 * The drawer hangs off the column's left edge and spans the rest of the
 * window, so it opens from the left over the content and never over the rail.
 */
function Navigation(props: NativeNavProps) {
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeInsets();
  const railWidth = props.rail
    ? props.hardwareWidth || (props.expanded ? EXPANDED_RAIL_WIDTH : RAIL_WIDTH) + insets.right
    : 0;
  return (
    <View style={{ width: railWidth, direction: 'ltr' }} className="relative h-full shrink-0">
      <NativeRail {...props} style={{ flex: 1 }} />
      <NativeDrawer {...props} style={{ position: 'absolute', top: 0, bottom: 0, right: '100%', width: Math.max(windowWidth - railWidth, 0) }} />
    </View>
  );
}

export const nativeNavigation: NativeNavigationHost = { Navigation };
