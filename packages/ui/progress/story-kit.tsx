// Shared bits for the progress and element stories.
import type { ReactNode } from 'react';
import { PRESETS, PRESET_NAME, type Preset } from '../preset/presets';
import { Heading, Section } from '../html';
import { View } from '../tw';

export const presetControl = { control: 'inline-radio', options: PRESETS } as const;
export const colorControl = {
  control: 'select',
  options: [undefined, 'orange', 'royal', 'carolina', 'leaf', 'apple', 'brick', 'white', 'cyan', 'pink', 'green'],
} as const;

/** One cell per preset: stacked on phones, a 2x2 grid from md up. */
export function PresetGrid({ children }: { children: (preset: Preset) => ReactNode }) {
  return (
    <View className="gap-4 p-4 md:flex-row md:flex-wrap">
      {PRESETS.map((preset) => (
        <Section key={preset} className="gap-3 border-2 border-ink-800 bg-ink-950 p-4 md:w-[calc(50%-0.5rem)]">
          <Heading level={3} className="my-0 font-display text-base text-ink-50">{PRESET_NAME[preset]}</Heading>
          {children(preset)}
        </Section>
      ))}
    </View>
  );
}
