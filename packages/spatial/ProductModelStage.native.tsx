'use client';

import { useEffect, useMemo } from 'react';
import { Text, View } from '@acme/ui/tw';
import { useInstanceStore } from '@acme/ui';
import { ProductModelScene, type ProductModelSource, type ViroLighting } from './ProductModelScene';
import { Viro3DSceneNavigator } from './viro';
import type { ViroCloth } from './viro-cloth';
import { isViroAvailable } from './viro-availability';

export type { ViroCloth, ViroClothSlot } from './viro-cloth';

/** The product's approved model on Viro, the scene the web page draws too. */
export function ProductModelStage({ model, label, unavailable, lighting = null, cloth = null }: { model: ProductModelSource; label: string; unavailable?: string; lighting?: ViroLighting | null; cloth?: ViroCloth | null }) {
  // Lighting and cloth changes flow through stores; the scene itself is built once per model.
  const lightingStore = useInstanceStore<{ lighting: ViroLighting | null }>(() => ({ lighting }));
  useEffect(() => {
    lightingStore.setState({ lighting });
  }, [lightingStore, lighting]);
  const clothStore = useInstanceStore<{ cloth: ViroCloth | null }>(() => ({ cloth }));
  useEffect(() => {
    clothStore.setState({ cloth });
  }, [clothStore, cloth]);
  // A new URL is a new scene: a swapped model never shows the old file.
  const scene = useMemo(() => {
    const Scene = () => <ProductModelScene model={model} lighting={lightingStore} cloth={clothStore} />;
    return Scene;
  }, [model, lightingStore, clothStore]);
  if (!isViroAvailable()) {
    return (
      <View className="aspect-square w-full items-center justify-center bg-surface-sunken p-6">
        <Text className="text-center font-sans text-base text-text-muted">{unavailable ?? label}</Text>
      </View>
    );
  }
  return (
    <View accessible accessibilityLabel={label} className="aspect-square w-full bg-surface-sunken">
      <Viro3DSceneNavigator
        key={model.url}
        initialScene={{ scene: scene as never }}
        // Navigator host props are a style object, not a className target.
        style={{ flex: 1 }}
      />
    </View>
  );
}
