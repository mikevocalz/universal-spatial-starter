# Order confirmation: handoff

Route `/checkout/confirm-order` → `ConfirmationScreen`.

## Grid

`CommercePage` (`packages/app/screens/commerce/parts.tsx`): `StorefrontPage` content column, `w-full gap-8 self-center px-4 pb-24 pt-8 md:px-10`, web `H1` `font-display text-4xl md:text-5xl font-bold`. The `main` landmark comes from the shell (`packages/app/screens/shell/WebShell.tsx`). Measure width (36rem). One `PanelBlock` card, then a row `flex-row flex-wrap items-center gap-6` with the two exits.

## Tokens

`surface-raised` card, `border` hairlines, `text`, `text-muted`, `cta` / `on-cta`, `rounded-media` card and packshots, `rounded-control` action.

## Components

| Component | Props |
|---|---|
| `PanelBlock` | `heading=confirmedHeading(display_id)`, `body=confirmedBody(email)` |
| Line list | `role="list"` labelled `confirmedItems`; `LineThumbnail size="sm"`, title, variant, quantity, `Amount` |
| `SummaryRow` | discount (when sent), delivery, tax, strong total |
| `ActionLink` | "See your orders", `entryPath('orders')`, solid |
| `TextAction` | "Back to the shop", `LINK_TEXT` |
| `StateBlock` | missing order |
| `ErrorMessage` | `paymentReturnFailed` |

## States and the one solid action

| State | Shows | Solid action |
|---|---|---|
| Loading (restore or placing) | `LinesSkeleton` "Placing your order", h1 "Order confirmation" | none |
| Populated | card with number, email, lines, money | `ActionLink` "See your orders" |
| Reduced guest receipt | number and total only (`CheckoutReceipt` fields) | "See your orders" |
| Missing | `StateBlock` "No recent order on this device" | "See your orders" (in the state) |
| Bank confirmed, order refused | `ErrorMessage` above the missing state | "See your orders" |
| Signed out | same as reduced or missing | as above |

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

AFTER captures: `docs/evidence/ui-pass/visual/after/ui-web-purchase/`, named `<route id>--<state>--<width>--<scheme>.png` (Playwright Chromium, `tooling/ui-sweep.mjs`, 390/768/1440, light and dark). Browser renders, not device evidence. The populated state comes from a real test order placed through the UI with Medusa's local test provider: `confirm-order-populated--*.png` (flow script). Signed-in and signed-out sweep captures show the missing state, which is honest for a fresh browser.

## Not verified

The 3-D Secure return path: needs Stripe test keys.

## After critique rounds 1 and 2

- Lines carry the swatch chip and the `MATERIALS` name ("Arc Modular Sofa, Ivory bouclé × 1").

## Round 4: the signature

A sample-book composition opens the page: the first catalog piece's packshot at 192 x 240 (240 x 300 from 768 px) with its material swatch at 64/80 px crossing the lower-right corner, beside the order heading and "Ivory bouclé, for your Arc Modular Sofa" (`checkoutCopy.confirmedFor`, names from `MATERIALS` and Medusa). When Medusa holds a white-glove booking for the order's cart, the delivery promise follows: a dated card (month small, day large) and "Friday, 8 am to 12 pm". The Plainsawn `divider` motif separates the composition from "What happens next", the four-stop tracker at its first stop, then the receipt card and one solid "See your orders".

Motion storyboard for the Kinetrell lane (not built here): trigger, first paint of the confirmation. Frames: the packshot is in place; the swatch slides 12 px up-left into its crossing position and fades in over 260 ms (decelerate), 120 ms after paint; the delivery card's day numeral counts nothing and does not move. Reduced motion: the swatch is in place at first paint.
