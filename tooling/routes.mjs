import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** `[slug]` and `[id]` compare equal; catch-alls keep their kind. */
export function normalizeRoute(path) {
  return path
    .replace(/\[\[\.\.\.[^\]]+\]\]/g, '[[...param]]')
    .replace(/\[\.\.\.[^\]]+\]/g, '[...param]')
    .replace(/\[[^\].]+\]/g, '[param]');
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const toPosix = (path) => path.split(sep).join('/');
const stripGroups = (path) => path.replace(/\([^)/]+\)\/?/g, '');
const tidy = (path) => `/${path}`.replace(/\/+/g, '/').replace(/(.)\/$/, '$1');

/**
 * Expo Router: every .ts/.tsx under app/ is a screen except `_layout`,
 * `+special` files (`+not-found`, `+html`, `+native-intent`) and `+api` routes.
 */
export function expoRoutes(appDir) {
  return walk(appDir)
    .map((file) => toPosix(relative(appDir, file)))
    .filter((file) => /\.tsx?$/.test(file) && !/(^|\/)(_layout|\+[^/]+)\.tsx?$/.test(file) && !/\+api\.tsx?$/.test(file))
    .map((file) => tidy(stripGroups(file.replace(/\.tsx?$/, '').replace(/(^|\/)index$/, ''))));
}

/** Next.js App Router: every `page` file is a route; `_private` folders and `@slots` are not segments. */
export function nextRoutes(appDir) {
  return walk(appDir)
    .map((file) => toPosix(relative(appDir, file)))
    .filter((file) => /(^|\/)page\.(tsx?|jsx?|mdx)$/.test(file) && !/(^|\/)_[^/]*\//.test(file))
    .map((file) => tidy(stripGroups(file.replace(/(^|\/)page\.[a-z]+$/, '')).replace(/@[^/]+\/?/g, '')));
}

/**
 * Every problem between the registry, the route files on disk and what the nav
 * surfaces would render. `routesByApp` maps an app name to its route paths;
 * `navItems` lists `{ app, surface, entry }` for everything a surface renders.
 */
export function routeProblems({ registry, routesByApp, navItems = [] }) {
  const problems = [];
  const onDisk = Object.fromEntries(Object.entries(routesByApp).map(([app, routes]) => [app, new Set(routes.map(normalizeRoute))]));
  const known = new Map(registry.map((entry) => [entry.id, entry]));

  for (const entry of registry) {
    const path = normalizeRoute(entry.path);
    for (const app of Object.keys(onDisk)) {
      const exists = onDisk[app].has(path);
      const listed = entry.apps.includes(app);
      if (entry.status === 'live' && listed && !exists) problems.push(`${app}: live route ${entry.path} (${entry.id}) has no route file`);
      if (entry.status === 'live' && !listed && exists) problems.push(`${app}: route ${entry.path} exists but ${entry.id} does not list ${app}`);
      if (entry.status === 'planned' && exists) problems.push(`${app}: ${entry.path} has a route file but ${entry.id} is still planned; mark it live`);
    }
  }

  const registered = new Set(registry.map((entry) => normalizeRoute(entry.path)));
  for (const [app, routes] of Object.entries(onDisk)) {
    for (const route of routes) {
      if (!registered.has(route)) problems.push(`${app}: route ${route} is not in the navigation registry`);
    }
  }

  for (const { app, surface, entry } of navItems) {
    const registryEntry = known.get(entry.id);
    if (!registryEntry) {
      problems.push(`${app} ${surface}: renders ${entry.id}, which is not in the registry`);
      continue;
    }
    if (registryEntry.status !== 'live') problems.push(`${app} ${surface}: renders planned route ${registryEntry.path} (${registryEntry.id})`);
    if (!registryEntry.surfaces.includes(surface)) problems.push(`${app} ${surface}: renders ${registryEntry.id}, which is not a ${surface} entry`);
    if (!onDisk[app]?.has(normalizeRoute(registryEntry.path))) problems.push(`${app} ${surface}: links to ${registryEntry.path}, which has no route file`);
  }
  return problems;
}
