'use client';
import { Slider as ExpoSlider } from '@expo/ui';
import { accessibilityLabel } from '@expo/ui/swift-ui/modifiers';
import { KitHost } from './KitHost';
import { View } from './tw';
import { Label } from './html';
import { NEON_FIELD } from './cards/neon-field';
import { FIELD_FACE } from './control-look';
import { TONE_CLASSES, resolveControlTone } from './preset/tones';
import type { SliderProps } from './Slider.types';

/**
 * Apple: the SwiftUI slider. Its filled track and thumb follow the Host's
 * `tint`, which KitHost.ios.tsx reads from `swiftUIColors(scheme).tint`, the
 * "Slider minimum track" row in docs/design/CONTRAST.md. The kit tone table
 * (`toneHex`) no longer colours the track: its faces are not measured against
 * the page in either scheme. The label above the track is the kit field
 * label (the tone nameplate with the labs `variant="neon"`), as on Android
 * and web; it is also set as the slider's accessibility label, since the
 * label is a separate element VoiceOver would otherwise read apart from the
 * control.
 */
export function Slider({
  value, onValueChange, min = 0, max = 1, step, disabled, label, className, variant, tone, preset,
}: SliderProps) {
  return (
    <View className={`gap-2 ${className ?? ''}`}>
      {label ? <Label className={sliderLabel(variant, tone, preset)}>{label}</Label> : null}
      <KitHost matchContents={{ vertical: true, horizontal: false }}>
        <ExpoSlider
          value={value}
          onValueChange={onValueChange}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          modifiers={label ? [accessibilityLabel(label)] : undefined}
        />
      </KitHost>
    </View>
  );
}

/** The kit field label, or the labs tone nameplate. */
function sliderLabel(variant: SliderProps['variant'], tone: SliderProps['tone'], preset: SliderProps['preset']) {
  if (variant !== 'neon') return FIELD_FACE.label;
  const c = TONE_CLASSES[resolveControlTone(tone, preset)];
  return `${NEON_FIELD.label} ${c.face} ${c.onFace}`;
}
