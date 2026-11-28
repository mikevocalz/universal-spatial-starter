'use client';

import { SpatialRivePanel } from './SpatialRivePanel';

/** Web keeps the placeholder: the Viro web renderer has no Rive texture bridge. */
export function OrbitRivePanel() {
  return <SpatialRivePanel position={[0, 0.9, -2.5]} />;
}
