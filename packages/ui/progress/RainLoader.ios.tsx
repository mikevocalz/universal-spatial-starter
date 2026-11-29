'use client';
import { nativeProgressState, spinnerControlSize } from './native-progress';
import { resolveSize } from './progress-model';
import { SystemProgress } from './SystemProgress.ios';
import type { RainLoaderProps } from './RainLoader.tsx';

const SIZES = { xs: 16, sm: 24, md: 36, lg: 48, xl: 64 } as const;

/**
 * Apple: the system spinner while the work has no end, the system bar once
 * it has a value (SystemProgress.ios.tsx). The towers' drawing props
 * (`duration`, `barCount`, `barWidthRatio`, `gap`, `glowIntensity`,
 * `preset`, `color`) have no system counterpart.
 */
export function RainLoader({ value, max, indeterminate, size, accessibilityLabel = 'Loading', className }: RainLoaderProps) {
  return (
    <SystemProgress
      state={nativeProgressState({ value, max, indeterminate })}
      shape="linear"
      accessibilityName={accessibilityLabel}
      spinnerSize={spinnerControlSize(resolveSize(size, SIZES, 'md'))}
      className={className}
    />
  );
}
