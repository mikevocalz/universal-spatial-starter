'use client';
import { useInstanceStore, useStore } from './use-instance-store';
import { tv } from 'tailwind-variants/config';
import { FOCUS_RING } from './control-look';
import { Pressable, Text, View } from './tw';
import { TYPE_SCALE_TV } from './type-scale';

/** The controlled stage displayed by {@linkcode YearGrid}. */
export type YearGridStep = 'decade' | 'year';

/** Props for the controlled {@linkcode YearGrid} picker. */
export interface YearGridProps {
  /** Selected year. `null` deliberately leaves the picker without a default. */
  value: number | null;
  /** Called with a year tile only: choosing a decade never produces a year. */
  onChange: (year: number) => void;
  /** The decade step's spoken group label (e.g. `m04.grid.decades.a11y.label`). */
  groupLabel: string;
  /** The year step's spoken group label, given the decade shown (e.g. `m04.grid.years.a11y.label`). Falls back to {@linkcode YearGridProps.groupLabel}. */
  yearGroupLabel?: (decade: number) => string;
  /** Earliest year offered by {@linkcode YearGrid}. */
  minYear: number;
  /** Latest year offered by {@linkcode YearGrid}. */
  maxYear: number;
  /** Controlled picker stage. */
  step: YearGridStep;
  /** Requests a controlled stage change after a decade is chosen. */
  onStepChange?: (step: YearGridStep) => void;
  className?: string;
}

/**
 * A decade or year tile: the kit control face on the control radius. The
 * chosen tile takes the accent (selection) fill; the rest sit raised behind a
 * `border-strong` edge and sink on hover.
 */
const tile = /*#__PURE__*/ tv({
  slots: {
    root:
      'min-h-12 flex-1 items-center justify-center rounded-control border px-2 py-3 ' +
      `transition-colors duration-fast motion-reduce:transition-none ${FOCUS_RING}`,
    label: 'font-sans text-type-label',
  },
  variants: {
    selected: {
      true: { root: 'border-accent bg-accent hover:bg-accent-pressed', label: 'font-semibold text-on-accent' },
      false: { root: 'border-border-strong bg-surface-raised hover:bg-surface-sunken', label: 'text-text' },
    },
  },
  defaultVariants: { selected: false },
}, TYPE_SCALE_TV);

function range(first: number, last: number, increment = 1) {
  if (last < first) return [];
  return Array.from({ length: Math.floor((last - first) / increment) + 1 }, (_, index) => first + index * increment);
}

/** A controlled two-stage decade and year picker with no implicit selection. */
export function YearGrid({ value, onChange, minYear, maxYear, step, onStepChange, groupLabel, yearGroupLabel, className }: YearGridProps) {
  // A chosen decade is not a chosen year: it is remembered internally so no
  // `value` exists (and no screen-level Continue unlocks) until a year tile
  // is pressed.
  const store = useInstanceStore(() => ({ pickedDecade: null as number | null }));
  const pickedDecade = useStore(store, (state) => state.pickedDecade);
  const setPickedDecade = (pickedDecade: number | null) => store.setState({ pickedDecade });
  const firstDecade = Math.floor(minYear / 10) * 10;
  const lastDecade = Math.floor(maxYear / 10) * 10;
  const selectedDecade = value === null ? null : Math.floor(value / 10) * 10;
  const decade = selectedDecade ?? pickedDecade ?? firstDecade;
  const values = step === 'decade'
    ? range(firstDecade, lastDecade, 10)
    : range(Math.max(minYear, decade), Math.min(maxYear, decade + 9));

  return (
    <View
      role={step === 'year' ? 'radiogroup' : 'group'}
      aria-label={step === 'year' ? (yearGroupLabel?.(decade) ?? groupLabel) : groupLabel}
      className={`flex-row flex-wrap ${className ?? ''}`}
    >
      {values.map((item) => {
        const selected = step === 'year' ? value === item : selectedDecade === item || pickedDecade === item;
        const styles = tile({ selected });
        const label = step === 'decade' ? `${item}s` : String(item);
        return (
          <View key={item} className="w-1/3 p-1">
            <Pressable
              role={step === 'year' ? 'radio' : 'button'}
              aria-checked={step === 'year' ? selected : undefined}
              accessibilityState={step === 'year' ? { selected, checked: selected } : { selected }}
              accessibilityLabel={label}
              onPress={() => {
                if (step === 'decade') {
                  setPickedDecade(item);
                  onStepChange?.('year');
                } else {
                  onChange(item);
                }
              }}
              className={styles.root()}
            >
              <Text className={styles.label()}>{label}</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
