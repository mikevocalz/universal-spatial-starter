/**
 * @acme/theme — the single token source (PROMPT-2).
 * The starter palette (orange, royal blue, carolina blue, leaf green, apple
 * red) feeds the kit's tone presets and charts; ATELIER's semantic roles come
 * from `atelier` through the chosen role map. Light and dark are both
 * designed; the system setting picks.
 *
 * `build-css.mjs` emits theme.css (web/storybook, Tailwind v4 `@theme` with
 * light-dark()) and theme-native.css (mobile, Uniwind `@variant` theme blocks)
 * from the tokens below, and role-maps.css for the labs routes. TS consumers (Skia, charts,
 * programmatic color math) import these exports directly.
 * No hex values exist outside this file.
 */

// ---- primitive palettes -----------------------------------------------------
// Every 500 step is an anchor colour. Lighter steps mix toward white, darker
// steps toward the night keyline, so each family keeps its hue at every step.

/** Palette anchors: the 500 step of each family, plus night, white and silver. */
export const brand = {
  /** primary orange */
  orange: '#FC7C00',
  /** a deeper orange, for shadows */
  orangeDeep: '#FC6C00',
  /** structure blue */
  royal: '#0058F8',
  /** light blue; lifted from #0080FC so it holds AA as text on night */
  carolina: '#4BA8F0',
  /** apple red */
  apple: '#F80000',
  /** leaf green, brightened from #2C7824 so it holds AA on night */
  leaf: '#3FAE3A',
  /** keyline and the dark base background, used instead of pure black */
  night: '#00041C',
  /** text on night */
  white: '#F8F8F8',
  /** sparing neutral */
  silver: '#BEC0C2',
} as const;

const orange = {
  50: '#FFF7F0', 100: '#FFEDDB', 200: '#FED8B3', 300: '#FEBE80', 400: '#FD9D40',
  500: '#FC7C00', 600: '#D96B00', 700: '#A35100', 800: '#884300', 900: '#602F00', 950: '#3C1E00',
} as const;
const royal = {
  50: '#F0F5FF', 100: '#DBE8FE', 200: '#B3CDFD', 300: '#80ACFC', 400: '#4082FA',
  500: '#0058F8', 600: '#004CD9', 700: '#003FB6', 800: '#003193', 900: '#002470', 950: '#001851',
} as const;
const carolina = {
  50: '#F4FAFE', 100: '#E6F3FD', 200: '#C9E5FB', 300: '#A5D4F8', 400: '#78BEF4',
  500: '#4BA8F0', 600: '#4191D2', 700: '#3577B0', 800: '#295D8E', 900: '#1D426D', 950: '#122B4F',
} as const;
const leaf = {
  50: '#F3FAF3', 100: '#E4F4E3', 200: '#C5E7C4', 300: '#9FD79D', 400: '#6FC26B',
  500: '#3FAE3A', 600: '#369632', 700: '#2C7A29', 800: '#225E1F', 900: '#184216', 950: '#0F2A0E',
} as const;
const apple = {
  50: '#FFF0F0', 100: '#FEDBDB', 200: '#FDB3B3', 300: '#FC8080', 400: '#FA4040',
  500: '#F80000', 600: '#D50000', 700: '#AE0000', 800: '#860000', 900: '#5E0000', 950: '#3C0000',
} as const;
const silver = {
  50: '#FBFBFB', 100: '#F6F6F6', 200: '#ECECED', 300: '#DFE0E1', 400: '#CED0D1',
  500: '#BEC0C2', 600: '#A3A6AB', 700: '#858890', 800: '#676A76', 900: '#484B5B', 950: '#2E3144',
} as const;
/** Neutrals: banner white (#F8F8F8) down to the keyline night (#00041C). */
const ink = {
  50: '#F8F8F8', 100: '#ECECED', 200: '#D8D8DB', 300: '#B5B6BD', 400: '#90929C',
  500: '#70727F', 600: '#545767', 700: '#3C3F51', 800: '#25293D', 900: '#14182E', 950: '#00041C',
} as const;

/**
 * Stone neutrals: a cool, slightly blue-grey scale. 50 is the light page.
 * docs/DESIGN_SYSTEM.md "Stone" gives each step's role.
 */
export const stone = {
  50: '#F3F4F4', 100: '#EBECED', 200: '#D2D4D6', 300: '#B8BBBE', 400: '#9A9EA2',
  500: '#7C8085', 600: '#61656A', 700: '#484C51', 800: '#303337', 900: '#1C1E21',
} as const;

