'use client';
'use no memo';

import type { ComponentType, ReactNode } from 'react';
import { Platform } from 'react-native';
import { H1, View } from '@acme/ui/tw';
import { StorefrontPage } from './StorefrontPage';
import type { StorefrontPageProps } from './StorefrontPage.types';

interface SectionPageProps {
  title: string;
  children: ReactNode;
  /** Catalogs, tables and workspaces keep the full available width. */
  wide?: boolean;
  /** A bundled room or material plate associated with this section. */
  cover?: ReactNode;
  pageComponent?: ComponentType<StorefrontPageProps>;
}

/** The Shop gutters, one document scroller on web, and the native stack title on devices. */
export function StorefrontSectionPage({ title, children, wide = false, cover, pageComponent: Page = StorefrontPage }: SectionPageProps) {
  const heading = Platform.OS === 'web' ? (
    <H1 className="my-0 min-w-0 wrap-anywhere font-display text-4xl font-bold leading-tight text-text md:text-5xl">{title}</H1>
  ) : null;

  return (
    <Page className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled"
      contentContainerClassName="w-full max-w-content-wide self-center px-4 pb-24 pt-6 md:px-10 md:pt-8">
      <View className={wide ? 'gap-6 md:gap-8' : 'gap-5 lg:flex-row lg:items-start lg:gap-12'}>
        {heading || cover ? (
          <View className={wide ? 'gap-4 border-b border-border pb-5' : 'min-w-0 gap-4 lg:w-1/3'}>
            {heading}
            {cover}
          </View>
        ) : null}
        <View className={wide ? 'min-w-0 gap-6 md:gap-8' : 'min-w-0 gap-6 rounded-media border border-border bg-surface-raised p-4 md:p-8 lg:flex-1'}>
          {children}
        </View>
      </View>
    </Page>
  );
}
