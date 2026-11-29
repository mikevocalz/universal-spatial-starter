'use client';
import type { ComponentProps, ReactNode } from 'react';
import { View } from '../tw';
import { progressA11y, type ProgressA11yInput } from './progress-model';

export interface ProgressRootProps extends ProgressA11yInput {
  className?: string;
  style?: ComponentProps<typeof View>['style'];
  children?: ReactNode;
}

/**
 * The root of every kit progress drawing on native: a View carrying the
 * progressbar (or meter) role and values, which React Native hands to the
 * platform's accessibility API. Web loads progress-root.web.tsx, which puts a
 * real `<progress>` or `<meter>` element in the tree instead. Platform files
 * for a progress component (W3a, W3b) replace the drawing and this root.
 */
export function ProgressRoot({ value, max, indeterminate, label, valueText, role, className, style, children }: ProgressRootProps) {
  return (
    <View {...progressA11y({ value, max, indeterminate, label, valueText, role })} className={className} style={style}>
      {children}
    </View>
  );
}
