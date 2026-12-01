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
