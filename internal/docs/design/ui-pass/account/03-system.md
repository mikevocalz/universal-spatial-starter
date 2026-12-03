# /account: design-system notes

Fallback for `design:design-system` (not loaded for this screen): Brad Frost's atomic layers and Nathan Curtis's component-API checks, applied to the diff.

## Token and component diffs (this lane)

| Before | After | Why |
|---|---|---|
| `ActionButton` drew its own face: `bg-cta` / `border-2 border-text-muted`, square, `ActivityIndicator` coloured from `semantic[...]` | kit `Button` (`solid` / `outline`, `size="lg"`) inside `ActionButton` (parts.tsx) | one button system (decision 5); control radius; one focus ring |
| Account rows square (`border border-border`) | `rounded-media` | media/card radius role (decision 2) |
| `SessionSkeleton` square `bg-surface-sunken` blocks | kit `LoadingSkeleton` (line `rounded-sm`, blocks `rounded-media`, control-shaped blocks `rounded-control`) | each skeleton block takes the corner of what it stands for |
| `TextLink` `underline` on `text` | `LINK_TEXT` | the kit's one link look |
| Ten bare `useState` hooks across `SignedOut` (2), `UnverifiedNotice` (1), `PasskeySection` (5) and `SignOutSection` (2) | `useInstanceStore` + `useStore` | decision 8 |

## Hardcoded-value findings

None left in `AccountScreen.tsx`: no hex, no px, no arbitrary radius. `semantic.bg[scheme]` remains for the Apple mark's fill, which is an SVG `color` prop the kit mark requires; it reads the token, not a literal.

## Variants used

`Button`: solid, outline (no ghost on this screen). `Banner`: danger, info, success. `AuthProviderButton`: all four providers.
