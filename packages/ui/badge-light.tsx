'use client';
import { dotFlickerMotion, dotPulseMotion } from './motion-recipes/kit-grammar.ts';
import { KineticView, useKineticMotion } from './motion-recipes/kinetic';

/** Badge's status light: the breath or flicker loop. Loaded by Badge only when `dot` is pulse or flicker. */
export function StatusLight({ kind, className }: { kind: 'pulse' | 'flicker'; className: string }) {
  const motion = useKineticMotion(kind === 'pulse' ? dotPulseMotion : dotFlickerMotion);
  return <KineticView aria-hidden motion={motion} target="light" className={className} />;
}
