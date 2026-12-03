# Home: system

Skill: `design:design-system` (loaded). Diff read from the W3 working tree (`git diff` of branch `feat/ui-pass-w3-shop`).

## Token diffs

None in `packages/theme/tokens.ts`. Home uses the W1 `ink` role map and the W2 radius roles as merged.

## Kit additions used here

- `SWATCH_CHIP` in `packages/ui/control-look.ts`: a chip that carries a photograph. `base` = `rounded-control border p-1` + `FOCUS_RING`; `rest` and `selected` reuse `CHIP_FACE.rest` / `CHIP_FACE.selected` (selected = `border-accent bg-surface-sunken`); `photo` = `rounded-sm` (8px minus the 4px padding); `label`.

## Variants used

`LinkButton` solid and outline; `Button` solid (retry) and outline (featured retry); `Card` page surface with `padded={false}`; `Photo` default and `rounded={false}`; `Divider` with `art`; `LoadingSkeleton` `custom` and `line`.

## Hardcoded values removed (before, after)

| File | Before | After |
|---|---|---|
| `HomeScreen.tsx` | `const action = 'min-h-12 justify-center self-start border border-border px-6 ...'` and `HomeLink` adding `bg-cta hover:bg-cta/90` | `LinkButton` (solid hero on web, outline exits) |
| `HomeScreen.tsx` | `useState<MaterialId \| null>` | `useInstanceStore` + `useStore` (decision 8) |
| `HomeScreen.tsx` | overlay `Section ... border-t border-border bg-surface-raised px-4 ...` | `Section` positions, `Card padded={false}` draws the surface |
| `HomeScreen.tsx` | eyebrow `text-xs uppercase tracking-widest text-accent` | `text-sm font-semibold text-text-muted` (accent is selection only) |
| `HomeScreen.tsx` | swatch `w-28 shrink-0 gap-2 border-2 p-1 ... border-accent bg-bg` | `SWATCH_CHIP.base` + `.selected` / `.rest` |
| `HomeScreen.tsx` | inline strings `'Atelier'`, `'The latest edit is not published yet.'`, `'Some featured pieces couldn’t load.'`, `'Retry featured pieces'`, `'Shop furniture'`, `'Visit the showroom'` | `homeCopy.missingHeading`, `missingBody`, `featuredFailed`, `featuredRetry`, `shopAction`, `showroomAction` |
| `PageSections.tsx` | local `Action` with `bg-cta px-7 ... focus-visible:outline-2` | `LinkButton` (hero solid, `cta` block outline) |
| `PageSections.tsx` | hero words on `View ... bg-bg` | `Card padded={false}` |
| `PageSections.tsx` | bento `Photo` default rounded inside the rounded ModuleCard | `Photo rounded={false}`: only the card's outer corners round, no stacked equal radii |
| `states.tsx` | sunken `View`s as skeleton; retry `Pressable ... bg-cta` | `LoadingSkeleton`; `Button` |

## Hardcoded values still present

- `aspect-[6/5] max-h-[34rem]` (hero) and `max-w-[14ch]` (H1): arbitrary values, not radius; no token exists for them.
- `PageSections.tsx` `productRail` no-image placeholder: `View className="aspect-[4/5] w-full bg-surface-sunken"` draws a square corner next to rounded photos.
- "Show every piece" `Pressable` has no `FOCUS_RING` class.
- B1 `ModuleCard` action is a `Text ... underline` inside a `Link`, not `LINK_TEXT` (kit file, W2 scope).
