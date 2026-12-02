# Order details: system notes

## Token diff

None. Roles: `surface-raised`, `border`, `text`, `text-muted`, `success`, `accent` (current tracker stop ring, set by the kit Timeline), `structure` (served rail), `focus`.

## Kit pieces

`Card`, `DescriptionList` / `DescriptionTerm` / `DescriptionDetails` (`@acme/ui/html`), `StatusDot`, `Timeline` (`@acme/ui/elements`, `variant="minimal"`, `dotStyle="circle"`, `animate` left false), `EmptyState`.

## Choices

- Kit `Timeline` over a horizontal four-step bar: the kit's only step component (DECISIONS.md, "Track delivery" row).
- `dotStyle="circle"` so stations use the status-dot shape (`STATUS_DOT_SHAPE`, the allowed `rounded-full`); the default square station would be a square corner on ATELIER.
- Step derivation (`currentStep`): delivered > shipped > packed > placed, from fulfilment timestamps first, then exact `fulfillment_status` values. An earlier substring test read `not_fulfilled` as packed; fixed after the captures showed it.

## Hardcoded-value findings

None. `min-w-24` and `gap-x-8` let four facts sit on one row inside 36rem and wrap two by two below.

## Verification

| Check | Result |
|---|---|
| `pnpm verify:radius` (ratchet) | no new findings (run in this lane) |
| `pnpm verify:colour` (ratchet) | no new findings (run in this lane) |
| `pnpm verify:semantic-ui` | 0 raw intrinsic occurrences (run in this lane) |
| Device render | NOT VERIFIED: browser captures only; devices run in W7 |
