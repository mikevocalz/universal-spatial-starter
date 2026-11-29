'use client';
/**
 * Mount on open, play forward; on close, reverse and unmount when the reverse
 * finishes. Under reduced motion the provider has settled the timeline at its
 * end, so opening shows the end state and closing unmounts at once.
 *
 * `animateFirstOpen: false` is for content that is already open in the server
 * HTML (an expanded panel): it starts at its end state instead of animating
 * on page load.
 */
import { useCallback, useEffect, useRef } from 'react';
import { useBrowserReducedMotion } from 'kinetrell/web/react';
import { useInstanceStore, useStore } from '../use-instance-store';
import type { WebTimeline } from './in-view.web.ts';

export function usePresence(open: boolean, { animateFirstOpen = true } = {}) {
  const store = useInstanceStore(() => ({ mounted: open, animate: animateFirstOpen || !open }));
  const mounted = useStore(store, (s) => s.mounted);
  const timeline = useRef<WebTimeline>(null);
  const reduced = useBrowserReducedMotion('system');

  useEffect(() => {
    const { mounted: isMounted } = store.getState();
    if (open) {
      if (!isMounted) store.setState({ mounted: true, animate: true });
      else timeline.current?.play();
      return;
    }
    if (!isMounted) return;
    const tl = timeline.current;
    // A timeline still at its start (closed in the same tick it opened) has
    // nothing to reverse and would never fire onReverseComplete.
    if (!tl || reduced || tl.progress() === 0) {
      store.setState({ mounted: false });
      return;
    }
    tl.eventCallback('onReverseComplete', () => store.setState({ mounted: false }));
    tl.reverse();
  }, [open, reduced, store]);

  const onTimeline = useCallback(
    (tl: WebTimeline) => {
      timeline.current = tl;
      if (tl && !store.getState().animate) tl.progress(1);
    },
    [store],
  );

  return { mounted, onTimeline };
}
