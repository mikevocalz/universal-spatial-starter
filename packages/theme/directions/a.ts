/**
 * Direction A, "Sample book" (docs/design/directions/a.md): ATELIER as a bound
 * swatch book you can sit on. A theme variant, not a fork: it redeclares the
 * app's semantic roles inside `[data-direction='a']` (emitted by
 * `directions/build.mjs` into `directions/a.css`), so every `@acme/ui`
 * component and every `bg-bg` / `text-text` class picks the direction up
 * without new utilities.
 *
 * Every value is drawn from a photograph in the asset pack:
 * - ground: the cool white of a sample card, cooler than the travertine the
 *   store uses today, so the cloth photographs carry the warmth;
 * - accent: Sage wool, the pack's one green cloth. `#78876B` is the mean of
 *   `swatches/sage-wool-512.webp`; `sageInk` is its darker fibre, deep enough
 *   to read as text;
 * - night: Charcoal felt (`swatches/charcoal-felt`, mean `#3A3A3C`), taken
 *   darker for a ground that holds every text pair.
 */
export const sampleBook = {
  card: '#F4F5F3',
  sheet: '#FFFFFF',
  well: '#E6E8E4',
  rule: '#CDD1CA',
  ink: '#111312',
  inkSoft: '#3A3F3B',
  muted: '#555B55',
  sage: '#78876B',
  sageInk: '#3F4C38',
  sageFocus: '#5D6D52',
  feltGround: '#18191A',
  feltSheet: '#222326',
  feltWell: '#0F1011',
  feltRule: '#36383C',
  feltRuleStrong: '#8C9089',
  chalk: '#EEEFEC',
  chalkSoft: '#C9CCC6',
  chalkMuted: '#A5A9A2',
  sageNight: '#A3B394',
  sageNightInk: '#B9C7AC',
} as const;

const s = sampleBook;

/** Semantic roles this direction redeclares; anything not listed keeps the app's value. */
export const direction = {
  id: 'a',
  colors: {
    bg: { light: s.card, dark: s.feltGround },
    surface: { light: s.card, dark: s.feltGround },
    'surface-raised': { light: s.sheet, dark: s.feltSheet },
    'surface-sunken': { light: s.well, dark: s.feltWell },
    text: { light: s.ink, dark: s.chalk },
    'text-muted': { light: s.muted, dark: s.chalkMuted },
    'text-secondary': { light: s.inkSoft, dark: s.chalkSoft },
    'text-inverse': { light: s.sheet, dark: s.feltGround },
    /** The one filled action: a block of sage wool with ink on it, like a sample-card tab. */
    cta: { light: s.sage, dark: s.sageNight },
    'cta-pressed': { light: s.sageFocus, dark: s.sageNightInk },
    'on-cta': { light: s.ink, dark: s.feltGround },
    accent: { light: s.sageInk, dark: s.sageNightInk },
    'accent-pressed': { light: s.ink, dark: s.chalk },
    'on-accent': { light: s.sheet, dark: s.feltGround },
    primary: { light: s.sageInk, dark: s.sageNight },
    'on-primary': { light: s.sheet, dark: s.feltGround },
    structure: { light: s.sage, dark: s.sageNight },
    border: { light: s.rule, dark: s.feltRule },
    'border-strong': { light: s.muted, dark: s.feltRuleStrong },
    focus: { light: s.sageFocus, dark: s.sageNightInk },
  },
  /**
   * Faces, as next/font variables set on the direction layout.
   * - display and text: Anybody (Etcetera Type, OFL), one variable family with
   *   a width axis from 50 to 150. Set at 130 to 150 for the cloth names and
   *   the wordmark, it reads like the stamped index tabs of a sample book; at
   *   100 it is a plain grotesque for reading.
   * - mono: IBM Plex Mono (OFL) for the specification line on each card: the
   *   family, the count, the dimensions, the price. Tabular by construction,
   *   so a column of prices aligns.
   */
  fonts: {
    display: "var(--font-anybody), 'Arial', sans-serif",
    sans: "var(--font-anybody), 'Arial', sans-serif",
    mono: "var(--font-plex-mono), ui-monospace, 'Menlo', monospace",
  },
} as const;
