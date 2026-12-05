import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { expoRoutes, nextRoutes, normalizeRoute, routeProblems } from '../../../tooling/routes.mjs';
import { NAV_REGISTRY, type NavEntry } from './registry.ts';

const repo = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const scratch = mkdtempSync(join(tmpdir(), 'routes-guard-'));
after(() => rmSync(scratch, { recursive: true, force: true }));

function tree(name: string, files: string[]) {
  const dir = join(scratch, name);
  for (const file of files) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), 'export {};\n');
  }
  return dir;
}

const entry = (over: Partial<NavEntry> & Pick<NavEntry, 'id' | 'path'>): NavEntry => ({
  status: 'live',
  surfaces: ['drawer'],
  group: 'labs',
  label: over.id,
  contentGlobal: over.id,
  icon: 'Star',
  apps: ['mobile', 'web'],
  ...over,
});

test('Expo routes drop layouts, +special files, groups and index', () => {
  const dir = tree('expo', ['_layout.tsx', '+not-found.tsx', '+html.tsx', 'index.tsx', 'native.tsx', '(shop)/products/[slug].tsx', '(shop)/_layout.tsx', 'api/ping+api.ts']);
  assert.deepEqual(expoRoutes(dir).sort(), ['/', '/native', '/products/[slug]']);
});

test('Next routes come from page files only', () => {
  const dir = tree('next', ['layout.tsx', 'page.tsx', 'not-found.tsx', 'native/page.tsx', '(shop)/products/[id]/page.tsx', '_lib/page.tsx', 'icon.png']);
  assert.deepEqual(nextRoutes(dir).sort(), ['/', '/native', '/products/[id]']);
});

test('dynamic segments compare equal whatever their name', () => {
  assert.equal(normalizeRoute('/products/[slug]'), normalizeRoute('/products/[id]'));
  assert.equal(normalizeRoute('/docs/[...rest]'), '/docs/[...param]');
  assert.notEqual(normalizeRoute('/docs/[...rest]'), normalizeRoute('/docs/[rest]'));
});

test('matching trees pass', () => {
  const registry = [entry({ id: 'home', path: '/' }), entry({ id: 'product', path: '/products/[slug]', surfaces: ['stack'], group: undefined })];
  assert.deepEqual(routeProblems({ registry, routesByApp: { mobile: ['/', '/products/[slug]'], web: ['/', '/products/[id]'] } }), []);
});

test('a live route missing on one platform fails', () => {
  const registry = [entry({ id: 'home', path: '/' }), entry({ id: 'native', path: '/native' })];
  const problems = routeProblems({ registry, routesByApp: { mobile: ['/', '/native'], web: ['/'] } });
  assert.deepEqual(problems, ['web: live route /native (native) has no route file']);
});

test('a route file the registry does not list fails', () => {
  const problems = routeProblems({ registry: [entry({ id: 'home', path: '/' })], routesByApp: { mobile: ['/', '/extra'], web: ['/'] } });
  assert.deepEqual(problems, ['mobile: route /extra is not in the navigation registry']);
});

test('a route file for a planned entry fails until the entry is marked live', () => {
  const registry = [entry({ id: 'home', path: '/' }), entry({ id: 'shop', path: '/shop', status: 'planned' })];
  const problems = routeProblems({ registry, routesByApp: { mobile: ['/', '/shop'], web: ['/'] } });
  assert.deepEqual(problems, ['mobile: /shop has a route file but shop is still planned; mark it live']);
});

test('a platform the entry does not list must not have the route', () => {
  const registry = [entry({ id: 'home', path: '/' }), entry({ id: 'ar', path: '/ar', apps: ['mobile'], surfaces: ['stack'], group: undefined })];
  assert.deepEqual(routeProblems({ registry, routesByApp: { mobile: ['/', '/ar'], web: ['/'] } }), []);
  assert.deepEqual(routeProblems({ registry, routesByApp: { mobile: ['/', '/ar'], web: ['/', '/ar'] } }), ['web: route /ar exists but ar does not list web']);
});

test('a planned route rendered in nav fails', () => {
  const shop = entry({ id: 'shop', path: '/shop', status: 'planned', surfaces: ['tab', 'rail'], group: undefined });
  const registry = [entry({ id: 'home', path: '/' }), shop];
  const problems = routeProblems({ registry, routesByApp: { mobile: ['/'], web: ['/'] }, navItems: [{ app: 'mobile', surface: 'rail', entry: shop }] });
  assert.deepEqual(problems, ['mobile rail: renders planned route /shop (shop)', 'mobile rail: links to /shop, which has no route file']);
});

test('nav may only render an entry on a surface it declares', () => {
  const home = entry({ id: 'home', path: '/' });
  const problems = routeProblems({ registry: [home], routesByApp: { mobile: ['/'], web: ['/'] }, navItems: [{ app: 'web', surface: 'tab', entry: home }] });
  assert.deepEqual(problems, ['web tab: renders home, which is not a tab entry']);
});

test('the repo route trees match the shipped registry', () => {
  const routesByApp = { mobile: expoRoutes(join(repo, 'apps/mobile/app')), web: nextRoutes(join(repo, 'apps/web/app')) };
  assert.deepEqual(routeProblems({ registry: NAV_REGISTRY, routesByApp }), []);
});

test('the Expo tabs group owns exactly the five static registry destinations', () => {
  const tabs = join(repo, 'apps/mobile/app/(storefront)/(shop)/(tabs)');
  const nativeDestinations = readdirSync(tabs, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  const registryDestinations = NAV_REGISTRY.filter((entry) => entry.status === 'live' && (entry.surfaces as readonly string[]).includes('tab')).map((entry) => entry.path.slice(1)).sort();
  assert.deepEqual(nativeDestinations, registryDestinations);
  assert.deepEqual(expoRoutes(tabs).sort(), ['/bag', '/home', '/shop', '/spaces', '/spaces/[id]', '/spaces/measure', '/wishlist']);
});
