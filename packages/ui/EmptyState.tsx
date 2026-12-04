import { cloneElement, isValidElement, type ReactElement } from 'react';
import { tv } from 'tailwind-variants';
import { View } from './tw';
import { FadeIn, ScaleIn } from './motion';
import { Text } from './Text';
import { TONE_CLASSES, resolveControlTone, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';
import { skylineHeights, withoutTextColour } from './surface-look';
import { Image, type ImageProps, type SchemeArt } from './Image';
import { Heading } from './html';

/**
 * The kit's empty state: the icon quiet on a sunken tile, then a display
 * title and muted copy, all from the semantic tokens so it follows the
 * scheme. `illustration` or `art` swaps the tile for the caller's art; with
 * none of them, the state opens on its title. Setting `preset` or `tone`
 * opts into the labs look: the icon on a solid tone tile with a depth plate,
 * standing on a small night skyline.
 */
const emptyState = /*#__PURE__*/ tv({
  slots: {
    root: 'items-center justify-center gap-2 p-10',
    mark: 'relative mb-3 h-24 w-44 items-center justify-end',
    illustration: 'mb-3 w-full max-w-content-form items-center',
    skyline: 'absolute inset-x-0 bottom-1 h-14 flex-row items-end gap-1',
    building: 'flex-1 bg-ink-800',
    street: 'absolute inset-x-0 bottom-0 h-1 rounded-xs',
    tile: 'relative mb-1 h-[70px] w-[70px]',
    // Plate and face sit offset side by side, not nested, so both take the control radius.
    plate: 'absolute bottom-0 right-0 left-1.5 top-1.5 rounded-control',
    face: 'absolute left-0 top-0 bottom-1.5 right-1.5 items-center justify-center rounded-control border-2 border-ink-950',
    quiet: 'mb-3 h-16 w-16 items-center justify-center rounded-control bg-surface-sunken',
    title: 'text-center font-display text-xl leading-tight text-text md:text-2xl',
    description: 'max-w-content-form text-center',
    action: 'mt-3 items-center',
  },
});

export interface EmptyStateProps {
  /**
   * The glyph on the tile above the title. Ignored when `illustration` or
   * `art` is set. With neither, the state starts at its title and leaves no gap.
   */
  icon?: React.ReactNode;
  /**
   * Art that replaces the icon tile and skyline. The caller owns its
   * accessible name (an image with alt text, or `aria-hidden` art). Pass
   * nothing while the art does not exist yet: the slot renders nothing,
   * never a placeholder.
   */
  illustration?: React.ReactNode;
  /**
   * Decorative art with a light and a dark source (an `@acme/assets/motif`
   * entry), drawn at its own aspect in the illustration slot and swapped by
   * scheme. `illustration` wins when both are set.
   */
  art?: SchemeArt;
  title: string;
  /**
   * Renders the title as a heading at this level, for a state that stands in
   * for a page section (an empty bag, a signed-out orders list), or 1 when
   * the state is the whole page (a 404, an error screen). Leave out where the
   * state sits under a heading of its own.
   */
  titleLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  /** Id on the title, so a region can be labelled by it. */
  titleId?: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  /** Labs look: tone tile and skyline coloured by preset. Leave out for the ATELIER face. */
  preset?: Preset;
  /** Labs look: tile colour; overrides the preset. Leave out for the ATELIER face. */
  tone?: ControlTone;
}

export function EmptyState({ icon, illustration, art, title, titleLevel, titleId, description, action, className, preset, tone }: EmptyStateProps) {
  const neon = tone != null || preset != null;
  const toneName = resolveControlTone(tone, preset);
  const t = TONE_CLASSES[toneName];
  const on = neon ? (toneName === 'apple' ? 'text-ink-950' : t.onFace) : 'text-text-muted';
  const s = emptyState();
  // The tile sets the icon colour (a tone face would swallow a caller's
  // `text-text-muted`), so any colour class on the icon is replaced.
  const glyph = isValidElement(icon)
    ? cloneElement(icon as ReactElement<{ className?: string }>, {
        className: `${withoutTextColour((icon as ReactElement<{ className?: string }>).props.className)} ${on}`,
      })
    : icon;

  return (
    <FadeIn className={s.root({ className })}>
      {illustration ? (
        <ScaleIn delay={80} className={s.illustration()}>{illustration}</ScaleIn>
      ) : art ? (
        <ScaleIn aria-hidden delay={80} className={s.illustration()}>
          {/* Computed geometry: the box keeps the art's own proportions. */}
          <View className="w-full" style={{ aspectRatio: art.width / art.height }}>
            <Image
              src={art.light as ImageProps['src']}
              darkSrc={art.dark as ImageProps['src']}
              alt=""
              unoptimized
              className="h-full w-full"
              sizes="(min-width: 40rem) 40rem, 100vw"
            />
          </View>
        </ScaleIn>
      ) : icon && !neon ? (
        <ScaleIn aria-hidden delay={80} className={s.quiet()}>{glyph}</ScaleIn>
      ) : icon ? (
        <ScaleIn aria-hidden delay={80} className={s.mark()}>
          <View className={s.skyline()}>
            {skylineHeights(1, 11).map((h, i) => (
              // Computed geometry: each building's height is a share of the strip.
              <View key={i} className={s.building()} style={{ height: `${h}%` }} />
            ))}
          </View>
          <View className={s.street({ className: t.face })} />
          <View className={s.tile()}>
            <View className={s.plate({ className: t.plate })} />
            <View className={s.face({ className: t.face })}>{glyph}</View>
          </View>
        </ScaleIn>
      ) : null}
      {titleLevel ? (
        <Heading level={titleLevel} id={titleId} className={s.title({ className: 'my-0' })}>{title}</Heading>
      ) : (
        <Text nativeID={titleId} className={s.title()}>{title}</Text>
      )}
      {description ? (
        <Text tone="muted" className={s.description()}>{description}</Text>
      ) : null}
      {action ? <View className={s.action()}>{action}</View> : null}
    </FadeIn>
  );
}
