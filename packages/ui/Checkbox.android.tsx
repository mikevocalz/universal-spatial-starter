'use client';
import { layout, space } from '@acme/theme';
import { Checkbox as ComposeCheckbox, Row, Text, useMaterialColors } from '@expo/ui/jetpack-compose';
import { defaultMinSize, semantics, toggleable } from '@expo/ui/jetpack-compose/modifiers';
import { haptics } from './haptics';
import { MaterialHost } from './material-host.android.tsx';
import { NEON_FIELD } from './cards/neon-field';
import { Text as KitText, View } from './tw';
import type { NeonCheckboxProps } from './cards/NeonCheckbox';

export interface CheckboxProps extends NeonCheckboxProps {
  /** Kept for the shared API; Android always draws the Material 3 checkbox. */
  variant?: 'default' | 'neon';
}

/**
 * Android, PICO and Quest: the Material 3 Compose `Checkbox` leading its label
 * in one toggleable row (role checkbox), the whole row the touch target. An
 * error paints the box in the theme's `error` role, as Material's error
 * checkbox does; the message sits under the row as an alert and is also
 * the row's content description, so TalkBack reads it with the control.
 *
 * Colours come from the Host theme, so `tone`, `preset`, `rounded` and
 * `variant` do not change the Material control.
 */
export function Checkbox({ checked, onChange, label, disabled, className, error }: CheckboxProps) {
  return (
    <View className={`gap-1 ${className ?? ''}`}>
      <MaterialHost matchContents>
        <CheckboxRow checked={checked} onChange={onChange} label={label} disabled={disabled} error={error} />
      </MaterialHost>
      {error ? <KitText role="alert" className={NEON_FIELD.message}>{error}</KitText> : null}
    </View>
  );
}

// A child of the Host, so useMaterialColors() reads the palette the Host themes with.
function CheckboxRow({
  checked, onChange, label, disabled, error,
}: Pick<CheckboxProps, 'checked' | 'onChange' | 'label' | 'disabled' | 'error'>) {
  const roles = useMaterialColors();
  return (
    <Row
      verticalAlignment="center"
      horizontalArrangement={{ spacedBy: space[2] }}
      modifiers={[
        defaultMinSize({ minHeight: layout.minTargetAndroidDp }),
        toggleable(checked, () => { haptics.selection(); onChange(!checked); }, { role: 'checkbox', enabled: !disabled }),
        // The row merges its children, so TalkBack reads the label, then the error, then the state.
        ...(error ? [semantics({ contentDescription: error })] : []),
      ]}
    >
      <ComposeCheckbox
        value={checked}
        enabled={!disabled}
        colors={error ? { checkedColor: roles.error, uncheckedColor: roles.error } : undefined}
      />
      <Text style={{ typography: 'bodyLarge' }}>{label}</Text>
    </Row>
  );
}
