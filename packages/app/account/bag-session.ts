/**
 * What the bag does when the confirmed session changes (Prompt 3 M2 and M5).
 * Pure, so the Node tests cover every case; bag-sign-in.ts runs it.
 *
 * - `merge`: someone is signed in. Medusa hands back their bag
 *   (`POST /store/identity/cart`), with the guest cart's lines moved in when
 *   the device holds a guest cart. Runs on every app start while signed in,
 *   so a bag changed on another device shows here.
 * - `forget`: signed out while the device holds an account's cart. The cart
 *   belongs to the account, so the device lets go of it.
 * - `none`: a guest with a guest bag, or nothing on the device.
 */
export type BagSessionAction = { readonly kind: 'merge'; readonly guestCartId: string | undefined } | { readonly kind: 'forget' } | { readonly kind: 'none' };

export function bagSessionAction(userId: string | null, bag: { readonly cartId: string | null; readonly owner: string | null }): BagSessionAction {
  if (userId !== null) return { kind: 'merge', guestCartId: bag.owner === null ? (bag.cartId ?? undefined) : undefined };
  return bag.owner !== null ? { kind: 'forget' } : { kind: 'none' };
}
