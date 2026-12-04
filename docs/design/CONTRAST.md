# ATELIER contrast table

Measured against `packages/theme/tokens.ts`, the only hex source (`theme.css` and `theme-native.css` are generated from it). WCAG 2.2 relative luminance with the 0.04045 linearisation threshold. Translucent colours (`/NN`) are composited over the layers beneath them before measuring.

The registry lives in `packages/theme/contrast.ts`, and `packages/theme/contrast.test.ts` runs it (`pnpm --filter @acme/theme test`). Every table between `<!-- contrast:... -->` markers is written by `node packages/theme/contrast-docs.ts` from that registry, and the theme tests fail when a table is stale. If the two disagree, the code is right: regenerate rather than editing a number by hand.

The colour roles are split: a paper page lighter than the stone image wells, white raised surfaces, ink type, one CTA colour, a quiet structure grey, and an accent kept for selection and focus. Three role maps were built (`roleMaps` in `packages/theme/tokens.ts`) and the ink map ships as `semantic` (`ROLE_MAP`); [ROLE-MAPS.md](ROLE-MAPS.md) has the comparison and the decision. Every row below the role-map table is measured on the shipped map; a new token lands with its rows.

## Role maps

Each candidate map measured on the same pairs, light and dark (`ROLE_MAP_PAIRS` in `contrast.ts`, run by `contrast.test.ts`). The two maps that lost are kept passing so either could be swapped in without a contrast regression.

<!-- contrast:role-maps:start -->

| Pair | Mode | ink (fg on bg, ratio) | sage (fg on bg, ratio) | walnut (fg on bg, ratio) | Role (min) |
|---|---|---|---|---|---|
| text/bg | light | #1A1C19 on #F8F7F4, 16.01 pass | #1A1C19 on #F8F7F4, 16.01 pass | #1A1C19 on #F8F7F4, 16.01 pass | text (4.5) |
| text/bg | dark | #EDEBE5 on #161714, 15.10 pass | #EDEBE5 on #161714, 15.10 pass | #EDEBE5 on #161714, 15.10 pass | text (4.5) |
| text/surface | light | #1A1C19 on #F8F7F4, 16.01 pass | #1A1C19 on #F8F7F4, 16.01 pass | #1A1C19 on #F8F7F4, 16.01 pass | text (4.5) |
| text/surface | dark | #EDEBE5 on #161714, 15.10 pass | #EDEBE5 on #161714, 15.10 pass | #EDEBE5 on #161714, 15.10 pass | text (4.5) |
| text/surface-raised | light | #1A1C19 on #FFFFFF, 17.16 pass | #1A1C19 on #FFFFFF, 17.16 pass | #1A1C19 on #FFFFFF, 17.16 pass | text (4.5) |
| text/surface-raised | dark | #EDEBE5 on #1F211D, 13.62 pass | #EDEBE5 on #1F211D, 13.62 pass | #EDEBE5 on #1F211D, 13.62 pass | text (4.5) |
| text/surface-sunken | light | #1A1C19 on #E8E5DE, 13.64 pass | #1A1C19 on #E8E5DE, 13.64 pass | #1A1C19 on #E8E5DE, 13.64 pass | text (4.5) |
| text/surface-sunken | dark | #EDEBE5 on #0E0F0D, 16.12 pass | #EDEBE5 on #0E0F0D, 16.12 pass | #EDEBE5 on #0E0F0D, 16.12 pass | text (4.5) |
| text-muted/bg | light | #5C6058 on #F8F7F4, 6.00 pass | #5C6058 on #F8F7F4, 6.00 pass | #5C6058 on #F8F7F4, 6.00 pass | text (4.5) |
| text-muted/bg | dark | #A9ADA3 on #161714, 7.88 pass | #A9ADA3 on #161714, 7.88 pass | #A9ADA3 on #161714, 7.88 pass | text (4.5) |
| text-muted/surface | light | #5C6058 on #F8F7F4, 6.00 pass | #5C6058 on #F8F7F4, 6.00 pass | #5C6058 on #F8F7F4, 6.00 pass | text (4.5) |
| text-muted/surface | dark | #A9ADA3 on #161714, 7.88 pass | #A9ADA3 on #161714, 7.88 pass | #A9ADA3 on #161714, 7.88 pass | text (4.5) |
| text-muted/surface-raised | light | #5C6058 on #FFFFFF, 6.42 pass | #5C6058 on #FFFFFF, 6.42 pass | #5C6058 on #FFFFFF, 6.42 pass | text (4.5) |
| text-muted/surface-raised | dark | #A9ADA3 on #1F211D, 7.11 pass | #A9ADA3 on #1F211D, 7.11 pass | #A9ADA3 on #1F211D, 7.11 pass | text (4.5) |
| text-muted/surface-sunken | light | #5C6058 on #E8E5DE, 5.11 pass | #5C6058 on #E8E5DE, 5.11 pass | #5C6058 on #E8E5DE, 5.11 pass | text (4.5) |
| text-muted/surface-sunken | dark | #A9ADA3 on #0E0F0D, 8.41 pass | #A9ADA3 on #0E0F0D, 8.41 pass | #A9ADA3 on #0E0F0D, 8.41 pass | text (4.5) |
| text-secondary/bg | light | #3D413A on #F8F7F4, 9.72 pass | #3D413A on #F8F7F4, 9.72 pass | #3D413A on #F8F7F4, 9.72 pass | text (4.5) |
| text-secondary/bg | dark | #CBCDC4 on #161714, 11.20 pass | #CBCDC4 on #161714, 11.20 pass | #CBCDC4 on #161714, 11.20 pass | text (4.5) |
| text-secondary/surface | light | #3D413A on #F8F7F4, 9.72 pass | #3D413A on #F8F7F4, 9.72 pass | #3D413A on #F8F7F4, 9.72 pass | text (4.5) |
| text-secondary/surface | dark | #CBCDC4 on #161714, 11.20 pass | #CBCDC4 on #161714, 11.20 pass | #CBCDC4 on #161714, 11.20 pass | text (4.5) |
| text-secondary/surface-raised | light | #3D413A on #FFFFFF, 10.42 pass | #3D413A on #FFFFFF, 10.42 pass | #3D413A on #FFFFFF, 10.42 pass | text (4.5) |
| text-secondary/surface-raised | dark | #CBCDC4 on #1F211D, 10.10 pass | #CBCDC4 on #1F211D, 10.10 pass | #CBCDC4 on #1F211D, 10.10 pass | text (4.5) |
| text-secondary/surface-sunken | light | #3D413A on #E8E5DE, 8.28 pass | #3D413A on #E8E5DE, 8.28 pass | #3D413A on #E8E5DE, 8.28 pass | text (4.5) |
| text-secondary/surface-sunken | dark | #CBCDC4 on #0E0F0D, 11.96 pass | #CBCDC4 on #0E0F0D, 11.96 pass | #CBCDC4 on #0E0F0D, 11.96 pass | text (4.5) |
| primary/bg | light | #1A1C19 on #F8F7F4, 16.01 pass | #1A1C19 on #F8F7F4, 16.01 pass | #1A1C19 on #F8F7F4, 16.01 pass | text (4.5) |
| primary/bg | dark | #EDEBE5 on #161714, 15.10 pass | #EDEBE5 on #161714, 15.10 pass | #EDEBE5 on #161714, 15.10 pass | text (4.5) |
| primary/surface | light | #1A1C19 on #F8F7F4, 16.01 pass | #1A1C19 on #F8F7F4, 16.01 pass | #1A1C19 on #F8F7F4, 16.01 pass | text (4.5) |
| primary/surface | dark | #EDEBE5 on #161714, 15.10 pass | #EDEBE5 on #161714, 15.10 pass | #EDEBE5 on #161714, 15.10 pass | text (4.5) |
| primary/surface-raised | light | #1A1C19 on #FFFFFF, 17.16 pass | #1A1C19 on #FFFFFF, 17.16 pass | #1A1C19 on #FFFFFF, 17.16 pass | text (4.5) |
| primary/surface-raised | dark | #EDEBE5 on #1F211D, 13.62 pass | #EDEBE5 on #1F211D, 13.62 pass | #EDEBE5 on #1F211D, 13.62 pass | text (4.5) |
| primary/surface-sunken | light | #1A1C19 on #E8E5DE, 13.64 pass | #1A1C19 on #E8E5DE, 13.64 pass | #1A1C19 on #E8E5DE, 13.64 pass | text (4.5) |
| primary/surface-sunken | dark | #EDEBE5 on #0E0F0D, 16.12 pass | #EDEBE5 on #0E0F0D, 16.12 pass | #EDEBE5 on #0E0F0D, 16.12 pass | text (4.5) |
| accent/bg | light | #4F6A43 on #F8F7F4, 5.64 pass | #7A5D24 on #F8F7F4, 5.73 pass | #3F6079 on #F8F7F4, 6.20 pass | text (4.5) |
| accent/bg | dark | #A9C49A on #161714, 9.47 pass | #D9B76E on #161714, 9.38 pass | #9CC0DD on #161714, 9.43 pass | text (4.5) |
| accent/surface | light | #4F6A43 on #F8F7F4, 5.64 pass | #7A5D24 on #F8F7F4, 5.73 pass | #3F6079 on #F8F7F4, 6.20 pass | text (4.5) |
| accent/surface | dark | #A9C49A on #161714, 9.47 pass | #D9B76E on #161714, 9.38 pass | #9CC0DD on #161714, 9.43 pass | text (4.5) |
| accent/surface-raised | light | #4F6A43 on #FFFFFF, 6.04 pass | #7A5D24 on #FFFFFF, 6.14 pass | #3F6079 on #FFFFFF, 6.64 pass | text (4.5) |
| accent/surface-raised | dark | #A9C49A on #1F211D, 8.54 pass | #D9B76E on #1F211D, 8.46 pass | #9CC0DD on #1F211D, 8.50 pass | text (4.5) |
| accent/surface-sunken | light | #4F6A43 on #E8E5DE, 4.80 pass | #7A5D24 on #E8E5DE, 4.88 pass | #3F6079 on #E8E5DE, 5.28 pass | text (4.5) |
| accent/surface-sunken | dark | #A9C49A on #0E0F0D, 10.11 pass | #D9B76E on #0E0F0D, 10.02 pass | #9CC0DD on #0E0F0D, 10.06 pass | text (4.5) |
| on-cta/cta | light | #F8F7F4 on #1A1C19, 16.01 pass | #F8F7F4 on #4F6046, 6.34 pass | #F8F7F4 on #5A3D2B, 9.17 pass | text (4.5) |
| on-cta/cta | dark | #161714 on #EDEBE5, 15.10 pass | #161714 on #A9BE9A, 9.02 pass | #161714 on #D6B892, 9.54 pass | text (4.5) |
| on-cta/cta-pressed | light | #F8F7F4 on #30332E, 11.96 pass | #F8F7F4 on #3E4C37, 8.55 pass | #F8F7F4 on #47301F, 11.46 pass | text (4.5) |
| on-cta/cta-pressed | dark | #161714 on #D6D3CA, 12.02 pass | #161714 on #BFD0B2, 11.04 pass | #161714 on #E4CBA9, 11.50 pass | text (4.5) |
| on-primary/primary | light | #F8F7F4 on #1A1C19, 16.01 pass | #F8F7F4 on #1A1C19, 16.01 pass | #F8F7F4 on #1A1C19, 16.01 pass | text (4.5) |
| on-primary/primary | dark | #161714 on #EDEBE5, 15.10 pass | #161714 on #EDEBE5, 15.10 pass | #161714 on #EDEBE5, 15.10 pass | text (4.5) |
| on-primary/primary-pressed | light | #F8F7F4 on #30332E, 11.96 pass | #F8F7F4 on #30332E, 11.96 pass | #F8F7F4 on #30332E, 11.96 pass | text (4.5) |
| on-primary/primary-pressed | dark | #161714 on #D6D3CA, 12.02 pass | #161714 on #D6D3CA, 12.02 pass | #161714 on #D6D3CA, 12.02 pass | text (4.5) |
| on-accent/accent | light | #F8F7F4 on #4F6A43, 5.64 pass | #F8F7F4 on #7A5D24, 5.73 pass | #F8F7F4 on #3F6079, 6.20 pass | text (4.5) |
| on-accent/accent | dark | #161714 on #A9C49A, 9.47 pass | #161714 on #D9B76E, 9.38 pass | #161714 on #9CC0DD, 9.43 pass | text (4.5) |
| on-accent/accent-pressed | light | #F8F7F4 on #3E5535, 7.67 pass | #F8F7F4 on #5F481C, 8.07 pass | #F8F7F4 on #324D61, 8.27 pass | text (4.5) |
| on-accent/accent-pressed | dark | #161714 on #BFD3B2, 11.29 pass | #161714 on #E6CB91, 11.41 pass | #161714 on #B5D0E6, 11.25 pass | text (4.5) |
| text-inverse/text | light | #F8F7F4 on #1A1C19, 16.01 pass | #F8F7F4 on #1A1C19, 16.01 pass | #F8F7F4 on #1A1C19, 16.01 pass | text (4.5) |
| text-inverse/text | dark | #161714 on #EDEBE5, 15.10 pass | #161714 on #EDEBE5, 15.10 pass | #161714 on #EDEBE5, 15.10 pass | text (4.5) |
| cta/bg | light | #1A1C19 on #F8F7F4, 16.01 pass | #4F6046 on #F8F7F4, 6.34 pass | #5A3D2B on #F8F7F4, 9.17 pass | ui (3) |
| cta/bg | dark | #EDEBE5 on #161714, 15.10 pass | #A9BE9A on #161714, 9.02 pass | #D6B892 on #161714, 9.54 pass | ui (3) |
| cta/surface | light | #1A1C19 on #F8F7F4, 16.01 pass | #4F6046 on #F8F7F4, 6.34 pass | #5A3D2B on #F8F7F4, 9.17 pass | ui (3) |
| cta/surface | dark | #EDEBE5 on #161714, 15.10 pass | #A9BE9A on #161714, 9.02 pass | #D6B892 on #161714, 9.54 pass | ui (3) |
| cta/surface-raised | light | #1A1C19 on #FFFFFF, 17.16 pass | #4F6046 on #FFFFFF, 6.79 pass | #5A3D2B on #FFFFFF, 9.83 pass | ui (3) |
| cta/surface-raised | dark | #EDEBE5 on #1F211D, 13.62 pass | #A9BE9A on #1F211D, 8.13 pass | #D6B892 on #1F211D, 8.60 pass | ui (3) |
| cta/surface-sunken | light | #1A1C19 on #E8E5DE, 13.64 pass | #4F6046 on #E8E5DE, 5.40 pass | #5A3D2B on #E8E5DE, 7.81 pass | ui (3) |
| cta/surface-sunken | dark | #EDEBE5 on #0E0F0D, 16.12 pass | #A9BE9A on #0E0F0D, 9.63 pass | #D6B892 on #0E0F0D, 10.19 pass | ui (3) |
| focus/bg | light | #617C54 on #F8F7F4, 4.34 pass | #94742F on #F8F7F4, 4.09 pass | #567A97 on #F8F7F4, 4.24 pass | ui (3) |
| focus/bg | dark | #A9C49A on #161714, 9.47 pass | #D9B76E on #161714, 9.38 pass | #9CC0DD on #161714, 9.43 pass | ui (3) |
| focus/surface | light | #617C54 on #F8F7F4, 4.34 pass | #94742F on #F8F7F4, 4.09 pass | #567A97 on #F8F7F4, 4.24 pass | ui (3) |
| focus/surface | dark | #A9C49A on #161714, 9.47 pass | #D9B76E on #161714, 9.38 pass | #9CC0DD on #161714, 9.43 pass | ui (3) |
| focus/surface-raised | light | #617C54 on #FFFFFF, 4.65 pass | #94742F on #FFFFFF, 4.38 pass | #567A97 on #FFFFFF, 4.54 pass | ui (3) |
| focus/surface-raised | dark | #A9C49A on #1F211D, 8.54 pass | #D9B76E on #1F211D, 8.46 pass | #9CC0DD on #1F211D, 8.50 pass | ui (3) |
| focus/surface-sunken | light | #617C54 on #E8E5DE, 3.69 pass | #94742F on #E8E5DE, 3.48 pass | #567A97 on #E8E5DE, 3.61 pass | ui (3) |
| focus/surface-sunken | dark | #A9C49A on #0E0F0D, 10.11 pass | #D9B76E on #0E0F0D, 10.02 pass | #9CC0DD on #0E0F0D, 10.06 pass | ui (3) |
| structure/bg | light | #7D796F on #F8F7F4, 4.05 pass | #7D796F on #F8F7F4, 4.05 pass | #7D796F on #F8F7F4, 4.05 pass | ui (3) |
| structure/bg | dark | #7E8278 on #161714, 4.59 pass | #7E8278 on #161714, 4.59 pass | #7E8278 on #161714, 4.59 pass | ui (3) |
| structure/surface | light | #7D796F on #F8F7F4, 4.05 pass | #7D796F on #F8F7F4, 4.05 pass | #7D796F on #F8F7F4, 4.05 pass | ui (3) |
| structure/surface | dark | #7E8278 on #161714, 4.59 pass | #7E8278 on #161714, 4.59 pass | #7E8278 on #161714, 4.59 pass | ui (3) |
| structure/surface-raised | light | #7D796F on #FFFFFF, 4.34 pass | #7D796F on #FFFFFF, 4.34 pass | #7D796F on #FFFFFF, 4.34 pass | ui (3) |
| structure/surface-raised | dark | #7E8278 on #1F211D, 4.14 pass | #7E8278 on #1F211D, 4.14 pass | #7E8278 on #1F211D, 4.14 pass | ui (3) |
| structure/surface-sunken | light | #7D796F on #E8E5DE, 3.45 pass | #7D796F on #E8E5DE, 3.45 pass | #7D796F on #E8E5DE, 3.45 pass | ui (3) |
| structure/surface-sunken | dark | #7E8278 on #0E0F0D, 4.90 pass | #7E8278 on #0E0F0D, 4.90 pass | #7E8278 on #0E0F0D, 4.90 pass | ui (3) |
| border-strong/bg | light | #6E6A62 on #F8F7F4, 5.02 pass | #6E6A62 on #F8F7F4, 5.02 pass | #6E6A62 on #F8F7F4, 5.02 pass | ui (3) |
| border-strong/bg | dark | #8E9288 on #161714, 5.67 pass | #8E9288 on #161714, 5.67 pass | #8E9288 on #161714, 5.67 pass | ui (3) |
| border-strong/surface | light | #6E6A62 on #F8F7F4, 5.02 pass | #6E6A62 on #F8F7F4, 5.02 pass | #6E6A62 on #F8F7F4, 5.02 pass | ui (3) |
| border-strong/surface | dark | #8E9288 on #161714, 5.67 pass | #8E9288 on #161714, 5.67 pass | #8E9288 on #161714, 5.67 pass | ui (3) |
| border-strong/surface-raised | light | #6E6A62 on #FFFFFF, 5.38 pass | #6E6A62 on #FFFFFF, 5.38 pass | #6E6A62 on #FFFFFF, 5.38 pass | ui (3) |
| border-strong/surface-raised | dark | #8E9288 on #1F211D, 5.12 pass | #8E9288 on #1F211D, 5.12 pass | #8E9288 on #1F211D, 5.12 pass | ui (3) |
| border-strong/surface-sunken | light | #6E6A62 on #E8E5DE, 4.28 pass | #6E6A62 on #E8E5DE, 4.28 pass | #6E6A62 on #E8E5DE, 4.28 pass | ui (3) |
| border-strong/surface-sunken | dark | #8E9288 on #0E0F0D, 6.06 pass | #8E9288 on #0E0F0D, 6.06 pass | #8E9288 on #0E0F0D, 6.06 pass | ui (3) |
| focus/ink-950 | light | #617C54 on #00041C, 4.37 pass | #94742F on #00041C, 4.64 pass | #567A97 on #00041C, 4.47 pass | ui (3) |
| focus/ink-950 | dark | #A9C49A on #00041C, 10.68 pass | #D9B76E on #00041C, 10.59 pass | #9CC0DD on #00041C, 10.63 pass | ui (3) |
| focus/ink-800 | light | #617C54 on #25293D, 3.09 pass | #94742F on #25293D, 3.28 pass | #567A97 on #25293D, 3.16 pass | ui (3) |
| focus/ink-800 | dark | #A9C49A on #25293D, 7.55 pass | #D9B76E on #25293D, 7.48 pass | #9CC0DD on #25293D, 7.52 pass | ui (3) |

