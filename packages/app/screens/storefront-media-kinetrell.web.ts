import { kineticMotion } from '@acme/theme';
import { compileMotion, defineMotion } from 'kinetrell/core';
import { createGsapTimeline } from 'kinetrell/web/gsap';
import type { StorefrontMediaMotionProps } from './StorefrontMediaMotion.types';

const editorial = compileMotion(defineMotion({
  id: 'atelier-editorial-frame',
  initial: { image: { scale: kineticMotion.scale.imageSettle } },
  tracks: [{ target: 'image', to: { scale: 1 }, durationMs: kineticMotion.duration.narrative, ease: kineticMotion.ease.enter }],
}));

const gallery = compileMotion(defineMotion({
  id: 'atelier-gallery-frame',
  initial: { image: { scale: kineticMotion.scale.imageSettle } },
  tracks: [{ target: 'image', to: { scale: 1 }, durationMs: kineticMotion.duration.standard, ease: kineticMotion.ease.settle }],
}));

const card = compileMotion(defineMotion({
  id: 'atelier-catalog-frame',
  initial: { image: { scale: 1 } },
  tracks: [{ target: 'image', to: { scale: kineticMotion.scale.imageSettle }, durationMs: kineticMotion.duration.standard, ease: kineticMotion.ease.enter }],
}));

const recipes = { editorial, gallery, card };

export function makeMediaTimeline(mode: StorefrontMediaMotionProps['mode'], image: HTMLElement) {
  return createGsapTimeline(recipes[mode], { image }, { paused: true });
}