/**
 * ATELIER's own steps, named for the material each one stands for. The light
 * neutrals are paper (the page), white (raised surfaces), stone (image wells
 * and sunken rows, visibly darker than paper) and ink (type). The `night*`
 * steps are the dark scheme, built as their own warm charcoal ramp: raised
 * surfaces get lighter after dark, as they would under a lamp. The hue steps
 * (sage wool, brushed brass, walnut, oak, slate) feed the three role maps
 * below; only the chosen map's hues reach `semantic`.
 */
export const atelier = {
  paper: '#F8F7F4',
  white: '#FFFFFF',
  stone: '#E8E5DE',
  /** the packshot seamless; the configurator's ground plane */
  well: '#E4E2DC',
  line: '#DCD8CF',
  /** rules that carry meaning: 3:1 on paper, white and stone */
  structure: '#7D796F',
  /** control edges: field and outline-button boundaries */
  edge: '#6E6A62',
  ink: '#1A1C19',
  inkPressed: '#30332E',
  inkSoft: '#3D413A',
  muted: '#5C6058',
  /** the configurator's sky and the room-plan floor */
  linen: '#F7F8F4',
  sage: '#4F6046',
  sagePressed: '#3E4C37',
  sageLeaf: '#4F6A43',
  sageLeafPressed: '#3E5535',
  sageFocus: '#617C54',
  brass: '#7A5D24',
  brassPressed: '#5F481C',
  brassFocus: '#94742F',
  walnut: '#5A3D2B',
  walnutPressed: '#47301F',
  slate: '#3F6079',
  slatePressed: '#324D61',
  slateFocus: '#567A97',
  nightGround: '#161714',
  nightRaised: '#1F211D',
  nightSunken: '#0E0F0D',
  nightLine: '#343730',
  nightStructure: '#7E8278',
  nightEdge: '#8E9288',
  nightText: '#EDEBE5',
  nightTextPressed: '#D6D3CA',
  nightSecondary: '#CBCDC4',
  nightMuted: '#A9ADA3',
  nightSage: '#A9BE9A',
  nightSagePressed: '#BFD0B2',
  nightSageLeaf: '#A9C49A',
  nightSageLeafPressed: '#BFD3B2',
  nightBrass: '#D9B76E',
  nightBrassPressed: '#E6CB91',
  nightOak: '#D6B892',
  nightOakPressed: '#E4CBA9',
  nightSlate: '#9CC0DD',
  nightSlatePressed: '#B5D0E6',
} as const;

/**
 * Mono black and white. `black` is type on light neutrals: pure, not a
 * tinted near-black.
 */
export const mono = {
  black: '#000000',
  white: '#FFFFFF',
} as const;

export const palette = {
  orange,
  royal,
  carolina,
  leaf,
  apple,
  silver,
  ink,
  stone,
  mono,
  atelier,
  white: '#FFFFFF',
  // Legacy scale names. Components and stories written against the starter
  // keep working; each name points at the family it now maps to.
  burgundy: orange, // was the primary scale
  ember: royal, // was the accent scale
  gold: orange, // schedule accent
  forest: leaf, // schedule accent
  sky: carolina, // schedule accent
  rose: apple, // schedule accent
  slate: silver, // neutral
} as const;

// ---- semantic colors (light / dark) ----------------------------------------
// Emitted as `light-dark(...)` so system-following is zero-code on every platform.
// ATELIER's roles come from the chosen role map below; the starter's hue
// families stay for the kit's tone presets, charts and status colours.
// Every pair is measured in contrast.ts.

/** A colour role as a `{ light, dark }` pair of hex values. */
export interface SchemePair {
  readonly light: string;
  readonly dark: string;
}

/** The roles a role map decides. Status colours and the tone tokens are shared by every map. */
export type RoleMapRole =
  | 'bg' | 'surface' | 'surface-raised' | 'surface-sunken'
  | 'text' | 'text-muted' | 'text-secondary' | 'text-inverse'
  | 'primary' | 'primary-pressed' | 'on-primary'
  | 'cta' | 'cta-pressed' | 'on-cta'
  | 'accent' | 'accent-pressed' | 'on-accent'
  | 'structure' | 'border' | 'border-strong' | 'focus';

export type RoleMap = Readonly<Record<RoleMapRole, SchemePair>>;

