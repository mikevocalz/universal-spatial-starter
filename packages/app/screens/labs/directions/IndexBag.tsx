'use client';
import { lazy, Suspense } from 'react';
import { Link } from 'solito/link';
import { H1, Main, Pressable, Section, Text, View } from '@acme/ui/tw';
import { bagCopy } from '../../../storefront/copy/bag';
import { pieceCount } from '../../../storefront/bag-count';
import { Price, useBagQuote, type QuoteAction } from '../../../storefront/parts';
import { directionLinks } from '../../../storefront/direction-links';
import { Masthead } from './index-parts';
import { action, type, wide } from './index-style';

// An empty bag only needs totals and navigation, not the product-photo
// and quantity-control code for rows. Fetch those once a server quote has lines.
const IndexBagLines = lazy(() => import('./IndexBagLines').then((m) => ({ default: m.IndexBagLines })));

export function IndexBag({ base, quoteAction }: { base: string; quoteAction: QuoteAction }) {
  const links = directionLinks(base);
  const { quote, pending, hydrated } = useBagQuote(quoteAction);
  const empty = hydrated && !pending && quote.lines.length === 0;
  return (
    <View className="min-h-screen w-full bg-bg">
      <Masthead links={links} />
      <Main aria-busy={pending} className="w-full max-w-content-wide gap-8 self-center px-4 pb-24 pt-8 md:px-10">
        <View className="flex-row items-baseline justify-between gap-4">
          <H1 className={`${wide} my-0 text-4xl font-bold md:text-5xl`}>{bagCopy.heading}</H1>
          <Text className={`${type} tabular-nums text-base text-text-muted`}>{pieceCount(quote.count)}</Text>
        </View>
        {empty ? (
          <View className="gap-4 border-t border-border py-8">
            <Text className={`${wide} text-2xl font-semibold`}>{bagCopy.emptyHeading}</Text>
            <Text className={`${type} text-lg text-text-muted`}>{bagCopy.emptyBody}</Text>
            <Link href={links.home}><View className={`${action} self-start`}><Text className="font-sans text-base font-semibold text-on-cta">{bagCopy.emptyAction}</Text></View></Link>
          </View>
        ) : (
          quote.lines.length > 0 ? (
            <Suspense fallback={<Text aria-live="polite" className={`${type} text-sm text-text-muted`}>{bagCopy.updating}</Text>}>
              <IndexBagLines lines={quote.lines} links={links} />
            </Suspense>
          ) : null
        )}
        <Section aria-label={bagCopy.subtotal} className="gap-3 bg-surface-raised p-6 md:ml-auto md:w-[28rem]">
          <View className="flex-row items-baseline justify-between">
            <Text className={`${type} text-lg font-semibold`}>{bagCopy.subtotal}</Text>
            <Price money={quote.subtotal} className={`${type} text-3xl font-semibold`} />
          </View>
          {[[bagCopy.delivery, bagCopy.deliveryValue], [bagCopy.tax, bagCopy.taxValue]].map(([label, value]) => (
            <View key={label} className="flex-row justify-between gap-4 border-t border-border pt-3">
              <Text className={`${type} text-base`}>{label}</Text>
              <Text className={`${type} max-w-[60%] text-right text-base text-text-muted`}>{value}</Text>
            </View>
          ))}
          {pending ? <Text aria-live="polite" className={`${type} text-sm text-text-muted`}>{bagCopy.updating}</Text> : null}
          <Pressable role="button" disabled aria-describedby="index-checkout-note" className="min-h-12 items-center justify-center border border-text-muted px-7">
            <Text className="font-sans text-base font-semibold text-text-muted">{bagCopy.checkout}</Text>
          </Pressable>
          <Text id="index-checkout-note" className={`${type} text-sm text-text-muted`}>{bagCopy.checkoutNote}</Text>
        </Section>
      </Main>
    </View>
  );
}
