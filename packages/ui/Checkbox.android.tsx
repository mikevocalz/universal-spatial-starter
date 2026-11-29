'use client';
import { layout, space } from '@acme/theme';
import { Checkbox as ComposeCheckbox, Row, Text, TriStateCheckbox, useMaterialColors } from '@expo/ui/jetpack-compose';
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
 * `indeterminate` swaps in Compose's `TriStateCheckbox`, which carries the
 * mixed state to TalkBack ("partially checked"). `hideLabel` draws the box
 * alone with `label` as its content description; the box keeps Material's
 * 48 dp minimum touch target.
 *
 * Colours come from the Host theme, so `tone`, `preset`, `rounded` and
 * `variant` do not change the Material control.
 */
export function Checkbox({ checked, onChange, label, disabled, className, error, indeterminate, hideLabel }: CheckboxProps) {
  const props = { checked, onChange, label, disabled, error, indeterminate };
  return (
    <View className={`gap-1 ${className ?? ''}`}>
      <MaterialHost matchContents>
        {hideLabel || indeterminate ? <TriStateBox {...props} showLabel={!hideLabel} /> : <CheckboxRow {...props} />}
      </MaterialHost>
      {error ? <KitText role="alert" className={NEON_FIELD.message}>{error}</KitText> : null}
    </View>
  );
}

type RowProps = Pick<CheckboxProps, 'checked' | 'onChange' | 'label' | 'disabled' | 'error' | 'indeterminate'>;

function errorColors(error: string | undefined, roles: ReturnType<typeof useMaterialColors>) {
  return error ? { checkedColor: roles.error, uncheckedColor: roles.error } : undefined;
}

/**
 * The tri-state box, clickable on its own. Compose's `TriStateCheckbox` with
 * an `onClick` applies `triStateToggleable` with the checkbox role, so the
 * mixed state is announced; `toggleable` on a row takes a boolean and cannot
 * say "mixed". The box's content description is the label. A visible label
 * beside a mixed box is read a second time as plain text, because the
 * `@expo/ui` modifiers have no way to hide a node from TalkBack; the kit's
 * only mixed box (DataTable's "Select all rows") hides its label.
 */
function TriStateBox({ checked, onChange, label, disabled, error, indeterminate, showLabel }: RowProps & { showLabel: boolean }) {
  const roles = useMaterialColors();
  return (
    <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: space[2] }}>
      <TriStateCheckbox
        state={indeterminate ? 'indeterminate' : checked ? 'on' : 'off'}
        enabled={!disabled}
        onClick={() => { haptics.selection(); onChange(!!indeterminate || !checked); }}
        colors={errorColors(error, roles)}
        modifiers={[semantics({ contentDescription: error ? `${label}, ${error}` : label })]}
      />
      {showLabel ? <Text style={{ typography: 'bodyLarge' }}>{label}</Text> : null}
    </Row>
  );
}

// A child of the Host, so useMaterialColors() reads the palette the Host themes with.
function CheckboxRow({
  checked, onChange, label, disabled, error,
}: RowProps) {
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
        colors={errorColors(error, roles)}
      />
      <Text style={{ typography: 'bodyLarge' }}>{label}</Text>
    </Row>
  );
}
