'use client';
import { useRouteFinish } from '../../storefront/route-finish';
import { lazy, Suspense, use, useEffect, useId, useMemo } from 'react';
import { Platform } from 'react-native';
import { Button } from '@acme/ui/Button';
import { ErrorMessage } from '@acme/ui/ErrorMessage';
import { Lightbox, type LightboxImage } from '@acme/ui/Lightbox';
import { LinkButton } from '@acme/ui/LinkButton';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { FOCUS_RING, SWATCH_CHIP } from '@acme/ui/control-look';
import { SemanticSelect } from '@acme/ui/SemanticSelect';
import { Photo } from '@acme/ui/Photo';
import { StorefrontMediaMotion } from '../StorefrontMediaMotion';
import { NearViewportMedia } from '../NearViewportMedia';
import { H1, H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { SpatialWorkspaceContext } from '../shell/spatial-workspace-context';
import { useBusinessModule } from '../../business/modules-context';
import { initialChoice } from '../../storefront/picked-variant';
import { contentCopy } from '../../content/copy';
import type { Load } from '../../content/load';
import type { ImageRef } from '../../content/model';
import { SectionList } from '../../content/PageSections';
import { photoSize, photoSource } from '../../content/photo-source';
import { LoadFailed } from '../../content/load-failed';
import { PageSkeleton, ProductMissing } from '../../content/states';
import { entryPath } from '../../navigation/registry';
import { selectionStore } from '@acme/commerce/storefront/selection-store';
import { bagStore, useBag } from '../../storefront/bag';
import { productCopy } from '../../storefront/copy/product';
import { formatDimensions } from '../../storefront/dimensions';
import { formatMoney } from '../../storefront/money';
import { galleryForChoice, variantFor, type OptionView, type ProductDetail, type VariantView } from '../../storefront/product-detail';
import { useProduct } from '../../storefront/use-product';

// The Better Auth client and the wishlist store (about 40 kB gzip) load after
// the buy box is on screen; the box keeps the row's height meanwhile.
const ProductConciergeText = lazy(() => import('../inbox/ConciergeText').then((module) => ({ default: module.ProductConciergeText })));
const showProductConcierge = process.env.NEXT_PUBLIC_ATELIER_CONCIERGE_PRODUCT_TEXT === 'true'
  || process.env.EXPO_PUBLIC_ATELIER_CONCIERGE_PRODUCT_TEXT === 'true';

const WishlistToggle = lazy(() => import('./WishlistToggle').then((m) => ({ default: m.WishlistToggle })));

const display = 'font-display text-text';
const reading = 'font-sans text-text';

/**
 * A product's page. Payload supplies what the customer reads and sees; Medusa
 * what they pay and what is left (storefront/product-detail.ts). The buy box
 * sends a variant id and a quantity of one; the price shown is Medusa's
 * price for the chosen variant.
 */
function ConfigureLink({ detail, chosen }: { detail: ProductDetail; chosen: Readonly<Record<string, string>> }) {
  const enabled = useBusinessModule('configurator');
  const variant = variantFor(detail, chosen);
  const query = variant ? `?variant=${encodeURIComponent(variant.id)}` : '';
  return enabled ? <LinkButton variant="outline" href={`/products/${detail.content.handle}/configure${query}`} title="Configure" /> : null;
}

function ProductBody({ detail, requested }: { detail: ProductDetail; requested?: string }) {
  const product = detail.content;
  const buy = useInstanceStore<BuyState>(() => ({ chosen: initialChoice(detail, requested), added: false }));
  const chosen = useStore(buy, (state) => state.chosen);
  const gallery = galleryForChoice(detail, chosen);
  const [lead, ...rest] = gallery.images;
  const selectedSwatch = detail.options.flatMap((option) =>
    option.values.filter((value) => value.value === chosen[option.id] && value.swatch),
  )[0];
  // Clear an old cart error once per product, not when the same BuyBox moves
  // between inline content and the optional spatial panel.
  useEffect(() => { bagStore.getState().clearError(); }, []);
  const { canOpen, activePanelId, show, update, close } = use(SpatialWorkspaceContext);
  const panelId = useId();
  const panelOpen = activePanelId === panelId;
  const panel = useMemo(() => ({
    id: panelId,
    title: productCopy.configurationPanelTitle,
    closeLabel: productCopy.closeConfigurationPanel,
    content: (
      <>
        <Text className="font-display text-xl font-semibold text-text">{detail.content.title}</Text>
        <BuyBox detail={detail} store={buy} />
      </>
    ),
  }), [panelId, detail, buy]);
  useEffect(() => { update(panel); }, [update, panel]);
  useEffect(() => () => close(panelId), [close, panelId]);
  if (Platform.OS === 'web') return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      <WebProductBody detail={detail} store={buy} swatch={selectedSwatch} />
    </StorefrontPage>
  );
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
    <Main>
      <View className={panelOpen ? 'gap-10' : 'gap-10 lg:flex-row lg:items-start'}>
        <View className={panelOpen ? 'gap-6' : 'gap-6 lg:basis-7/12'}>
          {lead ? (
            <View className="relative gap-3">
              <View className="relative">
                <Photo image={photoSource(lead)} alt={lead.alt} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 64rem) 55vw, 100vw" priority />
                {selectedSwatch?.swatch ? (
                  <View className={`absolute bottom-4 right-4 w-24 md:w-32 ${SWATCH_CHIP.base} ${SWATCH_CHIP.rest}`}>
                    <Photo image={photoSource(selectedSwatch.swatch)} alt="" className={`aspect-square ${SWATCH_CHIP.photo}`} sizes="128px" />
                  </View>
                ) : null}
              </View>
              {selectedSwatch ? <Text className="font-sans text-sm text-text-muted">{productCopy.swatchNote(selectedSwatch.label, gallery.finishPhotoCount > 0)}</Text> : null}
            </View>
          ) : <P className="my-0 text-text-muted">{productCopy.galleryUnavailable}</P>}
          {product.model ? (
            <ConfigureLink detail={detail} chosen={chosen} />
          ) : null}
          {rest.map((image, i) => (
            <Photo key={i} image={photoSource(image)} alt={image.alt} className="aspect-[3/2] w-full bg-surface-sunken" sizes="(min-width: 64rem) 55vw, 100vw" />
          ))}
        </View>

        <Section aria-labelledby="product-title" className={panelOpen ? 'gap-6' : 'gap-6 lg:sticky lg:top-6 lg:min-w-0 lg:flex-1'}>
          {product.collection ? <Text className={`${reading} text-sm text-text-muted`}>{product.collection}</Text> : null}
          <H1 id="product-title" className={`${display} my-0 text-4xl font-bold leading-none md:text-5xl`}>{product.title}</H1>
          {canOpen && !panelOpen ? <Button title={productCopy.openConfigurationPanel} variant="outline" onPress={() => show(panel)} /> : null}
          {!panelOpen ? <BuyBox detail={detail} store={buy} /> : null}
          {showProductConcierge ? <Suspense fallback={null}><ProductConciergeText title={product.title} /></Suspense> : null}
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
    </StorefrontPage>
  );
}

