import type { ReactNode } from 'react';

export interface SwatchCrossfadeProps {
  /** The chosen option. Changing it fades the new photo in over the old one. */
  swatchKey: string;
  /** The photo for one option, sized to fill the frame. */
  renderSwatch: (swatchKey: string) => ReactNode;
  /** Size and crop the frame here. */
  className?: string;
}

/**
 * A 3D material swap driven by the same beat as the photo crossfade. Read
 * `mix()` in the renderer's own frame loop (three.js `useFrame`, a Viro or
 * Skia update): 0 shows `from`, 1 shows `to`. With nothing to blend from,
 * `from` is null and `mix()` is 1.
 */
export interface MaterialSwap {
  from: string | null;
  to: string;
  mix: () => number;
}

/** Which layer plays the fade. The layer underneath, or the only one, is `settled`. */
export const layerTarget = (key: string, current: string, previous: string | null) =>
  key === current && previous !== null ? 'incoming' : 'settled';

/** Bottom to top: the outgoing photo under the incoming one. */
export const layerKeys = (current: string, previous: string | null) =>
  previous !== null && previous !== current ? [previous, current] : [current];
