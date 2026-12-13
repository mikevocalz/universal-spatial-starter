// Import only the native components used by this app. The full entry also loads Studio and Specs.
import { isVisionOS as nativeIsVisionOS } from '@reactvision/react-viro/dist/components/VisionOS/ViroVisionOSModule';
import { metaHorizonFormFactor as nativeMetaHorizonFormFactor, isKnownQuest as nativeIsKnownQuest, isMetaHorizonXR as nativeIsMetaHorizonXR, isPico as nativeIsPico, isQuest as nativeIsQuest } from '@reactvision/react-viro/dist/components/Utilities/ViroPlatform';
import { getOpenXRRuntimeCapabilities as nativeGetOpenXRRuntimeCapabilities, triggerHaptic as nativeTriggerHaptic, useVRViewTag as nativeUseVRViewTag } from '@reactvision/react-viro/dist/components/Utilities/VRModuleOpenXR';

export { ViroAnimations } from '@reactvision/react-viro/dist/components/Animation/ViroAnimations';
export { Viro3DObject } from '@reactvision/react-viro/dist/components/Viro3DObject';
export { ViroAmbientLight } from '@reactvision/react-viro/dist/components/ViroAmbientLight';
export { ViroSharedFrame } from '@reactvision/react-viro/dist/components/AR/ViroSharedFrame';
export { useViroColocation } from '@reactvision/react-viro/dist/components/hooks/useViroColocation';
export { useViroColocationRoom } from '@reactvision/react-viro/dist/components/hooks/useViroColocationRoom';
export { formatJoinCode, normaliseJoinCode } from '@reactvision/react-viro/dist/components/AR/ViroColocationRooms';
export { useViroReplicatedState } from '@reactvision/react-viro/dist/components/hooks/useViroReplicatedState';
export { cloudAnchorFrameSource, metaSpatialAnchorFrameSource, visionOSSharedSpaceFrameSource } from '@reactvision/react-viro/dist/components/AR/ViroFrameSource';
export { invertTransform, parseLocationTransform, poseCsv, transformDirection, worldToLocation } from '@reactvision/react-viro/dist/components/AR/ViroLocationFrame';
export { ViroARPlaneSelector } from '@reactvision/react-viro/dist/components/AR/ViroARPlaneSelector';
export { ViroARScene } from '@reactvision/react-viro/dist/components/AR/ViroARScene';
export { ViroARSceneNavigator } from '@reactvision/react-viro/dist/components/AR/ViroARSceneNavigator';
export { ViroBox } from '@reactvision/react-viro/dist/components/ViroBox';
export { ViroARTrackingReasonConstants, ViroTrackingStateConstants } from '@reactvision/react-viro/dist/components/ViroConstants';
export { ViroController } from '@reactvision/react-viro/dist/components/ViroController';
export { ViroVirtualJoystick } from '@reactvision/react-viro/dist/components/ViroVirtualJoystick';
export { ViroVirtualButton } from '@reactvision/react-viro/dist/components/ViroVirtualButton';
export { ViroGameLoop } from '@reactvision/react-viro/dist/components/ViroGameLoop';
export { ViroDirectionalLight } from '@reactvision/react-viro/dist/components/ViroDirectionalLight';
export { ViroMaterials } from '@reactvision/react-viro/dist/components/Material/ViroMaterials';
export { ViroNode } from '@reactvision/react-viro/dist/components/ViroNode';
export { ViroPolyline } from '@reactvision/react-viro/dist/components/ViroPolyline';
export { ViroQuad } from '@reactvision/react-viro/dist/components/ViroQuad';
export { ViroScene } from '@reactvision/react-viro/dist/components/ViroScene';
export { ViroText } from '@reactvision/react-viro/dist/components/ViroText';
export { ViroXRSceneNavigator } from '@reactvision/react-viro/dist/components/ViroXRSceneNavigator';
export { Viro3DSceneNavigator } from '@reactvision/react-viro/dist/components/Viro3DSceneNavigator';
export { isQuest } from '@reactvision/react-viro/dist/components/Utilities/ViroPlatform';
export { checkPermissions, isARSupportedOnDevice, requestRequiredPermissions } from '@reactvision/react-viro/dist/components/Utilities/ViroUtils';

const ViroRuntime = {
  getOpenXRRuntimeCapabilities: nativeGetOpenXRRuntimeCapabilities,
  isKnownQuest: nativeIsKnownQuest,
  isMetaHorizonXR: nativeIsMetaHorizonXR,
  isPico: nativeIsPico,
  isQuest: nativeIsQuest,
  isVisionOS: nativeIsVisionOS,
  metaHorizonFormFactor: nativeMetaHorizonFormFactor,
  triggerHaptic: nativeTriggerHaptic,
  useVRViewTag: nativeUseVRViewTag,
};

export type ViroOpenXRRuntimeCapabilities = {
  eyeGazeExtensionAvailable: boolean;
  eyeGazeSupported: boolean;
  handTrackingAvailable: boolean;
  handAimAvailable: boolean;
  passthroughAvailable: boolean;
  planeDetectionAvailable: boolean;
  sceneUnderstandingAvailable: boolean;
  foveationAvailable: boolean;
  eyeTrackedFoveationAvailable: boolean;
  localFloorAvailable: boolean;
};

type ForkHapticOptions = {
  hand?: 'left' | 'right' | 'both' | 'active';
  amplitude?: number;
  durationSec?: number;
};

type ForkViroRuntime = typeof ViroRuntime & {
  isPico?: boolean;
  isMetaHorizonXR?: boolean;
  isKnownQuest?: boolean;
  metaHorizonFormFactor?: 'quest' | 'unknown' | null;
  isVisionOS?: boolean | (() => boolean);
  useVRViewTag?: () => number | null;
  triggerHaptic?: (viewTag: number, options?: ForkHapticOptions) => void;
  getOpenXRRuntimeCapabilities?: (
    viewTag: number,
  ) => Promise<ViroOpenXRRuntimeCapabilities | null>;
};

const forkRuntime = ViroRuntime as ForkViroRuntime;

export const isPico = Boolean(forkRuntime.isPico);

/**
 * Current Meta immersive routing flag. The private fork exposes
 * isMetaHorizonXR; isQuest remains the compatibility fallback for public Viro.
 */
export const isMetaHorizonXR = Boolean(
  forkRuntime.isMetaHorizonXR ?? forkRuntime.isQuest,
);

export const isKnownQuest = Boolean(
  forkRuntime.isKnownQuest ?? forkRuntime.isQuest,
);

export const metaHorizonFormFactor =
  forkRuntime.metaHorizonFormFactor ??
  (forkRuntime.isQuest ? ('quest' as const) : null);

const visionRuntimeValue = forkRuntime.isVisionOS;

export const isVisionOS =
  typeof visionRuntimeValue === 'function'
    ? Boolean(visionRuntimeValue())
    : Boolean(visionRuntimeValue);

const useForkViewTag = forkRuntime.useVRViewTag ?? (() => null);

export function useViroVRViewTag() {
  return useForkViewTag();
}

export async function getOpenXRRuntimeCapabilities(
  viewTag: number | null,
): Promise<ViroOpenXRRuntimeCapabilities | null> {
  if (viewTag == null) return null;
  return forkRuntime.getOpenXRRuntimeCapabilities?.(viewTag) ?? null;
}

export function triggerViroHaptic(
  viewTag: number | null,
  options?: ForkHapticOptions,
) {
  if (viewTag == null) return;
  forkRuntime.triggerHaptic?.(viewTag, options);
}
