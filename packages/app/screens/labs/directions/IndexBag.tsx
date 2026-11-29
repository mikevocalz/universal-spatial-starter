'use client';
import { Link } from 'solito/link';
import { productImage, swatchImage } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { H1, Main, Pressable, Section, Text, View } from '@acme/ui/tw';
import { useBagStore } from '../../../storefront/bag-store';
import { bagCopy } from '../../../storefront/copy/bag';
import { pieceCount } from '../../../storefront/bag-count';
import { Price, QuantityStepper, directionLinks, useBagQuote, type QuoteAction } from '../../../storefront/parts';
import { Masthead, action, type, wide } from './index-parts';

export function IndexBag({ base, quoteAction }: { base: string; quoteAction: QuoteAction }) {
  const links = directionLinks(base);
  const { quote, pending, hydrated } = useBagQuote(quoteAction);
  const setQuantity = useBagStore((s) => s.setQuantity);
  const remove = useBagStore((s) => s.remove);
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
          <View className="border-t border-border">
            {quote.lines.map((line) => (
              <View key={line.key} className="flex-row gap-4 border-b border-border py-5">
                <View className="relative w-24 self-start md:w-32">
                  <Photo image={productImage(line.product.slug, 'packshot')} alt={line.product.title} className="aspect-[4/5] w-full bg-surface-sunken" sizes="128px" />
                  <View className="absolute -bottom-2 -right-2 w-10 border-2 border-bg md:w-12">
                    <Photo image={swatchImage(line.material.id)} alt="" className="aspect-square w-full" sizes="48px" />
                  </View>
                </View>
                <View className="min-w-0 flex-1 gap-2">
                  <View className="gap-1 md:flex-row md:items-baseline md:justify-between">
                    <Link href={links.product(line.product.slug)}><Text className={`${wide} text-lg font-semibold`}>{line.product.title}</Text></Link>
                    <Price money={line.total} className={`${type} text-lg font-medium`} />
                  </View>
                  <Text className={`${type} text-base text-text-muted`}>{bagCopy.materialLabel}: {line.material.name}</Text>
                  <View className="flex-row flex-wrap items-center gap-4 pt-1">
                    <QuantityStepper quantity={line.quantity} label={line.product.title} onChange={(q) => setQuantity(line.product.slug, line.material.id, q)} />
                    <Pressable role="button" aria-label={`${bagCopy.remove}: ${line.product.title}`} onPress={() => remove(line.product.slug, line.material.id)} className="min-h-11 justify-center px-1">
                      <Text className={`${type} text-base underline`}>{bagCopy.remove}</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ))}
          </View>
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
