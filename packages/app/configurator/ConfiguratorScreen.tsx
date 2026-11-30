'use client';
import { useCallback, useEffect, useMemo } from 'react';
// Image is used only for its static resolveAssetSource (a Metro asset id to a URI), never rendered.
// eslint-disable-next-line no-restricted-imports
import { Image, Platform, useColorScheme } from 'react-native';
import { Link } from 'solito/link';
import { useRouter } from 'solito/navigation';
import { PremiumGate } from '@acme/entitlements/react';
import { mappingsForVariant, slotTexturesForVariant } from '@acme/commerce/storefront/spatial';
import { imageByKey } from '@acme/assets/images';
import { atelier, semantic } from '@acme/theme';
import { useInstanceStore, useStore } from '@acme/ui';
import { Photo } from '@acme/ui/Photo';
import type { ThreeBackend } from '@acme/ui/three';
import { ConfiguratorCanvas } from './ConfiguratorCanvas';
import { H1, H2, Main, P, Pressable, ScrollView, Section, Text, View } from '@acme/ui/tw';
import { entitlementsTransport } from '../account/auth-client';
import { ModelStage } from '../content/ModelStage';
import type { ImageRef, MaterialMapping, ProductView } from '../content/model';
import { photoSource } from '../content/PageSections';
import { LoadFailed, PageSkeleton, ProductMissing } from '../content/states';
import { configuratorCopy as copy } from '../copy/configurator';
import { lightingCopy } from '../copy/lighting';
import { exportPiece } from '../exports/client';
import { ExportPanel } from '../exports/ExportPanel';
import { LightingControls } from '../lighting/LightingControls';
import { lightRig, viroLighting, type LightingSetting } from '../lighting/model';
import { entryPath } from '../navigation/registry';
import { bagStore, useBag } from '../storefront/bag';
import { initialChoice, rememberChoice, variantLabel } from '../storefront/picked-variant';
import { variantFor, variantOptionsFor, type ProductDetail } from '../storefront/product-detail';
import { useProduct } from '../storefront/use-product';
import type { ConfiguratorParams, ConfiguratorStatus, SlotTexture } from './configurator-scene';


const reading = 'font-sans text-text';
const cta =
  'min-h-12 items-center justify-center self-start bg-cta px-7 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const quiet =
  'min-h-12 items-center justify-center self-start border border-border-strong px-7 hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

/** A tile's address for the scene to fetch: the CDN file, else the bundled copy's URL on this platform. */
function tileUrl(mapping: MaterialMapping): string | null {
  if (mapping.swatchUrl) return mapping.swatchUrl;
  const ref: ImageRef | null = mapping.swatch;
  if (ref?.kind !== 'bundled') return null;
  const src = imageByKey(ref.key).src;
  // Native: a Metro asset id, resolved to the packager or embedded file URI.
  return typeof src === 'number' ? (Image.resolveAssetSource(src)?.uri ?? null) : src.src;
}

interface ConfiguratorState {
  /** Option id to value, as the product page's buy box holds it. */
  chosen: Record<string, string>;
  status: ConfiguratorStatus;
  /** null until ThreeCanvas reports; `none` when no backend runs here. */
  backend: ThreeBackend | 'none' | null;
  added: boolean;
  /** Studio+ light simulation; null is the studio light. Only the gated controls set it. */
  lighting: LightingSetting | null;
}

type ModelProduct = ProductView & { model: NonNullable<ProductView['model']> };

