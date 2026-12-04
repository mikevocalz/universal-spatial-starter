# Native register: critique

Reviewed from the code after the first build (`packages/app/screens/pos/`), against `handoff.md`, the ATELIER rules in `docs/DESIGN_SYSTEM.md` and the Mobbin references in `research.md`. No device or simulator run yet; this is a reading of the components and the states they render.

## First impression

On a tablet the eye lands on the code field and the catalog on the left, then on the Charge button carrying the total at the bottom of the cart column. That is the right order for a counter sale. On a phone the section switch (Sell, Cart, Register, Sales) sits under the location bar and the cart count in the Cart segment tells staff the sale is building while they search.

## Findings and what was changed

| # | Finding | Severity | Change made |
|---|---|---|---|
| 1 | The first draft put an on-page "Register" heading under the native stack header, which already shows "Register" from the registry label. Two titles, and VoiceOver read the name twice. | Moderate | Removed the page title. The stack header is the title; sections keep their `H2`. Handoff, accessibility and design-system docs updated. |
| 2 | Focusing the code field on arrival opened the on-screen keyboard on phones and covered the results. | Moderate | Focus on arrival only at 768 pt and wider, where a scanner usually sits on the counter. After every scan the field is focused again on all devices. |
| 3 | The kit's native text field (`@expo/ui`) has no `autoFocus`, `autoComplete`, `maxLength` or `submitBehavior` props; the first draft passed them and they would have been dropped. | Moderate | The code field uses the field's focus handle; sign-in autofill uses `textContentType`, which the kit maps; the refund reason is cut to 192 characters in the change handler. |
| 4 | With a single way to pay available (for example only cash), staff had to tap the only option before the action appeared. | Minor | The sheet chooses the only enabled tender. |
| 5 | A zero discount printed as "−$0.00", and the receipt showed the discount as a positive amount while the cart showed it as negative. | Minor | `asDeduction` in `parts.tsx`: discounts read as money taken off in both places; zero stays "$0.00". |
| 6 | Refund retries after a network failure created a new idempotency key each time, so a refund that reached Square before the connection dropped could be sent twice. | Critical | The session store keeps the key of a refund whose outcome is unknown and reuses it for the same sale and amount, following the core store's payment rule. |
| 7 | The Terminal poll could start a second verify while the first was still waiting on a slow network. | Moderate | One request at a time (`inFlight` guard); the timer skips a tick while a check is open. |
| 8 | Reading tender inputs through one selector that returned a new array would re-render without end under Zustand 5. | Critical | One selector per input (`capabilities`, `session`, `me`, `devices`). |

## Usability

- Disabled tenders stay visible with the shared reason. Card and gift card read "Not available on this device."; Card reader reads the same until the Mobile Payments SDK adapter is plugged into `mobile-payments.ts`. Tap to Pay is never offered.
- A sale in progress replaces the cart, so a cart cannot change while a Terminal is waiting. "Back to the cart" after a decline keeps the cart; "New sale" is the only action that clears it.
- The location is typed as an ID. Square Dashboard is where staff find it, and the intro says so. A picker needs a POS route that lists locations (see the report's contract gaps).

## Visual hierarchy and consistency

- One solid `cta` button per view: Sign in, Use this location, Charge, the sheet's submit, Choose another way to pay, New sale, Open register. Close register and Send refund are outline (destructive styling for the refund) because they end something.
- Amounts are `font-sans` with tabular figures everywhere; display type is limited to section heads.
- Only kit components and semantic tokens; no colour literals, no radius outside the kit, no raw React Native visual imports.

## Accessibility

- Targets: kit `md`/`lg` buttons and `min-h-11` rows.
- Every icon-free button whose text is a symbol ("−", "+") has an `aria-label` naming the item.
- Failures that follow an action announce through `Banner live="alert"`.

## Still open

- Device pass with VoiceOver and TalkBack, light and dark, iPad landscape and iPhone SE width.
- Camera scanning, when a scanner component exists.
- Cash paid in and paid out are in the core store but not on the native screen.
