'use client';
import { twMerge } from 'tailwind-merge';
import { View } from '../tw';
import { isIndeterminate, progressA11y } from './progress-model';
import type { ProgressRootProps } from './progress-root';

export type { ProgressRootProps } from './progress-root';

// Laid over the drawing at its size, so a screen reader's focus outline
// matches what is on screen. Transparent and click-through.
const OVERLAY = 'pointer-events-none absolute inset-0 m-0 h-full w-full appearance-none border-0 opacity-0';

/**
 * The root of every kit progress drawing on web. The drawing is decoration;
 * the control is a real `<progress>` (work that finishes) or `<meter>` (a
 * level on a scale, G18) laid over it. A `<progress>` with no `value` is the
 * browser's indeterminate state, so busy work announces without a number.
 */
export function ProgressRoot({ value, max, indeterminate, label, valueText, role = 'progressbar', className, style, children }: ProgressRootProps) {
  const a = progressA11y({ value, max, indeterminate, label, valueText, role });
  const busy = isIndeterminate(value, indeterminate);
  return (
    <View className={twMerge('relative', className)} style={style}>
      {children}
      {role === 'meter' ? (
        <meter
          aria-label={a['aria-label']}
          aria-valuetext={a['aria-valuetext']}
          min={0}
          max={a['aria-valuemax']}
          value={a['aria-valuenow'] ?? 0}
          className={OVERLAY}
        />
      ) : (
        <progress
          aria-label={a['aria-label']}
          aria-valuetext={a['aria-valuetext']}
          aria-busy={busy || undefined}
          max={a['aria-valuemax']}
          value={busy ? undefined : a['aria-valuenow']}
          className={OVERLAY}
        />
      )}
    </View>
  );
}
