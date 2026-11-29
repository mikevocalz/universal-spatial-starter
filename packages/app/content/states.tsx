'use client';
import { Link } from 'solito/link';
import { H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { contentCopy } from './copy';

const action =
  'min-h-12 items-center justify-center self-start bg-cta px-7 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/** The page's layout before its content arrives: a hero band, then a bento's bands. */
export function PageSkeleton() {
  return (
    <View aria-busy accessibilityLabel={contentCopy.loading} className="w-full gap-12 pb-24">
      <View className="aspect-[4/5] w-full bg-surface-sunken sm:aspect-[21/9]" />
      <View className="w-full max-w-content-wide gap-4 self-center px-4 md:px-10">
        <View className="h-8 w-64 bg-surface-sunken" />
        <View className="gap-4 md:flex-row">
          <View className="aspect-[3/2] bg-surface-sunken md:grow-7 md:basis-0" />
          <View className="gap-4 md:grow-5 md:basis-0">
            <View className="aspect-[3/1] bg-surface-sunken" />
            <View className="aspect-[3/1] bg-surface-sunken" />
          </View>
        </View>
      </View>
    </View>
  );
}

/** The read failed: say so, keep the bag, offer the retry. */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <Section aria-labelledby="content-failed" className="w-full max-w-content-measure gap-4 self-center px-4 pt-12 md:px-10">
      <H2 id="content-failed" className="my-0 font-display text-2xl font-semibold text-text">{contentCopy.loadFailedHeading}</H2>
      <P className="my-0 font-sans text-lg text-text-muted">{contentCopy.loadFailedBody}</P>
      <Pressable role="button" onPress={onRetry} className={action}>
        <Text className="font-sans text-base font-semibold text-on-cta">{contentCopy.retry}</Text>
      </Pressable>
    </Section>
  );
}

/** A product handle with nothing published behind it. */
export function ProductMissing() {
  return (
    <Section aria-labelledby="product-missing" className="w-full max-w-content-measure gap-4 self-center px-4 pt-12 md:px-10">
      <H2 id="product-missing" className="my-0 font-display text-2xl font-semibold text-text">{contentCopy.productMissingHeading}</H2>
      <P className="my-0 font-sans text-lg text-text-muted">{contentCopy.productMissingBody}</P>
      <Link href="/shop">
        <View className={action}>
          <Text className="font-sans text-base font-semibold text-on-cta">{contentCopy.backToShop}</Text>
        </View>
      </Link>
    </Section>
  );
}
