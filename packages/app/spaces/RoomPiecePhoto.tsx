import { Photo } from '@acme/ui/Photo';
import { Text, View } from '@acme/ui/tw';
import type { ImageRef } from '../content/model';
import { photoSource } from '../content/photo-source';
import { spacesCopy } from '../copy/spaces';

export function RoomPiecePhoto({ image, className, sizes }: { image?: ImageRef | null; className: string; sizes: string }) {
  return image
    ? <Photo image={photoSource(image)} alt="" className={className} sizes={sizes} />
    : <View className={`${className} items-center justify-center rounded-media bg-surface-sunken`}><Text className="font-sans text-xs text-text-muted">{spacesCopy.noPhoto}</Text></View>;
}
