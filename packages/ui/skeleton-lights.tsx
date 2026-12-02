'use client';
import { skeletonSweepDelay, skeletonSweepMotion, skeletonWindowDelay, skeletonWindowMotion } from './motion-recipes/kit-grammar.ts';
import { KineticView, useKineticMotion } from './motion-recipes/kinetic';

/** A lit window breathing at its own phase (LoadingSkeleton's labs look). */
export function SkeletonWindow({ row, building, className }: { row: number; building: number; className: string }) {
  const motion = useKineticMotion(skeletonWindowMotion, { delayMs: skeletonWindowDelay(row, building) });
  return <KineticView motion={motion} target="light" className={className} />;
}

/** The headlight band sweeping one row (LoadingSkeleton's labs look). */
export function SkeletonSweep({ row, className }: { row: number; className: string }) {
  const motion = useKineticMotion(skeletonSweepMotion, { delayMs: skeletonSweepDelay(row) });
  return <KineticView motion={motion} target="band" className={className} />;
}
