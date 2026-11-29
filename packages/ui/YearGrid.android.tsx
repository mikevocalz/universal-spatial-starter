'use client';
import { yearOptions } from './material-theme.ts';
import { Select } from './Select';
import type { YearGridProps } from './YearGrid.tsx';

export type { YearGridProps, YearGridStep } from './YearGrid.tsx';

/**
 * Android, PICO and Quest: one native menu of years (the kit `Select`, a
 * Compose picker) instead of the two-step decade and year grid. Material 3
 * has no year-only picker. Its `DatePicker` returns a full date, so using it
 * would make the user pick a day that this component then throws away. A
 * menu of years is the Material control for choosing one value from an
 * ordered set (decision recorded in docs/evidence/W3/INVENTORY.md, row 10).
 *
 * `value: null` still means nothing is chosen: the menu opens on a first
 * entry that names the group and selects nothing. The decade step has no
 * Android counterpart, so `step` and `onStepChange` are accepted and unused.
 */
export function YearGrid({ value, onChange, minYear, maxYear, groupLabel, className }: YearGridProps) {
  return (
    <Select
      label={groupLabel}
      value={value === null ? '' : String(value)}
      onValueChange={(next: string) => {
        const year = Number.parseInt(next, 10);
        if (Number.isInteger(year)) onChange(year);
      }}
      options={[{ value: '', label: groupLabel }, ...yearOptions(minYear, maxYear)]}
      containerClassName={className}
    />
  );
}