/**
 * The neutral half every map shares (UI pass W1, decision 4): a paper page
 * visibly lighter than the stone wells, white raised surfaces, ink type, a
 * quiet structure grey for rules and edges. `primary` is ink: it is a text
 * colour on the existing screens (Heading tone="primary", the calendar's
 * selected day) and no longer a fourth job for the action hue.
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
  sageFocus: '#66795B',
  sagePressed: '#94A387',
  walnut: '#3A2114',
  walnutRaised: '#4A2918',
  walnutSunken: '#2A170E',
  walnutLine: '#6E4A35',
  walnutLineStrong: '#A98A70',
  ivory: '#F1EBDF',
  linen: '#E4D8C5',
  oatmeal: '#CDBFA9',
  sageNight: '#B5C4A6',
  sageNightPressed: '#C9D5BD',
} as const;

const neutralRoles = {
  bg: { light: atelier.paper, dark: atelier.nightGround },
  surface: { light: atelier.paper, dark: atelier.nightGround },
  'surface-raised': { light: atelier.white, dark: atelier.nightRaised },
  /** image wells and pressed rows */
  'surface-sunken': { light: atelier.stone, dark: atelier.nightSunken },
  text: { light: atelier.ink, dark: atelier.nightText },
  'text-muted': { light: atelier.muted, dark: atelier.nightMuted },
  /** Secondary text with more weight than muted: quiet status chips (Badge tone="neutral"). */
  'text-secondary': { light: atelier.inkSoft, dark: atelier.nightSecondary },
  'text-inverse': { light: atelier.paper, dark: atelier.nightGround },
  primary: { light: atelier.ink, dark: atelier.nightText },
  'primary-pressed': { light: atelier.inkPressed, dark: atelier.nightTextPressed },
  'on-primary': { light: atelier.paper, dark: atelier.nightGround },
  /** rules and dividers that carry meaning; hairlines use `border` */
  structure: { light: atelier.structure, dark: atelier.nightStructure },
  border: { light: atelier.line, dark: atelier.nightLine },
  /** field and outline-button edges */
  'border-strong': { light: atelier.edge, dark: atelier.nightEdge },
} as const satisfies Partial<RoleMap>;

/**
 * Three ways to give the action and the selection their own colours, shot on
 * the labs direction routes (`/labs/directions/<ink|sage|walnut>`, Home,
 * Product and Checkout, light and dark) and compared in
 * docs/design/ROLE-MAPS.md. Each map owns one CTA colour, shown only on
 * a view's primary action, and one accent, used for the selected state and the
 * focus ring. `ROLE_MAP` names the one `semantic` uses; the other two stay so
 * the labs routes can still render them and contrast.test.ts keeps proving
 * them.
 */
export const roleMaps = {
  /** Ink CTA, sage selection. In dark the CTA turns to a paper face with ink type. */
  ink: {
    ...neutralRoles,
    cta: { light: atelier.ink, dark: atelier.nightText },
    'cta-pressed': { light: atelier.inkPressed, dark: atelier.nightTextPressed },
    'on-cta': { light: atelier.paper, dark: atelier.nightGround },
    accent: { light: atelier.sageLeaf, dark: atelier.nightSageLeaf },
    'accent-pressed': { light: atelier.sageLeafPressed, dark: atelier.nightSageLeafPressed },
    'on-accent': { light: atelier.paper, dark: atelier.nightGround },
    focus: { light: atelier.sageFocus, dark: atelier.nightSageLeaf },
  },
  /** Sage wool CTA (the W1 hue, now on one job), brushed-brass selection. */
  sage: {
    ...neutralRoles,
    cta: { light: atelier.sage, dark: atelier.nightSage },
    'cta-pressed': { light: atelier.sagePressed, dark: atelier.nightSagePressed },
    'on-cta': { light: atelier.paper, dark: atelier.nightGround },
    accent: { light: atelier.brass, dark: atelier.nightBrass },
    'accent-pressed': { light: atelier.brassPressed, dark: atelier.nightBrassPressed },
    'on-accent': { light: atelier.paper, dark: atelier.nightGround },
    focus: { light: atelier.brassFocus, dark: atelier.nightBrass },
  },
  /** Walnut CTA (oak after dark), slate-blue selection. */
  walnut: {
    ...neutralRoles,
    cta: { light: atelier.walnut, dark: atelier.nightOak },
    'cta-pressed': { light: atelier.walnutPressed, dark: atelier.nightOakPressed },
    'on-cta': { light: atelier.paper, dark: atelier.nightGround },
    bg: { light: atelier.paper, dark: sampleBook.walnut },
    surface: { light: atelier.paper, dark: sampleBook.walnut },
    text: { light: atelier.ink, dark: sampleBook.ivory },
    border: { light: atelier.line, dark: sampleBook.walnutLine },
    structure: { light: atelier.structure, dark: sampleBook.walnutLineStrong },
    primary: { light: atelier.ink, dark: sampleBook.ivory },
    focus: { light: atelier.slateFocus, dark: sampleBook.sageNight },
    accent: { light: atelier.slate, dark: sampleBook.sageNight },
    'surface-raised': { light: atelier.white, dark: sampleBook.walnutRaised },
    'surface-sunken': { light: atelier.stone, dark: sampleBook.walnutSunken },
    'text-muted': { light: atelier.muted, dark: sampleBook.oatmeal },
    'text-secondary': { light: atelier.inkSoft, dark: sampleBook.linen },
    'text-inverse': { light: atelier.paper, dark: sampleBook.walnutSunken },
    'primary-pressed': { light: atelier.inkPressed, dark: sampleBook.linen },
    'on-primary': { light: atelier.paper, dark: sampleBook.walnutSunken },
    'border-strong': { light: atelier.edge, dark: sampleBook.walnutLineStrong },
    'accent-pressed': { light: atelier.slatePressed, dark: sampleBook.sageNightPressed },
    'on-accent': { light: atelier.paper, dark: sampleBook.walnutSunken },
  },
} as const satisfies Record<string, RoleMap>;

