'use client';
// @acme/ui/motion-recipes/web: recipes that exist only in the browser. Native
// keeps the platform drawer and native scroll physics, so nothing here has a
// native fork; import it from web code only (*.web.tsx, apps/web).
export { KineticDrawer, type KineticDrawerProps } from './KineticDrawer.web.tsx';
export { SmoothScrollArea, SmoothScrollerContext, type SmoothScrollAreaProps } from './SmoothScroll.web.tsx';
export { ScrollHero, type ScrollHeroProps } from './ScrollHero.web.tsx';
