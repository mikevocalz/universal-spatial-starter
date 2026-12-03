# Showroom room: system

Skill: `design:design-system` (loaded). Diff read from the W3 working tree.

## Token diffs

None in `packages/theme/tokens.ts`.

## Kit additions

None used here.

## Variants used

`LinkButton` outline (piece links) and solid (`Missing`); `Badge tone="accent" size="sm"`; `Photo` default rounded; `SceneFrame` through `ModelStage`.

## Hardcoded values removed (before, after)

| Before | After |
|---|---|
| `const LINK = 'min-h-12 items-center justify-center border-2 border-text-muted bg-surface-raised px-5 in-focus-visible:outline-2 ...'` wrapping "View the piece" and "Choose materials" | `LinkButton variant="outline"` (control radius, `border-strong` edge, `FOCUS_RING`) |
| `Missing` back link `Link > View className="min-h-12 ... bg-cta px-7 ..."` | `LinkButton` (solid) |
| Studio+ marker `Text className="font-sans text-sm font-semibold text-accent"` | `Badge tone="accent" size="sm"`: accent no longer used as a text colour |
| `import { Link } from 'solito/link'` | removed |

## Hardcoded values still present

- `ActionButton` (`screens/account/parts.tsx`): `ACTION_BASE = 'min-h-12 ... px-7 py-3 focus-visible:outline-2 ...'` with `bg-cta` or `border-2 border-text-muted`; no radius, no shared focus ring. It renders only on headset builds here and on account screens (other lanes); not converted in W3.
- `PremiumEnter` locked `Pressable ... focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus` instead of `FOCUS_RING`.
- `ModelStage` `ACTION` outline links (see `../product/03-system.md`).
- `Badge size="sm"` draws `rounded-sm` (4px); decision 2 puts Badge at the control radius (`md`, 8px). Kit scope (W2).
- `md:aspect-[21/9]`, `aspect-[4/3]`: arbitrary aspect values, as on other screens.
