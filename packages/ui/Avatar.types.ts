import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';
import type { AvatarGradient, AvatarSize, AvatarVariant } from './avatar-look';

export interface AvatarProps {
  name: string;
  imageUri?: string;
  /** Default md (44px). */
  size?: AvatarSize;
  className?: string;
  /**
   * Default `cornerCut` (alias `neon`): NeonBlade's data-table user tile, a
   * gradient square with the bottom-right corner cut. `bracket` is the night
   * tile with cornice brackets in the preset tone.
   */
  variant?: AvatarVariant;
  /**
   * cornerCut only. A preset (`skyline` default, `harbor`, `sunset`,
   * `neonblade`) or two or more stops, top-left to bottom-right.
   */
  gradient?: AvatarGradient;
  /** bracket only: bracket and initials colour by preset. Default amber (orange). */
  preset?: Preset;
  /** bracket only: bracket and initials colour; overrides the preset. */
  tone?: ControlTone;
  /**
   * A circle (`rounded-full`). Default true: Avatar is one of the kit's four
   * fully round shapes. False brings back the square tile (the corner cut, or
   * the bracket tile with its cornice brackets), kept for the labs routes only.
   */
  rounded?: boolean;
}
