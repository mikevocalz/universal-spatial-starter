'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { compileMotion } from 'kinetrell/core';
import { GsapMotionProvider, Motion, useBrowserReducedMotion } from 'kinetrell/web/react';
import { useStore } from '../use-instance-store';
import type { Rect } from './geometry.ts';
import { bagTravelMotion, compiledBagBump } from './grammar.ts';
import type { WebTimeline } from './in-view.web.ts';
import { motionRecipes, motionRecipesStore, type Flight } from './store.ts';
import type { AddToBagOriginProps, BagCountAnchorProps } from './BagTravel.types.ts';

const rectOf = (node: Element | null): Rect | null => {
  if (!node) return null;
  const r = node.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
};

export function AddToBagOrigin({ id, className, children }: AddToBagOriginProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => motionRecipes.registerBagOrigin(id, async () => rectOf(ref.current)), [id]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/** Wrap the bag count. It reports where it is and bumps on every landing. */
export function BagCountAnchor({ className, children }: BagCountAnchorProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const timeline = useRef<WebTimeline>(null);
  const reduced = useBrowserReducedMotion('system');
  const landings = useStore(motionRecipesStore, (s) => s.landings);
  const seen = useRef(landings);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const report = () => motionRecipes.setBagAnchor(rectOf(node));
    report();
    const observer = new ResizeObserver(report);
    observer.observe(node);
    window.addEventListener('resize', report);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', report);
      motionRecipes.setBagAnchor(null);
    };
  }, []);

  useEffect(() => {
    if (landings === seen.current) return;
    seen.current = landings;
    if (!reduced) timeline.current?.restart();
  }, [landings, reduced]);

  const onTimeline = useCallback((tl: WebTimeline) => {
    timeline.current = tl;
  }, []);

  return (
    <div ref={ref} className={className}>
      <GsapMotionProvider motion={compiledBagBump} autoplay={false} reducedMotion="system" onTimeline={onTimeline}>
        <Motion.div target="count">{children}</Motion.div>
      </GsapMotionProvider>
    </div>
  );
}

function FlightToken({ flight }: { flight: Flight }) {
  const motion = useMemo(() => compileMotion(bagTravelMotion(flight.from, flight.to)), [flight]);
  const reduced = useBrowserReducedMotion('system');
  const onTimeline = useCallback(
    (tl: WebTimeline) => {
      if (!tl) return;
      const land = () => motionRecipes.land(flight.id);
      if (reduced) queueMicrotask(land);
      else tl.eventCallback('onComplete', land);
    },
    [flight.id, reduced],
  );
  return (
    <GsapMotionProvider motion={motion} reducedMotion="system" onTimeline={onTimeline}>
      <Motion.div target="token" className="absolute left-0 top-0">
        <div className="absolute -left-2 -top-2 size-4 rounded-full bg-accent" />
      </Motion.div>
    </GsapMotionProvider>
  );
}

/** Mount once at the app root. Fixed to the viewport: flight coordinates are viewport coordinates. */
export function BagTravelLayer() {
  const flights = useStore(motionRecipesStore, (s) => s.flights);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-(--z-toast)">
      {flights.map((flight) => (
        <FlightToken key={flight.id} flight={flight} />
      ))}
    </div>
  );
}
