'use client';
import { useCallback, useEffect, useMemo } from 'react';
import { evaluateMotion, type MotionDefinition } from 'kinetrell/core';
import { useMotion } from 'kinetrell/native';
import { useInstanceStore, useStore } from '../use-instance-store';
import { materialBlendMotion, swatchCrossfadeMotion } from './grammar.ts';
import { KineticView, MeasuredView } from './native-parts.native.tsx';
import { layerKeys, layerTarget, type MaterialSwap, type SwatchCrossfadeProps } from './SwatchCrossfade.types.ts';

/** Follows `key`: when it changes, the old value becomes `previous` and the motion restarts. */
function useSwap(key: string, definition: MotionDefinition) {
  const store = useInstanceStore(() => ({ current: key, previous: null as string | null }));
  const current = useStore(store, (s) => s.current);
  const previous = useStore(store, (s) => s.previous);
  const settle = useCallback(() => store.setState({ previous: null }), [store]);
  const motion = useMotion(definition, { reducedMotion: 'system', onComplete: settle });

  useEffect(() => {
    const was = store.getState().current;
    if (was === key) return;
    store.setState({ current: key, previous: was });
    motion.restart();
  }, [key, motion, store]);

  return { motion, current, previous, store };
}

export function SwatchCrossfade({ swatchKey, renderSwatch, className }: SwatchCrossfadeProps) {
  const { motion, current, previous } = useSwap(swatchKey, swatchCrossfadeMotion);
  return (
    <MeasuredView className={`relative overflow-hidden ${className ?? ''}`}>
      {layerKeys(current, previous).map((key) => (
        <KineticView key={key} motion={motion} target={layerTarget(key, current, previous)} className="absolute inset-0">
          {renderSwatch(key)}
        </KineticView>
      ))}
    </MeasuredView>
  );
}

/** Native: `mix()` reads the Kinetrell playhead synchronously from the JS thread. */
export function useMaterialSwap(materialKey: string): MaterialSwap {
  const { motion, current, previous, store } = useSwap(materialKey, materialBlendMotion);
  return useMemo(
    () => ({
      from: previous,
      to: current,
      // As on web: before the effect that starts the blend has run for a new key, mix() is 0.
      mix: () => {
        const state = store.getState();
        if (state.current !== materialKey) return 0;
        return state.previous === null ? 1 : (evaluateMotion(motion.compiled, motion.playheadMs.get()).blend?.mix as number);
      },
    }),
    [current, materialKey, motion, previous, store],
  );
}
