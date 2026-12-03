# Wishlist: system

Skill: `design:design-system` (loaded). Diff read from the W3 working tree.

## Token diffs

None in `packages/theme/tokens.ts`.

## Kit additions

None used here.

## Variants used

`EmptyState` with and without `art`; `LinkButton` solid; `Button` solid (retry) and `ghost size="sm"` (remove); `Card` page surface `padded={false}`; `Photo` default rounded.

## Hardcoded values removed (before, after)

| Before | After |
|---|---|
| `StateBlock id="wishlist-signed-out" heading=... body=... action=... href=...` (local `parts.tsx` block) | `EmptyState title description action={<LinkButton href={entryPath('sign-in')} ... />}` |
| `StateBlock id="wishlist-failed" ... onPress=...` | `EmptyState ... action={<Button title={wishlistCopy.retry} onPress=... />}` |
| `StateBlock id="wishlist-empty" ... href={entryPath('shop')}` | `EmptyState motif="empty" ... action={<LinkButton ... />}` (lazy wrapper, kit `EmptyState` + `motifImage('empty')`) |
| no-photo `View className="aspect-[4/5] w-full bg-surface-sunken"` (square) | `Card padded={false} className="aspect-[4/5] w-full"` |
| Remove `Pressable ... className="min-h-11 justify-center self-start focus-visible:outline-2 focus-visible:outline-focus"` > `Text ... underline` | `Button variant="ghost" size="sm"` (control radius, `FOCUS_RING`, sunken hover) |
| imports `Pressable`, `StateBlock` | removed |

## Hardcoded values still present

- `LinesSkeleton` (`commerce/parts.tsx`): `View className="h-24 w-20 bg-surface-sunken"` and two text bars, all square; shared with other commerce screens, not converted to `LoadingSkeleton`.
- The ghost Remove is `size="sm"` (`min-h-9`, 36px), below the 44px used for other actions on the page.
