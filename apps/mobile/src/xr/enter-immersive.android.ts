import { enterImmersiveScene, getXrMode } from '@expo-pico/core';
import { isQuest } from '@reactvision/react-viro/dist/components/Utilities/ViroPlatform';
import { captureDomainError } from '@acme/observability';

/**
 * Opens Orbit Lab in PICO's immersive activity. Resolves false on phones,
 * on Quest (the Viro XR navigator owns that path) and if no immersive root is
 * registered, so the caller falls back to the inline view.
 */
export async function enterImmersive(): Promise<boolean> {
  if (isQuest || getXrMode() === 'mobile') return false;
  try {
    return await enterImmersiveScene();
  } catch (error) {
    // Fall back to the inline view instead of leaving the button dead.
    captureDomainError('spatial.xr', error, { runtime: 'pico', stage: 'enter-immersive' });
    return false;
  }
}
