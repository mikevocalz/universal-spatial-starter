import { galleryForChoice, type ProductDetail } from '../../storefront/product-detail.ts';

export function homeOffer(detail: ProductDetail) {
  return {
    handle: detail.content.handle,
    materialValues: detail.variants.flatMap(({ options }) => Object.values(options)),
    priceFrom: detail.priceFrom,
    photos: Object.fromEntries(detail.variants.flatMap((variant) => {
      const gallery = galleryForChoice(detail, variant.options);
      const photo = gallery.finishPhotoCount ? gallery.images[0] : undefined;
      return photo ? Object.values(variant.options).map((key) => [key, photo]) : [];
    })),
  };
}
