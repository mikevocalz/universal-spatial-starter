# Immersive: system

Skill: `design:design-system` (loaded). Diff read from the W3 working tree.

## Token diffs

None in `packages/theme/tokens.ts`.

## Kit additions

None. `SceneFrame` (`surface="night"`), `StatusDot` and `Badge` are W2 kit pieces this lane now uses.

## Variants used

`Button` solid and outline through `ActionButton`; `Badge tone="neutral" size="sm"`; `StatusDot tone="info" size="sm"`; `SceneFrame aspect="square" surface="night"`.

## Hardcoded values removed (before, after)

| File | Before | After |
|---|---|---|
| `ImmersiveScreen.tsx` | two orbit rings: `View style={{ width: '80%', aspectRatio: 1 }} className="absolute rounded-full border border-royal-500/20"` and the `55%` ring in `carolina-400/30` | removed (decoration; `rounded-full` outside avatar, switch, status dot, loader) |
| `ImmersiveScreen.tsx` | fallback tile `h-16 w-16 ... border border-royal-300` (square), inner `h-8 w-8 bg-royal-400` | `rounded-control` tile, `rounded-sm` inner (nested: 8px outer, 4px inner) |
| `ImmersiveScreen.tsx` | caption `max-w-md gap-2 bg-ink-950/80 p-3` (square) | `rounded-control` added |
| `parts.tsx` `ScreenFrame` | glow discs `absolute -right-24 -top-24 h-72 w-72 rounded-full bg-royal-500/10` and `h-40 w-40 rounded-full bg-carolina-400/5` | removed |
| `parts.tsx` `ScreenFrame` | "Live workspace" chip `border border-ink-700 bg-ink-900/80 px-3 py-2 shadow-card` + uppercase `Text` | `Badge label="Live workspace" tone="neutral" size="sm"` in `NIGHT_SCHEME` |
| `parts.tsx` `Panel` | square panel; header dot `h-2 w-2 bg-royal-400 shadow-glow-royal` | `rounded-media`; `StatusDot tone="info" size="sm"` |
| `parts.tsx` `ActionButton` | `Pressable` with `min-h-12 ... border px-6 shadow-card ... bg-royal-500` / `bg-ink-900` and uppercase label | kit `Button` (`solid` / `outline`) in `NightScope` |
| `ShowcaseScreen.tsx` | `media` with two `rounded-full` royal / carolina discs | `media={null}` |
| `tooling/verification/radius-baseline.json` | `total: 10`: six entries in these three files, one for `SwatchButton`, three elsewhere | `total: 3` (only `packages/camera/lab-ui.tsx` x2 and `packages/ui/cursors/shapes.tsx`) |

## Hardcoded values still present

- Inline `style={{ width: split ? 256 : '100%' }}` and `size.width - 272`: computed geometry from `useLayoutSize`.
- `shadow-glow-royal` on the fallback tile; the neon glow tokens are labs-only.
- `ORBIT_PARAMS = { speed: 0.125 }`: renderer input.
