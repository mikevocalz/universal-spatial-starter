'use client';

import { useEffect } from 'react';
import type { StoreApi } from 'zustand/vanilla';
import { useInstanceStore, useStore } from '@acme/ui';
import { isViroAvailable } from './viro-availability';
import { Viro3DObject, ViroAmbientLight, ViroAnimations, ViroDirectionalLight, ViroNode, ViroScene } from './viro';
import { useClothOverrides, type ClothStore } from './viro-cloth';

/** An approved product model as the storefront reads it (packages/app/content/model.ts, ApprovedModel). */
export interface ProductModelSource {
  readonly url: string;
  readonly scale: number;
  readonly position: readonly [number, number, number];
  readonly rotation: readonly [number, number, number];
}

/**
 * A simulated light for the scene (Studio+ lighting, packages/app/lighting).
 * Intensities are Viro's: a directional light defaults to 1000.
 */
export interface ViroLighting {
  readonly ambientColor: string;
  readonly ambientIntensity: number;
  readonly sunColor: string;
  readonly sunIntensity: number;
  readonly sunDirection: readonly [number, number, number];
}

/** The studio light every customer sees, as the scene drew it before W9. */
export const STUDIO_LIGHTING: ViroLighting = { ambientColor: '#ffffff', ambientIntensity: 250, sunColor: '#ffffff', sunIntensity: 1000, sunDirection: [-0.4, -1, -0.6] };

/**
 * Lighting reaches the scene through a store, not props: a scene navigator
 * reads its initial scene once, so a prop change would never arrive.
 */
export type LightingStore = StoreApi<{ lighting: ViroLighting | null }>;

let registered = false;
function registerTurntable() {
  if (registered) return;
  ViroAnimations.registerAnimations({
    productTurntable: { properties: { rotateY: '+=360' }, duration: 24000, easing: 'Linear' },
  });
  registered = true;
}

/**
 * One product model on a slow turntable, in front of the viewer at true
 * size: the GLB is in metres and `scale` is the merchant's correction, so a
 * 2.9 m sofa reads as 2.9 m. The same scene runs on the Viro Web Renderer and
 * on phones; AR placement (W7) reuses the source and scale. On phones
 * `cloth` dresses the model's named materials and fades between picks
 * (viro-cloth.ts); only the native stage passes it.
 */
export function ProductModelScene({ model, lighting: lightingStore, cloth }: { model: ProductModelSource; lighting?: LightingStore; cloth?: ClothStore }) {
  const store = useInstanceStore(() => ({ ready: false }));
  const ready = useStore(store, (state) => state.ready);
  const fallback = useInstanceStore<{ lighting: ViroLighting | null }>(() => ({ lighting: null }));
  const light = useStore(lightingStore ?? fallback, (state) => state.lighting) ?? STUDIO_LIGHTING;
  // The picked cloth on the model's named materials (react-viro materialOverrides, iOS and Android).
  const materialOverrides = useClothOverrides(cloth);
  useEffect(() => {
    if (!isViroAvailable()) return;
    registerTurntable();
    store.setState({ ready: true });
  }, [store]);
  if (!ready) return <></>;
  const [x, y, z] = model.position;
  return (
    <ViroScene>
      <ViroAmbientLight color={light.ambientColor} intensity={light.ambientIntensity} />
      <ViroDirectionalLight color={light.sunColor} intensity={light.sunIntensity} direction={light.sunDirection as [number, number, number]} />
      <ViroNode position={[0, -0.6, -3.5]} animation={{ name: 'productTurntable', run: true, loop: true }}>
        <Viro3DObject
          source={{ uri: model.url }}
          type="GLB"
          position={[x, y, z]}
          rotation={[...model.rotation]}
          scale={[model.scale, model.scale, model.scale]}
          materialOverrides={materialOverrides}
        />
      </ViroNode>
    </ViroScene>
  );
}
