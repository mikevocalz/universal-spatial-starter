// @acme/ui/motion-recipes: the Kinetrell motion recipes that run on native and
// web. Contract: docs/motion/GRAMMAR.md. Web-only recipes (drawer, Lenis
// scroll area, scroll hero) are in @acme/ui/motion-recipes/web.
export type { Rect, Point } from './geometry.ts';
export { center, centerDelta, flipFrom, isMeasurable } from './geometry.ts';
export {
  bagBumpMotion,
  bagTravelMotion,
  bentoRevealMotion,
  bentoTarget,
  compiledBagBump,
  compiledDisclosure,
  compiledDrawer,
  compiledImageReveal,
  compiledMediaCard,
  compiledMediaEditorial,
  compiledMediaGallery,
  compiledMaterialBlend,
  compiledScrollHero,
  compiledSharedElementVisible,
  compiledSwatchCrossfade,
  disclosureMotion,
  drawerMotion,
  imageRevealMotion,
  materialBlendMotion,
  mediaFrameMotion,
  pageMotionLimits,
  pageMotionProblems,
  reducedRest,
  scrollHeroMotion,
  sharedElementMotion,
  sharedElementRest,
  swatchCrossfadeMotion,
  type MediaFrame,
  type PageMotionPlan,
  type ReducedRest,
} from './grammar.ts';
export { motionRecipes, motionRecipesStore, type Flight, type MotionRecipesState } from './store.ts';
export { SharedElementSource, SharedElementTarget } from './SharedElement';
export type { SharedElementSourceProps, SharedElementTargetProps } from './SharedElement.types.ts';
export { BentoReveal, BentoRevealItem } from './BentoReveal';
export type { BentoRevealItemProps, BentoRevealProps } from './BentoReveal.types.ts';
export { ImageReveal } from './ImageReveal';
export type { ImageRevealProps } from './ImageReveal.types.ts';
export { SwatchCrossfade, useMaterialSwap } from './SwatchCrossfade';
export type { MaterialSwap, SwatchCrossfadeProps } from './SwatchCrossfade.types.ts';
export { AddToBagOrigin, BagCountAnchor, BagTravelLayer } from './BagTravel';
export type { AddToBagOriginProps, BagCountAnchorProps } from './BagTravel.types.ts';
