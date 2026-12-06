'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { View, Text } from '@acme/ui/tw';
import type { ViroArSession } from '@reactvision/viro-web-renderer';
import { palette } from '@acme/theme';
import { ViroARSceneNavigator } from '@reactvision/react-viro/dist/components/AR/ViroARSceneNavigator.web';
import { ViroARScene, type ViroARSceneHandle } from '@reactvision/react-viro/dist/components/AR/ViroARScene.web';
import { Viro3DObject, ViroAmbientLight, ViroDirectionalLight, ViroNode } from '../viro.web';
import type { ProductModelSource } from '../ProductModelScene';
import type { ARSurface } from './ProductARScene';
import type { Vec3 } from './product-ar-store';

const renderer = { assetBaseUrl: '/viro/orbit-1.4.0/wasm/' };
const options = { detectPlanes: true, renderWhileLimited: false };
type Placement = { position: Vec3; rotation: Vec3 };

export function ProductRoom({ model, surface }: { model: ProductModelSource; surface: ARSurface }) {
  const host = useRef<HTMLElement | null>(null);
  const session = useRef<ViroArSession | null>(null);
  const metric = useRef(false);
  const sceneRef = useRef<ViroARSceneHandle>(null);
  const ui = useInstanceStore(() => ({ problem: '', ready: false, placed: null as Placement | null }));
  const problem = useStore(ui, (state) => state.problem);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    async function place(event: MouseEvent) {
      const canvas = event.target;
      if (!(canvas instanceof HTMLCanvasElement) || !ui.getState().ready) return;
      // TinyVIO can report normal rotation/position before it knows the room's scale.
      // Its public feature cloud starts only after the tracker has metric scale.
      if (session.current && !metric.current) {
        if (!session.current.getPointCloud().points.length) {
          ui.setState({ problem: 'Move the phone slowly until XR can measure the room, then tap again.' });
          return;
        }
        metric.current = true;
        session.current.setPointCloudEnabled(false);
      }
      const rect = canvas.getBoundingClientRect();
      const hits = await sceneRef.current?.performARHitTestWithPoint(
        (event.clientX - rect.left) * canvas.width / rect.width,
        (event.clientY - rect.top) * canvas.height / rect.height,
      );
      if (!sceneRef.current || !ui.getState().ready) return;
      const hit = hits?.find((h) => h.type === 'ExistingPlaneUsingExtent' &&
        (surface === 'floor' ? h.normal[1] > 0.75 : Math.abs(h.normal[1]) < 0.25));
      if (hit) ui.setState({ placed: { position: hit.position, rotation: hit.transform.rotation }, problem: '' });
    }
    element.addEventListener('click', place);
    return () => element.removeEventListener('click', place);
  }, [surface, ui]);

  const scene = useMemo(() => {
    function RoomScene() {
      const placed = useStore(ui, (state) => state.placed);
      return <ViroARScene ref={sceneRef} anchorDetectionTypes={[surface === 'floor' ? 'PlanesHorizontal' : 'PlanesVertical']}>
        <ViroAmbientLight color={palette.white} intensity={350} />
        <ViroDirectionalLight color={palette.white} direction={[-0.3, -1, -0.4]} intensity={800} />
        {placed ? <ViroNode position={placed.position} rotation={placed.rotation}>
          <Viro3DObject source={{ uri: model.url }} type="GLB" position={[...model.position]}
            rotation={[model.rotation[0] + (surface === 'wall' ? -90 : 0), model.rotation[1], model.rotation[2]]}
            scale={[model.scale, model.scale, model.scale]}
            {...(model.morph ? { morphTargets: [{ target: model.morph, weight: 1 }] } : {})}
            onError={() => ui.setState({ problem: 'The model could not load. Reopen XR View to try again.' })} />
        </ViroNode> : null}
      </ViroARScene>;
    }
    return { scene: RoomScene };
  }, [model, surface, ui]);

  return (
    <View className="gap-3">
      <View ref={host as never} className="relative h-[65svh] min-h-80 w-full overflow-hidden rounded-media bg-surface-sunken">
        <ViroARSceneNavigator initialScene={scene} webRendererOptions={renderer} arOptions={options}
          slamScriptUrl="/viro/slam/tinyvio-slam.js" style={{ width: '100%', height: '100%' }}
          startLabel="Allow camera and motion access to place this piece."
          onSessionReady={(active) => {
            session.current = active;
            metric.current = false;
            active.setPointCloudEnabled(true);
          }}
          onTrackingUpdated={(state) => ui.setState({ ready: state === 3 })}
          onWebRendererError={() => ui.setState({ problem: 'This browser could not start the 3D renderer. Open XR View in a recent mobile browser or the Atelier app.' })}
          onMotionUnavailable={() => ui.setState({ problem: 'Allow motion access on your phone to track the room.' })} />
      </View>
      {problem ? <Text accessibilityLiveRegion="polite" className="font-sans text-base text-text">{problem}</Text> : null}
    </View>
  );
}