<!-- contrast:role-maps:end -->

## Thresholds

| Role | Minimum | WCAG |
|---|---:|---|
| text | 4.5:1 | 1.4.3, body text under 24px (18.66px bold) |
| large-text | 3:1 | 1.4.3, 24px+, or 18.66px+ bold |
| ui | 3:1 | 1.4.11, control edges, state marks, icons, chart marks |
| decorative | exempt | carries no information; a reason is required |
| disabled | exempt | inactive component; a reason is required |

## Summary

<!-- contrast:summary:start -->

- 429 measured rows: 407 pass, 0 fail, 22 exempt (decorative or disabled).

<!-- contrast:summary:end -->

- Semantic tokens are measured in light and dark. Palette steps (`orange-500`, `ink-950`) do not change with the theme and get one `both` row.
- The tone tables in `packages/ui/preset/tones.ts` pick night or white text per face by measurement, and `preset.test.ts` holds every control face to 4.5:1.
- Tone colour as text straight on the page uses the themed `tone-<tone>-text` tokens (`TONE_CLASSES[tone].pageText`), not the night steps in `.text`. Dark keeps the night step; light takes a darker step measured on page, raised and sunken surfaces and under the ghost hover tint.
- Text and Heading `tone="preset"` draw the night `.text` step by design. They are documented for night faces, and a themed token there would turn dark on an unscoped night facade.

## Rules the code enforces

- **No white on orange.** Orange faces take night text (`TONE_CLASSES.orange.onFace`), and `on-cta` is `mono-black` in light. White on `orange-500` is a forbidden row.
- **No orange on royal.** A same-line scan in `contrast.test.ts` over `packages/ui`, `packages/app`, `apps/web/app` and `apps/mobile/app` fails the build when a `text-`, `border-`, `stroke-` or `fill-orange-*` class sits beside `bg-royal-*`, or `text-white` beside `bg-orange-500`. The scan is heuristic: it reads tone tables and `tv()` slot maps, where face and label share a line, and misses classes composed across lines.
- **Royal is structure on night, not text.** `royal-500` text on night is a forbidden row; royal labels use `royal-300`.
- **Forbidden rows must stay forbidden.** If a token change lifts a forbidden pair over its threshold, the test fails and the rule is reviewed.

## Measured table

### Usage

<!-- contrast:usage:start -->