export type RoleMapId = keyof typeof roleMaps;

/** The map `semantic` ships (docs/design/ROLE-MAPS.md, "Decision"). */
export const ROLE_MAP = 'walnut' satisfies RoleMapId;

/** The semantic colour roles; every value is a `{ light, dark }` pair. */
export const semantic = {
  ...roleMaps[ROLE_MAP],
  success: { light: leaf[800], dark: brand.leaf },
  'on-success': { light: palette.white, dark: brand.night },
  danger: { light: apple[700], dark: apple[200] },
  'on-danger': { light: palette.white, dark: brand.night },
  info: { light: carolina[800], dark: brand.carolina },
  'on-info': { light: palette.white, dark: brand.night },
  // Tone text: a preset tone as text straight on the page (ghost Button and
  // IconButton labels, the CardSlider counter). Dark keeps the night steps the
  // tone table always used. The bright steps fail on stone (orange-400 is
  // 1.89:1), so light takes the darkest step that still reads as the tone and
  // holds 4.5:1 on page, raised and sunken, including under the ghost's 15%
  // hover tint (25% for brick). Measured in contrast.ts.
  'tone-orange-text': { light: orange[800], dark: orange[400] },
  'tone-royal-text': { light: royal[700], dark: royal[300] },
  'tone-carolina-text': { light: carolina[800], dark: carolina[400] },
  'tone-leaf-text': { light: leaf[800], dark: leaf[400] },
  'tone-apple-text': { light: apple[700], dark: apple[200] },
  /** Brick is Clay's deep orange, so its light step sits one below orange's. */
  'tone-brick-text': { light: orange[900], dark: orange[300] },
  // Glow colours (8-digit hex, alpha baked in) for neon shadows. No glow in
  // daylight: the light value is fully transparent (alpha 00).
  glow: { light: '#0058F800', dark: '#0058F800' },
  'glow-hot': { light: '#FC7C0000', dark: '#FC7C0000' },
} as const;

/**
 * Neon tokens for canvas renderers (Skia grid floor, glyph city) — they can't
 * read CSS variables. NeonBlade's Grid Floor look in the starter palette.
 */
export const neon = {
  bg: brand.night,
  line: brand.orange,
  glow: brand.royal,
  glowSoft: brand.carolina,
  hot: brand.apple,
  leaf: brand.leaf,
  white: brand.white,
} as const;

// ---- typography -------------------------------------------------------------

export const fontFamilies = {
  // One family, Archivo (OFL), at two pinned widths (W1, docs/DESIGN_SYSTEM.md
  // "Type"): Archivo Expanded (width 125) for display, Archivo (width 100) for
  // reading, prices and UI. Both keep the weight axis, 100 to 900.
  display: "'Archivo Expanded', 'Archivo', system-ui, sans-serif",
  sans: "'Archivo', system-ui, -apple-system, sans-serif",
} as const;

/** Display scale for hero/masthead moments; body text uses the Tailwind defaults. */
export const typeScale = {
  'display-2xl': { size: '4.5rem', lineHeight: '1.05', tracking: '-0.02em' },
  'display-xl': { size: '3.75rem', lineHeight: '1.05', tracking: '-0.02em' },
  'display-lg': { size: '3rem', lineHeight: '1.1', tracking: '-0.01em' },
  'display-md': { size: '2.25rem', lineHeight: '1.15', tracking: '-0.01em' },
  'display-sm': { size: '1.875rem', lineHeight: '1.2', tracking: '0' },
  /** the home hero headline below `sm` (art brief: mobile display 2.75–3.25rem, leading 0.9–0.95) */
  'display-hero': { size: '2.75rem', lineHeight: '0.95', tracking: '-0.01em' },
  /** the home hero headline on a short landscape phone, where the first view is ~300px tall */
  'display-hero-short': { size: '2.125rem', lineHeight: '0.95', tracking: '-0.01em' },
  /** short labels on a display board */
  'display-board': { size: '2rem', lineHeight: '1', tracking: '-0.01em' },
} as const;

