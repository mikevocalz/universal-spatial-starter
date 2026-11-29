import type { TabBarProps } from './TabBar.web';

export type { TabBarProps, TabBarTab, TabIconState } from './TabBar.web';

/**
 * The kit TabBar is web-only. On iOS and Android the app's tabs are
 * NativeTabs from expo-router (apps/mobile/app/(tabs)/_layout.tsx), the
 * platform tab bar. This stub keeps the drawn bar out of native bundles and
 * fails loudly if a native screen renders it.
 */
export function TabBar(_props: TabBarProps): never {
  throw new Error(
    '@acme/ui TabBar is web-only. On iOS and Android use NativeTabs from expo-router/native-tabs (see apps/mobile/app/(tabs)/_layout.tsx).',
  );
}