| Pair | Mode | Foreground | Background | Ratio | Role (min) | Result | Where used |
|---|---|---|---|---:|---|---|---|
| text on surface | light | `text` #1A1C19 | `surface` #F8F7F4 | 16.01 | text (4.5) | pass | `packages/ui/Text.tsx:39`, `packages/ui/Heading.tsx:25` |
| text on surface | dark | `text` #EDEBE5 | `surface` #161714 | 15.10 | text (4.5) | pass | `packages/ui/Text.tsx:39`, `packages/ui/Heading.tsx:25` |
| muted text on surface | light | `text-muted` #5C6058 | `surface` #F8F7F4 | 6.00 | text (4.5) | pass | `packages/ui/Text.tsx:40` |
| muted text on surface | dark | `text-muted` #A9ADA3 | `surface` #161714 | 7.88 | text (4.5) | pass | `packages/ui/Text.tsx:40` |
| muted text on raised | light | `text-muted` #5C6058 | `surface-raised` #FFFFFF | 6.42 | text (4.5) | pass | `packages/ui/Text.tsx:40` |
| muted text on raised | dark | `text-muted` #A9ADA3 | `surface-raised` #1F211D | 7.11 | text (4.5) | pass | `packages/ui/Text.tsx:40` |
| primary text on surface | light | `primary` #1A1C19 | `surface` #F8F7F4 | 16.01 | large-text (3) | pass | token contract; font-display text-display-xl (60px) |
| primary text on surface | dark | `primary` #EDEBE5 | `surface` #161714 | 15.10 | large-text (3) | pass | token contract; font-display text-display-xl (60px) |
| primary text on raised | light | `primary` #1A1C19 | `surface-raised` #FFFFFF | 17.16 | text (4.5) | pass | `packages/ui/Text.tsx:42`, `packages/ui/Heading.tsx:27` |
| primary text on raised | dark | `primary` #EDEBE5 | `surface-raised` #1F211D | 13.62 | text (4.5) | pass | `packages/ui/Text.tsx:42`, `packages/ui/Heading.tsx:27` |
| primary icon in primary/10 well | light | `primary` #1A1C19 | `surface-raised + primary/10` #E8E8E8 | 14.03 | ui (3) | pass | token contract |
| primary icon in primary/10 well | dark | `primary` #EDEBE5 | `surface-raised + primary/10` #343531 | 10.36 | ui (3) | pass | token contract |
| accent text on raised | light | `accent` #4F6A43 | `surface-raised` #FFFFFF | 6.04 | text (4.5) | pass | `packages/ui/Text.tsx:41` |
| accent text on raised | dark | `accent` #A9C49A | `surface-raised` #1F211D | 8.54 | text (4.5) | pass | `packages/ui/Text.tsx:41` |
| accent icon in accent/10 well | light | `accent` #4F6A43 | `surface-raised + accent/10` #EDF0EC | 5.27 | ui (3) | pass | token contract |
| accent icon in accent/10 well | dark | `accent` #A9C49A | `surface-raised + accent/10` #2D312A | 6.96 | ui (3) | pass | token contract |
| accent bell icon on raised | light | `accent` #4F6A43 | `surface-raised` #FFFFFF | 6.04 | ui (3) | pass | token contract |
| accent bell icon on raised | dark | `accent` #A9C49A | `surface-raised` #1F211D | 8.54 | ui (3) | pass | token contract |
| danger text on raised | light | `danger` #AE0000 | `surface-raised` #FFFFFF | 7.50 | text (4.5) | pass | `packages/ui/Text.tsx:44` |
| danger text on raised | dark | `danger` #FC8080 | `surface-raised` #1F211D | 6.60 | text (4.5) | pass | `packages/ui/Text.tsx:44` |
| danger text on danger/10 hover | light | `danger` #AE0000 | `surface-raised + danger/10` #F7E6E6 | 6.20 | text (4.5) | pass | token contract |
| danger text on danger/10 hover | dark | `danger` #FC8080 | `surface-raised + danger/10` #352B27 | 5.62 | text (4.5) | pass | token contract |
| on-primary on primary | light | `on-primary` #F8F7F4 | `primary` #1A1C19 | 16.01 | text (4.5) | pass | token contract |
| on-primary on primary | dark | `on-primary` #161714 | `primary` #EDEBE5 | 15.10 | text (4.5) | pass | token contract |
| on-primary/90 on primary | light | `on-primary/90` #E2E1DE | `primary` #1A1C19 | 13.12 | text (4.5) | pass | token contract |
| on-primary/90 on primary | dark | `on-primary/90` #2C2C29 | `primary` #EDEBE5 | 11.74 | text (4.5) | pass | token contract |
| on-primary on primary-pressed | light | `on-primary` #F8F7F4 | `primary-pressed` #30332E | 11.96 | text (4.5) | pass | token contract |
| on-primary on primary-pressed | dark | `on-primary` #161714 | `primary-pressed` #D6D3CA | 12.02 | text (4.5) | pass | token contract |
| on-accent on accent | light | `on-accent` #F8F7F4 | `accent` #4F6A43 | 5.64 | text (4.5) | pass | token contract |
| on-accent on accent | dark | `on-accent` #161714 | `accent` #A9C49A | 9.47 | text (4.5) | pass | token contract |
| inverse text on text | light | `text-inverse` #F8F7F4 | `text` #1A1C19 | 16.01 | text (4.5) | pass | `packages/ui/Text.tsx:43`, `packages/ui/Heading.tsx:29` |
| inverse text on text | dark | `text-inverse` #161714 | `text` #EDEBE5 | 15.10 | text (4.5) | pass | `packages/ui/Text.tsx:43`, `packages/ui/Heading.tsx:29` |
| out-of-month day | light | `text-muted` #5C6058 | `surface-raised` #FFFFFF | 6.42 | text (4.5) | pass | token contract; days stay readable and pressable (onSelect); muted colour, not opacity, marks them as outside the month |
| out-of-month day | dark | `text-muted` #A9ADA3 | `surface-raised` #1F211D | 7.11 | text (4.5) | pass | token contract; days stay readable and pressable (onSelect); muted colour, not opacity, marks them as outside the month |
| past day | light | `text-muted` #5C6058 | `surface-raised` #FFFFFF | 6.42 | text (4.5) | pass | token contract; past days still call selectDate (BookingSurface.tsx:58); the day strip sits in the bg-surface-raised panel (BookingSurface.tsx:48) |
| past day | dark | `text-muted` #A9ADA3 | `surface-raised` #1F211D | 7.11 | text (4.5) | pass | token contract; past days still call selectDate (BookingSurface.tsx:58); the day strip sits in the bg-surface-raised panel (BookingSurface.tsx:48) |
| grid tab label idle | both | `silver-300` #DFE0E1 | `stone-50 + ink-950/95` #0C1027 | 14.20 | text (4.5) | pass | token contract; bar is bg-ink-950/95 in both themes; measured over a light page |
| grid tab label active | both | `orange-400` #FD9D40 | `stone-50 + ink-950/95 + orange-500/15` #302021 | 7.42 | text (4.5) | pass | token contract |
| grid tab selected edge | both | `orange-500/60` #AA570D | `stone-50 + ink-950/95 + orange-500/15` #302021 | 3.02 | ui (3) | pass | token contract |
| grid rail label idle | both | `silver-300` #DFE0E1 | `ink-950` #00041C | 15.36 | text (4.5) | pass | token contract |
| focus ring on offset band | light | `focus` #617C54 | `bg` #F8F7F4 | 4.34 | ui (3) | pass | `packages/ui/control-look.ts:35`, `packages/ui/Button.tsx:113`, `packages/ui/KitIconButton.tsx:34`, `packages/ui/cards/NeonSwitch.tsx:19`, `packages/ui/cards/NeonCheckbox.tsx:13`, `packages/ui/cards/CardSlider.web.tsx:144`; ring-offset-2 ring-offset-bg paints the page colour between the control and the ring |
| focus ring on offset band | dark | `focus` #A9C49A | `bg` #161714 | 9.47 | ui (3) | pass | `packages/ui/control-look.ts:35`, `packages/ui/Button.tsx:113`, `packages/ui/KitIconButton.tsx:34`, `packages/ui/cards/NeonSwitch.tsx:19`, `packages/ui/cards/NeonCheckbox.tsx:13`, `packages/ui/cards/CardSlider.web.tsx:144`; ring-offset-2 ring-offset-bg paints the page colour between the control and the ring |
| focus ring on night control | light | `focus` #617C54 | `ink-950` #00041C | 4.37 | ui (3) | pass | `packages/ui/SearchBar.tsx:39`, `packages/ui/SegmentedControl.web.tsx:49`; no offset: the ring touches the night control face |
| focus ring on night control | dark | `focus` #A9C49A | `ink-950` #00041C | 10.68 | ui (3) | pass | `packages/ui/SearchBar.tsx:39`, `packages/ui/SegmentedControl.web.tsx:49`; no offset: the ring touches the night control face |
| focus outline on highlighted picker row | light | `focus` #617C54 | `ink-800` #25293D | 3.09 | ui (3) | pass | `packages/ui/select-look.ts:105`; customizable select: the outline sits inside the row, on its ink-800 highlight |
| focus outline on highlighted picker row | dark | `focus` #A9C49A | `ink-800` #25293D | 7.55 | ui (3) | pass | `packages/ui/select-look.ts:105`; customizable select: the outline sits inside the row, on its ink-800 highlight |
| focus ring on page | light | `focus` #617C54 | `bg` #F8F7F4 | 4.34 | ui (3) | pass | `packages/ui/dropdown.ts:15` |
| focus ring on page | dark | `focus` #A9C49A | `bg` #161714 | 9.47 | ui (3) | pass | `packages/ui/dropdown.ts:15` |
| profile ring active | both | `orange-500` #FC7C00 | `ink-950` #00041C | 7.76 | ui (3) | pass | token contract; ring-offset-ink-950 puts the night bar between the avatar and the ring |
| profile ring hover | both | `silver-400` #CED0D1 | `ink-950` #00041C | 13.12 | ui (3) | pass | token contract |
| unread dot | light | `danger` #AE0000 | `surface-raised` #FFFFFF | 7.50 | ui (3) | pass | token contract |
| unread dot | dark | `danger` #FC8080 | `surface-raised` #1F211D | 6.60 | ui (3) | pass | token contract |
| theme border | light | `border` #DCD8CF | `surface-raised` #FFFFFF | 1.42 | decorative (0) | exempt | `packages/ui/Card.tsx:116`; frame on controls whose text label or icon identifies them; separators |
| theme border | dark | `border` #343730 | `surface-raised` #1F211D | 1.34 | decorative (0) | exempt | `packages/ui/Card.tsx:116`; frame on controls whose text label or icon identifies them; separators |
| neon glow | light | `glow` #F8F7F4 | `bg` #F8F7F4 | 1.00 | decorative (0) | exempt | `packages/theme/tokens.ts:299`, `packages/ui/preset/tones.ts:132`; box-shadow halo behind a surface that already has its own edge; fully transparent on light (no glow in the light scheme) |
| neon glow | dark | `glow` #161714 | `bg` #161714 | 1.00 | decorative (0) | exempt | `packages/theme/tokens.ts:299`, `packages/ui/preset/tones.ts:132`; box-shadow halo behind a surface that already has its own edge; fully transparent on light (no glow in the light scheme) |
| hot glow | light | `glow-hot` #F8F7F4 | `bg` #F8F7F4 | 1.00 | decorative (0) | exempt | `packages/theme/tokens.ts:300`; box-shadow halo behind a surface that already has its own edge; fully transparent on light (no glow in the light scheme) |
| hot glow | dark | `glow-hot` #161714 | `bg` #161714 | 1.00 | decorative (0) | exempt | `packages/theme/tokens.ts:300`; box-shadow halo behind a surface that already has its own edge; fully transparent on light (no glow in the light scheme) |
| structure rule /40 | light | `structure/40` #C7C5BF | `bg` #F8F7F4 | 1.62 | decorative (0) | exempt | `packages/spatial/rive/RiveStage.native.tsx:19`; frame around the Rive stage; no information |
| structure rule /40 | dark | `structure/40` #40423C | `bg` #161714 | 1.76 | decorative (0) | exempt | `packages/spatial/rive/RiveStage.native.tsx:19`; frame around the Rive stage; no information |
| orange ghost label on page | light | `tone-orange-text` #884300 | `bg` #F8F7F4 | 6.88 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| orange ghost label on page | dark | `tone-orange-text` #FD9D40 | `bg` #161714 | 8.63 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| orange ghost label on hover tint | light | `tone-orange-text` #884300 | `surface-sunken + orange-500/15` #EBD5BD | 5.20 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/neon/CutButton.tsx:55`; tint layer fades in on group-hover; measured on the sunken page surface |
| orange ghost label on hover tint | dark | `tone-orange-text` #FD9D40 | `surface-sunken + orange-500/15` #321F0B | 7.53 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/neon/CutButton.tsx:55`; tint layer fades in on group-hover; measured on the sunken page surface |
| royal ghost label on page | light | `tone-royal-text` #003FB6 | `bg` #F8F7F4 | 8.21 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| royal ghost label on page | dark | `tone-royal-text` #80ACFC | `bg` #161714 | 7.91 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| royal ghost label on hover tint | light | `tone-royal-text` #003FB6 | `surface-sunken + royal-500/15` #C5D0E2 | 5.65 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/neon/CutButton.tsx:55`; tint layer fades in on group-hover; measured on the sunken page surface |
| royal ghost label on hover tint | dark | `tone-royal-text` #80ACFC | `surface-sunken + royal-500/15` #0C1A30 | 7.65 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/neon/CutButton.tsx:55`; tint layer fades in on group-hover; measured on the sunken page surface |
| carolina ghost label on page | light | `tone-carolina-text` #295D8E | `bg` #F8F7F4 | 6.43 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| carolina ghost label on page | dark | `tone-carolina-text` #78BEF4 | `bg` #161714 | 8.97 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| carolina ghost label on hover tint | light | `tone-carolina-text` #295D8E | `surface-sunken + carolina-500/15` #D0DCE1 | 4.92 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/neon/CutButton.tsx:55`; tint layer fades in on group-hover; measured on the sunken page surface |
| carolina ghost label on hover tint | dark | `tone-carolina-text` #78BEF4 | `surface-sunken + carolina-500/15` #17262F | 7.73 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/neon/CutButton.tsx:55`; tint layer fades in on group-hover; measured on the sunken page surface |
| leaf ghost label on page | light | `tone-leaf-text` #225E1F | `bg` #F8F7F4 | 7.29 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| leaf ghost label on page | dark | `tone-leaf-text` #6FC26B | `bg` #161714 | 8.23 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| leaf ghost label on hover tint | light | `tone-leaf-text` #225E1F | `surface-sunken + leaf-500/15` #CFDDC5 | 5.49 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/neon/CutButton.tsx:55`; tint layer fades in on group-hover; measured on the sunken page surface |
| leaf ghost label on hover tint | dark | `tone-leaf-text` #6FC26B | `surface-sunken + leaf-500/15` #152714 | 7.22 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/neon/CutButton.tsx:55`; tint layer fades in on group-hover; measured on the sunken page surface |
| apple ghost label on page | light | `tone-apple-text` #AE0000 | `bg` #F8F7F4 | 7.00 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| apple ghost label on page | dark | `tone-apple-text` #FA4040 | `bg` #161714 | 5.03 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| apple ghost label on hover tint | light | `tone-apple-text` #AE0000 | `surface-sunken + apple-500/15` #EAC3BD | 4.65 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/neon/CutButton.tsx:55`; tint layer fades in on group-hover; measured on the sunken page surface |
| apple ghost label on hover tint | dark | `tone-apple-text` #FA4040 | `surface-sunken + apple-500/15` #310D0B | 4.93 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/neon/CutButton.tsx:55`; tint layer fades in on group-hover; measured on the sunken page surface |
| brick ghost label on page | light | `tone-brick-text` #602F00 | `bg` #F8F7F4 | 10.30 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| brick ghost label on page | dark | `tone-brick-text` #FEBE80 | `bg` #161714 | 11.05 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| brick ghost label on hover tint | light | `tone-brick-text` #602F00 | `surface-sunken + orange-800/25` #D0BDA7 | 6.03 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/neon/CutButton.tsx:55`; tint layer fades in on group-hover; measured on the sunken page surface |
| brick ghost label on hover tint | dark | `tone-brick-text` #FEBE80 | `surface-sunken + orange-800/25` #2D1C0A | 10.07 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/neon/CutButton.tsx:75`, `packages/ui/neon/CutButton.tsx:55`; tint layer fades in on group-hover; measured on the sunken page surface |
| disabled ghost label on page | both | `ink-400` #90929C | `stone-50` #F3F4F4 | 2.81 | disabled (0) | exempt | `packages/ui/neon/CutButton.tsx:42`, `packages/ui/IconButton.tsx:22`; inactive control: aria-disabled, no press handler |
| field error message on page | light | `danger` #AE0000 | `bg` #F8F7F4 | 7.00 | text (4.5) | pass | `packages/ui/cards/neon-field.ts:22`, `packages/ui/ErrorMessage.tsx:21`, `packages/ui/cards/NeonCheckbox.tsx:80`, `packages/ui/audio/VoiceRecorder.native.tsx:288` |
| field error message on page | dark | `danger` #FC8080 | `bg` #161714 | 7.32 | text (4.5) | pass | `packages/ui/cards/neon-field.ts:22`, `packages/ui/ErrorMessage.tsx:21`, `packages/ui/cards/NeonCheckbox.tsx:80`, `packages/ui/audio/VoiceRecorder.native.tsx:288` |
| raised field edge on page | light | `border-strong` #6E6A62 | `bg` #F8F7F4 | 5.02 | ui (3) | pass | `packages/ui/control-look.ts:92`; the 1px edge is the field boundary (SC 1.4.11) |
| raised field edge on page | dark | `border-strong` #8E9288 | `bg` #161714 | 5.67 | ui (3) | pass | `packages/ui/control-look.ts:92`; the 1px edge is the field boundary (SC 1.4.11) |
| raised field edge on sunken | light | `border-strong` #6E6A62 | `surface-sunken` #E8E5DE | 4.28 | ui (3) | pass | `packages/ui/control-look.ts:92` |
| raised field edge on sunken | dark | `border-strong` #8E9288 | `surface-sunken` #0E0F0D | 6.06 | ui (3) | pass | `packages/ui/control-look.ts:92` |
| raised field text | light | `text` #1A1C19 | `surface-raised` #FFFFFF | 17.16 | text (4.5) | pass | `packages/ui/control-look.ts:92` |
| raised field text | dark | `text` #EDEBE5 | `surface-raised` #1F211D | 13.62 | text (4.5) | pass | `packages/ui/control-look.ts:92` |
| raised field placeholder | light | `text-muted` #5C6058 | `surface-raised` #FFFFFF | 6.42 | text (4.5) | pass | `packages/ui/control-look.ts:93` |
| raised field placeholder | dark | `text-muted` #A9ADA3 | `surface-raised` #1F211D | 7.11 | text (4.5) | pass | `packages/ui/control-look.ts:93` |
| raised field label | light | `text` #1A1C19 | `bg` #F8F7F4 | 16.01 | text (4.5) | pass | `packages/ui/control-look.ts:96` |
| raised field label | dark | `text` #EDEBE5 | `bg` #161714 | 15.10 | text (4.5) | pass | `packages/ui/control-look.ts:96` |
| raised field error edge | light | `danger` #AE0000 | `bg` #F8F7F4 | 7.00 | ui (3) | pass | `packages/ui/control-look.ts:94` |
| raised field error edge | dark | `danger` #FC8080 | `bg` #161714 | 7.32 | ui (3) | pass | `packages/ui/control-look.ts:94` |
| raised field focus edge | light | `focus` #617C54 | `bg` #F8F7F4 | 4.34 | ui (3) | pass | `packages/ui/control-look.ts:93` |
| raised field focus edge | dark | `focus` #A9C49A | `bg` #161714 | 9.47 | ui (3) | pass | `packages/ui/control-look.ts:93` |
| paste hint on sunken chip | light | `text-muted` #5C6058 | `surface-sunken` #E8E5DE | 5.11 | text (4.5) | pass | `packages/ui/control-look.ts:101` |
| paste hint on sunken chip | dark | `text-muted` #A9ADA3 | `surface-sunken` #0E0F0D | 8.41 | text (4.5) | pass | `packages/ui/control-look.ts:101` |
| field clear glyph (raised) | light | `text-muted` #5C6058 | `surface-raised` #FFFFFF | 6.42 | ui (3) | pass | `packages/ui/TextField.tsx:127` |
| field clear glyph (raised) | dark | `text-muted` #A9ADA3 | `surface-raised` #1F211D | 7.11 | ui (3) | pass | `packages/ui/TextField.tsx:127` |
| field clear glyph (well) | both | `silver-300` #DFE0E1 | `ink-950` #00041C | 15.36 | ui (3) | pass | `packages/ui/TextField.tsx:127` |
| outline button edge on page | light | `border-strong` #6E6A62 | `bg` #F8F7F4 | 5.02 | ui (3) | pass | `packages/ui/control-look.ts:50`; the 1px edge is the outline button boundary (SC 1.4.11) |
| outline button edge on page | dark | `border-strong` #8E9288 | `bg` #161714 | 5.67 | ui (3) | pass | `packages/ui/control-look.ts:50`; the 1px edge is the outline button boundary (SC 1.4.11) |
| outline button edge on raised | light | `border-strong` #6E6A62 | `surface-raised` #FFFFFF | 5.38 | ui (3) | pass | `packages/ui/control-look.ts:50` |
| outline button edge on raised | dark | `border-strong` #8E9288 | `surface-raised` #1F211D | 5.12 | ui (3) | pass | `packages/ui/control-look.ts:50` |
| outline and ghost label on page | light | `text` #1A1C19 | `bg` #F8F7F4 | 16.01 | text (4.5) | pass | `packages/ui/control-look.ts:50`, `packages/ui/control-look.ts:51` |
| outline and ghost label on page | dark | `text` #EDEBE5 | `bg` #161714 | 15.10 | text (4.5) | pass | `packages/ui/control-look.ts:50`, `packages/ui/control-look.ts:51` |
| outline and ghost label on hover | light | `text` #1A1C19 | `surface-sunken` #E8E5DE | 13.64 | text (4.5) | pass | `packages/ui/control-look.ts:50`, `packages/ui/control-look.ts:51` |
| outline and ghost label on hover | dark | `text` #EDEBE5 | `surface-sunken` #0E0F0D | 16.12 | text (4.5) | pass | `packages/ui/control-look.ts:50`, `packages/ui/control-look.ts:51` |
| cta label on pressed face | light | `on-cta` #F8F7F4 | `cta-pressed` #30332E | 11.96 | text (4.5) | pass | `packages/ui/control-look.ts:49` |
| cta label on pressed face | dark | `on-cta` #161714 | `cta-pressed` #D6D3CA | 12.02 | text (4.5) | pass | `packages/ui/control-look.ts:49` |
| destructive solid label | light | `on-danger` #FFFFFF | `danger` #AE0000 | 7.50 | text (4.5) | pass | `packages/ui/control-look.ts:56` |
| destructive solid label | dark | `on-danger` #00041C | `danger` #FC8080 | 8.26 | text (4.5) | pass | `packages/ui/control-look.ts:56` |
| destructive label on page | light | `danger` #AE0000 | `bg` #F8F7F4 | 7.00 | text (4.5) | pass | `packages/ui/control-look.ts:57`, `packages/ui/control-look.ts:58` |
| destructive label on page | dark | `danger` #FC8080 | `bg` #161714 | 7.32 | text (4.5) | pass | `packages/ui/control-look.ts:57`, `packages/ui/control-look.ts:58` |
| destructive label on hover | light | `danger` #AE0000 | `surface-sunken` #E8E5DE | 5.96 | text (4.5) | pass | `packages/ui/control-look.ts:57`, `packages/ui/control-look.ts:58` |
| destructive label on hover | dark | `danger` #FC8080 | `surface-sunken` #0E0F0D | 7.81 | text (4.5) | pass | `packages/ui/control-look.ts:57`, `packages/ui/control-look.ts:58` |
| disabled button label | light | `text-muted` #5C6058 | `surface-sunken` #E8E5DE | 5.11 | disabled (0) | exempt | `packages/ui/control-look.ts:67`; inactive control: aria-disabled, no press handler; measured on the sunken face, the darker of its two grounds |
| disabled button label | dark | `text-muted` #A9ADA3 | `surface-sunken` #0E0F0D | 8.41 | disabled (0) | exempt | `packages/ui/control-look.ts:67`; inactive control: aria-disabled, no press handler; measured on the sunken face, the darker of its two grounds |
| apple sign-in label | light | `bg` #F8F7F4 | `text` #1A1C19 | 16.01 | text (4.5) | pass | `packages/ui/AuthProviderButton.tsx:34` |
| apple sign-in label | dark | `bg` #161714 | `text` #EDEBE5 | 15.10 | text (4.5) | pass | `packages/ui/AuthProviderButton.tsx:34` |
| link text on page | light | `text` #1A1C19 | `bg` #F8F7F4 | 16.01 | text (4.5) | pass | `packages/ui/control-look.ts:83`, `packages/ui/LinkButton.tsx:76` |
| link text on page | dark | `text` #EDEBE5 | `bg` #161714 | 15.10 | text (4.5) | pass | `packages/ui/control-look.ts:83`, `packages/ui/LinkButton.tsx:76` |
| link underline on page | light | `border-strong` #6E6A62 | `bg` #F8F7F4 | 5.02 | ui (3) | pass | `packages/ui/control-look.ts:83`; the underline is what marks the link; its colour is held to 3:1 like a control edge |
| link underline on page | dark | `border-strong` #8E9288 | `bg` #161714 | 5.67 | ui (3) | pass | `packages/ui/control-look.ts:83`; the underline is what marks the link; its colour is held to 3:1 like a control edge |
| chosen option edge | light | `accent` #4F6A43 | `surface-raised` #FFFFFF | 6.04 | ui (3) | pass | `packages/ui/OptionPicker.tsx:105` |
| chosen option edge | dark | `accent` #A9C49A | `surface-raised` #1F211D | 8.54 | ui (3) | pass | `packages/ui/OptionPicker.tsx:105` |
| chosen option check | light | `accent` #4F6A43 | `surface-raised` #FFFFFF | 6.04 | ui (3) | pass | `packages/ui/OptionPicker.tsx:158` |
| chosen option check | dark | `accent` #A9C49A | `surface-raised` #1F211D | 8.54 | ui (3) | pass | `packages/ui/OptionPicker.tsx:158` |
| selected day label | light | `on-accent` #F8F7F4 | `accent` #4F6A43 | 5.64 | text (4.5) | pass | `packages/ui/CalendarMonthGrid.tsx:17`, `packages/ui/YearGrid.tsx:46` |
| selected day label | dark | `on-accent` #161714 | `accent` #A9C49A | 9.47 | text (4.5) | pass | `packages/ui/CalendarMonthGrid.tsx:17`, `packages/ui/YearGrid.tsx:46` |
| today ring | light | `border-strong` #6E6A62 | `surface-raised` #FFFFFF | 5.38 | ui (3) | pass | `packages/ui/CalendarMonthGrid.tsx:18`, `packages/ui/YearGrid.tsx:47` |
| today ring | dark | `border-strong` #8E9288 | `surface-raised` #1F211D | 5.12 | ui (3) | pass | `packages/ui/CalendarMonthGrid.tsx:18`, `packages/ui/YearGrid.tsx:47` |
| destructive menu item | light | `danger` #AE0000 | `surface-raised` #FFFFFF | 7.50 | text (4.5) | pass | `packages/ui/Menu.web.tsx:50` |
| destructive menu item | dark | `danger` #FC8080 | `surface-raised` #1F211D | 6.60 | text (4.5) | pass | `packages/ui/Menu.web.tsx:50` |
| menu title | light | `text-muted` #5C6058 | `surface-raised` #FFFFFF | 6.42 | text (4.5) | pass | `packages/ui/Menu.web.tsx:21` |
| menu title | dark | `text-muted` #A9ADA3 | `surface-raised` #1F211D | 7.11 | text (4.5) | pass | `packages/ui/Menu.web.tsx:21` |
| checked mark on accent | light | `on-accent` #F8F7F4 | `accent` #4F6A43 | 5.64 | ui (3) | pass | `packages/ui/Checkbox.web.tsx:25`, `packages/ui/Switch.web.tsx:21`, `packages/ui/select-look.ts:75` |
| checked mark on accent | dark | `on-accent` #161714 | `accent` #A9C49A | 9.47 | ui (3) | pass | `packages/ui/Checkbox.web.tsx:25`, `packages/ui/Switch.web.tsx:21`, `packages/ui/select-look.ts:75` |
| switch off thumb on track | light | `text-muted` #5C6058 | `surface-sunken` #E8E5DE | 5.11 | ui (3) | pass | `packages/ui/Switch.web.tsx:22` |
| switch off thumb on track | dark | `text-muted` #A9ADA3 | `surface-sunken` #0E0F0D | 8.41 | ui (3) | pass | `packages/ui/Switch.web.tsx:22` |
| switch off track edge on page | light | `border-strong` #6E6A62 | `bg` #F8F7F4 | 5.02 | ui (3) | pass | `packages/ui/Switch.web.tsx:22` |
| switch off track edge on page | dark | `border-strong` #8E9288 | `bg` #161714 | 5.67 | ui (3) | pass | `packages/ui/Switch.web.tsx:22` |
| switch on track on page | light | `accent` #4F6A43 | `bg` #F8F7F4 | 5.64 | ui (3) | pass | `packages/ui/Switch.web.tsx:21` |
| switch on track on page | dark | `accent` #A9C49A | `bg` #161714 | 9.47 | ui (3) | pass | `packages/ui/Switch.web.tsx:21` |
| system sheet title | light | `text` #1A1C19 | `surface-raised` #FFFFFF | 17.16 | text (4.5) | pass | `packages/ui/BottomSheet.tsx:49` |
| system sheet title | dark | `text` #EDEBE5 | `surface-raised` #1F211D | 13.62 | text (4.5) | pass | `packages/ui/BottomSheet.tsx:49` |
| system sheet close edge | light | `border-strong` #6E6A62 | `surface-raised` #FFFFFF | 5.38 | ui (3) | pass | `packages/ui/BottomSheet.tsx:50` |
| system sheet close edge | dark | `border-strong` #8E9288 | `surface-raised` #1F211D | 5.12 | ui (3) | pass | `packages/ui/BottomSheet.tsx:50` |
| system sheet close glyph | light | `text` #1A1C19 | `surface-raised` #FFFFFF | 17.16 | ui (3) | pass | `packages/ui/BottomSheet.tsx:51` |
| system sheet close glyph | dark | `text` #EDEBE5 | `surface-raised` #1F211D | 13.62 | ui (3) | pass | `packages/ui/BottomSheet.tsx:51` |
| cta button label | light | `on-cta` #F8F7F4 | `cta` #1A1C19 | 16.01 | text (4.5) | pass | `packages/ui/control-look.ts:49`, `packages/ui/Button.tsx:113` |
| cta button label | dark | `on-cta` #161714 | `cta` #EDEBE5 | 15.10 | text (4.5) | pass | `packages/ui/control-look.ts:49`, `packages/ui/Button.tsx:113` |
| cta keyline on light page | both | `orange-950` #3C1E00 | `stone-50` #F3F4F4 | 13.83 | ui (3) | pass | `packages/ui/neon/frame-colors.ts:10`; the face (orange-500) is 2.38:1 on stone-50, so the night keyline is the boundary in light |
| cta face on night page | both | `orange-500` #FC7C00 | `ink-950` #00041C | 7.76 | ui (3) | pass | `packages/ui/neon/frame-colors.ts:10`; after dark the face itself is the boundary; its orange-950 keyline is not |
| neutral badge label | light | `text-secondary` #3D413A | `surface-sunken` #E8E5DE | 8.28 | text (4.5) | pass | `packages/ui/Badge.tsx:35` |
| neutral badge label | dark | `text-secondary` #CBCDC4 | `surface-sunken` #0E0F0D | 11.96 | text (4.5) | pass | `packages/ui/Badge.tsx:35` |
| neutral badge edge | light | `border` #DCD8CF | `bg` #F8F7F4 | 1.33 | decorative (0) | exempt | `packages/ui/Badge.tsx:35`; status chip, not a control; its text identifies it |
| neutral badge edge | dark | `border` #343730 | `bg` #161714 | 1.49 | decorative (0) | exempt | `packages/ui/Badge.tsx:35`; status chip, not a control; its text identifies it |
| title on night | both | `ink-50` #F8F8F8 | `ink-950` #00041C | 19.12 | text (4.5) | pass | `packages/ui/Card.tsx:48`, `packages/ui/cards/neon-field.ts:15`, `packages/ui/ToastCard.tsx:37` |
| white on night | both | `white` #FFFFFF | `ink-950` #00041C | 20.31 | text (4.5) | pass | `packages/ui/charts/StatCard.tsx:54` |
| table cell on stripe | both | `silver-100` #F6F6F6 | `ink-900` #14182E | 16.20 | text (4.5) | pass | `packages/ui/data-table-core.tsx:77`, `packages/ui/data-table-core.tsx:73` |
| nav link on night | both | `silver-200` #ECECED | `ink-950` #00041C | 17.20 | text (4.5) | pass | `packages/ui/dropdown.ts:16`, `packages/ui/select-look.ts:100` |
| nav link on hover | both | `silver-200` #ECECED | `ink-800` #25293D | 12.16 | text (4.5) | pass | `packages/ui/dropdown.ts:14`, `packages/ui/select-look.ts:101` |
| body on night | both | `silver-300` #DFE0E1 | `ink-950` #00041C | 15.36 | text (4.5) | pass | `packages/ui/Card.tsx:48`, `packages/ui/dialog-card.tsx:37`, `packages/ui/TabBar.web.tsx:37` |
| table head on ink-900 | both | `silver-300` #DFE0E1 | `ink-900` #14182E | 13.24 | text (4.5) | pass | `packages/ui/data-table-core.tsx:74`, `packages/ui/data-table-core.tsx:75` |
| caption on night | both | `silver-400` #CED0D1 | `ink-950` #00041C | 13.12 | text (4.5) | pass | `packages/ui/data-table-core.tsx:79`, `packages/ui/charts/StatCard.tsx:57` |
| pager text on ink-900 | both | `silver-400` #CED0D1 | `ink-900` #14182E | 11.31 | text (4.5) | pass | `packages/ui/data-table-core.tsx:82` |
| axis tick on night | both | `silver-500` #BEC0C2 | `ink-950` #00041C | 11.13 | text (4.5) | pass | `packages/ui/charts/NeonBarChart.tsx:64`, `packages/ui/charts/NeonLineChart.tsx:78` |
| placeholder on field well | both | `silver-500` #BEC0C2 | `ink-950` #00041C | 11.13 | text (4.5) | pass | `packages/ui/cards/neon-field.ts:16` |
| orange tone text on night | both | `orange-400` #FD9D40 | `ink-950` #00041C | 9.74 | text (4.5) | pass | `packages/ui/preset/tones.ts:123` |
| royal tone text on night | both | `royal-300` #80ACFC | `ink-950` #00041C | 8.92 | text (4.5) | pass | `packages/ui/preset/tones.ts:131` |
| carolina tone text on night | both | `carolina-400` #78BEF4 | `ink-950` #00041C | 10.12 | text (4.5) | pass | `packages/ui/preset/tones.ts:138` |
| leaf tone text on night | both | `leaf-400` #6FC26B | `ink-950` #00041C | 9.29 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/charts/StatCard.tsx:72` |
| apple tone text on night | both | `apple-400` #FA4040 | `ink-950` #00041C | 5.68 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/audio/PlayerShell.tsx:34` |
| brick tone text on night | both | `orange-300` #FEBE80 | `ink-950` #00041C | 12.47 | text (4.5) | pass | `packages/ui/preset/tones.ts:160` |
| sort glyph carolina-300 | both | `carolina-300` #A5D4F8 | `ink-900` #14182E | 11.15 | ui (3) | pass | `packages/ui/data-table-core.tsx:110` |
| sort glyph leaf-300 | both | `leaf-300` #9FD79D | `ink-900` #14182E | 10.57 | ui (3) | pass | `packages/ui/data-table-core.tsx:111` |
| sort glyph apple-300 | both | `apple-300` #FC8080 | `ink-900` #14182E | 7.12 | ui (3) | pass | `packages/ui/data-table-core.tsx:113` |
| card themed heading on night face | both | `ink-50` #F8F8F8 | `ink-950` #00041C | 19.12 | text (4.5) | pass | `packages/theme/theme.css:328`; text-text inside a cornerCut or beam Card resolves to ink-50 on the face |
| card themed muted on night face | both | `silver-500` #BEC0C2 | `ink-950` #00041C | 11.13 | text (4.5) | pass | `packages/theme/theme.css:329`, `packages/theme/theme.css:330`; text-muted and text-secondary inside the Card face resolve to silver-500 |
| card themed primary on night face | both | `orange-500` #FC7C00 | `ink-950` #00041C | 7.76 | text (4.5) | pass | `packages/theme/theme.css:332` |
| card themed accent on night face | both | `carolina-500` #4BA8F0 | `ink-950` #00041C | 7.89 | text (4.5) | pass | `packages/theme/theme.css:338`, `packages/theme/theme.css:349`; accent and info share carolina-500 on the face |
| card themed success on night face | both | `leaf-500` #3FAE3A | `ink-950` #00041C | 7.09 | text (4.5) | pass | `packages/theme/theme.css:345` |
| card themed danger on night face | both | `apple-400` #FA4040 | `ink-950` #00041C | 5.68 | text (4.5) | pass | `packages/theme/theme.css:347` |
| card themed text on orange notch | both | `ink-950` #00041C | `orange-500` #FC7C00 | 7.76 | text (4.5) | pass | `packages/ui/Card.tsx:34` |
| card themed text on carolina notch | both | `ink-950` #00041C | `carolina-500` #4BA8F0 | 7.89 | text (4.5) | pass | `packages/ui/Card.tsx:34` |
| card themed text on leaf notch | both | `ink-950` #00041C | `leaf-500` #3FAE3A | 7.09 | text (4.5) | pass | `packages/ui/Card.tsx:34` |
| card themed text on apple notch | both | `ink-950` #00041C | `apple-500` #F80000 | 4.83 | text (4.5) | pass | `packages/ui/Card.tsx:34` |
| card themed text on white notch | both | `ink-950` #00041C | `ink-50` #F8F8F8 | 19.12 | text (4.5) | pass | `packages/ui/Card.tsx:34` |
| card themed text on royal notch | both | `white` #FFFFFF | `royal-500` #0058F8 | 5.60 | text (4.5) | pass | `packages/ui/Card.tsx:36` |
| card themed text on brick notch | both | `white` #FFFFFF | `orange-800` #884300 | 7.37 | text (4.5) | pass | `packages/ui/Card.tsx:36` |
| home headline on ink panel | both | `orange-500` #FC7C00 | `ink-800` #25293D | 5.48 | large-text (3) | pass | `packages/ui/neon/SolidPanel.tsx:42`; Heading display-sm (30px web, 26px native at rem 14) on the SolidPanel tone="ink" face, which is night in both themes |
| orange eyebrow on glass card | both | `orange-500` #FC7C00 | `stone-50 + ink-950/85` #24283C | 5.55 | text (4.5) | pass | `packages/ui/future/GridCard.tsx:29`, `packages/ui/future/CircuitButton.tsx:49`; measured over a light page, the worst case for the 85% night glass |
| carolina eyebrow on glass card | both | `carolina-500` #4BA8F0 | `stone-50 + ink-950/85` #24283C | 5.64 | text (4.5) | pass | `packages/ui/future/GridCard.tsx:30`, `packages/ui/future/CircuitButton.tsx:50`; measured over a light page, the worst case for the 85% night glass |
| night on orange face | both | `ink-950` #00041C | `orange-500` #FC7C00 | 7.76 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/dropdown.ts:19`, `packages/ui/select-look.ts:114` |
| white on royal face | both | `white` #FFFFFF | `royal-500` #0058F8 | 5.60 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/dropdown.ts:25`, `packages/ui/data-table-core.tsx:109`, `packages/ui/select-look.ts:115` |
| banner white on royal face | both | `ink-50` #F8F8F8 | `royal-500` #0058F8 | 5.27 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/future/CircuitButton.tsx:48` |
| night on carolina face | both | `ink-950` #00041C | `carolina-500` #4BA8F0 | 7.89 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/future/CircuitButton.tsx:47`, `packages/ui/select-look.ts:116` |
| night on leaf face | both | `ink-950` #00041C | `leaf-500` #3FAE3A | 7.09 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/select-look.ts:117` |
| night on apple face | both | `ink-950` #00041C | `apple-500` #F80000 | 4.83 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/Badge.tsx:154`, `packages/ui/dropdown.ts:28`, `packages/ui/select-look.ts:118` |
| white on brick face | both | `white` #FFFFFF | `orange-800` #884300 | 7.37 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/dropdown.ts:30`, `packages/ui/select-look.ts:119` |
| banner white on brick face | both | `ink-50` #F8F8F8 | `orange-800` #884300 | 6.94 | text (4.5) | pass | `packages/ui/preset/tones.ts:160` |
| night on white face | both | `ink-950` #00041C | `ink-50` #F8F8F8 | 19.12 | text (4.5) | pass | `packages/ui/preset/tones.ts:167`, `packages/ui/Badge.tsx:154` |
| selected event: white on gold-700 | both | `white` #FFFFFF | `gold-700` #A35100 | 5.62 | text (4.5) | pass | token contract |
| selected event: white on forest-700 | both | `white` #FFFFFF | `forest-700` #2C7A29 | 5.35 | text (4.5) | pass | token contract |
| selected event: white on sky-700 | both | `white` #FFFFFF | `sky-700` #3577B0 | 4.75 | text (4.5) | pass | token contract |
| selected event: white on rose-700 | both | `white` #FFFFFF | `rose-700` #AE0000 | 7.50 | text (4.5) | pass | token contract |
| orange field edge | both | `orange-500` #FC7C00 | `ink-950` #00041C | 7.76 | ui (3) | pass | `packages/ui/preset/tones.ts:124`, `packages/ui/cards/neon-field.ts:38` |
| royal field edge | both | `royal-500` #0058F8 | `ink-950` #00041C | 3.63 | ui (3) | pass | `packages/ui/preset/tones.ts:132`, `packages/ui/cards/neon-field.ts:38` |
| carolina field edge | both | `carolina-500` #4BA8F0 | `ink-950` #00041C | 7.89 | ui (3) | pass | `packages/ui/preset/tones.ts:139`, `packages/ui/cards/neon-field.ts:38` |
| leaf field edge | both | `leaf-500` #3FAE3A | `ink-950` #00041C | 7.09 | ui (3) | pass | `packages/ui/preset/tones.ts:146`, `packages/ui/cards/neon-field.ts:38` |
| apple field edge | both | `apple-500` #F80000 | `ink-950` #00041C | 4.83 | ui (3) | pass | `packages/ui/preset/tones.ts:154`, `packages/ui/cards/neon-field.ts:38` |
| brick field edge | both | `orange-700` #A35100 | `ink-950` #00041C | 3.61 | ui (3) | pass | `packages/ui/preset/tones.ts:161`, `packages/ui/control-look.ts:150` |
| switch off: track edge | both | `silver-600` #A3A6AB | `ink-950` #00041C | 8.32 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:26` |
| switch off: thumb on track | both | `silver-400` #CED0D1 | `ink-900` #14182E | 11.31 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:26` |
| switch on: thumb keyline on orange-500 | both | `ink-950` #00041C | `orange-500` #FC7C00 | 7.76 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:25`, `packages/ui/cards/NeonSwitch.tsx:31` |
| switch on: thumb keyline on carolina-500 | both | `ink-950` #00041C | `carolina-500` #4BA8F0 | 7.89 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:25`, `packages/ui/cards/NeonSwitch.tsx:31` |
| switch on: thumb keyline on leaf-500 | both | `ink-950` #00041C | `leaf-500` #3FAE3A | 7.09 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:25`, `packages/ui/cards/NeonSwitch.tsx:31` |
| switch on: thumb keyline on apple-500 | both | `ink-950` #00041C | `apple-500` #F80000 | 4.83 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:25`, `packages/ui/cards/NeonSwitch.tsx:31` |
| switch on: thumb fill on royal-500 | both | `ink-50` #F8F8F8 | `royal-500` #0058F8 | 5.27 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:25`, `packages/ui/cards/NeonSwitch.tsx:31` |
| switch on: thumb fill on orange-800 | both | `ink-50` #F8F8F8 | `orange-800` #884300 | 6.94 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:25`, `packages/ui/cards/NeonSwitch.tsx:31` |
| checkbox off: box edge | both | `silver-500` #BEC0C2 | `ink-950` #00041C | 11.13 | ui (3) | pass | `packages/ui/cards/NeonCheckbox.tsx:24` |
| slider thumb on track | both | `ink-50` #F8F8F8 | `ink-950` #00041C | 19.12 | ui (3) | pass | `packages/ui/Slider.web.tsx:57`, `packages/ui/Slider.web.tsx:63` |
| chart series: orange | both | `orange-500` #FC7C00 | `ink-950` #00041C | 7.76 | ui (3) | pass | `packages/ui/preset/series.ts:21`, `packages/ui/charts/NeonLineChart.tsx:128` |
| chart series: royal | both | `royal-500` #0058F8 | `ink-950` #00041C | 3.63 | ui (3) | pass | `packages/ui/preset/series.ts:20`, `packages/ui/charts/NeonLineChart.tsx:128` |
| chart series: carolina | both | `carolina-500` #4BA8F0 | `ink-950` #00041C | 7.89 | ui (3) | pass | `packages/ui/preset/series.ts:20`, `packages/ui/charts/NeonLineChart.tsx:128` |
| chart series: leaf | both | `leaf-500` #3FAE3A | `ink-950` #00041C | 7.09 | ui (3) | pass | `packages/ui/preset/series.ts:21`, `packages/ui/charts/NeonLineChart.tsx:128` |
| chart series: apple | both | `apple-500` #F80000 | `ink-950` #00041C | 4.83 | ui (3) | pass | `packages/ui/preset/series.ts:21`, `packages/ui/charts/NeonLineChart.tsx:128` |
| chart series: brick | both | `orange-700` #A35100 | `ink-950` #00041C | 3.61 | ui (3) | pass | `packages/ui/preset/series.ts:10`, `packages/ui/preset/series.ts:22` |
| chart keyline: royal under orange | both | `royal-500` #0058F8 | `orange-500` #FC7C00 | 2.14 | decorative (0) | exempt | `packages/ui/preset/series.ts:75`, `packages/ui/charts/NeonLineChart.tsx:129`; the wordmark keyline under a stroke; the stroke against night carries the data |
| night facade border | both | `ink-800` #25293D | `ink-950` #00041C | 1.41 | decorative (0) | exempt | `packages/ui/data-table-core.tsx:71`, `packages/ui/SegmentedControl.web.tsx:46`, `packages/ui/charts/StoryPanel.tsx:8`; container keylines; the selected segment face and cell text identify content |
| night control keyline | both | `ink-700` #3C3F51 | `ink-950` #00041C | 1.96 | decorative (0) | exempt | `packages/ui/data-table-core.tsx:83`, `packages/ui/cards/neon-field.ts:26`; frame around a control whose glyph or label (white / silver-100 / silver-300) identifies it |
| outline knock-out | light | `surface` #F8F7F4 | `surface` #F8F7F4 | 1.00 | decorative (0) | exempt | `packages/ui/text-effects/OutlineText.tsx:63`; fills the glyph face with the surface; the outline stroke carries the text |
| outline knock-out | dark | `surface` #161714 | `surface` #161714 | 1.00 | decorative (0) | exempt | `packages/ui/text-effects/OutlineText.tsx:63`; fills the glyph face with the surface; the outline stroke carries the text |
| light page: mono-black on stone-50 | both | `mono-black` #000000 | `stone-50` #F3F4F4 | 19.06 | text (4.5) | pass | token contract |
| light page: mono-black on stone-100 | both | `mono-black` #000000 | `stone-100` #EBECED | 17.75 | text (4.5) | pass | token contract |
| light page: mono-black on white | both | `mono-black` #000000 | `white` #FFFFFF | 21.00 | text (4.5) | pass | token contract |
| light page: muted stone-600 on stone-50 | both | `stone-600` #61656A | `stone-50` #F3F4F4 | 5.33 | text (4.5) | pass | token contract |
| light page: muted stone-600 on stone-100 | both | `stone-600` #61656A | `stone-100` #EBECED | 4.96 | text (4.5) | pass | token contract |
| light page: muted stone-600 on white | both | `stone-600` #61656A | `white` #FFFFFF | 5.87 | text (4.5) | pass | token contract |
| light page: secondary stone-700 on stone-50 | both | `stone-700` #484C51 | `stone-50` #F3F4F4 | 7.85 | text (4.5) | pass | token contract |
| light page: secondary stone-700 on stone-100 | both | `stone-700` #484C51 | `stone-100` #EBECED | 7.31 | text (4.5) | pass | token contract |
| light page: large/ui grey stone-500 on page | both | `stone-500` #7C8085 | `stone-50` #F3F4F4 | 3.61 | large-text (3) | pass | token contract; never body text; large text and marks only |
| light page: CTA label | both | `mono-black` #000000 | `orange-500` #FC7C00 | 8.02 | text (4.5) | pass | token contract |
| light page: CTA pressed label | both | `mono-black` #000000 | `orange-400` #FD9D40 | 10.07 | text (4.5) | pass | token contract |
| light page: link/focus royal-500 on stone-50 | both | `royal-500` #0058F8 | `stone-50` #F3F4F4 | 5.08 | text (4.5) | pass | token contract |
| light page: danger apple-600 on stone-50 | both | `apple-600` #D50000 | `stone-50` #F3F4F4 | 4.98 | text (4.5) | pass | token contract |
| light page: success leaf-700 on stone-50 | both | `leaf-700` #2C7A29 | `stone-50` #F3F4F4 | 4.86 | text (4.5) | pass | token contract |
| light page: info carolina-800 on stone-50 | both | `carolina-800` #295D8E | `stone-50` #F3F4F4 | 6.25 | text (4.5) | pass | token contract |
| light page: link/focus royal-500 on stone-100 | both | `royal-500` #0058F8 | `stone-100` #EBECED | 4.73 | text (4.5) | pass | token contract |
| light page: danger apple-600 on stone-100 | both | `apple-600` #D50000 | `stone-100` #EBECED | 4.64 | text (4.5) | pass | token contract |
| light page: success leaf-700 on stone-100 | both | `leaf-700` #2C7A29 | `stone-100` #EBECED | 4.53 | text (4.5) | pass | token contract |
| light page: info carolina-800 on stone-100 | both | `carolina-800` #295D8E | `stone-100` #EBECED | 5.82 | text (4.5) | pass | token contract |
| light page: hairline stone-200 on page | both | `stone-200` #D2D4D6 | `stone-50` #F3F4F4 | 1.35 | decorative (0) | exempt | `packages/theme/tokens.ts:75`; stone-200 hairline on the kit stories (docs/DESIGN_SYSTEM.md stone); ATELIER borders use the `border` role |
| light page: keyline stone-400 on page | both | `stone-400` #9A9EA2 | `stone-50` #F3F4F4 | 2.45 | decorative (0) | exempt | `packages/theme/tokens.ts:75`; decorative keylines (docs/DESIGN_SYSTEM.md stone-400); no information |
| scene plate headline | both | `orange-500` #FC7C00 | `ink-800` #25293D | 5.48 | large-text (3) | pass | token contract; display-sm heading and the display-xl 404 on the plate |
| scene plate title | both | `ink-50` #F8F8F8 | `ink-800` #25293D | 13.51 | large-text (3) | pass | token contract |
| scene plate body | both | `silver-200` #ECECED | `ink-800` #25293D | 12.16 | text (4.5) | pass | token contract |
| scene plate line | both | `silver-300` #DFE0E1 | `ink-800` #25293D | 10.86 | text (4.5) | pass | token contract |
| scene plate tab label | both | `silver-200` #ECECED | `ink-900` #14182E | 14.82 | text (4.5) | pass | token contract |
| scene plate tab edge | both | `ink-400` #90929C | `ink-800` #25293D | 4.63 | ui (3) | pass | token contract |
| scene plate selected tab label | both | `ink-950` #00041C | `orange-500` #FC7C00 | 7.76 | text (4.5) | pass | token contract |
| scene plate selected tab face | both | `orange-500` #FC7C00 | `ink-800` #25293D | 5.48 | ui (3) | pass | token contract |
| console: mono band headline | both | `mono-white` #FFFFFF | `mono-black` #000000 | 21.00 | text (4.5) | pass | token contract |
| console: mono band detail | both | `mono-white/85` #D9D9D9 | `mono-black` #000000 | 14.84 | text (4.5) | pass | token contract |
| disabled label | both | `ink-400` #90929C | `ink-950` #00041C | 6.55 | disabled (0) | exempt | `packages/ui/neon/CutButton.tsx:42`, `packages/ui/IconButton.tsx:22`, `packages/ui/neon/NeonChevron.tsx:55`, `packages/ui/audio/PlayerShell.tsx:123`; inactive control |
| disabled slider icon | both | `ink-700` #3C3F51 | `ink-950` #00041C | 1.96 | disabled (0) | exempt | `packages/ui/cards/CardSlider.shared.tsx:159`; inactive control |

