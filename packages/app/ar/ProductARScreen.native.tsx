'use client';
import { useEffect, useRef, type RefObject } from 'react';
import { useInstanceStore, useStore } from '@acme/ui';
import { H2, P, Pressable, Text, View } from '@acme/ui/tw';
import { useStore as useZustand } from 'zustand';
import { ARStage, ProductARScene, createProductARStore, requestPhotoSave, type ARStageHandle, type ProductARStore } from '@acme/spatial/ar';
import { arCopy } from '../copy/ar';
import { fetchProduct } from '../content/load';
import { contentOrigin } from '../content/origin';
import type { ProductView } from '../content/model';
import { LoadFailed, PageSkeleton, ProductMissing } from '../content/states';
import { useLoad } from '../content/use-load';
import { addPieceToBag, useRoomBagAvailable } from '../spaces/bag-handoff';
import { ARGate, TrackingHint, primaryAction, secondaryAction, useARPhase } from './gate.native';

type Notice = { readonly tone: 'ok' | 'problem'; readonly text: string } | null;

function chosenMaterial(product: ProductView, requested: string | undefined) {
  return product.materials.find((m) => m.key === requested) ?? product.materials[0] ?? null;
}

function Controls({ product, materialKey, materialName, store, stage, ask }: {
  ask: <T>(prompt: () => Promise<T>) => Promise<T>;
  product: ProductView;
  materialKey: string | null;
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

  const bagAvailable = useRoomBagAvailable();
  const addToBag = async () => {
    if (!materialKey) return;
    ui.setState({ busy: true, notice: null });
    try {
      const outcome = await addPieceToBag({ productId: product.id, handle: product.handle, materialKey, quantity: 1 });
      const refused = outcome.refused[0];
      ui.setState({ busy: false, notice: outcome.added > 0 ? { tone: 'ok', text: arCopy.added(product.title) } : { tone: 'problem', text: refused?.reason ?? arCopy.addFailed } });
    } catch {
      ui.setState({ busy: false, notice: { tone: 'problem', text: arCopy.addFailed } });
    }
  };

  return (
    <View pointerEvents="box-none" className="absolute inset-0 justify-between px-4 pb-8 pt-4">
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
          {bagAvailable ? (
            <Pressable role="button" disabled={busy || !materialKey} onPress={() => void addToBag()} className={`${primaryAction} ${busy || !materialKey ? 'opacity-50' : ''}`}>
              <Text className="font-sans text-base font-semibold text-on-cta">{arCopy.addToBag}</Text>
            </Pressable>
          ) : null}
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

function PlaceProduct({ product, material }: { product: ProductView; material?: string }) {
  const { phase, allow, resume, ask } = useARPhase();
  const stage = useRef<ARStageHandle | null>(null);
  const store = useInstanceStore(() => ({ ar: createProductARStore() })).getState().ar;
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
  const chosen = chosenMaterial(product, material);
  return (
    <View className="flex-1 bg-surface-sunken">
      <ARStage ref={stage} scene={ProductARScene} sceneProps={{ model: product.model, surface: product.arPlacement, store }} />
      <Controls product={product} materialKey={chosen?.key ?? null} materialName={chosen?.name ?? null} store={store} stage={stage} ask={ask} />
    </View>
  );
}

/**
 * "View in your room": the piece's approved model at true size on a floor
 * or wall the camera finds, in the material the product page had chosen.
 */
export function ProductARScreen({ handle, material }: { handle: string; material?: string }) {
  const { load, retry } = useLoad(undefined, () => fetchProduct(contentOrigin(), handle, 'app'));
  if (load.state === 'ready') return <PlaceProduct product={load.value} material={material} />;
  if (load.state === 'missing') return <ProductMissing />;
  if (load.state === 'error') return <LoadFailed onRetry={retry} />;
  return <PageSkeleton />;
}
