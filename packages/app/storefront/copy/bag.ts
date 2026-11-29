/**
 * Bag copy. W5 moves this object into the `bag` Payload global; until
 * then this file is the only place these strings live. Copy deck:
 * docs/design/COPY.md. Product names, prices, dimensions and materials are
 * catalog data, not copy. One module per screen, so a route's client bundle
 * carries only its own strings.
 */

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
  /** The bag route behind the header action; native keeps the bag in memory. */
  rootEmptyBodyApp: 'Pieces you add stay here while the app is open.',
  rootEmptyAction: 'Browse the shop',
  rootPricesNote: 'Prices and the subtotal appear at checkout.',
} as const;
