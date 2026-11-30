/**
 * Interface copy around CMS content: the words a merchant does not edit
 * because they describe the screen, not the store. Everything a customer
 * reads about the store itself comes from Payload pages and products.
 */
export const contentCopy = {
  modelLabel: (title: string) => `3D model of the ${title}, turning slowly`,
  modelUnavailable: 'This build cannot draw 3D models. The model shows in the ATELIER app for iPhone and Android, and on the web.',
  loading: 'Loading the shop',
  loadFailedHeading: 'The shop did not load',
  loadFailedBody: 'Check your connection and try again. Your bag is kept on this device.',
  retry: 'Try again',
  productMissingHeading: 'This piece is not in the shop',
  productMissingBody: 'It may have been renamed or retired. The shop lists every piece on sale.',
  backToShop: 'Back to the shop',
  modelHeading: 'In three dimensions',
  configure: 'Choose materials in 3D',
  viewInRoom: 'View in your room',
  dimensionsLabel: 'Dimensions',
  materialsLabel: 'Materials',
  careLabel: 'Care',
  orderingHeading: 'Ordering',
  orderingBody: 'Online ordering opens with checkout. Until then a designer can price this piece in your choice of material and arrange delivery.',
  orderingAction: 'Ask a designer',
} as const;
