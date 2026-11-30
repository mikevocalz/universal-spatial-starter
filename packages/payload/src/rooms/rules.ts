// The server's rules for a saved room project (W7). The app enforces the same
// limits while editing (packages/app/spaces/room.ts); these are the ones that
// decide, because a client can send anything.

/** Smallest and largest room side, in millimetres: a box room to a loft. */
export const ROOM_MIN_MM = 1000;
export const ROOM_MAX_MM = 30000;
export const ROOM_MAX_HEIGHT_MM = 8000;

/** A new room's size before the customer measures: a 13′ 9″ by 11′ 10″ living room, 8′ 10″ ceiling. */
export const DEFAULT_ROOM_MM = { widthMm: 4200, depthMm: 3600, heightMm: 2700 } as const;

/** Pieces in one room. Past this a floor plan stops being readable. */
export const MAX_PLACEMENTS = 60;

/** Room projects a Free account may own. Studio+ lifts it (packages/billing plans, `unlimited-rooms`). */
export const FREE_ROOM_PROJECTS = 1;

/** Free rotation steps; Studio+'s advanced editor turns a piece in 15° steps. */
export const FREE_ROTATION_STEP = 90;
export const ADVANCED_ROTATION_STEP = 15;

const isWhole = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value);

export function roomSideProblem(value: unknown, max = ROOM_MAX_MM): string | true {
  if (!isWhole(value) || value < ROOM_MIN_MM || value > max) return `Enter a whole number of millimetres from ${ROOM_MIN_MM} to ${max}.`;
  return true;
}

export interface PlacementInput {
  readonly product?: unknown;
  readonly materialKey?: unknown;
  readonly xMm?: unknown;
  readonly yMm?: unknown;
  readonly rotationDeg?: unknown;
}

/**
 * A placement's centre must sit inside the room and its rotation must be a
 * whole step of `step` degrees in [0, 360). Footprints may touch a wall; a
 * centre outside the room means a client sent coordinates for another room.
 */
export function placementProblems(room: { widthMm: number; depthMm: number }, placement: PlacementInput, step: number): string[] {
  const problems: string[] = [];
  const { xMm, yMm, rotationDeg } = placement;
  if (!isWhole(xMm) || xMm < 0 || xMm > room.widthMm) problems.push(`A piece sits outside the room's ${room.widthMm} mm width.`);
  if (!isWhole(yMm) || yMm < 0 || yMm > room.depthMm) problems.push(`A piece sits outside the room's ${room.depthMm} mm depth.`);
  if (!isWhole(rotationDeg) || rotationDeg < 0 || rotationDeg >= 360 || rotationDeg % step !== 0) problems.push(`Turn pieces in ${step}° steps.`);
  return problems;
}

/** Lighting presets a Studio+ room can be lit with (packages/app/lighting/model.ts holds the colours). */
export const LIGHTING_PRESETS = ['warm', 'neutral', 'cool'] as const;
export type LightingPreset = (typeof LIGHTING_PRESETS)[number];
/** The simulated day runs from sunrise to dusk, in whole hours. */
export const LIGHTING_FIRST_HOUR = 6;
export const LIGHTING_LAST_HOUR = 20;

export function lightingHourProblem(value: unknown): string | true {
  if (value === null || value === undefined) return true;
  if (!isWhole(value) || value < LIGHTING_FIRST_HOUR || value > LIGHTING_LAST_HOUR) return `Pick an hour from ${LIGHTING_FIRST_HOUR} to ${LIGHTING_LAST_HOUR}.`;
  return true;
}
