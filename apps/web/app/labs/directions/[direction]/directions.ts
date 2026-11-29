import { IndexBag, IndexHome, IndexProduct } from '@acme/app/screens/labs/directions/MaterialIndex';

// W1 chose Index (docs/design/DIRECTIONS.md); Plinth and Evening were struck
// and survive only as captures in docs/evidence/W1/directions. The route keeps
// its [direction] segment so those captures' URLs stay meaningful.
export const DIRECTION_IDS = ['index'] as const;
export type DirectionId = (typeof DIRECTION_IDS)[number];
export const isDirection = (value: string): value is DirectionId => (DIRECTION_IDS as readonly string[]).includes(value);
export const basePath = (id: DirectionId) => `/labs/directions/${id}`;

export const SCREENS = {
  index: { Home: IndexHome, Product: IndexProduct, Bag: IndexBag },
} as const satisfies Record<DirectionId, unknown>;
