'use client';

import { useEffect, useRef, useSyncExternalStore, type ComponentProps, type ComponentType, type ReactNode, type Ref } from 'react';
import { View } from '@acme/ui/tw';

type Runtime = typeof import('./home-motion-kinetrell.web');
type Playing = { revert(): void };
let runtime: Promise<Runtime> | undefined;

/** One shared, failure-tolerant load of the motion runtime; the page never depends on it. */
function loadMotion() {
  runtime ??= import('./home-motion-kinetrell.web').catch((error: unknown) => {
    runtime = undefined;
    throw error;
  });
  return runtime;
}

const REDUCED = '(prefers-reduced-motion: reduce)';
function subscribeReduced(onChange: () => void) {
  const list = window.matchMedia(REDUCED);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
}
function useReducedMotion() {
  return useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);
}

// React Native Web forwards dataSet to data-*; Expo's portable View type omits it.
const MotionView: ComponentType<ComponentProps<typeof View> & {
  dataSet?: { readonly atelierMotion: string };
}> = View;

/**
 * Runs `start` once the runtime has loaded, unless `dispose` ran first. The
 * returned function reverts whatever `start` made.
 */
function whenLoaded(start: (runtime: Runtime) => Playing | undefined) {
  let disposed = false;
  let playing: Playing | undefined;
  void loadMotion().then((loaded) => {
    if (!disposed) playing = start(loaded);
  }).catch(() => { /* Photography and interaction don't depend on animation. */ });
  return () => { disposed = true; playing?.revert(); playing = undefined; };
}

// The lead photograph is never covered or hidden while the animation loads.
export function HomeEditorialMotion({ children, className }: { children: ReactNode; className: string }) {
  const image = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const node = image.current;
    if (!node || reduced) return;
    return whenLoaded(({ playEditorialSettle }) => playEditorialSettle(node));
  }, [reduced]);
  return (
    <MotionView className={`relative overflow-hidden ${className}`} dataSet={{ atelierMotion: 'editorial-photo' }}>
      <View ref={image as Ref<never>} className="absolute inset-0">{children}</View>
    </MotionView>
  );
}

/** The existing short swatch recipe runs only after a user changes the material filter. */
export function HomeMaterialMotion({ children, selection }: { children: ReactNode; selection: string | null }) {
  const incoming = useRef<HTMLDivElement>(null);
  const settled = useRef<HTMLDivElement>(null);
  const previous = useRef(selection);
  const reduced = useReducedMotion();

  useEffect(() => {
    const changed = previous.current !== selection;
    previous.current = selection;
    const from = incoming.current;
    const to = settled.current;
    if (!changed || reduced || !from || !to) return;
    return whenLoaded(({ playMaterialCrossfade }) => playMaterialCrossfade(from, to));
  }, [reduced, selection]);

  return (
    <MotionView ref={incoming as Ref<never>} className="block" dataSet={{ atelierMotion: 'material-results' }}>
      <View ref={settled as Ref<never>} className="hidden" aria-hidden />
      {children}
    </MotionView>
  );
}
