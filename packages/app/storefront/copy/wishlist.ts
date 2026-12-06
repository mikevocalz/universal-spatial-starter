/** Wishlist copy. Copy deck: docs/design/COPY.md, "Wishlist". */

export const wishlistCopy = {
  title: 'Wishlist',
  webTitle: 'Saved',
  save: 'Save to wishlist',
  saved: 'Saved to your wishlist',
  unsave: 'Remove from wishlist',
  signInToSave: 'Sign in to save pieces',
  signedOutHeading: 'Sign in to save pieces',
  signedOutBody: 'Saved pieces follow you to every device you sign in on.',
  signIn: 'Sign in',
  loading: 'Loading your wishlist',
  loadFailedHeading: 'Your wishlist did not load',
  loadFailedBody: 'Check your connection and try again.',
  changeFailed: 'Your wishlist could not be updated. Try again.',
  retry: 'Try again',
  emptyHeading: 'Nothing saved yet',
  emptyBody: 'Save a piece from its page to find it here.',
  shopAction: 'Browse the shop',
  noLongerSold: 'No longer sold',
  remove: (title: string) => `Remove ${title} from your wishlist`,
} as const;
