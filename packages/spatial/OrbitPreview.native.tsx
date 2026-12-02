import { SpatialViroExperience as NativeExperience } from './SpatialViroExperience.native';
import type { OrbitPreviewProps } from './OrbitPreview.types';

export function SpatialViroExperience({ onExit }: OrbitPreviewProps) {
  return <NativeExperience onExit={onExit} />;
}
