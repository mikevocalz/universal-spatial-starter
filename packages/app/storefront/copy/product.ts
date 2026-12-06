/**
 * Product page copy. W5 moves this object into the `product-page` Payload global; until
 * then this file is the only place these strings live. Copy deck:
 * docs/design/COPY.md. Product names, prices, dimensions and materials are
 * catalog data, not copy. One module per screen, so a route's client bundle
 * carries only its own strings.
 */

export const productCopy = {
  fromPrefix: 'From',
  catalogOnly: 'Online ordering is currently unavailable.',
  materialLabel: 'Material',
  materialSelected: 'Selected',
  addToBag: 'Add to bag',
  adding: 'Adding to your bag',
  addFailed: 'It was not added. Try again.',
  unavailable: 'Not available in this material',
  inStock: (n: number) => (n === 1 ? 'Last one in stock' : 'In stock'),
  soldOut: 'Sold out in this material',
  madeToOrder: 'Made to order',
  priceMissing: 'Not priced for your region',
  chooseLabel: (option: string) => `Choose ${option.toLowerCase()}`,
  added: 'Added to your bag',
  viewBag: 'View bag',
  viewInRoom: 'View in your room',
  viewInRoomNote: 'Place it at full size with your phone camera, in the iPhone and Android app.',
  dimensionsLabel: 'Dimensions',
  collectionLabel: 'Collection',
  deliveryLabel: 'Delivery',
  deliveryBody: 'Made to order. Two-person delivery to the room in New York, Los Angeles, the Bay Area and Chicago; parcel or freight elsewhere in the contiguous US.',
  swatchNote: (material: string, matchedMaterial = false) => matchedMaterial ? `Shown in ${material}.` : `${material} selected. Shared photographs may show another finish.`,
  galleryLabel: 'Product photography',
  galleryPhoto: (number: number) => `Show product photo ${number}`,
  roomHeading: 'In the room',
  galleryEnlarge: (number: number) => `Open product photo ${number} full screen`,
  galleryUnavailable: 'Photography is not available for this piece yet.',
  purchaseLabel: 'Choose a finish and add to bag',
  configurationPanelTitle: 'Configure your piece',
  openConfigurationPanel: 'Open configuration panel',
  closeConfigurationPanel: 'Close configuration panel',
  galleryPackshot: 'on a plain backdrop',
  galleryLifestyle: 'in a room',
  backToShop: 'Back to the shop',
} as const;
