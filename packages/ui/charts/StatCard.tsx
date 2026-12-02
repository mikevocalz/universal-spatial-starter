'use client';

import type { ReactNode } from 'react';
import { tv } from 'tailwind-variants';
import { semantic } from '@acme/theme';
import { Card } from '../Card';
import { Text } from '../Text';
import { View } from '../tw';
import { presetTone, type ChartTone, type Preset } from './preset-tones';
import { NeonSparkline } from './NeonSparkline';
import type { GlowLevel } from './LinePlot.types';

export type StatTrend = 'up' | 'down' | 'neutral';

export interface StatCardProps {
  /** The metric, set large. */
  value: string | number;
  /** What the metric is. */
  label: string;
  /** Appended to the value, smaller (e.g. "ms", "%"). */
  unit?: string;
  /** Arrow and colour for the change line. */
  trend?: StatTrend;
  /** The change (e.g. "+12.4%"). */
  change?: string;
  /** After the change (e.g. "vs last week"). */
  changeLabel?: string;
  /** Sparkline points; each needs `value`. */
  sparkData?: { value: number }[];
  /** Accent: a tone family or a NeonBlade preset. Default: the preset's hero tone. */
  color?: ChartTone | 'cyan' | 'pink' | 'green';
  preset?: Preset;
  /** Top right. */
  icon?: ReactNode;
  /** Face fill: any CSS colour (NeonBlade's `background`). Default the card's own face. */
  background?: string;
  /** Accent glow around the card and under the sparkline. Default low. */
  glowIntensity?: GlowLevel;
  className?: string;
  /** Media radius on the card (`rounded-media`, 10px). Default true; false is the corner cut with its cornice bracket, labs only. */
  rounded?: boolean;
  /**
   * 'page' (default) is the ATELIER stat card: themed text on
   * `surface-raised`, a `structure` sparkline, no tone band. 'night' is the
   * NeonBlade card for the labs routes: night face, tone ring and a tone
   * band across the top.
   */
  surface?: 'night' | 'page';
}

const PRESET: Record<'cyan' | 'pink' | 'green', ChartTone> = { cyan: 'carolina', pink: 'apple', green: 'leaf' };

// The card itself is the kit Card; these slots lay out its face. The tone and silver steps here are the night (labs) face's.
const stat = /*#__PURE__*/ tv({
  slots: {
    band: 'absolute left-0 right-0 top-0 h-1.5',
    bracket: 'absolute left-0 top-0 h-4 w-4 border-l-4 border-t-4',
    head: 'flex-row items-start justify-between gap-3 pt-2',
    label: 'font-display text-xs tracking-wide text-silver-300',
    valueRow: 'flex-row items-baseline gap-1.5',
    value: 'font-display text-4xl text-white md:text-5xl',
    unit: 'font-display text-lg text-silver-300',
    change: 'flex-row items-center gap-2',
    changeLabel: 'text-xs text-silver-400',
  },
  variants: {
    tone: {
      orange: { band: 'bg-orange-500', bracket: 'border-orange-300' },
      royal: { band: 'bg-royal-500', bracket: 'border-royal-300' },
      carolina: { band: 'bg-carolina-500', bracket: 'border-carolina-300' },
      leaf: { band: 'bg-leaf-500', bracket: 'border-leaf-300' },
      apple: { band: 'bg-apple-500', bracket: 'border-apple-300' },
    },
  },
});

const ARROWS: Record<StatTrend, string> = { up: '▲', down: '▼', neutral: '–' };
const TREND_WORD: Record<StatTrend, string> = { up: 'up', down: 'down', neutral: 'flat' };
const TREND_CLASS: Record<StatTrend, string> = { up: 'text-leaf-400', down: 'text-apple-400', neutral: 'text-silver-400' };
// Page surface: the same trend meaning, but steps that hold 4.5:1 on a raised face in light.
const PAGE_TREND_CLASS: Record<StatTrend, string> = { up: 'text-success', down: 'text-danger', neutral: 'text-text-muted' };

/**
 * A number with its label, change and sparkline on the kit Card. By default
 * the ATELIER face: a raised page card, the change in `success`/`danger`,
 * the sparkline in `structure`. `surface="night"` (labs) is NeonBlade's
 * StatCard: the night face in the preset tone with a tone band across the
 * top, the change in leaf or apple and a glowing sparkline (`glowIntensity`,
 * low by default); `rounded={false}` there brings back the cut and its
 * cornice bracket.
 */
export function StatCard({
  value, label, unit, trend, change, changeLabel, sparkData, color, preset = 'amber', icon,
  background, glowIntensity = 'low', className, rounded = true, surface = 'page',
}: StatCardProps) {
  const tone: ChartTone = color ? (color in PRESET ? PRESET[color as keyof typeof PRESET] : (color as ChartTone)) : presetTone(preset);
  const s = stat({ tone });
  const spoken = [label, `${value}${unit ? ` ${unit}` : ''}`, change ? `${trend ? `${TREND_WORD[trend]} ` : ''}${change}` : null, changeLabel]
    .filter(Boolean)
    .join(', ');
  // Page surface swaps the night steps for the themed ones; the silver steps
  // below stay the night card's.
  const page = surface === 'page';
  const labelClass = page ? 'font-display text-xs tracking-wide text-text-muted' : s.label();
  const valueClass = page ? 'font-display text-4xl text-text md:text-5xl' : s.value();
  const unitClass = page ? 'font-display text-lg text-text-muted' : s.unit();
  const trendClass = page ? PAGE_TREND_CLASS : TREND_CLASS;
  const changeLabelClass = page ? 'text-xs text-text-muted' : s.changeLabel();

  return (
    <Card
      variant="cornerCut"
      tone={tone}
      size="md"
      cornerSize={18}
      glow={glowIntensity !== 'none'}
      rounded={rounded}
      className={className}
      surface={surface}
      aria-label={spoken}
    >
      {page ? null : <View aria-hidden className={s.band()} />}
      {rounded ? null : <View aria-hidden className={s.bracket()} />}
      {background ? (
        // Runtime colour: `background` takes any CSS colour (NeonBlade's prop), which no class can name.
        <View aria-hidden className="absolute inset-0 -z-10" style={{ backgroundColor: background }} />
      ) : null}
      <View className={s.head()}>
        <Text className={labelClass}>{label}</Text>
        {icon ? <View aria-hidden>{icon}</View> : null}
      </View>
      <View className={s.valueRow()}>
        <Text className={valueClass}>{String(value)}</Text>
        {unit ? <Text className={unitClass}>{unit}</Text> : null}
      </View>
      {change ? (
        <View className={s.change()}>
          <Text className={`font-display text-sm ${trendClass[trend ?? 'neutral']}`}>
            {`${ARROWS[trend ?? 'neutral']} ${change}`}
          </Text>
          {changeLabel ? <Text className={changeLabelClass}>{changeLabel}</Text> : null}
        </View>
      ) : null}
      {sparkData?.length ? (
        <NeonSparkline
          data={sparkData}
          width="100%"
          height={44}
          // Page: the structure role (its light and dark steps are within a shade of each other, so one value serves both schemes).
          color={page ? semantic.structure.light : tone}
          preset={preset}
          label={label}
          glowIntensity={page ? 'none' : glowIntensity}
        />
      ) : null}
    </Card>
  );
}