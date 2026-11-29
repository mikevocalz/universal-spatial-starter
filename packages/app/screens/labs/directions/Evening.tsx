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

// Direction B, "Evening": the showroom at seven in the evening, lamps on.
// Espresso ground, one grotesque (Hanken Grotesk) carrying everything through
// weight alone, cognac as the accent. Rooms lead: the lifestyle photograph is
// the page, and type sits inside the lamplight on it. Packshots appear only
// where a buyer compares.

const type = 'font-dir-body text-dir-ink';
const action =
  'min-h-12 items-center justify-center bg-dir-accent px-7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dir-ink hover:opacity-90';
// The scrim belongs to the photograph: it deepens the bottom third where the
// type sits, in the ground's own espresso, so text holds contrast on any room.
const scrim = 'absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-dir-ground via-dir-ground/70 to-transparent';

function Masthead({ links, over }: { links: DirectionLinks; over?: boolean }) {
  return (
    <Header className={`z-10 w-full flex-row items-center justify-between px-4 py-3 md:px-10 ${over ? 'absolute left-0 right-0 top-0' : ''}`}>
      <Link href={links.home}>
        <Text className={`${type} min-h-11 py-2 text-xl font-semibold tracking-[0.2em]`}>ATELIER</Text>
      </Link>
      <BagLink href={links.bag} labelClassName={`${type} text-base`} />
    </Header>
  );
}

function RoomCard({ product, links, large }: { product: Product; links: DirectionLinks; large?: boolean }) {
  return (
    <Link href={links.product(product.slug)}>
      <View className="group relative w-full overflow-hidden">
        <Photo
          image={productImage(product.slug, 'lifestyle')}
          alt={`${product.title}, ${productCopy.galleryLifestyle}`}
          className={`w-full bg-dir-well ${large ? 'aspect-[4/5] md:aspect-[3/2]' : 'aspect-[4/5]'}`}
          sizes={large ? '(min-width: 48rem) 66vw, 100vw' : '(min-width: 48rem) 33vw, 100vw'}
        />
        <View aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-dir-ground/90 to-transparent" />
        <View className="absolute bottom-0 left-0 right-0 gap-1 p-5">
          <Text className={`${type} ${large ? 'text-3xl' : 'text-xl'} font-semibold leading-tight group-hover:underline`}>{product.title}</Text>
          <Price money={product.priceFrom} from className={`${type} text-base text-dir-muted`} />
        </View>
      </View>
    </Link>
  );
}

export function EveningHome({ base }: { base: string }) {
  const links = directionLinks(base);
  const [first, second, ...rest] = LEAD_PRODUCTS;
  return (
    <View className="min-h-screen w-full bg-dir-ground">
      <Main className="w-full">
        <Section className="relative min-h-[85svh] w-full justify-end">
          <Photo image={heroImage('showroom-hero')} alt={homeCopy.heroBody} className="absolute inset-0 bg-dir-well" sizes="100vw" priority />
          <View aria-hidden className={scrim} />
          <Masthead links={links} over />
          <View className="relative max-w-content-wide gap-5 px-4 pb-12 md:px-10 md:pb-20">
            <H1 className={`${type} my-0 max-w-[14ch] text-6xl font-extrabold leading-[0.95] tracking-tight md:text-8xl`}>{homeCopy.heroHeading}</H1>
            <P className={`${type} my-0 max-w-content-measure text-lg leading-relaxed text-dir-muted`}>{homeCopy.heroBody}</P>
            <View className="flex-row">
              <Link href={links.product('arc-sofa')}>
                <View className={action}>
                  <Text className="font-dir-body text-base font-semibold text-dir-on-accent">{homeCopy.heroAction}</Text>
                </View>
              </Link>
            </View>
          </View>
        </Section>

        <Section aria-labelledby="evening-lead" className="w-full gap-6 px-4 py-16 md:px-10">
          <H2 id="evening-lead" className={`${type} my-0 text-3xl font-bold md:text-4xl`}>{homeCopy.leadHeading}</H2>
          <View className="gap-4 md:flex-row">
            {first ? <View className="md:basis-2/3"><RoomCard product={first} links={links} large /></View> : null}
            {second ? <View className="md:basis-1/3"><RoomCard product={second} links={links} /></View> : null}
          </View>
          <View className="gap-4 sm:flex-row sm:flex-wrap">
            {rest.map((product) => (
              <View key={product.slug} className="sm:grow sm:basis-[40%] lg:basis-[20%]"><RoomCard product={product} links={links} /></View>
            ))}
          </View>
        </Section>

        <Section aria-labelledby="evening-service" className="w-full max-w-content-wide gap-4 px-4 pb-24 md:px-10">
          <H2 id="evening-service" className={`${type} my-0 text-3xl font-bold`}>{homeCopy.serviceHeading}</H2>
          <P className={`${type} my-0 max-w-content-measure text-lg leading-relaxed text-dir-muted`}>{homeCopy.serviceBody}</P>
        </Section>
      </Main>
    </View>
  );
}

