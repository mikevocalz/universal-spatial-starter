// Story data for the chart stories (Charts/*). Not exported from the package.
import type { Preset } from './preset-tones';

export const PRESETS = ['cobalt', 'amber', 'clay', 'azure'] as const satisfies readonly Preset[];
export const PRESET_NAMES: Record<Preset, string> = {
  cobalt: 'Cobalt',
  amber: 'Amber',
  clay: 'Clay',
  azure: 'Azure',
};

export const VISITS = [
  { name: 'Jan', visits: 420, orders: 160 },
  { name: 'Feb', visits: 380, orders: 190 },
  { name: 'Mar', visits: 610, orders: 240 },
  { name: 'Apr', visits: 540, orders: 310 },
  { name: 'May', visits: 820, orders: 400 },
  { name: 'Jun', visits: 940, orders: 470 },
  { name: 'Jul', visits: 1180, orders: 520 },
  { name: 'Aug', visits: 1090, orders: 610 },
  { name: 'Sep', visits: 870, orders: 560 },
  { name: 'Oct', visits: 990, orders: 640 },
  { name: 'Nov', visits: 760, orders: 590 },
  { name: 'Dec', visits: 1240, orders: 720 },
];

export const REGIONS = [
  { name: 'Northeast', orders: 1240, returns: 38 },
  { name: 'Southeast', orders: 980, returns: 31 },
  { name: 'Midwest', orders: 760, returns: 22 },
  { name: 'Southwest', orders: 540, returns: 19 },
  { name: 'West', orders: 210, returns: 7 },
];

export const TYPES = [
  { name: 'Living', value: 42 },
  { name: 'Dining', value: 27 },
  { name: 'Bedroom', value: 18 },
  { name: 'Lighting', value: 9 },
  { name: 'Outdoor', value: 4 },
];

export const SPARK = [12, 18, 14, 22, 19, 27, 25, 31, 29, 36, 34, 41].map((value) => ({ value }));
export const SPARK_DOWN = [41, 37, 39, 30, 32, 27, 24, 26, 20, 18, 21, 15].map((value) => ({ value }));

export const presetControl = { control: 'inline-radio', options: PRESETS } as const;
export const glowControl = { control: 'inline-radio', options: ['none', 'low', 'medium', 'high'] } as const;
export const curveControl = { control: 'inline-radio', options: ['smooth', 'linear', 'step', 'stepAfter', 'stepBefore'] } as const;
