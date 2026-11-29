'use client';
import { useMotion } from 'kinetrell/native';
import { imageRevealMotion } from './grammar.ts';
import { KineticView, MeasuredView } from './native-parts.native.tsx';
import type { ImageRevealProps } from './ImageReveal.types.ts';

/** Native: the veil draws back on mount. */
export function ImageReveal({ className, children }: ImageRevealProps) {
  const motion = useMotion(imageRevealMotion, { autoplay: true, reducedMotion: 'system' });
  return (
    <MeasuredView className={`relative overflow-hidden ${className ?? ''}`}>
      <KineticView motion={motion} target="image" className="absolute inset-0">
        {children}
      </KineticView>
      <KineticView motion={motion} target="veil" pointerEvents="none" className="absolute inset-0 origin-bottom bg-surface-sunken" />
    </MeasuredView>
  );
}
