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
  /** The piece's height, for the length of its shadow under simulated light. Default 800. */
  readonly heightMm?: number;
}

/**
 * Simulated light on the plan (Studio+ lighting, W9). The window is the
 * plan's front wall (the bottom edge); daylight washes in from it and every
 * piece throws a soft shadow.
 */
export interface FloorPlanLight {
  /** Shadow offset per millimetre of a piece's height, on the plan's x and y. */
  readonly shadowX: number;
  readonly shadowY: number;
  /** `#rrggbbaa`: the shadow's colour and strength. */
  readonly shadowColor: string;
  /** `#rrggbbaa`: the daylight at the window wall, fading toward the back wall. */
  readonly wash: string;
  /** `#rrggbbaa`: the lamps' tint over the whole floor. */
  readonly tint: string;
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
  /** Simulated light; leave out for the plain plan. */
  readonly light?: FloorPlanLight | null;
}
