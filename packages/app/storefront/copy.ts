/**
 * Storefront copy, one object per screen. W5 moves each object into its
 * Payload global (`shop-home`, `product-page`, `bag` in the navigation
 * registry); until then this file is the only place these strings live, and
 * screens read them from here. Copy deck: docs/design/COPY.md.
 *
 * Product names, prices, dimensions and materials are catalog data, not copy.
 */

export const homeCopy = {
  heroHeading: 'Furniture made to stay',
  heroBody: 'Sofas, tables and lamps in oak, walnut, travertine and wool, built to order and delivered to the room.',
  heroAction: 'Shop the Soft Forms collection',
  heroImageAlt: 'A limewashed living room in late-afternoon light, with the Arc Modular Sofa in ivory bouclé and a leather lounge chair',
  leadHeading: 'Six pieces to start with',
  leadAction: 'See the piece',
  materialsHeading: 'Start with the material',
  materialsBody: 'Every upholstered piece comes in the cloth you choose. Pick one to see what it covers.',
  materialsShowing: 'Pieces in',
  materialsClear: 'Show every piece',
  serviceHeading: 'Delivered to the room',
  serviceImageAlt: 'A long skylit showroom with pieces set on low travertine plinths',
  serviceBody: 'In New York, Los Angeles, the Bay Area and Chicago, two people carry it in, unwrap it and take the packing away. Choose a four-hour window at checkout.',
  fromPrefix: 'From',
  /** B1, the home's editorial bento (STORE-CONTRACT.md §5). Facts come from the seed's design notes. */
  b1: {
    heading: 'From the collections',
    room: {
      title: 'Soft Forms',
      body: 'Low sculpted sections in bouclé, linen, wool, felt or velvet, on a slim oak plinth.',
      alt: 'The Arc Modular Sofa in ivory bouclé in a limewashed room',
      action: 'See the Arc Modular Sofa',
    },
    material: {
      title: 'Ivory bouclé',
      body: 'One of five cloths for the Arc sofa and four for the Solace chair.',
      action: 'See the Solace Swivel Chair',
    },
    walnut: {
      title: 'Walnut Line',
      body: 'One continuous walnut band forms the arms and back.',
      alt: 'The Form Lounge Chair in cognac leather on its walnut band',
      action: 'See the Form Lounge Chair',
    },
    daybed: {
      title: 'Drift Daybed',
      body: 'A solid-walnut platform with a channel-tufted leather mattress and a round bolster.',
      alt: 'The Drift Daybed in cognac leather by a tall window',
      action: 'See the Drift Daybed',
    },
    dining: {
      title: 'Travertine Studio',
      body: 'A long oval of honed travertine on one fluted travertine pedestal.',
      alt: 'The Terra Dining Table in travertine under a brass pendant, with bouclé chairs',
      action: 'See the Terra Dining Table',
    },
  },
} as const;

export const productCopy = {
  fromPrefix: 'From',
  materialLabel: 'Material',
  materialSelected: 'Selected',
  addToBag: 'Add to bag',
  added: 'Added to your bag',
  viewBag: 'View bag',
  viewInRoom: 'View in your room',
  viewInRoomNote: 'Place it at full size with your phone camera, in the iPhone and Android app.',
  dimensionsLabel: 'Dimensions',
  collectionLabel: 'Collection',
  deliveryLabel: 'Delivery',
  deliveryBody: 'Made to order. Two-person delivery to the room in New York, Los Angeles, the Bay Area and Chicago; parcel or freight elsewhere in the contiguous US.',
  swatchNote: (material: string) => `${material} sample. The photos show another cloth; your piece is made in the one you choose.`,
  galleryPackshot: 'on a plain backdrop',
  galleryLifestyle: 'in a room',
  backToShop: 'Back to the shop',
} as const;

export const bagCopy = {
  heading: 'Your bag',
  countOne: '1 piece',
  countMany: (n: number) => `${n} pieces`,
  materialLabel: 'Material',
  quantityLabel: 'Quantity',
  decrease: 'One fewer',
  increase: 'One more',
  remove: 'Remove',
  subtotal: 'Subtotal',
  delivery: 'Delivery',
  deliveryValue: 'Priced at checkout from your ZIP code',
  tax: 'Tax',
  taxValue: 'Calculated at checkout',
  checkout: 'Continue to checkout',
  checkoutNote: 'Checkout opens with payments. Your pieces stay here for this visit.',
  updating: 'Updating prices',
  emptyHeading: 'Your bag is empty',
  emptyBody: 'Pieces you add stay here while this tab is open.',
  emptyAction: 'Browse the six lead pieces',
} as const;
