'use client';
import { ScrollHero, SmoothScrollArea } from '@acme/ui/motion-recipes/web';
import type { ShowcaseHeroProps, ShowcaseScrollProps } from './ShowcaseScroll.types';

/**
 * Web: Lenis on GSAP's ticker, through Kinetrell (SmoothScrollArea). The
 * content is a DOM column, so it carries the flex layout RNW's ScrollView
 * content container had by default.
 */
export function ShowcaseScroll({ className, contentContainerClassName, children }: ShowcaseScrollProps) {
  return (
    <SmoothScrollArea label="Showcase" className={className} contentClassName={`flex flex-col ${contentContainerClassName ?? ''}`}>
      {children}
    </SmoothScrollArea>
  );
}

/** Web: the hero scrubbed by scroll (ScrollHero). */
export function ShowcaseHero({ media, children }: ShowcaseHeroProps) {
  return <ScrollHero media={media}>{children}</ScrollHero>;
}
