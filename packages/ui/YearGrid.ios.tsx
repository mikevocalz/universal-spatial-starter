'use client';
import { Picker, Text } from '@expo/ui/swift-ui';
import { accessibilityLabel, pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';
import { KitHost } from './KitHost';
import { View } from './tw';
import { useInstanceStore, useStore } from './use-instance-store';
import { yearPickerChoices } from './year-picker-model';
import type { YearGridProps } from './YearGrid.tsx';

/** Tag of the row shown while nothing is chosen. Years and decades are tagged with their number. */
const NONE = 'none';

/**
 * Apple: each step is a SwiftUI menu `Picker`, the system pop-up list.
 *
 * Not `DatePicker`: SwiftUI's date picker always holds a full date with a
 * day and month, and always has one selected, while this control picks a
 * year and must start with none (`value: null`, no implicit selection). The
 * menu picker keeps both rules: its first row, tagged `NONE`, is the group
 * label and is what shows until the person picks, and choosing a decade
 * never produces a year. The decade menu always rests on that row, so every
 * decade, the one picked last included, reports when it is picked
 * (`yearPickerChoices`). The two controlled steps and `onStepChange` work as
 * on the other platforms; the year step lists that decade's years.
 */
export function YearGrid({ value, onChange, minYear, maxYear, step, onStepChange, groupLabel, yearGroupLabel, className }: YearGridProps) {
  const store = useInstanceStore(() => ({ pickedDecade: null as number | null }));
  const pickedDecade = useStore(store, (state) => state.pickedDecade);
  const { decade, choices, selection } = yearPickerChoices({ value, pickedDecade, minYear, maxYear, step });
  const name = step === 'year' ? (yearGroupLabel?.(decade) ?? groupLabel) : groupLabel;

  const select = (tagValue: string) => {
    const choice = choices.find((candidate) => String(candidate.value) === tagValue);
    if (!choice) return;
    if (step === 'decade') {
      store.setState({ pickedDecade: choice.value });
      onStepChange?.('year');
    } else {
      onChange(choice.value);
    }
  };

  return (
    <View className={className}>
      <KitHost matchContents>
        <Picker
          selection={selection === null ? NONE : String(selection)}
          onSelectionChange={select}
          modifiers={[pickerStyle('menu'), accessibilityLabel(name)]}
        >
          <Text modifiers={[tag(NONE)]}>{name}</Text>
          {choices.map((choice) => (
            <Text key={choice.value} modifiers={[tag(String(choice.value))]}>
              {choice.label}
            </Text>
          ))}
        </Picker>
      </KitHost>
    </View>
  );
}
