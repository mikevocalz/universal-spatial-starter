import { kineticMotion } from '@acme/theme';
import { compileMotion, defineMotion } from 'kinetrell/core';
import { createGsapTimeline } from 'kinetrell/web/gsap';
import { bentoRevealMotion, bentoTarget, compiledSwatchCrossfade } from '@acme/ui/motion-recipes';
import { homeBentoTargets } from './home-motion-targets';

// The motion runtime (kinetrell and GSAP) loads from HomeMotion.web.tsx on
// demand, after the home page has painted and its photographs are visible.

// The lead photograph is never covered or hidden while the animation loads.
const editorialSettle = compileMotion(defineMotion({
  id: 'atelier-editorial-settle',
  initial: { photo: { scale: kineticMotion.scale.imageSettle } },
  tracks: [{ target: 'photo', to: { scale: 1 }, durationMs: kineticMotion.duration.narrative, ease: kineticMotion.ease.enter }],
}));

export function playBentoReveal(tiles: readonly HTMLElement[]) {
  const targets = homeBentoTargets(tiles, bentoTarget);
  const count = Object.keys(targets).length;
  if (count === 0) return undefined;
  const timeline = createGsapTimeline(compileMotion(bentoRevealMotion(count)), targets, { paused: true });
  timeline.play();
  return timeline;
}

export function playEditorialSettle(photo: HTMLElement) {
  const timeline = createGsapTimeline(editorialSettle, { photo }, { paused: true });
  timeline.play();
  return timeline;
}

export function playMaterialCrossfade(incoming: HTMLElement, settled: HTMLElement) {
  const timeline = createGsapTimeline(compiledSwatchCrossfade, { incoming, settled }, { paused: true });
  timeline.play();
  return timeline;
}
