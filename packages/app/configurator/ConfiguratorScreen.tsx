'use client';
import { StorefrontPage } from '../screens/StorefrontPage';
import { useRouteFinish } from '../storefront/route-finish';
import { lazy, Suspense, useCallback, useEffect, useMemo } from 'react';
// Image is used only for its static resolveAssetSource (a Metro asset id to a URI), never rendered.
// eslint-disable-next-line no-restricted-imports
import { Image } from 'react-native';
import { Link } from 'solito/link';
import { mappingsForVariant, slotTexturesForVariant } from '@acme/commerce/storefront/spatial';
import { imageByKey } from '@acme/assets/images';
import { atelier, semantic } from '@acme/theme';
import { Button } from '@acme/ui/Button';
import { LinkButton } from '@acme/ui/LinkButton';
import { SceneFrame } from '@acme/ui/layout/SceneFrame';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { SemanticSelect } from '@acme/ui/SemanticSelect';
import { Photo } from '@acme/ui/Photo';
import type { ThreeBackend } from '@acme/ui/three';
import { authoredFinish } from './authored-finish';
import { useRoomModel } from '../ar/use-room-model';
import { XrViewLink } from '../screens/XrViewLink';
import { ConfiguratorCanvas } from './ConfiguratorCanvas';
import { H1, H2, P, Section, Text, View } from '@acme/ui/tw';
import { useBusinessModule } from '../business/modules-context';
import { ModelStage } from '../content/ModelStage';
import { photoSource } from '../content/photo-source';
import { finishMorphTarget, type ImageRef, type MaterialMapping, type ProductView } from '../content/model';
import { LoadFailed } from '../content/load-failed';
import { PageSkeleton, ProductMissing } from '../content/states';
import { configuratorCopy as copy } from '../copy/configurator';
import { lightRig, viroLighting, type LightingSetting } from '../lighting/model';
import { useEffectiveScheme } from '../providers/effective-scheme';
import { bagStore, useBag } from '../storefront/bag';
import { initialChoice, rememberChoice, variantLabel } from '../storefront/picked-variant';
import { variantFor, variantOptionsFor, type ProductDetail } from '../storefront/product-detail';
import { useProduct } from '../storefront/use-product';
import type { ConfiguratorParams, ConfiguratorStatus, SlotTexture } from './configurator-scene';
import { LINK_TEXT } from '@acme/ui/control-look';


// Studio+ lighting and the design-sheet export sit below the controls. They
// bring the entitlements and Better Auth clients (about 45 kB gzip), so they
// load after the model viewer and material choices are on screen.
const StudioSections = lazy(() => import('./studio-sections-entry').then((m) => ({ default: m.StudioSections })));

const reading = 'font-sans text-text';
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

