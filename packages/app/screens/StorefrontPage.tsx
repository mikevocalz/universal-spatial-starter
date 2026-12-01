'use client';

import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import { ScrollView, View } from '@acme/ui/tw';

type Props = {
  children: ReactNode;
  className?: string;
  contentContainerClassName?: string;
  contentInsetAdjustmentBehavior?: 'automatic' | 'scrollableAxes' | 'never' | 'always';
  keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
};

/** A page belongs to the browser's document flow, not an inner app scroll area. */
export function StorefrontPage({ className, contentContainerClassName, children, ...nativeScroll }: Props) {
  if (Platform.OS !== 'web') {
    return (
      <ScrollView {...nativeScroll} className={className} contentContainerClassName={contentContainerClassName}>
        {children}
      </ScrollView>
    );
  }
  return (
    <View className={`w-full min-w-0 ${className ?? ''}`}>
      {contentContainerClassName ? <View className={contentContainerClassName}>{children}</View> : children}
    </View>
  );
}