/**
 * Line heights for display type that hold across breakpoints. A `text-*` step
 * resets line height at each breakpoint; `leading-display` pins it.
 * Emitted as `--leading-<name>` (utility `leading-<name>`).
 */
export const leading = {
  /** hero headline */
  display: '0.95',
  /** section headlines */
  heading: '1.02',
} as const;

/**
 * Mobile type ramp (docs/DESIGN_SYSTEM.md "Type"). Sizes and line heights are
 * points at the default Dynamic Type size; the OS scales them up to XXL.
 * Sentence case everywhere. `station` is the one display use per screen; the
 * `display-*` steps in {@linkcode typeScale} stay for the website.
 * Emitted to CSS as `--text-type-<name>` (utility `text-type-<name>`).
 */
export const typeRamp = {
  /** one line per screen at most: the screen's name */
  'type-station': { family: 'display', sizePt: 34, lineHeightPt: 38, weight: 700 },
  /** the screen's question */
  'type-title': { family: 'sans', sizePt: 24, lineHeightPt: 30, weight: 700 },
  /** default body copy */
  'type-body': { family: 'sans', sizePt: 17, lineHeightPt: 24, weight: 400 },
  /** inline emphasis and values */
  'type-body-strong': { family: 'sans', sizePt: 17, lineHeightPt: 24, weight: 600 },
  /** buttons, field labels, keys */
  'type-label': { family: 'sans', sizePt: 15, lineHeightPt: 20, weight: 500 },
  /** legal links and hints; nothing is set smaller */
  'type-caption': { family: 'sans', sizePt: 13, lineHeightPt: 18, weight: 400 },
  /**
   * uppercase labels: section eyebrows, photo place tags, readout
   * headers. 14 is the web label floor, so tracked
   * caps never drop to the old 11 px step.
   */
  'type-tag': { family: 'sans', sizePt: 14, lineHeightPt: 18, weight: 600, trackingEm: 0.18 },
} as const satisfies Record<string, TypeStep>;

/** One step of {@linkcode typeRamp}. */
export interface TypeStep {
  /** key of {@linkcode fontFamilies} */
  family: keyof typeof fontFamilies;
  sizePt: number;
  lineHeightPt: number;
  /** CSS font weight; both Archivo widths carry 100 to 900 */
  weight: 400 | 500 | 600 | 700;
  /** letter spacing in em, for tracked uppercase steps */
  trackingEm?: number;
}

// ---- layout -----------------------------------------------------------------

/**
 * Spacing on a 4 pt base (docs/DESIGN_SYSTEM.md "Space and layout"). These are
 * the only steps a screen names; Tailwind's `--spacing` (0.25rem) already
 * produces them as `p-1`, `p-2`, `p-3`, `p-4`, `p-6`, `p-8`, `p-12`.
 */
export const space = {
  1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32, 12: 48,
} as const;

/** Screen layout constants in points (dp on Android). */
export const layout = {
  /** screen side gutter below the `md` breakpoint */
  gutterPt: 16,
  /** screen side gutter from `md` up */
  gutterMdPt: 24,
  /** gap between the primary action and the safe bottom inset */
  actionInsetPt: 16,
  /** minimum touch target, Apple HIG */
  minTargetIosPt: 44,
  /** minimum touch target, Material */
  minTargetAndroidDp: 48,
} as const;

/**
 * Window width classes, lower bound inclusive, in dp (points on iOS):
 * Android's five current classes (Material 3 Adaptive / androidx.window
 * WindowSizeClass). The kit's SplitView and navigation placement resolve a
 * window's class from these.
 * https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes
 */
export const widthClassMinDp = {
  compact: 0,
  medium: 600,
  expanded: 840,
  large: 1200,
  extraLarge: 1600,
} as const;

