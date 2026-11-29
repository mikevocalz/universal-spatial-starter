'use client';
import { nativeProgressState, spinnerControlSize } from './native-progress';
import { SystemProgress } from './SystemProgress.ios';
import type { ArrowLoaderProps } from './ArrowLoader.tsx';

/**
 * Apple: the system spinner while the work has no end, the system bar once
 * it has a value (SystemProgress.ios.tsx). The chevron strip's drawing props
 * (`arrowSize`, `thickness`, `speed`, `count`, `direction`, `preset`,
 * `color`) have no system counterpart.
 */
export function ArrowLoader({ value, max, indeterminate, height = 24, accessibilityLabel = 'Loading', className }: ArrowLoaderProps) {
  return (
    <SystemProgress
      state={nativeProgressState({ value, max, indeterminate })}
      shape="linear"
      accessibilityName={accessibilityLabel}
      spinnerSize={spinnerControlSize(height)}
      className={className}
    />
  );
}
