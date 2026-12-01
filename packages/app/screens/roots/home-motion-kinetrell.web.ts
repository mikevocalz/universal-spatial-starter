import { createGsapTimeline } from 'kinetrell/web/gsap';
import { compiledMediaEditorial, compiledSwatchCrossfade } from '@acme/ui/motion-recipes';

// The motion runtime (kinetrell and GSAP) loads from HomeMotion.web.tsx on
// demand, after the home page has painted and its photographs are visible.
// The bento reveal belongs to BentoGrid itself (motion lane, grammar.ts).

export function playEditorialSettle(image: HTMLElement) {
  const timeline = createGsapTimeline(compiledMediaEditorial, { image }, { paused: true });
  timeline.play();
  return timeline;
}

export function playMaterialCrossfade(incoming: HTMLElement, settled: HTMLElement) {
  const timeline = createGsapTimeline(compiledSwatchCrossfade, { incoming, settled }, { paused: true });
  timeline.play();
  return timeline;
}
