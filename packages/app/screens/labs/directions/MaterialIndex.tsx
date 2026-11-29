'use client';
import { Link } from 'solito/link';
import { heroImage, productImage, swatchImage } from '@acme/assets/images';
import { Photo } from '@acme/ui/Photo';
import { useInstanceStore, useStore } from '@acme/ui';
import { H1, H2, Header, Main, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { LEAD_PRODUCTS, MATERIALS, formatDimensions, type MaterialId, type Product } from '../../../storefront/catalog';
import { bagCopy, homeCopy, productCopy } from '../../../storefront/copy';
import { useBagStore } from '../../../storefront/bag-store';
import { BagLink, Price, QuantityStepper, pieceCount, useBagQuote, directionLinks, type DirectionLinks, type QuoteAction } from '../../../storefront/parts';
import { useProductChoice } from './choice';

// Direction C, "Index": a material library where you choose the cloth first
// and the furniture follows. Cool travertine ground, Archivo at two widths
// (expanded for names and headlines, normal for reading), sage wool as the
// accent. The signature is the material rail on the first screen: choose a
// cloth and the index below narrows to the pieces made in it.

const wide = 'font-dir-display text-dir-ink [font-stretch:125%]';
const type = 'font-dir-body text-dir-ink';
const action =
  'min-h-12 items-center justify-center bg-dir-accent px-7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dir-accent-ink hover:opacity-90';

function Masthead({ links }: { links: DirectionLinks }) {
  return (
    <Header className="w-full flex-row items-center justify-between border-b border-dir-line px-4 py-2 md:px-10">
      <Link href={links.home}>
        <Text className={`${wide} min-h-11 py-2 text-xl font-bold`}>ATELIER</Text>
      </Link>
      <BagLink href={links.bag} labelClassName={`${type} text-base`} />
    </Header>
  );
}

function MaterialTile({ id, selected, onSelect }: { id: MaterialId; selected: boolean; onSelect: () => void }) {
  const material = MATERIALS.find((m) => m.id === id);
  if (!material) return null;
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={material.name}
      onPress={onSelect}
      className={`w-28 shrink-0 snap-start gap-2 p-1 focus-visible:outline-2 focus-visible:outline-dir-accent-ink lg:w-auto lg:shrink lg:flex-1 ${selected ? 'bg-dir-raised' : 'hover:bg-dir-raised'}`}
    >
      <View className={`border-2 ${selected ? 'border-dir-accent-ink' : 'border-transparent'}`}>
        <Photo image={swatchImage(id)} alt="" className="aspect-square w-full bg-dir-well" sizes="(min-width: 64rem) 10vw, 112px" />
      </View>
      <Text className={`${type} px-1 pb-1 text-sm ${selected ? 'font-semibold' : ''}`}>{material.name}</Text>
    </Pressable>
  );
}

function IndexCard({ product, links, priority }: { product: Product; links: DirectionLinks; priority?: boolean }) {
  return (
    <Link href={links.product(product.slug)}>
      <View className="group w-full gap-3">
        <Photo image={productImage(product.slug, 'packshot')} alt={`${product.title}, ${productCopy.galleryPackshot}`} className="aspect-[4/5] w-full bg-dir-well" sizes="(min-width: 64rem) 30vw, (min-width: 30rem) 45vw, 92vw" priority={priority} />
        <View className="gap-1">
          <Text className={`${wide} text-lg font-semibold leading-tight group-hover:underline`}>{product.title}</Text>
          <View className="flex-row items-baseline justify-between gap-3">
            <Text className={`${type} text-sm text-dir-muted`}>{product.collection}</Text>
            <Price money={product.priceFrom} from className={`${type} text-base`} />
          </View>
        </View>
      </View>
    </Link>
  );
}

