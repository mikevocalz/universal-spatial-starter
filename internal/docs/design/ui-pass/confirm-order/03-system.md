# Order confirmation: system notes

## Token diff

None. Roles: `bg`, `surface-raised`, `surface-sunken`, `border`, `text`, `text-muted`, `cta`, `on-cta`, `focus`, `danger`. Radius roles `media` and `control`.

## Changes from the previous face

- The bordered hairline `Block` became a kit `Card` (`PanelBlock`).
- The square `ACTION` view inside a `Link` became `ActionLink` (kit control faces, `rounded-control`, `min-h-12`).
- The underlined plain `Text` link became `TextAction` with `LINK_TEXT`.
- Line rows gained the 4:5 packshot (`h-15 w-12`).

## Hardcoded-value findings

None: no hex, no inline style, no arbitrary radius. `verify:radius` and `verify:colour`: no new findings.

## Prices

`Amount` for every number, Medusa's `order.total`, `shipping_total`, `tax_total`, `discount_total`, line `total`. The discount row negates Medusa's discount for display only; no sum is computed.

## Verification

| Check | Result |
|---|---|
| `pnpm verify:radius` (ratchet) | no new findings (run in this lane) |
| `pnpm verify:colour` (ratchet) | no new findings (run in this lane) |
| `pnpm verify:semantic-ui` | 0 raw intrinsic occurrences (run in this lane) |
| Device render | NOT VERIFIED: browser captures only; devices run in W7 |
