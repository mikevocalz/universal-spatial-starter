// One preset + tone module for the whole kit. Components, charts,
// backgrounds and stories all read presets, tone classes, series colours
// and background themes from here; nothing else declares a preset list.
export { PRESETS, PRESET_NAME, PRESET_NAMES, type Preset } from './presets.ts';
export {
  TONES, CONTROL_TONES, PRESET_TONES, PRESET_TONE, TONE_CLASSES,
  resolveTone, resolveControlTone, resolveAccent, toneClasses, toneVariants, toneHex, toneInput,
  type Tone, type ControlTone, type ToneClasses, type ToneHex,
} from './tones.ts';
export {
  PRESET_CHART_TONE, PRESET_LIGHT, presetSeries, presetTone, seriesColor, seriesShades, keylineFor,
  type ChartTone,
} from './series.ts';
export { THEMES, steps, skyBands, type PresetTheme } from './themes.ts';
