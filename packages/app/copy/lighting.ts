/**
 * Lighting simulation copy (Studio+, W9), shared by the configurator and the
 * room editor.
 */
import { hourLabel } from '../lighting/model';

export const lightingCopy = {
  heading: 'Lighting',
  intro: 'See it in warm lamplight or cool daylight, at any hour from sunrise to dusk.',
  presetLabel: 'Light',
  presets: { warm: 'Warm', neutral: 'Neutral', cool: 'Cool' },
  presetHint: { warm: '2700 K, table lamps', neutral: '4000 K, ceiling light', cool: '6500 K, overcast daylight' },
  timeLabel: 'Time of day',
  times: [
    { hour: 8, label: 'Morning' },
    { hour: 13, label: 'Midday' },
    { hour: 16, label: 'Afternoon' },
    { hour: 19, label: 'Evening' },
  ],
  earlier: 'One hour earlier',
  later: 'One hour later',
  now: (preset: string, hour: number) => `${preset} light at ${hourLabel(hour)}`,
  turnOn: 'Simulate the light',
  turnOff: 'Back to studio light',
  off: 'Studio light: even and shadowless, the way the photographs are lit.',
  locked: 'Light it by time of day with Studio+',
  checking: 'Checking your membership',
} as const;
