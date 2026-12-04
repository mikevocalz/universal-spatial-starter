import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expoRoutes, nextRoutes, routeProblems } from './routes.mjs';
import { BUSINESS_MODULES } from '../packages/app/business/capabilities.ts';
import { NAV_REGISTRY, navigationFor, registryProblems } from '../packages/app/navigation/registry.ts';

/**
 * apps/mobile/app and apps/web/app must both match the live routes in
 * packages/app/navigation/registry.ts, and no nav surface may render a planned
 * route, for any app, flag setting or signed-in role.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const routesByApp = {
  mobile: expoRoutes(join(root, 'apps/mobile/app')),
  web: nextRoutes(join(root, 'apps/web/app')),
};

const ROLES = ['customer', 'sales-rep', 'designer', 'merchandiser', 'ops', 'admin'];
const sessions = [null, ...ROLES.map((role) => ({ roles: [role] }))];
const navItems = [];
for (const app of Object.keys(routesByApp)) {
  for (const labs of [true, false]) {
    for (const session of sessions) {
      for (const surface of ['tab', 'rail', 'drawer', 'action']) {
        for (const entry of navigationFor(surface, { app, flags: { labs }, session, modules: BUSINESS_MODULES })) navItems.push({ app, surface, entry });
      }
    }
  }
}

const problems = [...new Set([...registryProblems(NAV_REGISTRY), ...routeProblems({ registry: NAV_REGISTRY, routesByApp, navItems })])];
if (problems.length > 0) {
  for (const problem of problems) console.error(`[verify-routes] ${problem}`);
  process.exit(1);
}
const live = NAV_REGISTRY.filter((entry) => entry.status === 'live').map((entry) => entry.path);
console.log(`[verify-routes] mobile and web match the registry: ${live.length} live (${live.join(', ')}), ${NAV_REGISTRY.length - live.length} planned`);
