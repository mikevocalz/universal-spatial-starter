'use client';
import { Toggle } from '@expo/ui/swift-ui';
import { disabled as disabledModifier } from '@expo/ui/swift-ui/modifiers';
import { KitHost } from './KitHost';
import { View } from './tw';
import type { SwitchProps } from './Switch.types';

/**
 * Apple: the SwiftUI `Toggle` in its switch style, label on the leading side
 * as in Settings. VoiceOver reads the label, the "Switch button" trait and
 * on/off from the system control, and the track is tinted by the Host's
 * ATELIER `tint` (KitHost.ios.tsx).
 *
 * `tone` and `preset` are accepted so callers keep one prop set across
 * platforms, but they do not recolour the track here: the on state must
 * clear 3:1 against the page (WCAG 1.4.11), and `tint` is the colour
 * docs/design/CONTRAST.md measures for "Toggle on track". `rounded` and
 * `variant` describe the drawn kit toggle and have no SwiftUI counterpart.
 */
export function Switch({ value, onChange, label, disabled, className }: SwitchProps) {
  return (
    <View className={className}>
      <KitHost matchContents={{ vertical: true, horizontal: false }}>
        <Toggle
          isOn={value}
          onIsOnChange={onChange}
          label={label}
          modifiers={disabled ? [disabledModifier(true)] : undefined}
        />
      </KitHost>
    </View>
  );
}
