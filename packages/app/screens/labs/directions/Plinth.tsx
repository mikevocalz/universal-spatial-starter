'use client';
import { Link } from 'solito/link';
import { heroImage, productImage } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, Header, Main, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { LEAD_PRODUCTS, formatDimensions, type Product } from '../../../storefront/catalog';
import { bagCopy, homeCopy, productCopy } from '../../../storefront/copy';
import { useBagStore } from '../../../storefront/bag-store';
import { BagLink, Price, QuantityStepper, SwatchButton, pieceCount, useBagQuote, directionLinks, type DirectionLinks, type QuoteAction } from '../../../storefront/parts';
import { useProductChoice } from './choice';

// Direction A, "Plinth": a gallery where every piece stands on its own plinth.
// Limewash ground, Bodoni Moda for names and headlines, Jost for everything
// else, brushed brass as the one accent. The plinth is a band in the packshot's
// own seamless tone: it crosses the bottom of each photograph, so the piece
// reads as standing on the page instead of sitting in a box.

const display = 'font-dir-display text-dir-ink';
const body = 'font-dir-body text-dir-ink';
const action =
  'min-h-12 items-center justify-center bg-dir-accent px-7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dir-accent-ink hover:opacity-90';

function Masthead({ links }: { links: DirectionLinks }) {
  return (
    <Header className="w-full max-w-screen-2xl flex-row items-center justify-between self-center px-4 py-3 md:px-10">
      <Link href={links.home}>
        <Text className={`${display} min-h-11 py-2 text-2xl tracking-[0.3em]`}>ATELIER</Text>
      </Link>
      <BagLink href={links.bag} labelClassName={`${body} text-base`} />
    </Header>
  );
}

function PieceOnPlinth({ product, links, priority }: { product: Product; links: DirectionLinks; priority?: boolean }) {
  return (
    <Link href={links.product(product.slug)}>
      <View className="group w-full">
        <Photo
          image={productImage(product.slug, 'packshot')}
          alt={`${product.title}, ${productCopy.galleryPackshot}`}
          className="aspect-[4/5] w-full bg-dir-well"
          sizes="(min-width: 64rem) 30vw, (min-width: 30rem) 45vw, 92vw"
          priority={priority}
        />
        <View className="-mt-10 mx-3 gap-1 bg-dir-raised px-4 py-4 md:mx-5">
          <Text className={`${display} text-2xl leading-tight group-hover:underline`}>{product.title}</Text>
          <View className="flex-row items-baseline justify-between gap-3">
            <Text className={`${body} text-sm text-dir-muted`}>{product.collection}</Text>
            <Price money={product.priceFrom} from className={`${body} text-base`} />
          </View>
        </View>
      </View>
    </Link>
  );
}

export function PlinthHome({ base }: { base: string }) {
  const links = directionLinks(base);
  return (
    <View className="min-h-screen w-full bg-dir-ground">
      <Masthead links={links} />
      <Main className="w-full">
        <Section className="w-full max-w-screen-2xl self-center md:px-10">
          <Photo image={heroImage('home-hero')} alt={homeCopy.heroBody} className="aspect-[4/5] w-full bg-dir-well sm:aspect-video" sizes="(min-width: 96rem) 1440px, 100vw" priority />
          <View className="-mt-24 mx-4 max-w-content-measure gap-5 bg-dir-ground px-5 pb-2 pt-7 md:-mt-40 md:ml-16 md:px-10 md:pt-10">
            <H1 className={`${display} my-0 text-5xl leading-none md:text-7xl`}>{homeCopy.heroHeading}</H1>
            <P className={`${body} my-0 text-lg leading-relaxed`}>{homeCopy.heroBody}</P>
            <Link href={links.product('arc-sofa')}>
              <View className={`${action} self-start`}>
                <Text className="font-dir-body text-base font-medium text-dir-on-accent">{homeCopy.heroAction}</Text>
              </View>
            </Link>
          </View>
        </Section>

        <Section aria-labelledby="plinth-lead" className="w-full max-w-screen-2xl gap-8 self-center px-4 py-16 md:px-10 md:py-24">
          <H2 id="plinth-lead" className={`${display} my-0 text-4xl md:text-5xl`}>{homeCopy.leadHeading}</H2>
          <View className="gap-x-8 gap-y-12 sm:flex-row sm:flex-wrap">
            {LEAD_PRODUCTS.map((product) => (
              <View key={product.slug} className="sm:grow sm:basis-[40%] lg:basis-[28%]">
                <PieceOnPlinth product={product} links={links} />
              </View>
            ))}
          </View>
        </Section>

        <Section aria-labelledby="plinth-service" className="w-full max-w-screen-2xl gap-8 self-center px-4 pb-24 md:flex-row md:items-end md:px-10">
          <Photo image={productImage('drift-daybed', 'lifestyle')} alt={`${LEAD_PRODUCTS[4]?.title ?? ''}, ${productCopy.galleryLifestyle}`} className="aspect-[3/2] w-full bg-dir-well md:basis-3/5" sizes="(min-width: 48rem) 60vw, 100vw" />
          <View className="gap-4 md:basis-2/5 md:pb-6">
            <H2 id="plinth-service" className={`${display} my-0 text-4xl`}>{homeCopy.serviceHeading}</H2>
            <P className={`${body} my-0 text-lg leading-relaxed`}>{homeCopy.serviceBody}</P>
          </View>
        </Section>
      </Main>
    </View>
  );
}

