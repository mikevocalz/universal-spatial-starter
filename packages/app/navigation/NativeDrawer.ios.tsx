import { requireNativeView } from 'expo';
import type { ComponentType } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import type { NativeNavProps } from './native-nav.types';
import { drawerNativeProps } from './native-nav-records';

type DrawerViewProps = ReturnType<typeof drawerNativeProps> & {
  readonly style?: StyleProp<ViewStyle>;
  readonly pointerEvents?: 'auto' | 'none';
};

/** `DrawerView` in apps/mobile/modules/native-navigation/ios/Drawer/DrawerView.swift. */
const DrawerView: ComponentType<DrawerViewProps> = requireNativeView('NativeNavigation', 'DrawerView');

/**
 * The SwiftUI leading drawer. Give it the content column's frame, never the
 * rail's: the panel slides in from the left edge of that frame, so the rail
 * stays where it is and uncovered. While closed it takes no touches. `tint`
 * colours the selected row (`nativeNavTint` in native-nav.ts).
 */
export function NativeDrawer({ style, tint, ...props }: NativeNavProps & { readonly style?: StyleProp<ViewStyle>; readonly tint: string }) {
  return <DrawerView {...drawerNativeProps(props, tint)} pointerEvents={props.menuOpen ? 'auto' : 'none'} style={style} />;
}
