'use client';
import { View as DomView } from '../html/elements.web';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { compileMotion, type CompiledMotion } from 'kinetrell/core';
import { GsapMotionProvider, Motion } from 'kinetrell/web/react';
import { useInstanceStore, useStore } from '../use-instance-store';
import { isMeasurable, type Rect } from './geometry.ts';
import { compiledSharedElementVisible, sharedElementMotion } from './grammar.ts';
import { motionRecipes } from './store.ts';
import type { SharedElementSourceProps, SharedElementTargetProps } from './SharedElement.types.ts';

const rectOf = (node: Element | null): Rect | null => {
  if (!node) return null;
  const r = node.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
};

/**
 * Web: records the picture's rect when the card is activated. Inside a link
 * it listens on the link (capture phase), so a click or Enter anywhere on
 * the card records it before the router navigates; otherwise on itself.
 */
export function SharedElementSource({ id, className, children }: SharedElementSourceProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const node = ref.current;
    const unregister = motionRecipes.registerSharedSource(id, async () => rectOf(ref.current));
    const press = node?.closest('a') ?? node;
    const capture = () => void motionRecipes.captureSharedElement(id);
    press?.addEventListener('click', capture, true);
    return () => {
      press?.removeEventListener('click', capture, true);
      unregister();
    };
  }, [id]);
  return (
    <DomView data-motion="shared-element-source" ref={ref} className={className}>
      {children}
    </DomView>
  );
}

/**
 * Web: measured in a layout effect, so the flight's first frame is set before
 * the browser paints the page. Server HTML renders the picture at rest.
 */
export function SharedElementTarget({ id, className, children }: SharedElementTargetProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const store = useInstanceStore<{ motion: CompiledMotion }>(() => ({ motion: compiledSharedElementVisible }));
  const motion = useStore(store, (s) => s.motion);

  useLayoutEffect(() => {
    const first = motionRecipes.takeSharedSource(id);
    const last = rectOf(ref.current);
    if (first && isMeasurable(last)) store.setState({ motion: compileMotion(sharedElementMotion(first, last)) });
  }, [id, store]);

  return (
    <DomView data-motion="shared-element" ref={ref} className={className}>
      <GsapMotionProvider motion={motion} reducedMotion="system">
        <Motion.div target="element" className="h-full w-full origin-top-left">
          {children}
        </Motion.div>
      </GsapMotionProvider>
    </DomView>
  );
}
