'use client';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { ErrorMessage, useInstanceStore, useStore } from '@acme/ui';
import { AddToBagOrigin, motionRecipes, SharedElementTarget, SwatchCrossfade } from '@acme/ui/motion-recipes';
import { SemanticSelect } from '@acme/ui/SemanticSelect';
import { Photo } from '@acme/ui/Photo';
import { StorefrontMediaMotion } from '../StorefrontMediaMotion';
import { H1, H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { ModelStage } from '../../content/ModelStage';
import { contentCopy } from '../../content/copy';
import type { Load } from '../../content/load';
import { SectionList } from '../../content/PageSections';
import { photoSource } from '../../content/photo-source';
import { LoadFailed, PageSkeleton, ProductMissing } from '../../content/states';
import { entryPath } from '../../navigation/registry';
import { selectionStore } from '@acme/commerce/storefront/selection-store';
import { bagStore, useBag } from '../../storefront/bag';
import { productCopy } from '../../storefront/copy/product';
import { formatDimensions } from '../../storefront/dimensions';
import { formatMoney } from '../../storefront/money';
import { choiceForMaterial, defaultChoice, MATERIAL_PARAM, materialOption, variantFor, type OptionValueView, type OptionView, type ProductDetail, type VariantView } from '../../storefront/product-detail';
import { useProduct } from '../../storefront/use-product';

// The Better Auth client and the wishlist store (about 40 kB gzip) load after
// the buy box is on screen; the box keeps the row's height meanwhile.
const WishlistToggle = lazy(() => import('./WishlistToggle').then((m) => ({ default: m.WishlistToggle })));

const display = 'font-display text-text';
const reading = 'font-sans text-text';
const action =
  'min-h-12 items-center justify-center self-start bg-cta px-7 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/**
 * A product's page. Payload supplies what the customer reads and sees; Medusa
 * what they pay and what is left (storefront/product-detail.ts). The buy box
 * sends a variant id and a quantity of one; the price shown is Medusa's
 * price for the chosen variant.
 */
function ProductBody({ detail, material }: { detail: ProductDetail; material?: MaterialParam }) {
  const product = detail.content;
  const [lead, ...rest] = product.gallery;
  const buy = useInstanceStore<BuyState>(() => ({ chosen: choiceForMaterial(detail, material?.value) ?? defaultChoice(detail), added: false }));
  useMaterialFromUrl(detail, buy, material);
  const chosen = useStore(buy, (state) => state.chosen);
  const selectedSwatch = detail.options.flatMap((option) =>
    option.values.filter((value) => value.value === chosen[option.id] && value.swatch),
  )[0];
  if (Platform.OS === 'web') return <WebProductBody detail={detail} store={buy} swatch={selectedSwatch} material={material} />;
  return (
    <Main>
      <View className="gap-10 lg:flex-row lg:items-start">
        <View className="gap-6 lg:basis-7/12">
          {lead ? (
            <View className="relative gap-3">
              <SharedElementTarget id={product.handle} className="w-full">
                <View className="relative">
                  <Photo image={photoSource(lead)} alt={lead.alt} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 64rem) 55vw, 100vw" priority />
                  {selectedSwatch?.swatch ? (
                    <View className="absolute bottom-4 right-4 w-24 border border-border bg-bg p-1 md:w-32">
                      <MaterialOnPackshot detail={detail} value={selectedSwatch.value} sizes="128px" />
                    </View>
                  ) : null}
                </View>
              </SharedElementTarget>
              {selectedSwatch ? <Text className="font-sans text-sm text-text-muted">{productCopy.swatchNote(selectedSwatch.label)}</Text> : null}
            </View>
          ) : null}
          {product.model ? (
            <Section aria-labelledby="product-model" className="gap-3">
              <H2 id="product-model" className={`${display} my-0 text-xl font-semibold`}>{contentCopy.modelHeading}</H2>
              <ModelStage model={product.model} title={product.title} />
            </Section>
          ) : null}
          {rest.map((image, i) => (
            <Photo key={i} image={photoSource(image)} alt={image.alt} className="aspect-[3/2] w-full bg-surface-sunken" sizes="(min-width: 64rem) 55vw, 100vw" />
          ))}
        </View>

        <Section aria-labelledby="product-title" className="gap-6 lg:sticky lg:top-6 lg:min-w-0 lg:flex-1">
          {product.collection ? <Text className={`${reading} text-sm text-text-muted`}>{product.collection}</Text> : null}
          <H1 id="product-title" className={`${display} my-0 text-4xl font-bold leading-none md:text-5xl`}>{product.title}</H1>
          <BuyBox detail={detail} store={buy} material={material} />
          <P className={`${reading} my-0 text-lg leading-relaxed`}>{product.designNote}</P>

          {product.dimensionsMm ? (
            <View className="gap-1">
              <Text className={`${reading} text-sm font-semibold`}>{contentCopy.dimensionsLabel}</Text>
              <Text className={`${reading} text-base text-text-muted`}>{formatDimensions(product.dimensionsMm)}</Text>
            </View>
          ) : null}

          {product.care ? (
            <View className="gap-1">
              <Text className={`${reading} text-sm font-semibold`}>{contentCopy.careLabel}</Text>
              <Text className={`${reading} text-base leading-relaxed text-text-muted`}>{product.care}</Text>
            </View>
          ) : null}

          <View className="gap-1 border-t border-border pt-6">
            <Text className={`${reading} text-sm font-semibold`}>{productCopy.deliveryLabel}</Text>
            <Text className={`${reading} text-base leading-relaxed text-text-muted`}>{productCopy.deliveryBody}</Text>
          </View>
        </Section>
      </View>
      <SectionList sections={product.sections} />
    </Main>
  );
}

