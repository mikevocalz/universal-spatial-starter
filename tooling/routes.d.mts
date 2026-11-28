import type { AppTarget, NavEntry, NavSurface } from '../packages/app/navigation/registry.ts';

export function normalizeRoute(path: string): string;
export function expoRoutes(appDir: string): string[];
export function nextRoutes(appDir: string): string[];
export function routeProblems(input: {
  registry: readonly NavEntry[];
  routesByApp: Partial<Record<AppTarget, readonly string[]>>;
  navItems?: readonly { app: AppTarget; surface: NavSurface; entry: NavEntry }[];
}): string[];
