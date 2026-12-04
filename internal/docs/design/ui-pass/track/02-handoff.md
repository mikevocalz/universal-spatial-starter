# Track delivery: handoff

Route `/track`.

## Grid

`CommercePage` (`packages/app/screens/commerce/parts.tsx`): `StorefrontPage` content column, `w-full gap-8 self-center px-4 pb-24 pt-8 md:px-10`, web `H1` `font-display text-4xl md:text-5xl font-bold`. The `main` landmark comes from the shell (`packages/app/screens/shell/WebShell.tsx`). Measure width; cards in a `role="list"` column, `gap-5`.

## Card

`OrderCard` (same header as My orders), `ItemLines`, `Tracker`, `Shipments`. No "View details" link here (track mode).

## Tracker

Kit `Timeline`, `variant="minimal"`, `dotStyle="circle"`, items from `STEPS`; `active` on the current stop; `date` and `dateTime` from `order.created_at`, the first fulfilment's `created_at`, `shipped_at`, `delivered_at`. Current-stop note from `STEP_NOTE`. Hidden for cancelled orders.

## States and the one solid action

| State | Shows | Solid action |
|---|---|---|
| Signed out | `StateBlock` "Sign in to see your orders" | `ActionLink` "Sign in" |
| Session pending, or reading | `LinesSkeleton` "Loading your orders" | none |
| Error (offline reads the same) | `StateBlock` "Your orders did not load" | Button "Try again" |
| Empty | `StateBlock` "Nothing on its way" | `ActionLink` "Browse the shop" |
| Populated | one card per open order | none |
| Status read failed for one order | card without tracker dates or shipments | none |

## Breakpoints

| Width | Layout |
|---|---|
| 320 | One column, `px-4`. NOT VERIFIED: the sweep shoots 390, 768 and 1440 only |
| 375 | One column, `px-4`. NOT VERIFIED: same reason |
| 390 | One column, `px-4` (captured) |
| 768 | One column, `md:px-10` (captured) |
| 1024 | `lg:` rules start here. NOT VERIFIED: no 1024 capture; the classes are the same as at 1440 |
| 1440 | `lg:` layout inside the max width (captured) |
| Fold, folded | The phone layout: a folded cover screen is under 768 wide |
| Fold, open | The 768 layout: an open inner screen sits between `md` and `lg`. NOT VERIFIED on a device (devices run in W7) |

## Captures

AFTER captures: `docs/evidence/ui-pass/visual/after/ui-web-purchase/`, named `<route id>--<state>--<width>--<scheme>.png` (Playwright Chromium, `tooling/ui-sweep.mjs`, 390/768/1440, light and dark). Browser renders, not device evidence.

## Note

Signed-in reads failed with 401 before this lane (W0 BEFORE `orders--signed-in--390--light.png`): the first `GET /store/orders` left before the shell set `setCommerceSignedIn(true)`. `OrdersScreen` now sets it before reading (DECISIONS.md, ui-web-purchase).

## After critique rounds 1 and 2

- Tracker stops read Being prepared, Packed, On its way, Delivered; a packed parcel with no tracking no longer repeats the current stop below the tracker.
