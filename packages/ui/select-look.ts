import { tv } from 'tailwind-variants';
import { Children, isValidElement, type ReactNode } from 'react';
import { NEON_FIELD, neonErrorVariant, neonFieldCompounds, neonLabelCompounds } from './cards/neon-field';
import { toneVariants } from './preset/tones';
import type { SelectOption } from './Select.types';

/** The Select field: nameplate label, night well, kit chevron. Shared by both forks. */
export const selectField = /*#__PURE__*/ tv({
  slots: {
    root: NEON_FIELD.root,
    label: NEON_FIELD.label,
    select: `${NEON_FIELD.input} cursor-pointer appearance-none pr-14`,
    chevron: 'absolute right-2 top-1/2 -translate-y-1/2',
    message: NEON_FIELD.message,
  },
  variants: {
    error: { true: neonErrorVariant('select'), false: {} },
    disabled: { true: { select: NEON_FIELD.disabled } },
    tone: toneVariants(() => ({})),
  },
  compoundVariants: [...neonFieldCompounds('select'), ...neonLabelCompounds()],
  defaultVariants: { error: false },
});

/** Options from data plus `<option>` children, in render order. */
export function collectOptions(options: SelectOption[] | undefined, children: ReactNode): SelectOption[] {
  const fromChildren = Children.toArray(children).flatMap((child) => {
    if (!isValidElement<{ value?: string; children?: ReactNode; disabled?: boolean }>(child)) return [];
    const { value, children: text, disabled } = child.props;
    if (typeof value !== 'string') return [];
    return [{ value, label: typeof text === 'string' ? text : value, disabled }];
  });
  return [...(options ?? []), ...fromChildren];
}

/**
 * The customizable select (`appearance: base-select`): the browser's own
 * `<select>`, its picker drawn as the kit dropdown panel (dropdown.ts) and
 * the selected row as the tone patch. Every rule sits behind
 * `@supports (appearance: base-select)`, so a browser without it keeps its
 * own picker and option styling over the same well. Class names are written
 * out in full because Tailwind only generates classes it finds in source.
 */
export const selectPicker = /*#__PURE__*/ tv({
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
      true: 'supports-[appearance:base-select]:[&::picker(select)]:rounded-soft',
      false: '',
    },
  },
  defaultVariants: { tone: 'orange', rounded: false },
});

/** Semantic field chrome shares the same kit picker and accessibility behavior. */
export const semanticSelect = {
  label: 'font-sans text-sm font-semibold text-text',
  control: 'min-h-12 w-full border border-border-strong bg-surface-raised px-4 py-3 font-sans text-base text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50',
  hint: 'font-sans text-sm text-text-muted',
  error: 'font-sans text-sm text-danger',
} as const;
