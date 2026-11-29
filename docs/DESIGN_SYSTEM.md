# ATELIER design system

Status: W1 set the ATELIER direction, Index (docs/design/DIRECTIONS.md): cool travertine grounds, sage-black ink, sage wool as the one accent, and Archivo at two widths. `packages/theme/tokens.ts` is the only source of colour, type, space and motion values; `theme.css` and `theme-native.css` are generated from it by `node packages/theme/build-css.mjs`. The starter's hue families (`orange`, `royal`, `carolina`, `leaf`, `apple`) stay for the kit's tone presets, charts and status colours; ATELIER screens read the semantic roles.

Every colour pair a component draws is measured in `packages/theme/contrast.ts` (law 10: a token without a measurement does not exist). `docs/design/CONTRAST.md` has the full table.

## Principles

- Semantic roles before raw steps. Components read `bg`, `surface-raised`, `text`, `text-muted`, `cta`, `accent`, `border`, `focus`, `danger` and the rest of `semantic`. A raw step such as `orange-700` appears only in the token file or a measured tone table.
- The app follows the system setting (decision 12), and both schemes are designed: every semantic token is a `{ light, dark }` pair, emitted as `light-dark()` on web and as Uniwind theme blocks on native. Neither forces the other: `apps/mobile/app/_layout.tsx` and `apps/web/app/Document.tsx` both start on `system`.
- Square corners. Every step of the Tailwind radius scale is 0. `rounded-soft` (0.625rem) is opt-in through a component's `rounded` prop, and `full` stays a circle for status dots and loaders.
- No glow. `glow` and `glow-hot` are fully transparent in both schemes; the kit's neon shadows draw nothing in ATELIER.

## Colour

### Families

Five hue families, each an 11-step scale (50 to 950) built around its 500 anchor: `orange`, `royal`, `carolina`, `leaf`, `apple`. Two neutrals: `silver` (cool light greys) and `ink` (white `#F8F8F8` down to the night keyline `#00041C`).

`atelier` holds ATELIER's own steps, named for what they are: `travertine` (light ground), `paper` (raised), `well` (the packshot seamless), `line`, `ink`, `inkSoft`, `muted`, `sage`, `sageDeep`, `sagePressed`, `sageFocus`, `linen` (text on sage), and the `night*` steps for the dark scheme.

### `stone`

A cool, slightly blue-grey neutral for light surfaces. Ten steps.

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

| Role | Light | Dark |
| --- | --- | --- |
| `bg`, `surface` | travertine `#F3F2EE` | night ground `#121411` |
| `surface-raised` | paper `#FFFFFF` | `#1B1E1A` |
| `surface-sunken` | well `#E4E2DC` | `#0B0C0A` |
| `text` | ink `#1B1E1A` | `#ECEAE4` |
| `text-muted` | muted `#585E55` | `#A3A99E` |
| `text-secondary` | inkSoft `#3F453C` | `#C9CCC2` |
| `cta` / `on-cta` | sage `#4F6046` / linen `#F7F8F4` | `#A9BE9A` / `#121411` |
| `accent` | sageDeep `#4A5A42` | `#B5C9A6` |
| `focus` | sageFocus `#66795B` | `#B5C9A6` |
| `border` / `border-strong` | `#D6D4CC` / muted | `#2E322B` / `#8A9184` |
| `danger` | `apple-700` | `apple-300` |
| `success` | `leaf-800` | brand leaf |
| `info` | `carolina-800` | carolina |

