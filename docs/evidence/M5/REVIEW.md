# M5 review record

Two reviewers read the diff at `993ddf5` cold: `ecc:security-reviewer` and `ecc:react-reviewer` (subagents, read-only). Every finding is listed with what was done. "Fixed" findings are covered by the tests named, or by the typecheck where no test applies.

## Security (`ecc:security-reviewer`)

No critical or high findings.

| # | Severity | Finding | Disposition |
| --- | --- | --- | --- |
| S1 | Medium | When person B signs in on a device holding person A's account cart, A's cart and checkout data stayed on screen until Medusa answered | Fixed. `bagSessionAction` returns `forgetFirst` for another account's cart, and the bag is dropped before the sign-in call (`account/bag-session.ts`, `bag-session.test.ts`) |
| S2 | Medium | Sign-out left the checkout (order, email, address, client secret) and the wishlist in memory | Fixed. A change of person resets the checkout store and the wishlist store (`account/bag-sign-in.ts`, `storefront/wishlist.ts` `resetWishlist`) |
| S3 | Medium | `GET /store/orders/:id` is open in Medusa: the order id alone returns email, address and items | Fixed. Bearer customer plus owner check (`api/return-guard.ts` `requireOrderOwner("params")`); `storefront.spec.ts` checks 401 for a guest and 404 for another customer. A guest's confirmation shows the order `complete` returned and does not survive a reload (DECISIONS 13) |
| S4 | Medium | A handle outside the tag pattern made `/api/revalidate` refuse the whole request, `products` included | Fixed. The pattern allows `[A-Za-z0-9._-]{1,200}` and unknown tags are dropped, not fatal (`apps/web/lib/revalidate.ts`, test) |
| S5 | Medium | Any `/products/<random>` path created a cache entry and a Medusa call; a missing product was cached for good | Fixed. Paths that are not handle-shaped never reach the cache; a missing product is cached for minutes (`products/[slug]/page.tsx`) |
| S6 | Low | Medusa's revalidate sender allowed http in production; redirects could carry the secret header | Fixed. https and a 32-character secret in production; `redirect: 'error'` in both senders (`storefront-cache.ts`, `packages/payload/src/storefront/revalidate.ts`, unit spec) |
| S7 | Low | `/api/revalidate` read the body before checking its size; no rate limit | Size fixed (Content-Length, then bytes). Rate limiting belongs at the edge: follow-up F10 |
| S8 | Low | `tracking_url` allowed http and any length | Fixed. https only, parsed, at most 2048 characters (status route); the screen opens https links only |
| S9 | Low | The web cart id in `localStorage` is readable by script on the page | Accepted (DECISIONS 3): it is Medusa's guest credential by design; the customer token is never stored |

## React and React Native (`ecc:react-reviewer`)

| # | Severity | Finding | Disposition |
| --- | --- | --- | --- |
| R1 | High | Opening checkout after an order bounced to the old confirmation | Fixed. The done step is reset before the first paint, and navigation happens after `place()` succeeds |
| R2 | High | A payment Stripe confirmed, followed by a failed `place()`, showed the card form again on a used PaymentIntent | Fixed. `paid` in the checkout store; the retry only places the order, with `paidNotPlaced` copy |
| R3 | High | A promotion code changed during payment left the PaymentIntent at the old amount | Fixed. A code applied or removed in the payment step clears the session, so a new one opens for Medusa's new total |
| R4 | High | Double submit during Stripe confirmation and around `place()` | Fixed. Both stores refuse a call while one is in flight; both payment forms hold a submitting flag |
| R5 | High | A slot hold stayed after switching to parcel, and a stale hold skipped the slot picker | Fixed. The hold comes from Medusa's fresh slot answer on every delivery choice and is cleared for parcel |
| R6 | High | Wishlist "Try again" did nothing after a product read failed | Fixed. An attempt counter drives the read |
| R7 | Medium | "Your bag is empty" flashed before the device's cart id was read | Fixed. `idle` renders the skeleton on the bag and checkout; the confirmation waits for its own restore |
| R8 | Medium | Accessibility: focus after a block collapses or an error appears; autofill purposes; radio groups without roving focus; `aria-pressed` on native; Apply marked busy when empty | Fixed: autofill (`autoComplete`, `textContentType`, WCAG 1.3.5), state `maxLength`, `role="switch"` with `aria-checked`, a separate `disabled`. Open: focus management and roving focus in the radio groups, follow-up F11 |
| R9 | Medium | Concurrent bag changes could overwrite each other, and two first adds could create two carts | Fixed. One change at a time in the bag store |
| R10 | Medium | A failed payment start left "Opening the payment form" with no retry; a Stripe session with no client secret did the same | Fixed. A missing secret is an error, and a retry button reopens the session |
| R11 | Medium | Native `pay()` could reject unhandled | Fixed. try/catch reports through `onFailed` |
| R12 | Medium | Returning from a bank redirect could lose the order when the cart read forgot it | Fixed. The confirmation uses the stored cart id without a cart read, and says so when placing fails |
| R13 | Medium | Native wishlist read the web surface | Fixed |
| R14 | Medium | The wishlist toggle flashed "Sign in" while the session loaded | Fixed |
| R15 | Medium | One failed status read blanked the orders list; http tracking links; the last person's rows showed until the next read; slot dates could shift a day | Fixed. `allSettled`, https only, rows reset per person, calendar days formatted in UTC |
| R16 | Medium | The global count called Medusa on every page; guests loaded the session code; checkout rehydrated several times | Fixed. The count reads the device only (`restoreBag`), the session code loads only after a sign-in, and each store rehydrates once |

## Heuristics (`ux-heuristics-review`, run by hand on the code)

| Heuristic | Where | Note |
| --- | --- | --- |
| H1 visibility of status | Bag, checkout | "Updating your bag" in a live region; each block's busy state; the held window named in the delivery line |
| H3 control | Checkout | Every answered block has "Change"; removing a code is one tap |
| H5 error prevention | Product page | Sold-out variants cannot be added; the button says why |
| H9 recovery | Checkout, bag, orders | Medusa's sentence where it is written for shoppers (a full slot), ours for payment errors; every failed read has a retry |