<!-- contrast:usage:end -->

### Token contract

<!-- contrast:contract:start -->

| Pair | Mode | Foreground | Background | Ratio | Role (min) | Result | Where used |
|---|---|---|---|---:|---|---|---|
| contract:text/bg | light | `text` #1A1C19 | `bg` #F8F7F4 | 16.01 | text (4.5) | pass | token contract |
| contract:text/bg | dark | `text` #EDEBE5 | `bg` #161714 | 15.10 | text (4.5) | pass | token contract |
| contract:text/surface | light | `text` #1A1C19 | `surface` #F8F7F4 | 16.01 | text (4.5) | pass | token contract |
| contract:text/surface | dark | `text` #EDEBE5 | `surface` #161714 | 15.10 | text (4.5) | pass | token contract |
| contract:text/surface-raised | light | `text` #1A1C19 | `surface-raised` #FFFFFF | 17.16 | text (4.5) | pass | token contract |
| contract:text/surface-raised | dark | `text` #EDEBE5 | `surface-raised` #1F211D | 13.62 | text (4.5) | pass | token contract |
| contract:text/surface-sunken | light | `text` #1A1C19 | `surface-sunken` #E8E5DE | 13.64 | text (4.5) | pass | token contract |
| contract:text/surface-sunken | dark | `text` #EDEBE5 | `surface-sunken` #0E0F0D | 16.12 | text (4.5) | pass | token contract |
| contract:text-muted/bg | light | `text-muted` #5C6058 | `bg` #F8F7F4 | 6.00 | text (4.5) | pass | token contract |
| contract:text-muted/bg | dark | `text-muted` #A9ADA3 | `bg` #161714 | 7.88 | text (4.5) | pass | token contract |
| contract:text-muted/surface | light | `text-muted` #5C6058 | `surface` #F8F7F4 | 6.00 | text (4.5) | pass | token contract |
| contract:text-muted/surface | dark | `text-muted` #A9ADA3 | `surface` #161714 | 7.88 | text (4.5) | pass | token contract |
| contract:text-muted/surface-raised | light | `text-muted` #5C6058 | `surface-raised` #FFFFFF | 6.42 | text (4.5) | pass | token contract |
| contract:text-muted/surface-raised | dark | `text-muted` #A9ADA3 | `surface-raised` #1F211D | 7.11 | text (4.5) | pass | token contract |
| contract:text-muted/surface-sunken | light | `text-muted` #5C6058 | `surface-sunken` #E8E5DE | 5.11 | text (4.5) | pass | token contract |
| contract:text-muted/surface-sunken | dark | `text-muted` #A9ADA3 | `surface-sunken` #0E0F0D | 8.41 | text (4.5) | pass | token contract |
| contract:text-secondary/bg | light | `text-secondary` #3D413A | `bg` #F8F7F4 | 9.72 | text (4.5) | pass | token contract |
| contract:text-secondary/bg | dark | `text-secondary` #CBCDC4 | `bg` #161714 | 11.20 | text (4.5) | pass | token contract |
| contract:text-secondary/surface | light | `text-secondary` #3D413A | `surface` #F8F7F4 | 9.72 | text (4.5) | pass | token contract |
| contract:text-secondary/surface | dark | `text-secondary` #CBCDC4 | `surface` #161714 | 11.20 | text (4.5) | pass | token contract |
| contract:text-secondary/surface-raised | light | `text-secondary` #3D413A | `surface-raised` #FFFFFF | 10.42 | text (4.5) | pass | token contract |
| contract:text-secondary/surface-raised | dark | `text-secondary` #CBCDC4 | `surface-raised` #1F211D | 10.10 | text (4.5) | pass | token contract |
| contract:text-secondary/surface-sunken | light | `text-secondary` #3D413A | `surface-sunken` #E8E5DE | 8.28 | text (4.5) | pass | token contract |
| contract:text-secondary/surface-sunken | dark | `text-secondary` #CBCDC4 | `surface-sunken` #0E0F0D | 11.96 | text (4.5) | pass | token contract |
| contract:primary/bg | light | `primary` #1A1C19 | `bg` #F8F7F4 | 16.01 | text (4.5) | pass | token contract |
| contract:primary/bg | dark | `primary` #EDEBE5 | `bg` #161714 | 15.10 | text (4.5) | pass | token contract |
| contract:primary/surface | light | `primary` #1A1C19 | `surface` #F8F7F4 | 16.01 | text (4.5) | pass | token contract |
| contract:primary/surface | dark | `primary` #EDEBE5 | `surface` #161714 | 15.10 | text (4.5) | pass | token contract |
| contract:primary/surface-raised | light | `primary` #1A1C19 | `surface-raised` #FFFFFF | 17.16 | text (4.5) | pass | token contract |
| contract:primary/surface-raised | dark | `primary` #EDEBE5 | `surface-raised` #1F211D | 13.62 | text (4.5) | pass | token contract |
| contract:primary/surface-sunken | light | `primary` #1A1C19 | `surface-sunken` #E8E5DE | 13.64 | text (4.5) | pass | token contract |
| contract:primary/surface-sunken | dark | `primary` #EDEBE5 | `surface-sunken` #0E0F0D | 16.12 | text (4.5) | pass | token contract |
| contract:accent/bg | light | `accent` #4F6A43 | `bg` #F8F7F4 | 5.64 | text (4.5) | pass | token contract |
| contract:accent/bg | dark | `accent` #A9C49A | `bg` #161714 | 9.47 | text (4.5) | pass | token contract |
| contract:accent/surface | light | `accent` #4F6A43 | `surface` #F8F7F4 | 5.64 | text (4.5) | pass | token contract |
| contract:accent/surface | dark | `accent` #A9C49A | `surface` #161714 | 9.47 | text (4.5) | pass | token contract |
| contract:accent/surface-raised | light | `accent` #4F6A43 | `surface-raised` #FFFFFF | 6.04 | text (4.5) | pass | token contract |
| contract:accent/surface-raised | dark | `accent` #A9C49A | `surface-raised` #1F211D | 8.54 | text (4.5) | pass | token contract |
| contract:accent/surface-sunken | light | `accent` #4F6A43 | `surface-sunken` #E8E5DE | 4.80 | text (4.5) | pass | token contract |
| contract:accent/surface-sunken | dark | `accent` #A9C49A | `surface-sunken` #0E0F0D | 10.11 | text (4.5) | pass | token contract |
| contract:success/bg | light | `success` #225E1F | `bg` #F8F7F4 | 7.29 | text (4.5) | pass | token contract |
| contract:success/bg | dark | `success` #3FAE3A | `bg` #161714 | 6.28 | text (4.5) | pass | token contract |
| contract:success/surface | light | `success` #225E1F | `surface` #F8F7F4 | 7.29 | text (4.5) | pass | token contract |
| contract:success/surface | dark | `success` #3FAE3A | `surface` #161714 | 6.28 | text (4.5) | pass | token contract |
| contract:success/surface-raised | light | `success` #225E1F | `surface-raised` #FFFFFF | 7.81 | text (4.5) | pass | token contract |
| contract:success/surface-raised | dark | `success` #3FAE3A | `surface-raised` #1F211D | 5.66 | text (4.5) | pass | token contract |
| contract:success/surface-sunken | light | `success` #225E1F | `surface-sunken` #E8E5DE | 6.21 | text (4.5) | pass | token contract |
| contract:success/surface-sunken | dark | `success` #3FAE3A | `surface-sunken` #0E0F0D | 6.70 | text (4.5) | pass | token contract |
| contract:danger/bg | light | `danger` #AE0000 | `bg` #F8F7F4 | 7.00 | text (4.5) | pass | token contract |
| contract:danger/bg | dark | `danger` #FC8080 | `bg` #161714 | 7.32 | text (4.5) | pass | token contract |
| contract:danger/surface | light | `danger` #AE0000 | `surface` #F8F7F4 | 7.00 | text (4.5) | pass | token contract |
| contract:danger/surface | dark | `danger` #FC8080 | `surface` #161714 | 7.32 | text (4.5) | pass | token contract |
| contract:danger/surface-raised | light | `danger` #AE0000 | `surface-raised` #FFFFFF | 7.50 | text (4.5) | pass | token contract |
| contract:danger/surface-raised | dark | `danger` #FC8080 | `surface-raised` #1F211D | 6.60 | text (4.5) | pass | token contract |
| contract:danger/surface-sunken | light | `danger` #AE0000 | `surface-sunken` #E8E5DE | 5.96 | text (4.5) | pass | token contract |
| contract:danger/surface-sunken | dark | `danger` #FC8080 | `surface-sunken` #0E0F0D | 7.81 | text (4.5) | pass | token contract |
| contract:info/bg | light | `info` #295D8E | `bg` #F8F7F4 | 6.43 | text (4.5) | pass | token contract |
| contract:info/bg | dark | `info` #4BA8F0 | `bg` #161714 | 6.99 | text (4.5) | pass | token contract |
| contract:info/surface | light | `info` #295D8E | `surface` #F8F7F4 | 6.43 | text (4.5) | pass | token contract |
| contract:info/surface | dark | `info` #4BA8F0 | `surface` #161714 | 6.99 | text (4.5) | pass | token contract |
| contract:info/surface-raised | light | `info` #295D8E | `surface-raised` #FFFFFF | 6.88 | text (4.5) | pass | token contract |
| contract:info/surface-raised | dark | `info` #4BA8F0 | `surface-raised` #1F211D | 6.31 | text (4.5) | pass | token contract |
| contract:info/surface-sunken | light | `info` #295D8E | `surface-sunken` #E8E5DE | 5.47 | text (4.5) | pass | token contract |
| contract:info/surface-sunken | dark | `info` #4BA8F0 | `surface-sunken` #0E0F0D | 7.47 | text (4.5) | pass | token contract |
| contract:on-primary/primary | light | `on-primary` #F8F7F4 | `primary` #1A1C19 | 16.01 | text (4.5) | pass | token contract |
| contract:on-primary/primary | dark | `on-primary` #161714 | `primary` #EDEBE5 | 15.10 | text (4.5) | pass | token contract |
| contract:on-primary/primary-pressed | light | `on-primary` #F8F7F4 | `primary-pressed` #30332E | 11.96 | text (4.5) | pass | token contract |
| contract:on-primary/primary-pressed | dark | `on-primary` #161714 | `primary-pressed` #D6D3CA | 12.02 | text (4.5) | pass | token contract |
| contract:on-cta/cta | light | `on-cta` #F8F7F4 | `cta` #1A1C19 | 16.01 | text (4.5) | pass | token contract |
| contract:on-cta/cta | dark | `on-cta` #161714 | `cta` #EDEBE5 | 15.10 | text (4.5) | pass | token contract |
| contract:on-cta/cta-pressed | light | `on-cta` #F8F7F4 | `cta-pressed` #30332E | 11.96 | text (4.5) | pass | token contract |
| contract:on-cta/cta-pressed | dark | `on-cta` #161714 | `cta-pressed` #D6D3CA | 12.02 | text (4.5) | pass | token contract |
| contract:on-accent/accent | light | `on-accent` #F8F7F4 | `accent` #4F6A43 | 5.64 | text (4.5) | pass | token contract |
| contract:on-accent/accent | dark | `on-accent` #161714 | `accent` #A9C49A | 9.47 | text (4.5) | pass | token contract |
| contract:on-accent/accent-pressed | light | `on-accent` #F8F7F4 | `accent-pressed` #3E5535 | 7.67 | text (4.5) | pass | token contract |
| contract:on-accent/accent-pressed | dark | `on-accent` #161714 | `accent-pressed` #BFD3B2 | 11.29 | text (4.5) | pass | token contract |
| contract:on-success/success | light | `on-success` #FFFFFF | `success` #225E1F | 7.81 | text (4.5) | pass | token contract |
| contract:on-success/success | dark | `on-success` #00041C | `success` #3FAE3A | 7.09 | text (4.5) | pass | token contract |
| contract:on-danger/danger | light | `on-danger` #FFFFFF | `danger` #AE0000 | 7.50 | text (4.5) | pass | token contract |
| contract:on-danger/danger | dark | `on-danger` #00041C | `danger` #FC8080 | 8.26 | text (4.5) | pass | token contract |
| contract:on-info/info | light | `on-info` #FFFFFF | `info` #295D8E | 6.88 | text (4.5) | pass | token contract |
| contract:on-info/info | dark | `on-info` #00041C | `info` #4BA8F0 | 7.89 | text (4.5) | pass | token contract |
| contract:text-inverse/text | light | `text-inverse` #F8F7F4 | `text` #1A1C19 | 16.01 | text (4.5) | pass | token contract |
| contract:text-inverse/text | dark | `text-inverse` #161714 | `text` #EDEBE5 | 15.10 | text (4.5) | pass | token contract |
| contract:tone-orange-text/bg | light | `tone-orange-text` #884300 | `bg` #F8F7F4 | 6.88 | text (4.5) | pass | token contract |
| contract:tone-orange-text/bg | dark | `tone-orange-text` #FD9D40 | `bg` #161714 | 8.63 | text (4.5) | pass | token contract |
| contract:tone-orange-text/surface | light | `tone-orange-text` #884300 | `surface` #F8F7F4 | 6.88 | text (4.5) | pass | token contract |
| contract:tone-orange-text/surface | dark | `tone-orange-text` #FD9D40 | `surface` #161714 | 8.63 | text (4.5) | pass | token contract |
| contract:tone-orange-text/surface-raised | light | `tone-orange-text` #884300 | `surface-raised` #FFFFFF | 7.37 | text (4.5) | pass | token contract |
| contract:tone-orange-text/surface-raised | dark | `tone-orange-text` #FD9D40 | `surface-raised` #1F211D | 7.79 | text (4.5) | pass | token contract |
| contract:tone-orange-text/surface-sunken | light | `tone-orange-text` #884300 | `surface-sunken` #E8E5DE | 5.86 | text (4.5) | pass | token contract |
| contract:tone-orange-text/surface-sunken | dark | `tone-orange-text` #FD9D40 | `surface-sunken` #0E0F0D | 9.22 | text (4.5) | pass | token contract |
| contract:tone-royal-text/bg | light | `tone-royal-text` #003FB6 | `bg` #F8F7F4 | 8.21 | text (4.5) | pass | token contract |
| contract:tone-royal-text/bg | dark | `tone-royal-text` #80ACFC | `bg` #161714 | 7.91 | text (4.5) | pass | token contract |
| contract:tone-royal-text/surface | light | `tone-royal-text` #003FB6 | `surface` #F8F7F4 | 8.21 | text (4.5) | pass | token contract |
| contract:tone-royal-text/surface | dark | `tone-royal-text` #80ACFC | `surface` #161714 | 7.91 | text (4.5) | pass | token contract |
| contract:tone-royal-text/surface-raised | light | `tone-royal-text` #003FB6 | `surface-raised` #FFFFFF | 8.80 | text (4.5) | pass | token contract |
| contract:tone-royal-text/surface-raised | dark | `tone-royal-text` #80ACFC | `surface-raised` #1F211D | 7.13 | text (4.5) | pass | token contract |
| contract:tone-royal-text/surface-sunken | light | `tone-royal-text` #003FB6 | `surface-sunken` #E8E5DE | 7.00 | text (4.5) | pass | token contract |
| contract:tone-royal-text/surface-sunken | dark | `tone-royal-text` #80ACFC | `surface-sunken` #0E0F0D | 8.44 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/bg | light | `tone-carolina-text` #295D8E | `bg` #F8F7F4 | 6.43 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/bg | dark | `tone-carolina-text` #78BEF4 | `bg` #161714 | 8.97 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/surface | light | `tone-carolina-text` #295D8E | `surface` #F8F7F4 | 6.43 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/surface | dark | `tone-carolina-text` #78BEF4 | `surface` #161714 | 8.97 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/surface-raised | light | `tone-carolina-text` #295D8E | `surface-raised` #FFFFFF | 6.88 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/surface-raised | dark | `tone-carolina-text` #78BEF4 | `surface-raised` #1F211D | 8.09 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/surface-sunken | light | `tone-carolina-text` #295D8E | `surface-sunken` #E8E5DE | 5.47 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/surface-sunken | dark | `tone-carolina-text` #78BEF4 | `surface-sunken` #0E0F0D | 9.58 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/bg | light | `tone-leaf-text` #225E1F | `bg` #F8F7F4 | 7.29 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/bg | dark | `tone-leaf-text` #6FC26B | `bg` #161714 | 8.23 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/surface | light | `tone-leaf-text` #225E1F | `surface` #F8F7F4 | 7.29 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/surface | dark | `tone-leaf-text` #6FC26B | `surface` #161714 | 8.23 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/surface-raised | light | `tone-leaf-text` #225E1F | `surface-raised` #FFFFFF | 7.81 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/surface-raised | dark | `tone-leaf-text` #6FC26B | `surface-raised` #1F211D | 7.43 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/surface-sunken | light | `tone-leaf-text` #225E1F | `surface-sunken` #E8E5DE | 6.21 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/surface-sunken | dark | `tone-leaf-text` #6FC26B | `surface-sunken` #0E0F0D | 8.79 | text (4.5) | pass | token contract |
| contract:tone-apple-text/bg | light | `tone-apple-text` #AE0000 | `bg` #F8F7F4 | 7.00 | text (4.5) | pass | token contract |
| contract:tone-apple-text/bg | dark | `tone-apple-text` #FA4040 | `bg` #161714 | 5.03 | text (4.5) | pass | token contract |
| contract:tone-apple-text/surface | light | `tone-apple-text` #AE0000 | `surface` #F8F7F4 | 7.00 | text (4.5) | pass | token contract |
| contract:tone-apple-text/surface | dark | `tone-apple-text` #FA4040 | `surface` #161714 | 5.03 | text (4.5) | pass | token contract |
| contract:tone-apple-text/surface-raised | light | `tone-apple-text` #AE0000 | `surface-raised` #FFFFFF | 7.50 | text (4.5) | pass | token contract |
| contract:tone-apple-text/surface-raised | dark | `tone-apple-text` #FA4040 | `surface-raised` #1F211D | 4.54 | text (4.5) | pass | token contract |
| contract:tone-apple-text/surface-sunken | light | `tone-apple-text` #AE0000 | `surface-sunken` #E8E5DE | 5.96 | text (4.5) | pass | token contract |
| contract:tone-apple-text/surface-sunken | dark | `tone-apple-text` #FA4040 | `surface-sunken` #0E0F0D | 5.37 | text (4.5) | pass | token contract |
| contract:tone-brick-text/bg | light | `tone-brick-text` #602F00 | `bg` #F8F7F4 | 10.30 | text (4.5) | pass | token contract |
| contract:tone-brick-text/bg | dark | `tone-brick-text` #FEBE80 | `bg` #161714 | 11.05 | text (4.5) | pass | token contract |
| contract:tone-brick-text/surface | light | `tone-brick-text` #602F00 | `surface` #F8F7F4 | 10.30 | text (4.5) | pass | token contract |
| contract:tone-brick-text/surface | dark | `tone-brick-text` #FEBE80 | `surface` #161714 | 11.05 | text (4.5) | pass | token contract |
| contract:tone-brick-text/surface-raised | light | `tone-brick-text` #602F00 | `surface-raised` #FFFFFF | 11.03 | text (4.5) | pass | token contract |
| contract:tone-brick-text/surface-raised | dark | `tone-brick-text` #FEBE80 | `surface-raised` #1F211D | 9.97 | text (4.5) | pass | token contract |
| contract:tone-brick-text/surface-sunken | light | `tone-brick-text` #602F00 | `surface-sunken` #E8E5DE | 8.77 | text (4.5) | pass | token contract |
| contract:tone-brick-text/surface-sunken | dark | `tone-brick-text` #FEBE80 | `surface-sunken` #0E0F0D | 11.80 | text (4.5) | pass | token contract |
| contract:focus/bg | light | `focus` #617C54 | `bg` #F8F7F4 | 4.34 | ui (3) | pass | token contract |
| contract:focus/bg | dark | `focus` #A9C49A | `bg` #161714 | 9.47 | ui (3) | pass | token contract |
| contract:focus/surface | light | `focus` #617C54 | `surface` #F8F7F4 | 4.34 | ui (3) | pass | token contract |
| contract:focus/surface | dark | `focus` #A9C49A | `surface` #161714 | 9.47 | ui (3) | pass | token contract |
| contract:focus/surface-raised | light | `focus` #617C54 | `surface-raised` #FFFFFF | 4.65 | ui (3) | pass | token contract |
| contract:focus/surface-raised | dark | `focus` #A9C49A | `surface-raised` #1F211D | 8.54 | ui (3) | pass | token contract |
| contract:focus/surface-sunken | light | `focus` #617C54 | `surface-sunken` #E8E5DE | 3.69 | ui (3) | pass | token contract |
| contract:focus/surface-sunken | dark | `focus` #A9C49A | `surface-sunken` #0E0F0D | 10.11 | ui (3) | pass | token contract |
| contract:border-strong/bg | light | `border-strong` #6E6A62 | `bg` #F8F7F4 | 5.02 | ui (3) | pass | token contract |
| contract:border-strong/bg | dark | `border-strong` #8E9288 | `bg` #161714 | 5.67 | ui (3) | pass | token contract |
| contract:border-strong/surface | light | `border-strong` #6E6A62 | `surface` #F8F7F4 | 5.02 | ui (3) | pass | token contract |
| contract:border-strong/surface | dark | `border-strong` #8E9288 | `surface` #161714 | 5.67 | ui (3) | pass | token contract |
| contract:border-strong/surface-raised | light | `border-strong` #6E6A62 | `surface-raised` #FFFFFF | 5.38 | ui (3) | pass | token contract |
| contract:border-strong/surface-raised | dark | `border-strong` #8E9288 | `surface-raised` #1F211D | 5.12 | ui (3) | pass | token contract |
| contract:border-strong/surface-sunken | light | `border-strong` #6E6A62 | `surface-sunken` #E8E5DE | 4.28 | ui (3) | pass | token contract |
| contract:border-strong/surface-sunken | dark | `border-strong` #8E9288 | `surface-sunken` #0E0F0D | 6.06 | ui (3) | pass | token contract |
| contract:structure/bg | light | `structure` #7D796F | `bg` #F8F7F4 | 4.05 | ui (3) | pass | token contract |
| contract:structure/bg | dark | `structure` #7E8278 | `bg` #161714 | 4.59 | ui (3) | pass | token contract |
| contract:structure/surface | light | `structure` #7D796F | `surface` #F8F7F4 | 4.05 | ui (3) | pass | token contract |
| contract:structure/surface | dark | `structure` #7E8278 | `surface` #161714 | 4.59 | ui (3) | pass | token contract |
| contract:structure/surface-raised | light | `structure` #7D796F | `surface-raised` #FFFFFF | 4.34 | ui (3) | pass | token contract |
| contract:structure/surface-raised | dark | `structure` #7E8278 | `surface-raised` #1F211D | 4.14 | ui (3) | pass | token contract |
| contract:structure/surface-sunken | light | `structure` #7D796F | `surface-sunken` #E8E5DE | 3.45 | ui (3) | pass | token contract |
| contract:structure/surface-sunken | dark | `structure` #7E8278 | `surface-sunken` #0E0F0D | 4.90 | ui (3) | pass | token contract |

