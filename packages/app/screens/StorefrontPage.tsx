'use client';

import { View } from '@acme/ui/tw';
import type { StorefrontPageProps } from './StorefrontPage.types';

/** A page belongs to the browser's document flow, not an inner app scroll area. */
export function StorefrontPage({ className, contentContainerClassName, children }: StorefrontPageProps) {
  return (
    <View className={`w-full min-w-0 ${className ?? ''}`}>
      {contentContainerClassName ? <View className={contentContainerClassName}>{children}</View> : children}
    </View>
  );
}