/** Navigation chrome sizes the shells share. */
export const navChrome = {
  /**
   * Material 3's NARROW navigation-rail variant
   * (`NavigationRailCollapsedTokens.NarrowContainerWidth`; its standard
   * collapsed width is 96, and Material 2's rail was 72). The narrow variant
   * keeps icon-over-label items legible without spending sidebar width.
   */
  rail: '80px',
  /**
   * Material 3 expanded navigation rail (labels beside icons) on extra-large
   * windows. Material allows 220-360 dp; 240 fits the longest tab label.
   * https://m3.material.io/components/navigation-rail/specs
   */
  railExpanded: '240px',
  /**
   * The raised signature-action slab, rounded SQUARE — between Material's 56
   * standard FAB and 96 large FAB, and above the 44 minimum target.
   */
  raised: '64px',
  /** How far the raised slab breaks the bar's top edge. */
  raise: '16px',
  /**
   * The selected-item indicator, SQUARE (aspect-ratio 1) in both the bar and
   * the rail, hugging the 24dp glyph — Material's active indicator, sized to
   * sit inside the 80 rail with room either side.
   */
  indicator: '40px',
} as const;

/** Content-width scale: width grows by adding columns, not by stretching. */
export const contentWidths = {
  'content-form': '28rem',
  'content-feed': '38rem',
  'content-prose': '65ch',
  'content-detail': '48rem',
  'content-screen': '56rem',  // Tailwind 4xl — the default screen cap
  'content-wide': '72rem',
  /** marketing body copy beside a headline (home sections) */
  'content-measure': '36rem',
  /** a short annotation set beside a label (care readout lines) */
  'content-narrow': '16rem',
  /** the framed hero photograph from `md` up */
  'content-hero-art': '26.25rem',
  'screen-2xl': '96rem',  // outer cap for every screen (user rule)

  // Adaptive split-view panes. Leading panes are fixed-width and the detail
  // pane flexes, so these are the only widths the split layout ever names —
  // emitted as --container-*, which Tailwind maps to w-*/min-w-*/max-w-*.
  'pane-primary': '20rem',
  'pane-primary-narrow': '16rem',
  'pane-supplementary': '21rem',
  'pane-inspector': '20rem',
} as const;

/**
 * Layout floors. Emitted as `--min-height-<name>` (utility `min-h-<name>`).
 */
export const minHeights = {
  /** home hero below `md`: the framed art, seal and copy plate stack inside it */
  hero: '40rem',
  /** home hero from `lg`: most of the first view below the sticky header */
  'hero-wide': '85svh',
} as const;

/**
 * Corners: softly rounded, never pill-shaped (UI pass decision 2). 0.625rem
 * (10px) is the ceiling, so every step from `lg` up, and the legacy `card`,
 * `sheet` and `soft` names, resolve to it and no class can draw a larger
 * corner. `full` is a circle, kept for avatars, the switch track, status dots
 * and loaders. A nested corner takes the outer radius minus the padding
 * between the two edges; two equal radii are never stacked.
 */
export const radius = {
  xs: '0.125rem',
  sm: '0.25rem',
  md: '0.5rem',
  lg: '0.625rem',
  xl: '0.625rem',
  '2xl': '0.625rem',
  '3xl': '0.625rem',
  '4xl': '0.625rem',
  card: '0.625rem',
  sheet: '0.625rem',
  soft: '0.625rem',
  full: '9999px',
} as const;

/**
 * The radius each kind of component takes. W2 points the kit at these
 * through `rounded-<step>` classes; they are named here so the mapping has one
 * source. Emitted as `--radius-<role>` (utility `rounded-<role>`).
 */
export const radiusRoles = {
  /** Button, IconButton, TextField, Textarea, Select, SearchBar, SegmentedControl, Menu item, Badge, chip */
  control: radius.sm,
  /** Image, Photo, Card, EditorialCard, product tile, DataTable shell, Toast */
  media: radius.lg,
  /** Dialog, Modal, BottomSheet top corners, Bento tile, hero media, Lightbox */
  surface: radius.lg,
} as const;

/** The largest corner any radius token may draw, other than `full`. */
export const RADIUS_CEILING_REM = 0.625;

/**
 * The control radius for third-party controls that take a radius value
 * rather than a class: Stripe's Payment Element (a px string) and the native
 * PaymentSheet (points). 0.25rem at the 16px root is 4.
 */
const CONTROL_RADIUS_PX = Number.parseFloat(radiusRoles.control) * 16;
export const controlShape = {
  web: { borderRadius: `${CONTROL_RADIUS_PX}px` },
  native: { borderRadius: CONTROL_RADIUS_PX },
} as const;

// Neon elevation (NeonBlade): a soft royal-blue glow instead of a grey drop.
// `glow-*` are the hero glows for focused or featured surfaces.
export const shadows = {
  card: '0 0 22px -8px var(--color-glow)',
  raised: '0 0 32px -8px var(--color-glow)',
  overlay: '0 0 48px -6px var(--color-glow)',
  'glow-orange': '0 0 28px -4px var(--color-glow-hot)',
  'glow-royal': '0 0 28px -4px var(--color-glow)',
} as const;

