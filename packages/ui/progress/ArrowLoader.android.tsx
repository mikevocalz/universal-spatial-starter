'use client';
import { MaterialLoader } from './MaterialLoader.android.tsx';
import type { ArrowLoaderProps } from './ArrowLoader.tsx';

export type { ArrowLoaderProps } from './ArrowLoader.tsx';

/**
 * Android, PICO and Quest: Material's `LoadingIndicator` in place of the kit's
 * subway arrows (MaterialLoader.android.tsx). The value, `max`, `indeterminate` and
 * the spoken label carry over; the drawing props do not apply.
 */
export function ArrowLoader({ value, max, indeterminate, accessibilityLabel = 'Loading', className }: ArrowLoaderProps) {
  return (
    <MaterialLoader value={value} max={max} indeterminate={indeterminate} accessibilityLabel={accessibilityLabel} className={className} />
  );
}
