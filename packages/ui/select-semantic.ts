import { Children, isValidElement, type ReactNode } from 'react';
import type { SelectOption } from './Select.types';

// The parts of the Select that need no tailwind-variants or tailwind-merge, so
// a screen that only uses the semantic skin does not ship either library.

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

/** Semantic field chrome shares the same kit picker and accessibility behavior. */
export const semanticSelect = {
  label: 'font-sans text-sm font-semibold text-text',
  control: 'min-h-12 w-full rounded-control border border-border-strong bg-surface-raised px-4 py-3 font-sans text-base text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50',
  hint: 'font-sans text-sm text-text-muted',
  error: 'font-sans text-sm text-danger',
} as const;