export const zIndex = {
  base: 0,
  raised: 10,
  sticky: 30,
  nav: 50,
  overlay: 70,
  modal: 80,
  toast: 90,
} as const;

// ---- motion -----------------------------------------------------------------

export const motion = {
  duration: {
    fast: '120ms',
    base: '200ms',
    slow: '300ms',
    slower: '500ms',
  },
  easing: {
    standard: 'cubic-bezier(0.2, 0, 0, 1)',
    emphasized: 'cubic-bezier(0.3, 0, 0, 1)',
    exit: 'cubic-bezier(0.4, 0, 1, 1)',
  },
} as const;

/**
 * Page choreography for the marketing site (GSAP/Kinetrell timelines).
 * {@linkcode motion} stays the UI
 * scale; these are the slower section beats. Seconds for durations (GSAP's
 * unit), px for distances, percent of the element's own height for parallax.
 * Each ease carries its GSAP name and the CSS curve that draws the same shape.
 *
 * Emitted as `--duration-page-<step>` (:root), `duration-page-<step>` and
 * `ease-page-<name>` utilities, and `scale-page-hover`.
 */
export const pageMotion = {
  duration: {
    /** small text beats and feature lines */
    xs: 0.44,
    /** section heads, cards, CTAs */
    sm: 0.62,
    /** larger blocks: feature copy and readouts */
    md: 0.72,
    /** hero art settle, the product stage */
    lg: 0.95,
    /** hero art: the slowest beat on the page */
    xl: 1.3,
  },
  ease: {
    out: { gsap: 'power2.out', css: 'cubic-bezier(0.33, 1, 0.68, 1)' },
    inOut: { gsap: 'power2.inOut', css: 'cubic-bezier(0.65, 0, 0.35, 1)' },
    settle: { gsap: 'quad.out', css: 'cubic-bezier(0.5, 1, 0.89, 1)' },
    /** scroll-scrubbed tracks: the scroll position is the easing */
    scrub: { gsap: 'linear', css: 'linear' },
  },
  /** vertical travel into place, px */
  distance: {
    nudge: 10,
    step: 16,
    reveal: 24,
    rise: 34,
    /** a hero object settling onto its stage */
    stage: 56,
  },
  /** scroll drift as yPercent; depth comes from rate difference */
  parallax: {
    near: 3,
    mid: 5,
    far: 7,
    max: 9,
  },
  scale: {
    /** art that settles from slightly large */
    enter: 1.05,
    /** the device rising to full size */
    stage: 0.97,
    /** art zoom on card hover */
    hover: 1.03,
  },
  /** degrees */
  tilt: {
    /** the seal landing like a rubber stamp */
    stamp: 2,
    /** the device turning to face the reader */
    stage: 8,
  },
  /** px, for the device's 3D turn */
  perspective: 800,
  /** ScrollTrigger scrub lag, seconds */
  scrub: {
    tight: 0.5,
    base: 0.6,
    loose: 0.8,
  },
} as const;

export type PageEase = keyof typeof pageMotion.ease;
export type PageDuration = keyof typeof pageMotion.duration;

/** An easing in {@linkcode motion.easing}. */
export type MotionEasing = keyof typeof motion.easing;

/**
 * One authored animation, full or reduced. A discriminated union, so a reduced
 * sibling is a design (`fade`, `color`, `steady`), not "duration 0".
 * @see motionTokens
 */
export type MotionStep =
  /** A one-shot transition. Transform fields are omitted when the step does not move. */
  | {
      kind: 'tween';
      durationMs: number;
      easing: MotionEasing;
      /** opacity is animated */
      fade: boolean;
      /** colour is animated (the reduced press feedback) */
      color: boolean;
      /** scale at the pressed or starting end, e.g. 0.97 */
      scale?: number;
      /** vertical travel in points; positive rises into place */
      risePt?: number;
      /** horizontal travel in points */
      slidePt?: number;
    }
  /** A looping opacity breath. */
  | { kind: 'breathe'; periodMs: number; minOpacity: number; maxOpacity: number }
  /** A burst of blinks, repeated every `intervalMs`. Under 3 flashes per second (WCAG 2.3.1). */
  | { kind: 'blink'; count: number; onMs: number; offMs: number; intervalMs: number }
  /** Held light with a static shape cue standing in for the rhythm. */
  | { kind: 'steady'; cue: 'progress-ticks' | 'filled-dot' | 'exclamation-dot' }
  /** The end state is applied in one frame. */
  | { kind: 'instant' }
  /** The animation is not drawn at all (decorative motion only). */
  | { kind: 'absent' };

