import { compiledMediaCard, compiledMediaEditorial, compiledMediaGallery } from '@acme/ui/motion-recipes';
import { createGsapTimeline } from 'kinetrell/web/gsap';
import type { StorefrontMediaMotionProps } from './StorefrontMediaMotion.types';

// The frames are defined once in the grammar (motion-recipes/grammar.ts, mediaFrameMotion).
const recipes = { editorial: compiledMediaEditorial, gallery: compiledMediaGallery, card: compiledMediaCard };

export function makeMediaTimeline(mode: StorefrontMediaMotionProps['mode'], image: HTMLElement) {
  return createGsapTimeline(recipes[mode], { image }, { paused: true });
}
