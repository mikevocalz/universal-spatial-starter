# Track delivery: system notes

## Token diff

None. Kit Timeline's ATELIER face: `structure` rail up to the current stop, `accent` ring on the current station, `border` hairline after it.

## Kit pieces

`Card`, `StatusDot`, `Timeline`, `EmptyState`, `LoadingSkeleton`.

## Hardcoded-value findings

None. Tracking text uses `tabular-nums lining-nums` so tracking numbers align.

## Fix found in review

`currentStep` first used `fs.includes('fulfilled')`, which matched `not_fulfilled` and showed order 2 as Packed. It now compares exact Medusa values (`fulfilled`, `partially_fulfilled`, `shipped`, `partially_shipped`, `partially_delivered`, `delivered`).

## Verification

| Check | Result |
|---|---|
| `pnpm verify:radius` (ratchet) | no new findings (run in this lane) |
| `pnpm verify:colour` (ratchet) | no new findings (run in this lane) |
| `pnpm verify:semantic-ui` | 0 raw intrinsic occurrences (run in this lane) |
| Device render | NOT VERIFIED: browser captures only; devices run in W7 |