function WebProductBody({ detail, store, swatch }: {
  detail: ProductDetail;
  store: ReturnType<typeof useInstanceStore<BuyState>>;
  swatch?: { label: string; swatch: ImageRef | null };
}) {
  const product = detail.content;
  const chosen = useStore(store, (state) => state.chosen);
  const choiceKey = variantFor(detail, chosen)?.id ?? JSON.stringify(chosen);
  const gallery = galleryForChoice(detail, chosen);
  const view = useInstanceStore<{ index: number; enlarged: boolean; choiceKey: string }>(() => ({ index: 0, enlarged: false, choiceKey }));
  const selection = useStore(view);
  useEffect(() => {
    if (view.getState().choiceKey !== choiceKey) view.setState({ choiceKey, index: 0, enlarged: false });
  }, [choiceKey, view]);
  // Reset the photo index and close any previous variant's lightbox without
  // remounting the option picker or losing keyboard focus.
  const index = selection.choiceKey === choiceKey ? Math.min(selection.index, Math.max(0, gallery.images.length - 1)) : 0;
  const enlarged = selection.choiceKey === choiceKey && selection.enlarged;
  const image = gallery.images[index];
  // The room section: the first landscape photograph in the gallery (a lifestyle shot), cropped 3:2.
  const room = gallery.images.find((photo) => {
    const size = photoSize(photo);
    return size !== null && size.width > size.height;
  });
  const sized = gallery.images.map((photo): string | LightboxImage => {
    const { src } = photoSource(photo);
    const size = photoSize(photo);
    // Only a remote photo can lack a size, and its source is a URL.
    return size ? { src, ...size, alt: photo.alt || product.title } : String(src);
  });
  return (
    <View className="mx-auto w-full max-w-[88rem] gap-10 px-4 pb-20 pt-5 md:gap-14 md:px-10 md:pt-8">
      <LinkButton variant="link" size="sm" href={entryPath('shop')} title={productCopy.backToShop} />
      <View className="grid w-full min-w-0 grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12">
        <Section aria-labelledby="product-title" className="min-w-0 gap-3 lg:col-start-2 lg:row-start-1">
          {product.collection ? <Text className="font-sans text-sm font-semibold text-text-muted">{product.collection}</Text> : null}
          <H1 id="product-title" className="my-0 font-display text-4xl font-bold leading-none text-text md:text-5xl">{product.title}</H1>
        </Section>
        <Section aria-label={productCopy.galleryLabel} className="min-w-0 gap-4 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {image ? (
            <View className="relative">
              <Pressable aria-label={productCopy.galleryEnlarge(index + 1)} onPress={() => view.setState({ choiceKey, index, enlarged: true })} className={`rounded-media ${FOCUS_RING}`}>
                <StorefrontMediaMotion mode="gallery" revision={index}>
                  <Photo image={photoSource(image)} alt={image.alt || product.title} className="aspect-[4/5] w-full max-h-[44rem] bg-surface-sunken" sizes="(min-width: 64rem) 55vw, 100vw" priority={index === 0} />
                </StorefrontMediaMotion>
              </Pressable>
              {index === 0 && swatch?.swatch ? (
                // A swatch identifies the finish; the gallery uses authored variant photography.
                <View aria-hidden className={`absolute bottom-4 right-4 w-24 md:w-32 ${SWATCH_CHIP.base} ${SWATCH_CHIP.rest}`}>
                  <Photo image={photoSource(swatch.swatch)} alt="" className={`aspect-square ${SWATCH_CHIP.photo}`} sizes="128px" />
                  <Text numberOfLines={1} className={SWATCH_CHIP.label}>{swatch.label}</Text>
                </View>
              ) : null}
            </View>
          ) : <View className="min-h-48 justify-center bg-surface-sunken px-6"><P className="my-0 text-text-muted">{productCopy.galleryUnavailable}</P></View>}
          {gallery.images.length > 1 ? (
            <View className="flex-row flex-wrap gap-3">
              {gallery.images.map((photo, photoIndex) => (
                <Pressable key={photoIndex} aria-label={productCopy.galleryPhoto(photoIndex + 1)} aria-pressed={photoIndex === index} onPress={() => view.setState({ choiceKey, index: photoIndex, enlarged: false })}
                  className={`w-16 md:w-20 ${SWATCH_CHIP.base} ${photoIndex === index ? SWATCH_CHIP.selected : SWATCH_CHIP.rest}`}>
                  <Photo image={photoSource(photo)} alt="" className={`aspect-square ${SWATCH_CHIP.photo}`} sizes="80px" />
                </Pressable>
              ))}
            </View>
          ) : null}
          {swatch ? <P aria-live="polite" className="my-0 font-sans text-sm text-text-muted">{productCopy.swatchNote(swatch.label, index < gallery.finishPhotoCount)}</P> : null}
          <Lightbox images={sized} initialIndex={index} open={enlarged} onClose={() => view.setState({ enlarged: false })} />
        </Section>
        <Section aria-label={productCopy.purchaseLabel} className="min-w-0 gap-7 border-t border-border pt-5 lg:col-start-2 lg:row-start-2">
          <BuyBox detail={detail} store={store} />
          {showProductConcierge ? <Suspense fallback={null}><ProductConciergeText title={product.title} /></Suspense> : null}
          {product.designNote ? <P className="my-0 font-sans text-base leading-relaxed text-text-muted">{product.designNote}</P> : null}
          <View className="gap-5 border-t border-border pt-6">
            {product.dimensionsMm ? <View className="gap-1"><Text className="font-sans text-sm font-semibold text-text">{contentCopy.dimensionsLabel}</Text><Text className="font-sans text-base text-text-muted">{formatDimensions(product.dimensionsMm)}</Text></View> : null}
            {product.care ? <View className="gap-1"><Text className="font-sans text-sm font-semibold text-text">{contentCopy.careLabel}</Text><Text className="font-sans text-base text-text-muted">{product.care}</Text></View> : null}
            <View className="gap-1"><Text className="font-sans text-sm font-semibold text-text">{productCopy.deliveryLabel}</Text><Text className="font-sans text-base text-text-muted">{productCopy.deliveryBody}</Text></View>
          </View>
        </Section>
      </View>
      {room ? (
        <Section aria-labelledby="product-room" className="gap-4">
          <H2 id="product-room" className={`${display} my-0 text-2xl font-semibold`}>{productCopy.roomHeading}</H2>
          <NearViewportMedia className="aspect-[3/2] w-full bg-surface-sunken">
            <Photo image={photoSource(room)} alt={room.alt || product.title} className="aspect-[3/2] w-full bg-surface-sunken" sizes="(min-width: 88rem) 84rem, 100vw" />
          </NearViewportMedia>
        </Section>
      ) : null}
      {!detail.catalogOnly ? <StickyBuyBar detail={detail} store={store} /> : null}
      {product.model ? <ConfigureLink detail={detail} chosen={chosen} /> : null}
      <SectionList sections={product.sections} />
    </View>
  );
}

