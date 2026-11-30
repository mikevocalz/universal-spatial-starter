import type { XRHost } from './xr-host.types';

export type { XRHost } from './xr-host.types';

/** Browsers (including headset browsers) are not an app-store host. */
export function getXRHost(): XRHost {
  return null;
}