function Configurator({ detail, product }: { detail: ProductDetail; product: ModelProduct }) {
  // Starts from the fabric the product page picked (M6 selectionStore).
  const store = useInstanceStore<ConfiguratorState>(() => ({ chosen: initialChoice(detail), status: 'loading', backend: null, added: false, lighting: null }));
  const chosen = useStore(store, (s) => s.chosen);
  const status = useStore(store, (s) => s.status);
  const backend = useStore(store, (s) => s.backend);
  const added = useStore(store, (s) => s.added);
  const lighting = useStore(store, (s) => s.lighting);
  const router = useRouter();
  const rig = useMemo(() => (lighting ? lightRig(lighting) : null), [lighting]);
  const viroLight = useMemo(() => (rig ? viroLighting(rig) : null), [rig]);
  /** Studio+ finishes by key (W9): open to preview and to buy, never gated here. */
  const premiumKeys = useMemo(() => new Set(product.materials.filter((m) => m.premium).map((m) => m.key)), [product.materials]);
  const pickedMaterialKey = useMemo(() => Object.values(chosen).find((value) => product.materials.some((m) => m.key === value)) ?? null, [chosen, product.materials]);
  const pickedPremium = pickedMaterialKey !== null && premiumKeys.has(pickedMaterialKey);
  const busy = useBag((s) => s.busy);
  const bagError = useBag((s) => s.error);
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const variant = useMemo(() => variantFor(detail, chosen), [detail, chosen]);
  const pickedName = variantLabel(detail, variant);
  useEffect(() => rememberChoice(product.handle, variant), [product.handle, variant]);
  useEffect(() => {
    bagStore.getState().clearError();
  }, []);

  // Mapping rows name Medusa option value ids (`optval_…`) or, before M6, the value itself; both match.
  const options = useMemo(() => variantOptionsFor(variant), [variant]);
  const slots = useMemo<SlotTexture[]>(() => slotTexturesForVariant(product.materialMappings, options, tileUrl), [product.materialMappings, options]);
  const pickedHasTile = mappingsForVariant(product.materialMappings, options).some((m) => tileUrl(m) !== null);

  const params = useMemo<ConfiguratorParams>(
    () => ({
      modelUrl: product.model.url,
      scale: product.model.scale,
      position: product.model.position,
      rotation: product.model.rotation,
      slots,
      background: semantic['surface-sunken'][scheme],
      sky: atelier.linen,
      ground: atelier.well,
      lighting: rig,
      onStatus: (next) => store.setState({ status: next }),
    }),
    [product.model, slots, scheme, store, rig],
  );

  const addToBag = async () => {
    if (!variant?.available || bagStore.getState().busy) return;
    store.setState({ added: false });
    const ok = await bagStore.getState().add(variant.id, 1);
    store.setState({ added: ok });
  };
  const onBackendChange = useCallback((next: ThreeBackend | null) => store.setState({ backend: next ?? 'none' }), [store]);

  const viroFallback = (body: string) => (
    <View className="gap-3">
      <ModelStage model={product.model} title={product.title} lighting={viroLight} />
      <P className={`${reading} my-0 text-base text-text-muted`}>{body}</P>
    </View>
  );

  return (
    <Main className="w-full max-w-content-wide gap-10 self-center px-4 pb-24 pt-8 md:px-10">
      <View className="gap-3">
        <Link href={`/products/${product.handle}`}>
          <Text className="font-sans text-base text-accent underline">{copy.backToProduct}</Text>
        </Link>
        <H1 className="my-0 font-display text-4xl font-bold leading-none text-text md:text-5xl">{copy.heading(product.title)}</H1>
        <P className={`${reading} my-0 max-w-content-measure text-lg text-text-muted`}>{copy.intro}</P>
      </View>

      <View className="gap-10 lg:flex-row lg:items-start">
        <View className="gap-3 lg:basis-7/12">
          {status === 'failed' ? (
            viroFallback(copy.modelFailedBody)
          ) : backend === 'none' ? (
            viroFallback(copy.noWebGpuBody)
          ) : (
            <View aria-busy={status === 'loading'} className="aspect-square w-full bg-surface-sunken md:aspect-[4/3]">
              <ConfiguratorCanvas params={params} label={copy.canvasLabel(product.title, pickedName ?? product.title)} onBackendChange={onBackendChange} />
              {status === 'loading' ? (
                <View className="pointer-events-none absolute inset-0 items-center justify-center">
                  <Text className={`${reading} text-base text-text-muted`}>{copy.modelLoading}</Text>
                </View>
              ) : null}
            </View>
          )}
        </View>

        <Section aria-labelledby="configurator-material" className="gap-6 lg:min-w-0 lg:flex-1">
          <H2 id="configurator-material" className="my-0 font-display text-xl font-semibold text-text">{copy.materialHeading}</H2>
          {detail.options.length === 0 ? (
            <P className={`${reading} my-0 text-base text-text-muted`}>{copy.noMaterialsBody}</P>
          ) : (
            detail.options.map((option) => (
              <View key={option.id} role="radiogroup" aria-label={option.title} className="gap-2">
                {detail.options.length > 1 ? <Text className={`${reading} text-sm font-semibold`}>{option.title}</Text> : null}
                <View className="border-t border-border">
                  {option.values.map((v) => {
                    const selected = chosen[option.id] === v.value;
                    return (
                      <Pressable
                        key={v.value}
                        role="radio"
                        aria-checked={selected}
                        onPress={() => store.setState((s) => ({ chosen: { ...s.chosen, [option.id]: v.value }, added: false }))}
                        className={`min-h-14 flex-row items-center gap-4 border-b border-border px-1 focus-visible:outline-2 focus-visible:outline-focus ${selected ? 'bg-surface-sunken' : 'hover:bg-surface-sunken'}`}
                      >
                        {v.swatch ? (
                          <Photo image={photoSource(v.swatch)} alt="" className={`h-10 w-10 bg-surface-sunken ${selected ? 'border-2 border-accent' : ''}`} sizes="40px" />
                        ) : (
                          <View className={`h-10 w-10 bg-surface-sunken ${selected ? 'border-2 border-accent' : ''}`} />
                        )}
                        <Text className={`${reading} flex-1 text-base ${selected ? 'font-semibold' : ''}`}>{v.label}</Text>
                        {premiumKeys.has(v.value) ? <Text className="font-sans text-sm font-semibold text-accent">{copy.premiumFinish}</Text> : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))
          )}
          {pickedName ? (
            <Text aria-live="polite" className={`${reading} text-base text-text-muted`}>
              {pickedHasTile || product.materialMappings.length === 0 ? copy.materialPicked(pickedName) : copy.noSwatch}
            </Text>
          ) : null}
          {pickedPremium ? <Text className={`${reading} text-sm text-text-muted`}>{copy.premiumPreview}</Text> : null}

          <View className="gap-3 border-t border-border pt-6">
            <Pressable role="button" aria-disabled={!variant?.available || busy} aria-busy={busy} onPress={() => void addToBag()} className={`${cta} ${!variant?.available ? 'opacity-60' : ''}`}>
              <Text className="font-sans text-base font-semibold text-on-cta">{busy ? copy.adding : copy.addToBag}</Text>
            </Pressable>
            <View aria-live="polite" className="gap-2">
              {variant && !variant.available ? <Text className={`${reading} text-base text-text-muted`}>{copy.unavailable}</Text> : null}
              {added ? (
                <>
                  <Text className={`${reading} text-base`}>{copy.added(1)}</Text>
                  <Link href="/bag">
                    <Text className="font-sans text-base text-accent underline">{copy.viewBag}</Text>
                  </Link>
                </>
              ) : null}
              {bagError ? <Text className="font-sans text-base text-danger">{copy.refused(bagError.message)}</Text> : null}
            </View>
            {Platform.OS !== 'web' ? (
              <Link href={`/products/${product.handle}/ar`}>
                <View className={quiet}>
                  <Text className={`${reading} text-base font-semibold`}>{copy.viewInRoom}</Text>
                </View>
              </Link>
            ) : null}
          </View>

          <Section aria-labelledby="configurator-lighting" className="gap-3 border-t border-border pt-6">
            <H2 id="configurator-lighting" className="my-0 font-display text-xl font-semibold text-text">{lightingCopy.heading}</H2>
            <P className={`${reading} my-0 text-base text-text-muted`}>{lightingCopy.intro}</P>
            <PremiumGate
              entitlement="studio_plus"
              feature="lighting"
              onOpenPlans={() => router.push(entryPath('account-membership-plans'))}
              pending={<Text className={`${reading} text-sm text-text-muted`}>{lightingCopy.checking}</Text>}
              locked={({ verifying, openPaywall }) => (
                <Pressable role="button" onPress={verifying ? undefined : openPaywall} aria-disabled={verifying} className="min-h-11 justify-center self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                  <Text className="font-sans text-sm font-semibold text-accent underline">{verifying ? lightingCopy.checking : lightingCopy.locked}</Text>
                </Pressable>
              )}
            >
              <LightingControls value={lighting} onChange={(next) => store.setState({ lighting: next })} />
            </PremiumGate>
          </Section>

          <Section aria-labelledby="configurator-export" className="gap-3 border-t border-border pt-6">
            <H2 id="configurator-export" className="my-0 font-display text-xl font-semibold text-text">{copy.exportHeading}</H2>
            <P className={`${reading} my-0 text-base text-text-muted`}>{copy.exportIntro}</P>
            <ExportPanel run={(resolution) => exportPiece(entitlementsTransport(), product.id, pickedMaterialKey, resolution)} />
          </Section>
        </Section>
      </View>
    </Main>
  );
}

function NoModel({ product }: { product: ProductView }) {
  return (
    <Section aria-labelledby="configurator-no-model" className="w-full max-w-content-measure gap-4 self-center px-4 pt-12 md:px-10">
      <H2 id="configurator-no-model" className="my-0 font-display text-2xl font-semibold text-text">{copy.noModelHeading}</H2>
      <P className={`${reading} my-0 text-lg text-text-muted`}>{copy.noModelBody}</P>
      <Link href={`/products/${product.handle}`}>
        <View className={cta}>
          <Text className="font-sans text-base font-semibold text-on-cta">{copy.backToProduct}</Text>
        </View>
      </Link>
    </Section>
  );
}

/** `/products/[slug]/configure`: the approved model, retextured by the material the customer picks. */
export function ConfiguratorScreen({ handle }: { handle: string }) {
  // Medusa's product carries the variants and the Payload content, mappings included (M6).
  const { load, retry } = useProduct(handle);
  let body;
  if (load.state === 'ready') {
    const detail = load.value;
    const product = detail.content;
    body = product.model ? <Configurator detail={detail} product={{ ...product, model: product.model }} /> : <NoModel product={product} />;
  } else if (load.state === 'missing') body = <ProductMissing />;
  else if (load.state === 'error') body = <LoadFailed onRetry={retry} />;
  else body = <PageSkeleton />;
  return (
    <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {body}
    </ScrollView>
  );
}
