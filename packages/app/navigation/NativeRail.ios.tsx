import { requireNativeView } from 'expo';
import { Host } from '@acme/ui/native';
import type { ComponentType } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import type { NativeNavProps } from './native-nav.types';
import { railNativeProps } from './native-nav-records';

type RailViewProps = ReturnType<typeof railNativeProps>;

/** `RailView` in apps/mobile/modules/native-navigation/ios/Rail/RailView.swift. */
const RailView: ComponentType<RailViewProps> = requireNativeView('NativeNavigation', 'RailView');

/**
 * The SwiftUI trailing rail. Fills the column the host gives it; the native
 * view applies RAIL_SPACING inside the safe area and steps clear of folds and
 * camera regions. Renders nothing when the shell shows tabs instead (`rail`).
 * `tint` colours the selected item (`nativeNavTint` in native-nav.ts).
 */
export function NativeRail({ style, tint, ...props }: NativeNavProps & { readonly style?: StyleProp<ViewStyle>; readonly tint: string }) {
  if (!props.rail) return null;
  return (
    <Host style={style}>
      <RailView {...railNativeProps(props, tint)} />
    </Host>
  );
}
