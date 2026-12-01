'use client';

import { useEffect, useRef, type ComponentProps, type ComponentType, type ReactNode, type Ref } from 'react';
import { compileMotion, defineMotion } from 'kinetrell/core';
import { kineticMotion } from '@acme/theme';
import { createGsapTimeline } from 'kinetrell/web/gsap';
import { useBrowserReducedMotion } from 'kinetrell/web/react';
import { compiledSwatchCrossfade } from '@acme/ui/motion-recipes';
import { View } from '@acme/ui/tw';

// React Native Web forwards dataSet to data-*; Expo's portable View type omits it.
const MotionView: ComponentType<ComponentProps<typeof View> & {
  dataSet?: { readonly atelierMotion: string };
}> = View;

// The lead photograph is never covered or hidden while the animation loads.
const editorialSettle = compileMotion(defineMotion({
  id: 'atelier-editorial-settle',
  initial: { photo: { scale: kineticMotion.scale.imageSettle } },
  tracks: [{ target: 'photo', to: { scale: 1 }, durationMs: kineticMotion.duration.narrative, ease: kineticMotion.ease.enter }],
}));

export function HomeEditorialMotion({ children, className }: { children: ReactNode; className: string }) {
  const image = useRef<HTMLDivElement>(null);
  const reduced = useBrowserReducedMotion('system');
  useEffect(() => {
    if (!image.current || reduced) return;
    const timeline = createGsapTimeline(editorialSettle, { photo: image.current }, { paused: true });
    timeline.play();
    return () => timeline.revert();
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
  const reduced = useBrowserReducedMotion('system');

  useEffect(() => {
    const changed = previous.current !== selection;
    previous.current = selection;
    if (!changed || reduced || !incoming.current || !settled.current) return;
    const timeline = createGsapTimeline(compiledSwatchCrossfade, {
      incoming: incoming.current,
      settled: settled.current,
    }, { paused: true });
    timeline.play();
    return () => timeline.revert();
  }, [reduced, selection]);

  return (
    <MotionView ref={incoming as Ref<never>} className="block" dataSet={{ atelierMotion: 'material-results' }}>
      <View ref={settled as Ref<never>} className="hidden" aria-hidden />
      {children}
    </MotionView>
  );
}