export function IndexHome({ base }: { base: string }) {
  const links = directionLinks(base);
  const filter = useInstanceStore<{ material: MaterialId | null }>(() => ({ material: null }));
  const material = useStore(filter, (s) => s.material);
  const shown = material ? LEAD_PRODUCTS.filter((p) => p.materials.some((m) => m.id === material)) : LEAD_PRODUCTS;
  const name = MATERIALS.find((m) => m.id === material)?.name;
  return (
    <View className="min-h-screen w-full bg-dir-ground">
      <Masthead links={links} />
      <Main className="w-full">
        <Photo image={heroImage('home-hero')} alt={homeCopy.heroImageAlt} className="aspect-[4/5] w-full bg-dir-well sm:aspect-[21/9]" sizes="100vw" priority />
        <Section aria-labelledby="index-materials" className="relative mx-4 -mt-16 gap-6 bg-dir-raised px-4 pb-6 pt-6 sm:-mt-20 md:mx-10 md:bg-dir-ground md:px-8 md:pt-10">
          <View className="gap-4 md:flex-row md:items-end md:justify-between md:gap-12">
            <H1 id="index-materials" className={`${wide} my-0 max-w-[16ch] text-4xl font-bold leading-none md:text-7xl`}>{homeCopy.materialsHeading}</H1>
            <P className={`${type} my-0 max-w-content-narrow text-base leading-relaxed text-dir-muted md:pb-2`}>{homeCopy.materialsBody}</P>
          </View>
          <View role="radiogroup" aria-labelledby="index-materials" className="-mx-1 snap-x flex-row gap-2 overflow-x-auto scroll-px-1 pb-2 pr-12 lg:overflow-visible lg:pr-0">
            {MATERIALS.map((m) => (
              <MaterialTile key={m.id} id={m.id} selected={material === m.id} onSelect={() => filter.setState({ material: material === m.id ? null : m.id })} />
            ))}
          </View>
        </Section>

        <Section aria-labelledby="index-lead" className="w-full gap-6 px-4 pb-16 md:px-10">
          <View className="flex-row flex-wrap items-baseline justify-between gap-3 border-t border-dir-line pt-5">
            <H2 id="index-lead" aria-live="polite" className={`${wide} my-0 text-2xl font-semibold`}>
              {name ? `${homeCopy.materialsShowing} ${name.toLowerCase()}` : homeCopy.leadHeading}
            </H2>
            {material ? (
              <Pressable role="button" onPress={() => filter.setState({ material: null })} className="min-h-11 justify-center">
                <Text className={`${type} text-base text-dir-accent-ink underline`}>{homeCopy.materialsClear}</Text>
              </Pressable>
            ) : null}
          </View>
          <View className="gap-y-10 sm:-mx-3 sm:flex-row sm:flex-wrap">
            {shown.map((product) => (
              <View key={product.slug} className="sm:w-1/2 sm:px-3 lg:w-1/3"><IndexCard product={product} links={links} /></View>
            ))}
          </View>
        </Section>

        <Section aria-labelledby="index-service" className="w-full gap-6 px-4 pb-24 md:px-10">
          <Photo image={heroImage('collection-dining-hero')} alt={`${LEAD_PRODUCTS[3]?.title ?? ''}, ${productCopy.galleryLifestyle}`} className="aspect-[4/3] w-full bg-dir-well md:aspect-video" sizes="100vw" />
          <View className="gap-3 md:flex-row md:gap-12">
            <H2 id="index-service" className={`${wide} my-0 text-3xl font-bold md:basis-1/3`}>{homeCopy.serviceHeading}</H2>
            <P className={`${type} my-0 max-w-content-measure text-lg leading-relaxed text-dir-muted md:basis-2/3`}>{homeCopy.serviceBody}</P>
          </View>
        </Section>
      </Main>
    </View>
  );
}

export function IndexProduct({ product, base }: { product: Product; base: string }) {
  const links = directionLinks(base);
  const choice = useProductChoice(product);
  const selected = product.materials.find((m) => m.id === choice.material);
  return (
    <View className="min-h-screen w-full bg-dir-ground">
      <Masthead links={links} />
      <Main className="w-full gap-10 px-4 pb-24 pt-8 md:px-10 lg:flex-row lg:items-start">
        <View className="lg:basis-7/12">
          <View className="relative">
          <Photo image={productImage(product.slug, 'packshot')} alt={`${product.title}, ${productCopy.galleryPackshot}`} className="aspect-[4/5] w-full bg-dir-well" sizes="(min-width: 64rem) 55vw, 100vw" priority />
          {selected ? (
            <View className="absolute -bottom-6 right-4 w-28 border-4 border-dir-ground md:w-44">
              <Photo image={swatchImage(selected.id)} alt={selected.name} className="aspect-square w-full bg-dir-well" sizes="176px" />
            </View>
          ) : null}
          </View>
          {selected ? <Text className={`${type} mt-9 max-w-content-measure text-sm text-dir-muted`}>{productCopy.swatchNote(selected.name)}</Text> : null}
          <Photo image={productImage(product.slug, 'lifestyle')} alt={`${product.title}, ${productCopy.galleryLifestyle}`} className="mt-10 hidden aspect-[3/2] w-full bg-dir-well lg:flex" sizes="55vw" />
        </View>

        <Section aria-labelledby="index-title" className="gap-6 lg:sticky lg:top-6 lg:min-w-0 lg:flex-1">
          <Text className={`${type} text-sm text-dir-muted`}>{productCopy.collectionLabel}: {product.collection}</Text>
          <H1 id="index-title" className={`${wide} my-0 text-4xl font-bold leading-none md:text-5xl`}>{product.title}</H1>
          <Price money={product.priceFrom} from className={`${type} text-2xl font-medium`} />
          <P className={`${type} my-0 text-lg leading-relaxed`}>{product.designNote}</P>

          <View role="radiogroup" aria-label={productCopy.materialLabel} className="border-t border-dir-line">
            {product.materials.map((m) => {
              const on = m.id === choice.material;
              return (
                <Pressable
                  key={m.id}
                  role="radio"
                  aria-checked={on}
                  onPress={() => choice.select(m.id)}
                  className={`min-h-14 flex-row items-center gap-4 border-b border-dir-line px-1 focus-visible:outline-2 focus-visible:outline-dir-accent-ink ${on ? 'bg-dir-raised' : 'hover:bg-dir-raised'}`}
                >
                  <Photo image={swatchImage(m.id)} alt="" className="h-10 w-10 bg-dir-well" sizes="40px" />
                  <Text className={`${type} flex-1 text-base ${on ? 'font-semibold' : ''}`}>{m.name}</Text>
                  {on ? <Text className={`${type} text-sm text-dir-muted`}>{productCopy.materialSelected}</Text> : null}
                </Pressable>
              );
            })}
          </View>

          <View className="gap-3">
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

          <View className="gap-4">
            {[
              [productCopy.viewInRoom, productCopy.viewInRoomNote],
              [productCopy.dimensionsLabel, formatDimensions(product.dimensionsMm)],
              [productCopy.deliveryLabel, productCopy.deliveryBody],
            ].map(([label, value]) => (
              <View key={label} className="gap-1">
                <Text className={`${type} text-sm font-semibold`}>{label}</Text>
                <Text className={`${type} text-base leading-relaxed text-dir-muted`}>{value}</Text>
              </View>
            ))}
          </View>
          <Photo image={productImage(product.slug, 'lifestyle')} alt={`${product.title}, ${productCopy.galleryLifestyle}`} className="aspect-[3/2] w-full bg-dir-well lg:hidden" sizes="100vw" />
        </Section>
      </Main>
    </View>
  );
}

