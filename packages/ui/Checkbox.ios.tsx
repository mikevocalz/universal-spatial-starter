'use client';
import { Toggle } from '@expo/ui/swift-ui';
import { accessibilityValue, disabled as disabledModifier, labelsHidden } from '@expo/ui/swift-ui/modifiers';
import { FIELD_FACE } from './control-look';
import { KitHost } from './KitHost';
import { Text } from './Text';
import { View } from './tw';
import type { CheckboxProps } from './Checkbox.web';

/**
 * Apple has no checkbox control: iOS settings and forms use a switch for an
 * on/off choice, and `@expo/ui`'s own universal Checkbox renders a SwiftUI
 * `Toggle` on iOS (build/universal/Checkbox/index.ios.js). This does the
 * same, so the kit's checkbox is the system switch with its label, tinted by
 * the Host's ATELIER `tint`.
 *
 * `error` stays under the row as kit text with the alert role, as on the
 * other platforms. `variant` (including the labs `neon`), `tone`, `preset`
 * and `rounded` style the drawn kit box and are not applied here (see
 * Switch.ios.tsx).
 *
 * `hideLabel` keeps `label` on the Toggle, so VoiceOver still reads it, and
 * hides the text with `labelsHidden()`; the Host then sizes to the switch
 * alone. A switch has no mixed state, so `indeterminate` shows it off, sets
 * the VoiceOver value to "Mixed", and a tap reports `onChange(true)`, the
 * same as the drawn box's press.
 */
export function Checkbox({ checked, onChange, label, disabled, className, error, indeterminate, hideLabel }: CheckboxProps) {
  const modifiers = [
    ...(hideLabel ? [labelsHidden()] : []),
    ...(indeterminate ? [accessibilityValue('Mixed')] : []),
    ...(disabled ? [disabledModifier(true)] : []),
  ];
  return (
    <View className={`gap-1 ${className ?? ''}`}>
      <KitHost matchContents={hideLabel ? true : { vertical: true, horizontal: false }}>
        <Toggle
          isOn={indeterminate ? false : checked}
          onIsOnChange={(next) => onChange(indeterminate ? true : next)}
          label={label}
          modifiers={modifiers.length ? modifiers : undefined}
        />
      </KitHost>
      {error ? <Text role="alert" className={FIELD_FACE.message}>{error}</Text> : null}
    </View>
  );
}