/**
 * Web phones and tablets: price and Add to bag pinned to the bottom of the
 * screen while the product is in view, so the action is on the first screen
 * without pushing the photograph down. From `lg` the buy box beside the
 * gallery carries it instead.
 */
function StickyBuyBar({ detail, store }: { detail: ProductDetail; store: ReturnType<typeof useInstanceStore<BuyState>> }) {
  const chosen = useStore(store, (s) => s.chosen);
  const busy = useBag((s) => s.busy);
  const variant = variantFor(detail, chosen);
  const add = async () => {
    if (!variant?.available || busy) return;
    store.setState({ added: false });
    const ok = await bagStore.getState().add(variant.id, 1);
    store.setState({ added: ok });
  };
  return (
    <View className="sticky bottom-0 z-20 -mx-4 border-t border-border bg-surface-raised px-4 py-3 md:-mx-10 md:px-10 lg:hidden">
      <View className="flex-row items-center justify-between gap-4">
        <PriceLine detail={detail} variant={variant} />
        <Button title={busy ? productCopy.adding : productCopy.addToBag} disabled={!variant?.available} loading={busy} onPress={() => void add()} />
      </View>
    </View>
  );
}

function Main({ children }: { children: React.ReactNode }) {
  return <View className="w-full max-w-content-wide gap-16 self-center px-4 pb-24 pt-8 md:px-10">{children}</View>;
}

