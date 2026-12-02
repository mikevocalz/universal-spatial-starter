import { palette } from '@acme/theme';
import { resolveAccent, resolveControlTone, toneInput, type ControlTone } from './preset/tones.ts';
import type { Preset } from './preset/presets.ts';
import type { CutCorner } from './neon/corner-cut.ts';

/**
 * The kit's one button system (UI pass decision 5). Button, LinkButton,
 * IconButton and AuthProviderButton share these three looks, three sizes,
 * one height per size, one focus ring and one pressed state.
 * - solid: the CTA colour. One per view: the view's primary action.
 * - outline: a `border-strong` edge on the page, `text` label.
 * - ghost: no edge, `text` label; a sunken tint on hover and press.
 */
export type ButtonVariant = 'solid' | 'outline' | 'ghost';
export type ControlLook = ButtonVariant;
export type ControlSize = 'sm' | 'md' | 'lg';

/**
 * Height per size, shared by every button and by IconButton's square. `min-h`
 * rather than `h`, so a wrapped label at 200% text size grows the control
 * instead of clipping (WCAG 1.4.4). md is the 44 pt Apple minimum; lg is
 * Android's 48 dp. sm (36) is for dense rows and clears the 24 px floor of
 * WCAG 2.2 2.5.8.
 */
export const CONTROL_HEIGHT = { sm: 'min-h-9', md: 'min-h-11', lg: 'min-h-12' } as const satisfies Record<ControlSize, string>;
/** IconButton's square: the same heights as a fixed box. */
export const CONTROL_SQUARE = { sm: 'h-9 w-9', md: 'h-11 w-11', lg: 'h-12 w-12' } as const satisfies Record<ControlSize, string>;
/** Label padding per size. */
export const CONTROL_PAD = { sm: 'px-3 py-1.5', md: 'px-4 py-2', lg: 'px-6 py-2.5' } as const satisfies Record<ControlSize, string>;
/** Label type per size. */
export const CONTROL_LABEL = { sm: 'text-sm', md: 'text-sm md:text-base', lg: 'text-base' } as const satisfies Record<ControlSize, string>;

/** The one focus ring: the `focus` role (the accent family, held to 3:1 on the page in CONTRAST.md). */
export const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg';

/**
 * Root classes every button face carries: the control radius, a 1px edge on
 * every look (transparent where there is none) so the three looks share one
 * box, the focus ring and the pressed scale. Native press feedback is
 * PressScale's spring on the same grammar.
 */
export const CONTROL_BASE =
  'shrink-0 flex-row items-center justify-center gap-2 rounded-control border transition-colors duration-fast ' +
  `${FOCUS_RING} active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100`;

/** Face and label classes per look, enabled. */
export const LOOK_FACE = {
  solid: { face: 'border-cta bg-cta hover:border-cta-pressed hover:bg-cta-pressed active:bg-cta-pressed', label: 'text-on-cta' },
  outline: { face: 'border-border-strong bg-transparent hover:bg-surface-sunken active:bg-surface-sunken', label: 'text-text' },
  ghost: { face: 'border-transparent bg-transparent hover:bg-surface-sunken active:bg-surface-sunken', label: 'text-text' },
} as const satisfies Record<ButtonVariant, { face: string; label: string }>;

/** The destructive colour on the same three looks: ConfirmDestructive's action, Delete. */
export const DESTRUCTIVE_FACE = {
  solid: { face: 'border-danger bg-danger hover:opacity-90 active:opacity-90', label: 'text-on-danger' },
  outline: { face: 'border-danger bg-transparent hover:bg-surface-sunken active:bg-surface-sunken', label: 'text-danger' },
  ghost: { face: 'border-transparent bg-transparent hover:bg-surface-sunken active:bg-surface-sunken', label: 'text-danger' },
} as const satisfies Record<ButtonVariant, { face: string; label: string }>;

/**
 * Unavailable reads as unavailable: solid drops its CTA fill for the sunken
 * step, outline drops to the quiet `border` edge, every label goes muted, and
 * nothing tints on hover or sinks on press.
 */
export const DISABLED_FACE = {
  solid: { face: 'cursor-not-allowed border-surface-sunken bg-surface-sunken active:scale-100', label: 'text-text-muted' },
  outline: { face: 'cursor-not-allowed border-border bg-transparent active:scale-100', label: 'text-text-muted' },
  ghost: { face: 'cursor-not-allowed border-transparent bg-transparent active:scale-100', label: 'text-text-muted' },
} as const satisfies Record<ButtonVariant, { face: string; label: string }>;

/** Face and label classes for a look in a state. */
export function lookClasses(variant: ButtonVariant, opts: { disabled?: boolean; destructive?: boolean } = {}) {
  if (opts.disabled) return DISABLED_FACE[variant];
  return opts.destructive ? DESTRUCTIVE_FACE[variant] : LOOK_FACE[variant];
}

/**
 * The text-link look: ink with an underline. Accent is selection and focus
 * only (UI pass decision 4), so a link is told apart by its underline, not
 * its colour. The underline darkens to `text` on hover.
 */
