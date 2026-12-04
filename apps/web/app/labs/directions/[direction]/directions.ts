import { roleMaps, type RoleMapId } from '@acme/theme';

// Index was chosen over the Plinth and Evening directions, whose screens and
// tokens were deleted. There is one route per colour role map
// (tokens.ts `roleMaps`): the same Index screens, with that map's roles scoped
// over the page by role-maps.css (docs/design/ROLE-MAPS.md). `index` renders the shipped tokens.
// Each page imports its own screen module, so a route's client bundle carries
// one screen.
export const ROLE_MAP_IDS = Object.keys(roleMaps) as RoleMapId[];
export const DIRECTION_IDS = ['index', ...ROLE_MAP_IDS] as const;
export type DirectionId = (typeof DIRECTION_IDS)[number];
export const isDirection = (value: string): value is DirectionId => (DIRECTION_IDS as readonly string[]).includes(value);
export const roleMapOf = (id: DirectionId): RoleMapId | undefined => (id === 'index' ? undefined : id);
export const basePath = (id: DirectionId) => `/labs/directions/${id}`;
