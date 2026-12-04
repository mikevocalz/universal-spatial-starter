import { View } from './tw';

export const SKELETON_BASE = 'relative overflow-hidden';
export const SKELETON_SURFACE = 'bg-surface-sunken';
export const SKELETON_MEDIA_RADIUS = 'rounded-media';
export const SKELETON_LINE_HEIGHT = 'h-4';
export const SKELETON_LINE_RADIUS = 'rounded-sm';

/** A static skeleton for the semantic surface. The consumer specifies its width (and media height). */
export function LoadingSkeletonBlock({ className, shape = 'media' }: { className?: string; shape?: 'media' | 'line' }) {
  const geometry = shape === 'line' ? `${SKELETON_LINE_HEIGHT} ${SKELETON_LINE_RADIUS}` : SKELETON_MEDIA_RADIUS;
  return <View aria-hidden className={`${SKELETON_BASE} ${SKELETON_SURFACE} ${geometry} ${className ?? ''}`} />;
}
