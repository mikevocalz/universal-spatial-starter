'use client';
import { LinearProgressIndicator } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, height, semantics } from '@expo/ui/jetpack-compose/modifiers';
import { MaterialHost } from '../material-host.android.tsx';
import { indicatorProgress, LINEAR_PROGRESS_DP } from '../material-theme.ts';
import { Text, View } from '../tw';
import { percentLabel, progressFraction } from './progress-model';
import type { ProgressBarProps } from './ProgressBar.tsx';

export type { ProgressBarProps, ProgressBarSize, ProgressBarVariant } from './ProgressBar.tsx';

/**
 * Android, PICO and Quest: the Material 3 `LinearProgressIndicator`. A value
 * fills the track; no value runs Material's indeterminate animation. Compose
 * gives the indicator its progress range semantics, and `accessibilityLabel`
 * becomes its content description. `showLabel` keeps the kit header above
 * the track. The skyline props (`variant`, `blocks`, `seed`, `glow`) and the
 * colour props belong to the kit drawing; the Material indicator takes the
 * theme's `primary` (CONTRAST.md, "M3 progress indicator"). Compose has no
 * meter semantics, so `role="meter"` is announced as progress here.
 */
export function ProgressBar({
  value, max = 100, indeterminate, size = 'md', showLabel = false, label, accessibilityLabel = 'Progress', className,
}: ProgressBarProps) {
  const progress = indicatorProgress(value, max, indeterminate);
  return (
    <View className={`w-full gap-1.5 ${className ?? ''}`}>
      {showLabel ? (
        <View className="flex-row items-baseline justify-between gap-3">
          <Text className="text-sm font-semibold text-text">{label ?? accessibilityLabel}</Text>
          <Text aria-hidden className="font-display text-sm text-text">
            {progress === null ? '' : percentLabel(progressFraction(value, max))}
          </Text>
        </View>
      ) : null}
      <MaterialHost matchContents={{ vertical: true }}>
        <LinearProgressIndicator
          progress={progress}
          modifiers={[fillMaxWidth(), height(LINEAR_PROGRESS_DP[size]), semantics({ contentDescription: accessibilityLabel })]}
        />
      </MaterialHost>
    </View>
  );
}