/** A motion token: the full animation and its authored reduced-motion sibling. */
export interface MotionToken {
  full: MotionStep;
  reduced: MotionStep;
}

/**
 * Named motion (docs/DESIGN_SYSTEM.md "Motion").
 * Every token carries its reduced-motion sibling. Durations reuse
 * {@linkcode motion.duration}.
 */
export const motionTokens = {
  /** press feedback */
  'motion-tap': {
    full: { kind: 'tween', durationMs: 120, easing: 'standard', fade: false, color: false, scale: 0.97 },
    reduced: { kind: 'tween', durationMs: 120, easing: 'standard', fade: false, color: true },
  },
  /** carousel and focus steps */
  'motion-step': {
    full: { kind: 'tween', durationMs: 200, easing: 'standard', fade: false, color: false, slidePt: 24 },
    reduced: { kind: 'tween', durationMs: 120, easing: 'standard', fade: true, color: false },
  },
  /** content entering */
  'motion-enter': {
    full: { kind: 'tween', durationMs: 300, easing: 'emphasized', fade: true, color: false, risePt: 8 },
    reduced: { kind: 'tween', durationMs: 200, easing: 'emphasized', fade: true, color: false },
  },
  /** light to dark and back: a token cross-fade */
  'motion-scheme': {
    full: { kind: 'tween', durationMs: 500, easing: 'standard', fade: true, color: true },
    reduced: { kind: 'instant' },
  },
} as const satisfies Record<string, MotionToken>;

export type MotionTokenName = keyof typeof motionTokens;

// ---- kinetic motion (W1b: Kinetrell grammar) --------------------------------
// Owned by the motion lane; docs/motion/GRAMMAR.md is the contract. Every
// recipe in packages/ui/motion-recipes reads its numbers from here, so a
// component never carries a raw duration, distance or scale. Durations are
// milliseconds (Kinetrell's `durationMs`), distances are pt on native and CSS
// px on web, eases are Kinetrell `EaseName`s (kinetrell/core
// dist/core/index.d.mts:EaseName). There is no ease-in: exits use `settle`.
//
// Emitted as `--duration-kinetic-<step>` (:root) and `duration-kinetic-<step>`
// utilities, so a CSS transition can share the scale.

export const kineticMotion = {
  duration: {
    /** count bump */
    micro: 160,
    /** swatch crossfade, disclosure, scrim */
    quick: 240,
    /** shared element flight, drawer, bag travel, bento module */
    standard: 320,
    /** image reveal: the one slow beat on a screen */
    narrative: 560,
  },
  ease: {
    /** something arriving */
    enter: 'cubic.out',
    /** something moving between two places on screen */
    move: 'cubic.inOut',
    /** something leaving or coming to rest */
    settle: 'quad.out',
    /** scroll-scrubbed: the scroll position is the easing */
    scrub: 'linear',
  },
  /** gap between two bento modules starting, ms (inside the 50-100 ms band) */
  stagger: {
    bento: 70,
  },
  distance: {
    /** disclosure body settling under its row */
    nudge: 8,
    /** bento module rising into place */
    rise: 24,
    /** hero copy lifting away as the page scrolls */
    lift: 48,
  },
  scale: {
    /** image settling from slightly large as its veil draws back */
    imageSettle: 1.06,
    /** bag count bump */
    bump: 1.18,
    /** the bag token shrinking as it lands */
    flightEnd: 0.35,
    /** hero media pushing in as the page scrolls */
    heroPush: 1.08,
  },
  /** hero media drift as yPercent of its own height, over the hero's scroll range */
  parallax: {
    hero: 12,
  },
  /** web drawer travel as xPercent of the panel's own width */
  drawer: {
    closedX: -100,
  },
  /** ScrollTrigger scrub lag, seconds (GSAP's unit) */
  scrub: 0.6,
} as const;

export type KineticDuration = keyof typeof kineticMotion.duration;
export type KineticEase = keyof typeof kineticMotion.ease;

export const breakpoints = {
  sm: '40rem',
  md: '48rem',
  /**
   * Material's expanded window class (`widthClassMinDp.expanded`, 840) at the
   * 16 px root. The web shell trades bottom tabs for the right rail here, the
   * same threshold `resolveAdaptiveNavigationPlacement` uses for web.
   */
  expanded: '52.5rem',
  lg: '64rem',
  xl: '80rem',
  '2xl': '96rem',
} as const;

export type Palette = typeof palette;
export type SemanticColor = keyof typeof semantic;
export type TypeRampStep = keyof typeof typeRamp;
export type ContentWidth = keyof typeof contentWidths;
