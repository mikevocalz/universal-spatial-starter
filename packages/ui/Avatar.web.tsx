import { SolitoImage } from 'solito/image';
import { View, Text } from './tw';
import { initialsOf } from './surface-look';
import { AVATAR_CLIP_PATH, avatarGradientStops, avatarLook } from './avatar-look';
import { BracketAvatar, PlainAvatar, avatarTile } from './Avatar.shared';
import type { AvatarProps } from './Avatar.types';

/**
 * The kit's avatar: a circle with initials on the sunken surface, or the
 * photo (`PlainAvatar`). Labs looks, opt-in: `variant="cornerCut"` (or a
 * `gradient`) is NeonBlade's data-table user tile, the circle filled with the
 * gradient and initials in night ink, cut square at the bottom-right with
 * `rounded={false}`; `variant="bracket"` is the night bracket tile.
 *
 * Web: the cut is a percentage clip-path, so a caller's size class
 * (`md:h-11 md:w-11`) keeps its proportion.
 */
export function Avatar(props: AvatarProps) {
  const look = avatarLook(props.variant, props.gradient != null);
  if (look === 'bracket') return <BracketAvatar {...props} />;
  if (look === 'plain') return <PlainAvatar {...props} />;
  const { name, imageUri, size = 'md', className, gradient, rounded = true } = props;
  const stops = avatarGradientStops(gradient);
  const s = avatarTile({ size });
  return (
    <View
      role="img"
      aria-label={name}
      className={s.root({ className: `${rounded ? 'rounded-full' : ''} ${className ?? ''}` })}
      // Computed: gradient colours from the prop; clip polygon from the cut ratio.
      style={{ backgroundImage: `linear-gradient(to bottom right, ${stops.join(', ')})`, clipPath: rounded ? undefined : AVATAR_CLIP_PATH } as object}
    >
      <View className={s.face()}>
        {imageUri ? (
          <SolitoImage src={imageUri} alt="" fill unoptimized contentFit="cover" sizes="96px" />
        ) : (
          // Night ink holds 4.5:1 across every preset (avatar-look.test.ts).
          <Text aria-hidden className={s.initials({ className: 'text-ink-950' })}>{initialsOf(name)}</Text>
        )}
      </View>
    </View>
  );
}
