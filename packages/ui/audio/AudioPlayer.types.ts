import type { ControlTone } from '../preset/tones';
import type { Preset } from '../preset/presets';

export interface AudioPlayerProps {
  /** File, remote or data: URI of the recording. */
  uri: string;
  /** Length in seconds, when the caller already knows it. */
  duration?: number;
  /** Levels captured at record time. Omitted, the player decodes the file. */
  levels?: readonly number[];
  /** Shown above the waveform. */
  label?: string;
  /** Colour family. Overrides `preset`. */
  tone?: ControlTone;
  /** Theme by preset. Default amber (orange). */
  preset?: Preset;
  className?: string;
}
