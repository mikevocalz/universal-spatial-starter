'use client';
import { Toggle } from '@expo/ui/swift-ui';
import { disabled as disabledModifier } from '@expo/ui/swift-ui/modifiers';
import { NEON_FIELD } from './cards/neon-field';
import { KitHost } from './KitHost';
import { Text } from './Text';
import { View } from './tw';
import type { CheckboxProps } from './Checkbox.tsx';

/**
 * Apple has no checkbox control: iOS settings and forms use a switch for an
 * on/off choice, and `@expo/ui`'s own universal Checkbox renders a SwiftUI
 * `Toggle` on iOS (build/universal/Checkbox/index.ios.js). This does the
 * same, so the kit's checkbox is the system switch with its label, tinted by
 * the Host's ATELIER `tint`.
 *
 * `error` stays under the row as kit text with the alert role, as on the
 * other platforms. `tone`, `preset`, `rounded` and `variant` style the drawn
 * kit box and are not applied here (see Switch.ios.tsx).
 */
export function Checkbox({ checked, onChange, label, disabled, className, error }: CheckboxProps) {
  return (
    <View className={`gap-1 ${className ?? ''}`}>
      <KitHost matchContents={{ vertical: true, horizontal: false }}>
        <Toggle
          isOn={checked}
          onIsOnChange={onChange}
          label={label}
          modifiers={disabled ? [disabledModifier(true)] : undefined}
        />
      </KitHost>
      {error ? <Text role="alert" className={NEON_FIELD.message}>{error}</Text> : null}
    </View>
  );
}
