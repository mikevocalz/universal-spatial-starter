'use client';
import { nativeProgressState, spinnerControlSize } from './native-progress';
import { SystemProgress } from './SystemProgress.ios';
import type { CircularProgressProps } from './CircularProgress.tsx';

const SIZES = { sm: 64, md: 96, lg: 128, xl: 160 } as const;

/**
 * Apple: a value is a SwiftUI ring `Gauge` with the percentage (or
 * `centerLabel`) in the middle; no value is the system spinner at the
 * nearest control size. `subLabel` joins the VoiceOver name, since the
 * system ring has no second line. The token's drawing props (`segments`,
 * `strokeWidth`, `glowIntensity`, `preset`, `color`) have no system
 * counterpart.
 */
export function CircularProgress({
  value, max, indeterminate, size = 'md', showValue = true, centerLabel, subLabel, accessibilityLabel = 'Progress', className,
}: CircularProgressProps) {
  const state = nativeProgressState({ value, max, indeterminate });
  const center = showValue ? (centerLabel ?? (state.kind === 'value' ? state.percent : undefined)) : undefined;
  return (
    <SystemProgress
      state={state}
      shape="circular"
      centerLabel={center}
      accessibilityName={subLabel ? `${accessibilityLabel}, ${subLabel}` : accessibilityLabel}
      spinnerSize={spinnerControlSize(SIZES[size])}
      className={className}
    />
  );
}
