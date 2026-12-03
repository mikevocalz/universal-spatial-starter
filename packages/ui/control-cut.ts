import { palette } from '@acme/theme';
import { resolveAccent, resolveControlTone, toneInput, type ControlTone } from './preset/tones.ts';
import type { Preset } from './preset/presets.ts';
import type { ControlLook } from './control-look.ts';

// Labs only: tones for the corner-cut faces (`cut`). Kept apart from
// control-look.ts so the ATELIER controls never load the palette or tone tables.

/**
 * Tone for a cut face. `destructive` is always apple; then an explicit
 * `tone`; `accent` takes the preset's second voice (royal for Amber and
 * Azure, carolina Cobalt, apple Clay); otherwise the preset's main tone.
 */
export function cutTone(opts: { tone?: ControlTone; preset?: Preset; destructive?: boolean; accent?: boolean }): ControlTone {
  if (opts.destructive) return 'apple';
  if (opts.accent && !opts.tone) {
    const accent = resolveAccent(opts.preset ?? 'amber');
    return accent === 'white' ? 'royal' : accent;
  }
  return resolveControlTone(opts.tone, opts.preset);
}

/**
 * CornerCutFrame tone input for a look. Outline frames draw their border in
 * the face colour, and brick's face (orange 800) is too dark to hold 3:1 as a
 * control edge on night, so brick outlines use its control-border step (700),
 * the same one TONE_CLASSES.brick.controlBorder names.
 */
export function frameTone(look: ControlLook, tone: ControlTone): string {
  if (look === 'outline' && tone === 'brick') return palette.orange[700];
  return toneInput(tone);
}

/** The unavailable frame: a night face behind an ink keyline, no depth plate, no glow. */
export const DISABLED_FRAME_TONE: string = palette.ink[700];

