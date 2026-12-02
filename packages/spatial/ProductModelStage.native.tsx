'use client';

import { useEffect, useMemo } from 'react';
import { Text } from '@acme/ui/tw';
import { SceneFrame, useInstanceStore } from '@acme/ui';
import { ProductModelScene, type ProductModelSource, type ViroLighting } from './ProductModelScene';
import { Viro3DSceneNavigator } from './viro';
import { isViroAvailable } from './viro-availability';

/** The product's approved model on Viro, the scene the web page draws too. */
export function ProductModelStage({ model, label, unavailable, lighting = null }: { model: ProductModelSource; label: string; unavailable?: string; lighting?: ViroLighting | null }) {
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
  if (!isViroAvailable()) {
    return (
      <SceneFrame aspect="square" className="items-center justify-center p-6">
        <Text className="text-center font-sans text-base text-text-muted">{unavailable ?? label}</Text>
      </SceneFrame>
    );
  }
  return (
    <SceneFrame accessible accessibilityLabel={label} aspect="square">
      <Viro3DSceneNavigator
        key={model.url}
        initialScene={{ scene: scene as never }}
        // Navigator host props are a style object, not a className target.
        style={{ flex: 1 }}
      />
    </SceneFrame>
  );
}