export function PlinthProduct({ product, base }: { product: Product; base: string }) {
  const links = directionLinks(base);
  const choice = useProductChoice(product);
  const selected = product.materials.find((m) => m.id === choice.material);
  return (
    <View className="min-h-screen w-full bg-dir-ground">
      <Masthead links={links} />
      <Main className="w-full max-w-screen-2xl gap-10 self-center px-4 pb-24 md:px-10 lg:flex-row lg:items-start">
        <View className="gap-6 lg:basis-7/12">
          <Photo image={productImage(product.slug, 'packshot')} alt={`${product.title}, ${productCopy.galleryPackshot}`} className="aspect-[4/5] w-full bg-dir-well" sizes="(min-width: 64rem) 55vw, 100vw" priority />
          <Photo image={productImage(product.slug, 'lifestyle')} alt={`${product.title}, ${productCopy.galleryLifestyle}`} className="aspect-[3/2] w-full bg-dir-well" sizes="(min-width: 64rem) 55vw, 100vw" />
        </View>

        <Section aria-labelledby="plinth-title" className="gap-6 lg:sticky lg:top-6 lg:min-w-0 lg:flex-1">
          <Text className={`${body} text-sm text-dir-muted`}>{productCopy.collectionLabel}: {product.collection}</Text>
          <H1 id="plinth-title" className={`${display} my-0 text-5xl leading-none md:text-6xl`}>{product.title}</H1>
          <Price money={product.priceFrom} from className={`${body} text-2xl`} />
          <P className={`${body} my-0 text-lg leading-relaxed`}>{product.designNote}</P>

          <View className="gap-3 border-t border-dir-line pt-6">
            <Text className={`${body} text-base`}>
              {productCopy.materialLabel}: <Text className={`${body} text-base font-medium`}>{selected?.name}</Text>
            </Text>
            <View role="radiogroup" aria-label={productCopy.materialLabel} className="flex-row flex-wrap gap-2">
              {product.materials.map((m) => (
                <SwatchButton key={m.id} material={m} selected={m.id === choice.material} onSelect={() => choice.select(m.id)} />
              ))}
            </View>
          </View>

          <View className="gap-3">
            <Pressable role="button" onPress={choice.addToBag} className={action}>
              <Text className="font-dir-body text-base font-medium text-dir-on-accent">{productCopy.addToBag}</Text>
            </Pressable>
            {choice.added ? (
              <View aria-live="polite" className="flex-row flex-wrap items-center gap-3">
                <Text className={`${body} text-base`}>{productCopy.added}</Text>
                <Link href={links.bag}>
                  <Text className={`${body} min-h-11 py-3 text-base text-dir-accent-ink underline`}>{productCopy.viewBag}</Text>
                </Link>
              </View>
            ) : null}
          </View>

          <View className="gap-4 border-t border-dir-line pt-6">
            <Spec label={productCopy.viewInRoom} value={productCopy.viewInRoomNote} />
            <Spec label={productCopy.dimensionsLabel} value={formatDimensions(product.dimensionsMm)} />
            <Spec label={productCopy.deliveryLabel} value={productCopy.deliveryBody} />
          </View>
        </Section>
      </Main>
    </View>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <View className="gap-1">
      <Text className={`${body} text-sm font-medium`}>{label}</Text>
      <Text className={`${body} text-base leading-relaxed text-dir-muted`}>{value}</Text>
    </View>
  );
}

