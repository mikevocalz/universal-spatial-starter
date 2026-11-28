// Re-export shim: surface tones live in ../district.
export { DISTRICTS, DISTRICT_NAME, type District } from '../district/districts.ts';
export {
  DISTRICT_TONES, TONES, TONE_CLASSES, resolveTone, resolveAccent, toneClasses, type Tone,
  type ToneClasses,
} from '../district/tones.ts';
