'use client';
import { SegmentedButton, SingleChoiceSegmentedButtonRow, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, semantics } from '@expo/ui/jetpack-compose/modifiers';
import { haptics } from './haptics';
import { MaterialHost } from './material-host.android.tsx';
import { View } from './tw';
import type { SegmentedControlProps } from './SegmentedControl.types';

/**
 * Android, PICO and Quest: Material 3 `SingleChoiceSegmentedButtonRow`, one
 * `SegmentedButton` per option. Compose gives the row its selectable-group
 * semantics and each segment the selected state and the check mark, so
 * TalkBack reads "label, selected, 2 of 4".
 *
 * `aria-label` names the group through the row's content description.
 * Compose has no element ids, so `aria-labelledby` cannot point at a visible
 * label here; give `aria-label` too when the control must be named on
 * Android. The row does not wrap, which makes `segmentClassName` (flex-basis
 * grids) a web concern. Colours come from the Host theme, so `variant`
 * (including the labs `neon`), `tone`, `preset` and `rounded` do not change
 * the Material control.
 */
export function SegmentedControl<T extends string>({
  options, value, onChange, className, 'aria-label': ariaLabel,
}: SegmentedControlProps<T>) {
  return (
    <View className={className}>
      <MaterialHost matchContents={{ vertical: true }}>
        <SingleChoiceSegmentedButtonRow
          modifiers={ariaLabel ? [fillMaxWidth(), semantics({ contentDescription: ariaLabel })] : [fillMaxWidth()]}
        >
          {options.map((option) => (
            <SegmentedButton
              key={option.value}
              selected={option.value === value}
              onClick={() => {
                if (option.value === value) return;
                haptics.selection();
                onChange(option.value);
              }}
            >
              <SegmentedButton.Label>
                <Text>{option.label}</Text>
              </SegmentedButton.Label>
            </SegmentedButton>
          ))}
        </SingleChoiceSegmentedButtonRow>
      </MaterialHost>
    </View>
  );
}
