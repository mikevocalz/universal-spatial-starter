// Reads the same classification Viro routes on (Android Build facts for Meta
// and PICO, the PackageManager feature for Android XR, the native module for
// visionOS). ViroPlatform imports only react-native and the pure classifier,
// so this entry does not load the Viro renderer.
import {
  isAndroidXR,
  isMetaHorizonXR,
  isPico,
  isVisionOS,
} from '@reactvision/react-viro/dist/components/Utilities/ViroPlatform';
import type { XRHost } from './xr-host.types';

export type { XRHost } from './xr-host.types';

export function getXRHost(): XRHost {
  if (isPico) return 'pico';
  if (isMetaHorizonXR) return 'meta-horizon';
  if (isAndroidXR) return 'android-xr';
  if (isVisionOS) return 'visionos';
  return null;
}
