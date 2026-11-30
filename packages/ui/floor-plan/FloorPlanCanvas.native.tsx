import FloorPlanCanvasSkia from './FloorPlanCanvas.skia';
import type { FloorPlanCanvasProps } from './types';

/** Native: Skia is linked in, so the plan draws directly. */
export function FloorPlanCanvas(props: FloorPlanCanvasProps) {
  return <FloorPlanCanvasSkia {...props} />;
}
