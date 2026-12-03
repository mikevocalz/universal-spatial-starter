import { imageByKey } from '@acme/assets/images';
import type { PhotoSource } from '@acme/ui/Photo';
import type { ImageRef } from './model';

/**
 * A CDN photograph has no blur preview of its own yet, so it borrows the
 * travertine tile's: a warm neutral close to the sunken surface it sits on.
 */
export function photoSource(image: ImageRef): PhotoSource {
  return image.kind === 'bundled' ? imageByKey(image.key) : { src: image.url, placeholder: imageByKey('swatches/travertine').placeholder };
}

/** The photograph's pixel size: the bundled master's, or what Payload recorded for an upload. Null when unknown. */
export function photoSize(image: ImageRef): { width: number; height: number } | null {
  if (image.kind === 'bundled') {
    const { width, height } = imageByKey(image.key);
    return { width, height };
  }
  return image.width && image.height ? { width: image.width, height: image.height } : null;
}
