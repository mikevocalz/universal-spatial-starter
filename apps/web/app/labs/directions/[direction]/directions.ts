
// W1 chose Index (docs/design/DIRECTIONS.md); Plinth and Evening were struck
// and survive only as captures in docs/evidence/W1/directions. The route keeps
// its [direction] segment so those captures' URLs stay meaningful. Each page
// imports its own screen module, so a route's client bundle carries one screen.
export const DIRECTION_IDS = ['index'] as const;
export type DirectionId = (typeof DIRECTION_IDS)[number];
export const isDirection = (value: string): value is DirectionId => (DIRECTION_IDS as readonly string[]).includes(value);
export const basePath = (id: DirectionId) => `/labs/directions/${id}`;
