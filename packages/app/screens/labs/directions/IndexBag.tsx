'use client';
import { Link } from 'solito/link';
import { productImage, swatchImage } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, Main, Pressable, Section, Text, View } from '@acme/ui/tw';
import { useBagStore } from '../../../storefront/bag-store';
import { bagCopy } from '../../../storefront/copy/bag';
import { withMaterialParam } from '../../../storefront/material-param';
import { MATERIALS } from '../../../storefront/materials';
import { Price, QuantityStepper, directionLinks, pieceCount, useBagQuote, type QuoteAction } from '../../../storefront/parts';
import { Masthead, Notice, type, wide } from './index-parts';

/** One bag line's shape at fixed heights, while the first quote is on its way. */
function SkeletonLine() {
  return (
    <View className="flex-row gap-5 border-b border-border pb-16 pt-5 md:gap-8">
      <View className="aspect-[4/5] w-28 bg-surface-sunken md:w-40" />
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
            <Text className={`${type} max-w-content-measure text-pretty text-lg leading-relaxed text-text-muted`}>{bagCopy.emptyBody}</Text>
            {/* The empty bag starts the material choice: the home rail's ten tiles, each opening home filtered to it. */}
            <H2 id="index-empty-materials" className={`${type} my-0 pt-4 text-sm font-semibold`}>{bagCopy.emptyMaterials}</H2>
            <View aria-labelledby="index-empty-materials" className="flex-row flex-wrap gap-2">
              {MATERIALS.map((m) => (
                // Ten across from lg, sharing the row equally, as on the home rail.
                <View key={m.id} className="w-24 md:w-28 lg:w-auto lg:min-w-0 lg:flex-1 lg:basis-0">
                  <Link href={withMaterialParam(links.home, m.id)}>
                    <View className="w-full gap-2 p-1 hover:bg-surface-raised">
                      <Photo image={swatchImage(m.id)} alt="" className="aspect-square w-full bg-surface-sunken" sizes="112px" />
                      <Text className={`${type} px-1 text-sm underline`}>{m.name}</Text>
                    </View>
                  </Link>
                </View>
              ))}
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
                <View key={line.key} className="flex-row gap-5 border-b border-border pb-16 pt-5 md:gap-8">
                  {/* The line's subject: the packshot on its mat, and the material as a large chip crossing its lower edge, named. */}
                  <View className="relative w-28 self-start border border-border bg-surface-raised p-1 md:w-40">
                    <Photo image={productImage(line.product.slug, 'packshot')} alt={line.product.title} className="aspect-[4/5] w-full bg-surface-sunken" sizes="160px" />
                    <View className="absolute -bottom-12 -right-4 w-20 border-4 border-bg bg-bg md:-right-6 md:w-24">
                      <Photo image={swatchImage(line.material.id)} alt="" className="aspect-square w-full" sizes="96px" />
                      <Text className={`${type} px-0.5 pt-1 text-sm font-semibold leading-tight`}>{line.material.name}</Text>
                    </View>
                  </View>
                  <View className="min-w-0 flex-1 gap-2">
                    <View className="gap-1 md:flex-row md:items-baseline md:justify-between">
                      <Link href={href}>
                        <Text className={`${wide} text-lg font-semibold`}>{line.product.title}</Text>
                      </Link>
                      <View className="md:items-end">
                        <Price money={line.total} className={`${type} text-lg font-medium`} />
                        {line.quantity > 1 ? (
                          <Text className={`${type} text-sm text-text-muted`}>
                            <Price money={line.unit} className={`${type} text-sm text-text-muted`} /> {bagCopy.each}
                          </Text>
                        ) : null}
                        {stale ? <Text className={`${type} text-sm text-text-muted`}>{bagCopy.lastConfirmed}</Text> : null}
                      </View>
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