One filled action per screen, in `cta`. Links and the selected ring use `accent`. `focus` is a mid sage so it holds 3:1 on the travertine page and on the kit's night controls (`ink-950`) alike.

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
| orange ghost label on page | light | `tone-orange-text` #884300 | `bg` #F3F2EE | 6.58 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| orange ghost label on page | dark | `tone-orange-text` #FD9D40 | `bg` #121411 | 8.88 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| orange ghost label on hover tint | light | `tone-orange-text` #884300 | `surface-sunken + orange-500/15` #E8D3BB | 5.06 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| orange ghost label on hover tint | dark | `tone-orange-text` #FD9D40 | `surface-sunken + orange-500/15` #2F1D09 | 7.75 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| royal ghost label on page | light | `tone-royal-text` #003FB6 | `bg` #F3F2EE | 7.86 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| royal ghost label on page | dark | `tone-royal-text` #80ACFC | `bg` #121411 | 8.14 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| royal ghost label on hover tint | light | `tone-royal-text` #003FB6 | `surface-sunken + royal-500/15` #C2CDE0 | 5.50 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| royal ghost label on hover tint | dark | `tone-royal-text` #80ACFC | `surface-sunken + royal-500/15` #09172E | 7.84 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| carolina ghost label on page | light | `tone-carolina-text` #295D8E | `bg` #F3F2EE | 6.15 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| carolina ghost label on page | dark | `tone-carolina-text` #78BEF4 | `bg` #121411 | 9.23 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| carolina ghost label on hover tint | light | `tone-carolina-text` #295D8E | `surface-sunken + carolina-500/15` #CDD9DF | 4.79 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| carolina ghost label on hover tint | dark | `tone-carolina-text` #78BEF4 | `surface-sunken + carolina-500/15` #15232D | 7.97 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| leaf ghost label on page | light | `tone-leaf-text` #225E1F | `bg` #F3F2EE | 6.97 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| leaf ghost label on page | dark | `tone-leaf-text` #6FC26B | `bg` #121411 | 8.47 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| leaf ghost label on hover tint | light | `tone-leaf-text` #225E1F | `surface-sunken + leaf-500/15` #CBDAC4 | 5.35 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| leaf ghost label on hover tint | dark | `tone-leaf-text` #6FC26B | `surface-sunken + leaf-500/15` #132411 | 7.44 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| apple ghost label on page | light | `tone-apple-text` #AE0000 | `bg` #F3F2EE | 6.70 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| apple ghost label on page | dark | `tone-apple-text` #FA4040 | `bg` #121411 | 5.18 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| apple ghost label on hover tint | light | `tone-apple-text` #AE0000 | `surface-sunken + apple-500/15` #E7C0BB | 4.52 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| apple ghost label on hover tint | dark | `tone-apple-text` #FA4040 | `surface-sunken + apple-500/15` #2F0A09 | 5.03 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| brick ghost label on page | light | `tone-brick-text` #602F00 | `bg` #F3F2EE | 9.85 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| brick ghost label on page | dark | `tone-brick-text` #FEBE80 | `bg` #121411 | 11.37 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| brick ghost label on hover tint | light | `tone-brick-text` #602F00 | `surface-sunken + orange-800/25` #CDBAA5 | 5.87 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| brick ghost label on hover tint | dark | `tone-brick-text` #FEBE80 | `surface-sunken + orange-800/25` #2A1A08 | 10.33 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| disabled ghost label on page | both | `ink-400` #90929C | `stone-50` #F3F4F4 | 2.81 | disabled (0) | exempt | `packages/ui/Button.tsx:48`, `packages/ui/IconButton.tsx:79`; inactive control: aria-disabled, no press handler |
| field error message on page | light | `danger` #AE0000 | `bg` #F3F2EE | 6.70 | text (4.5) | pass | `packages/ui/cards/neon-field.ts:22`, `packages/ui/ErrorMessage.tsx:21`, `packages/ui/cards/NeonCheckbox.tsx:80`, `packages/ui/audio/VoiceRecorder.native.tsx:288` |
| field error message on page | dark | `danger` #FC8080 | `bg` #121411 | 7.53 | text (4.5) | pass | `packages/ui/cards/neon-field.ts:22`, `packages/ui/ErrorMessage.tsx:21`, `packages/ui/cards/NeonCheckbox.tsx:80`, `packages/ui/audio/VoiceRecorder.native.tsx:288` |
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
| light page: hairline stone-200 on page | both | `stone-200` #D2D4D6 | `stone-50` #F3F4F4 | 1.35 | decorative (0) | exempt | `packages/theme/tokens.ts:148`; `border` on light: dividers and frames around controls whose label identifies them |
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
