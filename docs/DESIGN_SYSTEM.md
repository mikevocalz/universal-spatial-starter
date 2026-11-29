# ATELIER design system: starter tokens

Status: the tokens ATELIER starts from. `packages/theme/tokens.ts` is the only source of colour, type, space and motion values; `theme.css` and `theme-native.css` are generated from it by `node packages/theme/build-css.mjs`. W1 sets the ATELIER art direction (warm editorial: travertine, limewash, bouclé, walnut, oak and brushed brass, per the master prompt §1a) and replaces the palette below. Until then this file describes what ships today, so a screen built now reads the semantic roles and picks up the new palette when W1 lands.

Every colour pair a component draws is measured in `packages/theme/contrast.ts` (law 10: a token without a measurement does not exist). `docs/design/CONTRAST.md` has the full table.

## Principles

- Semantic roles before raw steps. Components read `bg`, `surface-raised`, `text`, `text-muted`, `cta`, `accent`, `border`, `focus`, `danger` and the rest of `semantic`. A raw step such as `orange-700` appears only in the token file or a measured tone table.
- Light is the default scheme, and the app follows the system setting (decision 12). Both schemes ship: every semantic token is a `{ light, dark }` pair, emitted as `light-dark()` on web and as Uniwind theme blocks on native.
- Square corners. Every step of the Tailwind radius scale is 0. `rounded-soft` (0.625rem) is opt-in through a component's `rounded` prop, and `full` stays a circle for status dots and loaders.
- No glow in the light scheme. `glow` and `glow-hot` are fully transparent in light and draw only on dark surfaces.

## Colour

### Families

Five hue families, each an 11-step scale (50 to 950) built around its 500 anchor: `orange`, `royal`, `carolina`, `leaf`, `apple`. Two neutrals: `silver` (cool light greys) and `ink` (white `#F8F8F8` down to the night keyline `#00041C`).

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
| `bg`, `surface` | `stone-50` | night |
| `surface-raised` | white | #0A1230 |
| `surface-sunken` | `stone-100` | #000212 |
| `text` | `mono-black` | ink white |
| `text-muted` | `stone-600` | silver |
| `text-secondary` | `stone-700` | silver |
| `cta` | `orange-500` | brand orange |
| `on-cta` | `mono-black` | night |
| `accent` | `royal-500` | carolina |
| `border` | `stone-200` | #1A2E6E |
| `focus` | `royal-500` | carolina |
| `danger` | `apple-600` | `apple-400` |
| `success` | `leaf-700` | brand leaf |
| `info` | `carolina-800` | carolina |

In light, orange is a face only. `orange-500` carries black text on a button and is never text, icon or line on a light surface (2.38:1 on `stone-50`, a forbidden row below). Links use `accent` and emphasis uses `text`.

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

Two families: Archivo Black (`display`) for headlines and Space Grotesk (`sans`) for everything else. W1 picks the ATELIER pair, two families at most.

Mobile ramp, in points at the default Dynamic Type size; the OS scales it up to XXL:

| Token | Family | Size / line (pt) | Weight |
| --- | --- | --- | --- |
| `type-station` | display | 34 / 38 | 400 |
| `type-title` | sans | 24 / 30 | 700 |
| `type-body` | sans | 17 / 24 | 400 |
| `type-body-strong` | sans | 17 / 24 | 600 |
| `type-label` | sans | 15 / 20 | 500 |
| `type-caption` | sans | 13 / 18 | 400 |
| `type-tag` | sans | 14 / 18, tracking 0.18em | 600 |

Sentence case everywhere, including buttons. Nothing is set below 13 pt. `type-station` is the one display use per screen; the `display-*` web scale in `tokens.ts` serves the site. Prices and timers use tabular figures (`fontVariant: ['tabular-nums']`).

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
