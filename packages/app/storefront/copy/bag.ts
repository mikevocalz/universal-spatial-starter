/**
 * Bag copy. W5 moves this object into the `bag` Payload global; until
 * then this file is the only place these strings live. Copy deck:
 * docs/design/COPY.md. Product names, prices, dimensions and materials are
 * catalog data, not copy. One module per screen, so a route's client bundle
 * carries only its own strings.
 */

export const bagCopy = {
  heading: 'Your bag',
  /** Visible text of the header link; its accessible name is `heading` plus the count. */
  linkText: 'Bag',
  countOne: '1 piece',
  countMany: (n: number) => `${n} pieces`,
  materialLabel: 'Material',
  otherMaterials: 'Other materials for this piece',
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
  checkoutNote: 'Checkout isn’t open yet. Your pieces stay in this bag until you close the tab.',
  /** The compact bar's link down to the summary. */
  summaryLink: 'Delivery, tax and checkout',
  loading: 'Pricing your bag',
  updating: 'Updating prices',
  lastConfirmed: 'Last confirmed',
  error: 'The bag couldn’t be priced just now. Your pieces are still here, and the subtotal is the last one confirmed.',
  retry: 'Price the bag again',
  offline: 'You’re offline. Your pieces are saved in this tab and the subtotal is the last one confirmed. Prices update when you’re back online.',
  emptyHeading: 'Your bag is empty',
  emptyBody: 'Pieces you add stay here while this tab is open. Choose a material to see the pieces made in it.',
  /** Names the ten material tiles under the empty bag. */
  emptyMaterials: 'Choose a material',
  /** After a unit price when a line holds more than one: "$3,495 each". */
  each: 'each',
} as const;
