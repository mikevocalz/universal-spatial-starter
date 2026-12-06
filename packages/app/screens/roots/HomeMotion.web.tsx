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

/** BentoGrid keeps compact and desktop layouts in the DOM; never animate the hidden copy. */
export function HomeBentoMotion({ children }: { children: ReactNode }) {
  const section = useRef<HTMLDivElement>(null);
  const completed = useRef(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    const node = section.current;
    if (!node || reduced || completed.current || typeof IntersectionObserver === 'undefined') return;
    let stop: (() => void) | undefined;
    const settle = () => {
      completed.current = true;
      observer.disconnect();
      stop?.();
      stop = undefined;
    };
    const observer = new IntersectionObserver((entries) => {
      if (completed.current || !entries.some((entry) => entry.isIntersecting)) return;
      // Pick the tiles of the BentoGrid tree that is on screen now, not at load time.
      const tiles = Array.from(node.querySelectorAll<HTMLElement>('article, [role="article"]'))
        .filter((tile) => tile.getClientRects().length > 0);
      if (tiles.length === 0) return;
      // Keyboard users can reach a tile before first paint of the animation.
      // Keep the focused copy visible; the reveal never gates interactivity.
      if (node.contains(document.activeElement)) {
        settle();
        return;
      }
      observer.disconnect();
      completed.current = true;
      if (window.matchMedia('(pointer: coarse)').matches) {
        const animations = tiles.map(tile => tile.animate(
          [{ transform: 'translateY(6px)' }, { transform: 'translateY(0)' }],
          { duration: 180, easing: 'ease-out' },
        ));
        stop = () => animations.forEach(animation => animation.cancel());
      } else {
        stop = whenLoaded(({ playBentoReveal }) => playBentoReveal(tiles));
      }
    });
    observer.observe(node);
    node.addEventListener('focusin', settle);
    return () => {
      observer.disconnect();
      node.removeEventListener('focusin', settle);
      stop?.();
    };
  }, [reduced]);

  // Expo's View prop types describe native refs; on web this resolves to its DOM element.
  return <MotionView ref={section as Ref<never>} className="block" dataSet={{ atelierMotion: 'bento' }}>{children}</MotionView>;
}

export function HomeEditorialMotion({ children, className }: { children: ReactNode; className: string }) {
  return (
    <MotionView className={`relative overflow-hidden ${className}`} dataSet={{ atelierMotion: 'editorial-photo' }}>
      <View className="atelier-editorial-image absolute inset-0">{children}</View>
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
