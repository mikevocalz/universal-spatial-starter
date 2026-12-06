'use client';
import { Pressable, Text, View } from '@acme/ui/tw';
import { lightingCopy as copy } from '../copy/lighting';
import { clampHour, DEFAULT_LIGHTING, FIRST_HOUR, LAST_HOUR, LIGHTING_PRESETS, type LightingSetting } from './model';
import { LINK_TEXT } from '@acme/ui/control-look';

const CHIP =
  'min-h-11 items-center rounded-control justify-center border px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const on = 'border-accent bg-accent';
const off = 'border-border-strong bg-surface-raised hover:bg-surface-sunken';

/**
 * The Studio+ light simulation's controls: a colour preset and the hour of
 * day, or studio light (off). Toggle buttons (`aria-pressed`) in labelled
 * groups rather than a slider: each is one Tab stop and one press, the same
 * on web, VoiceOver and TalkBack, without a roving-focus radio pattern that
 * React Native has no keyboard model for.
 */
export function LightingControls({ value, onChange }: { value: LightingSetting | null; onChange: (next: LightingSetting | null) => void }) {
  if (!value) {
    return (
      <View className="gap-3">
        <Text className="font-sans text-base text-text-muted">{copy.off}</Text>
        <Pressable role="button" onPress={() => onChange(DEFAULT_LIGHTING)} className={`${CHIP} ${on} self-start`}>
          <Text className="font-sans text-base font-semibold text-on-accent">{copy.turnOn}</Text>
        </Pressable>
      </View>
    );
  }
  const setHour = (hour: number) => {
    const next = clampHour(hour);
    if (next !== value.hour) onChange({ ...value, hour: next });
  };
  return (
    <View className="gap-5">
      <View className="gap-2">
        <Text className="font-sans text-sm font-semibold text-text">{copy.presetLabel}</Text>
        <View role="group" aria-label={copy.presetLabel} className="flex-row flex-wrap gap-2">
          {LIGHTING_PRESETS.map((preset) => {
            const selected = value.preset === preset;
            return (
              <Pressable key={preset} role="button" aria-pressed={selected} aria-label={`${copy.presets[preset]}, ${copy.presetHint[preset]}`} onPress={() => onChange({ ...value, preset })} className={`${CHIP} ${selected ? on : off}`}>
                <Text className={`font-sans text-base ${selected ? 'font-semibold text-on-accent' : 'text-text'}`}>{copy.presets[preset]}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text className="font-sans text-sm text-text-muted">{copy.presetHint[value.preset]}</Text>
      </View>
      <View className="gap-2">
        <Text className="font-sans text-sm font-semibold text-text">{copy.timeLabel}</Text>
        <View role="group" aria-label={copy.timeLabel} className="flex-row flex-wrap gap-2">
          {copy.times.map((t) => {
            const selected = value.hour === t.hour;
            return (
              <Pressable key={t.hour} role="button" aria-pressed={selected} onPress={() => setHour(t.hour)} className={`${CHIP} ${selected ? on : off}`}>
                <Text className={`font-sans text-base ${selected ? 'font-semibold text-on-accent' : 'text-text'}`}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View className="flex-row items-center gap-2">
          <Pressable role="button" aria-label={copy.earlier} aria-disabled={value.hour <= FIRST_HOUR} onPress={() => setHour(value.hour - 1)} className={`${CHIP} ${off} ${value.hour <= FIRST_HOUR ? 'opacity-50' : ''}`}>
            <Text className="font-sans text-base font-semibold text-text">−</Text>
          </Pressable>
          <Text aria-live="polite" className="min-w-40 text-center font-sans text-base tabular-nums text-text">{copy.now(copy.presets[value.preset], value.hour)}</Text>
          <Pressable role="button" aria-label={copy.later} aria-disabled={value.hour >= LAST_HOUR} onPress={() => setHour(value.hour + 1)} className={`${CHIP} ${off} ${value.hour >= LAST_HOUR ? 'opacity-50' : ''}`}>
            <Text className="font-sans text-base font-semibold text-text">+</Text>
          </Pressable>
        </View>
      </View>
      <Pressable role="button" onPress={() => onChange(null)} className="min-h-11 justify-center self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        <Text className={`font-sans text-base ${LINK_TEXT}`}>{copy.turnOff}</Text>
      </Pressable>
    </View>
  );
}
