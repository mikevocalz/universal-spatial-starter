'use client';
import { useMemo } from 'react';
import { tv } from 'tailwind-variants';
import { useReducedMotion } from '../backgrounds/use-reduced-motion';
import type { NeonColorInput } from '../neon/colors';
import { toneClasses, type Tone } from '../preset/tones';
import type { Preset } from '../preset/presets';
import { View } from '../tw';
import { rainFillTransition, rainWindowsDelay, rainWindowsMotion } from '../motion-recipes/kit-grammar.ts';
import { KineticView, useKineticMotion, useKineticTransition } from '../motion-recipes/kinetic';
import {
  blockFills, clampInt, isIndeterminate, progressFraction, quantize, resolveSize, skylineHeights,
} from './progress-model';
import { ProgressRoot } from './progress-root';

export type RainLoaderSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;
export type GlowLevel = 'none' | 'low' | 'medium' | 'high';

/**
 * Towers whose windows light up floor by floor. Ported from NeonBlade UI's
 * RainLoader (MIT, see THIRD-PARTY-NOTICES.md): the falling neon bars became
 * rising window lights, and the NeonBlade props carry over.
 */
export interface RainLoaderProps {
  /** Brand token or NeonBlade preset; overrides the preset colour. */
  color?: NeonColorInput | Tone;
  /** Height preset (16, 24, 36, 48, 64 px) or a px number. Default md. */
  size?: RainLoaderSize;
  /** One fill cycle in ms. Default 1600. */
  duration?: number;
  /** Towers, 2-8. Default 5. */
  barCount?: number;
  /** Tower width as a fraction of the height, 0.1-0.5. Default 0.28. */
  barWidthRatio?: number;
  /** Gap between towers in px. Default 3. */
  gap?: number;
  /** Accent glow on the lit windows. Default low. */
  glowIntensity?: GlowLevel;
  /** Tower silhouettes and colour. Default amber. */
  preset?: Preset;
  /** Optional value: towers fill in turn, left to right. Unset loops. */
  value?: number;
  max?: number;
  indeterminate?: boolean;
  /** What is loading, for screen readers. Default "Loading". */
  accessibilityLabel?: string;
  className?: string;
}

const SIZES = { xs: 16, sm: 24, md: 36, lg: 48, xl: 64 } as const;

const loader = /*#__PURE__*/ tv({
  slots: {
    root: 'flex-row items-end self-start',
    tower: 'justify-end',
    body: 'w-full overflow-hidden border-t-2',
    lit: 'absolute inset-0',
    mullion: 'absolute inset-x-0 h-px bg-ink-900',
    mullionV: 'absolute inset-y-0 left-1/2 w-px bg-ink-900',
  },
});

interface TowerLightsProps {
  className: string;
  /** windows: floors lighting while indeterminate; still: indeterminate under reduced motion; fill: follows the value. */
  mode: 'windows' | 'still' | 'fill';
  fill: number;
  floors: number;
  durationMs: number;
  delayMs: number;
}

// Lights grow up from the street.
const FROM_BOTTOM = { transformOrigin: 'bottom' } as const;

function LightingFloors({ className, floors, durationMs, delayMs }: Omit<TowerLightsProps, 'mode' | 'fill'>) {
  const motion = useKineticMotion(rainWindowsMotion(durationMs, floors), { delayMs });
  return <KineticView className={className} style={FROM_BOTTOM} motion={motion} target="lit" />;
}

function FilledFloors({ className, fill }: { className: string; fill: number }) {
  const transition = useKineticTransition(rainFillTransition, { scaleY: fill });
  return <KineticView className={className} style={FROM_BOTTOM} transition={transition} />;
}

/** A tower's lit floors: filled to the value, or lighting floor by floor while indeterminate. */
function TowerLights({ mode, ...props }: TowerLightsProps) {
  if (mode === 'windows') return <LightingFloors {...props} />;
  // Reduced motion, indeterminate: a half-lit tower.
  if (mode === 'still') return <KineticView className={props.className} style={[FROM_BOTTOM, { opacity: 0.5 }]} />;
  return <FilledFloors className={props.className} fill={props.fill} />;
}

export function RainLoader({
  color,
  size = 'md',
  duration = 1600,
  barCount,
  barWidthRatio = 0.28,
  gap = 3,
  glowIntensity = 'low',
  preset = 'amber',
  value,
  max = 100,
  indeterminate,
  accessibilityLabel = 'Loading',
  className,
}: RainLoaderProps) {
  const reduced = useReducedMotion();
  const tone = toneClasses(preset, color);
  const s = loader();
  const height = resolveSize(size, SIZES, 'md');
  const count = clampInt(barCount, 2, 8, 5);
  const width = Math.max(4, Math.round(height * Math.min(0.5, Math.max(0.1, barWidthRatio))));
  const heights = useMemo(() => skylineHeights(count, preset, 3).map((h) => 0.55 + h * 0.45), [count, preset]);
  const busy = isIndeterminate(value, indeterminate);
  const floors = Math.max(3, Math.round(height / 6));
  const fills = busy ? null : blockFills(progressFraction(value, max), count);
  const glow = glowIntensity === 'none' ? '' : tone.glow;

  return (
    <ProgressRoot
      value={value}
      max={max}
      indeterminate={indeterminate}
      label={accessibilityLabel}
      className={s.root({ className })}
      // Gap and height come from px props.
      style={{ height, gap }}
    >
      {heights.map((h, i) => {
        const towerFloors = Math.max(2, Math.round(floors * h));
        const fill = fills ? quantize(fills[i]!, towerFloors) : 1;
        return (
          // Tower size is computed from the height and width-ratio props.
          <View key={i} aria-hidden className={s.tower()} style={{ width, height: '100%' }}>
            <View className={s.body({ className: `${tone.deep} ${tone.keyline}` })} style={{ height: `${h * 100}%` }}>
              <TowerLights
                className={s.lit({ className: `${tone.light} ${glowIntensity === 'high' ? glow : ''}` })}
                mode={busy ? (reduced ? 'still' : 'windows') : 'fill'}
                fill={fill}
                floors={towerFloors}
                durationMs={duration}
                delayMs={rainWindowsDelay(i, count, duration)}
              />
              {Array.from({ length: towerFloors - 1 }, (_, f) => (
                // Floor lines sit at computed fractions of the tower.
                <View key={f} className={s.mullion()} style={{ top: `${((f + 1) / towerFloors) * 100}%` }} />
              ))}
              {width >= 8 ? <View className={s.mullionV()} /> : null}
            </View>
          </View>
        );
      })}
    </ProgressRoot>
  );
}
