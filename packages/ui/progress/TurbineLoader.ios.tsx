'use client';
import { nativeProgressState, spinnerControlSize } from './native-progress';
import { resolveSize } from './progress-model';
import { SystemProgress } from './SystemProgress.ios';
import type { TurbineLoaderProps } from './TurbineLoader.tsx';

const SIZES = { xs: 40, sm: 56, md: 80, lg: 112, xl: 144 } as const;

/**
 * Apple: the system spinner while the work has no end; once it has a value,
 * the tank's fill becomes a SwiftUI ring `Gauge` (SystemProgress.ios.tsx).
 * The rooftop's drawing props (`bladeCount`, `speed`, `direction`,
 * `hubSize`, `bladeWidth`, `glowIntensity`, `tower`, `preset`, `color`) have
 * no system counterpart.
 */
export function TurbineLoader({ value, max, indeterminate, size, accessibilityLabel = 'Loading', className }: TurbineLoaderProps) {
  const state = nativeProgressState({ value, max, indeterminate });
  return (
    <SystemProgress
      state={state}
      shape="circular"
      centerLabel={state.kind === 'value' ? state.percent : undefined}
      accessibilityName={accessibilityLabel}
      spinnerSize={spinnerControlSize(resolveSize(size, SIZES, 'md'))}
      className={className}
    />
  );
}
