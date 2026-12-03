import { roleMaps, type RoleMapId } from '@acme/theme';

// W1 chose Index (docs/design/DIRECTIONS.md); Plinth and Evening were struck
// and survive only as captures in docs/evidence/W1/directions. The UI pass W1
// adds one route per colour role map (tokens.ts `roleMaps`): the same Index
// screens, with that map's roles scoped over the page by role-maps.css
// (docs/design/ui-pass/ROLE-MAPS.md). `index` renders the shipped tokens.
// Each page imports its own screen module, so a route's client bundle carries
// one screen.
export const ROLE_MAP_IDS = Object.keys(roleMaps) as RoleMapId[];
export const DIRECTION_IDS = ['index', ...ROLE_MAP_IDS] as const;
export type DirectionId = (typeof DIRECTION_IDS)[number];
export const isDirection = (value: string): value is DirectionId => (DIRECTION_IDS as readonly string[]).includes(value);
export const roleMapOf = (id: DirectionId): RoleMapId | undefined => (id === 'index' ? undefined : id);
export const basePath = (id: DirectionId) => `/labs/directions/${id}`;
