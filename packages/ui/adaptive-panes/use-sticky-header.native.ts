'use client';
// PLATFORM FORK — native: the UI-thread auto-hiding header. Web's fork is a
// static header — see use-sticky-header.web.ts for the trade.
// SOT: ../motion-recipes/kit-grammar.ts (stickyHeaderMotion) · ./README.md
// SOT-KEYWORDS: sticky header native kinetrell scroll retract fork
import { useCallback } from 'react';
import { useMotion, useScrollRetract } from 'kinetrell/native';
import { stickyHeaderMotion, stickyHeaderSettle } from '../motion-recipes/kit-grammar.ts';
import { useInstanceStore, useStore } from '../use-instance-store';
import type { StickyHeader } from './sticky-header.types';

export type { StickyHeader };

/**
 * An auto-hiding header driven entirely on the UI thread.
 *
 * The header is stickyHeaderMotion (slide up by its own height, fade); the
 * scroll moves its playhead through Kinetrell's useScrollRetract, by the
 * scroll DELTA rather than the absolute offset, so the header starts coming
 * back the moment the finger reverses. When the drag or the momentum ends it
 * settles fully shown or fully hidden, and always shown near the top.
 */
export function useStickyHeader(): StickyHeader {
  // Scroll-linked, so under reduced motion it rests on its first frame (shown), as the scroll hero does.
  const motion = useMotion(stickyHeaderMotion, { reducedMotion: 'system', reducedMotionBehavior: 'pause' });
  const layout = useInstanceStore(() => ({ height: 0 }));
  const height = useStore(layout, (state) => state.height);
  const scrollHandler = useScrollRetract(motion, {
    distance: height,
    settleDurationMs: stickyHeaderSettle.durationMs,
    settleEase: stickyHeaderSettle.ease,
  });

  const onHeaderLayout = useCallback((next: number) => layout.setState({ height: next }), [layout]);

  return { scrollHandler, motion, onHeaderLayout };
}
