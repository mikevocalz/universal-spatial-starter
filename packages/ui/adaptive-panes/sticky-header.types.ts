// Shared shape for the useStickyHeader platform forks.
// SOT: ./use-sticky-header.native.ts (Kinetrell) · ./use-sticky-header.web.ts (static)
// SOT-KEYWORDS: sticky header types scroll handler motion layout
import type { NativeMotionHandle, useScrollRetract } from 'kinetrell/native';

/**
 * What a pane header consumes. On web both animated members are undefined and
 * the header simply stays put — `PaneListHeader` only reads `motion` +
 * `onHeaderLayout`, so both forks satisfy it.
 */
export interface StickyHeader {
  /** Attach to the scroll view's `onScroll` (needs `scrollEventThrottle={16}`). Undefined on web. */
  scrollHandler: ReturnType<typeof useScrollRetract> | undefined;
  /** The header's retract motion (target `header`). Undefined on web (static header). */
  motion: NativeMotionHandle | undefined;
  /** Call from the header's `onLayout` once its height is known. */
  onHeaderLayout: (height: number) => void;
}
