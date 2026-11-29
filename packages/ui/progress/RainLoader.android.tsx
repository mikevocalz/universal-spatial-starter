'use client';
import { MaterialLoader } from './MaterialLoader.android.tsx';
import type { RainLoaderProps } from './RainLoader.tsx';

export type { GlowLevel, RainLoaderProps, RainLoaderSize } from './RainLoader.tsx';

/**
 * Android, PICO and Quest: Material's `LoadingIndicator` in place of the kit's
 * window towers (MaterialLoader.android.tsx). The value, `max`, `indeterminate` and
 * the spoken label carry over; the drawing props do not apply.
 */
export function RainLoader({ value, max, indeterminate, accessibilityLabel = 'Loading', className }: RainLoaderProps) {
  return (
    <MaterialLoader value={value} max={max} indeterminate={indeterminate} accessibilityLabel={accessibilityLabel} className={className} />
  );
}
