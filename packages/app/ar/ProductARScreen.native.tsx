'use client';
import { useEffect, useRef, type RefObject } from 'react';
import { useInstanceStore, useStore } from '@acme/ui';
import { H2, P, Pressable, Text, View } from '@acme/ui/tw';
import { useStore as useZustand } from 'zustand';
import { ARStage, ProductARScene, createProductARStore, requestPhotoSave, type ARStageHandle, type ProductARStore } from '@acme/spatial/ar';
import { CloseRoom } from '../screens/CloseRoom';
import { useRoomModel } from './use-room-model';
import { arCopy } from '../copy/ar';
import { finishMorphTarget, type ProductView } from '../content/model';
import { LoadFailed } from '../content/load-failed';
import { PageSkeleton, ProductMissing } from '../content/states';
import { bagStore } from '../storefront/bag';
import { initialChoice, rememberChoice, variantLabel } from '../storefront/picked-variant';
import { variantFor, type ProductDetail, type VariantView } from '../storefront/product-detail';
import { useProduct } from '../storefront/use-product';
import { ARGate, TrackingHint, primaryAction, secondaryAction, useARPhase } from './gate.native';

type Notice = { readonly tone: 'ok' | 'problem'; readonly text: string } | null;

/**
 * The variant to place: the one named by `?material=` (an option value or its
 * `optval_` id), else the product page's pick (M6 selectionStore), else the
 * page's default.
 */
function chosenVariant(detail: ProductDetail, requested: string | undefined): VariantView | null {
  const named = requested ? detail.variants.find((v) => v.id === requested || v.optionValueIds.includes(requested) || Object.values(v.options).includes(requested)) : undefined;
  return named ?? variantFor(detail, initialChoice(detail));
}

