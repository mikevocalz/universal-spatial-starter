import { brand, palette } from '@acme/theme';
import { neonColor, neonToken, type NeonColorInput, type NeonToken } from '../neon/colors.ts';
import { shadeSteps, type ShadeSteps } from '../neon/shade.ts';
import type { Preset } from './presets.ts';

/** Solid tone families a chart, table or nav can take. */
export type ChartTone = 'orange' | 'royal' | 'carolina' | 'leaf' | 'apple';

/** Clay's brick: the deep orange step, not the hero orange. */
const BRICK = palette.orange[700];

/**
 * Each preset's series colours, in order. The first is the hero.
 *   cobalt: carolina over royal.
 *   amber: orange lead, royal structure.
 *   clay: brick (orange 700), apple as accent, then leaf.
 *   azure: royal lead with carolina light.
 */
const PRESET_SERIES: Record<Preset, string[]> = {
  cobalt: ['carolina', 'royal', 'orange', 'leaf', 'apple'],
  amber: ['orange', 'royal', 'carolina', 'leaf', 'apple'],
  clay: [BRICK, 'apple', 'leaf', 'carolina', 'royal'],
  azure: ['royal', 'carolina', 'leaf', 'orange', 'apple'],
};

/**
 * The solid tone family that leads each preset's charts, table and nav.
 * It follows the series hero, so it differs from PRESET_TONE (Cobalt's
 * charts lead carolina, Clay's orange, Azure's royal).
 */
export const PRESET_CHART_TONE: Record<Preset, ChartTone> = {
  cobalt: 'carolina',
  amber: 'orange',
  clay: 'orange',
  azure: 'royal',
};

/** Window-light colour per preset, matching CityBlocks. */
export const PRESET_LIGHT: Record<Preset, string> = {
  cobalt: palette.carolina[200],
  amber: palette.orange[300],
  clay: palette.orange[300],
  azure: palette.carolina[300],
};

export function presetSeries(preset: Preset = 'amber'): string[] {
  return PRESET_SERIES[preset];
}

export function presetTone(preset: Preset = 'amber'): ChartTone {
  return PRESET_CHART_TONE[preset];
}

/**
 * The colour for series `i`: an explicit colour wins (NeonBlade presets map
 * onto brand tokens), otherwise the preset's i-th tone.
 */
export function seriesColor(i: number, preset: Preset = 'amber', color?: NeonColorInput): string {
  if (color) return neonColor(color).base;
  const tones = PRESET_SERIES[preset];
  return neonColor(tones[i % tones.length]!).base;
}

/** Solid shade steps for series `i` (face, side, top, ...). */
export function seriesShades(i: number, preset: Preset = 'amber', color?: NeonColorInput): ShadeSteps {
  if (color) return shadeSteps(color);
  const tones = PRESET_SERIES[preset];
  return shadeSteps(tones[i % tones.length]!);
}

/** The keyline under a line: royal under everything except royal, which takes night. */
export function keylineFor(color: string): string {
  const token: NeonToken | null = neonToken(color);
  if (token === 'royal' || color.toUpperCase() === brand.royal) return palette.royal[950];
  return brand.royal;
}
