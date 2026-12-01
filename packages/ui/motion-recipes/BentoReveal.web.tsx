'use client';
import { View as DomView } from '../html/elements.web';
import { useMemo } from 'react';
import { compileMotion } from 'kinetrell/core';
import { GsapMotionProvider, Motion } from 'kinetrell/web/react';
import { bentoRevealMotion, bentoTarget } from './grammar.ts';
import { usePlayInView } from './in-view.web.ts';
import type { BentoRevealItemProps, BentoRevealProps } from './BentoReveal.types.ts';

/** Web: plays the first time the bento scrolls into view. */
export function BentoReveal({ count, className, children }: BentoRevealProps) {
  const motion = useMemo(() => compileMotion(bentoRevealMotion(count)), [count]);
  const { element, onTimeline } = usePlayInView<HTMLDivElement>();
  return (
    <GsapMotionProvider motion={motion} autoplay={false} reducedMotion="system" onTimeline={onTimeline}>
      <DomView data-motion="bento-reveal" ref={element} className={className}>
        {children}
      </DomView>
    </GsapMotionProvider>
  );
}

export function BentoRevealItem({ index, className, children }: BentoRevealItemProps) {
  return (
    <Motion.div target={bentoTarget(index)} className={className}>
      {children}
    </Motion.div>
  );
}
