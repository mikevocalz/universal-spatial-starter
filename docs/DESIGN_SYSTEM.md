# ATELIER design system

Status: ATELIER's direction is Index, set in Archivo at two widths. Three directions were built as real screens; Index was chosen over Plinth and Evening because its material rail runs on data that exists end to end. Every seed product carries `materialOptions`, and the chosen swatch travels into the bag line the server prices. It works in light and dark with one family. Plinth landed on the generic default for this brief (cream ground, Didone headline, brass accent), and Evening was dark-first, against the rule that the app follows the system theme with light and dark both finished. The radius scale was then rounded and the colour roles split: a paper page, white raised surfaces, stone image wells, ink type, an ink CTA and a sage accent kept for selection and focus ([docs/design/ROLE-MAPS.md](design/ROLE-MAPS.md)). `packages/theme/tokens.ts` is the only source of colour, type, space and motion values; `theme.css` and `theme-native.css` are generated from it by `node packages/theme/build-css.mjs`. The starter's hue families (`orange`, `royal`, `carolina`, `leaf`, `apple`) stay for the kit's tone presets, charts and status colours; ATELIER screens read the semantic roles.

Every colour pair a component draws is measured in `packages/theme/contrast.ts` (law 10: a token without a measurement does not exist). `docs/design/CONTRAST.md` has the full table.

`pnpm verify:colour` (`tooling/verify-colour.mjs`) reports every colour literal outside `packages/theme`: hex, and `rgb()`, `hsl()`, `oklch()` and the other CSS colour functions. It runs in `pnpm check` against a recorded baseline keyed on path, rule and line text: a new or moved literal fails, and so does a fixed one until the baseline is rewritten with `--write-baseline`.

## Principles

- Semantic roles before raw steps. Components read `bg`, `surface-raised`, `text`, `text-muted`, `cta`, `accent`, `border`, `focus`, `danger` and the rest of `semantic`. A raw step such as `orange-700` appears only in the token file or a measured tone table.
- The app follows the system setting (decision 12), and both schemes are designed: every semantic token is a `{ light, dark }` pair, emitted as `light-dark()` on web and as Uniwind theme blocks on native. Neither forces the other: `apps/mobile/app/_layout.tsx` and `apps/web/app/Document.tsx` both start on `system`.
- Softly rounded corners, never pills. 0.625rem (10px) is the ceiling; see "Radius" below.
- No glow. `glow` and `glow-hot` are fully transparent in both schemes; the kit's neon shadows draw nothing in ATELIER.

## Colour

### Families

Five hue families, each an 11-step scale (50 to 950) built around its 500 anchor: `orange`, `royal`, `carolina`, `leaf`, `apple`. Two neutrals: `silver` (cool light greys) and `ink` (white `#F8F8F8` down to the night keyline `#00041C`).

`atelier` holds ATELIER's own steps, named for what they are: `paper` (the page), `white` (raised surfaces), `stone` (image wells and sunken rows), `well` (the configurator's ground plane), `line` (hairlines), `structure` (rules that carry meaning), `edge` (field and outline-button edges), `ink`, `inkPressed`, `inkSoft`, `muted`, `linen`, the hue steps the three role maps draw on (`sage*`, `brass*`, `walnut*`, `slate*`), and the `night*` steps for the dark scheme. The dark steps are a warm charcoal ramp of their own: raised surfaces get lighter after dark, and nothing is a light step inverted.

### `stone`

A cool, slightly blue-grey neutral the kit's stories and neon facades use. ATELIER's own page, wells and hairlines are `atelier` steps; the roles below are the stone steps' original jobs, kept for the kit. Ten steps.

| Step | Hex | Role |
| --- | --- | --- |
| `stone-50` | #F3F4F4 | light page (`bg`, `surface`) |
| `stone-100` | #EBECED | sunken surface (`surface-sunken`) |
| `stone-200` | #D2D4D6 | hairline (`border` in light) |
| `stone-400` | #9A9EA2 | decorative keylines only |
| `stone-500` | #7C8085 | large text and marks only, never body text |
| `stone-600` | #61656A | muted text (`text-muted` in light) |
| `stone-700` | #484C51 | secondary text (`text-secondary` in light) |

