import { Photo, type PhotoSource } from '@acme/ui/Photo';

/** A shallow material or room plate on phones, a larger crop beside desktop content. */
export function StorefrontSectionPhoto({ image }: { image: PhotoSource }) {
  return <Photo image={image} alt="" sizes="(min-width: 64rem) 32vw, 100vw"
    className="h-20 w-full bg-surface-sunken md:h-32 lg:aspect-[4/3] lg:h-auto" />;
}
