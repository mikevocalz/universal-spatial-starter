import { isIndeterminate, percentLabel, progressFraction } from './progress-model.ts';

/** What a system progress view shows: a spinner, or a fraction of the work done. */
export type NativeProgressState =
  | { readonly kind: 'indeterminate' }
  | { readonly kind: 'value'; readonly fraction: number; readonly percent: string };

/**
 * The kit progress props as a system progress view reads them. SwiftUI's
 * `ProgressView` takes 0..1 and draws a spinner when the value is absent;
 * `Gauge` always needs a value, so a meter with none reads as empty.
 */
export function nativeProgressState(input: { value?: number; max?: number; indeterminate?: boolean; meter?: boolean }): NativeProgressState {
  if (!input.meter && isIndeterminate(input.value, input.indeterminate)) return { kind: 'indeterminate' };
  const fraction = progressFraction(input.value, input.max);
  return { kind: 'value', fraction, percent: percentLabel(fraction) };
}

export type NativeControlSize = 'small' | 'regular' | 'large';

/**
 * A kit size in points to the nearest SwiftUI control size for a spinner:
 * `small` is about 20 pt, `regular` 20 to 28 pt, `large` about 37 pt.
 * Anything 48 pt or taller is `large`, the biggest size iOS 16 offers.
 */
export function spinnerControlSize(points: number): NativeControlSize {
  if (!Number.isFinite(points) || points < 28) return 'small';
  if (points < 48) return 'regular';
  return 'large';
}
