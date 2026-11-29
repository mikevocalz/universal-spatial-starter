'use client';

import { useMemo } from 'react';
import { Text, View } from '@acme/ui/tw';
import { ProductModelScene, type ProductModelSource } from './ProductModelScene';
import { Viro3DSceneNavigator } from './viro';
import { isViroAvailable } from './viro-availability';

/** The product's approved model on Viro, the scene the web page draws too. */
export function ProductModelStage({ model, label, unavailable }: { model: ProductModelSource; label: string; unavailable?: string }) {
  // A new URL is a new scene: a swapped model never shows the old file.
  const scene = useMemo(() => {
    const Scene = () => <ProductModelScene model={model} />;
    return Scene;
  }, [model]);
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
