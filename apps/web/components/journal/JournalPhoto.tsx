import { imageByKey } from '@acme/assets/images';
import type { ImageRef } from '@acme/app/content/model';
import { Photo } from '@acme/ui/Photo';

export function JournalPhoto({ cover, sizes, className, priority = false }: { cover: ImageRef; sizes: string; className: string; priority?: boolean }) {
  const image = cover.kind === 'bundled' ? imageByKey(cover.key) : { src: cover.url, placeholder: imageByKey('swatches/travertine').placeholder };
  return <Photo image={image} alt={cover.alt} sizes={sizes} className={className} priority={priority} />;
}
