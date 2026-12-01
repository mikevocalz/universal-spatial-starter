/**
 * Words around a bound bento module: the lines the screen writes from store
 * data, and what a module says when its source has nothing to show. The
 * module titles, bodies and actions are Bento block rows in Payload.
 */
export const bentoCopy = {
  loading: 'Loading',
  signedOut: 'Sign in to see yours.',
  signIn: 'Sign in',
  offline: 'You are offline. This fills in when you reconnect.',
  failed: 'This did not load.',
  retry: 'Try again',
  changed: (date: string) => `Changed ${date}`,
  roomCount: (n: number) => (n === 1 ? '1 room' : `${n} rooms`),
  newestRoom: (name: string) => `Newest: ${name}`,
  savedCount: (n: number) => (n === 1 ? '1 piece saved' : `${n} pieces saved`),
  order: (displayId: string) => `Order ${displayId}`,
  pieces: (n: number) => (n === 1 ? '1 piece' : `${n} pieces`),
  priceFrom: (price: string) => `From ${price}`,
  perYear: (price: string) => `${price} a year`,
  planPriceUnavailable: 'The price shows once the store answers.',
  booked: (when: string) => `Booked for ${when}`,
  nextOpen: (when: string) => `Next opening ${when}`,
  sharedWithDesigner: 'Shared with your designer',
  premiumRoom: 'Studio+ room',
} as const;