export function PlinthBag({ base, quoteAction }: { base: string; quoteAction: QuoteAction }) {
  const links = directionLinks(base);
  const { quote, pending, hydrated } = useBagQuote(quoteAction);
  const setQuantity = useBagStore((s) => s.setQuantity);
  const remove = useBagStore((s) => s.remove);
  const empty = hydrated && !pending && quote.lines.length === 0;
  return (
    <View className="min-h-screen w-full bg-dir-ground">
      <Masthead links={links} />
      <Main aria-busy={pending} className="w-full max-w-screen-xl gap-10 self-center px-4 pb-24 md:px-10 lg:flex-row lg:items-start">
        <Section aria-labelledby="plinth-bag" className="gap-6 lg:basis-8/12">
          <View className="flex-row items-baseline justify-between gap-4">
            <H1 id="plinth-bag" className={`${display} my-0 text-5xl`}>{bagCopy.heading}</H1>
            <Text className={`${body} tabular-nums text-base text-dir-muted`}>{pieceCount(quote.count)}</Text>
          </View>
          {empty ? (
            <View className="gap-4 border-t border-dir-line py-10">
              <Text className={`${display} text-3xl`}>{bagCopy.emptyHeading}</Text>
              <Text className={`${body} text-lg text-dir-muted`}>{bagCopy.emptyBody}</Text>
              <Link href={links.home}>
                <View className={`${action} self-start`}><Text className="font-dir-body text-base font-medium text-dir-on-accent">{bagCopy.emptyAction}</Text></View>
              </Link>
            </View>
          ) : (
            quote.lines.map((line) => (
              <View key={line.key} className="flex-row gap-4 border-t border-dir-line pt-6 md:gap-6">
                <Link href={links.product(line.product.slug)}>
                  <Photo image={productImage(line.product.slug, 'packshot')} alt={line.product.title} className="aspect-[4/5] w-24 bg-dir-well md:w-36" sizes="144px" />
                </Link>
                <View className="min-w-0 flex-1 gap-2">
                  <View className="gap-1 md:flex-row md:justify-between">
                    <Text className={`${display} text-2xl leading-tight`}>{line.product.title}</Text>
                    <Price money={line.total} className={`${body} text-lg`} />
                  </View>
                  <Text className={`${body} text-base text-dir-muted`}>{bagCopy.materialLabel}: {line.material.name}</Text>
                  <View className="flex-row flex-wrap items-center gap-4 pt-1">
                    <QuantityStepper quantity={line.quantity} label={line.product.title} onChange={(q) => setQuantity(line.product.slug, line.material.id, q)} />
                    <Pressable role="button" aria-label={`${bagCopy.remove}: ${line.product.title}`} onPress={() => remove(line.product.slug, line.material.id)} className="min-h-11 justify-center px-1">
                      <Text className={`${body} text-base underline`}>{bagCopy.remove}</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ))
          )}
        </Section>
        <Summary quote={quote} pending={pending} />
      </Main>
    </View>
  );
}

function Summary({ quote, pending }: { quote: ReturnType<typeof useBagQuote>['quote']; pending: boolean }) {
  return (
    <Section aria-label={bagCopy.subtotal} className="gap-4 bg-dir-raised p-6 lg:sticky lg:top-6 lg:min-w-0 lg:flex-1">
      <View className="flex-row items-baseline justify-between">
        <Text className={`${body} text-lg`}>{bagCopy.subtotal}</Text>
        <Price money={quote.subtotal} className={`${display} text-3xl`} />
      </View>
      <Row label={bagCopy.delivery} value={bagCopy.deliveryValue} />
      <Row label={bagCopy.tax} value={bagCopy.taxValue} />
      {pending ? <Text aria-live="polite" className={`${body} text-sm text-dir-muted`}>{bagCopy.updating}</Text> : null}
      <Pressable role="button" disabled aria-describedby="plinth-checkout-note" className={`${action} opacity-50`}>
        <Text className="font-dir-body text-base font-medium text-dir-on-accent">{bagCopy.checkout}</Text>
      </Pressable>
      <Text id="plinth-checkout-note" className={`${body} text-sm text-dir-muted`}>{bagCopy.checkoutNote}</Text>
    </Section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-4 border-t border-dir-line pt-3">
      <Text className={`${body} text-base`}>{label}</Text>
      <Text className={`${body} max-w-[60%] text-right text-base text-dir-muted`}>{value}</Text>
    </View>
  );
}