export function EveningProduct({ product, base }: { product: Product; base: string }) {
  const links = directionLinks(base);
  const choice = useProductChoice(product);
  const selected = product.materials.find((m) => m.id === choice.material);
  return (
    <View className="min-h-screen w-full bg-dir-ground">
      <Main className="w-full">
        <Section className="relative w-full">
          <Photo image={productImage(product.slug, 'lifestyle')} alt={`${product.title}, ${productCopy.galleryLifestyle}`} className="aspect-[4/5] w-full bg-dir-well md:aspect-[21/9]" sizes="100vw" priority />
          <View aria-hidden className={scrim} />
          <Masthead links={links} over />
          <View className="absolute bottom-0 left-0 right-0 gap-2 px-4 pb-8 md:px-10">
            <Text className={`${type} text-base text-dir-muted`}>{product.collection}</Text>
            <H1 className={`${type} my-0 text-5xl font-extrabold leading-none tracking-tight md:text-7xl`}>{product.title}</H1>
          </View>
        </Section>

        <View className="w-full gap-10 px-4 py-10 md:flex-row md:px-10">
          <Photo image={productImage(product.slug, 'packshot')} alt={`${product.title}, ${productCopy.galleryPackshot}`} className="aspect-[4/5] w-full bg-dir-well md:basis-5/12" sizes="(min-width: 48rem) 40vw, 100vw" />
          <Section aria-label={product.title} className="gap-6 md:basis-7/12">
            <Price money={product.priceFrom} from className={`${type} text-3xl font-semibold`} />
            <P className={`${type} my-0 max-w-content-measure text-lg leading-relaxed text-dir-muted`}>{product.designNote}</P>
            <View className="gap-3">
              <Text className={`${type} text-base`}>
                {productCopy.materialLabel}: <Text className={`${type} text-base font-semibold`}>{selected?.name}</Text>
              </Text>
              <View role="radiogroup" aria-label={productCopy.materialLabel} className="flex-row flex-wrap gap-3">
                {product.materials.map((m) => (
                  <SwatchButton key={m.id} material={m} size="lg" shape="square" selected={m.id === choice.material} onSelect={() => choice.select(m.id)} />
                ))}
              </View>
            </View>
            <View className="gap-3 sm:flex-row sm:items-center">
              <Pressable role="button" onPress={choice.addToBag} className={action}>
                <Text className="font-dir-body text-base font-semibold text-dir-on-accent">{productCopy.addToBag}</Text>
              </Pressable>
              {choice.added ? (
                <View aria-live="polite" className="flex-row flex-wrap items-center gap-3">
                  <Text className={`${type} text-base`}>{productCopy.added}</Text>
                  <Link href={links.bag}><Text className={`${type} min-h-11 py-3 text-base text-dir-accent-ink underline`}>{productCopy.viewBag}</Text></Link>
                </View>
              ) : null}
            </View>
            <View className="gap-4 border-t border-dir-line pt-6">
              {[
                [productCopy.viewInRoom, productCopy.viewInRoomNote],
                [productCopy.dimensionsLabel, formatDimensions(product.dimensionsMm)],
                [productCopy.deliveryLabel, productCopy.deliveryBody],
              ].map(([label, value]) => (
                <View key={label} className="gap-1 sm:flex-row sm:gap-6">
                  <Text className={`${type} text-base font-semibold sm:w-44`}>{label}</Text>
                  <Text className={`${type} flex-1 text-base leading-relaxed text-dir-muted`}>{value}</Text>
                </View>
              ))}
            </View>
          </Section>
        </View>
      </Main>
    </View>
  );
}

