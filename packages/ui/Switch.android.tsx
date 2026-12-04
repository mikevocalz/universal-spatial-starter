'use client';
import { layout, space } from '@acme/theme';
import { Icon, Row, Switch as ComposeSwitch, Text } from '@expo/ui/jetpack-compose';
import { defaultMinSize, fillMaxWidth, toggleable, weight } from '@expo/ui/jetpack-compose/modifiers';
import { haptics } from './haptics';
import { MaterialHost } from './material-host.android.tsx';
import checkSymbol from './material-symbols/check.xml';
import { View } from './tw';
import type { SwitchProps } from './Switch.types';

/**
 * Android, PICO and Quest: the Material 3 Compose `Switch` with its label in
 * one toggleable row, so the whole row is the touch target and TalkBack reads
 * "label, switch, on". The switch itself takes no `onCheckedChange`: per
 * `@expo/ui/jetpack-compose` Switch/index.d.ts that leaves input and
 * semantics to the parent's `toggleable` modifier. A checked thumb carries
 * the Material Symbols check (the spec's "with icon" switch).
 *
 * Colours come from the Host theme (dynamic colour, or the ATELIER roles), so
 * `variant` (including the labs `neon`), `tone`, `preset` and `rounded` are
 * accepted for the shared API and do not change the Material control.
 */
export function Switch({ value, onChange, label, disabled, className }: SwitchProps) {
  const toggle = () => {
    haptics.selection();
    onChange(!value);
  };
  return (
    <View className={className}>
      <MaterialHost matchContents={{ vertical: true }}>
        <Row
          verticalAlignment="center"
          horizontalArrangement={{ spacedBy: space[4] }}
          modifiers={[
            fillMaxWidth(),
            defaultMinSize({ minHeight: layout.minTargetAndroidDp }),
            toggleable(value, toggle, { role: 'switch', enabled: !disabled }),
          ]}
        >
          <Text style={{ typography: 'bodyLarge' }} modifiers={[weight(1)]}>{label}</Text>
          <ComposeSwitch value={value} enabled={!disabled}>
            {value ? (
              <ComposeSwitch.ThumbContent>
                <Icon source={checkSymbol} size={ComposeSwitch.DefaultIconSize} />
              </ComposeSwitch.ThumbContent>
            ) : null}
          </ComposeSwitch>
        </Row>
      </MaterialHost>
    </View>
  );
}
