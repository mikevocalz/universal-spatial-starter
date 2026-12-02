# Showroom: system

Skill: `design:design-system` (loaded). Diff read from the W3 working tree.

## Token diffs

None in `packages/theme/tokens.ts`.

## Kit additions

None used here.

## Variants used

`Card` page surface `padded={false}`; `LoadingSkeleton variant="custom"`; `Photo` default rounded; `LinkButton` solid (empty state, via `RootEmptyState`).

## Hardcoded values removed (before, after)

| File | Before | After |
|---|---|---|
| `ShowroomScreen.tsx` | skeleton `View className="aspect-[3/2] w-full bg-surface-sunken md:flex-1"` x2 (square) | `LoadingSkeleton variant="custom"` (rounded-media) |
| `ShowroomScreen.tsx` | no-photo `View className="aspect-[3/2] w-full bg-surface-sunken"` | `Card padded={false} className="aspect-[3/2] w-full"` |
| `ShowroomScreen.tsx` | featured card `Section ... bg-surface-sunken md:flex-row ...` and words `px-4 pb-6 md:pr-8 md:pb-0` | `Section ... md:flex-row` with no fill; words `min-w-0 flex-1 gap-3`: the rounded photo stands on the page instead of a square sunken band |
| `RootEmptyState.tsx` | `const ACTION = 'min-h-12 items-center justify-center self-start bg-cta px-7 ...'` on `Link > View > Text` | `LinkButton` |

## Hardcoded values still present

- Card focus: `in-focus-visible:outline-2 in-focus-visible:outline-offset-4 in-focus-visible:outline-focus` on the `Section`, not `FOCUS_RING` (the ring has to draw on the child of the focused link, which `FOCUS_RING`'s `focus-visible:` prefix cannot do).
- `md:w-[62%]` and `md:basis-[40%]`: arbitrary widths.
- `RootEmptyState` has no motif art, while Shop, Wishlist and the 404 use `EmptyState` with the Plainsawn motif. It also uses H1 + H2 + LinkButton rather than `EmptyState`.
