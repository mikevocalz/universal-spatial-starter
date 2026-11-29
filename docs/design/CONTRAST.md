# ATELIER contrast table

Measured against `packages/theme/tokens.ts`, the only hex source (`theme.css` and `theme-native.css` are generated from it). WCAG 2.2 relative luminance with the 0.04045 linearisation threshold. Translucent colours (`/NN`) are composited over the layers beneath them before measuring.

The registry lives in `packages/theme/contrast.ts`, and `packages/theme/contrast.test.ts` runs it (`pnpm --filter @acme/theme test`). Every table between `<!-- contrast:... -->` markers is written by `node packages/theme/contrast-docs.ts` from that registry, and the theme tests fail when a table is stale. If the two disagree, the code is right: regenerate rather than editing a number by hand.

W1 replaces the starter palette with the ATELIER one. The same registry measures it, so this table changes in that PR and every new token lands with its rows.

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

- 381 measured rows: 361 pass, 0 fail, 20 exempt (decorative or disabled).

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
| text on surface | light | `text` #000000 | `surface` #F3F4F4 | 19.06 | text (4.5) | pass | `packages/ui/Text.tsx:39`, `packages/ui/Heading.tsx:25` |
| text on surface | dark | `text` #F8F8F8 | `surface` #00041C | 19.12 | text (4.5) | pass | `packages/ui/Text.tsx:39`, `packages/ui/Heading.tsx:25` |
| muted text on surface | light | `text-muted` #61656A | `surface` #F3F4F4 | 5.33 | text (4.5) | pass | `packages/ui/Text.tsx:40` |
| muted text on surface | dark | `text-muted` #BEC0C2 | `surface` #00041C | 11.13 | text (4.5) | pass | `packages/ui/Text.tsx:40` |
| muted text on raised | light | `text-muted` #61656A | `surface-raised` #FFFFFF | 5.87 | text (4.5) | pass | `packages/ui/Text.tsx:40` |
| muted text on raised | dark | `text-muted` #BEC0C2 | `surface-raised` #0A1230 | 10.08 | text (4.5) | pass | `packages/ui/Text.tsx:40` |
| primary text on surface | light | `primary` #A35100 | `surface` #F3F4F4 | 5.10 | large-text (3) | pass | token contract; font-display text-display-xl (60px) |
| primary text on surface | dark | `primary` #FC7C00 | `surface` #00041C | 7.76 | large-text (3) | pass | token contract; font-display text-display-xl (60px) |
| primary text on raised | light | `primary` #A35100 | `surface-raised` #FFFFFF | 5.62 | text (4.5) | pass | `packages/ui/Text.tsx:42`, `packages/ui/Heading.tsx:27` |
| primary text on raised | dark | `primary` #FC7C00 | `surface-raised` #0A1230 | 7.02 | text (4.5) | pass | `packages/ui/Text.tsx:42`, `packages/ui/Heading.tsx:27` |
| primary icon in primary/10 well | light | `primary` #A35100 | `surface-raised + primary/10` #F6EEE6 | 4.88 | ui (3) | pass | token contract |
| primary icon in primary/10 well | dark | `primary` #FC7C00 | `surface-raised + primary/10` #221D2B | 6.29 | ui (3) | pass | token contract |
| accent text on raised | light | `accent` #0058F8 | `surface-raised` #FFFFFF | 5.60 | text (4.5) | pass | `packages/ui/Text.tsx:41` |
| accent text on raised | dark | `accent` #4BA8F0 | `surface-raised` #0A1230 | 7.14 | text (4.5) | pass | `packages/ui/Text.tsx:41` |
| accent icon in accent/10 well | light | `accent` #0058F8 | `surface-raised + accent/10` #E6EEFE | 4.81 | ui (3) | pass | token contract |
| accent icon in accent/10 well | dark | `accent` #4BA8F0 | `surface-raised + accent/10` #112143 | 6.17 | ui (3) | pass | token contract |
| accent bell icon on raised | light | `accent` #0058F8 | `surface-raised` #FFFFFF | 5.60 | ui (3) | pass | token contract |
| accent bell icon on raised | dark | `accent` #4BA8F0 | `surface-raised` #0A1230 | 7.14 | ui (3) | pass | token contract |
| danger text on raised | light | `danger` #D50000 | `surface-raised` #FFFFFF | 5.48 | text (4.5) | pass | `packages/ui/Text.tsx:44` |
| danger text on raised | dark | `danger` #FA4040 | `surface-raised` #0A1230 | 5.14 | text (4.5) | pass | `packages/ui/Text.tsx:44` |
| danger text on danger/10 hover | light | `danger` #D50000 | `surface-raised + danger/10` #FBE6E6 | 4.57 | text (4.5) | pass | token contract |
| danger text on danger/10 hover | dark | `danger` #FA4040 | `surface-raised + danger/10` #221732 | 4.76 | text (4.5) | pass | token contract |
| on-primary on primary | light | `on-primary` #FFFFFF | `primary` #A35100 | 5.62 | text (4.5) | pass | token contract |
| on-primary on primary | dark | `on-primary` #00041C | `primary` #FC7C00 | 7.76 | text (4.5) | pass | token contract |
| on-primary/90 on primary | light | `on-primary/90` #F6EEE6 | `primary` #A35100 | 4.88 | text (4.5) | pass | token contract |
| on-primary/90 on primary | dark | `on-primary/90` #191019 | `primary` #FC7C00 | 7.10 | text (4.5) | pass | token contract |
| on-primary on primary-pressed | light | `on-primary` #FFFFFF | `primary-pressed` #884300 | 7.37 | text (4.5) | pass | token contract |
| on-primary on primary-pressed | dark | `on-primary` #00041C | `primary-pressed` #FD9D40 | 9.74 | text (4.5) | pass | token contract |
| on-accent on accent | light | `on-accent` #FFFFFF | `accent` #0058F8 | 5.60 | text (4.5) | pass | token contract |
| on-accent on accent | dark | `on-accent` #00041C | `accent` #4BA8F0 | 7.89 | text (4.5) | pass | token contract |
| inverse text on text | light | `text-inverse` #F8F8F8 | `text` #000000 | 19.77 | text (4.5) | pass | `packages/ui/Text.tsx:43`, `packages/ui/Heading.tsx:29` |
| inverse text on text | dark | `text-inverse` #00041C | `text` #F8F8F8 | 19.12 | text (4.5) | pass | `packages/ui/Text.tsx:43`, `packages/ui/Heading.tsx:29` |
| out-of-month day | light | `text-muted` #61656A | `surface-raised` #FFFFFF | 5.87 | text (4.5) | pass | token contract; days stay readable and pressable (onSelect); muted colour, not opacity, marks them as outside the month |
| out-of-month day | dark | `text-muted` #BEC0C2 | `surface-raised` #0A1230 | 10.08 | text (4.5) | pass | token contract; days stay readable and pressable (onSelect); muted colour, not opacity, marks them as outside the month |
| past day | light | `text-muted` #61656A | `surface-raised` #FFFFFF | 5.87 | text (4.5) | pass | token contract; past days still call selectDate (BookingSurface.tsx:58); the day strip sits in the bg-surface-raised panel (BookingSurface.tsx:48) |
| past day | dark | `text-muted` #BEC0C2 | `surface-raised` #0A1230 | 10.08 | text (4.5) | pass | token contract; past days still call selectDate (BookingSurface.tsx:58); the day strip sits in the bg-surface-raised panel (BookingSurface.tsx:48) |
| grid tab label idle | both | `silver-300` #DFE0E1 | `stone-50 + ink-950/95` #0C1027 | 14.20 | text (4.5) | pass | token contract; bar is bg-ink-950/95 in both themes; measured over a light page |
| grid tab label active | both | `orange-400` #FD9D40 | `stone-50 + ink-950/95 + orange-500/15` #302021 | 7.42 | text (4.5) | pass | token contract |
| grid tab selected edge | both | `orange-500/60` #AA570D | `stone-50 + ink-950/95 + orange-500/15` #302021 | 3.02 | ui (3) | pass | token contract |
| grid rail label idle | both | `silver-300` #DFE0E1 | `ink-950` #00041C | 15.36 | text (4.5) | pass | token contract |
| focus ring on offset band | light | `focus` #0058F8 | `bg` #F3F4F4 | 5.08 | ui (3) | pass | `packages/ui/Button.tsx:23`, `packages/ui/IconButton.tsx:20`, `packages/ui/cards/NeonSwitch.tsx:19`, `packages/ui/cards/NeonCheckbox.tsx:13`, `packages/ui/cards/CardSlider.web.tsx:144`; ring-offset-2 ring-offset-bg paints the page colour between the control and the ring |
| focus ring on offset band | dark | `focus` #4BA8F0 | `bg` #00041C | 7.89 | ui (3) | pass | `packages/ui/Button.tsx:23`, `packages/ui/IconButton.tsx:20`, `packages/ui/cards/NeonSwitch.tsx:19`, `packages/ui/cards/NeonCheckbox.tsx:13`, `packages/ui/cards/CardSlider.web.tsx:144`; ring-offset-2 ring-offset-bg paints the page colour between the control and the ring |
| focus ring on night control | light | `focus` #0058F8 | `ink-950` #00041C | 3.63 | ui (3) | pass | `packages/ui/SearchBar.tsx:26`, `packages/ui/SegmentedControl.web.tsx:16`; no offset: the ring touches the night control face |
| focus ring on night control | dark | `focus` #4BA8F0 | `ink-950` #00041C | 7.89 | ui (3) | pass | `packages/ui/SearchBar.tsx:26`, `packages/ui/SegmentedControl.web.tsx:16`; no offset: the ring touches the night control face |
| focus ring on page | light | `focus` #0058F8 | `bg` #F3F4F4 | 5.08 | ui (3) | pass | `packages/ui/dropdown.ts:15` |
| focus ring on page | dark | `focus` #4BA8F0 | `bg` #00041C | 7.89 | ui (3) | pass | `packages/ui/dropdown.ts:15` |
| profile ring active | both | `orange-500` #FC7C00 | `ink-950` #00041C | 7.76 | ui (3) | pass | token contract; ring-offset-ink-950 puts the night bar between the avatar and the ring |
| profile ring hover | both | `silver-400` #CED0D1 | `ink-950` #00041C | 13.12 | ui (3) | pass | token contract |
| unread dot | light | `danger` #D50000 | `surface-raised` #FFFFFF | 5.48 | ui (3) | pass | token contract |
| unread dot | dark | `danger` #FA4040 | `surface-raised` #0A1230 | 5.14 | ui (3) | pass | token contract |
| theme border | light | `border` #D2D4D6 | `surface-raised` #FFFFFF | 1.49 | decorative (0) | exempt | `packages/ui/Card.tsx:159`; frame on controls whose text label or icon identifies them; separators |
| theme border | dark | `border` #1A2E6E | `surface-raised` #0A1230 | 1.45 | decorative (0) | exempt | `packages/ui/Card.tsx:159`; frame on controls whose text label or icon identifies them; separators |
| neon glow | light | `glow` #F3F4F4 | `bg` #F3F4F4 | 1.00 | decorative (0) | exempt | `packages/theme/tokens.ts:172`, `packages/ui/preset/tones.ts:132`; box-shadow halo behind a surface that already has its own edge; fully transparent on light (no glow in the light scheme) |
| neon glow | dark | `glow` #003BAB | `bg` #00041C | 2.14 | decorative (0) | exempt | `packages/theme/tokens.ts:172`, `packages/ui/preset/tones.ts:132`; box-shadow halo behind a surface that already has its own edge; fully transparent on light (no glow in the light scheme) |
| hot glow | light | `glow-hot` #F3F4F4 | `bg` #F3F4F4 | 1.00 | decorative (0) | exempt | `packages/theme/tokens.ts:173`; box-shadow halo behind a surface that already has its own edge; fully transparent on light (no glow in the light scheme) |
| hot glow | dark | `glow-hot` #7E400E | `bg` #00041C | 2.55 | decorative (0) | exempt | `packages/theme/tokens.ts:173`; box-shadow halo behind a surface that already has its own edge; fully transparent on light (no glow in the light scheme) |
| structure rule /40 | light | `structure/40` #92B6F6 | `bg` #F3F4F4 | 1.87 | decorative (0) | exempt | `packages/spatial/rive/RiveStage.native.tsx:19`; frame around the Rive stage; no information |
| structure rule /40 | dark | `structure/40` #002674 | `bg` #00041C | 1.47 | decorative (0) | exempt | `packages/spatial/rive/RiveStage.native.tsx:19`; frame around the Rive stage; no information |
| orange ghost label on page | light | `tone-orange-text` #884300 | `bg` #F3F4F4 | 6.69 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| orange ghost label on page | dark | `tone-orange-text` #FD9D40 | `bg` #00041C | 9.74 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| orange ghost label on hover tint | light | `tone-orange-text` #884300 | `surface-sunken + orange-500/15` #EEDBC9 | 5.48 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| orange ghost label on hover tint | dark | `tone-orange-text` #FD9D40 | `surface-sunken + orange-500/15` #26140F | 8.46 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| royal ghost label on page | light | `tone-royal-text` #004CD9 | `bg` #F3F4F4 | 6.28 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| royal ghost label on page | dark | `tone-royal-text` #80ACFC | `bg` #00041C | 8.92 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| royal ghost label on hover tint | light | `tone-royal-text` #004CD9 | `surface-sunken + royal-500/15` #C8D6EF | 4.71 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| royal ghost label on hover tint | dark | `tone-royal-text` #80ACFC | `surface-sunken + royal-500/15` #000F35 | 8.25 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| carolina ghost label on page | light | `tone-carolina-text` #295D8E | `bg` #F3F4F4 | 6.25 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| carolina ghost label on page | dark | `tone-carolina-text` #78BEF4 | `bg` #00041C | 10.12 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| carolina ghost label on hover tint | light | `tone-carolina-text` #295D8E | `surface-sunken + carolina-500/15` #D3E2ED | 5.20 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| carolina ghost label on hover tint | dark | `tone-carolina-text` #78BEF4 | `surface-sunken + carolina-500/15` #0B1B33 | 8.59 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| leaf ghost label on page | light | `tone-leaf-text` #225E1F | `bg` #F3F4F4 | 7.09 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| leaf ghost label on page | dark | `tone-leaf-text` #6FC26B | `bg` #00041C | 9.29 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| leaf ghost label on hover tint | light | `tone-leaf-text` #225E1F | `surface-sunken + leaf-500/15` #D1E3D2 | 5.80 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| leaf ghost label on hover tint | dark | `tone-leaf-text` #6FC26B | `surface-sunken + leaf-500/15` #091C18 | 8.07 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| apple ghost label on page | light | `tone-apple-text` #AE0000 | `bg` #F3F4F4 | 6.81 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| apple ghost label on page | dark | `tone-apple-text` #FA4040 | `bg` #00041C | 5.68 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| apple ghost label on hover tint | light | `tone-apple-text` #AE0000 | `surface-sunken + apple-500/15` #EDC9C9 | 4.92 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| apple ghost label on hover tint | dark | `tone-apple-text` #FA4040 | `surface-sunken + apple-500/15` #25020F | 5.37 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| brick ghost label on page | light | `tone-brick-text` #602F00 | `bg` #F3F4F4 | 10.01 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| brick ghost label on page | dark | `tone-brick-text` #FEBE80 | `bg` #00041C | 12.47 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/cards/CardSlider.shared.tsx:33` |
| brick ghost label on hover tint | light | `tone-brick-text` #602F00 | `surface-sunken + orange-800/25` #D2C2B2 | 6.35 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| brick ghost label on hover tint | dark | `tone-brick-text` #FEBE80 | `surface-sunken + orange-800/25` #22120E | 11.09 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/Button.tsx:73`, `packages/ui/IconButton.tsx:79`, `packages/ui/Button.tsx:132`; tint layer fades in on group-hover; measured on the sunken page surface |
| disabled ghost label on page | both | `ink-400` #90929C | `stone-50` #F3F4F4 | 2.81 | disabled (0) | exempt | `packages/ui/Button.tsx:48`, `packages/ui/IconButton.tsx:79`; inactive control: aria-disabled, no press handler |
| field error message on page | light | `danger` #D50000 | `bg` #F3F4F4 | 4.98 | text (4.5) | pass | `packages/ui/cards/neon-field.ts:22`, `packages/ui/ErrorMessage.tsx:21`, `packages/ui/cards/NeonCheckbox.tsx:80`, `packages/ui/audio/VoiceRecorder.native.tsx:288` |
| field error message on page | dark | `danger` #FA4040 | `bg` #00041C | 5.68 | text (4.5) | pass | `packages/ui/cards/neon-field.ts:22`, `packages/ui/ErrorMessage.tsx:21`, `packages/ui/cards/NeonCheckbox.tsx:80`, `packages/ui/audio/VoiceRecorder.native.tsx:288` |
| raised field edge on page | light | `text-muted` #61656A | `bg` #F3F4F4 | 5.33 | ui (3) | pass | `packages/ui/TextField.tsx:41`; the 2px edge is the field boundary (SC 1.4.11) |
| raised field edge on page | dark | `text-muted` #BEC0C2 | `bg` #00041C | 11.13 | ui (3) | pass | `packages/ui/TextField.tsx:41`; the 2px edge is the field boundary (SC 1.4.11) |
| raised field edge on sunken | light | `text-muted` #61656A | `surface-sunken` #EBECED | 4.96 | ui (3) | pass | `packages/ui/TextField.tsx:41` |
| raised field edge on sunken | dark | `text-muted` #BEC0C2 | `surface-sunken` #000212 | 11.31 | ui (3) | pass | `packages/ui/TextField.tsx:41` |
| raised field text | light | `text` #000000 | `surface-raised` #FFFFFF | 21.00 | text (4.5) | pass | `packages/ui/TextField.tsx:41` |
| raised field text | dark | `text` #F8F8F8 | `surface-raised` #0A1230 | 17.31 | text (4.5) | pass | `packages/ui/TextField.tsx:41` |
| raised field placeholder | light | `text-muted` #61656A | `surface-raised` #FFFFFF | 5.87 | text (4.5) | pass | `packages/ui/TextField.tsx:42` |
| raised field placeholder | dark | `text-muted` #BEC0C2 | `surface-raised` #0A1230 | 10.08 | text (4.5) | pass | `packages/ui/TextField.tsx:42` |
| raised field label | light | `text` #000000 | `bg` #F3F4F4 | 19.06 | text (4.5) | pass | `packages/ui/TextField.tsx:39` |
| raised field label | dark | `text` #F8F8F8 | `bg` #00041C | 19.12 | text (4.5) | pass | `packages/ui/TextField.tsx:39` |
| raised field error edge | light | `danger` #D50000 | `bg` #F3F4F4 | 4.98 | ui (3) | pass | `packages/ui/TextField.tsx:46` |
| raised field error edge | dark | `danger` #FA4040 | `bg` #00041C | 5.68 | ui (3) | pass | `packages/ui/TextField.tsx:46` |
| raised field focus edge | light | `focus` #0058F8 | `bg` #F3F4F4 | 5.08 | ui (3) | pass | `packages/ui/TextField.tsx:42` |
| raised field focus edge | dark | `focus` #4BA8F0 | `bg` #00041C | 7.89 | ui (3) | pass | `packages/ui/TextField.tsx:42` |
| field clear glyph (raised) | light | `text-muted` #61656A | `surface-raised` #FFFFFF | 5.87 | ui (3) | pass | `packages/ui/TextField.tsx:118` |
| field clear glyph (raised) | dark | `text-muted` #BEC0C2 | `surface-raised` #0A1230 | 10.08 | ui (3) | pass | `packages/ui/TextField.tsx:118` |
| field clear glyph (well) | both | `silver-300` #DFE0E1 | `ink-950` #00041C | 15.36 | ui (3) | pass | `packages/ui/TextField.tsx:118` |
| system sheet title | light | `text` #000000 | `surface-raised` #FFFFFF | 21.00 | text (4.5) | pass | `packages/ui/BottomSheet.tsx:49` |
| system sheet title | dark | `text` #F8F8F8 | `surface-raised` #0A1230 | 17.31 | text (4.5) | pass | `packages/ui/BottomSheet.tsx:49` |
| system sheet close edge | light | `border-strong` #0058F8 | `surface-raised` #FFFFFF | 5.60 | ui (3) | pass | `packages/ui/BottomSheet.tsx:50` |
| system sheet close edge | dark | `border-strong` #4082FA | `surface-raised` #0A1230 | 5.07 | ui (3) | pass | `packages/ui/BottomSheet.tsx:50` |
| system sheet close glyph | light | `text` #000000 | `surface-raised` #FFFFFF | 21.00 | ui (3) | pass | `packages/ui/BottomSheet.tsx:51` |
| system sheet close glyph | dark | `text` #F8F8F8 | `surface-raised` #0A1230 | 17.31 | ui (3) | pass | `packages/ui/BottomSheet.tsx:51` |
| cta button label | light | `on-cta` #000000 | `cta` #FC7C00 | 8.02 | text (4.5) | pass | `packages/ui/Button.tsx:117`, `packages/ui/control-look.ts:47` |
| cta button label | dark | `on-cta` #00041C | `cta` #FC7C00 | 7.76 | text (4.5) | pass | `packages/ui/Button.tsx:117`, `packages/ui/control-look.ts:47` |
| cta keyline on light page | both | `orange-950` #3C1E00 | `stone-50` #F3F4F4 | 13.83 | ui (3) | pass | `packages/ui/neon/frame-colors.ts:10`; the face (orange-500) is 2.38:1 on stone-50, so the night keyline is the boundary in light |
| cta face on night page | both | `orange-500` #FC7C00 | `ink-950` #00041C | 7.76 | ui (3) | pass | `packages/ui/neon/frame-colors.ts:10`; after dark the face itself is the boundary; its orange-950 keyline is not |
| neutral badge label | light | `text-secondary` #484C51 | `surface-sunken` #EBECED | 7.31 | text (4.5) | pass | `packages/ui/Badge.tsx:100` |
| neutral badge label | dark | `text-secondary` #BEC0C2 | `surface-sunken` #000212 | 11.31 | text (4.5) | pass | `packages/ui/Badge.tsx:100` |
| neutral badge edge | light | `border` #D2D4D6 | `bg` #F3F4F4 | 1.35 | decorative (0) | exempt | `packages/ui/Badge.tsx:98`; status chip, not a control; its text identifies it |
| neutral badge edge | dark | `border` #1A2E6E | `bg` #00041C | 1.61 | decorative (0) | exempt | `packages/ui/Badge.tsx:98`; status chip, not a control; its text identifies it |
| title on night | both | `ink-50` #F8F8F8 | `ink-950` #00041C | 19.12 | text (4.5) | pass | `packages/ui/Card.tsx:48`, `packages/ui/cards/neon-field.ts:15`, `packages/ui/ToastCard.tsx:37` |
| white on night | both | `white` #FFFFFF | `ink-950` #00041C | 20.31 | text (4.5) | pass | `packages/ui/charts/StatCard.tsx:54` |
| table cell on stripe | both | `silver-100` #F6F6F6 | `ink-900` #14182E | 16.20 | text (4.5) | pass | `packages/ui/DataTable.tsx:44`, `packages/ui/DataTable.tsx:53` |
| nav link on night | both | `silver-200` #ECECED | `ink-950` #00041C | 17.20 | text (4.5) | pass | `packages/ui/dropdown.ts:16` |
| nav link on hover | both | `silver-200` #ECECED | `ink-800` #25293D | 12.16 | text (4.5) | pass | `packages/ui/dropdown.ts:14` |
| body on night | both | `silver-300` #DFE0E1 | `ink-950` #00041C | 15.36 | text (4.5) | pass | `packages/ui/Card.tsx:48`, `packages/ui/Dialog.tsx:49`, `packages/ui/TabBar.tsx:36` |
| table head on ink-900 | both | `silver-300` #DFE0E1 | `ink-900` #14182E | 13.24 | text (4.5) | pass | `packages/ui/DataTable.tsx:35`, `packages/ui/DataTable.tsx:38` |
| caption on night | both | `silver-400` #CED0D1 | `ink-950` #00041C | 13.12 | text (4.5) | pass | `packages/ui/DataTable.tsx:47`, `packages/ui/charts/StatCard.tsx:57` |
| pager text on ink-900 | both | `silver-400` #CED0D1 | `ink-900` #14182E | 11.31 | text (4.5) | pass | `packages/ui/DataTable.tsx:51` |
| axis tick on night | both | `silver-500` #BEC0C2 | `ink-950` #00041C | 11.13 | text (4.5) | pass | `packages/ui/charts/NeonBarChart.tsx:64`, `packages/ui/charts/NeonLineChart.tsx:78` |
| placeholder on field well | both | `silver-500` #BEC0C2 | `ink-950` #00041C | 11.13 | text (4.5) | pass | `packages/ui/cards/neon-field.ts:16` |
| orange tone text on night | both | `orange-400` #FD9D40 | `ink-950` #00041C | 9.74 | text (4.5) | pass | `packages/ui/preset/tones.ts:123` |
| royal tone text on night | both | `royal-300` #80ACFC | `ink-950` #00041C | 8.92 | text (4.5) | pass | `packages/ui/preset/tones.ts:131` |
| carolina tone text on night | both | `carolina-400` #78BEF4 | `ink-950` #00041C | 10.12 | text (4.5) | pass | `packages/ui/preset/tones.ts:138` |
| leaf tone text on night | both | `leaf-400` #6FC26B | `ink-950` #00041C | 9.29 | text (4.5) | pass | `packages/ui/preset/tones.ts:145`, `packages/ui/charts/StatCard.tsx:72` |
| apple tone text on night | both | `apple-400` #FA4040 | `ink-950` #00041C | 5.68 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/Menu.web.tsx:63`, `packages/ui/audio/PlayerShell.tsx:34` |
| brick tone text on night | both | `orange-300` #FEBE80 | `ink-950` #00041C | 12.47 | text (4.5) | pass | `packages/ui/preset/tones.ts:160` |
| sort glyph carolina-300 | both | `carolina-300` #A5D4F8 | `ink-900` #14182E | 11.15 | ui (3) | pass | `packages/ui/DataTable.tsx:59` |
| sort glyph leaf-300 | both | `leaf-300` #9FD79D | `ink-900` #14182E | 10.57 | ui (3) | pass | `packages/ui/DataTable.tsx:60` |
| sort glyph apple-300 | both | `apple-300` #FC8080 | `ink-900` #14182E | 7.12 | ui (3) | pass | `packages/ui/DataTable.tsx:62` |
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
| night on orange face | both | `ink-950` #00041C | `orange-500` #FC7C00 | 7.76 | text (4.5) | pass | `packages/ui/preset/tones.ts:123`, `packages/ui/dropdown.ts:19` |
| white on royal face | both | `white` #FFFFFF | `royal-500` #0058F8 | 5.60 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/dropdown.ts:25`, `packages/ui/DataTable.tsx:58` |
| banner white on royal face | both | `ink-50` #F8F8F8 | `royal-500` #0058F8 | 5.27 | text (4.5) | pass | `packages/ui/preset/tones.ts:131`, `packages/ui/future/CircuitButton.tsx:48` |
| night on carolina face | both | `ink-950` #00041C | `carolina-500` #4BA8F0 | 7.89 | text (4.5) | pass | `packages/ui/preset/tones.ts:138`, `packages/ui/future/CircuitButton.tsx:47` |
| night on leaf face | both | `ink-950` #00041C | `leaf-500` #3FAE3A | 7.09 | text (4.5) | pass | `packages/ui/preset/tones.ts:145` |
| night on apple face | both | `ink-950` #00041C | `apple-500` #F80000 | 4.83 | text (4.5) | pass | `packages/ui/preset/tones.ts:153`, `packages/ui/Badge.tsx:113`, `packages/ui/dropdown.ts:28` |
| white on brick face | both | `white` #FFFFFF | `orange-800` #884300 | 7.37 | text (4.5) | pass | `packages/ui/preset/tones.ts:160`, `packages/ui/dropdown.ts:30` |
| banner white on brick face | both | `ink-50` #F8F8F8 | `orange-800` #884300 | 6.94 | text (4.5) | pass | `packages/ui/preset/tones.ts:160` |
| night on white face | both | `ink-950` #00041C | `ink-50` #F8F8F8 | 19.12 | text (4.5) | pass | `packages/ui/preset/tones.ts:167`, `packages/ui/Badge.tsx:113` |
| selected event: white on gold-700 | both | `white` #FFFFFF | `gold-700` #A35100 | 5.62 | text (4.5) | pass | token contract |
| selected event: white on forest-700 | both | `white` #FFFFFF | `forest-700` #2C7A29 | 5.35 | text (4.5) | pass | token contract |
| selected event: white on sky-700 | both | `white` #FFFFFF | `sky-700` #3577B0 | 4.75 | text (4.5) | pass | token contract |
| selected event: white on rose-700 | both | `white` #FFFFFF | `rose-700` #AE0000 | 7.50 | text (4.5) | pass | token contract |
| orange field edge | both | `orange-500` #FC7C00 | `ink-950` #00041C | 7.76 | ui (3) | pass | `packages/ui/preset/tones.ts:124`, `packages/ui/cards/neon-field.ts:38` |
| royal field edge | both | `royal-500` #0058F8 | `ink-950` #00041C | 3.63 | ui (3) | pass | `packages/ui/preset/tones.ts:132`, `packages/ui/cards/neon-field.ts:38` |
| carolina field edge | both | `carolina-500` #4BA8F0 | `ink-950` #00041C | 7.89 | ui (3) | pass | `packages/ui/preset/tones.ts:139`, `packages/ui/cards/neon-field.ts:38` |
| leaf field edge | both | `leaf-500` #3FAE3A | `ink-950` #00041C | 7.09 | ui (3) | pass | `packages/ui/preset/tones.ts:146`, `packages/ui/cards/neon-field.ts:38` |
| apple field edge | both | `apple-500` #F80000 | `ink-950` #00041C | 4.83 | ui (3) | pass | `packages/ui/preset/tones.ts:154`, `packages/ui/cards/neon-field.ts:38` |
| brick field edge | both | `orange-700` #A35100 | `ink-950` #00041C | 3.61 | ui (3) | pass | `packages/ui/preset/tones.ts:161`, `packages/ui/control-look.ts:54` |
| switch off: track edge | both | `silver-600` #A3A6AB | `ink-950` #00041C | 8.32 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:26` |
| switch off: thumb on track | both | `silver-400` #CED0D1 | `ink-900` #14182E | 11.31 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:26` |
| switch on: thumb keyline on orange-500 | both | `ink-950` #00041C | `orange-500` #FC7C00 | 7.76 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:25`, `packages/ui/cards/NeonSwitch.tsx:31` |
| switch on: thumb keyline on carolina-500 | both | `ink-950` #00041C | `carolina-500` #4BA8F0 | 7.89 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:25`, `packages/ui/cards/NeonSwitch.tsx:31` |
| switch on: thumb keyline on leaf-500 | both | `ink-950` #00041C | `leaf-500` #3FAE3A | 7.09 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:25`, `packages/ui/cards/NeonSwitch.tsx:31` |
| switch on: thumb keyline on apple-500 | both | `ink-950` #00041C | `apple-500` #F80000 | 4.83 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:25`, `packages/ui/cards/NeonSwitch.tsx:31` |
| switch on: thumb fill on royal-500 | both | `ink-50` #F8F8F8 | `royal-500` #0058F8 | 5.27 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:25`, `packages/ui/cards/NeonSwitch.tsx:31` |
| switch on: thumb fill on orange-800 | both | `ink-50` #F8F8F8 | `orange-800` #884300 | 6.94 | ui (3) | pass | `packages/ui/cards/NeonSwitch.tsx:25`, `packages/ui/cards/NeonSwitch.tsx:31` |
| checkbox off: box edge | both | `silver-500` #BEC0C2 | `ink-950` #00041C | 11.13 | ui (3) | pass | `packages/ui/cards/NeonCheckbox.tsx:24` |
| slider thumb on track | both | `ink-50` #F8F8F8 | `ink-950` #00041C | 19.12 | ui (3) | pass | `packages/ui/Slider.web.tsx:24`, `packages/ui/Slider.web.tsx:30` |
| chart series: orange | both | `orange-500` #FC7C00 | `ink-950` #00041C | 7.76 | ui (3) | pass | `packages/ui/preset/series.ts:21`, `packages/ui/charts/NeonLineChart.tsx:128` |
| chart series: royal | both | `royal-500` #0058F8 | `ink-950` #00041C | 3.63 | ui (3) | pass | `packages/ui/preset/series.ts:20`, `packages/ui/charts/NeonLineChart.tsx:128` |
| chart series: carolina | both | `carolina-500` #4BA8F0 | `ink-950` #00041C | 7.89 | ui (3) | pass | `packages/ui/preset/series.ts:20`, `packages/ui/charts/NeonLineChart.tsx:128` |
| chart series: leaf | both | `leaf-500` #3FAE3A | `ink-950` #00041C | 7.09 | ui (3) | pass | `packages/ui/preset/series.ts:21`, `packages/ui/charts/NeonLineChart.tsx:128` |
| chart series: apple | both | `apple-500` #F80000 | `ink-950` #00041C | 4.83 | ui (3) | pass | `packages/ui/preset/series.ts:21`, `packages/ui/charts/NeonLineChart.tsx:128` |
| chart series: brick | both | `orange-700` #A35100 | `ink-950` #00041C | 3.61 | ui (3) | pass | `packages/ui/preset/series.ts:10`, `packages/ui/preset/series.ts:22` |
| chart keyline: royal under orange | both | `royal-500` #0058F8 | `orange-500` #FC7C00 | 2.14 | decorative (0) | exempt | `packages/ui/preset/series.ts:75`, `packages/ui/charts/NeonLineChart.tsx:129`; the wordmark keyline under a stroke; the stroke against night carries the data |
| night facade border | both | `ink-800` #25293D | `ink-950` #00041C | 1.41 | decorative (0) | exempt | `packages/ui/DataTable.tsx:30`, `packages/ui/SegmentedControl.web.tsx:13`, `packages/ui/charts/StoryPanel.tsx:8`; container keylines; the selected segment face and cell text identify content |
| night control keyline | both | `ink-700` #3C3F51 | `ink-950` #00041C | 1.96 | decorative (0) | exempt | `packages/ui/DataTable.tsx:52`, `packages/ui/cards/neon-field.ts:26`; frame around a control whose glyph or label (white / silver-100 / silver-300) identifies it |
| outline knock-out | light | `surface` #F3F4F4 | `surface` #F3F4F4 | 1.00 | decorative (0) | exempt | `packages/ui/text-effects/OutlineText.tsx:63`; fills the glyph face with the surface; the outline stroke carries the text |
| outline knock-out | dark | `surface` #00041C | `surface` #00041C | 1.00 | decorative (0) | exempt | `packages/ui/text-effects/OutlineText.tsx:63`; fills the glyph face with the surface; the outline stroke carries the text |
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
| disabled label | both | `ink-400` #90929C | `ink-950` #00041C | 6.55 | disabled (0) | exempt | `packages/ui/Button.tsx:48`, `packages/ui/IconButton.tsx:79`, `packages/ui/neon/NeonChevron.tsx:55`, `packages/ui/audio/PlayerShell.tsx:123`; inactive control |
| disabled slider icon | both | `ink-700` #3C3F51 | `ink-950` #00041C | 1.96 | disabled (0) | exempt | `packages/ui/cards/CardSlider.shared.tsx:159`; inactive control |

