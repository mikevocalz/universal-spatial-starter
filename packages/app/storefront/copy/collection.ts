/**
 * Collection landing copy: the words around a collection that a merchant does
 * not edit because they describe the screen. The collection's name comes from
 * Medusa; its hero photograph, designer note and bento come from the Payload
 * page `collection-<handle>`. One module per screen, so a route's client
 * bundle carries only its own strings.
 */

export const collectionCopy = {
  pieceCount: (n: number) => (n === 1 ? '1 piece' : `${n} pieces`),
  piecesHeading: 'Pieces in this collection',
  fromPrefix: 'From',
  priceMissing: 'Not priced for your region',
  noteLabel: 'Designer’s note',
  loading: 'Loading the collection',
  errorHeading: 'The collection did not load',
  errorBody: 'The store did not answer. Try again in a moment; your bag is kept on this device.',
  offlineHeading: 'You are offline',
  offlineBody: 'This collection needs a connection. Reconnect and try again; your bag is kept on this device.',
  retry: 'Try again',
  emptyHeading: 'Nothing in this collection right now',
  emptyBody: 'Its pieces are between seasons. The shop lists everything on sale today.',
  missingHeading: 'This collection is not in the shop',
  missingBody: 'It may have been renamed or retired. The shop lists every piece on sale.',
  backToShop: 'Browse the shop',
} as const;
