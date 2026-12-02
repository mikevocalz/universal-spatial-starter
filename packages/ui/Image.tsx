'use client';
import type { ComponentProps } from 'react';
import { tv } from 'tailwind-variants';
import { SolitoImage } from 'solito/image';
import { View } from './tw';
import { TONE_CLASSES, resolveControlTone, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

type SolitoImageProps = ComponentProps<typeof SolitoImage>;

/**
 * The keyline-and-plate frame, opt-in through `framed`: a heavy keyline
 * around the picture over a solid depth plate stepped down and right. A
 * night keyline on a steel plate by default; a `preset` or `tone` turns the
 * keyline to the tone face and the plate to its darker step. Plate and frame
 * both fit inside the box the caller sizes, so the image never spills into
 * the layout around it.
 */
const frame = /*#__PURE__*/ tv({
  slots: {
    root: 'relative',
    plate: 'absolute bottom-0 left-1.5 right-0 top-1.5',
    face: 'absolute bottom-1.5 left-0 right-1.5 top-0 overflow-hidden border-2 bg-ink-900',
  },
  variants: {
    // Plate and face sit side by side, offset, not nested: both take the media radius.
    rounded: { true: { plate: 'rounded-media', face: 'rounded-media' } },
  },
});

export interface ImageProps extends Omit<SolitoImageProps, 'fill'> {
  /** Tailwind classes for the wrapper (size the image here when using fill). */
  className?: string;
  /** Fill the wrapper (wrapper must have dimensions via className). Default true when no width/height given. */
  fill?: boolean;
  /** Keyline and depth plate around the picture. Default false: the bare picture. */
  framed?: boolean;
  /**
   * Media radius (`rounded-media`, 10px) with the picture clipped to it.
   * Default true. False leaves the corner to a parent that already clips it
   * (a picture flush in a rounded card); a square picture on its own is labs only.
   */
  rounded?: boolean;
  /** Frame colour by preset (framed only). Default: night keyline and plate. */
  preset?: Preset;
  /** Frame colour (framed only); overrides the preset. */
  tone?: ControlTone;
}

// The plate offset is 6px (left-1.5/top-1.5), so a sized image grows by that much.
const DEPTH = 6;

// Universal content image — SolitoImage renders next/image on web and
// expo-image on native, so one component covers both.
export function Image({ className, fill, width, height, framed = false, preset, tone, rounded = true, ...props }: ImageProps) {
  const round = rounded ? 'rounded-media overflow-hidden' : '';
  const useFill = fill ?? (width == null && height == null);
  const sized = !useFill && width != null && height != null;
  // A frame needs a box: one of width/height alone has no box to draw, so it stays bare.
  if (!framed || (!useFill && !sized)) {
    if (!useFill) {
      if (!rounded) return <SolitoImage width={width} height={height} {...props} />;
      return (
        // Clip box at the picture's own size, so the corner rounds without a layout change.
        <View className={`self-start ${round} ${className ?? ''}`} style={sized ? { width: Number(width), height: Number(height) } : undefined}>
          <SolitoImage width={width} height={height} {...props} />
        </View>
      );
    }
    return (
      <View className={`relative overflow-hidden ${round} ${className ?? ''}`}>
        <SolitoImage fill contentFit="cover" {...props} />
      </View>
    );
  }

  const coloured = tone ?? preset;
  const t = coloured ? TONE_CLASSES[resolveControlTone(tone, preset)] : undefined;
  const s = frame({ rounded });

  return (
    <View
      className={s.root({ className })}
      // Computed geometry: a fixed-size image keeps its width/height and adds the plate offset.
      style={sized ? { width: Number(width) + DEPTH, height: Number(height) + DEPTH } : undefined}
    >
      <View aria-hidden className={s.plate({ className: t ? t.plate : 'bg-ink-800' })} />
      <View className={s.face({ className: t ? t.border : 'border-ink-950' })}><SolitoImage fill contentFit="cover" {...props} /></View>
    </View>
  );
}
