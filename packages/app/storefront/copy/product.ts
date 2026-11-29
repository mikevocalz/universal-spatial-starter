/**
 * Product page copy. W5 moves this object into the `product-page` Payload global; until
 * then this file is the only place these strings live. Copy deck:
 * docs/design/COPY.md. Product names, prices, dimensions and materials are
 * catalog data, not copy. One module per screen, so a route's client bundle
 * carries only its own strings.
 */

const lower = (s: string) => s.toLowerCase();

export const productCopy = {
  fromPrefix: 'From',
  materialLabel: 'Material',
  materialSelected: 'Selected',
  /** Beside the Material label: "5 materials". */
  materialCount: (n: number) => (n === 1 ? '1 material' : `${n} materials`),
  addToBag: 'Add to bag',
  /** Confirmation after Add to bag; names the piece and the cloth. */
  added: (title: string, material: string) => `${title} in ${lower(material)} is in your bag.`,
  viewBag: 'View bag',
  /** Under the packshot when the chosen material is the photographed one. */
  swatchShown: (material: string) => `Shown in ${lower(material)}.`,
  /** Under the packshot when it is not: the chip is the real cloth, the photo is another. */
  swatchNote: (chosen: string, shown: string) => `${chosen} sample. The photos show ${lower(shown)}; yours is made in ${lower(chosen)}.`,
  /** Buy box. No week count until Medusa holds lead times per material (BRIEF.md "Open"). */
  madeToOrder: (material: string) => `Made to order in ${lower(material)}.`,
  viewInRoom: 'View in your room',
  viewInRoomNote:
    'The ATELIER app for iPhone and Android uses your camera to place it at full size in your room. It asks for camera access first; without it, measure the space against the dimensions above.',
  /** Native only, when camera access was refused (STORE-CONTRACT.md §7). */
  cameraDenied: 'Camera access is off, so the room view can’t open. Turn it on in Settings, or check the space with the dimensions.',
  dimensionsLabel: 'Dimensions',
  collectionLabel: 'Collection',
  deliveryLabel: 'Delivery',
  deliveryBody:
    'Two people carry it into the room in New York, Los Angeles, the Bay Area and Chicago. Elsewhere in the contiguous US it comes by parcel or freight. Delivery is priced at checkout from your ZIP code.',
  offline: 'You’re offline. This is the price from when the page opened. You can still add the piece; the bag prices it again when you’re back online.',
  galleryPackshot: 'on a plain backdrop',
  galleryLifestyle: 'in a room',
  /** Under the room photo: which material it shows. */
  roomCaption: (material: string) => `The room photo shows it in ${lower(material)}.`,
  notFoundHeading: 'This piece isn’t in the catalogue',
  notFoundBody: 'The link may be mistyped, or from a catalogue that has changed. These are the six pieces we make now.',
  notFoundHome: 'Back to the materials',
} as const;
