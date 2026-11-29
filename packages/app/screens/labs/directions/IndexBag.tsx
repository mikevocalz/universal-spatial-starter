'use client';
import { Link } from 'solito/link';
import { productImage, swatchImage } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { H1, Main, Pressable, Section, Text, View } from '@acme/ui/tw';
import { useBagStore } from '../../../storefront/bag-store';
import { bagCopy } from '../../../storefront/copy/bag';
import { withMaterialParam } from '../../../storefront/material-param';
import { Price, QuantityStepper, directionLinks, pieceCount, useBagQuote, type QuoteAction } from '../../../storefront/parts';
import { Masthead, Notice, action, type, wide } from './index-parts';

/** One bag line's shape at fixed heights, while the first quote is on its way. */
function SkeletonLine() {
  return (
    <View className="flex-row gap-4 border-b border-border py-5">
      <View className="aspect-[4/5] w-24 bg-surface-sunken md:w-32" />
      <View className="flex-1 gap-3 pt-1">
        <View className="h-5 w-3/5 bg-surface-sunken" />
        <View className="h-4 w-2/5 bg-surface-sunken" />
        <View className="mt-2 h-11 w-36 bg-surface-sunken" />
      </View>
    </View>
  );
}

export function IndexBag({ base, quoteAction }: { base: string; quoteAction: QuoteAction }) {
  const links = directionLinks(base);
  const bag = useBagQuote(quoteAction);
  const { quote, pending, hydrated, online, failed, resolved } = bag;
  const setQuantity = useBagStore((s) => s.setQuantity);
  const remove = useBagStore((s) => s.remove);
  const empty = hydrated && bag.lines.length === 0;
  // Before the session bag is read, or before its first price, the lines are not known yet.
  const loading = !empty && (!hydrated || !resolved);
  const stale = failed || !online;
  // The shopper's own choices lead: after a failed re-price the quantities and the
  // count are what they asked for, and only the prices are the last confirmed ones.
  const chosen = (slug: string, material: string, fallback: number) =>
    bag.lines.find((l) => l.slug === slug && l.material === material)?.quantity ?? fallback;
  const count = bag.lines.reduce((n, l) => n + l.quantity, 0);
  return (
    <View className="min-h-screen w-full bg-bg">
      <Masthead links={links} />
      <Main aria-busy={pending || loading} className="w-full max-w-content-wide gap-8 self-center px-4 pb-16 pt-8 md:px-10 md:pb-24">
        <View className="flex-row items-baseline justify-between gap-4">
          <H1 className={`${wide} my-0 text-4xl font-bold md:text-5xl`}>{bagCopy.heading}</H1>
          {hydrated && !empty ? <Text className={`${type} tabular-nums text-base text-text-muted`}>{pieceCount(count)}</Text> : null}
        </View>
        {!online ? <Notice text={bagCopy.offline} /> : failed && !empty ? <Notice text={bagCopy.error} actionLabel={bagCopy.retry} onAction={bag.retry} /> : null}
        {empty ? (
          <View className="gap-4 border-t border-border py-8">
            <Text className={`${wide} text-2xl font-semibold`}>{bagCopy.emptyHeading}</Text>
            <Text className={`${type} max-w-content-measure text-lg leading-relaxed text-text-muted`}>{bagCopy.emptyBody}</Text>
            <View className="flex-row">
              <Link href={links.home}>
                <View className={action}>
                  <Text className="font-sans text-base font-semibold text-on-cta">{bagCopy.emptyAction}</Text>
                </View>
              </Link>
            </View>
          </View>
        ) : loading ? (
          <View className="border-t border-border">
            <Text aria-live="polite" className={`${type} sr-only`}>{bagCopy.loading}</Text>
            {(bag.lines.length ? bag.lines : [0, 1]).map((_, i) => (
              <SkeletonLine key={i} />
            ))}
          </View>
        ) : (
          <View className="border-t border-border">
            {quote.lines.map((line) => {
              const href = withMaterialParam(links.product(line.product.slug), line.material.id);
              return (
                <View key={line.key} className="flex-row gap-4 border-b border-border py-5">
                  <View className="relative w-24 self-start md:w-32">
                    <Photo image={productImage(line.product.slug, 'packshot')} alt={line.product.title} className="aspect-[4/5] w-full bg-surface-sunken" sizes="128px" />
                    <View className="absolute -bottom-2 -right-2 w-10 border-2 border-bg md:w-12">
                      <Photo image={swatchImage(line.material.id)} alt="" className="aspect-square w-full" sizes="48px" />
                    </View>
                  </View>
                  <View className="min-w-0 flex-1 gap-2">
                    <View className="gap-1 md:flex-row md:items-baseline md:justify-between">
                      <Link href={href}>
                        <Text className={`${wide} text-lg font-semibold`}>{line.product.title}</Text>
                      </Link>
                      <Price money={line.total} className={`${type} text-lg font-medium`} />
                    </View>
                    <Text className={`${type} text-base text-text-muted`}>
                      {bagCopy.materialLabel}: {line.material.name}
                    </Text>
                    <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                      <QuantityStepper quantity={chosen(line.product.slug, line.material.id, line.quantity)} label={line.product.title} onChange={(q) => setQuantity(line.product.slug, line.material.id, q)} />
                      <Pressable role="button" aria-label={`${bagCopy.remove}: ${line.product.title}`} onPress={() => remove(line.product.slug, line.material.id)} className="min-h-11 justify-center px-1">
                        <Text className={`${type} text-base underline`}>{bagCopy.remove}</Text>
                      </Pressable>
                      <Link href={href} aria-label={`${bagCopy.otherMaterials}: ${line.product.title}`}>
                        <Text className={`${type} min-h-11 py-3 text-base underline`}>{bagCopy.otherMaterials}</Text>
                      </Link>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
        {empty ? null : (
          <Section id="bag-summary" aria-label={bagCopy.subtotal} className="gap-3 bg-surface-raised p-6 md:ml-auto md:w-[28rem]">
            <View className="flex-row items-baseline justify-between gap-4">
              <View>
                <Text className={`${type} text-lg font-semibold`}>{bagCopy.subtotal}</Text>
                {stale && resolved ? <Text className={`${type} text-sm text-text-muted`}>{bagCopy.lastConfirmed}</Text> : null}
              </View>
              {resolved ? <Price money={quote.subtotal} className={`${type} text-3xl font-semibold`} /> : <View className="h-9 w-32 bg-surface-sunken" />}
            </View>
            {[
              [bagCopy.delivery, bagCopy.deliveryValue],
              [bagCopy.tax, bagCopy.taxValue],
            ].map(([label, value]) => (
              <View key={label} className="flex-row justify-between gap-4 border-t border-border pt-3">
                <Text className={`${type} text-base`}>{label}</Text>
                <Text className={`${type} max-w-[60%] text-balance text-right text-base text-text-muted`}>{value}</Text>
              </View>
            ))}
            {pending && resolved ? (
              <Text aria-live="polite" className={`${type} text-sm text-text-muted`}>
                {bagCopy.updating}
              </Text>
            ) : null}
            <Pressable role="button" disabled aria-describedby="index-checkout-note" className="min-h-12 items-center justify-center border border-text-muted px-7">
              <Text className="font-sans text-base font-semibold text-text-muted">{bagCopy.checkout}</Text>
            </Pressable>
            <Text id="index-checkout-note" className={`${type} text-sm text-text-muted`}>
              {bagCopy.checkoutNote}
            </Text>
          </Section>
        )}
      </Main>

      {/* Compact: the subtotal stays in view, one tap from the summary. */}
      {resolved && !empty ? (
        <View className="sticky bottom-0 z-10 w-full flex-row items-center justify-between gap-4 border-t border-border bg-surface-raised px-4 pb-4 pt-3 md:hidden">
          <View>
            <Text className={`${type} text-sm text-text-muted`}>{stale ? `${bagCopy.subtotal}, ${bagCopy.lastConfirmed.toLowerCase()}` : bagCopy.subtotal}</Text>
            <Price money={quote.subtotal} className={`${type} text-2xl font-semibold`} />
          </View>
          <Link href="#bag-summary">
            <Text className={`${type} min-h-11 py-3 text-right text-base font-semibold underline`}>{bagCopy.summaryLink}</Text>
          </Link>
        </View>
      ) : null}
    </View>
  );
}
