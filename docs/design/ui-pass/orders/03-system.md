# My orders: system notes

## Token diff

None. Roles: `bg`, `surface-raised`, `surface-sunken`, `border`, `text`, `text-muted`, `success`, `focus`, `cta` / `on-cta` (state actions only).

## Kit pieces

- `Card` (page face), `StatusDot` (`@acme/ui/StatusDot`, `rounded-full`, the allowed status-dot shape), `EmptyState` with `MOTIF.empty`, `LoadingSkeleton`.
- `StatusDot` tone map is a screen choice: `success` delivered, `neutral` cancelled, `ink` everything in progress. Accent is not used: it is for selection and focus only.

## Replaced

The hairline `Block` per order with an `aside` status string became a `Card` with the status line first; the plain underlined `Text` link became `TextAction` (`LINK_TEXT`).

## Hardcoded-value findings

None. `h-15 w-12` thumbnails are 4:5 on spacing steps; `empty:hidden` hides the idle live region so the card foot has no stray gap.

## Verification

| Check | Result |
|---|---|
| `pnpm verify:radius` (ratchet) | no new findings (run in this lane) |
| `pnpm verify:colour` (ratchet) | no new findings (run in this lane) |
| `pnpm verify:semantic-ui` | 0 raw intrinsic occurrences (run in this lane) |
| Device render | NOT VERIFIED: browser captures only; devices run in W7 |