<!-- contrast:usage:end -->

### Token contract

<!-- contrast:contract:start -->

| Pair | Mode | Foreground | Background | Ratio | Role (min) | Result | Where used |
|---|---|---|---|---:|---|---|---|
| contract:text/bg | light | `text` #000000 | `bg` #F3F4F4 | 19.06 | text (4.5) | pass | token contract |
| contract:text/bg | dark | `text` #F8F8F8 | `bg` #00041C | 19.12 | text (4.5) | pass | token contract |
| contract:text/surface | light | `text` #000000 | `surface` #F3F4F4 | 19.06 | text (4.5) | pass | token contract |
| contract:text/surface | dark | `text` #F8F8F8 | `surface` #00041C | 19.12 | text (4.5) | pass | token contract |
| contract:text/surface-raised | light | `text` #000000 | `surface-raised` #FFFFFF | 21.00 | text (4.5) | pass | token contract |
| contract:text/surface-raised | dark | `text` #F8F8F8 | `surface-raised` #0A1230 | 17.31 | text (4.5) | pass | token contract |
| contract:text/surface-sunken | light | `text` #000000 | `surface-sunken` #EBECED | 17.75 | text (4.5) | pass | token contract |
| contract:text/surface-sunken | dark | `text` #F8F8F8 | `surface-sunken` #000212 | 19.44 | text (4.5) | pass | token contract |
| contract:text-muted/bg | light | `text-muted` #61656A | `bg` #F3F4F4 | 5.33 | text (4.5) | pass | token contract |
| contract:text-muted/bg | dark | `text-muted` #BEC0C2 | `bg` #00041C | 11.13 | text (4.5) | pass | token contract |
| contract:text-muted/surface | light | `text-muted` #61656A | `surface` #F3F4F4 | 5.33 | text (4.5) | pass | token contract |
| contract:text-muted/surface | dark | `text-muted` #BEC0C2 | `surface` #00041C | 11.13 | text (4.5) | pass | token contract |
| contract:text-muted/surface-raised | light | `text-muted` #61656A | `surface-raised` #FFFFFF | 5.87 | text (4.5) | pass | token contract |
| contract:text-muted/surface-raised | dark | `text-muted` #BEC0C2 | `surface-raised` #0A1230 | 10.08 | text (4.5) | pass | token contract |
| contract:text-muted/surface-sunken | light | `text-muted` #61656A | `surface-sunken` #EBECED | 4.96 | text (4.5) | pass | token contract |
| contract:text-muted/surface-sunken | dark | `text-muted` #BEC0C2 | `surface-sunken` #000212 | 11.31 | text (4.5) | pass | token contract |
| contract:text-secondary/bg | light | `text-secondary` #484C51 | `bg` #F3F4F4 | 7.85 | text (4.5) | pass | token contract |
| contract:text-secondary/bg | dark | `text-secondary` #BEC0C2 | `bg` #00041C | 11.13 | text (4.5) | pass | token contract |
| contract:text-secondary/surface | light | `text-secondary` #484C51 | `surface` #F3F4F4 | 7.85 | text (4.5) | pass | token contract |
| contract:text-secondary/surface | dark | `text-secondary` #BEC0C2 | `surface` #00041C | 11.13 | text (4.5) | pass | token contract |
| contract:text-secondary/surface-raised | light | `text-secondary` #484C51 | `surface-raised` #FFFFFF | 8.65 | text (4.5) | pass | token contract |
| contract:text-secondary/surface-raised | dark | `text-secondary` #BEC0C2 | `surface-raised` #0A1230 | 10.08 | text (4.5) | pass | token contract |
| contract:text-secondary/surface-sunken | light | `text-secondary` #484C51 | `surface-sunken` #EBECED | 7.31 | text (4.5) | pass | token contract |
| contract:text-secondary/surface-sunken | dark | `text-secondary` #BEC0C2 | `surface-sunken` #000212 | 11.31 | text (4.5) | pass | token contract |
| contract:primary/bg | light | `primary` #A35100 | `bg` #F3F4F4 | 5.10 | text (4.5) | pass | token contract |
| contract:primary/bg | dark | `primary` #FC7C00 | `bg` #00041C | 7.76 | text (4.5) | pass | token contract |
| contract:primary/surface | light | `primary` #A35100 | `surface` #F3F4F4 | 5.10 | text (4.5) | pass | token contract |
| contract:primary/surface | dark | `primary` #FC7C00 | `surface` #00041C | 7.76 | text (4.5) | pass | token contract |
| contract:primary/surface-raised | light | `primary` #A35100 | `surface-raised` #FFFFFF | 5.62 | text (4.5) | pass | token contract |
| contract:primary/surface-raised | dark | `primary` #FC7C00 | `surface-raised` #0A1230 | 7.02 | text (4.5) | pass | token contract |
| contract:primary/surface-sunken | light | `primary` #A35100 | `surface-sunken` #EBECED | 4.75 | text (4.5) | pass | token contract |
| contract:primary/surface-sunken | dark | `primary` #FC7C00 | `surface-sunken` #000212 | 7.88 | text (4.5) | pass | token contract |
| contract:accent/bg | light | `accent` #0058F8 | `bg` #F3F4F4 | 5.08 | text (4.5) | pass | token contract |
| contract:accent/bg | dark | `accent` #4BA8F0 | `bg` #00041C | 7.89 | text (4.5) | pass | token contract |
| contract:accent/surface | light | `accent` #0058F8 | `surface` #F3F4F4 | 5.08 | text (4.5) | pass | token contract |
| contract:accent/surface | dark | `accent` #4BA8F0 | `surface` #00041C | 7.89 | text (4.5) | pass | token contract |
| contract:accent/surface-raised | light | `accent` #0058F8 | `surface-raised` #FFFFFF | 5.60 | text (4.5) | pass | token contract |
| contract:accent/surface-raised | dark | `accent` #4BA8F0 | `surface-raised` #0A1230 | 7.14 | text (4.5) | pass | token contract |
| contract:accent/surface-sunken | light | `accent` #0058F8 | `surface-sunken` #EBECED | 4.73 | text (4.5) | pass | token contract |
| contract:accent/surface-sunken | dark | `accent` #4BA8F0 | `surface-sunken` #000212 | 8.02 | text (4.5) | pass | token contract |
| contract:success/bg | light | `success` #2C7A29 | `bg` #F3F4F4 | 4.86 | text (4.5) | pass | token contract |
| contract:success/bg | dark | `success` #3FAE3A | `bg` #00041C | 7.09 | text (4.5) | pass | token contract |
| contract:success/surface | light | `success` #2C7A29 | `surface` #F3F4F4 | 4.86 | text (4.5) | pass | token contract |
| contract:success/surface | dark | `success` #3FAE3A | `surface` #00041C | 7.09 | text (4.5) | pass | token contract |
| contract:success/surface-raised | light | `success` #2C7A29 | `surface-raised` #FFFFFF | 5.35 | text (4.5) | pass | token contract |
| contract:success/surface-raised | dark | `success` #3FAE3A | `surface-raised` #0A1230 | 6.42 | text (4.5) | pass | token contract |
| contract:success/surface-sunken | light | `success` #2C7A29 | `surface-sunken` #EBECED | 4.53 | text (4.5) | pass | token contract |
| contract:success/surface-sunken | dark | `success` #3FAE3A | `surface-sunken` #000212 | 7.20 | text (4.5) | pass | token contract |
| contract:danger/bg | light | `danger` #D50000 | `bg` #F3F4F4 | 4.98 | text (4.5) | pass | token contract |
| contract:danger/bg | dark | `danger` #FA4040 | `bg` #00041C | 5.68 | text (4.5) | pass | token contract |
| contract:danger/surface | light | `danger` #D50000 | `surface` #F3F4F4 | 4.98 | text (4.5) | pass | token contract |
| contract:danger/surface | dark | `danger` #FA4040 | `surface` #00041C | 5.68 | text (4.5) | pass | token contract |
| contract:danger/surface-raised | light | `danger` #D50000 | `surface-raised` #FFFFFF | 5.48 | text (4.5) | pass | token contract |
| contract:danger/surface-raised | dark | `danger` #FA4040 | `surface-raised` #0A1230 | 5.14 | text (4.5) | pass | token contract |
| contract:danger/surface-sunken | light | `danger` #D50000 | `surface-sunken` #EBECED | 4.64 | text (4.5) | pass | token contract |
| contract:danger/surface-sunken | dark | `danger` #FA4040 | `surface-sunken` #000212 | 5.77 | text (4.5) | pass | token contract |
| contract:info/bg | light | `info` #295D8E | `bg` #F3F4F4 | 6.25 | text (4.5) | pass | token contract |
| contract:info/bg | dark | `info` #4BA8F0 | `bg` #00041C | 7.89 | text (4.5) | pass | token contract |
| contract:info/surface | light | `info` #295D8E | `surface` #F3F4F4 | 6.25 | text (4.5) | pass | token contract |
| contract:info/surface | dark | `info` #4BA8F0 | `surface` #00041C | 7.89 | text (4.5) | pass | token contract |
| contract:info/surface-raised | light | `info` #295D8E | `surface-raised` #FFFFFF | 6.88 | text (4.5) | pass | token contract |
| contract:info/surface-raised | dark | `info` #4BA8F0 | `surface-raised` #0A1230 | 7.14 | text (4.5) | pass | token contract |
| contract:info/surface-sunken | light | `info` #295D8E | `surface-sunken` #EBECED | 5.82 | text (4.5) | pass | token contract |
| contract:info/surface-sunken | dark | `info` #4BA8F0 | `surface-sunken` #000212 | 8.02 | text (4.5) | pass | token contract |
| contract:on-primary/primary | light | `on-primary` #FFFFFF | `primary` #A35100 | 5.62 | text (4.5) | pass | token contract |
| contract:on-primary/primary | dark | `on-primary` #00041C | `primary` #FC7C00 | 7.76 | text (4.5) | pass | token contract |
| contract:on-primary/primary-pressed | light | `on-primary` #FFFFFF | `primary-pressed` #884300 | 7.37 | text (4.5) | pass | token contract |
| contract:on-primary/primary-pressed | dark | `on-primary` #00041C | `primary-pressed` #FD9D40 | 9.74 | text (4.5) | pass | token contract |
| contract:on-cta/cta | light | `on-cta` #000000 | `cta` #FC7C00 | 8.02 | text (4.5) | pass | token contract |
| contract:on-cta/cta | dark | `on-cta` #00041C | `cta` #FC7C00 | 7.76 | text (4.5) | pass | token contract |
| contract:on-cta/cta-pressed | light | `on-cta` #000000 | `cta-pressed` #FD9D40 | 10.07 | text (4.5) | pass | token contract |
| contract:on-cta/cta-pressed | dark | `on-cta` #00041C | `cta-pressed` #FD9D40 | 9.74 | text (4.5) | pass | token contract |
| contract:on-accent/accent | light | `on-accent` #FFFFFF | `accent` #0058F8 | 5.60 | text (4.5) | pass | token contract |
| contract:on-accent/accent | dark | `on-accent` #00041C | `accent` #4BA8F0 | 7.89 | text (4.5) | pass | token contract |
| contract:on-accent/accent-pressed | light | `on-accent` #FFFFFF | `accent-pressed` #004CD9 | 6.92 | text (4.5) | pass | token contract |
| contract:on-accent/accent-pressed | dark | `on-accent` #00041C | `accent-pressed` #78BEF4 | 10.12 | text (4.5) | pass | token contract |
| contract:on-success/success | light | `on-success` #FFFFFF | `success` #2C7A29 | 5.35 | text (4.5) | pass | token contract |
| contract:on-success/success | dark | `on-success` #00041C | `success` #3FAE3A | 7.09 | text (4.5) | pass | token contract |
| contract:on-danger/danger | light | `on-danger` #FFFFFF | `danger` #D50000 | 5.48 | text (4.5) | pass | token contract |
| contract:on-danger/danger | dark | `on-danger` #00041C | `danger` #FA4040 | 5.68 | text (4.5) | pass | token contract |
| contract:on-info/info | light | `on-info` #FFFFFF | `info` #295D8E | 6.88 | text (4.5) | pass | token contract |
| contract:on-info/info | dark | `on-info` #00041C | `info` #4BA8F0 | 7.89 | text (4.5) | pass | token contract |
| contract:text-inverse/text | light | `text-inverse` #F8F8F8 | `text` #000000 | 19.77 | text (4.5) | pass | token contract |
| contract:text-inverse/text | dark | `text-inverse` #00041C | `text` #F8F8F8 | 19.12 | text (4.5) | pass | token contract |
| contract:tone-orange-text/bg | light | `tone-orange-text` #884300 | `bg` #F3F4F4 | 6.69 | text (4.5) | pass | token contract |
| contract:tone-orange-text/bg | dark | `tone-orange-text` #FD9D40 | `bg` #00041C | 9.74 | text (4.5) | pass | token contract |
| contract:tone-orange-text/surface | light | `tone-orange-text` #884300 | `surface` #F3F4F4 | 6.69 | text (4.5) | pass | token contract |
| contract:tone-orange-text/surface | dark | `tone-orange-text` #FD9D40 | `surface` #00041C | 9.74 | text (4.5) | pass | token contract |
| contract:tone-orange-text/surface-raised | light | `tone-orange-text` #884300 | `surface-raised` #FFFFFF | 7.37 | text (4.5) | pass | token contract |
| contract:tone-orange-text/surface-raised | dark | `tone-orange-text` #FD9D40 | `surface-raised` #0A1230 | 8.82 | text (4.5) | pass | token contract |
| contract:tone-orange-text/surface-sunken | light | `tone-orange-text` #884300 | `surface-sunken` #EBECED | 6.23 | text (4.5) | pass | token contract |
| contract:tone-orange-text/surface-sunken | dark | `tone-orange-text` #FD9D40 | `surface-sunken` #000212 | 9.90 | text (4.5) | pass | token contract |
| contract:tone-royal-text/bg | light | `tone-royal-text` #004CD9 | `bg` #F3F4F4 | 6.28 | text (4.5) | pass | token contract |
| contract:tone-royal-text/bg | dark | `tone-royal-text` #80ACFC | `bg` #00041C | 8.92 | text (4.5) | pass | token contract |
| contract:tone-royal-text/surface | light | `tone-royal-text` #004CD9 | `surface` #F3F4F4 | 6.28 | text (4.5) | pass | token contract |
| contract:tone-royal-text/surface | dark | `tone-royal-text` #80ACFC | `surface` #00041C | 8.92 | text (4.5) | pass | token contract |
| contract:tone-royal-text/surface-raised | light | `tone-royal-text` #004CD9 | `surface-raised` #FFFFFF | 6.92 | text (4.5) | pass | token contract |
| contract:tone-royal-text/surface-raised | dark | `tone-royal-text` #80ACFC | `surface-raised` #0A1230 | 8.08 | text (4.5) | pass | token contract |
| contract:tone-royal-text/surface-sunken | light | `tone-royal-text` #004CD9 | `surface-sunken` #EBECED | 5.85 | text (4.5) | pass | token contract |
| contract:tone-royal-text/surface-sunken | dark | `tone-royal-text` #80ACFC | `surface-sunken` #000212 | 9.07 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/bg | light | `tone-carolina-text` #295D8E | `bg` #F3F4F4 | 6.25 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/bg | dark | `tone-carolina-text` #78BEF4 | `bg` #00041C | 10.12 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/surface | light | `tone-carolina-text` #295D8E | `surface` #F3F4F4 | 6.25 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/surface | dark | `tone-carolina-text` #78BEF4 | `surface` #00041C | 10.12 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/surface-raised | light | `tone-carolina-text` #295D8E | `surface-raised` #FFFFFF | 6.88 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/surface-raised | dark | `tone-carolina-text` #78BEF4 | `surface-raised` #0A1230 | 9.17 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/surface-sunken | light | `tone-carolina-text` #295D8E | `surface-sunken` #EBECED | 5.82 | text (4.5) | pass | token contract |
| contract:tone-carolina-text/surface-sunken | dark | `tone-carolina-text` #78BEF4 | `surface-sunken` #000212 | 10.29 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/bg | light | `tone-leaf-text` #225E1F | `bg` #F3F4F4 | 7.09 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/bg | dark | `tone-leaf-text` #6FC26B | `bg` #00041C | 9.29 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/surface | light | `tone-leaf-text` #225E1F | `surface` #F3F4F4 | 7.09 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/surface | dark | `tone-leaf-text` #6FC26B | `surface` #00041C | 9.29 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/surface-raised | light | `tone-leaf-text` #225E1F | `surface-raised` #FFFFFF | 7.81 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/surface-raised | dark | `tone-leaf-text` #6FC26B | `surface-raised` #0A1230 | 8.41 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/surface-sunken | light | `tone-leaf-text` #225E1F | `surface-sunken` #EBECED | 6.60 | text (4.5) | pass | token contract |
| contract:tone-leaf-text/surface-sunken | dark | `tone-leaf-text` #6FC26B | `surface-sunken` #000212 | 9.44 | text (4.5) | pass | token contract |
| contract:tone-apple-text/bg | light | `tone-apple-text` #AE0000 | `bg` #F3F4F4 | 6.81 | text (4.5) | pass | token contract |
| contract:tone-apple-text/bg | dark | `tone-apple-text` #FA4040 | `bg` #00041C | 5.68 | text (4.5) | pass | token contract |
| contract:tone-apple-text/surface | light | `tone-apple-text` #AE0000 | `surface` #F3F4F4 | 6.81 | text (4.5) | pass | token contract |
| contract:tone-apple-text/surface | dark | `tone-apple-text` #FA4040 | `surface` #00041C | 5.68 | text (4.5) | pass | token contract |
| contract:tone-apple-text/surface-raised | light | `tone-apple-text` #AE0000 | `surface-raised` #FFFFFF | 7.50 | text (4.5) | pass | token contract |
| contract:tone-apple-text/surface-raised | dark | `tone-apple-text` #FA4040 | `surface-raised` #0A1230 | 5.14 | text (4.5) | pass | token contract |
| contract:tone-apple-text/surface-sunken | light | `tone-apple-text` #AE0000 | `surface-sunken` #EBECED | 6.34 | text (4.5) | pass | token contract |
| contract:tone-apple-text/surface-sunken | dark | `tone-apple-text` #FA4040 | `surface-sunken` #000212 | 5.77 | text (4.5) | pass | token contract |
| contract:tone-brick-text/bg | light | `tone-brick-text` #602F00 | `bg` #F3F4F4 | 10.01 | text (4.5) | pass | token contract |
| contract:tone-brick-text/bg | dark | `tone-brick-text` #FEBE80 | `bg` #00041C | 12.47 | text (4.5) | pass | token contract |
| contract:tone-brick-text/surface | light | `tone-brick-text` #602F00 | `surface` #F3F4F4 | 10.01 | text (4.5) | pass | token contract |
| contract:tone-brick-text/surface | dark | `tone-brick-text` #FEBE80 | `surface` #00041C | 12.47 | text (4.5) | pass | token contract |
| contract:tone-brick-text/surface-raised | light | `tone-brick-text` #602F00 | `surface-raised` #FFFFFF | 11.03 | text (4.5) | pass | token contract |
| contract:tone-brick-text/surface-raised | dark | `tone-brick-text` #FEBE80 | `surface-raised` #0A1230 | 11.29 | text (4.5) | pass | token contract |
| contract:tone-brick-text/surface-sunken | light | `tone-brick-text` #602F00 | `surface-sunken` #EBECED | 9.32 | text (4.5) | pass | token contract |
| contract:tone-brick-text/surface-sunken | dark | `tone-brick-text` #FEBE80 | `surface-sunken` #000212 | 12.67 | text (4.5) | pass | token contract |
| contract:focus/bg | light | `focus` #0058F8 | `bg` #F3F4F4 | 5.08 | ui (3) | pass | token contract |
| contract:focus/bg | dark | `focus` #4BA8F0 | `bg` #00041C | 7.89 | ui (3) | pass | token contract |
| contract:focus/surface | light | `focus` #0058F8 | `surface` #F3F4F4 | 5.08 | ui (3) | pass | token contract |
| contract:focus/surface | dark | `focus` #4BA8F0 | `surface` #00041C | 7.89 | ui (3) | pass | token contract |
| contract:focus/surface-raised | light | `focus` #0058F8 | `surface-raised` #FFFFFF | 5.60 | ui (3) | pass | token contract |
| contract:focus/surface-raised | dark | `focus` #4BA8F0 | `surface-raised` #0A1230 | 7.14 | ui (3) | pass | token contract |
| contract:focus/surface-sunken | light | `focus` #0058F8 | `surface-sunken` #EBECED | 4.73 | ui (3) | pass | token contract |
| contract:focus/surface-sunken | dark | `focus` #4BA8F0 | `surface-sunken` #000212 | 8.02 | ui (3) | pass | token contract |
| contract:border-strong/bg | light | `border-strong` #0058F8 | `bg` #F3F4F4 | 5.08 | ui (3) | pass | token contract |
| contract:border-strong/bg | dark | `border-strong` #4082FA | `bg` #00041C | 5.60 | ui (3) | pass | token contract |
| contract:border-strong/surface | light | `border-strong` #0058F8 | `surface` #F3F4F4 | 5.08 | ui (3) | pass | token contract |
| contract:border-strong/surface | dark | `border-strong` #4082FA | `surface` #00041C | 5.60 | ui (3) | pass | token contract |
| contract:border-strong/surface-raised | light | `border-strong` #0058F8 | `surface-raised` #FFFFFF | 5.60 | ui (3) | pass | token contract |
| contract:border-strong/surface-raised | dark | `border-strong` #4082FA | `surface-raised` #0A1230 | 5.07 | ui (3) | pass | token contract |
| contract:border-strong/surface-sunken | light | `border-strong` #0058F8 | `surface-sunken` #EBECED | 4.73 | ui (3) | pass | token contract |
| contract:border-strong/surface-sunken | dark | `border-strong` #4082FA | `surface-sunken` #000212 | 5.69 | ui (3) | pass | token contract |
| contract:structure/bg | light | `structure` #0058F8 | `bg` #F3F4F4 | 5.08 | ui (3) | pass | token contract |
| contract:structure/bg | dark | `structure` #0058F8 | `bg` #00041C | 3.63 | ui (3) | pass | token contract |
| contract:structure/surface | light | `structure` #0058F8 | `surface` #F3F4F4 | 5.08 | ui (3) | pass | token contract |
| contract:structure/surface | dark | `structure` #0058F8 | `surface` #00041C | 3.63 | ui (3) | pass | token contract |
| contract:structure/surface-raised | light | `structure` #0058F8 | `surface-raised` #FFFFFF | 5.60 | ui (3) | pass | token contract |
| contract:structure/surface-raised | dark | `structure` #0058F8 | `surface-raised` #0A1230 | 3.28 | ui (3) | pass | token contract |
| contract:structure/surface-sunken | light | `structure` #0058F8 | `surface-sunken` #EBECED | 4.73 | ui (3) | pass | token contract |
| contract:structure/surface-sunken | dark | `structure` #0058F8 | `surface-sunken` #000212 | 3.69 | ui (3) | pass | token contract |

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
