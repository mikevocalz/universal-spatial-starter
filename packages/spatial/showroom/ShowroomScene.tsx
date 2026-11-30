'use client';

import type { ProductModelSource } from '../ProductModelScene';
import { Viro3DObject, ViroAmbientLight, ViroDirectionalLight, ViroNode, ViroScene } from '../viro';
import { arcSlots } from './layout';

export interface ShowroomScenePiece {
  readonly key: string;
  readonly model: ProductModelSource;
  /** Declared width, metres, for spacing on the arc. */
  readonly widthM: number;
}

/**
 * A curated room on a headset: every piece at true size (GLB metres ×
 * the merchant's scale) on the floor, on an arc in front of the user.
 * Comfort posture: nothing moves; the user walks or turns to look, and the
 * horizon stays level. Privacy posture: reads no environment data, no
 * passthrough, no anchors. Budget: Quest 2 floor, one ambient and one
 * directional light, no shadows (viroreact-device-quality-profiles).
 */
export function ShowroomScene({ pieces }: { pieces: readonly ShowroomScenePiece[] }) {
  const slots = arcSlots(pieces.map((p) => p.widthM));
  return (
    <ViroScene>
      <ViroAmbientLight color="#ffffff" intensity={300} />
      <ViroDirectionalLight color="#fff4e6" direction={[-0.5, -1, -0.4]} />
      {slots.map((slot, i) => {
        const piece = pieces[i]!;
        const [x, y, z] = piece.model.position;
        return (
          <ViroNode key={piece.key} position={[...slot.position]} rotation={[0, slot.rotationY, 0]}>
            <Viro3DObject
              source={{ uri: piece.model.url }}
              type="GLB"
              position={[x, y, z]}
              rotation={[...piece.model.rotation]}
              scale={[piece.model.scale, piece.model.scale, piece.model.scale]}
            />
          </ViroNode>
        );
      })}
    </ViroScene>
  );
}
