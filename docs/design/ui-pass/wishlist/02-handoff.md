# Wishlist: handoff

Skill: `design:design-handoff` (loaded). Source: `packages/app/screens/commerce/WishlistScreen.tsx` (`WishlistScreen`, `WishlistCard`), `packages/app/screens/commerce/parts.tsx` (`CommercePage`, `LinesSkeleton`), `packages/app/storefront/copy/wishlist.ts`. Web only; fold postures do not apply on web, foldables are W4.

## Grid and widths

`CommercePage`: `max-w-content-measure` (36rem) for states, `max-w-content-wide` (72rem) when `wide` (the populated list); `self-center px-4 md:px-10 pt-8 pb-24 gap-8`; H1 on web only.

| Width | States (empty, signed-out, failed) | Populated list |
|---|---|---|
| 320 / 375 | `EmptyState` centred in a 36rem column | 1 column, cards full width, `gap-6` |
| 768 | as 320 | `md:flex-row md:flex-wrap`, cards `md:w-72` (288px): 2 per row in the 72rem column minus gutters |
| 1024 | as 320 | 3 per row |
| 1440 | as 320 | 3 per row (72rem cap) |

## Tokens

`bg`, `text`, `text-muted`, `surface-sunken` (photo well, skeleton blocks), `surface-raised` + `border` (no-photo `Card`), `cta` / `on-cta` (state actions), `focus`; radius `rounded-media` (Photo, Card), `rounded-control` (buttons).

## Components

| Element | Kit component | Variant / props |
|---|---|---|
| Title | `H1` via `CommercePage` | `wishlistCopy.webTitle` on web |
| Loading | `LinesSkeleton` | `role="status"`, `aria-label`, sr-only label on web |
| Signed-out | `EmptyState` | no `art`; `action` = `LinkButton` (solid) to `entryPath('sign-in')` |
| Failed | `EmptyState` | no `art`; `action` = `Button` (solid) retry |
| Empty | `EmptyState` | `motif="empty"`; `action` = `LinkButton` (solid) to `entryPath('shop')` |
| Card | `View role="listitem"` > `Link` > `Photo` | `aspect-[4/5]`, default rounded |
| Card without photo | `Card` | `padded={false}`, `aspect-[4/5]` |
| Remove | `Button` | `variant="ghost" size="sm"`, `aria-label={wishlistCopy.remove(name)}` |
| Removed product | `Text` | `noLongerSold`, no link |

## States

| State | Renders |
|---|---|
| Session pending | `LinesSkeleton` |
| Signed-out | `EmptyState` (no art) + Sign in |
| Error / offline (list or products) | `EmptyState` (no art) + Try again; bumps `attempt` and calls `loadWishlist()` |
| Empty | `EmptyState motif="empty"` + Browse the shop |
| Ids loaded, products loading | `LinesSkeleton` |
| Populated | wrapping list of `WishlistCard` |
| Product gone from Medusa | card with "No longer sold" and Remove |

State: `useWishlist` (Zustand store) for ids and status; one `useInstanceStore` for `products`, `failed`, `attempt`.

CTA for this view: none on the populated list (each card's Remove is ghost; the card link is the way forward). Each non-populated state carries exactly one solid action: Sign in, Try again or Browse the shop.

Update while this lane ran: `CatalogSection.tsx` and `WishlistScreen.tsx` now import `LazyEmptyState as EmptyState` from `packages/app/content/lazy-empty-state.tsx` and pass `motif="empty"`. It lazy-loads the kit `EmptyState` and `@acme/assets/motif` together and renders `art={motifImage(motif)}`, so the result is the same component and art; while that chunk loads, `Suspense fallback={null}` renders nothing for a moment.