function WebProductBody({ detail, store, swatch, material }: {
  detail: ProductDetail;
  store: ReturnType<typeof useInstanceStore<BuyState>>;
  swatch?: OptionValueView;
  material?: MaterialParam;
}) {
  const product = detail.content;
  const [index, setIndex] = useState(0);
  const image = product.gallery[index] ?? product.gallery[0];
  return (
    <View className="mx-auto w-full max-w-[88rem] gap-10 px-4 pb-20 pt-5 md:gap-14 md:px-10 md:pt-8">
      <Link href={entryPath('shop')} className="self-start py-2 font-sans text-sm text-text-muted underline decoration-border-strong underline-offset-4 hover:text-text">
        {productCopy.backToShop}
      </Link>
      <View className="grid w-full min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12">
        <Section aria-labelledby="product-title" className="min-w-0 gap-3 lg:col-start-2 lg:row-start-1">
          {product.collection ? <Text className="font-sans text-xs font-semibold uppercase tracking-widest text-accent">{product.collection}</Text> : null}
          <H1 id="product-title" className="my-0 font-display text-4xl font-bold leading-none text-text md:text-5xl">{product.title}</H1>
        </Section>
        <Section aria-label={productCopy.galleryLabel} className="min-w-0 gap-4 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {image ? (
            // The product card's photograph flies here (SharedElementSource on the card, same handle).
            <SharedElementTarget id={product.handle} className="w-full">
              <View className="relative bg-surface-sunken">
                <StorefrontMediaMotion mode="gallery" revision={index}>
                  <Photo image={photoSource(image)} alt={image.alt || product.title} className="aspect-[4/5] w-full max-h-[44rem] bg-surface-sunken" sizes="(min-width: 64rem) 55vw, 100vw" priority={index === 0} />
                </StorefrontMediaMotion>
                {index === 0 && swatch?.swatch ? (
                  <View className="absolute bottom-4 right-4 w-20 border border-border bg-surface-raised p-1 md:w-28">
                    <MaterialOnPackshot detail={detail} value={swatch.value} sizes="112px" />
                  </View>
                ) : null}
              </View>
            </SharedElementTarget>
          ) : <View className="min-h-48 justify-center bg-surface-sunken px-6"><P className="my-0 text-text-muted">{productCopy.galleryUnavailable}</P></View>}
          {product.gallery.length > 1 ? (
            <View className="flex-row flex-wrap gap-3">
              {product.gallery.map((photo, photoIndex) => (
                <Pressable key={photoIndex} aria-label={productCopy.galleryPhoto(photoIndex + 1)} aria-pressed={photoIndex === index} onPress={() => setIndex(photoIndex)}
                  className={`w-16 border p-1 focus-visible:outline-2 focus-visible:outline-focus md:w-20 ${photoIndex === index ? 'border-accent' : 'border-border'}`}>
                  <Photo image={photoSource(photo)} alt="" className="aspect-square w-full bg-surface-sunken" sizes="80px" />
                </Pressable>
              ))}
            </View>
          ) : null}
          {swatch ? <P aria-live="polite" className="my-0 font-sans text-sm text-text-muted">{productCopy.swatchNote(swatch.label)}</P> : null}
        </Section>
        <Section aria-label={productCopy.purchaseLabel} className="min-w-0 gap-7 border-t border-border pt-5 lg:col-start-2 lg:row-start-2">
          <BuyBox detail={detail} store={store} material={material} />
          {product.designNote ? <P className="my-0 font-sans text-base leading-relaxed text-text-muted">{product.designNote}</P> : null}
          <View className="gap-5 border-t border-border pt-6">
            {product.dimensionsMm ? <View className="gap-1"><Text className="font-sans text-sm font-semibold text-text">{contentCopy.dimensionsLabel}</Text><Text className="font-sans text-base text-text-muted">{formatDimensions(product.dimensionsMm)}</Text></View> : null}
            {product.care ? <View className="gap-1"><Text className="font-sans text-sm font-semibold text-text">{contentCopy.careLabel}</Text><Text className="font-sans text-base text-text-muted">{product.care}</Text></View> : null}
            <View className="gap-1"><Text className="font-sans text-sm font-semibold text-text">{productCopy.deliveryLabel}</Text><Text className="font-sans text-base text-text-muted">{productCopy.deliveryBody}</Text></View>
          </View>
        </Section>
      </View>
      {product.model ? <Section aria-labelledby="product-model" className="gap-3">
        <H2 id="product-model" className={`${display} my-0 text-2xl font-semibold`}>{contentCopy.modelHeading}</H2>
        <ModelStage model={product.model} title={product.title} />
      </Section> : null}
      <SectionList sections={product.sections} />
    </View>
  );
}

