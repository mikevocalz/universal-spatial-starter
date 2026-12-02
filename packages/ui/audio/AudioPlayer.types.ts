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
  /** Labs look: tone of the night panel, tile and waveform; overrides `preset`. Leave out for the ATELIER face. */
  tone?: ControlTone;
  /** Labs look by preset. Leave out for the ATELIER face. */
  preset?: Preset;
  className?: string;
}
