import { View } from '@acme/ui/tw';
import { ScrollView } from '@acme/ui/scroll-view';
import type { ShowcaseHeroProps, ShowcaseScrollProps } from './ShowcaseScroll.types';

/** Native scroll physics stay native: a plain ScrollView, no smoothing. */
export function ShowcaseScroll({ className, contentContainerClassName, children }: ShowcaseScrollProps) {
  return (
    <ScrollView className={className} contentContainerClassName={contentContainerClassName}>
      {children}
    </ScrollView>
  );
}

/** Native hero: the copy over its decorative layer, without scroll scrubbing. */
export function ShowcaseHero({ media, children }: ShowcaseHeroProps) {
  return (
    <View className="relative">
      <View aria-hidden pointerEvents="none" className="absolute inset-0">
        {media}
      </View>
      {children}
    </View>
  );
}