export function IndexBag({ base, quoteAction }: { base: string; quoteAction: QuoteAction }) {
  const links = directionLinks(base);
  const { quote, pending, hydrated } = useBagQuote(quoteAction);
  const setQuantity = useBagStore((s) => s.setQuantity);
  const remove = useBagStore((s) => s.remove);
  const empty = hydrated && !pending && quote.lines.length === 0;
  return (
    <View className="min-h-screen w-full bg-dir-ground">
      <Masthead links={links} />
      <Main aria-busy={pending} className="w-full max-w-content-wide gap-8 self-center px-4 pb-24 pt-8 md:px-10">
        <View className="flex-row items-baseline justify-between gap-4">
          <H1 className={`${wide} my-0 text-4xl font-bold md:text-5xl`}>{bagCopy.heading}</H1>
          <Text className={`${type} tabular-nums text-base text-dir-muted`}>{pieceCount(quote.count)}</Text>
        </View>
        {empty ? (
          <View className="gap-4 border-t border-dir-line py-8">
            <Text className={`${wide} text-2xl font-semibold`}>{bagCopy.emptyHeading}</Text>
            <Text className={`${type} text-lg text-dir-muted`}>{bagCopy.emptyBody}</Text>
            <Link href={links.home}><View className={`${action} self-start`}><Text className="font-dir-body text-base font-semibold text-dir-on-accent">{bagCopy.emptyAction}</Text></View></Link>
          </View>
        ) : (
          <View className="border-t border-dir-line">
            {quote.lines.map((line) => (
              <View key={line.key} className="flex-row gap-4 border-b border-dir-line py-5">
                <View className="relative w-24 self-start md:w-32">
                  <Photo image={productImage(line.product.slug, 'packshot')} alt={line.product.title} className="aspect-[4/5] w-full bg-dir-well" sizes="128px" />
                  <View className="absolute -bottom-2 -right-2 w-10 border-2 border-dir-ground md:w-12">
                    <Photo image={swatchImage(line.material.id)} alt="" className="aspect-square w-full" sizes="48px" />
                  </View>
                </View>
                <View className="min-w-0 flex-1 gap-2">
                  <View className="gap-1 md:flex-row md:items-baseline md:justify-between">
                    <Link href={links.product(line.product.slug)}><Text className={`${wide} text-lg font-semibold`}>{line.product.title}</Text></Link>
                    <Price money={line.total} className={`${type} text-lg font-medium`} />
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
        <Section aria-label={bagCopy.subtotal} className="gap-3 bg-dir-raised p-6 md:ml-auto md:w-[28rem]">
          <View className="flex-row items-baseline justify-between">
            <Text className={`${type} text-lg font-semibold`}>{bagCopy.subtotal}</Text>
            <Price money={quote.subtotal} className={`${type} text-3xl font-semibold`} />
          </View>
          {[[bagCopy.delivery, bagCopy.deliveryValue], [bagCopy.tax, bagCopy.taxValue]].map(([label, value]) => (
            <View key={label} className="flex-row justify-between gap-4 border-t border-dir-line pt-3">
              <Text className={`${type} text-base`}>{label}</Text>
              <Text className={`${type} max-w-[60%] text-right text-base text-dir-muted`}>{value}</Text>
            </View>
          ))}
          {pending ? <Text aria-live="polite" className={`${type} text-sm text-dir-muted`}>{bagCopy.updating}</Text> : null}
          <Pressable role="button" disabled aria-describedby="index-checkout-note" className="min-h-12 items-center justify-center border border-dir-muted px-7">
            <Text className="font-dir-body text-base font-semibold text-dir-muted">{bagCopy.checkout}</Text>
          </Pressable>
          <Text id="index-checkout-note" className={`${type} text-sm text-dir-muted`}>{bagCopy.checkoutNote}</Text>
        </Section>
      </Main>
    </View>
  );
}
