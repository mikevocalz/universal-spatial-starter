'use client';

import { useRef, type ComponentRef } from 'react';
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
 * piece then drags along that surface's world plane (dragType FixedToPlane,
 * whose `dragPlane` Viro reads in world space) and turns about its normal
 * with two fingers. Taps do nothing while tracking is not normal, so a piece
 * is never dropped onto a surface the session is unsure of; what is placed
 * stays where it is when tracking drops.
 *
 * Lighting fits the phone AR budget (viroreact-device-quality-profiles,
 * ARKit/ARCore): one ambient fill, one directional key, no shadow casters.
 * Privacy: plane anchors live in the AR session only; nothing is stored or sent.
 */
export function ProductARScene({ model, surface, store }: { model: ProductModelSource; surface: ARSurface; store: ProductARStore }) {
  const selector = useRef<ComponentRef<typeof ViroARPlaneSelector>>(null);
  const normalTracking = useStore(store, (s) => s.tracking === 'normal');
  const placed = useStore(store, (s) => s.placed);
  const rotation = useStore(store, (s) => s.rotationDeg + s.gestureDeg);
  const session = useStore(store, (s) => s.session);
  const [x, y, z] = model.position;
  // A wall piece's back faces the wall: its authored +Z (front) turns onto the plane's +Y (out of the wall).
  const seat: Vec3 = surface === 'wall' ? [-90, 0, 0] : [0, 0, 0];

  return (
    <ViroARScene
      anchorDetectionTypes={surface === 'wall' ? ['PlanesVertical'] : ['PlanesHorizontal']}
      onAnchorFound={(anchor) => selector.current?.handleAnchorFound(anchor)}
      onAnchorUpdated={(anchor) => selector.current?.handleAnchorUpdated(anchor)}
      onAnchorRemoved={(anchor) => anchor && selector.current?.handleAnchorRemoved(anchor)}
      onTrackingUpdated={(state, reason) => store.getState().track(state, reason)}
    >
      <ViroAmbientLight color={palette.white} intensity={350} />
      <ViroDirectionalLight color={palette.white} direction={[-0.3, -1, -0.4]} intensity={800} />
      <ViroARPlaneSelector
        ref={selector}
        key={session}
        alignment={surface === 'wall' ? 'Vertical' : 'HorizontalUpward'}
        minWidth={MIN_PLANE[surface]}
        minHeight={MIN_PLANE[surface]}
        disableClickSelection={!normalTracking || placed !== null}
        onPlaneSelected={(plane, tap) => {
          if (tap) store.getState().place(tap, planeNormal(plane.rotation));
        }}
      >
        <ViroNode
          rotation={[0, rotation, 0]}
          dragType="FixedToPlane"
          dragPlane={placed ? { planePoint: placed.point, planeNormal: placed.normal, maxDistance: MAX_DRAG_DISTANCE } : undefined}
          onRotate={(state, factor) => store.getState().rotate(-factor, state === ROTATE_END)}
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
      </ViroARPlaneSelector>
    </ViroARScene>
  );
}
