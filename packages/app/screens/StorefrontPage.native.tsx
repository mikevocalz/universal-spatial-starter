import { ScrollView } from '@acme/ui/scroll-view';
import type { StorefrontPageProps } from './StorefrontPage.types';

export function StorefrontPage({ className, contentContainerClassName, children, ...nativeScroll }: StorefrontPageProps) {
  return (
    <ScrollView {...nativeScroll} className={className} contentContainerClassName={contentContainerClassName}>
      {children}
    </ScrollView>
  );
}
