'use client';

import { useStore } from 'zustand';
import { semantic } from '@acme/theme';
import type { ViroCameraARHitTest } from '@reactvision/react-viro';
import { ViroARScene, ViroMaterials, ViroPolyline, ViroQuad } from '../viro';
import type { MeasureStore } from './measure-store';

/** Hit types that lie on a detected or estimated surface, never a lone feature point. */
const SURFACE_HITS = new Set(['ExistingPlaneUsingExtent', 'ExistingPlane', 'EstimatedHorizontalPlane']);

let registered = false;
function registerMaterials() {
  if (registered) return;
  // Constant lighting: the reticle and line read the same in any room light.
  ViroMaterials.createMaterials({
    measureReticle: { diffuseColor: semantic['on-cta'].light, lightingModel: 'Constant' },
    measureLine: { diffuseColor: semantic.cta.dark, lightingModel: 'Constant' },
  });
  registered = true;
}

/**
 * Room measuring on the floor. Each frame Viro hit-tests the screen's centre
 * (onCameraARHitTest) and the reticle sits where that ray meets a detected
 * horizontal surface; the customer marks points with a 2D button, so nothing
 * depends on tapping a moving 3D target. Two points give a side, measured
 * across the floor with height ignored.
 *
 * Privacy: only the current hit point and the marked points exist, in
 * memory, for the screen's lifetime. No plane, mesh or frame is stored or sent.
 */
export function MeasureRoomScene({ store }: { store: MeasureStore }) {
  registerMaterials();
  const aim = useStore(store, (s) => s.aim);
  const start = useStore(store, (s) => s.start);

  const onHit = (event: ViroCameraARHitTest) => {
    const hit = event.hitTestResults.find((result) => SURFACE_HITS.has(result.type));
    store.getState().setAim(hit ? [hit.transform.position[0], hit.transform.position[1], hit.transform.position[2]] : null);
  };

  return (
    <ViroARScene
      anchorDetectionTypes={['PlanesHorizontal']}
      onTrackingUpdated={(state, reason) => store.getState().track(state, reason)}
      onCameraARHitTest={onHit}
    >
      {aim ? <ViroQuad position={aim} rotation={[-90, 0, 0]} width={0.04} height={0.04} materials={['measureReticle']} /> : null}
      {start ? <ViroQuad position={start} rotation={[-90, 0, 0]} width={0.03} height={0.03} materials={['measureLine']} /> : null}
      {start && aim ? <ViroPolyline points={[start, aim]} thickness={0.006} materials={['measureLine']} /> : null}
    </ViroARScene>
  );
}
