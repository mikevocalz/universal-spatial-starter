'use client';

import { useImperativeHandle, useMemo, useRef, type ComponentType, type Ref } from 'react';
import { checkPermissions, isARSupportedOnDevice, requestRequiredPermissions, ViroARSceneNavigator } from '../viro';
import { isViroAvailable } from '../viro-availability';

/** Whether this phone can run a Viro AR session: the renderer is linked and ARKit or ARCore reports support. */
export async function arSupported(): Promise<boolean> {
  if (!isViroAvailable()) return false;
  try {
    return (await isARSupportedOnDevice()).isARSupported;
  } catch {
    return false;
  }
}

/** Camera permission without prompting (ViroUtils.checkPermissions). */
export async function cameraGranted(): Promise<boolean> {
  return (await checkPermissions(['camera'])).camera === true;
}

/** Shows the system camera prompt. Call only after the customer chose Continue on the primer. */
export async function requestCamera(): Promise<boolean> {
  return (await requestRequiredPermissions(['camera'])).camera === true;
}

/** The photo library add permission a snapshot needs ("storage" in ViroUtils, NSPhotoLibraryAddUsageDescription on iOS). */
export async function requestPhotoSave(): Promise<boolean> {
  return (await requestRequiredPermissions(['storage'])).storage === true;
}

export interface ARStageHandle {
  /** Saves the rendered AR view, camera feed included, to the photo library. */
  snapshot: (fileName: string) => Promise<boolean>;
}

/** ViroARSceneNavigator's instance method (dist/components/AR/ViroARSceneNavigator.d.ts, `_takeScreenshot`). */
type NavigatorInstance = { _takeScreenshot: (fileName: string, saveToCameraRoll: boolean) => Promise<{ success?: boolean } | undefined> };

/**
 * One AR session. Mounting starts it and unmounting ends it, so a screen
 * pauses AR by unmounting this (the camera turns off with it).
 */
export function ARStage<P extends object>({ scene, sceneProps, ref }: { scene: ComponentType<P>; sceneProps: P; ref?: Ref<ARStageHandle> }) {
  const navigator = useRef<NavigatorInstance | null>(null);
  // The navigator takes a scene class once; props reach it through the closure.
  const initialScene = useMemo(() => {
    const Scene = scene;
    const Bound = () => <Scene {...sceneProps} />;
    return { scene: Bound };
    // sceneProps carry stores, which are stable for a session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);
  useImperativeHandle(ref, () => ({
    snapshot: async (fileName) => {
      const result = await navigator.current?._takeScreenshot(fileName, true);
      return result?.success === true;
    },
  }));
  return (
    <ViroARSceneNavigator
      ref={navigator as never}
      initialScene={initialScene}
      autofocus
      // The navigator host is a native view sized by style, not a className target.
      style={{ flex: 1 }}
    />
  );
}
