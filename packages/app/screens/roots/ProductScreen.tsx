'use client';
import { lazy, Suspense, useEffect } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { ErrorMessage, useInstanceStore, useStore } from '@acme/ui';
import { AddToBagOrigin, ImageReveal, motionRecipes, SharedElementTarget, SwatchCrossfade } from '@acme/ui/motion-recipes';
import { Photo } from '@acme/ui/Photo';
import { SemanticSelect } from '@acme/ui/SemanticSelect';
import { H1, H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { ModelStage } from '../../content/ModelStage';
import { useModelCloth } from '../../content/model-cloth';
import type { Load } from '../../content/load';
import { SectionList } from '../../content/PageSections';
import { photoSource } from '../../content/photo-source';
import { entryPath } from '../../navigation/registry';
import { selectionStore } from '@acme/commerce/storefront/selection-store';
import { BookSkeleton, display, displaySize, filled, isMaterialId, materialOf, Packshot, Price, reading, spec, SpecRow, StorefrontState, swatchOf, textLink, useFamily, useOnline } from '../../storefront/book/parts';
import { bagStore, useBag } from '../../storefront/bag';
import { collectionHandle } from '../../storefront/collection';
import { formatDimensions } from '../../storefront/dimensions';
import type { MaterialId } from '../../storefront/materials';
import { choiceForMaterial, defaultChoice, MATERIAL_PARAM, materialOption, variantFor, type OptionView, type ProductDetail, type VariantView } from '../../storefront/product-detail';
import { fill } from '../../storefront/copy-model';
import { useCopy } from '../../storefront/storefront-copy';
import { useProduct } from '../../storefront/use-product';

// The Better Auth client and the wishlist store (about 40 kB gzip) load after
// the buy box is on screen; the box keeps the row's height meanwhile.
const WishlistToggle = lazy(() => import('./WishlistToggle').then((m) => ({ default: m.WishlistToggle })));

const web = Platform.OS === 'web';

type BuyState = { chosen: Record<string, string>; added: boolean };
type BuyStore = ReturnType<typeof useInstanceStore<BuyState>>;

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

function useMaterialFromUrl(detail: ProductDetail, store: BuyStore, material: MaterialParam | undefined) {
  useEffect(() => {
    if (!web || material?.value !== undefined) return;
    const next = choiceForMaterial(detail, new URLSearchParams(window.location.search).get(MATERIAL_PARAM));
    if (next) store.setState({ chosen: next, added: false });
  }, [detail, store, material?.value]);
}

function writeMaterial(material: MaterialParam | undefined, value: string) {
  if (material?.set) return material.set(value);
  if (!web) return;
  const url = new URL(window.location.href);
  url.searchParams.set(MATERIAL_PARAM, value);
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

const pick = (detail: ProductDetail, view: 'packshot' | 'lifestyle') =>
  detail.content.gallery.find((image) => (image.kind === 'bundled' ? image.key : image.url).includes(view)) ?? null;

/**
 * The plate (critic round 1, change 1): the chosen cloth is the ground of the
 * gallery, edge to edge on a phone and out to the window's left edge on a
 * wide screen, and the packshot is laid over it, crossing the cloth's lower
 * edge onto the page. Choosing a cloth crossfades the ground
 * (SwatchCrossfade). The packshot is the one photograph the pack has; the
 * note under it says which cloth it shows.
 */
function Plate({ detail, cloth, photographedIn }: { detail: ProductDetail; cloth: MaterialId | null; photographedIn: string | null }) {
  const copy = useCopy('product');
  const { title, handle } = detail.content;
  const packshot = pick(detail, 'packshot') ?? detail.content.gallery[0] ?? null;
  const name = materialOf(cloth)?.name;
  return (
    <View className="w-full gap-4">
      <View className="relative -mx-4 pb-[34%] md:-mx-10 md:pb-[22%] lg:mx-0 lg:-ml-10">
        {cloth ? (
          <SwatchCrossfade
            swatchKey={cloth}
            className="aspect-square w-full lg:aspect-[4/5]"
            renderSwatch={(key) => <Photo image={swatchOf(key as MaterialId)} alt="" className="h-full w-full bg-surface-sunken" sizes="(min-width: 64rem) 58vw, 100vw" priority />}
          />
        ) : (
          <View className="aspect-square w-full bg-surface-sunken lg:aspect-[4/5]" />
        )}
        <View className="absolute bottom-0 right-4 w-[58%] bg-surface-raised p-1.5 md:right-10 md:w-[46%] md:p-2 lg:right-0 lg:w-[44%]">
          <SharedElementTarget id={handle} className="w-full">
            <Packshot image={packshot} alt={fill(copy.packshotAlt, { piece: title })} sizes="(min-width: 64rem) 26vw, 58vw" priority />
          </SharedElementTarget>
        </View>
      </View>
      <View className="gap-1">
        {name ? <Text aria-live="polite" className={`${spec} text-sm text-text`}>{fill(copy.clothShown, { cloth: name })}</Text> : null}
        {photographedIn && photographedIn !== cloth ? (
          <Text className="max-w-content-measure font-sans text-sm leading-relaxed text-text-muted">
            {fill(copy.photoNote, { piece: title, photographed: (materialOf(photographedIn)?.name ?? photographedIn).toLowerCase() })}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** One 56pt row per cloth: the swatch, the name, its family, and "Selected". A radio group named by the option. */
function ClothRows({ option, value, onChange }: { option: OptionView; value: string | undefined; onChange: (value: string) => void }) {
  const copy = useCopy('product');
  const family = useFamily();
  const id = `option-${option.id}`;
  const cloths = option.values.every((v) => {
    const f = materialOf(v.value)?.family;
    return f === 'Upholstery' || f === 'Leather';
  });
  return (
    <View role="radiogroup" aria-labelledby={id} className="gap-2">
      <Text id={id} className={`${display} text-sm font-bold`}>{cloths ? copy.clothHeading : copy.finishHeading}</Text>
      <View className="border-t border-border">
        {option.values.map((v) => {
          const on = value === v.value;
          const material = materialOf(v.value);
          return (
            <Pressable
              key={v.value}
              role="radio"
              aria-checked={on}
              aria-label={v.label}
              onPress={() => onChange(v.value)}
              className={`min-h-14 w-full flex-row items-center gap-4 border-b border-border px-1 focus-visible:outline-2 focus-visible:outline-focus ${on ? 'bg-surface-raised' : 'hover:bg-surface-raised'}`}
            >
              <View className={`size-11 overflow-hidden border-2 ${on ? 'border-text' : 'border-transparent'}`}>
                {v.swatch ? <Photo image={photoSource(v.swatch)} alt="" className="h-full w-full" sizes="44px" /> : null}
              </View>
              <Text className={`${reading} flex-1 text-base ${on ? 'font-bold' : ''}`}>{v.label}</Text>
              {material ? <Text className={`${spec} hidden text-xs sm:flex`}>{family(material.family)}</Text> : null}
              <View className="w-20 items-end">{on ? <Text className="font-sans text-xs font-semibold text-text">{copy.selected}</Text> : null}</View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Lead time, stock or the reason it cannot be bought: one line, never two that disagree. */
function useAvailability(detail: ProductDetail, variant: VariantView | null, clothName: string | undefined) {
  const copy = useCopy('product');
  if (!variant) return copy.unavailable;
  if (!variant.price) return copy.priceMissing;
  if (variant.stock === 0) return fill(copy.soldOut, { cloth: (clothName ?? '').toLowerCase() });
  if (variant.stock !== null) return fill(copy.stockLow, { count: variant.stock });
  const weeks = detail.content.leadTimeWeeks;
  return weeks ? fill(copy.leadTimeWeeks, { weeks }) : copy.leadTimeUnset;
}

/** Lead time, the cloth, the price and the one filled button, together (R13, from direction B's buy panel). */
function BuyPanel({ detail, store, cloth, material }: { detail: ProductDetail; store: BuyStore; cloth: MaterialId | null; material?: MaterialParam }) {
  const copy = useCopy('product');
  const states = useCopy('states');
  const online = useOnline();
  const chosen = useStore(store, (s) => s.chosen);
  const added = useStore(store, (s) => s.added);
  const busy = useBag((s) => s.busy);
  const error = useBag((s) => s.error);
  const variant = variantFor(detail, chosen);
  const materialId = materialOption(detail)?.id;
  const handle = detail.content.handle;
  const addOrigin = `add-to-bag-${handle}`;
  const clothName = materialOf(cloth)?.name;
  const availability = useAvailability(detail, variant, clothName);
  const canBuy = online && variant?.available === true;

  // An error from a change made elsewhere (the bag screen) is not this page's.
  useEffect(() => {
    bagStore.getState().clearError();
  }, []);
  // The configurator and AR placement read this pick (M6), so a cloth chosen
  // here is the one they retexture with, and the one their bag button adds.
  useEffect(() => {
    if (variant) selectionStore.getState().select(handle, { variantId: variant.id, options: variant.options, optionValueIds: variant.optionValueIds });
  }, [handle, variant]);

  const add = async () => {
    if (!canBuy || busy || !variant) return;
    store.setState({ added: false });
    const ok = await bagStore.getState().add(variant.id, 1);
    store.setState({ added: ok });
    // The bag accepted the line: a token flies from the button to the bag count.
    if (ok) void motionRecipes.launchToBag(addOrigin);
  };

  const choose = (option: OptionView, value: string) => {
    store.setState((s) => ({ chosen: { ...s.chosen, [option.id]: value }, added: false }));
    if (option.id === materialId) writeMaterial(material, value);
  };

  return (
    <View className="gap-6">
      {detail.options.map((option) =>
        option.values.some((v) => v.swatch) ? (
          <ClothRows key={option.id} option={option} value={chosen[option.id]} onChange={(value) => choose(option, value)} />
        ) : (
          <SemanticSelect
            key={option.id}
            skin="semantic"
            label={option.title}
            value={chosen[option.id]}
            options={option.values.map(({ value, label }) => ({ value, label }))}
            onValueChange={(value) => choose(option, value)}
          />
        ),
      )}
      {/* Lead time over the ruled price row; on a phone the row sticks to the bottom of the window. */}
      <Text aria-live="polite" className={`${reading} text-base`}>{online ? availability : states.offlineHeading}</Text>
      <View
        role="group"
        aria-label={copy.buyBar}
        className={`z-20 -mx-4 flex-row items-center justify-between gap-4 border-y border-border bg-bg px-4 py-3 md:-mx-10 md:px-10 lg:mx-0 lg:px-0 ${web ? 'sticky bottom-0 lg:static' : ''}`}
      >
        <Price money={variant?.price ?? detail.priceFrom} cloth={variant?.price ? clothName : null} from={!variant?.price} size="text-2xl" />
        <AddToBagOrigin id={addOrigin}>
          <Pressable role="button" aria-disabled={!canBuy || busy} aria-busy={busy} onPress={() => void add()} className={`${filled} ${canBuy ? '' : 'opacity-60'}`}>
            <Text className="font-sans text-base font-semibold text-on-cta">{busy ? copy.adding : copy.addToBag}</Text>
          </Pressable>
        </AddToBagOrigin>
      </View>
      <View aria-live="polite" className="gap-2">
        {added ? (
          <View className="flex-row flex-wrap items-center gap-x-3">
            <Text className={`${reading} text-base`}>{copy.added}</Text>
            <Link href={entryPath('bag')}>
              <View className={textLink}><Text className={`${reading} text-base font-semibold underline`}>{copy.viewBag}</Text></View>
            </Link>
          </View>
        ) : null}
        <ErrorMessage message={error && !added ? (error.kind === 'refused' ? error.message : copy.addFailed) : undefined} />
      </View>
      <Suspense fallback={<View aria-hidden className="min-h-11" />}><WishlistToggle productId={detail.id} /></Suspense>
    </View>
  );
}

/** Before you buy: size, delivery, returns, samples and care, one line each. */
function BeforeYouBuy({ detail, cloth }: { detail: ProductDetail; cloth: MaterialId | null }) {
  const copy = useCopy('product');
  const { dimensionsMm, deliveryClass, care } = detail.content;
  const clothName = materialOf(cloth)?.name;
  return (
    <Section aria-labelledby="before-you-buy" className="border-b border-border">
      <H2 id="before-you-buy" className={`${display} my-0 py-3 text-sm font-bold`}>{copy.specsHeading}</H2>
      {dimensionsMm ? (
        <SpecRow label={copy.dimensions}>
          <Text className="font-mono text-sm text-text">{formatDimensions(dimensionsMm)}</Text>
          <Text className="font-sans text-xs text-text-muted">{copy.dimensionsNote}</Text>
        </SpecRow>
      ) : null}
      <SpecRow label={copy.delivery} value={deliveryClass === 'parcel' ? copy.deliveryParcel : copy.deliveryWhiteGlove} />
      <SpecRow label={copy.returns} value={copy.returnsBody}>
        <Link href={copy.returnsHref}><View className={textLink}><Text className="font-sans text-sm font-semibold text-accent underline">{copy.returnsAction}</Text></View></Link>
      </SpecRow>
      {clothName ? (
        <SpecRow label={copy.samples} value={fill(copy.samplesBody, { cloth: clothName.toLowerCase() })}>
          <Link href={copy.samplesHref}><View className={textLink}><Text className="font-sans text-sm font-semibold text-accent underline">{copy.samplesAction}</Text></View></Link>
        </SpecRow>
      ) : null}
      {care ? <SpecRow label={copy.care} value={care} /> : null}
    </Section>
  );
}

/** The approved model in the native viewer, dressed in the cloth the buy box picked. */
function ProductModel({ detail, chosen }: { detail: ProductDetail; chosen: Record<string, string> }) {
  const product = detail.content;
  const cloth = useModelCloth(product.materialMappings, variantFor(detail, chosen));
  return product.model ? <ModelStage model={product.model} title={product.title} cloth={cloth} /> : null;
}

/**
 * A product's page. Payload supplies what the customer reads and sees; Medusa
 * what they pay and what is left (storefront/product-detail.ts). The buy box
 * sends a variant id and a quantity of one; the price shown is Medusa's
 * price for the chosen variant, labelled with its cloth.
 */
function ProductBody({ detail, material }: { detail: ProductDetail; material?: MaterialParam }) {
  const copy = useCopy('product');
  const product = detail.content;
  const store = useInstanceStore<BuyState>(() => ({ chosen: choiceForMaterial(detail, material?.value) ?? defaultChoice(detail), added: false }));
  useMaterialFromUrl(detail, store, material);
  const chosen = useStore(store, (s) => s.chosen);
  const option = materialOption(detail) ?? detail.options.find((o) => o.values.some((v) => isMaterialId(v.value))) ?? null;
  const chosenCloth = option ? chosen[option.id] : undefined;
  const cloth = isMaterialId(chosenCloth) ? chosenCloth : null;
  // The pack photographed every piece once, in its first material.
  const photographedIn = option?.values.find((v) => isMaterialId(v.value))?.value ?? null;
  const room = pick(detail, 'lifestyle');

  return (
    <View className="w-full pb-24">
      <View className="w-full gap-10 px-4 pt-6 md:px-10 lg:flex-row lg:items-start lg:gap-16 lg:pt-0">
        <View className={`lg:w-7/12 ${web ? 'lg:sticky lg:top-6' : ''}`}>
          <Plate detail={detail} cloth={cloth} photographedIn={photographedIn} />
        </View>
        <Section aria-labelledby="product-title" className="min-w-0 gap-6 lg:flex-1 lg:pt-10">
          <View className="gap-2">
            {product.collection ? (
              <Link href={`/collections/${collectionHandle(product.collection)}`}>
                <View className={textLink}><Text className={`${spec} text-sm underline`}>{product.collection}</Text></View>
              </Link>
            ) : null}
            <H1 id="product-title" className={`${display} my-0 font-black leading-[0.95] ${displaySize(product.title, ['text-5xl md:text-6xl', 'text-4xl md:text-5xl', 'text-3xl md:text-4xl'])}`}>{product.title}</H1>
            {product.dimensionsMm ? <Text className={`${spec} text-sm`}>{formatDimensions(product.dimensionsMm)}</Text> : null}
          </View>
          {product.designNote ? <P className={`${reading} my-0 max-w-content-measure text-lg leading-relaxed`}>{product.designNote}</P> : null}
          <BuyPanel detail={detail} store={store} cloth={cloth} material={material} />
          <BeforeYouBuy detail={detail} cloth={cloth} />
        </Section>
      </View>

      {product.model ? (
        <Section aria-labelledby="product-model" className="w-full max-w-content-wide gap-3 self-center px-4 pt-20 md:px-10">
          <H2 id="product-model" className={`${display} my-0 text-2xl font-black`}>{product.title}</H2>
          <ProductModel detail={detail} chosen={chosen} />
        </Section>
      ) : null}

      {room ? (
        <Section aria-label={fill(copy.roomAlt, { piece: product.title })} className="w-full max-w-content-wide self-center px-4 pt-20 md:px-10">
          <ImageReveal className="aspect-[3/2] w-full">
            <Photo image={photoSource(room)} alt={room.alt || fill(copy.roomAlt, { piece: product.title })} className="h-full w-full bg-surface-sunken" sizes="(min-width: 80rem) 80rem, 100vw" />
          </ImageReveal>
        </Section>
      ) : null}

      <View className="w-full max-w-content-wide self-center px-4 md:px-10">
        <SectionList sections={product.sections} />
      </View>
    </View>
  );
}

export function ProductScreen({ handle, initial, material }: { handle: string; initial?: Load<ProductDetail>; material?: MaterialParam }) {
  const { load, retry } = useProduct(handle, initial);
  const online = useOnline();
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {load.state === 'ready' ? (
        <ProductBody detail={load.value} material={material} />
      ) : load.state === 'missing' ? (
        <StorefrontState kind="not-found" />
      ) : load.state === 'error' ? (
        <StorefrontState kind={online ? 'error' : 'offline'} onRetry={retry} />
      ) : (
        <BookSkeleton variant="product" />
      )}
    </StorefrontPage>
  );
}
