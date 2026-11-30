/** One footprint on the plan, in millimetres; x and y are its centre. */
export interface FloorPlanPiece {
  readonly key: string;
  readonly xMm: number;
  readonly yMm: number;
  readonly widthMm: number;
  readonly depthMm: number;
  readonly rotationDeg: number;
  readonly state: 'idle' | 'selected';
  readonly clash: boolean;
}

/** Resolved colours for the current scheme (Skia takes colour strings, not classes). */
export interface FloorPlanColors {
  readonly floor: string;
  readonly grid: string;
  readonly wall: string;
  readonly piece: string;
  readonly pieceStroke: string;
  readonly selected: string;
  readonly selectedStroke: string;
  readonly clash: string;
}

export interface FloorPlanCanvasProps {
  readonly roomWidthMm: number;
  readonly roomDepthMm: number;
  readonly gridMm?: number;
  readonly pieces: readonly FloorPlanPiece[];
  /** Drawn width in layout px; the height follows the room's proportions. */
  readonly width: number;
  readonly colors: FloorPlanColors;
}
