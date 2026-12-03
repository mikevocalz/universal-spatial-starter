# Wishlist: copy

Skill: `design:ux-copy` (loaded), then `no-ai-slop`. Voice rules: short, concrete, material-first, sentence case, no exclamation marks, no "elevate", "seamless" or "curated".

## Where the words live

- **Copy deck** `packages/app/storefront/copy/wishlist.ts` (`wishlistCopy`; deck section "Wishlist" in `docs/design/COPY.md`).
- **Medusa / Payload**: product names, photos, prices. No Payload page strings.

## Strings on screen

| Element | Key | Text |
|---|---|---|
| H1 (web) | `webTitle` | Saved |
| Document title and native header | `title` | Wishlist |
| Loading | `loading` | Loading your wishlist |
| Signed-out | `signedOutHeading` / `signedOutBody` / `signIn` | Sign in to save pieces / Saved pieces follow you to every device you sign in on. / Sign in |
| Failed | `loadFailedHeading` / `loadFailedBody` / `retry` | Your wishlist did not load / Check your connection and try again. / Try again |
| Empty | `emptyHeading` / `emptyBody` / `shopAction` | Nothing saved yet / Save a piece from its page to find it here. / Browse the shop |
| Remove (visible) | `unsave` | Remove from wishlist |
| Remove (accessible name) | `remove(title)` | Remove <title> from your wishlist |
| Gone product | `noLongerSold` | No longer sold |

On the product page the same deck supplies `save`, `unsave` and `signInToSave`.

## Changed in W3

No string changed; the states now render through `EmptyState` instead of the local `StateBlock`.

## Voice check

Passes: sentence case, no exclamation marks, no banned words, each state gives one action.

Findings:
- The page is "Saved" (H1) on web but "Wishlist" in the browser tab, the native header and every message ("Your wishlist did not load"). One name would be clearer; the deck notes no reason for two.
- `saved` ("Saved to your wishlist") is defined and not rendered on this screen or on the product page toggle.
