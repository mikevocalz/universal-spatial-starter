'use client';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useMotion } from 'kinetrell/native';
import { useStore } from '../use-instance-store';
import { bagBumpMotion, bagTravelMotion } from './grammar.ts';
import { KineticView, MeasuredView, measureWindow, type MeasuredViewRef } from './native-parts.native.tsx';
import { motionRecipes, motionRecipesStore, type Flight } from './store.ts';
import type { AddToBagOriginProps, BagCountAnchorProps } from './BagTravel.types.ts';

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

  useEffect(() => () => motionRecipes.setBagAnchor(null), []);

  const onLayout = useCallback(async () => {
    motionRecipes.setBagAnchor(await measureWindow(ref.current));
  }, []);

  return (
    <MeasuredView ref={ref} collapsable={false} onLayout={onLayout} className={className}>
      <KineticView motion={motion} target="count">
        {children}
      </KineticView>
    </MeasuredView>
  );
}

function FlightToken({ flight }: { flight: Flight }) {
  const definition = useMemo(() => bagTravelMotion(flight.from, flight.to), [flight]);
  const land = useCallback(() => motionRecipes.land(flight.id), [flight.id]);
  const motion = useMotion(definition, { autoplay: true, reducedMotion: 'system', onComplete: land });
  return (
    <KineticView motion={motion} target="token" className="absolute left-0 top-0">
      <MeasuredView className="absolute -left-2 -top-2 size-4 rounded-full bg-accent" />
    </KineticView>
  );
}

/**
 * Mount once at the app root, above every screen, filling the window: flight
 * coordinates are window coordinates.
 */
export function BagTravelLayer() {
  const flights = useStore(motionRecipesStore, (s) => s.flights);
  return (
    <MeasuredView pointerEvents="none" className="absolute inset-0">
      {flights.map((flight) => (
        <FlightToken key={flight.id} flight={flight} />
      ))}
    </MeasuredView>
  );
}