export function EveningBag({ base, quoteAction }: { base: string; quoteAction: QuoteAction }) {
  const links = directionLinks(base);
  const { quote, pending, hydrated } = useBagQuote(quoteAction);
  const setQuantity = useBagStore((s) => s.setQuantity);
  const remove = useBagStore((s) => s.remove);
  const empty = hydrated && !pending && quote.lines.length === 0;
  return (
    <View className="min-h-screen w-full bg-dir-ground">
      <Masthead links={links} />
      <Main aria-busy={pending} className="w-full max-w-content-wide gap-8 self-center px-4 pb-24 md:px-10">
        <View className="flex-row items-baseline justify-between gap-4">
          <H1 className={`${type} my-0 text-5xl font-extrabold tracking-tight`}>{bagCopy.heading}</H1>
          <Text className={`${type} tabular-nums text-base text-dir-muted`}>{pieceCount(quote.count)}</Text>
        </View>
        {empty ? (
          <View className="gap-4 py-8">
            <Text className={`${type} text-2xl font-bold`}>{bagCopy.emptyHeading}</Text>
            <Text className={`${type} text-lg text-dir-muted`}>{bagCopy.emptyBody}</Text>
            <Link href={links.home}><View className={`${action} self-start`}><Text className="font-dir-body text-base font-semibold text-dir-on-accent">{bagCopy.emptyAction}</Text></View></Link>
          </View>
        ) : (
          <View className="gap-4">
            {quote.lines.map((line) => (
              <View key={line.key} className="gap-4 bg-dir-raised p-4 sm:flex-row">
                <Photo image={productImage(line.product.slug, 'lifestyle')} alt={line.product.title} className="aspect-[3/2] w-full bg-dir-well sm:w-56" sizes="(min-width: 40rem) 224px, 100vw" />
                <View className="min-w-0 flex-1 gap-2">
                  <View className="flex-row items-baseline justify-between gap-3">
                    <Link href={links.product(line.product.slug)}><Text className={`${type} text-xl font-bold`}>{line.product.title}</Text></Link>
                    <Price money={line.total} className={`${type} text-xl font-semibold`} />
                  </View>
                  <Text className={`${type} text-base text-dir-muted`}>{bagCopy.materialLabel}: {line.material.name}</Text>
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
        <Section aria-label={bagCopy.subtotal} className="gap-3 border-t border-dir-line pt-6 md:ml-auto md:w-[28rem]">
          <View className="flex-row items-baseline justify-between">
            <Text className={`${type} text-lg font-semibold`}>{bagCopy.subtotal}</Text>
            <Price money={quote.subtotal} className={`${type} text-3xl font-bold`} />
          </View>
          {[[bagCopy.delivery, bagCopy.deliveryValue], [bagCopy.tax, bagCopy.taxValue]].map(([label, value]) => (
            <View key={label} className="flex-row justify-between gap-4">
              <Text className={`${type} text-base`}>{label}</Text>
              <Text className={`${type} max-w-[60%] text-right text-base text-dir-muted`}>{value}</Text>
            </View>
          ))}
          {pending ? <Text aria-live="polite" className={`${type} text-sm text-dir-muted`}>{bagCopy.updating}</Text> : null}
          <Pressable role="button" disabled aria-describedby="evening-checkout-note" className={`${action} opacity-50`}>
            <Text className="font-dir-body text-base font-semibold text-dir-on-accent">{bagCopy.checkout}</Text>
          </Pressable>
          <Text id="evening-checkout-note" className={`${type} text-sm text-dir-muted`}>{bagCopy.checkoutNote}</Text>
        </Section>
      </Main>
    </View>
  );
}
