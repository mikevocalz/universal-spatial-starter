'use client';
import { LinkButton } from '@acme/ui/LinkButton';
import { LoadingSkeleton } from '@acme/ui/LoadingSkeleton';
import { H1, P, Section, View } from '@acme/ui/tw';
import { contentCopy } from './copy';

/** The page's layout before its content arrives: a hero band, then a bento's bands. */
export function PageSkeleton() {
  return (
    <View aria-busy className="w-full gap-12 pb-24">
      <H1 className="sr-only">{contentCopy.loading}</H1>
      <LoadingSkeleton variant="custom" className="aspect-[4/5] w-full sm:aspect-[21/9]" />
      <View className="w-full max-w-content-wide gap-4 self-center px-4 md:px-10">
        <LoadingSkeleton variant="line" className="h-8 w-64" />
        <View className="gap-4 md:flex-row">
          <LoadingSkeleton variant="custom" className="aspect-[3/2] md:grow-7 md:basis-0" />
          <View className="gap-4 md:grow-5 md:basis-0">
            <LoadingSkeleton variant="custom" className="aspect-[3/1]" />
            <LoadingSkeleton variant="custom" className="aspect-[3/1]" />
          </View>
        </View>
      </View>
    </View>
  );
}

/** A product handle with nothing published behind it. */
export function ProductMissing() {
  return (
    <Section aria-labelledby="product-missing" className="w-full max-w-content-measure gap-4 self-center px-4 pt-12 md:px-10">
      <H1 id="product-missing" className="my-0 font-display text-2xl font-semibold text-text">{contentCopy.productMissingHeading}</H1>
      <P className="my-0 font-sans text-lg text-text-muted">{contentCopy.productMissingBody}</P>
      <LinkButton href="/shop" title={contentCopy.backToShop} />
    </Section>
  );
}