<!-- contrast:contract:end -->

### Forbidden

<!-- contrast:forbidden:start -->

| Rule | Pair | Ratio | Needs | Rule text |
|---|---|---:|---:|---|
| orange on royal | `orange-500` #FC7C00 on `royal-500` #0058F8 | 2.14 | 3 | Orange is an accent on night and neutrals; never orange text or marks on royal. |
| white on orange | `white` #FFFFFF on `orange-500` #FC7C00 | 2.62 | 4.5 | No white-on-orange labels. Orange faces take night text (on-primary in dark). |
| banner white on orange | `ink-50` #F8F8F8 on `orange-500` #FC7C00 | 2.46 | 4.5 | Same rule for the banner white. |
| white on apple | `white` #FFFFFF on `apple-500` #F80000 | 4.21 | 4.5 | Apple faces take night text below 18.66px bold. |
| orange on light | `orange-500` #FC7C00 on `ink-50` #F8F8F8 | 2.46 | 3 | Brand orange is not text, icon or chart ink on a light surface; use primary (orange-700) there. |
| carolina on light | `carolina-500` #4BA8F0 on `ink-50` #F8F8F8 | 2.42 | 3 | Carolina is a night colour; on light use info (carolina-800). |
| leaf on light | `leaf-500` #3FAE3A on `ink-50` #F8F8F8 | 2.70 | 3 | Leaf on light fails even 3:1; use success (leaf-700). |
| apple on light (text) | `apple-500` #F80000 on `ink-50` #F8F8F8 | 3.96 | 4.5 | Apple on light holds 3:1 for marks only; text uses danger (apple-600). |
| royal on night (text) | `royal-500` #0058F8 on `ink-950` #00041C | 3.63 | 4.5 | Royal reads as structure on night, never as text; royal text uses royal-300. |
| orange on light page | `orange-500` #FC7C00 on `stone-50` #F3F4F4 | 2.38 | 3 | Orange is a face on light (cta), never text, icon or line. |
| brick face on night | `orange-800` #884300 on `ink-950` #00041C | 2.76 | 3 | Brick (orange-800) is a face colour; its control edge on night is orange-700. |

