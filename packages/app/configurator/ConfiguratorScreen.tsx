'use client';
import { useCallback, useMemo } from 'react';
// Image is used only for its static resolveAssetSource (a Metro asset id to a URI), never rendered.
// eslint-disable-next-line no-restricted-imports
import { Image, Platform, useColorScheme } from 'react-native';
import { Link } from 'solito/link';
import { imageByKey } from '@acme/assets/images';
import { atelier, semantic } from '@acme/theme';
import { useInstanceStore, useStore } from '@acme/ui';
import { Photo } from '@acme/ui/Photo';
import type { ThreeBackend } from '@acme/ui/three';
import { ConfiguratorCanvas } from './ConfiguratorCanvas';
import { H1, H2, Main, P, Pressable, ScrollView, Section, Text, View } from '@acme/ui/tw';
import { ModelStage } from '../content/ModelStage';
import { fetchProduct } from '../content/load';
import type { ImageRef, MaterialMapping, ProductView } from '../content/model';
import { contentOrigin } from '../content/origin';
import { photoSource } from '../content/PageSections';
import { LoadFailed, PageSkeleton, ProductMissing } from '../content/states';
import { useLoad } from '../content/use-load';
import { configuratorCopy as copy } from '../copy/configurator';
import { addPieceToBag, useRoomBagAvailable, type RoomBagOutcome } from '../spaces/bag-handoff';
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
  material: string | null;
  status: ConfiguratorStatus;
  /** null until ThreeCanvas reports; `none` when no backend runs here. */
  backend: ThreeBackend | 'none' | null;
  adding: boolean;
  outcome: RoomBagOutcome | null;
}

function Configurator({ product }: { product: ProductView & { model: NonNullable<ProductView['model']> } }) {
  const store = useInstanceStore<ConfiguratorState>(() => ({ material: product.materials[0]?.key ?? null, status: 'loading', backend: null, adding: false, outcome: null }));
  const material = useStore(store, (s) => s.material);
  const status = useStore(store, (s) => s.status);
  const backend = useStore(store, (s) => s.backend);
  const adding = useStore(store, (s) => s.adding);
  const outcome = useStore(store, (s) => s.outcome);
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const picked = product.materials.find((m) => m.key === material) ?? null;

  const slots = useMemo<SlotTexture[]>(() => {
    // Every slot any option retextures: the picked option's tile, or the model's own finish.
    const all = [...new Set(product.materialMappings.map((m) => m.slot))];
    return all.map((slot) => {
      const row = product.materialMappings.find((m) => m.slot === slot && m.optionValue === material);
      return { slot, url: row ? tileUrl(row) : null };
    });
  }, [product.materialMappings, material]);
  const pickedHasTile = product.materialMappings.some((m) => m.optionValue === material && tileUrl(m) !== null);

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
      onStatus: (next) => store.setState({ status: next }),
    }),
    [product.model, slots, scheme, store],
  );

  const bagAvailable = useRoomBagAvailable();
  const addToBag = async () => {
    if (!picked || store.getState().adding) return;
    store.setState({ adding: true, outcome: null });
    try {
      const result = await addPieceToBag({ productId: product.id, handle: product.handle, materialKey: picked.key, quantity: 1 });
      store.setState({ adding: false, outcome: result });
    } catch {
      // The sink is the network cart once M6 installs it; a failed add says so and leaves the button usable.
      const line = { productId: product.id, handle: product.handle, materialKey: picked.key, quantity: 1 };
      store.setState({ adding: false, outcome: { added: 0, refused: [{ line, reason: copy.addFailed }] } });
    }
  };
  const onBackendChange = useCallback((next: ThreeBackend | null) => store.setState({ backend: next ?? 'none' }), [store]);

  const viroFallback = (body: string) => (
    <View className="gap-3">
      <ModelStage model={product.model} title={product.title} />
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
              <ConfiguratorCanvas params={params} label={copy.canvasLabel(product.title, picked?.name ?? product.title)} onBackendChange={onBackendChange} />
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
          {product.materials.length === 0 ? (
            <P className={`${reading} my-0 text-base text-text-muted`}>{copy.noMaterialsBody}</P>
          ) : (
            <View role="radiogroup" aria-labelledby="configurator-material" className="border-t border-border">
              {product.materials.map((m) => {
                const selected = m.key === material;
                return (
                  <Pressable
                    key={m.key}
                    role="radio"
                    aria-checked={selected}
                    onPress={() => store.setState({ material: m.key, outcome: null })}
                    className={`min-h-14 flex-row items-center gap-4 border-b border-border px-1 focus-visible:outline-2 focus-visible:outline-focus ${selected ? 'bg-surface-sunken' : 'hover:bg-surface-sunken'}`}
                  >
                    {m.swatch ? (
                      <Photo image={photoSource(m.swatch)} alt="" className={`h-10 w-10 bg-surface-sunken ${selected ? 'border-2 border-accent' : ''}`} sizes="40px" />
                    ) : (
                      <View className={`h-10 w-10 bg-surface-sunken ${selected ? 'border-2 border-accent' : ''}`} />
                    )}
                    <Text className={`${reading} flex-1 text-base ${selected ? 'font-semibold' : ''}`}>{m.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          {picked ? (
            <Text aria-live="polite" className={`${reading} text-base text-text-muted`}>
              {pickedHasTile || product.materialMappings.length === 0 ? copy.materialPicked(picked.name) : copy.noSwatch}
            </Text>
          ) : null}

          <View className="gap-3 border-t border-border pt-6">
            {bagAvailable ? (
              <Pressable role="button" aria-disabled={!picked || adding} onPress={() => void addToBag()} className={cta}>
                <Text className="font-sans text-base font-semibold text-on-cta">{adding ? copy.adding : copy.addToBag}</Text>
              </Pressable>
            ) : (
              <Link href={`/products/${product.handle}`}>
                <Text className="font-sans text-base font-semibold text-accent underline">{copy.backToProduct}</Text>
              </Link>
            )}
            {outcome ? (
              <View aria-live="polite" className="gap-2">
                {outcome.added > 0 ? <Text className={`${reading} text-base`}>{copy.added(outcome.added)}</Text> : null}
                {outcome.refused.map((r) => (
                  <Text key={`${r.line.productId}:${r.line.materialKey}`} className="font-sans text-base text-danger">
                    {copy.refused(r.reason)}
                  </Text>
                ))}
                <Link href="/bag">
                  <Text className="font-sans text-base text-accent underline">{copy.viewBag}</Text>
                </Link>
              </View>
            ) : null}
            {Platform.OS !== 'web' ? (
              <Link href={`/products/${product.handle}/ar`}>
                <View className={quiet}>
                  <Text className={`${reading} text-base font-semibold`}>{copy.viewInRoom}</Text>
                </View>
              </Link>
            ) : null}
          </View>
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
  const { load, retry } = useLoad(undefined, () => fetchProduct(contentOrigin(), handle, Platform.OS === 'web' ? 'web' : 'app'));
  let body;
  if (load.state === 'ready') {
    const product = load.value;
    body = product.model ? <Configurator product={{ ...product, model: product.model }} /> : <NoModel product={product} />;
  } else if (load.state === 'missing') body = <ProductMissing />;
  else if (load.state === 'error') body = <LoadFailed onRetry={retry} />;
  else body = <PageSkeleton />;
  return (
    <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {body}
    </ScrollView>
  );
}
