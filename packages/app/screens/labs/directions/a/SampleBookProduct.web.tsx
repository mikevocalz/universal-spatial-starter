'use client';
import { useEffect } from 'react';
import { Link } from 'solito/link';
import { analytics } from '@acme/analytics/client';
import { ErrorMessage, useInstanceStore, useStore } from '@acme/ui';
import { Photo } from '@acme/ui/Photo';
import { AddToBagOrigin, ImageReveal, SwatchCrossfade, motionRecipes } from '@acme/ui/motion-recipes';
import { H1, H2, Main, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { bagStore, useBag } from '../../../../storefront/bag';
import { productCopy } from '../../../../storefront/copy/product';
import { sampleBookProduct as copy, sampleBookShared as shared } from '../../../../storefront/copy/sample-book';
import { formatDimensions } from '../../../../storefront/dimensions';
import { MATERIALS, type MaterialId } from '../../../../storefront/materials';
import { defaultChoice, variantFor, type ProductDetail, type VariantView } from '../../../../storefront/product-detail';
import { materialName, type PieceCard } from './model';
import { SpecPrice, action, display, floated, links, photoOf, reading, spec, swatchOf, wide } from './parts.web';

export type ClothAnswers = Readonly<Partial<Record<MaterialId, { handle: string; title: string }>>>;

const isMaterialId = (value: string | undefined): value is MaterialId => MATERIALS.some((m) => m.id === value);
const ORIGIN = 'sample-book-add';

function stockLine(variant: VariantView | null) {
  if (!variant) return productCopy.unavailable;
  if (variant.stock === null) return productCopy.madeToOrder;
  return variant.stock === 0 ? productCopy.soldOut : productCopy.inStock(variant.stock);
}

/**
 * The plate: the chosen cloth at close range leads, the packshot answers it,
 * tipped in over the cloth's lower corner. Choosing a cloth crossfades the
 * cloth (SwatchCrossfade). The packshot stays the one photograph the pack has;
 * the caption says which cloth it shows, and links to the piece photographed
 * in the chosen cloth when that is another piece.
 */
function Plate({ card, cloth, answers }: { card: PieceCard; cloth: MaterialId | null; answers: ClothAnswers }) {
  const elsewhere = cloth && cloth !== card.photographedIn ? answers[cloth] : undefined;
  return (
    <View className="w-full gap-4 lg:sticky lg:top-20">
      <View className="relative w-full pb-[30%] md:pb-[22%]">
        {cloth ? (
          <SwatchCrossfade swatchKey={cloth} className="aspect-square w-[86%] md:w-[78%]" renderSwatch={(key) => <Photo image={swatchOf(key as MaterialId)} alt="" className="h-full w-full bg-surface-sunken" sizes="(min-width: 64rem) 44vw, 86vw" priority />} />
        ) : (
          <View className="aspect-square w-[86%] bg-surface-sunken md:w-[78%]" />
        )}
        {card.packshot ? (
          <View {...floated} className="absolute bottom-0 right-0 w-[56%] bg-surface-raised p-1.5 md:w-[50%] md:p-2">
            <Photo image={photoOf(card.packshot)} alt={copy.packshotAlt(card.title)} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 64rem) 28vw, 56vw" />
          </View>
        ) : null}
      </View>
      <View className="gap-1">
        {cloth ? <Text aria-live="polite" className={`${spec} text-sm`}>{copy.clothShown(materialName(cloth))}</Text> : null}
        {card.photographedIn ? <Text className={`font-sans max-w-content-measure text-sm text-text-muted`}>{copy.photoNote(materialName(card.photographedIn))}</Text> : null}
        {elsewhere && cloth ? (
          <Link href={links.product(elsewhere.handle)}>
            <Text className={`font-sans min-h-11 py-2.5 text-sm font-semibold text-accent underline`}>{copy.madeUpElsewhere(elsewhere.title, materialName(cloth))}</Text>
          </Link>
        ) : null}
      </View>
    </View>
  );
}

type Buy = { chosen: Record<string, string>; added: boolean };