/**
 * The chosen material on the packshot. Changing the option crossfades the new
 * cloth in over the old one (SwatchCrossfade). The asset pack has one
 * packshot per piece, so the material changes in this layer on the packshot,
 * not in a re-shot packshot per cloth.
 */
function MaterialOnPackshot({ detail, value, sizes }: { detail: ProductDetail; value: string; sizes: string }) {
  const swatchFor = (key: string) => detail.options.flatMap((option) => option.values).find((v) => v.value === key && v.swatch)?.swatch ?? null;
  return (
    <SwatchCrossfade
      swatchKey={value}
      className="aspect-square w-full bg-surface-sunken"
      renderSwatch={(key) => {
        const swatch = swatchFor(key);
        return swatch ? <Photo image={photoSource(swatch)} alt="" className="h-full w-full" sizes={sizes} /> : null;
      }}
    />
  );
}

function Main({ children }: { children: React.ReactNode }) {
  return <View className="w-full max-w-content-wide gap-16 self-center px-4 pb-24 pt-8 md:px-10">{children}</View>;
}

type BuyState = { chosen: Record<string, string>; added: boolean };

/**
 * The material choice as a URL parameter, so a link or a reload keeps the
 * cloth (`?material=sage-wool`). The buy box's store stays the only state:
 * the URL is read into it and written from it. The app's route passes its
 * Expo Router param and setter; on web, with no route-supplied param, the
 * page reads `location.search` after hydration (a static page cannot read
 * search params on the server without dropping its server HTML) and writes
 * with `history.replaceState`, which Next's router follows.
 */
export interface MaterialParam {
  readonly value?: string;
  readonly set?: (material: string) => void;
}

function useMaterialFromUrl(detail: ProductDetail, store: ReturnType<typeof useInstanceStore<BuyState>>, material: MaterialParam | undefined) {
  useEffect(() => {
    if (Platform.OS !== 'web' || material?.value !== undefined) return;
    const next = choiceForMaterial(detail, new URLSearchParams(window.location.search).get(MATERIAL_PARAM));
    if (next) store.setState({ chosen: next, added: false });
  }, [detail, store, material?.value]);
}