function Controls({ product, variant, materialName, store, stage, ask }: {
  ask: <T>(prompt: () => Promise<T>) => Promise<T>;
  product: ProductView;
  variant: VariantView | null;
  materialName: string | null;
  store: ProductARStore;
  stage: RefObject<ARStageHandle | null>;
}) {
  const tracking = useZustand(store, (s) => s.tracking);
  const placed = useZustand(store, (s) => s.placed !== null);
  const modelState = useZustand(store, (s) => s.model);
  const ui = useInstanceStore<{ notice: Notice; busy: boolean }>(() => ({ notice: null, busy: false }));
  const notice = useStore(ui, (s) => s.notice);
  const busy = useStore(ui, (s) => s.busy);

  const hint =
    tracking !== 'normal'
      ? arCopy.tracking[tracking]
      : !placed
        ? product.arPlacement === 'wall'
          ? arCopy.placeWall
          : arCopy.placeFloor
        : modelState === 'loading'
          ? arCopy.modelLoading
          : modelState === 'failed'
            ? arCopy.modelFailed
            : arCopy.placedHint;

  const snapshot = async () => {
    if (ui.getState().busy) return;
    ui.setState({ busy: true, notice: null });
    try {
      if (!(await ask(requestPhotoSave))) {
        ui.setState({ busy: false, notice: { tone: 'problem', text: arCopy.photosDenied } });
        return;
      }
      const saved = (await stage.current?.snapshot(`atelier-${product.handle}-${Date.now()}`)) === true;
      ui.setState({ busy: false, notice: saved ? { tone: 'ok', text: arCopy.snapshotSaved } : { tone: 'problem', text: arCopy.snapshotFailed } });
    } catch {
      ui.setState({ busy: false, notice: { tone: 'problem', text: arCopy.snapshotFailed } });
    }
  };

  const canAdd = variant?.available === true;
  const addToBag = async () => {
    if (!variant?.available || ui.getState().busy) return;
    ui.setState({ busy: true, notice: null });
    const ok = await bagStore.getState().add(variant.id, 1);
    const reason = bagStore.getState().error?.message;
    ui.setState({ busy: false, notice: ok ? { tone: 'ok', text: arCopy.added(product.title) } : { tone: 'problem', text: reason ?? arCopy.addFailed } });
  };

  return (
    <View pointerEvents="box-none" className="absolute inset-0 justify-between px-4 pb-8 pt-24">
      <TrackingHint text={hint} />
      <View className="gap-3 bg-surface-raised p-4">
        <View className="gap-1">
          <Text className="font-display text-lg font-semibold text-text">{product.title}</Text>
          {materialName ? <Text className="font-sans text-base text-text-muted">{arCopy.material(materialName)}</Text> : null}
        </View>
        {notice ? (
          <Text accessibilityLiveRegion="polite" className={`font-sans text-base ${notice.tone === 'ok' ? 'text-success' : 'text-danger'}`}>
            {notice.text}
          </Text>
        ) : null}
        <View className="flex-row flex-wrap gap-3">
          <Pressable role="button" disabled={busy || !canAdd} onPress={() => void addToBag()} className={`${primaryAction} ${busy || !canAdd ? 'opacity-50' : ''}`}>
            <Text className="font-sans text-base font-semibold text-on-cta">{arCopy.addToBag}</Text>
          </Pressable>
          <Pressable role="button" disabled={busy || !placed} onPress={() => void snapshot()} className={`${secondaryAction} ${busy || !placed ? 'opacity-50' : ''}`}>
            <Text className="font-sans text-base font-semibold text-text">{arCopy.snapshot}</Text>
          </Pressable>
          <Pressable role="button" disabled={!placed} onPress={() => store.getState().reset()} className={`${secondaryAction} ${placed ? '' : 'opacity-50'}`}>
            <Text className="font-sans text-base font-semibold text-text">{arCopy.placeAgain}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function PlaceProduct({ detail, material }: { detail: ProductDetail; material?: string }) {
  const product = detail.content;
  const { phase, allow, resume, ask } = useARPhase();
  const stage = useRef<ARStageHandle | null>(null);
  const store = useInstanceStore(() => ({ ar: createProductARStore() })).getState().ar;
  // Read once: the piece placed keeps the fabric it arrived in for the session.
  const variant = useInstanceStore(() => ({ v: chosenVariant(detail, material) })).getState().v;
  useEffect(() => rememberChoice(product.handle, variant), [product.handle, variant]);
  const room = useRoomModel(detail, variant, phase === 'running');
  // A resumed session starts clean: the old anchors died with the camera.
  useEffect(() => {
    if (phase !== 'running') return;
    store.setState({ tracking: 'initializing', everNormal: false, model: 'loading' });
    store.getState().reset();
  }, [phase, store]);

  const back = { label: arCopy.backToProduct, href: `/products/${product.handle}` };
  if (!product.model) {
    return (
      <View className="flex-1 gap-4 bg-bg px-4 pt-8">
        <H2 className="my-0 font-display text-2xl font-semibold text-text">{arCopy.noModelHeading}</H2>
        <P className="my-0 font-sans text-lg text-text-muted">{arCopy.noModelBody}</P>
      </View>
    );
  }
  const morph = finishMorphTarget(product.model.materialSlots, variant?.options);
  if (phase !== 'running') {
    return (
      <ARGate
        phase={phase}
        onAllow={() => void allow()}
        onResume={() => void resume()}
        heading={arCopy.primerHeading}
        reason={arCopy.primerReason}
        unsupportedBody={arCopy.unsupportedBody}
        fallback={back}
      />
    );
  }
  if (room.failed) return <LoadFailed onRetry={room.retry} />;
  if (!room.url) return <PageSkeleton />;
  return (
    <View className="flex-1 bg-surface-sunken">
      <ARStage ref={stage} scene={ProductARScene} sceneProps={{ model: { ...product.model, url: room.url, morph }, surface: product.arPlacement, store }} />
      <Controls product={product} variant={variant} materialName={variantLabel(detail, variant)} store={store} stage={stage} ask={ask} />
    </View>
  );
}

/**
 * "View in your room": the piece's approved model at true size on a floor
 * or wall the camera finds, in the material the product page had chosen.
 */
export function ProductARScreen({ handle, material }: { handle: string; material?: string }) {
  const { load, retry } = useProduct(handle);
  return (
    <View className="relative flex-1 bg-bg">
      {load.state === 'ready' ? <PlaceProduct detail={load.value} material={material} />
        : load.state === 'missing' ? <ProductMissing /> : load.state === 'error' ? <LoadFailed onRetry={retry} /> : <PageSkeleton />}
      <CloseRoom handle={handle} finish={material} />
    </View>
  );
}
