'use client';
import { View as DomView } from '../html/elements.web';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createGsapTimeline } from 'kinetrell/web/gsap';
import { GsapMotionProvider, Motion, useBrowserReducedMotion } from 'kinetrell/web/react';
import { useInstanceStore, useStore } from '../use-instance-store';
import { compiledMaterialBlend, compiledSwatchCrossfade } from './grammar.ts';
import type { WebTimeline } from './in-view.web.ts';
import { layerKeys, layerTarget, type MaterialSwap, type SwatchCrossfadeProps } from './SwatchCrossfade.types.ts';

function useSwapState(key: string, onSwap?: () => void) {
  const store = useInstanceStore(() => ({ current: key, previous: null as string | null }));
  const current = useStore(store, (s) => s.current);
  const previous = useStore(store, (s) => s.previous);
  useEffect(() => {
    const was = store.getState().current;
    if (was === key) return;
    onSwap?.();
    store.setState({ current: key, previous: was });
  }, [key, onSwap, store]);
  return { store, current, previous };
}

/**
 * Web: the incoming layer mounts, the provider sees both targets and builds
 * the timeline, which plays; on completion the old photo is dropped.
 */
export function SwatchCrossfade({ swatchKey, renderSwatch, className }: SwatchCrossfadeProps) {
  const { store, current, previous } = useSwapState(swatchKey);
  const reduced = useBrowserReducedMotion('system');
  const onTimeline = useCallback(
    (tl: WebTimeline) => {
      if (!tl) return;
      const settle = () => store.setState({ previous: null });
      if (reduced) queueMicrotask(settle);
      else tl.eventCallback('onComplete', settle);
    },
    [reduced, store],
  );
  return (
    <GsapMotionProvider motion={compiledSwatchCrossfade} reducedMotion="system" onTimeline={onTimeline}>
      <DomView data-motion="swatch-crossfade" className={`relative overflow-hidden ${className ?? ''}`}>
        {layerKeys(current, previous).map((key) => (
          <Motion.div key={key} target={layerTarget(key, current, previous)} className="absolute inset-0">
            {renderSwatch(key)}
          </Motion.div>
        ))}
      </DomView>
    </GsapMotionProvider>
  );
}

/** Web: a GSAP timeline over a plain object; `mix()` reads that object. */
export function useMaterialSwap(materialKey: string): MaterialSwap {
  const blend = useRef({ mix: 1 });
  // mix() must read 0 from the moment `from` is set, before the timeline exists.
  const restart = useCallback(() => {
    blend.current.mix = 0;
  }, []);
  const { store, current, previous } = useSwapState(materialKey, restart);
  const reduced = useBrowserReducedMotion('system');

  useLayoutEffect(() => {
    if (previous === null) return;
    const settle = () => store.setState({ previous: null });
    if (reduced) {
      blend.current.mix = 1;
      settle();
      return;
    }
    const timeline = createGsapTimeline(compiledMaterialBlend, { blend: blend.current }, { paused: true });
    timeline.eventCallback('onComplete', settle);
    timeline.play();
    return () => {
      timeline.kill();
    };
  }, [current, previous, reduced, store]);

  // A new key reaches render before the effect that starts the blend; until
  // then mix() is 0 (the outgoing material), never the 1 of the last swap.
  return useMemo(
    () => ({
      from: previous,
      to: current,
      mix: () => {
        const state = store.getState();
        if (state.current !== materialKey) return 0;
        return state.previous === null ? 1 : blend.current.mix;
      },
    }),
    [current, materialKey, previous, store],
  );
}
