// Re-export shim: control tones live in ../preset. `resolveTone` here keeps
// the control signature (tone, preset); the shared module calls it resolveControlTone.
export { PRESETS, PRESET_NAME, type Preset } from '../preset/presets.ts';
export {
  PRESET_TONE, CONTROL_TONES, TONE_CLASSES, resolveControlTone as resolveTone, toneHex, toneInput,
  toneVariants, type ControlTone, type ToneClasses, type ToneHex,
} from '../preset/tones.ts';
