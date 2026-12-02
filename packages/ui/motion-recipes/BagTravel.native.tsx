'use client';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useMotion } from 'kinetrell/native';
import { useInstanceStore, useStore } from '../use-instance-store';
import type { Point, Rect } from './geometry.ts';
import { bagBumpMotion, bagTravelMotion } from './grammar.ts';
import { KineticView, MeasuredView, measureWindow, type MeasuredViewRef } from './native-parts.native.tsx';
import { motionRecipes, motionRecipesStore, type Flight } from './store.ts';
import type { AddToBagOriginProps, BagCountAnchorProps } from './BagTravel.types.ts';
import { STATUS_DOT_SHAPE } from '../StatusDot';

export function AddToBagOrigin({ id, className, children }: AddToBagOriginProps) {
  const ref = useRef<MeasuredViewRef | null>(null);
  useEffect(() => motionRecipes.registerBagOrigin(id, () => measureWindow(ref.current)), [id]);
  return (
    <MeasuredView ref={ref} collapsable={false} className={className}>
      {children}
    </MeasuredView>
  );
}

/** Wrap the bag count. It reports where it is and bumps on every landing. */
export function BagCountAnchor({ className, children }: BagCountAnchorProps) {
  const ref = useRef<MeasuredViewRef | null>(null);
  const motion = useMotion(bagBumpMotion, { reducedMotion: 'system' });
  const landings = useStore(motionRecipesStore, (s) => s.landings);
  const seen = useRef(landings);

  useEffect(() => {
    if (landings === seen.current) return;
    seen.current = landings;
    motion.restart();
  }, [landings, motion]);

  useEffect(() => motionRecipes.registerBagAnchor(() => measureWindow(ref.current)), []);

  return (
    <MeasuredView ref={ref} collapsable={false} className={className}>
      <KineticView motion={motion} target="count">
        {children}
      </KineticView>
    </MeasuredView>
  );
}

function FlightToken({ flight, origin }: { flight: Flight; origin: Point }) {
  const definition = useMemo(() => {
    const local = (r: Rect): Rect => ({ ...r, x: r.x - origin.x, y: r.y - origin.y });
    return bagTravelMotion(local(flight.from), local(flight.to));
  }, [flight, origin]);
  const land = useCallback(() => motionRecipes.land(flight.id), [flight.id]);
  const motion = useMotion(definition, { autoplay: true, reducedMotion: 'system', onComplete: land });
  return (
    <KineticView motion={motion} target="token" className="absolute left-0 top-0">
      <MeasuredView className={`absolute -left-2 -top-2 size-4 ${STATUS_DOT_SHAPE} bg-accent`} />
    </KineticView>
  );
}

/**
 * Mount once at the app root, above every screen, filling it. Flight rects
 * are window coordinates; the layer measures its own window origin (a status
 * bar or inset can move it) and flies tokens relative to it.
 */
export function BagTravelLayer() {
  const flights = useStore(motionRecipesStore, (s) => s.flights);
  const ref = useRef<MeasuredViewRef | null>(null);
  const store = useInstanceStore<{ origin: Point }>(() => ({ origin: { x: 0, y: 0 } }));
  const origin = useStore(store, (s) => s.origin);
  const onLayout = useCallback(() => {
    ref.current?.measureInWindow((x, y) => store.setState({ origin: { x, y } }));
  }, [store]);
  return (
    <MeasuredView ref={ref} collapsable={false} onLayout={onLayout} pointerEvents="none" className="absolute inset-0">
      {flights.map((flight) => (
        <FlightToken key={flight.id} flight={flight} origin={origin} />
      ))}
    </MeasuredView>
  );
}