export const LINK_TEXT = 'text-text underline decoration-border-strong underline-offset-4 hover:decoration-text';

/**
 * The kit's field face (TextField, Textarea, Select, SearchBar): a raised
 * face with a `border-strong` edge, the control radius, the focus role on
 * focus and `danger` on error.
 */
export const FIELD_FACE = {
  input:
    'w-full min-h-11 rounded-control border border-border-strong bg-surface-raised px-4 py-2.5 text-base text-text ' +
    'placeholder:text-text-muted transition-colors duration-fast focus:border-focus focus:outline-none motion-reduce:transition-none',
  error: 'border-danger focus:border-danger',
  disabled: 'cursor-not-allowed border-border bg-surface-sunken text-text-muted',
  label: 'self-start font-sans text-type-label text-text',
  hint: 'text-sm text-text-muted',
  message: 'font-sans text-sm text-danger',
  /** The ⌘V paste hint inside a field. */
  chip: 'rounded-xs border border-border bg-surface-sunken px-1.5 py-0.5',
  chipText: 'font-sans text-xs text-text-muted',
} as const;

/**
 * Chips and badges: the control radius, never pills. A selected chip takes
 * the accent (selection) edge on a sunken face.
 */
export const CHIP_FACE = {
  base:
    'min-h-9 flex-row items-center gap-2 rounded-control border px-3 py-1.5 transition-colors duration-fast ' +
    `${FOCUS_RING} motion-reduce:transition-none`,
  rest: 'border-border bg-surface-raised hover:bg-surface-sunken',
  selected: 'border-accent bg-surface-sunken',
  label: 'font-sans text-sm text-text',
} as const;

/**
 * A chip that carries a photograph: a material swatch above its name (a
 * filter by cloth or wood), or a gallery thumbnail. Same radius, edge and
 * selection as CHIP_FACE; the caller sets the width. The photo's corner is
 * the chip's 8px radius minus its 4px padding.
 */
export const SWATCH_CHIP = {
  base:
    'shrink-0 gap-2 rounded-control border p-1 transition-colors duration-fast ' +
    `${FOCUS_RING} motion-reduce:transition-none`,
  rest: CHIP_FACE.rest,
  selected: CHIP_FACE.selected,
  photo: 'w-full rounded-sm bg-surface-sunken',
  label: 'px-1 pb-1 font-sans text-sm text-text',
} as const;

// ---------------------------------------------------------------------------
// Labs only: the neon corner-cut face, opt-in through `cut` (UI pass decision 1).

/** Where the corner cut goes when `cut` is on; `true` is bottom-right. */
export type CutOption = boolean | CutCorner;

/** The cut corner for a `cut` prop, or null when the kit face is drawn. */
export function cutCorner(cut: CutOption | undefined): CutCorner | null {
  if (!cut) return null;
  return cut === true ? 'bottom-right' : cut;
}

/**
 * Tone for a cut face. `destructive` is always apple; then an explicit
 * `tone`; `accent` takes the preset's second voice (royal for Amber and
 * Azure, carolina Cobalt, apple Clay); otherwise the preset's main tone.
 */
export function cutTone(opts: { tone?: ControlTone; preset?: Preset; destructive?: boolean; accent?: boolean }): ControlTone {
  if (opts.destructive) return 'apple';
  if (opts.accent && !opts.tone) {
    const accent = resolveAccent(opts.preset ?? 'amber');
    return accent === 'white' ? 'royal' : accent;
  }
  return resolveControlTone(opts.tone, opts.preset);
}

/**
 * CornerCutFrame tone input for a look. Outline frames draw their border in
 * the face colour, and brick's face (orange 800) is too dark to hold 3:1 as a
 * control edge on night, so brick outlines use its control-border step (700),
 * the same one TONE_CLASSES.brick.controlBorder names.
 */
export function frameTone(look: ControlLook, tone: ControlTone): string {
  if (look === 'outline' && tone === 'brick') return palette.orange[700];
  return toneInput(tone);
}

/** The unavailable frame: a night face behind an ink keyline, no depth plate, no glow. */
export const DISABLED_FRAME_TONE: string = palette.ink[700];

/**
 * Class tokens from a caller's className that size the control within its
 * parent (flex-1, w-full, self-stretch...). On native the hit area is an outer
 * pressable around the visual surface, so these have to reach that outer layer
 * too or `className="flex-1"` grows the face inside a box that never grew.
 */
export function layoutClasses(className?: string): string {
  if (!className) return '';
  return className
    .split(/\s+/)
    .filter((c) => /^(flex-(1|auto|initial|none|\[.+\])|grow(-\d+)?|shrink(-\d+)?|basis-.+|w-.+|min-w-.+|max-w-.+|self-.+)$/.test(c))
    .join(' ');
}

/** The outer pressable's layout: the caller's layout classes, self-start unless they set their own self-*. */
export function outerLayout(className?: string): string {
  const own = layoutClasses(className);
  return /(^|\s)self-/.test(own) ? own : `self-start ${own}`.trim();
}
