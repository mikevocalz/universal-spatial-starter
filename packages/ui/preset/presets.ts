/**
 * The four presets (tone presets). Every component with a `preset` prop, every
 * story's preset control and every background theme reads this list.
 */
export type Preset = 'cobalt' | 'amber' | 'clay' | 'azure';

/** Every preset, in display order. */
export const PRESETS: readonly Preset[] = ['cobalt', 'amber', 'clay', 'azure'];

/** Display names. */
export const PRESET_NAME: Record<Preset, string> = {
  cobalt: 'Cobalt',
  amber: 'Amber',
  clay: 'Clay',
  azure: 'Azure',
};

/** The backgrounds' name for PRESET_NAME; kept so `PRESET_NAMES` stays a public export. */
export const PRESET_NAMES = PRESET_NAME;
