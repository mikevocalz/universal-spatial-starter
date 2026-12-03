'use client';
import { Slider as ExpoSlider } from '@expo/ui';
import { tint } from '@expo/ui/swift-ui/modifiers';
import { KitHost } from './KitHost';
import { View } from './tw';
import { Label } from './html';
import { NEON_FIELD } from './cards/neon-field';
import { FIELD_FACE } from './control-look';
import { TONE_CLASSES, resolveControlTone, toneHex } from './preset/tones';
import type { SliderProps } from './Slider.types';

/**
 * Native targets without their own fork (iOS and Android have
 * Slider.ios.tsx and Slider.android.tsx): the `@expo/ui` slider inside the
 * kit Host. A slider keeps the OS control on native because the drag
 * physics, the screen reader adjust actions and the haptic detents are
 * behaviour a hand-rolled track would have to reimplement. The label above
 * it is the kit field label. With the labs `variant="neon"` the label is the
 * tone nameplate and the track takes the tone as its tint.
 */
export function Slider({
  value, onValueChange, min = 0, max = 1, step, disabled, label, className, variant, tone, preset,
}: SliderProps) {
  const neon = variant === 'neon';
  const resolved = resolveControlTone(tone, preset);
  return (
    <View className={`gap-2 ${className ?? ''}`}>
      {label ? <Label className={sliderLabel(variant, tone, preset)}>{label}</Label> : null}
      <KitHost matchContents>
        <ExpoSlider
          value={value}
          onValueChange={onValueChange}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          // SwiftUI takes the colour as a modifier, not a class.
          modifiers={neon ? [tint(toneHex(resolved).face)] : undefined}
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
