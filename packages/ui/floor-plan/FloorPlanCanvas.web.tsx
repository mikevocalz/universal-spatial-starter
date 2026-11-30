'use client';

import { SkiaWebGate } from '../backgrounds/SkiaWebGate';
import { View } from '../tw';
import type { FloorPlanCanvasProps } from './types';

const loadSkia = () => import('./FloorPlanCanvas.skia');

/** Web: the plan draws once CanvasKit has loaded (SkiaWebGate); a floor-coloured block holds its place until then. */
export function FloorPlanCanvas(props: FloorPlanCanvasProps) {
  const height = (props.roomDepthMm / props.roomWidthMm) * props.width;
  return (
    <SkiaWebGate
      load={loadSkia}
      props={props}
      // Computed: the block matches the plan's drawn size until Skia takes over.
      fallback={<View className="bg-surface-sunken" style={{ width: props.width, height }} />}
    />
  );
}
