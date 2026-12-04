# Native register: accessibility

Standard: WCAG 2.1 AA, Apple and Android touch target guidance (44 × 44 pt, 48 × 48 dp). Checked in code review only: no device run with VoiceOver or TalkBack has happened yet (devices come last in this program).

## Targets and type

- Buttons use the kit's `md` or `lg` size (`min-h-11` / `min-h-12`). Result rows, tender options and sales rows are at least `min-h-11`; the quantity stepper is three 44 pt boxes.
- Text follows Dynamic Type through the kit; nothing below 13 pt. Amounts use tabular figures.
- Colour pairs are kit roles measured in `packages/theme/contrast.ts`; the register adds no colour.

## Structure

- The native stack header is the screen title ("Register"); the page adds no second title. `H2` per section (Sell, Cart, Take payment, Cash register, Recent sales, Staff sign-in, Choose a location).
- The section switch is the kit `SegmentedControl` (native segmented control on iOS and Android), labelled "Register sections".
- Lists use `role="list"` / `role="listitem"`.

## Names, roles, values

| Element | Announced as |
|---|---|
| Result row | button, "Add Oak stool, Natural to the cart, $450.00, 3 in stock" |
| Out-of-stock or unpriced row | button, disabled, "… No price here" or "… Out of stock" |
| Stepper − / + | button, "One fewer Oak stool" / "One more Oak stool" |
| Quantity | text, "Quantity 2" |
| Remove | button, "Remove Oak stool from the cart" |
| Promo chip | button, "Remove promo code WELCOME10" |
| Charge | button, "Charge $490.00", disabled while the cart is empty or busy |
| Tender option | radio, label, disabled state, reason as the description |
| Awaiting panel | status region, "Waiting for the Square Terminal" |
| Declined panel | alert region, title and reason |
| Paid panel | status region, "Paid" and the amount |

## Announcements

- `Banner` regions: `status` for loading, awaiting and paid; `alert` for failures that follow an action (declined, sign-in failure, refund failure).
- Cart updates: a `role="status"` line reads "Updating the cart" while the server answers.
- Toasts (`notify.success`) confirm a refund; the same fact is visible in the list after it reloads.

## Keyboard and scanners

- On tablets the code field is focused on arrival in Sell, and on every device it is focused again after each scan, so a Bluetooth or USB scanner works without touching the screen. Phones do not focus it on arrival: the on-screen keyboard would cover the results. A hardware keyboard reaches every control in visual order.
- Sign-in: email `returnKeyType="next"`, password `returnKeyType="go"` submits. Autofill hints come from `textContentType` (`username`, `password`), which the kit maps to the native field's `autoComplete`.

## Motion

No added motion. Kit components keep their reduced-motion variants.

## Open items

- Run VoiceOver (iPad and iPhone) and TalkBack over every state in `handoff.md` once devices are in scope.
- Confirm the platform bottom sheet returns focus to the Charge button when it closes.
