'use client';

import { useEffect, useMemo, type ComponentType } from 'react';
import { View } from '@acme/ui/tw';
import { useInstanceStore } from '@acme/ui';
import { ProductModelScene, type ProductModelSource, type ViroLighting } from './ProductModelScene';
import { Viro3DSceneNavigator } from './viro';
import type { ViroCloth } from './viro-cloth';

export type { ViroCloth, ViroClothSlot } from './viro-cloth';

type WebNavigatorProps = {
  initialScene: { scene: ComponentType<any> };
  webRendererOptions: { assetBaseUrl: string };
  showReticle?: boolean;
  style?: Record<string, unknown>;
};

const WebViro3DSceneNavigator = Viro3DSceneNavigator as unknown as ComponentType<WebNavigatorProps>;

/** The product's approved model in the Viro Web Renderer, the same scene the app draws. */
/**
 * `unavailable` is the native fallback's text; the Viro Web Renderer is always present on web.
 * `cloth` is not drawn here: the Viro Web Renderer has no per-material merge
 * (react-viro's `materialOverrides` is iOS and Android), and on web the
 * configurator draws the cloth and its fade with three.js (ConfiguratorCanvas.web).
 */
export function ProductModelStage({ model, label, lighting = null }: { model: ProductModelSource; label: string; unavailable?: string; lighting?: ViroLighting | null; cloth?: ViroCloth | null }) {
  // Lighting changes flow through the store; the scene itself is built once per model.
  const lightingStore = useInstanceStore<{ lighting: ViroLighting | null }>(() => ({ lighting }));
  useEffect(() => {
    lightingStore.setState({ lighting });
  }, [lightingStore, lighting]);
  // A new URL is a new scene: a swapped model never shows the old file.
  const scene = useMemo(() => {
    const Scene = () => <ProductModelScene model={model} lighting={lightingStore} />;
    return Scene;
  }, [model, lightingStore]);
  return (
    <View role="img" aria-label={label} className="relative aspect-square w-full bg-surface-sunken md:aspect-[4/3]">
      <WebViro3DSceneNavigator
        key={model.url}
        initialScene={{ scene }}
        webRendererOptions={{ assetBaseUrl: '/viro/wasm/' }}
        showReticle={false}
        // Navigator host props are a style object, not a className target.
        style={{ flex: 1 }}
      />
    </View>
  );
}
