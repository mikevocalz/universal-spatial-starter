import { tv } from 'tailwind-variants';
import { NEON_FIELD, neonErrorVariant, neonFieldCompounds, neonLabelCompounds } from './cards/neon-field';
import { FIELD_FACE } from './control-look';
import { toneVariants } from './preset/tones';

/**
 * The Select field (default): the kit field face from control-look.ts, a
 * `border-strong` edge at the control radius with the label above it. Shared
 * by the web and native forks.
 */
export const selectField = /*#__PURE__*/ tv({
  slots: {
    root: 'gap-1.5',
    label: FIELD_FACE.label,
    select: `${FIELD_FACE.input} cursor-pointer appearance-none pr-12`,
    message: FIELD_FACE.message,
    hint: FIELD_FACE.hint,
  },
  variants: {
    error: { true: { select: FIELD_FACE.error }, false: {} },
    disabled: { true: { select: FIELD_FACE.disabled } },
  },
  defaultVariants: { error: false },
});

/** Labs only (`variant="neon"`): nameplate label, night well, tone border. */
export const neonSelectField = /*#__PURE__*/ tv({
  slots: {
    root: NEON_FIELD.root,
    label: NEON_FIELD.label,
    select: `${NEON_FIELD.input} cursor-pointer appearance-none pr-14`,
    message: NEON_FIELD.message,
    hint: NEON_FIELD.hint,
  },
  variants: {
    error: { true: neonErrorVariant('select'), false: {} },
    disabled: { true: { select: NEON_FIELD.disabled } },
    tone: toneVariants(() => ({})),
  },
  compoundVariants: [...neonFieldCompounds('select'), ...neonLabelCompounds()],
  defaultVariants: { error: false },
});

/**
 * The customizable select (`appearance: base-select`): the browser's own
 * `<select>` with its picker drawn as a raised panel at the control radius.
 * Rows tint sunken on hover and keyboard highlight; the checked row takes the
 * selection colour (`accent` face, `on-accent` text). Every rule sits behind
 * `@supports (appearance: base-select)`, so a browser without it keeps its
 * own picker over the same field. Class names are written out in full
 * because Tailwind only generates classes it finds in source.
 */
export const selectPicker = [
  'supports-[appearance:base-select]:[appearance:base-select]',
  'supports-[appearance:base-select]:[&::picker-icon]:hidden',
  'supports-[appearance:base-select]:[&::picker(select)]:[appearance:base-select]',
  'supports-[appearance:base-select]:[&::picker(select)]:mt-1',
  'supports-[appearance:base-select]:[&::picker(select)]:rounded-control',
  'supports-[appearance:base-select]:[&::picker(select)]:border',
  'supports-[appearance:base-select]:[&::picker(select)]:border-border-strong',
  'supports-[appearance:base-select]:[&::picker(select)]:bg-surface-raised',
  'supports-[appearance:base-select]:[&::picker(select)]:p-1',
  'supports-[appearance:base-select]:[&_option]:min-h-11',
  'supports-[appearance:base-select]:[&_option]:rounded-sm',
  'supports-[appearance:base-select]:[&_option]:px-3',
  'supports-[appearance:base-select]:[&_option]:py-2',
  'supports-[appearance:base-select]:[&_option]:text-base',
  'supports-[appearance:base-select]:[&_option]:text-text',
  'supports-[appearance:base-select]:[&_option:not(:checked):hover]:bg-surface-sunken',
  'supports-[appearance:base-select]:[&_option:not(:checked):focus-visible]:bg-surface-sunken',
  'supports-[appearance:base-select]:[&_option:focus-visible]:outline-2',
  'supports-[appearance:base-select]:[&_option:focus-visible]:-outline-offset-2',
  'supports-[appearance:base-select]:[&_option:focus-visible]:outline-focus',
  'supports-[appearance:base-select]:[&_option:checked]:bg-accent',
  'supports-[appearance:base-select]:[&_option:checked]:text-on-accent',
  'supports-[appearance:base-select]:[&_option:checked:focus-visible]:outline-on-accent',
  'supports-[appearance:base-select]:[&_option:disabled]:text-text-muted',
  'supports-[appearance:base-select]:[&_option::checkmark]:hidden',
].join(' ');

