import type { NativeNavigationHost } from './native-nav.types';

/**
 * No platform host on this target. Android (W2a) and Apple (W2b) add
 * `NativeNavigation.android.tsx` and `NativeNavigation.ios.tsx`, which Metro
 * picks over this file. Expo Router still supplies the drawer without a rail host.
 */
export const nativeNavigation: NativeNavigationHost | null = null;
