'use client';
import { useMemo } from 'react';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { View, Text } from '@acme/ui/tw';
import { ViroARSceneNavigator } from '@reactvision/react-viro/dist/components/AR/ViroARSceneNavigator.web';
import type { ProductModelSource } from '../ProductModelScene';
import { ProductARScene, type ARSurface } from './ProductARScene';
import { createProductARStore } from './product-ar-store';

const renderer = { assetBaseUrl: '/viro/orbit-1.4.0/wasm/' };
const options = { detectPlanes: true, renderWhileLimited: false };

export function ProductRoom({ model, surface }: { model: ProductModelSource; surface: ARSurface }) {
  const store = useMemo(createProductARStore, []);
  const ui = useInstanceStore(() => ({ problem: '' }));
  const problem = useStore(ui, (state) => state.problem);
  const scene = useMemo(() => ({ scene: () => <ProductARScene model={model} surface={surface} store={store} /> }), [model, surface, store]);
  return (
    <View className="gap-3">
      <View className="relative h-[65svh] min-h-80 w-full overflow-hidden rounded-media bg-surface-sunken">
        <ViroARSceneNavigator initialScene={scene} webRendererOptions={renderer} arOptions={options}
          slamScriptUrl="/viro/slam/tinyvio-slam.js" style={{ width: '100%', height: '100%' }}
          startLabel="Allow camera and motion access to place this piece."
          onWebRendererError={() => ui.setState({ problem: 'This browser could not start the 3D renderer. Open XR View in a recent mobile browser or the Atelier app.' })}
          onMotionUnavailable={() => ui.setState({ problem: 'Allow motion access on your phone to track the room.' })} />
      </View>
      {problem ? <Text accessibilityLiveRegion="polite" className="font-sans text-base text-text">{problem}</Text> : null}
    </View>
  );
}