### `mono`

`mono-black` (#000000) is body type on light neutrals: pure, not a tinted near-black. `mono-white` (#FFFFFF) is its pair.

### Semantic roles

`semantic` is the ink role map (`roleMaps.ink`, picked by `ROLE_MAP` in `tokens.ts`) plus the status and tone tokens every map shares.

| Role | Job | Light | Dark |
| --- | --- | --- | --- |
| `bg`, `surface` | the page | paper `#F8F7F4` | night ground `#161714` |
| `surface-raised` | panels, summary cards, the selected row | white `#FFFFFF` | `#1F211D` |
| `surface-sunken` | image wells, pressed rows | stone `#E8E5DE` | `#0E0F0D` |
| `text` | type | ink `#1A1C19` | `#EDEBE5` |
| `text-muted` | captions, notes | `#5C6058` | `#A9ADA3` |
| `text-secondary` | quiet chips | `#3D413A` | `#CBCDC4` |
| `primary` | display headings that used the old action hue; now ink | ink | `#EDEBE5` |
| `cta` / `on-cta` | the one primary action of a view | ink / paper | paper face `#EDEBE5` / `#161714` |
| `accent` | the selected state | sage leaf `#4F6A43` | `#A9C49A` |
| `focus` | the focus ring | `#617C54` | `#A9C49A` |
| `border` | hairlines and dividers | `#DCD8CF` | `#343730` |
| `structure` | rules that carry meaning | `#7D796F` | `#7E8278` |
| `border-strong` | field and outline-button edges | `#6E6A62` | `#8E9288` |
| `danger` | errors | `apple-700` | `apple-300` |
| `success` | done states | `leaf-800` | brand leaf |
| `info` | notices | `carolina-800` | carolina |

Rules:

- The paper page is lighter than the stone wells, and white raised surfaces sit above the page in light; in dark the raised step is the lighter one. `contrast.test.ts` checks both orderings for every map.
- `cta` paints one control per view: its primary action. Everything else is an outline or a text action in `text`.
- `accent` marks what is chosen (a selected cloth, a held delivery window) and, as `focus`, where the keyboard is. It is not a link colour; links are `text` with an underline.
- Hairlines use `border`. A rule that separates meaning (a section boundary a reader needs) uses `structure`, which holds 3:1 on every surface.

### Tone presets

`packages/ui/preset` holds the four tone presets that colour the neon kit components through their `preset` prop (Button, Card, the fields, the charts and the rest). Each pairs a main tone with an accent:

| Preset | Tone | Accent |
| --- | --- | --- |
| `cobalt` | royal | carolina |
| `amber` (default) | orange | royal |
| `clay` | brick (deep orange) | apple |
| `azure` | carolina | royal |

`TONE_CLASSES` spells out every class a tone uses, so Tailwind and Uniwind emit each one, and `packages/ui/preset/preset.test.ts` holds every control face to AA.

### Measured pairs

Method: WCAG 2.2 relative luminance, as in `packages/theme/contrast.ts`. `node packages/theme/contrast-docs.ts` writes the rows below from that registry, and the theme tests fail when they go stale.

<!-- contrast:design-system-pairs:start -->

| Pair | Mode | Foreground | Background | Ratio | Role (min) | Result | Where used |
|---|---|---|---|---:|---|---|---|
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
| disabled ghost label on page | both | `ink-400` #90929C | `stone-50` #F3F4F4 | 2.81 | disabled (0) | exempt | `packages/ui/neon/CutButton.tsx:42`, `packages/ui/IconButton.tsx:61`; inactive control: aria-disabled, no press handler |
| field error message on page | light | `danger` #AE0000 | `bg` #F8F7F4 | 7.00 | text (4.5) | pass | `packages/ui/cards/neon-field.ts:22`, `packages/ui/ErrorMessage.tsx:21`, `packages/ui/cards/NeonCheckbox.tsx:80`, `packages/ui/audio/VoiceRecorder.native.tsx:288` |
| field error message on page | dark | `danger` #FC8080 | `bg` #161714 | 7.32 | text (4.5) | pass | `packages/ui/cards/neon-field.ts:22`, `packages/ui/ErrorMessage.tsx:21`, `packages/ui/cards/NeonCheckbox.tsx:80`, `packages/ui/audio/VoiceRecorder.native.tsx:288` |
| outline and ghost label on page | light | `text` #1A1C19 | `bg` #F8F7F4 | 16.01 | text (4.5) | pass | `packages/ui/control-look.ts:50`, `packages/ui/control-look.ts:51` |
| outline and ghost label on page | dark | `text` #EDEBE5 | `bg` #161714 | 15.10 | text (4.5) | pass | `packages/ui/control-look.ts:50`, `packages/ui/control-look.ts:51` |
| outline and ghost label on hover | light | `text` #1A1C19 | `surface-sunken` #E8E5DE | 13.64 | text (4.5) | pass | `packages/ui/control-look.ts:50`, `packages/ui/control-look.ts:51` |
| outline and ghost label on hover | dark | `text` #EDEBE5 | `surface-sunken` #0E0F0D | 16.12 | text (4.5) | pass | `packages/ui/control-look.ts:50`, `packages/ui/control-look.ts:51` |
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

<!-- contrast:design-system-pairs:end -->

### Forbidden pairs

<!-- contrast:design-system-forbidden:start -->

| Rule | Pair | Ratio | Needs | Rule text |
|---|---|---:|---:|---|
| white on apple | `white` #FFFFFF on `apple-500` #F80000 | 4.21 | 4.5 | Apple faces take night text below 18.66px bold. |
| orange on light page | `orange-500` #FC7C00 on `stone-50` #F3F4F4 | 2.38 | 3 | Orange is a face on light (cta), never text, icon or line. |

<!-- contrast:design-system-forbidden:end -->

## Type

One family: Archivo (OFL 1.1, Omnibus-Type), cut from the google/fonts variable font at two pinned widths, each keeping the weight axis (100 to 900). Both files are Latin subsets of about 35 KiB as woff2.

| Family token | Face | File | Use |
| --- | --- | --- | --- |
| `display` | Archivo Expanded (width 125) | `packages/assets/fonts/ArchivoExpanded-Variable.{ttf,woff2}` | Screen titles, product names, section heads |
| `sans` | Archivo (width 100) | `packages/assets/fonts/Archivo-Variable.{ttf,woff2}` | Reading text, UI, prices |

Native loads the TTFs through the expo-font plugin (`apps/mobile/app.config.ts`); web loads the woff2 through `next/font/local` (`apps/web/app/fonts.ts`), Storybook through `@font-face` (`apps/storybook/globals.css`). How each was cut is in `docs/SOURCE_PROVENANCE.md` "Fonts".

Mobile ramp, in points at the default Dynamic Type size; the OS scales it up to XXL:

| Token | Family | Size / line (pt) | Weight |
| --- | --- | --- | --- |
| `type-station` | display | 34 / 38 | 700 |
| `type-title` | sans | 24 / 30 | 700 |
| `type-body` | sans | 17 / 24 | 400 |
| `type-body-strong` | sans | 17 / 24 | 600 |
| `type-label` | sans | 15 / 20 | 500 |
| `type-caption` | sans | 13 / 18 | 400 |
| `type-tag` | sans | 14 / 18, tracking 0.18em | 600 |

Sentence case everywhere, including buttons. Nothing is set below 13 pt. `type-station` is the one display use per screen; the `display-*` web scale in `tokens.ts` serves the site.

### Prices and numerals

- Prices are set in `sans` (Archivo at width 100), never the expanded display width, with `tabular-nums lining-nums`, so a column of prices aligns and figures sit on the cap height.
- Amounts are integers in minor units with a currency code (law 9) and print through `formatMoney` (`packages/app/storefront/money.ts`): whole dollars when there are no cents (`$3,495`), two decimals otherwise (`$89.50`), U+2212 for a negative amount. The currency symbol is the same size as the figures.
- Weights and sizes: card 400 at 16 px, product page 500 at 24 px, bag line 18 px, bag subtotal 600 at 30 px. "From" leads a base price until the variant is chosen.
- Dimensions print in centimetres through `formatDimensions` ("W 290 × D 130 × H 70 cm"), with tabular figures where they align in a list.
- Timers and counts use tabular figures too (`fontVariant: ['tabular-nums']` on native).

## Radius

Softly rounded, never pill-shaped, by the owner's call. The scale lives in `radius` in `tokens.ts`, and the role a component plays picks its step from `radiusRoles`:

| Token | Value | Used by |
| --- | --- | --- |
| `rounded-xs` | 0.125rem | hairline marks |
| `rounded-sm` | 0.25rem | small inner corners |
| `rounded-md`, `rounded-control` | 0.5rem (8px) | Button, IconButton, TextField, Textarea, Select, SearchBar, SegmentedControl, Menu item, Badge, chip |
| `rounded-lg`, `rounded-media` | 0.625rem (10px) | Image, Photo, Card, EditorialCard, product tile, DataTable shell, Toast |
| `rounded-surface` | 0.625rem (10px) | Dialog, Modal, BottomSheet top corners, Bento tile, hero media, Lightbox |
| `rounded-xl` to `rounded-4xl`, `rounded-card`, `rounded-sheet`, `rounded-soft` | 0.625rem | legacy names, held at the ceiling |
| `rounded-full` | circle | Avatar, Switch track, status dot, loader only |

- 10px is the ceiling. Every step from `lg` up resolves to it, so no class can draw a larger corner, and `contrast.test.ts` fails if a token goes over.
- Nested corners: the inner radius is the outer radius minus the padding between the two edges. Two equal radii are never stacked.
- Bottom sheets take `rounded-surface` on their top corners. `theme.css` overrides the 16px @expo/ui inlines on its web sheet panel to keep it at the ceiling.
- `pnpm verify:radius` (`tooling/verify-radius.mjs`) reports `rounded-none`, arbitrary `rounded-[…]` and `rounded-(--var)` values, `rounded-full` outside Avatar, Switch, StatusDot, LoadingSkeleton and the `progress/` loaders, `borderRadius` style keys (plain, quoted, computed or assigned) and `border-radius` in CSS, SVG, MDX or JS strings outside `packages/theme` and `packages/ui`, SVG `<rect rx>`, and ATELIER routes importing `packages/ui/neon`. It runs in `pnpm check` against the same kind of location-keyed baseline as the colour gate; `--strict` fails on any finding at all.

## Space and layout

4 pt base. Steps: 4, 8, 12, 16, 24, 32, 48. Screen gutter 16 pt (24 pt from `md`). The primary action sits 16 pt above the safe bottom inset. Minimum target 44 × 44 pt on Apple and 48 × 48 dp on Android.

## Motion

Kinetrell is the only motion API in app code (law 6). The named tokens set durations and easings, and each has an authored reduced-motion sibling.

| Token | Full | Reduced |
| --- | --- | --- |
| `motion-tap` | 120 ms, scale 0.97 | 120 ms colour change |
| `motion-step` | 200 ms, 24 pt slide | 120 ms fade |
| `motion-enter` | 300 ms, 8 pt rise and fade | 200 ms fade |
| `motion-scheme` | 500 ms token cross-fade | instant |

Durations reuse `motion.duration` (120 / 200 / 300 / 500 ms) and the `standard`, `emphasized` and `exit` easings in `tokens.ts`.
