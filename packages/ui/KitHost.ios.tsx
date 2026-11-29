'use client';
import { Host } from '@expo/ui';
import { swiftUIColors } from '@acme/theme';
import type { KitHostProps } from './KitHost.tsx';
import { useSwiftUIColors } from './use-swiftui-colors.ios';

/**
 * Apple: the Host with `seedColor` set to `swiftUIColors(scheme).tint`
 * (packages/theme/native-roles.ts), so Toggle tracks, Slider fills, Picker
 * selections and borderless buttons draw in the ATELIER accent instead of
 * system blue. The scheme is the app's (the system's), and `colorScheme` is
 * set to it so the SwiftUI subtree and its tint never disagree. A caller that
 * forces `colorScheme` gets the tint for that scheme; a caller's own
 * `seedColor` wins outright.
 */
export function KitHost({ colorScheme, seedColor, ...props }: KitHostProps) {
  const app = useSwiftUIColors();
  const scheme = colorScheme === 'light' || colorScheme === 'dark' ? colorScheme : app.scheme;
  const tint = scheme === app.scheme ? app.colors.tint : swiftUIColors(scheme).tint;
  return <Host {...props} colorScheme={scheme} seedColor={seedColor ?? tint} />;
}
