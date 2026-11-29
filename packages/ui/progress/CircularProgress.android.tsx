'use client';
import { Box, CircularProgressIndicator, Column, Text } from '@expo/ui/jetpack-compose';
import { semantics, size as sized } from '@expo/ui/jetpack-compose/modifiers';
import { MaterialHost } from '../material-host.android.tsx';
import { CIRCULAR_PROGRESS_DP, indicatorProgress } from '../material-theme.ts';
import { View } from '../tw';
import { percentLabel } from './progress-model';
import type { CircularProgressProps } from './CircularProgress.tsx';

export type { CircularProgressProps, CircularProgressSize } from './CircularProgress.tsx';

/**
 * Android, PICO and Quest: the Material 3 `CircularProgressIndicator` at the
 * kit's four sizes, with the percentage (or `centerLabel`, and `subLabel`
 * under it) centred in the ring. No value spins Material's indeterminate arc.
 * `strokeWidth` sets the ring in dp; left unset, Material's default applies.
 * `segments`, the glow and the colour props belong to the kit token ring;
 * the Material ring takes the theme's `primary`.
 */
export function CircularProgress({
  value, max = 100, indeterminate, size = 'md', strokeWidth, showValue = true, centerLabel, subLabel,
  accessibilityLabel = 'Progress', className,
}: CircularProgressProps) {
  const progress = indicatorProgress(value, max, indeterminate);
  const dp = CIRCULAR_PROGRESS_DP[size];
  const centre = centerLabel ?? (showValue && progress !== null ? percentLabel(progress) : undefined);
  return (
    <View className={`self-start ${className ?? ''}`}>
      <MaterialHost matchContents>
        <Box contentAlignment="center">
          <CircularProgressIndicator
            progress={progress}
            strokeWidth={strokeWidth}
            modifiers={[sized(dp, dp), semantics({ contentDescription: accessibilityLabel })]}
          />
          {centre || subLabel ? (
            <Column horizontalAlignment="center">
              {centre ? <Text style={{ typography: size === 'sm' ? 'labelLarge' : 'titleLarge' }}>{centre}</Text> : null}
              {subLabel ? <Text style={{ typography: 'labelSmall' }}>{subLabel}</Text> : null}
            </Column>
          ) : null}
        </Box>
      </MaterialHost>
    </View>
  );
}
