/**
 * A bundled photograph. `src` is what the platform's bundler returns for an
 * image import: Next's StaticImageData on web, a Metro asset id on native.
 */
export interface ImageAsset {
  readonly src: number | { readonly src: string; readonly width: number; readonly height: number };
  readonly width: number;
  readonly height: number;
  /** A 16 px webp data URL, shown blurred until the photo decodes. */
  readonly placeholder: string;
}
