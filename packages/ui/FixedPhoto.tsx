'use client';
import { PhotoMedia, type PhotoProps } from './photo-media';
import { View } from './html/elements.web';

/**
 * Browser editorial photograph with a fixed frame. Layout classes may size
 * the frame but never override its positioning, clipping, or radius.
 * Use Photo for a frame whose caller can override those defaults.
 */
export function FixedPhoto({ image, alt, className, sizes, priority }: Omit<PhotoProps, 'rounded'>) {
  return (
    <View className={`relative overflow-hidden rounded-media ${className ?? ''}`}>
      <PhotoMedia image={image} alt={alt} sizes={sizes} priority={priority} />
    </View>
  );
}
