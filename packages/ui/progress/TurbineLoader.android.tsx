'use client';
import { MaterialLoader } from './MaterialLoader.android.tsx';
import type { TurbineLoaderProps } from './TurbineLoader.tsx';

export type { TurbineLoaderProps, TurbineLoaderSize } from './TurbineLoader.tsx';

/**
 * Android, PICO and Quest: Material's `LoadingIndicator` in place of the kit's
 * rooftop fan (MaterialLoader.android.tsx). The value, `max`, `indeterminate` and
 * the spoken label carry over; the drawing props do not apply.
 */
export function TurbineLoader({ value, max, indeterminate, accessibilityLabel = 'Loading', className }: TurbineLoaderProps) {
  return (
    <MaterialLoader value={value} max={max} indeterminate={indeterminate} accessibilityLabel={accessibilityLabel} className={className} />
  );
}
