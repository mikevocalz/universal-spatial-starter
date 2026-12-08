import { compileMotion, compileTransition, defineTransition } from 'kinetrell/core';
import { createGsapTimeline, gsapTransitionTo } from 'kinetrell/web/gsap';
import { bentoRevealMotion, bentoTarget, compiledSwatchCrossfade } from '@acme/ui/motion-recipes';
import { homeBentoTargets } from './home-motion-targets';

// The motion runtime (kinetrell and GSAP) loads from HomeMotion.web.tsx on
// demand, after the home page has painted and its photographs are visible.

export function playBentoReveal(tiles: readonly HTMLElement[]) {
  const targets = homeBentoTargets(tiles, bentoTarget);
  const count = Object.keys(targets).length;
  if (count === 0) return undefined;
  const timeline = createGsapTimeline(compileMotion(bentoRevealMotion(count)), targets, { paused: true });
  timeline.play();
  return timeline;
}

export function playMaterialCrossfade(incoming: HTMLElement, settled: HTMLElement) {
  const timeline = createGsapTimeline(compiledSwatchCrossfade, { incoming, settled }, { paused: true });
  timeline.play();
  return timeline;
}

const chapterTone = compileTransition(defineTransition({
  id: 'home-chapter-tone',
  durationMs: 420,
  ease: 'cubic.out',
}));

export function playChapterTone(node: HTMLElement, backgroundColor: string, onComplete: () => void) {
  return gsapTransitionTo(node, { backgroundColor }, chapterTone, { onComplete });
}
