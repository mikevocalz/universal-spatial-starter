'use client';
import { createContext, use } from 'react';
import { useMotion, type NativeMotionHandle } from 'kinetrell/native';
import { bentoRevealMotion, bentoTarget } from './grammar.ts';
import { KineticView, MeasuredView } from './native-parts.native.tsx';
import type { BentoRevealItemProps, BentoRevealProps } from './BentoReveal.types.ts';

const BentoMotion = createContext<NativeMotionHandle | null>(null);

/** Native: plays once on mount. The bento sits in a scroll view the recipe does not own. */
export function BentoReveal({ count, className, children }: BentoRevealProps) {
  const motion = useMotion(bentoRevealMotion(count), { autoplay: true, reducedMotion: 'system' });
  return (
    <BentoMotion value={motion}>
      <MeasuredView className={className}>{children}</MeasuredView>
    </BentoMotion>
  );
}

export function BentoRevealItem({ index, className, children }: BentoRevealItemProps) {
  const motion = use(BentoMotion);
  if (!motion) throw new Error('BentoRevealItem must be rendered inside BentoReveal');
  return (
    <KineticView motion={motion} target={bentoTarget(index)} className={className}>
      {children}
    </KineticView>
  );
}
