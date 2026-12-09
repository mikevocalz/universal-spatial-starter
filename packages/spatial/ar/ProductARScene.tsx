'use client';

import { useEffect, useRef, type ComponentRef } from 'react';
import { useStore } from 'zustand';
import { palette } from '@acme/theme';
import type { ProductModelSource } from '../ProductModelScene';
import { Viro3DObject, ViroAmbientLight, ViroARPlaneSelector, ViroARScene, ViroDirectionalLight, ViroNode } from '../viro';
import type { ProductARStore, Vec3 } from './product-ar-store';
import { planeNormal } from './tracking';

export type ARSurface = 'floor' | 'wall';

/** Far enough for a room's diagonal; Viro's own Studio scenes use the same bound (dragConfiguration.ts, MAX_DRAG_DISTANCE). */
const MAX_DRAG_DISTANCE = 12;
/** ViroRotateStateTypes.ROTATE_END (dist/components/Types/ViroEvents.d.ts). */
const ROTATE_END = 3;
/** Smallest surface worth offering, in metres: a sofa does not go on a shelf. */
const MIN_PLANE = { floor: 0.5, wall: 0.4 } as const;

/**
 * The product on a detected floor or wall at true size: the GLB is in metres
 * and `scale` is the merchant's correction, so nothing here rescales it.
 *
 * Placement is one tap on a detected surface (ViroARPlaneSelector). The
 * floor piece stays upright at the world-space tap point until Place again.
 * Wall pieces retain plane-relative drag and rotation. Placement is available
 * once tracking is normal.
 *
 * Lighting fits the phone AR budget (viroreact-device-quality-profiles,
 * ARKit/ARCore): one ambient fill, one directional key, no shadow casters.
 * Privacy: plane anchors live in the AR session only; nothing is stored or sent.
 */
export function ProductARScene({ model, surface, store }: { model: ProductModelSource; surface: ARSurface; store: ProductARStore }) {
  const selectorRef = useRef<ComponentRef<typeof ViroARPlaneSelector>>(null);
  const normalTracking = useStore(store, (s) => s.tracking === 'normal');
  const placed = useStore(store, (s) => s.placed);
  const rotation = useStore(store, (s) => s.rotationDeg + s.gestureDeg);
  const session = useStore(store, (s) => s.session);
  const [x, y, z] = model.position;
  // A wall piece's back faces the wall: its authored +Z (front) turns onto the plane's +Y (out of the wall).
  const seat: Vec3 = surface === 'wall' ? [-90, 0, 0] : [0, 0, 0];

  // Keep the selector mounted so reset can reuse planes already discovered in this session.
  useEffect(() => {
    selectorRef.current?.reset();
  }, [session]);

  const product = placed && (
    <ViroNode
      position={surface === 'floor' ? placed.point : undefined}
      rotation={surface === 'wall' ? [0, rotation, 0] : undefined}
      dragType={surface === 'wall' ? 'FixedToPlane' : undefined}
      dragPlane={surface === 'wall' ? { planePoint: placed.point, planeNormal: placed.normal, maxDistance: MAX_DRAG_DISTANCE } : undefined}
      onRotate={surface === 'wall' ? (state, factor) => store.getState().rotate(-factor, state === ROTATE_END) : undefined}
    >
      <Viro3DObject
        source={{ uri: model.url }}
        type="GLB"
        {...(model.morph ? { morphTargets: [{ target: model.morph, weight: 1 }] } : {})}
        position={[x, y, z]}
        rotation={[model.rotation[0] + seat[0], model.rotation[1] + seat[1], model.rotation[2] + seat[2]]}
        scale={[model.scale, model.scale, model.scale]}
        onLoadStart={() => store.getState().setModel('loading')}
        onLoadEnd={() => store.getState().setModel('ready')}
        onError={() => store.getState().setModel('failed')}
      />
    </ViroNode>
  );

  return (
    <ViroARScene
      anchorDetectionTypes={surface === 'wall' ? ['PlanesVertical'] : ['PlanesHorizontal']}
      onAnchorFound={(anchor) => selectorRef.current?.handleAnchorFound(anchor)}
      onAnchorUpdated={(anchor) => selectorRef.current?.handleAnchorUpdated(anchor)}
      onAnchorRemoved={(anchor) => anchor && selectorRef.current?.handleAnchorRemoved(anchor)}
      onTrackingUpdated={(state, reason) => store.getState().track(state, reason)}
    >
      <ViroAmbientLight color={palette.white} intensity={350} />
      <ViroDirectionalLight color={palette.white} direction={[-0.3, -1, -0.4]} intensity={800} />
      <ViroARPlaneSelector
        ref={selectorRef}
        alignment={surface === 'wall' ? 'Vertical' : 'HorizontalUpward'}
        minWidth={MIN_PLANE[surface]}
        minHeight={MIN_PLANE[surface]}
        disableClickSelection={!normalTracking || placed !== null}
        onPlaneSelected={(plane, tap) => {
          const state = store.getState();
          if (state.placed) return;
          if (!tap || state.tracking !== 'normal') {
            selectorRef.current?.reset();
            return;
          }
          state.place(tap, surface === 'floor' ? [0, 1, 0] : planeNormal(plane.rotation));
        }}
      >
        {surface === 'wall' ? product : null}
      </ViroARPlaneSelector>
      {/* A floor product uses world up and keeps its pose when the detected plane changes. */}
      {surface === 'floor' ? product : null}
    </ViroARScene>
  );
}
