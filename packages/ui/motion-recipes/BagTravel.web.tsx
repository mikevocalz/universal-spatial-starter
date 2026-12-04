'use client';
import { View as DomView } from '../html/elements.web';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { compileMotion } from 'kinetrell/core';
import { GsapMotionProvider, Motion, useBrowserReducedMotion } from 'kinetrell/web/react';
import { useStore } from '../use-instance-store';
import type { Rect } from './geometry.ts';
import { bagTravelMotion, compiledBagBump } from './grammar.ts';
import type { WebTimeline } from './in-view.web.ts';
import { motionRecipes, motionRecipesStore, type Flight } from './store.ts';
import type { AddToBagOriginProps, BagCountAnchorProps } from './BagTravel.types.ts';
import { STATUS_DOT_SHAPE } from '../StatusDot';

const rectOf = (node: Element | null): Rect | null => {
  if (!node) return null;
  const r = node.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
};

export function AddToBagOrigin({ id, className, children }: AddToBagOriginProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => motionRecipes.registerBagOrigin(id, async () => rectOf(ref.current)), [id]);
  return (
    <DomView ref={ref} className={className}>
      {children}
    </DomView>
  );
}

/** Wrap the bag count. It reports where it is and bumps on every landing. */
export function BagCountAnchor({ className, children }: BagCountAnchorProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const timeline = useRef<WebTimeline>(null);
  const reduced = useBrowserReducedMotion('system');
  const landings = useStore(motionRecipesStore, (s) => s.landings);
  const seen = useRef(landings);

  useEffect(() => motionRecipes.registerBagAnchor(async () => rectOf(ref.current)), []);

  useEffect(() => {
    if (landings === seen.current) return;
    seen.current = landings;
    if (!reduced) timeline.current?.restart();
  }, [landings, reduced]);

  const onTimeline = useCallback((tl: WebTimeline) => {
    timeline.current = tl;
  }, []);

  return (
    <DomView ref={ref} className={className}>
      <GsapMotionProvider motion={compiledBagBump} autoplay={false} reducedMotion="system" onTimeline={onTimeline}>
        <Motion.div target="count">{children}</Motion.div>
      </GsapMotionProvider>
    </DomView>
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
        <DomView className={`absolute -left-2 -top-2 size-4 ${STATUS_DOT_SHAPE} bg-accent`} />
      </Motion.div>
    </GsapMotionProvider>
  );
}

/** Mount once at the app root. Fixed to the viewport: flight coordinates are viewport coordinates. */
export function BagTravelLayer() {
  const flights = useStore(motionRecipesStore, (s) => s.flights);
  return (
    <DomView aria-hidden className="pointer-events-none fixed inset-0 z-(--z-toast)">
      {flights.map((flight) => (
        <FlightToken key={flight.id} flight={flight} />
      ))}
    </DomView>
  );
}
