import { View } from './tw';

export const SKELETON_BASE = 'relative overflow-hidden';
export const SKELETON_SURFACE = 'bg-surface-sunken';
export const SKELETON_MEDIA_RADIUS = 'rounded-media';

/** The static media-shaped skeleton. The consumer specifies only its geometry. */
export function LoadingSkeletonBlock({ className }: { className?: string }) {
  return <View aria-hidden className={`${SKELETON_BASE} ${SKELETON_SURFACE} ${SKELETON_MEDIA_RADIUS} ${className ?? ''}`} />;
}
