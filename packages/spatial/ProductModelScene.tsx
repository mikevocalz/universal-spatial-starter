'use client';

import { useEffect } from 'react';
import { useInstanceStore, useStore } from '@acme/ui';
import { isViroAvailable } from './viro-availability';
import { Viro3DObject, ViroAmbientLight, ViroAnimations, ViroDirectionalLight, ViroNode, ViroScene } from './viro';

/** An approved product model as the storefront reads it (packages/app/content/model.ts, ApprovedModel). */
export interface ProductModelSource {
  readonly url: string;
  readonly scale: number;
  readonly position: readonly [number, number, number];
  readonly rotation: readonly [number, number, number];
}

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
 * on phones; AR placement (W7) reuses the source and scale.
 */
export function ProductModelScene({ model }: { model: ProductModelSource }) {
  const store = useInstanceStore(() => ({ ready: false }));
  const ready = useStore(store, (state) => state.ready);
  useEffect(() => {
    if (!isViroAvailable()) return;
    registerTurntable();
    store.setState({ ready: true });
  }, [store]);
  if (!ready) return <></>;
  const [x, y, z] = model.position;
  return (
    <ViroScene>
      <ViroAmbientLight color="#ffffff" intensity={250} />
      <ViroDirectionalLight color="#ffffff" direction={[-0.4, -1, -0.6]} />
      <ViroNode position={[0, -0.6, -3.5]} animation={{ name: 'productTurntable', run: true, loop: true }}>
        <Viro3DObject
          source={{ uri: model.url }}
          type="GLB"
          position={[x, y, z]}
          rotation={[...model.rotation]}
          scale={[model.scale, model.scale, model.scale]}
        />
      </ViroNode>
    </ViroScene>
  );
}