function Configurator({ detail, product, requested }: { detail: ProductDetail; product: ModelProduct; requested?: string }) {
  const ar = useBusinessModule('ar');
  // Starts from the fabric the product page picked (M6 selectionStore).
  const store = useInstanceStore<ConfiguratorState>(() => ({ chosen: initialChoice(detail, requested), status: 'loading', backend: null, added: false, lighting: null }));
  const chosen = useStore(store, (s) => s.chosen);
  const status = useStore(store, (s) => s.status);
  const backend = useStore(store, (s) => s.backend);
  const added = useStore(store, (s) => s.added);
  const lighting = useStore(store, (s) => s.lighting);
  const rig = useMemo(() => (lighting ? lightRig(lighting) : null), [lighting]);
  const viroLight = useMemo(() => (rig ? viroLighting(rig) : null), [rig]);
  /** Studio+ finishes by key (W9): open to preview and to buy, never gated here. */
  const premiumKeys = useMemo(() => new Set(product.materials.filter((m) => m.premium).map((m) => m.key)), [product.materials]);
  const pickedMaterialKey = useMemo(() => Object.values(chosen).find((value) => product.materials.some((m) => m.key === value)) ?? null, [chosen, product.materials]);
  const pickedPremium = pickedMaterialKey !== null && premiumKeys.has(pickedMaterialKey);
  const busy = useBag((s) => s.busy);
  const bagError = useBag((s) => s.error);
  const scheme = useEffectiveScheme();
  const variant = useMemo(() => variantFor(detail, chosen), [detail, chosen]);
  const pickedName = variantLabel(detail, variant);
  useEffect(() => rememberChoice(product.handle, variant), [product.handle, variant]);
  useEffect(() => {
    bagStore.getState().clearError();
  }, []);

  // Mapping rows name Medusa option value ids (`optval_…`) or, before M6, the value itself; both match.
  const options = useMemo(() => variantOptionsFor(variant), [variant]);
  const activeMappings = useMemo(() => mappingsForVariant(product.materialMappings, options), [product.materialMappings, options]);
  const slots = useMemo<SlotTexture[]>(() => slotTexturesForVariant(product.materialMappings, options, tileUrl).map(binding => ({
    ...binding, tint: authoredFinish(product.model.url, activeMappings.find(row => row.slot === binding.slot)),
  })), [activeMappings, product.model.url, product.materialMappings, options]);
  const pickedHasTile = activeMappings.some(mapping => tileUrl(mapping) !== null);

  const morph = finishMorphTarget(product.model.materialSlots, chosen);
  const params = useMemo<ConfiguratorParams>(
    () => ({
      modelUrl: product.model.url,
      morph,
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
    [product.model, morph, slots, scheme, store, rig],
  );

  const addToBag = async () => {
    if (!variant?.available || bagStore.getState().busy) return;
    store.setState({ added: false });
    const ok = await bagStore.getState().add(variant.id, 1);
    store.setState({ added: ok });
  };
  const onBackendChange = useCallback((next: ThreeBackend | null) => store.setState({ backend: next ?? 'none' }), [store]);

  const fallback = status === 'failed' || backend === 'none';
  const finishModel = useRoomModel(detail, variant, fallback);

  return (
    <View className="w-full max-w-content-wide gap-10 self-center px-4 pb-24 pt-8 md:px-10">
      <View className="gap-3">
        <Link href={`/products/${product.handle}`}>
          <Text className={`font-sans text-base ${LINK_TEXT}`}>{copy.backToProduct}</Text>
        </Link>
        <H1 className="my-0 font-display text-4xl font-bold leading-none text-text md:text-5xl">{copy.heading(product.title)}</H1>
        <P className={`${reading} my-0 max-w-content-measure text-lg text-text-muted`}>{copy.intro}</P>
      </View>

      <View className="gap-10 lg:flex-row lg:items-start">
        <View className="gap-3 lg:basis-7/12">
          <View className="relative">
            {fallback ? (
              finishModel.failed ? <LoadFailed onRetry={finishModel.retry} /> : finishModel.url
                ? <ModelStage model={{ ...product.model, url: finishModel.url }} title={product.title} selected={chosen} lighting={viroLight} />
                : <SceneFrame aria-busy />
            ) : (
              <SceneFrame aria-busy={status === 'loading'}>
                <ConfiguratorCanvas params={params} label={copy.canvasLabel(product.title, pickedName ?? product.title)} onBackendChange={onBackendChange} />
                {status === 'loading' ? (
                  <View className="pointer-events-none absolute inset-0 items-center justify-center">
                    <Text className={`${reading} text-base text-text-muted`}>{copy.modelLoading}</Text>
                  </View>
                ) : null}
              </SceneFrame>
            )}
            {ar ? <XrViewLink href={`/products/${product.handle}/ar${variant ? `?variant=${encodeURIComponent(variant.id)}` : ''}`} /> : null}
          </View>
        </View>

        <Section aria-labelledby="configurator-material" className="gap-6 lg:min-w-0 lg:flex-1">
          <H2 id="configurator-material" className="my-0 font-display text-xl font-semibold text-text">{copy.materialHeading}</H2>
          {detail.options.length === 0 ? (
            <P className={`${reading} my-0 text-base text-text-muted`}>{copy.noMaterialsBody}</P>
          ) : (
            detail.options.map((option) => (
              <SemanticSelect key={option.id} skin="semantic" label={option.title} value={chosen[option.id]}
                options={option.values.map((value) => ({
                  value: value.value,
                  label: premiumKeys.has(value.value) ? `${value.label} · ${copy.premiumFinish}` : value.label,
                  preview: value.swatch ? <Photo image={photoSource(value.swatch)} alt="" className="h-full w-full bg-surface-sunken" sizes="40px" /> : null,
                }))}
                onValueChange={(value) => store.setState((state) => ({ chosen: { ...state.chosen, [option.id]: value }, added: false }))}
              />
            ))
          )}
          {pickedName ? (
            <Text aria-live="polite" className={`${reading} text-base text-text-muted`}>
              {pickedHasTile || product.materialMappings.length === 0 ? copy.materialPicked(pickedName) : copy.noSwatch}
            </Text>
          ) : null}
          {pickedPremium ? <Text className={`${reading} text-sm text-text-muted`}>{copy.premiumPreview}</Text> : null}

          <View className="gap-3 border-t border-border pt-6">
            <Button title={busy ? copy.adding : copy.addToBag} size="lg" fullWidth disabled={!variant?.available} loading={busy} onPress={() => void addToBag()} />
            <View aria-live="polite" className="gap-2">
              {variant && !variant.available ? <Text className={`${reading} text-base text-text-muted`}>{copy.unavailable}</Text> : null}
              {added ? (
                <>
                  <Text className={`${reading} text-base`}>{copy.added(1)}</Text>
                  <Link href="/bag">
                    <Text className={`font-sans text-base ${LINK_TEXT}`}>{copy.viewBag}</Text>
                  </Link>
                </>
              ) : null}
              {bagError ? <Text className="font-sans text-base text-danger">{copy.refused(bagError.message)}</Text> : null}
            </View>

          </View>

          <Suspense fallback={<View aria-hidden className="min-h-48" />}>
            <StudioSections
              lighting={lighting}
              onLightingChange={(next) => store.setState({ lighting: next })}
              productId={product.id}
              materialKey={pickedMaterialKey}
            />
          </Suspense>
        </Section>
      </View>
    </View>
  );
}

function NoModel({ product }: { product: ProductView }) {
  return (
    <Section aria-labelledby="configurator-no-model" className="w-full max-w-content-measure gap-4 self-center px-4 pt-12 md:px-10">
      <H1 id="configurator-no-model" className="my-0 font-display text-3xl font-bold text-text">{copy.noModelHeading}</H1>
      <P className={`${reading} my-0 text-lg text-text-muted`}>{copy.noModelBody}</P>
      <LinkButton href={`/products/${product.handle}`} title={copy.backToProduct} />
    </Section>
  );
}

/** `/products/[slug]/configure`: the approved model, retextured by the material the customer picks. */
export function ConfiguratorScreen({ handle, requested }: { handle: string; requested?: string }) {
  // Medusa's product carries the variants and the Payload content, mappings included (M6).
  const routeFinish = useRouteFinish(requested);
  const { load, retry } = useProduct(handle);
  let body;
  if (load.state === 'ready') {
    const detail = load.value;
    const product = detail.content;
    body = product.model ? <Configurator key={handle + (routeFinish ?? '')} requested={routeFinish} detail={detail} product={{ ...product, model: product.model }} /> : <NoModel product={product} />;
  } else if (load.state === 'missing') body = <ProductMissing />;
  else if (load.state === 'error') body = <LoadFailed onRetry={retry} />;
  else body = <PageSkeleton />;
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {body}
    </StorefrontPage>
  );
}
