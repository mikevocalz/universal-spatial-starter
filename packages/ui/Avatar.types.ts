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
   * Default `plain`: initials on the sunken surface, or the photo. Labs
   * looks: `cornerCut` (alias `neon`), NeonBlade's gradient user tile, and
   * `bracket`, the night tile with cornice brackets in the preset tone.
   */
  variant?: AvatarVariant;
  /**
   * cornerCut only, and setting it alone picks cornerCut. A preset
   * (`skyline` default, `harbor`, `sunset`, `neonblade`) or two or more
   * stops, top-left to bottom-right.
   */
  gradient?: AvatarGradient;
  /** bracket only: bracket and initials colour by preset. Default amber (orange) on that labs look. */
  preset?: Preset;
  /** bracket only: bracket and initials colour; overrides the preset. */
  tone?: ControlTone;
  /**
   * Pass true for a circular portrait. Plain storefront avatars default to the small
   * control radius. The optional gradient and bracket looks retain their round default.
   */
  rounded?: boolean;
}
