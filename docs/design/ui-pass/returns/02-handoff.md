# Returns and exchanges: handoff

Route `/returns`. Lists orders whose fulfilment status is `delivered` or `partially_delivered` (`RETURNABLE` set): a piece can go back once it has arrived (critic round 1).

## Grid

`CommercePage` (`packages/app/screens/commerce/parts.tsx`): `StorefrontPage` content column, `w-full gap-8 self-center px-4 pb-24 pt-8 md:px-10`, web `H1` `font-display text-4xl md:text-5xl font-bold`. The `main` landmark comes from the shell (`packages/app/screens/shell/WebShell.tsx`). Measure width; cards in a `role="list"` column, `gap-5`; `exchangeNote` under the list.

## Card

`OrderCard` header, then `ReturnLines` (replaces `ItemLines`), then `AfterSales`, then the polite notice region.

## ReturnLines

- Each line: packshot, title, "<variant> · <n> pieces can be returned" (or the quantity when none can).
- Line with returnable pieces and not open: kit `Button variant="outline"` "Return this piece", accessible name "Return <title>".
- Open line: a `rounded-media bg-surface-sunken p-4` panel with kit `OptionPicker layout="list"` (Medusa reasons; hidden when there are none) and a row: kit `Button size="lg"` "Request the return" (solid, `loading`) + `ChangeLink` "Keep the piece".
- On success: the order and status are read again, the panel closes, "Return requested. We email a prepaid label to send it back." in the live region, and the Returns row appears.
- On failure: "The return was not requested. Try again, or ask customer care." and the panel stays open with the chosen reason.

## States and the one solid action

| State | Shows | Solid action |
|---|---|---|
| Signed out | `StateBlock` "Sign in to see your orders" | `ActionLink` "Sign in" |
| Session pending, or reading | `LinesSkeleton` "Loading your orders" | none |
| Error (offline reads the same) | `StateBlock` "Your orders did not load" | Button "Try again" |
| Empty | `StateBlock` "Nothing to return" | `ActionLink` "Browse the shop" |
| Populated, nothing open | outline "Return this piece" per returnable line | none |
| A line open | reason picker | "Request the return" (only one line opens at a time) |
| Sending | button loading, other lines disabled | "Request the return" (busy) |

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

AFTER captures: `docs/evidence/ui-pass/visual/after/ui-web-purchase/`, named `<route id>--<state>--<width>--<scheme>.png` (Playwright Chromium, `tooling/ui-sweep.mjs`, 390/768/1440, light and dark). Browser renders, not device evidence. Reason panel captures from the flow script: `returns-reason-open--*`, `returns-reason-focus--*`.

## After critique rounds 1 and 2

- Only `delivered` and `partially_delivered` orders are listed. On phones the "Return this piece" button wraps under the name (`grow basis-40` on the text column). "Keep the piece" closes the panel.
