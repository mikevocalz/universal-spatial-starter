'use client';
import { useCallback, useEffect, useRef } from 'react';
import type { MotionDefinition } from 'kinetrell/core';
import { useMotion } from 'kinetrell/native';
import { useInstanceStore, useStore } from '../use-instance-store';
import { isMeasurable } from './geometry.ts';
import { sharedElementMotion, sharedElementRest } from './grammar.ts';
import { KineticView, MeasuredView, measureWindow, type MeasuredViewRef } from './native-parts.native.tsx';
import { motionRecipes, motionRecipesStore } from './store.ts';
import type { SharedElementSourceProps, SharedElementTargetProps } from './SharedElement.types.ts';

/**
 * Native: records the picture's rect when a touch on it ends, which is the
 * press that navigates. A press elsewhere on the card (its title) records
 * nothing and the product page opens at rest.
 */
export function SharedElementSource({ id, className, children }: SharedElementSourceProps) {
  const ref = useRef<MeasuredViewRef | null>(null);
  useEffect(() => motionRecipes.registerSharedSource(id, () => measureWindow(ref.current)), [id]);
  const capture = useCallback(() => void motionRecipes.captureSharedElement(id), [id]);
  return (
    <MeasuredView ref={ref} collapsable={false} onTouchEnd={capture} className={className}>
      {children}
    </MeasuredView>
  );
}

/**
 * Native: the destination stays hidden for the frame between mount and
 * measure, then flies from the card's rect. The route that hosts it should
 * present with the native stack's `fade` (or `none`) so the screen itself is
 * not sliding while the element flies.
 */
export function SharedElementTarget({ id, className, children }: SharedElementTargetProps) {
  const ref = useRef<MeasuredViewRef | null>(null);
  const store = useInstanceStore<{ definition: MotionDefinition }>(() => ({
    definition: motionRecipesStore.getState().sharedSources[id] ? sharedElementRest.pending : sharedElementRest.visible,
  }));
  const definition = useStore(store, (s) => s.definition);
  const motion = useMotion(definition, { autoplay: true, reducedMotion: 'system' });

  // onLayout can fire again before the first measure resolves; the first call
  // claims the source rect synchronously so a second one cannot cancel it.
  const claimed = useRef(false);
  const onLayout = useCallback(async () => {
    if (claimed.current || store.getState().definition !== sharedElementRest.pending) return;
    claimed.current = true;
    const first = motionRecipes.takeSharedSource(id);
    const last = first ? await measureWindow(ref.current) : null;
    store.setState({
      definition: first && isMeasurable(last) ? sharedElementMotion(first, last) : sharedElementRest.visible,
    });
  }, [id, store]);

  return (
    <MeasuredView ref={ref} collapsable={false} onLayout={onLayout} className={className}>
      <KineticView motion={motion} target="element" className="flex-1 origin-top-left">
        {children}
      </KineticView>
    </MeasuredView>
  );
}
