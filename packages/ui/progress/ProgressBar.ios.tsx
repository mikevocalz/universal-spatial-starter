'use client';
import { nativeProgressState } from './native-progress';
import { SystemProgress } from './SystemProgress.ios';
import type { ProgressBarProps } from './ProgressBar.tsx';

/**
 * Apple: the skyline becomes the system bar (SystemProgress.ios.tsx); a
 * `meter` is a SwiftUI `Gauge`. `showLabel` puts the percentage, or `label`,
 * above the bar as the progress view's own caption. The skyline's drawing
 * props (`variant`, `size`, `blocks`, `seed`, `glow`, `preset`, `color`) have
 * no system counterpart.
 */
export function ProgressBar({
  value, max, indeterminate, showLabel = false, label, accessibilityLabel = 'Progress', role = 'progressbar', className,
}: ProgressBarProps) {
  const meter = role === 'meter';
  const state = nativeProgressState({ value, max, indeterminate, meter });
  const caption = showLabel ? (label ?? (state.kind === 'value' ? state.percent : undefined)) : undefined;
  return (
    <SystemProgress
      state={state}
      shape="linear"
      meter={meter}
      caption={caption}
      accessibilityName={accessibilityLabel}
      spinnerSize="regular"
      className={className}
    />
  );
}
