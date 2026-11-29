'use client';
/**
 * Native building blocks the recipes share: Kinetrell's Motion.View with the
 * kit's className support, a plain measurable view, and a window-space
 * measure. Motion runs on Reanimated through kinetrell/native; nothing here
 * calls Reanimated directly.
 */
import type { ComponentRef } from 'react';
import { View as NativeView } from 'react-native';
import { MotionView } from 'kinetrell/native';
import { css } from '../html/css';
import type { Rect } from './geometry.ts';

/** kinetrell/native MotionView (dist/native/index.d.mts:MotionView) with Uniwind className. */
export const KineticView = /*#__PURE__*/ css(MotionView, 'Kinetic.View');

/** A static view to measure: the animated child moves, its frame does not. */
export const MeasuredView = /*#__PURE__*/ css(NativeView, 'MeasuredView');

export type MeasuredViewRef = ComponentRef<typeof NativeView>;

/** Window-space rect of a host view (measureInWindow). Null if the view is gone. */
export function measureWindow(view: MeasuredViewRef | null): Promise<Rect | null> {
  return new Promise((resolve) => {
    if (!view) return resolve(null);
    view.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });
}
