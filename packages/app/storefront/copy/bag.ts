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
  unitPrice: (price: string) => `${price} each`,
  removeLine: (title: string) => `Remove ${title} from your bag`,
  summaryHeading: 'Summary',
  materialsHeading: 'Materials in this bag',
  subtotal: 'Subtotal',
  subtotalAfterDiscount: 'Total before delivery and tax',
  discount: 'Discount',
  delivery: 'Delivery',
  deliveryValue: 'Priced at checkout',
  tax: 'Tax',
  taxValue: 'Calculated at checkout',
  checkout: 'Continue to checkout',
  updating: 'Updating your bag',
  loading: 'Loading your bag',
  emptyHeading: 'Your bag is empty',
  emptyBody: 'Pieces you add stay in your bag on this device, and in your account once you sign in.',
  emptyAction: 'Browse the six lead pieces',
  rootEmptyAction: 'Browse the shop',
  loadFailedHeading: 'Your bag did not load',
  loadFailedBody: 'Your pieces are still in it. Check your connection and try again.',
  retry: 'Try again',
  changeFailed: 'That change did not go through. Your bag is as it was.',
  /** Kept for the W1 direction bag (labs). */
  checkoutNote: 'Checkout opens with payments. Your pieces stay here for this visit.',
  rootPricesNote: 'Prices and the subtotal appear at checkout.',
} as const;
