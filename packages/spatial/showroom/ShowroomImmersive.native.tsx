'use client';

import { useMemo, type ComponentType } from 'react';
import { isMetaHorizonXR, isPico, ViroXRSceneNavigator } from '../viro';
import { isViroAvailable } from '../viro-availability';
import { ShowroomScene, type ShowroomScenePiece } from './ShowroomScene';

type HeadsetNavigatorProps = {
  initialScene?: { scene: ComponentType<any> };
  vrInitialScene?: { scene: ComponentType<any> };
  vrModeEnabled?: boolean;
  passthroughEnabled?: boolean;
  handTrackingEnabled?: boolean;
  trackingOrigin?: 'eye' | 'floor';
  onExitViro?: () => void;
  style?: Record<string, unknown>;
};

// The same navigator cast SpatialViroExperience.native.tsx uses for Quest.
const HeadsetNavigator = ViroXRSceneNavigator as unknown as ComponentType<HeadsetNavigatorProps>;

/** True where the immersive room runs: a Meta Horizon headset with Viro linked (PICO immerses through expo-pico, not here). */
export function canEnterShowroom(): boolean {
  return isViroAvailable() && isMetaHorizonXR && !isPico;
}

/** The curated room in VR, floor-origin tracking so pieces stand on the user's floor. */
export function ShowroomImmersive({ pieces, onExit }: { pieces: readonly ShowroomScenePiece[]; onExit: () => void }) {
  const scene = useMemo(() => {
    const Scene = () => <ShowroomScene pieces={pieces} />;
    return Scene;
  }, [pieces]);
  return (
    <HeadsetNavigator
      initialScene={{ scene }}
      vrInitialScene={{ scene }}
      vrModeEnabled
      passthroughEnabled={false}
      handTrackingEnabled
      trackingOrigin="floor"
      onExitViro={onExit}
      // Navigator host props are a style object, not a className target.
      style={{ flex: 1 }}
    />
  );
}