<!-- contrast:forbidden:end -->

## Native control roles

`packages/theme/native-roles.ts` maps the semantic tokens to the colour roles the native toolkits read: Material 3 roles for Jetpack Compose (`MATERIAL_ROLES`, passed as `<Host colorOverrides>`) and SwiftUI colours for Apple (`SWIFTUI_COLORS`, with `tint` as `<Host seedColor>`). Rebranding means editing `semantic` in `tokens.ts`; this file only changes when a role should read a different token. `packages/theme/native-contrast.ts` lists the pairs the controls draw from those roles, and the tables below are generated from it like the ones above.

- Each Material row links the Material 3 spec for the component whose roles it measures ([m3.material.io](https://m3.material.io/components)). SwiftUI rows follow how the kit applies `SWIFTUI_COLORS`.
- Dynamic colour where supported, ATELIER as the fallback. On Android 12 and later the Compose Host starts from the wallpaper palette (`isDynamicColorAvailable` in `@expo/ui/jetpack-compose` `colors.d.ts`), and the native navigation host ([ADR 0018](../adr/0018-atelier-native-spatial-navigation.md)) leaves it in place (`AtelierNavigationTheme.kt`). Controls follow the same rule: `colorOverrides` goes on the Host only when `isDynamicColorAvailable` is false. The tables measure the ATELIER fallback. Contrast of the wallpaper palette comes from Material's tonal system and is NOT VERIFIED here.
- AAA is WCAG 2.2 SC 1.4.6 (7:1 text, 4.5:1 large text). It is reported, not required. SC 1.4.11 (UI) has no AAA level.
- SwiftUI's `Toggle` thumb is the system white and no token sets it. The on state is carried by the `tint` track against the page, which is measured.
- Ratios here are rounded down to two decimals, so a row shown at 7.00 clears 7:1.

<!-- contrast:native-summary:start -->

- 154 measured rows (77 pairs, light and dark): 140 pass AA, 0 fail AA, 14 exempt (decorative).
- AAA (SC 1.4.6, text rows only): 72 of 90 pass. UI rows have no AAA level.

<!-- contrast:native-summary:end -->

### Material 3 role map

<!-- contrast:material-roles:start -->

| Role | Light | Dark |
|---|---|---|
| `primary` | `cta` #1A1C19 | `cta` #EDEBE5 |
| `onPrimary` | `on-cta` #F8F7F4 | `on-cta` #161714 |
| `primaryContainer` | `surface-sunken` #E8E5DE | `surface-sunken` #0E0F0D |
| `onPrimaryContainer` | `text` #1A1C19 | `text` #EDEBE5 |
| `inversePrimary` | `cta` (dark) #EDEBE5 | `cta` (light) #1A1C19 |
| `secondary` | `accent` #4F6A43 | `accent` #A9C49A |
| `onSecondary` | `on-accent` #F8F7F4 | `on-accent` #161714 |
| `secondaryContainer` | `surface-sunken` #E8E5DE | `surface-sunken` #0E0F0D |
| `onSecondaryContainer` | `accent` #4F6A43 | `accent` #A9C49A |
| `tertiary` | `info` #295D8E | `info` #4BA8F0 |
| `onTertiary` | `on-info` #FFFFFF | `on-info` #00041C |
| `tertiaryContainer` | `surface-sunken` #E8E5DE | `surface-sunken` #0E0F0D |
| `onTertiaryContainer` | `info` #295D8E | `info` #4BA8F0 |
| `error` | `danger` #AE0000 | `danger` #FC8080 |
| `onError` | `on-danger` #FFFFFF | `on-danger` #00041C |
| `errorContainer` | `surface-sunken` #E8E5DE | `surface-sunken` #0E0F0D |
| `onErrorContainer` | `danger` #AE0000 | `danger` #FC8080 |
| `background` | `bg` #F8F7F4 | `bg` #161714 |
| `onBackground` | `text` #1A1C19 | `text` #EDEBE5 |
| `surface` | `surface-raised` #FFFFFF | `surface-raised` #1F211D |
| `onSurface` | `text` #1A1C19 | `text` #EDEBE5 |
| `surfaceVariant` | `surface-sunken` #E8E5DE | `surface-sunken` #0E0F0D |
| `onSurfaceVariant` | `text-muted` #5C6058 | `text-muted` #A9ADA3 |
| `surfaceTint` | `cta` #1A1C19 | `cta` #EDEBE5 |
| `inverseSurface` | `text` #1A1C19 | `text` #EDEBE5 |
| `inverseOnSurface` | `text-inverse` #F8F7F4 | `text-inverse` #161714 |
| `outline` | `border-strong` #6E6A62 | `border-strong` #8E9288 |
| `outlineVariant` | `border` #DCD8CF | `border` #343730 |
| `surfaceBright` | `surface-raised` #FFFFFF | `surface-raised` #1F211D |
| `surfaceDim` | `surface-sunken` #E8E5DE | `surface-sunken` #0E0F0D |
| `surfaceContainerLowest` | `surface-raised` #FFFFFF | `surface-sunken` #0E0F0D |
| `surfaceContainerLow` | `surface-raised` #FFFFFF | `surface-raised` #1F211D |
| `surfaceContainer` | `surface-raised` #FFFFFF | `surface-raised` #1F211D |
| `surfaceContainerHigh` | `surface-raised` #FFFFFF | `surface-raised` #1F211D |
| `surfaceContainerHighest` | `surface-sunken` #E8E5DE | `surface-raised` #1F211D |

<!-- contrast:material-roles:end -->

### SwiftUI colour map

<!-- contrast:swiftui-colors:start -->

| Role | Light | Dark |
|---|---|---|
| `tint` | `accent` #4F6A43 | `accent` #A9C49A |
| `prominentFill` | `cta` #1A1C19 | `cta` #EDEBE5 |
| `onProminent` | `on-cta` #F8F7F4 | `on-cta` #161714 |
| `label` | `text` #1A1C19 | `text` #EDEBE5 |
| `secondaryLabel` | `text-secondary` #3D413A | `text-secondary` #CBCDC4 |
| `tertiaryLabel` | `text-muted` #5C6058 | `text-muted` #A9ADA3 |
| `background` | `bg` #F8F7F4 | `bg` #161714 |
| `secondaryBackground` | `surface-raised` #FFFFFF | `surface-raised` #1F211D |
| `tertiaryBackground` | `surface-sunken` #E8E5DE | `surface-sunken` #0E0F0D |
| `separator` | `border` #DCD8CF | `border` #343730 |
| `opaqueSeparator` | `border-strong` #6E6A62 | `border-strong` #8E9288 |
| `destructive` | `danger` #AE0000 | `danger` #FC8080 |

<!-- contrast:swiftui-colors:end -->

### Material 3 pairs

<!-- contrast:native-material:start -->

| Pair | Mode | Foreground | Background | Ratio | Role | AA | AAA | Control |
|---|---|---|---|---:|---|---|---|---|
| M3 onPrimary on primary | light | `onPrimary` #F8F7F4 | `primary` #1A1C19 | 16.01 | text | pass (4.5) | pass (7) | Button (filled) label, Switch checked thumb ([spec](https://m3.material.io/components/buttons/specs)) |
| M3 onPrimary on primary | dark | `onPrimary` #161714 | `primary` #EDEBE5 | 15.09 | text | pass (4.5) | pass (7) | Button (filled) label, Switch checked thumb ([spec](https://m3.material.io/components/buttons/specs)) |
| M3 onPrimaryContainer on primaryContainer | light | `onPrimaryContainer` #1A1C19 | `primaryContainer` #E8E5DE | 13.63 | text | pass (4.5) | pass (7) | FloatingActionButton content ([spec](https://m3.material.io/components/fab/specs)) |
| M3 onPrimaryContainer on primaryContainer | dark | `onPrimaryContainer` #EDEBE5 | `primaryContainer` #0E0F0D | 16.11 | text | pass (4.5) | pass (7) | FloatingActionButton content ([spec](https://m3.material.io/components/fab/specs)) |
| M3 onSecondary on secondary | light | `onSecondary` #F8F7F4 | `secondary` #4F6A43 | 5.64 | text | pass (4.5) | fail (7) | role pair: no default Compose control paints it; kept so a secondary fill stays legible ([spec](https://m3.material.io/components/buttons/specs)) |
| M3 onSecondary on secondary | dark | `onSecondary` #161714 | `secondary` #A9C49A | 9.47 | text | pass (4.5) | pass (7) | role pair: no default Compose control paints it; kept so a secondary fill stays legible ([spec](https://m3.material.io/components/buttons/specs)) |
| M3 onSecondaryContainer on secondaryContainer | light | `onSecondaryContainer` #4F6A43 | `secondaryContainer` #E8E5DE | 4.80 | text | pass (4.5) | fail (7) | SegmentedButton selected label, NavigationRail indicator ([spec](https://m3.material.io/components/segmented-buttons/specs)) |
| M3 onSecondaryContainer on secondaryContainer | dark | `onSecondaryContainer` #A9C49A | `secondaryContainer` #0E0F0D | 10.11 | text | pass (4.5) | pass (7) | SegmentedButton selected label, NavigationRail indicator ([spec](https://m3.material.io/components/segmented-buttons/specs)) |
| M3 onTertiary on tertiary | light | `onTertiary` #FFFFFF | `tertiary` #295D8E | 6.88 | text | pass (4.5) | fail (7) | role pair: info fill; no default Compose control paints it ([spec](https://m3.material.io/components/buttons/specs)) |
| M3 onTertiary on tertiary | dark | `onTertiary` #00041C | `tertiary` #4BA8F0 | 7.88 | text | pass (4.5) | pass (7) | role pair: info fill; no default Compose control paints it ([spec](https://m3.material.io/components/buttons/specs)) |
| M3 onTertiaryContainer on tertiaryContainer | light | `onTertiaryContainer` #295D8E | `tertiaryContainer` #E8E5DE | 5.47 | text | pass (4.5) | fail (7) | role pair: info container; no default Compose control paints it ([spec](https://m3.material.io/components/cards/specs)) |
| M3 onTertiaryContainer on tertiaryContainer | dark | `onTertiaryContainer` #4BA8F0 | `tertiaryContainer` #0E0F0D | 7.46 | text | pass (4.5) | pass (7) | role pair: info container; no default Compose control paints it ([spec](https://m3.material.io/components/cards/specs)) |
| M3 onError on error | light | `onError` #FFFFFF | `error` #AE0000 | 7.50 | text | pass (4.5) | pass (7) | Badge count ([spec](https://m3.material.io/components/badges/specs)) |
| M3 onError on error | dark | `onError` #00041C | `error` #FC8080 | 8.25 | text | pass (4.5) | pass (7) | Badge count ([spec](https://m3.material.io/components/badges/specs)) |
| M3 onErrorContainer on errorContainer | light | `onErrorContainer` #AE0000 | `errorContainer` #E8E5DE | 5.96 | text | pass (4.5) | fail (7) | role pair: error container; no default Compose control paints it ([spec](https://m3.material.io/components/cards/specs)) |
| M3 onErrorContainer on errorContainer | dark | `onErrorContainer` #FC8080 | `errorContainer` #0E0F0D | 7.81 | text | pass (4.5) | pass (7) | role pair: error container; no default Compose control paints it ([spec](https://m3.material.io/components/cards/specs)) |
| M3 onBackground on background | light | `onBackground` #1A1C19 | `background` #F8F7F4 | 16.01 | text | pass (4.5) | pass (7) | page text behind Compose content ([spec](https://m3.material.io/components/cards/specs)) |
| M3 onBackground on background | dark | `onBackground` #EDEBE5 | `background` #161714 | 15.09 | text | pass (4.5) | pass (7) | page text behind Compose content ([spec](https://m3.material.io/components/cards/specs)) |
| M3 onSurface on surface | light | `onSurface` #1A1C19 | `surface` #FFFFFF | 17.15 | text | pass (4.5) | pass (7) | TopAppBar title, ListItem headline ([spec](https://m3.material.io/components/lists/specs)) |
| M3 onSurface on surface | dark | `onSurface` #EDEBE5 | `surface` #1F211D | 13.61 | text | pass (4.5) | pass (7) | TopAppBar title, ListItem headline ([spec](https://m3.material.io/components/lists/specs)) |
| M3 onSurfaceVariant on surfaceVariant | light | `onSurfaceVariant` #5C6058 | `surfaceVariant` #E8E5DE | 5.10 | text | pass (4.5) | fail (7) | role pair: content on surfaceVariant ([spec](https://m3.material.io/components/cards/specs)) |
| M3 onSurfaceVariant on surfaceVariant | dark | `onSurfaceVariant` #A9ADA3 | `surfaceVariant` #0E0F0D | 8.41 | text | pass (4.5) | pass (7) | role pair: content on surfaceVariant ([spec](https://m3.material.io/components/cards/specs)) |
| M3 selected filter chip | light | `onSecondaryContainer` #4F6A43 | `secondaryContainer` #E8E5DE | 4.80 | text | pass (4.5) | fail (7) | FilterChip selected label ([spec](https://m3.material.io/components/chips/specs)) |
| M3 selected filter chip | dark | `onSecondaryContainer` #A9C49A | `secondaryContainer` #0E0F0D | 10.11 | text | pass (4.5) | pass (7) | FilterChip selected label ([spec](https://m3.material.io/components/chips/specs)) |
| M3 suggestion chip label | light | `onSurfaceVariant` #5C6058 | `background` #F8F7F4 | 5.99 | text | pass (4.5) | fail (7) | SuggestionChip label (transparent container) ([spec](https://m3.material.io/components/chips/specs)) |
| M3 suggestion chip label | dark | `onSurfaceVariant` #A9ADA3 | `background` #161714 | 7.87 | text | pass (4.5) | pass (7) | SuggestionChip label (transparent container) ([spec](https://m3.material.io/components/chips/specs)) |
| M3 inverseOnSurface on inverseSurface | light | `inverseOnSurface` #F8F7F4 | `inverseSurface` #1A1C19 | 16.01 | text | pass (4.5) | pass (7) | Snackbar message ([spec](https://m3.material.io/components/snackbar/specs)) |
| M3 inverseOnSurface on inverseSurface | dark | `inverseOnSurface` #161714 | `inverseSurface` #EDEBE5 | 15.09 | text | pass (4.5) | pass (7) | Snackbar message ([spec](https://m3.material.io/components/snackbar/specs)) |
| M3 inversePrimary on inverseSurface | light | `inversePrimary` #EDEBE5 | `inverseSurface` #1A1C19 | 14.39 | text | pass (4.5) | pass (7) | Snackbar action ([spec](https://m3.material.io/components/snackbar/specs)) |
| M3 inversePrimary on inverseSurface | dark | `inversePrimary` #1A1C19 | `inverseSurface` #EDEBE5 | 14.39 | text | pass (4.5) | pass (7) | Snackbar action ([spec](https://m3.material.io/components/snackbar/specs)) |
| M3 dialog title | light | `onSurface` #1A1C19 | `surfaceContainerHigh` #FFFFFF | 17.15 | text | pass (4.5) | pass (7) | AlertDialog headline ([spec](https://m3.material.io/components/dialogs/specs)) |
| M3 dialog title | dark | `onSurface` #EDEBE5 | `surfaceContainerHigh` #1F211D | 13.61 | text | pass (4.5) | pass (7) | AlertDialog headline ([spec](https://m3.material.io/components/dialogs/specs)) |
| M3 dialog body | light | `onSurfaceVariant` #5C6058 | `surfaceContainerHigh` #FFFFFF | 6.42 | text | pass (4.5) | fail (7) | AlertDialog supporting text ([spec](https://m3.material.io/components/dialogs/specs)) |
| M3 dialog body | dark | `onSurfaceVariant` #A9ADA3 | `surfaceContainerHigh` #1F211D | 7.10 | text | pass (4.5) | pass (7) | AlertDialog supporting text ([spec](https://m3.material.io/components/dialogs/specs)) |
| M3 dialog action | light | `primary` #1A1C19 | `surfaceContainerHigh` #FFFFFF | 17.15 | text | pass (4.5) | pass (7) | AlertDialog TextButton label ([spec](https://m3.material.io/components/dialogs/specs)) |
| M3 dialog action | dark | `primary` #EDEBE5 | `surfaceContainerHigh` #1F211D | 13.61 | text | pass (4.5) | pass (7) | AlertDialog TextButton label ([spec](https://m3.material.io/components/dialogs/specs)) |
| M3 menu item | light | `onSurface` #1A1C19 | `surfaceContainer` #FFFFFF | 17.15 | text | pass (4.5) | pass (7) | DropdownMenu item label ([spec](https://m3.material.io/components/menus/specs)) |
| M3 menu item | dark | `onSurface` #EDEBE5 | `surfaceContainer` #1F211D | 13.61 | text | pass (4.5) | pass (7) | DropdownMenu item label ([spec](https://m3.material.io/components/menus/specs)) |
| M3 menu leading icon | light | `onSurfaceVariant` #5C6058 | `surfaceContainer` #FFFFFF | 6.42 | ui | pass (3) | n/a | DropdownMenu item icon ([spec](https://m3.material.io/components/menus/specs)) |
| M3 menu leading icon | dark | `onSurfaceVariant` #A9ADA3 | `surfaceContainer` #1F211D | 7.10 | ui | pass (3) | n/a | DropdownMenu item icon ([spec](https://m3.material.io/components/menus/specs)) |
| M3 sheet text | light | `onSurface` #1A1C19 | `surfaceContainerLow` #FFFFFF | 17.15 | text | pass (4.5) | pass (7) | ModalBottomSheet content ([spec](https://m3.material.io/components/bottom-sheets/specs)) |
| M3 sheet text | dark | `onSurface` #EDEBE5 | `surfaceContainerLow` #1F211D | 13.61 | text | pass (4.5) | pass (7) | ModalBottomSheet content ([spec](https://m3.material.io/components/bottom-sheets/specs)) |
| M3 sheet drag handle | light | `outline` #6E6A62 | `surfaceContainerLow` #FFFFFF | 5.38 | ui | pass (3) | n/a | ModalBottomSheet.DragHandle slot drawn in outline; the default handle (onSurfaceVariant at 40%) is under 3:1 in both schemes ([spec](https://m3.material.io/components/bottom-sheets/specs)) |
| M3 sheet drag handle | dark | `outline` #8E9288 | `surfaceContainerLow` #1F211D | 5.11 | ui | pass (3) | n/a | ModalBottomSheet.DragHandle slot drawn in outline; the default handle (onSurfaceVariant at 40%) is under 3:1 in both schemes ([spec](https://m3.material.io/components/bottom-sheets/specs)) |
| M3 sheet edge on page | light | `surfaceContainerLow` #FFFFFF | `background` #F8F7F4 | 1.07 | decorative | exempt (0) | exempt | ModalBottomSheet container; the scrim and the drag handle mark the sheet; its face is not the boundary ([spec](https://m3.material.io/components/bottom-sheets/specs)) |
| M3 sheet edge on page | dark | `surfaceContainerLow` #1F211D | `background` #161714 | 1.10 | decorative | exempt (0) | exempt | ModalBottomSheet container; the scrim and the drag handle mark the sheet; its face is not the boundary ([spec](https://m3.material.io/components/bottom-sheets/specs)) |
| M3 lowest container text | light | `onSurface` #1A1C19 | `surfaceContainerLowest` #FFFFFF | 17.15 | text | pass (4.5) | pass (7) | role pair: content on surfaceContainerLowest ([spec](https://m3.material.io/components/cards/specs)) |
| M3 lowest container text | dark | `onSurface` #EDEBE5 | `surfaceContainerLowest` #0E0F0D | 16.11 | text | pass (4.5) | pass (7) | role pair: content on surfaceContainerLowest ([spec](https://m3.material.io/components/cards/specs)) |
| M3 filled card text | light | `onSurface` #1A1C19 | `surfaceContainerHighest` #E8E5DE | 13.63 | text | pass (4.5) | pass (7) | Card (filled) content ([spec](https://m3.material.io/components/cards/specs)) |
| M3 filled card text | dark | `onSurface` #EDEBE5 | `surfaceContainerHighest` #1F211D | 13.61 | text | pass (4.5) | pass (7) | Card (filled) content ([spec](https://m3.material.io/components/cards/specs)) |
| M3 switch checked track on page | light | `primary` #1A1C19 | `background` #F8F7F4 | 16.01 | ui | pass (3) | n/a | Switch checked track ([spec](https://m3.material.io/components/switch/specs)) |
| M3 switch checked track on page | dark | `primary` #EDEBE5 | `background` #161714 | 15.09 | ui | pass (3) | n/a | Switch checked track ([spec](https://m3.material.io/components/switch/specs)) |
| M3 switch checked thumb | light | `onPrimary` #F8F7F4 | `primary` #1A1C19 | 16.01 | ui | pass (3) | n/a | Switch checked thumb ([spec](https://m3.material.io/components/switch/specs)) |
| M3 switch checked thumb | dark | `onPrimary` #161714 | `primary` #EDEBE5 | 15.09 | ui | pass (3) | n/a | Switch checked thumb ([spec](https://m3.material.io/components/switch/specs)) |
| M3 switch unchecked thumb | light | `outline` #6E6A62 | `surfaceContainerHighest` #E8E5DE | 4.27 | ui | pass (3) | n/a | Switch unchecked thumb ([spec](https://m3.material.io/components/switch/specs)) |
| M3 switch unchecked thumb | dark | `outline` #8E9288 | `surfaceContainerHighest` #1F211D | 5.11 | ui | pass (3) | n/a | Switch unchecked thumb ([spec](https://m3.material.io/components/switch/specs)) |
| M3 switch unchecked edge on page | light | `outline` #6E6A62 | `background` #F8F7F4 | 5.02 | ui | pass (3) | n/a | Switch unchecked track border ([spec](https://m3.material.io/components/switch/specs)) |
| M3 switch unchecked edge on page | dark | `outline` #8E9288 | `background` #161714 | 5.67 | ui | pass (3) | n/a | Switch unchecked track border ([spec](https://m3.material.io/components/switch/specs)) |
| M3 switch unchecked edge on surface | light | `outline` #6E6A62 | `surface` #FFFFFF | 5.38 | ui | pass (3) | n/a | Switch in a list row or sheet ([spec](https://m3.material.io/components/switch/specs)) |
| M3 switch unchecked edge on surface | dark | `outline` #8E9288 | `surface` #1F211D | 5.11 | ui | pass (3) | n/a | Switch in a list row or sheet ([spec](https://m3.material.io/components/switch/specs)) |
| M3 checkbox checked box | light | `primary` #1A1C19 | `background` #F8F7F4 | 16.01 | ui | pass (3) | n/a | Checkbox checked container ([spec](https://m3.material.io/components/checkbox/specs)) |
| M3 checkbox checked box | dark | `primary` #EDEBE5 | `background` #161714 | 15.09 | ui | pass (3) | n/a | Checkbox checked container ([spec](https://m3.material.io/components/checkbox/specs)) |
| M3 checkbox checkmark | light | `onPrimary` #F8F7F4 | `primary` #1A1C19 | 16.01 | ui | pass (3) | n/a | Checkbox checkmark ([spec](https://m3.material.io/components/checkbox/specs)) |
| M3 checkbox checkmark | dark | `onPrimary` #161714 | `primary` #EDEBE5 | 15.09 | ui | pass (3) | n/a | Checkbox checkmark ([spec](https://m3.material.io/components/checkbox/specs)) |
| M3 checkbox unchecked edge | light | `onSurfaceVariant` #5C6058 | `background` #F8F7F4 | 5.99 | ui | pass (3) | n/a | Checkbox unchecked outline ([spec](https://m3.material.io/components/checkbox/specs)) |
| M3 checkbox unchecked edge | dark | `onSurfaceVariant` #A9ADA3 | `background` #161714 | 7.87 | ui | pass (3) | n/a | Checkbox unchecked outline ([spec](https://m3.material.io/components/checkbox/specs)) |
| M3 checkbox unchecked edge on surface | light | `onSurfaceVariant` #5C6058 | `surface` #FFFFFF | 6.42 | ui | pass (3) | n/a | Checkbox in a sheet or dialog ([spec](https://m3.material.io/components/checkbox/specs)) |
| M3 checkbox unchecked edge on surface | dark | `onSurfaceVariant` #A9ADA3 | `surface` #1F211D | 7.10 | ui | pass (3) | n/a | Checkbox in a sheet or dialog ([spec](https://m3.material.io/components/checkbox/specs)) |
| M3 radio selected | light | `primary` #1A1C19 | `background` #F8F7F4 | 16.01 | ui | pass (3) | n/a | RadioButton selected ([spec](https://m3.material.io/components/radio-button/specs)) |
| M3 radio selected | dark | `primary` #EDEBE5 | `background` #161714 | 15.09 | ui | pass (3) | n/a | RadioButton selected ([spec](https://m3.material.io/components/radio-button/specs)) |
| M3 radio unselected | light | `onSurfaceVariant` #5C6058 | `background` #F8F7F4 | 5.99 | ui | pass (3) | n/a | RadioButton unselected ([spec](https://m3.material.io/components/radio-button/specs)) |
| M3 radio unselected | dark | `onSurfaceVariant` #A9ADA3 | `background` #161714 | 7.87 | ui | pass (3) | n/a | RadioButton unselected ([spec](https://m3.material.io/components/radio-button/specs)) |
| M3 segmented edge | light | `outline` #6E6A62 | `background` #F8F7F4 | 5.02 | ui | pass (3) | n/a | SegmentedButton outline ([spec](https://m3.material.io/components/segmented-buttons/specs)) |
| M3 segmented edge | dark | `outline` #8E9288 | `background` #161714 | 5.67 | ui | pass (3) | n/a | SegmentedButton outline ([spec](https://m3.material.io/components/segmented-buttons/specs)) |
| M3 segmented idle label | light | `onSurface` #1A1C19 | `background` #F8F7F4 | 16.01 | text | pass (4.5) | pass (7) | SegmentedButton unselected label ([spec](https://m3.material.io/components/segmented-buttons/specs)) |
| M3 segmented idle label | dark | `onSurface` #EDEBE5 | `background` #161714 | 15.09 | text | pass (4.5) | pass (7) | SegmentedButton unselected label ([spec](https://m3.material.io/components/segmented-buttons/specs)) |
| M3 segmented selected face | light | `secondaryContainer` #E8E5DE | `background` #F8F7F4 | 1.17 | decorative | exempt (0) | exempt | SegmentedButton selected container; the check icon marks the selected segment; the container tint is a second cue ([spec](https://m3.material.io/components/segmented-buttons/specs)) |
| M3 segmented selected face | dark | `secondaryContainer` #0E0F0D | `background` #161714 | 1.06 | decorative | exempt (0) | exempt | SegmentedButton selected container; the check icon marks the selected segment; the container tint is a second cue ([spec](https://m3.material.io/components/segmented-buttons/specs)) |
| M3 slider active track | light | `primary` #1A1C19 | `background` #F8F7F4 | 16.01 | ui | pass (3) | n/a | Slider active track and thumb ([spec](https://m3.material.io/components/sliders/specs)) |
| M3 slider active track | dark | `primary` #EDEBE5 | `background` #161714 | 15.09 | ui | pass (3) | n/a | Slider active track and thumb ([spec](https://m3.material.io/components/sliders/specs)) |
| M3 slider active on inactive track | light | `primary` #1A1C19 | `secondaryContainer` #E8E5DE | 13.63 | ui | pass (3) | n/a | Slider active vs inactive track ([spec](https://m3.material.io/components/sliders/specs)) |
| M3 slider active on inactive track | dark | `primary` #EDEBE5 | `secondaryContainer` #0E0F0D | 16.11 | ui | pass (3) | n/a | Slider active vs inactive track ([spec](https://m3.material.io/components/sliders/specs)) |
| M3 slider inactive track | light | `secondaryContainer` #E8E5DE | `background` #F8F7F4 | 1.17 | decorative | exempt (0) | exempt | Slider inactive track; the thumb and the active track carry the value; the inactive track is the remainder ([spec](https://m3.material.io/components/sliders/specs)) |
| M3 slider inactive track | dark | `secondaryContainer` #0E0F0D | `background` #161714 | 1.06 | decorative | exempt (0) | exempt | Slider inactive track; the thumb and the active track carry the value; the inactive track is the remainder ([spec](https://m3.material.io/components/sliders/specs)) |
| M3 progress indicator | light | `primary` #1A1C19 | `background` #F8F7F4 | 16.01 | ui | pass (3) | n/a | LinearProgressIndicator / CircularProgressIndicator ([spec](https://m3.material.io/components/progress-indicators/specs)) |
| M3 progress indicator | dark | `primary` #EDEBE5 | `background` #161714 | 15.09 | ui | pass (3) | n/a | LinearProgressIndicator / CircularProgressIndicator ([spec](https://m3.material.io/components/progress-indicators/specs)) |
| M3 field text | light | `onSurface` #1A1C19 | `surfaceContainerHighest` #E8E5DE | 13.63 | text | pass (4.5) | pass (7) | TextField (filled) input text ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 field text | dark | `onSurface` #EDEBE5 | `surfaceContainerHighest` #1F211D | 13.61 | text | pass (4.5) | pass (7) | TextField (filled) input text ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 field label | light | `onSurfaceVariant` #5C6058 | `surfaceContainerHighest` #E8E5DE | 5.10 | text | pass (4.5) | fail (7) | TextField (filled) label and placeholder ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 field label | dark | `onSurfaceVariant` #A9ADA3 | `surfaceContainerHighest` #1F211D | 7.10 | text | pass (4.5) | pass (7) | TextField (filled) label and placeholder ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 field focus indicator | light | `primary` #1A1C19 | `surfaceContainerHighest` #E8E5DE | 13.63 | ui | pass (3) | n/a | TextField (filled) focused indicator ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 field focus indicator | dark | `primary` #EDEBE5 | `surfaceContainerHighest` #1F211D | 13.61 | ui | pass (3) | n/a | TextField (filled) focused indicator ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 field idle indicator | light | `onSurfaceVariant` #5C6058 | `surfaceContainerHighest` #E8E5DE | 5.10 | ui | pass (3) | n/a | TextField (filled) unfocused indicator ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 field idle indicator | dark | `onSurfaceVariant` #A9ADA3 | `surfaceContainerHighest` #1F211D | 7.10 | ui | pass (3) | n/a | TextField (filled) unfocused indicator ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 field error text | light | `error` #AE0000 | `background` #F8F7F4 | 7.00 | text | pass (4.5) | pass (7) | TextField supporting text in error ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 field error text | dark | `error` #FC8080 | `background` #161714 | 7.31 | text | pass (4.5) | pass (7) | TextField supporting text in error ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 outlined field edge | light | `outline` #6E6A62 | `background` #F8F7F4 | 5.02 | ui | pass (3) | n/a | OutlinedTextField border ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 outlined field edge | dark | `outline` #8E9288 | `background` #161714 | 5.67 | ui | pass (3) | n/a | OutlinedTextField border ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 outlined field text | light | `onSurface` #1A1C19 | `background` #F8F7F4 | 16.01 | text | pass (4.5) | pass (7) | OutlinedTextField input text ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 outlined field text | dark | `onSurface` #EDEBE5 | `background` #161714 | 15.09 | text | pass (4.5) | pass (7) | OutlinedTextField input text ([spec](https://m3.material.io/components/text-fields/specs)) |
| M3 text button label | light | `primary` #1A1C19 | `background` #F8F7F4 | 16.01 | text | pass (4.5) | pass (7) | TextButton label ([spec](https://m3.material.io/components/buttons/specs)) |
| M3 text button label | dark | `primary` #EDEBE5 | `background` #161714 | 15.09 | text | pass (4.5) | pass (7) | TextButton label ([spec](https://m3.material.io/components/buttons/specs)) |
| M3 text button on surface | light | `primary` #1A1C19 | `surface` #FFFFFF | 17.15 | text | pass (4.5) | pass (7) | TextButton in a card or sheet ([spec](https://m3.material.io/components/buttons/specs)) |
| M3 text button on surface | dark | `primary` #EDEBE5 | `surface` #1F211D | 13.61 | text | pass (4.5) | pass (7) | TextButton in a card or sheet ([spec](https://m3.material.io/components/buttons/specs)) |
| M3 outlined button edge | light | `outlineVariant` #DCD8CF | `background` #F8F7F4 | 1.32 | decorative | exempt (0) | exempt | OutlinedButton border (ButtonDefaults.outlinedButtonBorder reads outlineVariant); SC 1.4.11 does not require a boundary on a button its text label identifies; the label is measured as text-button rows ([spec](https://m3.material.io/components/buttons/specs)) |
| M3 outlined button edge | dark | `outlineVariant` #343730 | `background` #161714 | 1.48 | decorative | exempt (0) | exempt | OutlinedButton border (ButtonDefaults.outlinedButtonBorder reads outlineVariant); SC 1.4.11 does not require a boundary on a button its text label identifies; the label is measured as text-button rows ([spec](https://m3.material.io/components/buttons/specs)) |
| M3 divider | light | `outlineVariant` #DCD8CF | `background` #F8F7F4 | 1.32 | decorative | exempt (0) | exempt | HorizontalDivider; separator between rows that carry their own labels ([spec](https://m3.material.io/components/divider/specs)) |
| M3 divider | dark | `outlineVariant` #343730 | `background` #161714 | 1.48 | decorative | exempt (0) | exempt | HorizontalDivider; separator between rows that carry their own labels ([spec](https://m3.material.io/components/divider/specs)) |
| M3 surface tint | light | `surfaceTint` #1A1C19 | `surface` #FFFFFF | 17.15 | decorative | exempt (0) | exempt | tonal elevation overlay; an overlay at a few percent over the container; no information ([spec](https://m3.material.io/components/elevation/specs)) |
| M3 surface tint | dark | `surfaceTint` #EDEBE5 | `surface` #1F211D | 13.61 | decorative | exempt (0) | exempt | tonal elevation overlay; an overlay at a few percent over the container; no information ([spec](https://m3.material.io/components/elevation/specs)) |
| M3 bright surface text | light | `onSurface` #1A1C19 | `surfaceBright` #FFFFFF | 17.15 | text | pass (4.5) | pass (7) | content on surfaceBright ([spec](https://m3.material.io/components/cards/specs)) |
| M3 bright surface text | dark | `onSurface` #EDEBE5 | `surfaceBright` #1F211D | 13.61 | text | pass (4.5) | pass (7) | content on surfaceBright ([spec](https://m3.material.io/components/cards/specs)) |
| M3 dim surface text | light | `onSurface` #1A1C19 | `surfaceDim` #E8E5DE | 13.63 | text | pass (4.5) | pass (7) | content on surfaceDim ([spec](https://m3.material.io/components/cards/specs)) |
| M3 dim surface text | dark | `onSurface` #EDEBE5 | `surfaceDim` #0E0F0D | 16.11 | text | pass (4.5) | pass (7) | content on surfaceDim ([spec](https://m3.material.io/components/cards/specs)) |

<!-- contrast:native-material:end -->

### SwiftUI pairs

<!-- contrast:native-swiftui:start -->

| Pair | Mode | Foreground | Background | Ratio | Role | AA | AAA | Control |
|---|---|---|---|---:|---|---|---|---|
| SwiftUI label on background | light | `label` #1A1C19 | `background` #F8F7F4 | 16.01 | text | pass (4.5) | pass (7) | Text, List row title (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI label on background | dark | `label` #EDEBE5 | `background` #161714 | 15.09 | text | pass (4.5) | pass (7) | Text, List row title (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI label on secondary | light | `label` #1A1C19 | `secondaryBackground` #FFFFFF | 17.15 | text | pass (4.5) | pass (7) | Form, sheet and rail content (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI label on secondary | dark | `label` #EDEBE5 | `secondaryBackground` #1F211D | 13.61 | text | pass (4.5) | pass (7) | Form, sheet and rail content (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI label on tertiary | light | `label` #1A1C19 | `tertiaryBackground` #E8E5DE | 13.63 | text | pass (4.5) | pass (7) | grouped row in a sunken well (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI label on tertiary | dark | `label` #EDEBE5 | `tertiaryBackground` #0E0F0D | 16.11 | text | pass (4.5) | pass (7) | grouped row in a sunken well (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI secondaryLabel on background | light | `secondaryLabel` #3D413A | `background` #F8F7F4 | 9.72 | text | pass (4.5) | pass (7) | row subtitle (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI secondaryLabel on background | dark | `secondaryLabel` #CBCDC4 | `background` #161714 | 11.20 | text | pass (4.5) | pass (7) | row subtitle (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI secondaryLabel on secondary | light | `secondaryLabel` #3D413A | `secondaryBackground` #FFFFFF | 10.41 | text | pass (4.5) | pass (7) | row subtitle in a sheet (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI secondaryLabel on secondary | dark | `secondaryLabel` #CBCDC4 | `secondaryBackground` #1F211D | 10.10 | text | pass (4.5) | pass (7) | row subtitle in a sheet (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI tertiaryLabel on background | light | `tertiaryLabel` #5C6058 | `background` #F8F7F4 | 5.99 | text | pass (4.5) | fail (7) | footnote (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI tertiaryLabel on background | dark | `tertiaryLabel` #A9ADA3 | `background` #161714 | 7.87 | text | pass (4.5) | pass (7) | footnote (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI tertiaryLabel on secondary | light | `tertiaryLabel` #5C6058 | `secondaryBackground` #FFFFFF | 6.42 | text | pass (4.5) | fail (7) | footnote in a sheet (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI tertiaryLabel on secondary | dark | `tertiaryLabel` #A9ADA3 | `secondaryBackground` #1F211D | 7.10 | text | pass (4.5) | pass (7) | footnote in a sheet (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI tertiaryLabel on tertiary | light | `tertiaryLabel` #5C6058 | `tertiaryBackground` #E8E5DE | 5.10 | text | pass (4.5) | fail (7) | footnote in a sunken well (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI tertiaryLabel on tertiary | dark | `tertiaryLabel` #A9ADA3 | `tertiaryBackground` #0E0F0D | 8.41 | text | pass (4.5) | pass (7) | footnote in a sunken well (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI tint text on background | light | `tint` #4F6A43 | `background` #F8F7F4 | 5.64 | text | pass (4.5) | fail (7) | borderless Button, Link (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI tint text on background | dark | `tint` #A9C49A | `background` #161714 | 9.47 | text | pass (4.5) | pass (7) | borderless Button, Link (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI tint text on secondary | light | `tint` #4F6A43 | `secondaryBackground` #FFFFFF | 6.04 | text | pass (4.5) | fail (7) | borderless Button in a sheet, selected rail label (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI tint text on secondary | dark | `tint` #A9C49A | `secondaryBackground` #1F211D | 8.54 | text | pass (4.5) | pass (7) | borderless Button in a sheet, selected rail label (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI tint on selected rail well | light | `tint` #4F6A43 | `secondaryBackground + tint at 16%` #E3E7E1 | 4.83 | text | pass (4.5) | fail (7) | selected rail and drawer item (RailItemButton.swift, DrawerRow.swift) (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI tint on selected rail well | dark | `tint` #A9C49A | `secondaryBackground + tint at 16%` #353B31 | 6.05 | text | pass (4.5) | fail (7) | selected rail and drawer item (RailItemButton.swift, DrawerRow.swift) (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI Toggle on track | light | `tint` #4F6A43 | `background` #F8F7F4 | 5.64 | ui | pass (3) | n/a | Toggle on state (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI Toggle on track | dark | `tint` #A9C49A | `background` #161714 | 9.47 | ui | pass (3) | n/a | Toggle on state (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI Toggle on track in a sheet | light | `tint` #4F6A43 | `secondaryBackground` #FFFFFF | 6.04 | ui | pass (3) | n/a | Toggle in a Form row (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI Toggle on track in a sheet | dark | `tint` #A9C49A | `secondaryBackground` #1F211D | 8.54 | ui | pass (3) | n/a | Toggle in a Form row (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI Slider minimum track | light | `tint` #4F6A43 | `background` #F8F7F4 | 5.64 | ui | pass (3) | n/a | Slider filled track (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI Slider minimum track | dark | `tint` #A9C49A | `background` #161714 | 9.47 | ui | pass (3) | n/a | Slider filled track (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI prominent button label | light | `onProminent` #F8F7F4 | `prominentFill` #1A1C19 | 16.01 | text | pass (4.5) | pass (7) | Button .borderedProminent (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI prominent button label | dark | `onProminent` #161714 | `prominentFill` #EDEBE5 | 15.09 | text | pass (4.5) | pass (7) | Button .borderedProminent (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI prominent button face | light | `prominentFill` #1A1C19 | `background` #F8F7F4 | 16.01 | ui | pass (3) | n/a | Button .borderedProminent face on the page (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI prominent button face | dark | `prominentFill` #EDEBE5 | `background` #161714 | 15.09 | ui | pass (3) | n/a | Button .borderedProminent face on the page (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI destructive on background | light | `destructive` #AE0000 | `background` #F8F7F4 | 7.00 | text | pass (4.5) | pass (7) | Button(role: .destructive), error text (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI destructive on background | dark | `destructive` #FC8080 | `background` #161714 | 7.31 | text | pass (4.5) | pass (7) | Button(role: .destructive), error text (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI destructive on secondary | light | `destructive` #AE0000 | `secondaryBackground` #FFFFFF | 7.50 | text | pass (4.5) | pass (7) | destructive action in a sheet or confirmation dialog (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI destructive on secondary | dark | `destructive` #FC8080 | `secondaryBackground` #1F211D | 6.60 | text | pass (4.5) | fail (7) | destructive action in a sheet or confirmation dialog (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI opaque separator | light | `opaqueSeparator` #6E6A62 | `background` #F8F7F4 | 5.02 | ui | pass (3) | n/a | TextField .roundedBorder edge (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI opaque separator | dark | `opaqueSeparator` #8E9288 | `background` #161714 | 5.67 | ui | pass (3) | n/a | TextField .roundedBorder edge (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI separator | light | `separator` #DCD8CF | `background` #F8F7F4 | 1.32 | decorative | exempt (0) | exempt | Divider, List separator; separator between rows that carry their own labels (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |
| SwiftUI separator | dark | `separator` #343730 | `background` #161714 | 1.48 | decorative | exempt (0) | exempt | Divider, List separator; separator between rows that carry their own labels (`packages/theme/native-roles.ts:SWIFTUI_COLORS`) |

<!-- contrast:native-swiftui:end -->
