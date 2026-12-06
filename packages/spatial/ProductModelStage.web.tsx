'use client';

import { useEffect, useMemo, type ComponentType } from 'react';
import { SceneFrame, useInstanceStore } from '@acme/ui';
import { ProductModelScene, type ProductModelSource, type ViroLighting } from './ProductModelScene';
import { Viro3DSceneNavigator } from './viro';

type WebNavigatorProps = {
  initialScene: { scene: ComponentType<any> };
  webRendererOptions: { assetBaseUrl: string };
  showReticle?: boolean;
  style?: Record<string, unknown>;
};

const WebViro3DSceneNavigator = Viro3DSceneNavigator as unknown as ComponentType<WebNavigatorProps>;

/** The product's approved model in the Viro Web Renderer, the same scene the app draws. */
/** `unavailable` is the native fallback's text; the Viro Web Renderer is always present on web. */
export function ProductModelStage({ model, label, lighting = null }: { model: ProductModelSource; label: string; unavailable?: string; lighting?: ViroLighting | null }) {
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
    <SceneFrame role="img" aria-label={label}>
      <WebViro3DSceneNavigator
        key={model.url}
        initialScene={{ scene }}
        webRendererOptions={{ assetBaseUrl: '/viro/orbit-1.4.0/wasm/' }}
        showReticle={false}
        // Navigator host props are a style object, not a className target.
        style={{ flex: 1 }}
      />
    </SceneFrame>
  );
}
