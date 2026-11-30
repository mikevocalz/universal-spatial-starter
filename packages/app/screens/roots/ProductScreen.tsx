'use client';
import { useEffect } from 'react';
import { Link } from 'solito/link';
import { ErrorMessage, useInstanceStore, useStore } from '@acme/ui';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { auth } from '../../account/auth-client';
import { ModelStage } from '../../content/ModelStage';
import { contentCopy } from '../../content/copy';
import type { Load } from '../../content/load';
import { photoSource, SectionList } from '../../content/PageSections';
import { LoadFailed, PageSkeleton, ProductMissing } from '../../content/states';
import { entryPath } from '../../navigation/registry';
import { selectionStore } from '@acme/commerce/storefront/selection-store';
import { bagStore, useBag } from '../../storefront/bag';
import { productCopy } from '../../storefront/copy/product';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { formatDimensions } from '../../storefront/dimensions';
import { formatMoney } from '../../storefront/money';
import { defaultChoice, variantFor, type OptionView, type ProductDetail, type VariantView } from '../../storefront/product-detail';
import { useProduct } from '../../storefront/use-product';
import { loadWishlist, setSaved, useWishlist } from '../../storefront/wishlist';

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
function ProductBody({ detail }: { detail: ProductDetail }) {
  const product = detail.content;
  const [lead, ...rest] = product.gallery;
  const buy = useInstanceStore<BuyState>(() => ({ chosen: defaultChoice(detail), added: false }));
  const chosen = useStore(buy, (state) => state.chosen);
  const selectedSwatch = detail.options.flatMap((option) =>
    option.values.filter((value) => value.value === chosen[option.id] && value.swatch),
  )[0];
  return (
    <Main>
      <View className="gap-10 lg:flex-row lg:items-start">
        <View className="gap-6 lg:basis-7/12">
          {lead ? (
            <View className="relative gap-3">
              <View className="relative">
                <Photo image={photoSource(lead)} alt={lead.alt} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 64rem) 55vw, 100vw" priority />
                {selectedSwatch?.swatch ? (
                  <View className="absolute bottom-4 right-4 w-24 border border-border bg-bg p-1 md:w-32">
                    <Photo image={photoSource(selectedSwatch.swatch)} alt="" className="aspect-square w-full bg-surface-sunken" sizes="128px" />
                  </View>
                ) : null}
              </View>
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
          <BuyBox detail={detail} store={buy} />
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
  // An error from a change made elsewhere (the bag screen) is not this page's.
  useEffect(() => {
    bagStore.getState().clearError();
  }, []);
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
      <PriceLine detail={detail} variant={variant} />
      {detail.options.map((option) => (
        <OptionPicker
          key={option.id}
          option={option}
          value={chosen[option.id]}
          onChange={(value) => store.setState((s) => ({ chosen: { ...s.chosen, [option.id]: value }, added: false }))}
        />
      ))}
      <StockLine variant={variant} />
      <View className="gap-3">
        <Pressable
          role="button"
          aria-disabled={!variant?.available || busy}
          aria-busy={busy}
          onPress={() => void add()}
          className={`${action} self-stretch ${!variant?.available ? 'opacity-60' : ''}`}
        >
          <Text className="font-sans text-base font-semibold text-on-cta">{busy ? productCopy.adding : productCopy.addToBag}</Text>
        </Pressable>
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
        <WishlistToggle productId={detail.id} />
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

/** One 56pt row per value: the swatch photograph when Payload has one, the name, and "Selected" on the chosen row. */
function OptionPicker({ option, value, onChange }: { option: OptionView; value: string | undefined; onChange: (value: string) => void }) {
  const labelId = `option-${option.id}`;
  return (
    <View className="gap-2">
      <Text nativeID={labelId} id={labelId} className={`${reading} text-sm font-semibold`}>
        {option.title}
      </Text>
      <View role="radiogroup" aria-labelledby={labelId} className="border-t border-border">
        {option.values.map((v) => {
          const selected = v.value === value;
          return (
            <Pressable
              key={v.value}
              role="radio"
              aria-checked={selected}
              aria-label={v.label}
              onPress={() => onChange(v.value)}
              className={`min-h-14 flex-row items-center gap-4 border-b px-1 focus-visible:outline-2 focus-visible:outline-focus ${selected ? 'border-b-2 border-accent-ink' : 'border-border'}`}
            >
              {v.swatch ? <Photo image={photoSource(v.swatch)} alt="" className="h-10 w-10 bg-surface-sunken" sizes="40px" /> : <View className="h-10 w-10 bg-surface-sunken" />}
              <Text className={`${reading} flex-1 text-base ${selected ? 'font-semibold' : ''}`}>{v.label}</Text>
              {selected ? <Text className={`${reading} text-sm text-text-muted`}>{productCopy.materialSelected}</Text> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function WishlistToggle({ productId }: { productId: string }) {
  const session = auth().useSession();
  const signedIn = session.user !== null;
  const saved = useWishlist((s) => s.productIds.includes(productId));
  const pending = useWishlist((s) => s.pending.includes(productId));
  useEffect(() => {
    if (signedIn) void loadWishlist();
  }, [signedIn]);
  if (session.isPending) return null;
  if (!signedIn) {
    return (
      <Link href={entryPath('sign-in')}>
        <View className="min-h-11 justify-center">
          <Text className={`${reading} text-base underline`}>{wishlistCopy.signInToSave}</Text>
        </View>
      </Link>
    );
  }
  return (
    <Pressable
      role="switch"
      aria-checked={saved}
      aria-busy={pending}
      onPress={() => void setSaved(productId, !saved)}
      className="min-h-11 justify-center self-start focus-visible:outline-2 focus-visible:outline-focus"
    >
      <Text className={`${reading} text-base underline`}>{saved ? wishlistCopy.unsave : wishlistCopy.save}</Text>
    </Pressable>
  );
}

export function ProductScreen({ handle, initial }: { handle: string; initial?: Load<ProductDetail> }) {
  const { load, retry } = useProduct(handle, initial);
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {load.state === 'ready' ? <ProductBody detail={load.value} /> : load.state === 'missing' ? <ProductMissing /> : load.state === 'error' ? <LoadFailed onRetry={retry} /> : <PageSkeleton />}
    </StorefrontPage>
  );
}
