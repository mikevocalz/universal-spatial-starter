# Product: system

Skill: `design:design-system` (loaded). Diff read from the W3 working tree.

## Token diffs

None in `packages/theme/tokens.ts`.

## Kit additions used here

- `SWATCH_CHIP` (`packages/ui/control-look.ts`) for the thumbnails and the swatch sample on the photo.
- `Lightbox` (`packages/ui/Lightbox.tsx`): new exported type `LightboxImage` (`src`, `width`, `height`, optional `alt`); `images` now takes `readonly (string | LightboxImage)[]`. With a size, `fitFrame` sizes the frame to the photo and `contentFit` becomes `cover`, so the photo itself carries the `rounded-surface` corner; a bare URL keeps `contain` letterboxing. `alt` is passed through (was always `""`). Exported from `packages/ui/index.ts`.
- `photoSize(image)` in `packages/app/content/photo-source.ts`, fed by `ImageRef` `remote` entries that now carry `width` / `height` (Payload Media size in `imageRef`, a per-file table in `starter-catalog-photos.ts` with a test that reads each JPEG's SOF marker).

## Variants used

`Button` solid lg fullWidth; `LinkButton` `link` (back, view bag) and solid (`ProductMissing`); `OptionPicker` list rows (round 2, replacing `SemanticSelect`, after the critic asked for visible material rows); `Photo` default rounded.

## Hardcoded values removed (before, after)

| Before | After |
|---|---|
| `const action = 'min-h-12 items-center justify-center self-start bg-cta px-7 hover:opacity-90 focus-visible:outline-2 ...'` on a `Pressable` with `opacity-60` when unavailable | `Button size="lg" fullWidth disabled loading` |
| back `Link className="self-start py-2 font-sans text-sm text-text-muted underline decoration-border-strong ..."` | `LinkButton variant="link" size="sm"` |
| collection eyebrow `text-xs uppercase tracking-widest text-accent` | `text-sm font-semibold text-text-muted` |
| thumbnails `w-16 border p-1 ... border-accent` / `border-border` (square) | `SWATCH_CHIP.base` + `.selected` / `.rest` |
| swatch sample `w-20 border border-border bg-surface-raised p-1` | `SWATCH_CHIP.base` + `.rest`, photo `SWATCH_CHIP.photo` |
| "View bag" `Link > View min-h-11 > Text ... underline` | `LinkButton variant="link"` |
| `useState(0)` for the gallery index | `useInstanceStore<{ index; enlarged }>` |

## Hardcoded values still present

- `max-w-[88rem]`, `max-h-[44rem]`, `aspect-[4/5]`: arbitrary values with no token.
- No-gallery block `View className="min-h-48 justify-center bg-surface-sunken px-6"`: square corner on a page of rounded media.
- `ModelStage.tsx` `ACTION = 'min-h-12 ... border-2 border-text-muted bg-surface-raised px-5 ...'`: a hand-drawn outline link with no radius, `text-muted` edge and `in-focus-visible` outline; should be `LinkButton variant="outline"`.
- `WishlistToggle.tsx`: `Text ... underline` and `focus-visible:outline-2 focus-visible:outline-focus` instead of `LINK_TEXT` and `FOCUS_RING`.
- Lightbox control labels "Close image", "Previous image", "Next image" are literals in the kit (W2 scope).