function writeMaterial(material: MaterialParam | undefined, value: string) {
  if (material?.set) return material.set(value);
  if (Platform.OS !== 'web') return;
  const url = new URL(window.location.href);
  url.searchParams.set(MATERIAL_PARAM, value);
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

/** Options, price, stock and the one filled button on the page. */
function BuyBox({ detail, store, material }: { detail: ProductDetail; store: ReturnType<typeof useInstanceStore<BuyState>>; material?: MaterialParam }) {
  const materialId = materialOption(detail)?.id;
  const chosen = useStore(store, (s) => s.chosen);
  const added = useStore(store, (s) => s.added);
  const busy = useBag((s) => s.busy);
  const error = useBag((s) => s.error);
  const variant = variantFor(detail, chosen);
  // An error from a change made elsewhere (the bag screen) is not this page's.
  useEffect(() => {
    bagStore.getState().clearError();
  }, []);
  // The configurator and AR placement read this pick (M6), so a fabric chosen
  // here is the one they retexture with, and the one their bag button adds.
  const handle = detail.content.handle;
  const addOrigin = `add-to-bag-${handle}`;
  useEffect(() => {
    if (variant) selectionStore.getState().select(handle, { variantId: variant.id, options: variant.options, optionValueIds: variant.optionValueIds });
  }, [handle, variant]);

  const add = async () => {
    if (!variant?.available || busy) return;
    store.setState({ added: false });
    const ok = await bagStore.getState().add(variant.id, 1);
    store.setState({ added: ok });
    // The bag accepted the line: a token flies from the button to the bag count.
    if (ok) void motionRecipes.launchToBag(addOrigin);
  };

  return (
    <View className="gap-6">
      <PriceLine detail={detail} variant={variant} />
      {detail.options.map((option) => (
        <OptionPicker
          key={option.id}
          option={option}
          value={chosen[option.id]}
          onChange={(value) => {
            store.setState((s) => ({ chosen: { ...s.chosen, [option.id]: value }, added: false }));
            if (option.id === materialId) writeMaterial(material, value);
          }}
        />
      ))}
      <StockLine variant={variant} />
      <View className="gap-3">
        <AddToBagOrigin id={addOrigin} className="w-full">
          <Pressable
            role="button"
            aria-disabled={!variant?.available || busy}
            aria-busy={busy}
            onPress={() => void add()}
            className={`${action} self-stretch ${!variant?.available ? 'opacity-60' : ''}`}
          >
            <Text className="font-sans text-base font-semibold text-on-cta">{busy ? productCopy.adding : productCopy.addToBag}</Text>
          </Pressable>
        </AddToBagOrigin>
        <View aria-live="polite" className="gap-2">
          {added ? (
            <View className="flex-row flex-wrap items-center gap-x-3">
              <Text className={`${reading} text-base`}>{productCopy.added}</Text>
              <Link href={entryPath('bag')}>
                <View className="min-h-11 justify-center">
                  <Text className={`${reading} text-base font-semibold underline`}>{productCopy.viewBag}</Text>
                </View>
              </Link>
            </View>
          ) : null}
          <ErrorMessage message={error && !added ? (error.kind === 'refused' ? error.message : productCopy.addFailed) : undefined} />
        </View>
        <Suspense fallback={<View aria-hidden className="min-h-11" />}><WishlistToggle productId={detail.id} /></Suspense>
      </View>
    </View>
  );
}

function PriceLine({ detail, variant }: { detail: ProductDetail; variant: VariantView | null }) {
  const price = variant?.price ?? null;
  const from = !price && detail.priceFrom;
  return (
    <Text className="font-sans text-2xl font-medium tabular-nums lining-nums text-text">
      {price ? formatMoney(price) : from ? `${productCopy.fromPrefix} ${formatMoney(detail.priceFrom!)}` : productCopy.priceMissing}
    </Text>
  );
}

function StockLine({ variant }: { variant: VariantView | null }) {
  const text = !variant ? productCopy.unavailable : variant.stock === null ? productCopy.madeToOrder : variant.stock === 0 ? productCopy.soldOut : productCopy.inStock(variant.stock);
  return <Text className={`${reading} text-base text-text-muted`}>{text}</Text>;
}

function OptionPicker({ option, value, onChange }: { option: OptionView; value: string | undefined; onChange: (value: string) => void }) {
  return (
    <SemanticSelect
      skin="semantic"
      label={option.title}
      value={value}
      options={option.values.map(({ value: item, label, swatch }) => ({
        value: item,
        label,
        preview: swatch ? <Photo image={photoSource(swatch)} alt="" className="h-full w-full bg-surface-sunken" sizes="40px" /> : null,
      }))}
      onValueChange={onChange}
    />
  );
}

export function ProductScreen({ handle, initial, material }: { handle: string; initial?: Load<ProductDetail>; material?: MaterialParam }) {
  const { load, retry } = useProduct(handle, initial);
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {load.state === 'ready' ? <ProductBody detail={load.value} material={material} /> : load.state === 'missing' ? <ProductMissing /> : load.state === 'error' ? <LoadFailed onRetry={retry} /> : <PageSkeleton />}
    </StorefrontPage>
  );
}
