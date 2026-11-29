import { requireNativeView } from 'expo';
import type { ComponentType } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import type { NativeNavProps } from './native-nav.types';
import { railNativeProps } from './native-nav-records';

type RailViewProps = ReturnType<typeof railNativeProps> & { readonly style?: StyleProp<ViewStyle> };

/** `RailView` in apps/mobile/modules/native-navigation/ios/Rail/RailView.swift. */
const RailView: ComponentType<RailViewProps> = requireNativeView('NativeNavigation', 'RailView');

/**
 * The SwiftUI trailing rail. Fills the column the host gives it; the native
 * view applies RAIL_SPACING inside the safe area and steps clear of folds and
 * camera regions. Renders nothing when the shell shows tabs instead (`rail`).
 */
export function NativeRail({ style, ...props }: NativeNavProps & { readonly style?: StyleProp<ViewStyle> }) {
  if (!props.rail) return null;
  return <RailView {...railNativeProps(props)} style={style} />;
}
