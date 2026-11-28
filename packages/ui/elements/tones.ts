// Re-export shim: surface tones live in ../preset.
export { PRESETS, PRESET_NAME, type Preset } from '../preset/presets.ts';
export {
  PRESET_TONES, TONES, TONE_CLASSES, resolveTone, resolveAccent, toneClasses, type Tone,
  type ToneClasses,
} from '../preset/tones.ts';
