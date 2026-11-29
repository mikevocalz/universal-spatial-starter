import type { NativeNavigationHost } from './native-nav.types';

/**
 * No platform host on this target. Android (W2a) and Apple (W2b) add
 * `NativeNavigation.android.tsx` and `NativeNavigation.ios.tsx`, which Metro
 * picks over this file; web has its own rail and drawer.
 */
export const nativeNavigation: NativeNavigationHost | null = null;
