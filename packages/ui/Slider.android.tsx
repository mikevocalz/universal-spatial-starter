'use client';
import { Slider as ComposeSlider } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, semantics } from '@expo/ui/jetpack-compose/modifiers';
import { View } from './tw';
import { Label } from './html';
import { NEON_FIELD } from './cards/neon-field';
import { FIELD_FACE } from './control-look';
import { MaterialHost } from './material-host.android.tsx';
import { sliderSteps, snapToStep } from './material-theme.ts';
import { TONE_CLASSES, resolveControlTone } from './preset/tones';
import type { SliderProps } from './Slider.types';

/**
 * Android, PICO and Quest: the Material 3 Compose slider. It stays the OS
 * control for the same reason as iOS: drag physics, TalkBack adjust actions
 * and step detents come with it. Its colours come from the Host theme
 * (dynamic colour, or the ATELIER roles: `primary` for the thumb and active
 * track, `secondaryContainer` for the inactive track), not from the tone.
 * The label above it is the kit field label (the tone nameplate with the
 * labs `variant="neon"`), and the label is the slider's content
 * description, its name for TalkBack.
 */
export function Slider({
  value, onValueChange, min = 0, max = 1, step, disabled, label, className, variant, tone, preset,
}: SliderProps) {
  return (
    <View className={`gap-2 ${className ?? ''}`}>
      {label ? <Label className={sliderLabel(variant, tone, preset)}>{label}</Label> : null}
      <MaterialHost matchContents={{ vertical: true }}>
        <ComposeSlider
          value={value}
          min={min}
          max={max}
          steps={sliderSteps(min, max, step)}
          enabled={!disabled}
          onValueChange={(v) => onValueChange(snapToStep(v, min, step))}
          modifiers={label ? [fillMaxWidth(), semantics({ contentDescription: label })] : [fillMaxWidth()]}
        />
      </MaterialHost>
    </View>
  );
}

/** The kit field label, or the labs tone nameplate. */
function sliderLabel(variant: SliderProps['variant'], tone: SliderProps['tone'], preset: SliderProps['preset']) {
  if (variant !== 'neon') return FIELD_FACE.label;
  const c = TONE_CLASSES[resolveControlTone(tone, preset)];
  return `${NEON_FIELD.label} ${c.face} ${c.onFace}`;
}
