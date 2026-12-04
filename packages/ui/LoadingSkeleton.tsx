'use client';
import { lazy, Suspense } from 'react';
import { tv, type VariantProps } from 'tailwind-variants';
import { View } from './tw';
import { useReducedMotion } from './backgrounds/use-reduced-motion';
import { TONE_CLASSES, resolveControlTone, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';
import { litWindow, skylineHeights } from './surface-look';
import { SKELETON_BASE, SKELETON_LINE_HEIGHT, SKELETON_LINE_RADIUS, SKELETON_MEDIA_RADIUS, SKELETON_SURFACE } from './LoadingSkeletonBlock';

/**
 * The kit's skeleton: still blocks in the sunken surface tone, each shaped
 * like what it stands in for. Setting `preset` or `tone` opts into the labs
 * look, a skyline shimmer: a night block holding solid buildings, windows
 * glowing in the preset light and a pale band sweeping across (still under
 * reduced motion).
 */
const skeleton = /*#__PURE__*/ tv({
  slots: {
    root: SKELETON_BASE,
    skyline: 'absolute inset-x-1 bottom-0 top-[28%] flex-row items-end gap-0.5',
    building: 'relative flex-1 bg-ink-800',
    window: 'absolute left-[30%] top-[18%] h-1 w-1',
    sweep: 'absolute inset-y-0 left-0 w-1/3 bg-ink-50/10',
  },
  variants: {
    neon: { true: { root: 'border-2 border-ink-800 bg-ink-950' }, false: { root: SKELETON_SURFACE } },
    variant: {
      // Each block takes the corner of what it stands in for: a text line the
      // small step, a card the media radius, an avatar the circle.
      line: { root: `${SKELETON_LINE_HEIGHT} w-full ${SKELETON_LINE_RADIUS}` },
      card: { root: 'h-32 w-full rounded-media', skyline: 'inset-x-2 top-[20%] gap-1', window: 'h-1.5 w-1.5' },
      avatar: { root: 'h-12 w-12 rounded-full', skyline: 'top-[20%]' },
      custom: { root: SKELETON_MEDIA_RADIUS },
    },
  },
  defaultVariants: { variant: 'line', neon: false },
});

// The headlight band: starts one band-width left of the block, ends past its right edge (band is 1/3 wide).
const BUILDINGS = { line: 14, card: 12, avatar: 4, custom: 12 } as const;

export interface LoadingSkeletonProps extends Omit<VariantProps<typeof skeleton>, 'neon'> {
  /** Number of blocks to render (default 1). */
  count?: number;
  className?: string;
  /** Labs look: the skyline shimmer, windows lit by preset. Leave out for the ATELIER face. */
  preset?: Preset;
  /** Labs look: window light colour; overrides the preset. Leave out for the ATELIER face. */
  tone?: ControlTone;
}

// The labs skyline's lights are Kinetrell (GSAP on web). They load only when a
// skeleton opts into the labs look, so the ATELIER skeleton costs no motion runtime.
const SkeletonWindow = lazy(() => import('./skeleton-lights').then((m) => ({ default: m.SkeletonWindow })));
const SkeletonSweep = lazy(() => import('./skeleton-lights').then((m) => ({ default: m.SkeletonSweep })));

export function LoadingSkeleton({ variant, count = 1, className, preset, tone }: LoadingSkeletonProps) {
  const reduced = useReducedMotion();
  const neon = tone != null || preset != null;
  const light = TONE_CLASSES[resolveControlTone(tone, preset)].light;
  const s = skeleton({ variant, neon });
  const kind = variant ?? 'line';
  // A 16px line has no room for windows; every taller block gets them.
  const windows = kind !== 'line';

  const block = (row: number) => (
    <View key={row} aria-hidden className={s.root({ className })}>
      {neon ? (
      <View className={s.skyline()}>
        {skylineHeights(row, BUILDINGS[kind]).map((h, i) => (
          // Computed geometry: each building's height is a share of the block.
          <View key={i} className={s.building()} style={{ height: `${h}%` }}>
            {windows && litWindow(row, i) ? (
              reduced ? (
                <View className={s.window({ className: light })} />
              ) : (
                <Suspense fallback={<View className={s.window({ className: light })} />}><SkeletonWindow row={row} building={i} className={s.window({ className: light })} /></Suspense>
              )
            ) : null}
          </View>
        ))}
      </View>
      ) : null}
      {neon && !reduced ? <Suspense fallback={null}><SkeletonSweep row={row} className={s.sweep()} /></Suspense> : null}
    </View>
  );

  if (count <= 1) {
    return block(0);
  }
  return (
    <View aria-hidden className="gap-2">
      {Array.from({ length: count }, (_, i) => block(i))}
    </View>
  );
}
