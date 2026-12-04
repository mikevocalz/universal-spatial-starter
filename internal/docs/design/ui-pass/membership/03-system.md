# Membership: system notes

## Token and component diffs

| Before | After | Why |
|---|---|---|
| Hand-built `ActionButton` (Pressable, square, `bg-cta`, local `BusySpinner`) | kit `Button` solid/outline/ghost, size lg | decision 5, one button system; square corners were F1/F2 |
| Hand-built `ActionLink` (square `bg-cta` view in a Link) | `RouteButton` (kit control face through solito Link) | same face as Button; native navigation stays in-app |
| Local `Notice` (copy of Banner's classes) | kit `Banner` | one component; it was a copy kept only for bundle size |
| `busy-spinner.tsx`, `busy-spinner.web.tsx` | deleted | Button owns its spinner |
| Plan `Section` with a top rule | `PlanCard` (kit Card + kit Image art slot) | spec W6 placement for the `studio-plus` motif |
| `text-accent` `+` mark (MembershipConfirmed) and feature markers | `text-text` / `text-text-muted` | accent is selection and focus only (decision 4) |
| `border-accent` signed-out rule | `border-structure` | same |

## Hardcoded values found

None added. The art band uses an inline `aspectRatio` computed from `MOTIF['studio-plus']` (800/500), the same as kit `EmptyState`.

## Bundle

The kit's Button, Card and Image now load with the membership chunk. On web that chunk is lazy (`lazy-screens.tsx`), so the `/account/membership` first-load figure is not expected to move; native bundle effect is measured by the perf lane, NOT VERIFIED here.