type BuyState = { chosen: Record<string, string>; added: boolean };

/** Options, price, stock and the one filled button on the page. */
function BuyBox({ detail, store }: { detail: ProductDetail; store: ReturnType<typeof useInstanceStore<BuyState>> }) {
  const chosen = useStore(store, (s) => s.chosen);
  const added = useStore(store, (s) => s.added);
  const busy = useBag((s) => s.busy);
  const error = useBag((s) => s.error);
  const variant = variantFor(detail, chosen);
  // The configurator and AR placement read this pick (M6), so a fabric chosen
  // here is the one they retexture with, and the one their bag button adds.
  const handle = detail.content.handle;
  useEffect(() => {
    if (variant) selectionStore.getState().select(handle, { variantId: variant.id, options: variant.options, optionValueIds: variant.optionValueIds });
  }, [handle, variant]);

  const add = async () => {
    if (!variant?.available || busy) return;
    store.setState({ added: false });
    const ok = await bagStore.getState().add(variant.id, 1);
    store.setState({ added: ok });
  };

  return (
    <View className="gap-6">
      {!detail.catalogOnly ? <PriceLine detail={detail} variant={variant} /> : null}
      {detail.options.map((option) => (
        <ProductOptionSelect
          key={option.id}
          option={option}
          value={chosen[option.id]}
          onChange={(value) => store.setState((s) => ({ chosen: { ...s.chosen, [option.id]: value }, added: false }))}
        />
      ))}
      {detail.catalogOnly ? <Text className={reading}>{productCopy.catalogOnly}</Text> : <StockLine variant={variant} />}
      <View className="gap-3">
        {/* On a web phone the sticky bar below carries this action, so the page keeps one solid button. */}
        {!detail.catalogOnly ? <View className={Platform.OS === 'web' ? 'hidden lg:flex' : ''}>
          <Button
            title={busy ? productCopy.adding : productCopy.addToBag}
            size="lg"
            fullWidth
            disabled={!variant?.available}
            loading={busy}
            onPress={() => void add()}
          />
        </View> : null}
        <View aria-live="polite" className="gap-2">
          {added ? (
            <View className="flex-row flex-wrap items-center gap-x-3">
              <Text className={`${reading} text-base`}>{productCopy.added}</Text>
              <LinkButton variant="link" href={entryPath('bag')} title={productCopy.viewBag} />
            </View>
          ) : null}
          <ErrorMessage message={error && !added ? (error.kind === 'refused' ? error.message : productCopy.addFailed) : undefined} />
        </View>
        {detail.id ? <Suspense fallback={<View aria-hidden className="min-h-11" />}><WishlistToggle productId={detail.id} /></Suspense> : null}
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

/** The selected finish and its texture stay visible when the picker is closed. */
function ProductOptionSelect({ option, value, onChange }: { option: OptionView; value: string | undefined; onChange: (value: string) => void }) {
  return (
    <SemanticSelect
      skin="semantic"
      label={option.title}
      value={value}
      options={option.values.map(({ value: item, label, swatch }) => ({
        value: item,
        label,
        preview: swatch ? <Photo rounded={false} image={photoSource(swatch)} alt="" className="h-full w-full bg-surface-sunken" sizes="40px" /> : null,
      }))}
      onValueChange={onChange}
    />
  );
}

export function ProductScreen({ handle, initial, requested }: { handle: string; requested?: string; initial?: Load<ProductDetail> }) {
  const routeFinish = useRouteFinish(requested);
  const { load, retry } = useProduct(handle, initial);
  if (load.state === 'ready') return <ProductBody key={handle + (routeFinish ?? '')} requested={routeFinish} detail={load.value} />;
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {load.state === 'missing' ? <ProductMissing /> : load.state === 'error' ? <LoadFailed onRetry={retry} /> : <PageSkeleton />}
    </StorefrontPage>
  );
}