export function SampleBookProduct({ card, detail, answers }: { card: PieceCard; detail: ProductDetail | null; answers: ClothAnswers }) {
  const store = useInstanceStore<Buy>(() => ({ chosen: detail ? defaultChoice(detail) : {}, added: false }));
  const chosen = useStore(store, (s) => s.chosen);
  const added = useStore(store, (s) => s.added);
  const busy = useBag((s) => s.busy);
  const error = useBag((s) => s.error);
  const variant = detail ? variantFor(detail, chosen) : null;
  const materialOption = detail?.options.find((o) => o.values.some((v) => isMaterialId(v.value)));
  const chosenCloth = materialOption ? chosen[materialOption.id] : card.photographedIn ?? undefined;
  const cloth = isMaterialId(chosenCloth) ? chosenCloth : null;
  const { handle } = card;
  const price = variant?.price ?? null;

  useEffect(() => {
    analytics.capture('product_viewed', { product_slug: handle, price_from_minor: card.price?.amount ?? 0, currency: card.price?.currency ?? 'USD' });
  }, [handle, card.price]);
  useEffect(() => {
    bagStore.getState().clearError();
  }, []);

  const add = async () => {
    if (!variant?.available || busy) return;
    store.setState({ added: false });
    const ok = await bagStore.getState().add(variant.id, 1);
    store.setState({ added: ok });
    if (ok) void motionRecipes.launchToBag(ORIGIN);
  };

  return (
    <Main className="w-full">
      <View className="w-full gap-10 px-4 pb-16 pt-6 md:px-8 lg:flex-row lg:items-start lg:gap-16 lg:pt-10">
        <View className="lg:w-7/12">
          <Plate card={card} cloth={cloth} answers={answers} />
        </View>

        <Section aria-labelledby="a-title" className="min-w-0 gap-6 lg:flex-1">
          <Link href={links.collection(card.collectionSlug)}>
            <Text className={`font-mono min-h-11 py-3 text-sm text-text-muted underline`}>{card.collection}</Text>
          </Link>
          <View className="gap-2">
            <H1 id="a-title" className={`${display} my-0 text-4xl font-black leading-[0.95] md:text-6xl`}>{card.title}</H1>
            {card.dimensionsMm ? <Text className={`font-mono text-sm text-text-muted`}>{formatDimensions(card.dimensionsMm)}</Text> : null}
          </View>
          {card.designNote ? <P className={`${reading} my-0 max-w-content-measure text-lg leading-relaxed`}>{card.designNote}</P> : null}

          {materialOption ? (
            <View role="radiogroup" aria-labelledby="a-cloth" className="gap-2">
              <Text id="a-cloth" className={`${wide} text-sm font-bold`}>{copy.clothHeading}</Text>
              <View className="border-t border-border">
                {materialOption.values.map((v) => {
                  const on = chosen[materialOption.id] === v.value;
                  const id = isMaterialId(v.value) ? v.value : null;
                  return (
                    <Pressable
                      key={v.value}
                      role="radio"
                      aria-checked={on}
                      aria-label={v.label}
                      onPress={() => {
                        store.setState((s) => ({ chosen: { ...s.chosen, [materialOption.id]: v.value }, added: false }));
                        analytics.capture('product_variant_selected', { product_slug: handle, variant_type: 'material', variant_id: v.value });
                      }}
                      className={`min-h-14 w-full flex-row items-center gap-4 border-b border-border px-1 text-left focus-visible:outline-2 focus-visible:outline-focus ${on ? 'bg-surface-raised' : 'hover:bg-surface-raised'}`}
                    >
                      <View className={`size-11 overflow-hidden border-2 ${on ? 'border-text' : 'border-transparent'}`}>
                        {id ? <Photo image={swatchOf(id)} alt="" className="h-full w-full" sizes="44px" /> : null}
                      </View>
                      <Text className={`${reading} flex-1 text-base ${on ? 'font-bold' : ''}`}>{v.label}</Text>
                      {id ? <Text className={`font-mono hidden text-xs text-text-muted sm:flex`}>{shared.family[MATERIALS.find((m) => m.id === id)?.family ?? 'Upholstery']}</Text> : null}
                      <View className="w-16 items-end">{on ? <Text className={`${spec} text-xs`}>{productCopy.materialSelected}</Text> : null}</View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Lead time above the price; price and the action share one ruled row, which sticks to the bottom on phones. */}
          <View className="gap-1">
            <Text className={`font-mono text-sm text-text-muted`}>{stockLine(variant)}</Text>
          </View>
          <View aria-label={copy.buyBar} role="group" className="sticky bottom-0 z-20 -mx-4 flex-row items-center justify-between gap-4 border-y border-border bg-bg px-4 py-3 lg:static lg:mx-0 lg:px-0">
            <SpecPrice money={price ?? detail?.priceFrom ?? null} from={!price} className="text-xl md:text-2xl" />
            <AddToBagOrigin id={ORIGIN}>
              <Pressable role="button" aria-disabled={!variant?.available || busy} aria-busy={busy} onPress={() => void add()} className={`${action} ${!variant?.available ? 'opacity-60' : ''}`}>
                <Text className="font-sans text-base font-semibold text-on-cta">{busy ? productCopy.adding : productCopy.addToBag}</Text>
              </Pressable>
            </AddToBagOrigin>
          </View>
          <View aria-live="polite" className="gap-2">
            {added ? (
              <View className="flex-row flex-wrap items-center gap-x-3">
                <Text className={`${reading} text-base`}>{productCopy.added}</Text>
                <Link href={links.bag}><Text className={`${reading} min-h-11 py-3 text-base font-semibold underline`}>{productCopy.viewBag}</Text></Link>
              </View>
            ) : null}
            <ErrorMessage message={error && !added ? (error.kind === 'refused' ? error.message : productCopy.addFailed) : undefined} />
          </View>

          <View className="border-t border-border">
            <H2 className={`${wide} my-0 py-3 text-sm font-bold`}>{copy.specsHeading}</H2>
            {[
              [copy.dimensions, card.dimensionsMm ? formatDimensions(card.dimensionsMm) : ''],
              [copy.collection, card.collection],
              [copy.delivery, copy.deliveryBody],
            ].filter(([, value]) => value).map(([label, value]) => (
              <View key={label} className="gap-1 border-t border-border py-3 md:flex-row md:gap-6">
                <Text className={`font-mono text-xs text-text-muted md:w-32 md:shrink-0`}>{label}</Text>
                <Text className={`${reading} flex-1 text-sm leading-relaxed`}>{value}</Text>
              </View>
            ))}
          </View>
        </Section>
      </View>

      {card.room ? (
        <Section aria-label={copy.roomAlt(card.title)} className="w-full px-4 pb-24 md:px-8">
          <ImageReveal className="aspect-[4/5] w-full md:aspect-[21/9]">
            <Photo image={photoOf(card.room)} alt={copy.roomAlt(card.title)} className="h-full w-full bg-surface-sunken" sizes="100vw" />
          </ImageReveal>
        </Section>
      ) : null}
    </Main>
  );
}
