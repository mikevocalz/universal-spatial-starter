import type { YearGridStep } from './YearGrid.tsx';

export interface YearPickerChoice {
  readonly value: number;
  readonly label: string;
}

export interface YearPickerInput {
  readonly value: number | null;
  readonly pickedDecade: number | null;
  readonly minYear: number;
  readonly maxYear: number;
  readonly step: YearGridStep;
}

export interface YearPickerChoices {
  /** The decade the year step lists. */
  readonly decade: number;
  readonly choices: readonly YearPickerChoice[];
  /** The chosen choice's value, or null when nothing is chosen yet. */
  readonly selection: number | null;
}

function range(first: number, last: number, increment = 1): number[] {
  if (last < first) return [];
  return Array.from({ length: Math.floor((last - first) / increment) + 1 }, (_, index) => first + index * increment);
}

/**
 * What the Apple year picker lists at each step. Same rules as YearGrid's
 * tiles: decades from `minYear`'s to `maxYear`'s, then the years of the
 * chosen decade inside the bounds. A chosen decade is not a chosen year, so
 * the year step has no selection until `value` is set.
 */
export function yearPickerChoices({ value, pickedDecade, minYear, maxYear, step }: YearPickerInput): YearPickerChoices {
  const firstDecade = Math.floor(minYear / 10) * 10;
  const lastDecade = Math.floor(maxYear / 10) * 10;
  const selectedDecade = value === null ? null : Math.floor(value / 10) * 10;
  const decade = selectedDecade ?? pickedDecade ?? firstDecade;
  if (step === 'decade') {
    return {
      decade,
      choices: range(firstDecade, lastDecade, 10).map((item) => ({ value: item, label: `${item}s` })),
      selection: selectedDecade ?? pickedDecade,
    };
  }
  const years = range(Math.max(minYear, decade), Math.min(maxYear, decade + 9));
  return {
    decade,
    choices: years.map((item) => ({ value: item, label: String(item) })),
    selection: value !== null && years.includes(value) ? value : null,
  };
}
