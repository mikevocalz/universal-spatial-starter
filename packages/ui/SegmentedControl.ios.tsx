'use client';
import { Picker, Text } from '@expo/ui/swift-ui';
import { accessibilityLabel, pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';
import { haptics } from './haptics';
import { KitHost } from './KitHost';
import { View } from './tw';
import type { SegmentedControlProps } from './SegmentedControl.types';

/**
 * Apple: a SwiftUI `Picker` in the segmented style, the system segmented
 * control. Each option is a `Text` tagged with its value; VoiceOver reads the
 * group name, each segment, "selected" and "n of m" from the system control,
 * and the selected segment follows the Host's ATELIER tint.
 *
 * The segmented style does not draw the picker's label, so `aria-label` is
 * set as the accessibility label instead. `aria-labelledby` points at a DOM
 * id and has no meaning in a SwiftUI tree; give `aria-label` on Apple.
 * `segmentClassName`, `variant` (including the labs `neon`), `tone`,
 * `preset` and `rounded` style the drawn kit segments and are not applied
 * (see Switch.ios.tsx for the tint).
 */
export function SegmentedControl<T extends string>({
  options, value, onChange, className, 'aria-label': ariaLabel,
}: SegmentedControlProps<T>) {
  const select = (next: string) => {
    const option = options.find((candidate) => candidate.value === next);
    if (!option || option.value === value) return;
    haptics.selection();
    onChange(option.value);
  };
  return (
    <View className={className}>
      <KitHost matchContents={{ vertical: true, horizontal: false }}>
        <Picker
          selection={value}
          onSelectionChange={select}
          modifiers={[pickerStyle('segmented'), ...(ariaLabel ? [accessibilityLabel(ariaLabel)] : [])]}
        >
          {options.map((option) => (
            <Text key={option.value} modifiers={[tag(option.value)]}>
              {option.label}
            </Text>
          ))}
        </Picker>
      </KitHost>
    </View>
  );
}