/**
 * Labs only (`variant="neon"`): the customizable select's picker as the neon
 * dropdown panel (dropdown.ts), the selected row as the tone patch.
 */
export const neonSelectPicker = /*#__PURE__*/ tv({
  base: [
    'supports-[appearance:base-select]:[appearance:base-select]',
    'supports-[appearance:base-select]:[&::picker-icon]:hidden',
    'supports-[appearance:base-select]:[&::picker(select)]:[appearance:base-select]',
    'supports-[appearance:base-select]:[&::picker(select)]:mt-1',
    'supports-[appearance:base-select]:[&::picker(select)]:border-2',
    'supports-[appearance:base-select]:[&::picker(select)]:border-ink-700',
    'supports-[appearance:base-select]:[&::picker(select)]:bg-ink-950',
    'supports-[appearance:base-select]:[&::picker(select)]:py-1',
    'supports-[appearance:base-select]:[&_option]:min-h-11',
    'supports-[appearance:base-select]:[&_option]:px-4',
    'supports-[appearance:base-select]:[&_option]:py-2',
    'supports-[appearance:base-select]:[&_option]:text-sm',
    'supports-[appearance:base-select]:[&_option]:font-semibold',
    'supports-[appearance:base-select]:[&_option]:text-silver-200',
    'supports-[appearance:base-select]:[&_option:not(:checked):hover]:bg-ink-800',
    'supports-[appearance:base-select]:[&_option:not(:checked):focus-visible]:bg-ink-800',
    'supports-[appearance:base-select]:[&_option:focus-visible]:outline-2',
    'supports-[appearance:base-select]:[&_option:focus-visible]:-outline-offset-2',
    'supports-[appearance:base-select]:[&_option:focus-visible]:outline-focus',
    'supports-[appearance:base-select]:[&_option:disabled]:opacity-40',
    'supports-[appearance:base-select]:[&_option::checkmark]:hidden',
  ].join(' '),
  variants: {
    // The selected row: dropdown.ts `itemActive` / `itemActiveText` per tone.
    // Hover and focus leave its face alone (the highlight rules skip
    // :checked); its focus outline takes the face's ink colour.
    tone: {
      orange: 'supports-[appearance:base-select]:[&_option:checked]:bg-orange-500 supports-[appearance:base-select]:[&_option:checked]:text-ink-950 supports-[appearance:base-select]:[&_option:checked:focus-visible]:outline-ink-950',
      royal: 'supports-[appearance:base-select]:[&_option:checked]:bg-royal-500 supports-[appearance:base-select]:[&_option:checked]:text-white supports-[appearance:base-select]:[&_option:checked:focus-visible]:outline-white',
      carolina: 'supports-[appearance:base-select]:[&_option:checked]:bg-carolina-500 supports-[appearance:base-select]:[&_option:checked]:text-ink-950 supports-[appearance:base-select]:[&_option:checked:focus-visible]:outline-ink-950',
      leaf: 'supports-[appearance:base-select]:[&_option:checked]:bg-leaf-500 supports-[appearance:base-select]:[&_option:checked]:text-ink-950 supports-[appearance:base-select]:[&_option:checked:focus-visible]:outline-ink-950',
      apple: 'supports-[appearance:base-select]:[&_option:checked]:bg-apple-500 supports-[appearance:base-select]:[&_option:checked]:text-ink-950 supports-[appearance:base-select]:[&_option:checked:focus-visible]:outline-ink-950',
      brick: 'supports-[appearance:base-select]:[&_option:checked]:bg-orange-800 supports-[appearance:base-select]:[&_option:checked]:text-white supports-[appearance:base-select]:[&_option:checked:focus-visible]:outline-white',
    },
    rounded: {
      true: 'supports-[appearance:base-select]:[&::picker(select)]:rounded-control',
      false: '',
    },
  },
  defaultVariants: { tone: 'orange', rounded: true },
});
