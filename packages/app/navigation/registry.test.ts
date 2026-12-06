import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUSINESS_MODULES, resolveBusinessProfile } from '../business/capabilities.ts';
import {
  DRAWER_GROUPS,
  MAX_TABS,
  NAV_REGISTRY,
  drawerSections,
  featureFlags,
  nativeRootScreens,
  nativeTabRoutes,
  nativeToolbarActions,
  navigationFor,
  registryProblems,
  nestedStackScreens,
  type NavContext,
  type NavEntry,
} from './registry.ts';

const dev: NavContext = { app: 'mobile', flags: featureFlags({ production: false }), session: null, modules: BUSINESS_MODULES };
const prod: NavContext = { ...dev, flags: featureFlags({ production: true }) };
const ids = (entries: readonly NavEntry[]) => entries.map((entry) => entry.id);

test('the shipped registry is well formed', () => {
  assert.deepEqual(registryProblems(), []);
});

test('live routes cover the ATELIER storefront, rooms, design services and account', () => {
  const live: readonly NavEntry[] = NAV_REGISTRY.filter((entry) => entry.status === 'live' && !entry.id.startsWith('admin-workspace'));
  assert.deepEqual(live.map((entry) => entry.path), [
    '/', '/native', '/hybrid', '/game', '/immersive', '/labs',
    '/labs/directions/[direction]', '/labs/directions/[direction]/products/[slug]', '/labs/directions/[direction]/bag', '/labs/directions/[direction]/checkout',
    '/home', '/shop', '/spaces', '/wishlist', '/bag',
    '/blog', '/blog/[slug]', '/blog/author/[slug]',
    '/search', '/notifications',
    '/orders', '/track', '/returns', '/consultations', '/account', '/inbox', '/customers',
    '/spaces/[id]', '/spaces/measure', '/showroom', '/showroom/[slug]', '/inbox/[id]', '/customers/[id]',
    '/account/sign-in', '/account/sign-up', '/account/verify-email', '/account/forgot-password', '/account/reset-password',
    '/account/membership', '/account/membership/plans', '/account/square',
    '/legal/terms', '/legal/privacy', '/account/privacy', '/collections/[slug]',
    '/products/[slug]', '/products/[slug]/configure', '/products/[slug]/ar',
    '/checkout', '/checkout/confirm-order', '/orders/[id]', '/consultations/[id]/call', '/pos',
  ]);
  const labs = live.filter((entry) => entry.flag === 'labs');
  assert.equal(labs.length, 10);
  for (const entry of labs.slice(0, 6)) {
    assert.equal(entry.group, 'labs');
    assert.deepEqual(entry.surfaces, ['drawer']);
  }
  for (const entry of labs.slice(6)) {
    assert.deepEqual(entry.surfaces, ['stack']);
    assert.deepEqual(entry.apps, ['web']);
  }
  for (const entry of live.filter((e) => !e.flag)) {
    const nativeOnly = entry.id === 'spaces-measure' || entry.id === 'pos';
    const webOnly = ['account-square', 'journal', 'journal-article', 'journal-author', 'terms-of-use', 'privacy-policy'].includes(entry.id);
    assert.deepEqual(entry.apps, nativeOnly ? ['mobile'] : webOnly ? ['web'] : ['mobile', 'web'], entry.id);
  }
});

test('customer records are signed-in stack routes for CRM staff only', () => {
  for (const id of ['crm-customers', 'crm-customer']) {
    const entry: NavEntry | undefined = NAV_REGISTRY.find((e) => e.id === id);
    assert.ok(entry, id);
    assert.deepEqual(entry.surfaces, ['stack'], id);
    assert.equal(entry.auth, 'signed-in', id);
    assert.deepEqual(entry.roles, ['admin', 'ops', 'sales-rep', 'designer'], id);
  }
});

test('Square merchant connection is a signed-in web stack route', () => {
  const square = NAV_REGISTRY.find((entry) => entry.id === 'account-square');
  assert.ok(square);
  assert.deepEqual(square.apps, ['web']);
  assert.deepEqual(square.surfaces, ['stack']);
  assert.equal(square.auth, 'signed-in');
});

test('tab entries carry no gate, because native tabs are static', () => {
  for (const entry of NAV_REGISTRY.filter((e) => (e.surfaces as readonly string[]).includes('tab'))) {
    assert.ok(!('auth' in entry) && !('roles' in entry) && !('flag' in entry), entry.id);
  }
  const gated: NavEntry = { id: 'x', path: '/x', status: 'live', surfaces: ['tab', 'rail'], label: 'X', contentGlobal: 'x', icon: 'Star', apps: ['mobile'], auth: 'signed-in' };
  assert.ok(registryProblems([gated]).some((problem) => /cannot be gated/.test(problem)));
});

test('every live route names the Payload global that will hold its copy', () => {
  for (const entry of NAV_REGISTRY.filter((e) => e.status === 'live')) {
    assert.match(entry.contentGlobal, /^[a-z0-9]+(-[a-z0-9]+)*$/, entry.id);
  }
  const globals: readonly string[] = NAV_REGISTRY.map((entry) => entry.contentGlobal);
  assert.equal(new Set(globals).size, globals.length, 'content globals are unique');
  for (const slug of ['product-page', 'bag', 'checkout']) assert.ok(globals.includes(slug), slug);
});

test('labs is on in development and off in production', () => {
  assert.equal(featureFlags({ production: false }).labs, true);
  assert.equal(featureFlags({ production: true }).labs, false);
  assert.deepEqual(ids(navigationFor('drawer', dev)), ['labs-showcase', 'labs-native', 'labs-hybrid', 'labs-game', 'labs-immersive', 'account', 'inbox']);
  assert.deepEqual(ids(navigationFor('drawer', prod)), ['account', 'inbox']);
  assert.deepEqual(ids(navigationFor('tab', prod)), ['home', 'shop', 'spaces', 'wishlist', 'bag']);
  assert.deepEqual(drawerSections(prod).map((section) => [section.id, ids(section.entries)]), [['customer', ['account', 'inbox']]]);
});

test('planned routes reach no nav surface, whatever the flags or session', () => {
  for (const app of ['mobile', 'web'] as const) {
    for (const labs of [true, false]) {
      for (const session of [null, { roles: ['admin', 'customer', 'designer'] as const }]) {
        for (const surface of ['tab', 'rail', 'drawer', 'action'] as const) {
          for (const entry of navigationFor(surface, { app, flags: { labs }, session, modules: BUSINESS_MODULES })) assert.equal(entry.status, 'live', `${surface} rendered ${entry.id}`);
        }
      }
    }
  }
});

test('the spec destinations are listed on the right surfaces, in order', () => {
  const on = (surface: string) => NAV_REGISTRY.filter((entry) => (entry.surfaces as readonly string[]).includes(surface)).map((entry) => entry.label);
  assert.deepEqual(on('rail'), ['Home', 'Shop', 'Studio', 'Saved', 'Bag']);
  assert.deepEqual(on('tab'), on('rail'));
  assert.equal(on('tab').length, MAX_TABS);
  assert.deepEqual(on('action'), ['Search']);
  const group = (id: string) => NAV_REGISTRY.filter((entry) => 'group' in entry && entry.group === id).map((entry) => entry.label);
  assert.deepEqual(group('shopping'), ['My orders', 'Track delivery', 'Returns and exchanges', 'Material samples', 'Recently viewed']);
  assert.deepEqual(group('design'), ['Consultations', 'My quotes', 'Store locator', 'Studio+']);
  assert.deepEqual(group('customer'), ['Account', 'Inbox', 'Gift cards', 'Customer care', 'Settings']);
  assert.deepEqual(DRAWER_GROUPS.map((g) => g.id), ['shopping', 'design', 'customer', 'labs']);
});

const live = (entry: Partial<NavEntry> & Pick<NavEntry, 'id' | 'path'>): NavEntry => ({
  status: 'live',
  surfaces: ['drawer'],
  group: 'customer',
  label: entry.id,
  contentGlobal: entry.id,
  icon: 'Star',
  apps: ['mobile', 'web'],
  ...entry,
});

test('role and sign-in gates hide entries from the wrong session', () => {
  const registry = [
    live({ id: 'staff', path: '/staff', roles: ['ops', 'admin'] }),
    live({ id: 'mine', path: '/mine', auth: 'signed-in' }),
    live({ id: 'join', path: '/join', auth: 'signed-out' }),
    live({ id: 'web-only', path: '/web', apps: ['web'] }),
  ];
  const at = (session: NavContext['session'], app: NavContext['app'] = 'mobile') => ids(navigationFor('drawer', { app, flags: { labs: true }, session, modules: BUSINESS_MODULES }, registry));
  assert.deepEqual(at(null), ['join']);
  assert.deepEqual(at({ roles: ['customer'] }), ['mine']);
  assert.deepEqual(at({ roles: ['ops'] }), ['staff', 'mine']);
  assert.deepEqual(at(null, 'web'), ['join', 'web-only']);
});

test('drawer sections follow group order and drop empty groups', () => {
  const registry = [live({ id: 'b', path: '/b', group: 'labs' }), live({ id: 'a', path: '/a', group: 'shopping' })];
  const sections = drawerSections(dev, registry);
  assert.deepEqual(sections.map((s) => [s.id, ids(s.entries)]), [['shopping', ['a']], ['labs', ['b']]]);
});

test('registryProblems catches malformed entries', () => {
  const tab = (n: number) => live({ id: `t${n}`, path: `/t${n}`, surfaces: ['tab', 'rail'], group: undefined });
  const cases: [string, NavEntry[], RegExp][] = [
    ['duplicate id', [live({ id: 'x', path: '/a' }), live({ id: 'x', path: '/b' })], /duplicate id "x"/],
    ['duplicate path', [live({ id: 'a', path: '/a' }), live({ id: 'b', path: '/a' })], /duplicate path "\/a"/],
    ['drawer without group', [live({ id: 'a', path: '/a', group: undefined })], /drawer entry without a group/],
    ['drawer repeats rail', [live({ id: 'a', path: '/a', surfaces: ['rail', 'drawer'] })], /repeats a rail destination/],
    ['six tabs', [1, 2, 3, 4, 5, 6].map(tab), /6 tab entries/],
    ['trailing slash', [live({ id: 'a', path: '/a/' })], /must start with/],
    ['content global not kebab-case', [live({ id: 'a', path: '/a', contentGlobal: 'Product Page' })], /not a kebab-case slug/],
    ['duplicate content global', [live({ id: 'a', path: '/a', contentGlobal: 'x' }), live({ id: 'b', path: '/b', contentGlobal: 'x' })], /duplicate content global "x"/],
    ['nav entry without icon', [live({ id: 'a', path: '/a', icon: undefined })], /without an icon/],
  ];
  for (const [name, registry, pattern] of cases) {
    assert.ok(registryProblems(registry).some((problem) => pattern.test(problem)), name);
  }
});

test('the sign-in and account screens stay in the pushed Account stack, not the tab or root stack', () => {
  const screens = (id: Parameters<typeof nestedStackScreens>[0]) => nestedStackScreens(id, BUSINESS_MODULES).map(({ name, title }) => ({ name, title }));
  assert.deepEqual(screens('account'), [
    { name: 'sign-in', title: 'Sign in' },
    { name: 'sign-up', title: 'Create an account' },
    { name: 'verify-email', title: 'Check your email' },
    { name: 'forgot-password', title: 'Reset password' },
    { name: 'reset-password', title: 'New password' },
    { name: 'membership', title: 'Membership' },
    { name: 'membership/plans', title: 'Studio+' },
    { name: 'privacy', title: 'Analytics and privacy' },
  ]);
  assert.deepEqual(screens('shop'), []);
  assert.deepEqual(screens('inbox'), [{ name: '[id]', title: 'Conversation' }]);
  assert.deepEqual(screens('showroom'), [{ name: '[slug]', title: 'Showroom room' }]);
  assert.deepEqual(screens('spaces'), [
    { name: '[id]', title: 'Room project' },
    { name: 'measure', title: 'Measure a room' },
  ]);
  const root = nativeRootScreens(BUSINESS_MODULES);
  assert.ok(root.every((screen) => screen.enabled), 'the furniture demo guards no screen');
  assert.deepEqual(root.filter((screen) => !screen.headerShown).map((screen) => screen.name), ['account', 'inbox', 'showroom', 'products/[slug]/ar']);
  assert.ok(root.every((screen) => !/^(home|shop|spaces|wishlist|bag)(?:\/|$)|^(account|inbox|showroom)\//.test(screen.name)));
});

test('native Home actions are real routes, with no Bag or Notifications action', () => {
  for (const session of [null, { roles: [] }]) {
    assert.deepEqual(ids(nativeToolbarActions('home', { flags: prod.flags, session, modules: BUSINESS_MODULES })), ['search']);
  }
  // Preserve existing links until Notifications has a real feed to open.
  assert.ok(nativeRootScreens(BUSINESS_MODULES).some((route) => route.name === 'notifications'));
});

test('a business with modules off loses their entries on every surface and guards their native screens', () => {
  const restaurant = resolveBusinessProfile({ slug: 'lunch-counter', industry: 'restaurant' });
  const furniture = resolveBusinessProfile({});
  const context = (modules: NavContext['modules'], app: NavContext['app']): NavContext => ({ app, flags: { labs: false }, session: { roles: ['customer'] }, modules });
  for (const app of ['mobile', 'web'] as const) {
    const shown = (modules: NavContext['modules']) =>
      (['tab', 'rail', 'drawer', 'action'] as const).flatMap((surface) => ids(navigationFor(surface, context(modules, app))));
    assert.deepEqual(shown(restaurant.modules).filter((id) => !shown(furniture.modules).includes(id)), [], 'a restaurant shows nothing the furniture demo hides');
    for (const id of ['spaces', 'consultations', 'returns']) {
      assert.ok(shown(furniture.modules).includes(id), `furniture shows ${id}`);
      assert.ok(!shown(restaurant.modules).includes(id), `restaurant hides ${id}`);
    }
    assert.deepEqual(ids(navigationFor('tab', context(restaurant.modules, app))), ['home', 'shop', 'wishlist', 'bag']);
  }
  const tabs = nativeTabRoutes(restaurant.modules);
  assert.deepEqual(tabs.map(({ entry, enabled }) => [entry.id, enabled]), [['home', true], ['shop', true], ['spaces', false], ['wishlist', true], ['bag', true]]);
  const guarded = (screens: readonly { name: string; enabled: boolean }[]) => screens.filter((screen) => !screen.enabled).map((screen) => screen.name);
  assert.deepEqual(guarded(nativeRootScreens(restaurant.modules)), ['returns', 'consultations', 'showroom', 'products/[slug]/configure', 'products/[slug]/ar', 'consultations/[id]/call']);
  assert.deepEqual(guarded(nestedStackScreens('account', restaurant.modules)), ['membership', 'membership/plans']);
  assert.deepEqual(guarded(nestedStackScreens('inbox', restaurant.modules)), []);
});

test('a screen nested under a module screen belongs to the same module', () => {
  const parent = live({ id: 'parent', path: '/parent', module: 'spaces' });
  assert.match(registryProblems([parent, live({ id: 'child', path: '/parent/child', surfaces: ['stack'], group: undefined, icon: undefined })]).join(), /nested under parent, so it must belong to module spaces/);
  assert.deepEqual(registryProblems([parent, live({ id: 'child', path: '/parent/child', surfaces: ['stack'], group: undefined, icon: undefined, module: 'spaces' })]), []);
});

test('admin route is a signed-in administrator-only native workspace outside the shopper stack', () => {
  const admin: NavEntry | undefined = NAV_REGISTRY.find(entry => entry.id === 'admin-workspace');
  assert.ok(admin);
  assert.equal(admin.path, '/admin');
  assert.equal(admin.status, 'live');
  assert.deepEqual(admin.apps, ['mobile']);
  assert.deepEqual(admin.roles, ['admin']);
  assert.equal(admin.auth, 'signed-in');
  assert.deepEqual(admin.surfaces, ['stack']);
  const customers: NavEntry | undefined = NAV_REGISTRY.find(entry => entry.id === 'admin-workspace-customers');
  assert.ok(customers);
  assert.equal(customers.path, '/admin/customers');
  assert.equal(customers.status, 'live');
  assert.deepEqual(customers.apps, ['mobile']);
  assert.deepEqual(customers.roles, ['admin']);
  assert.equal(customers.auth, 'signed-in');
  assert.deepEqual(customers.surfaces, ['stack']);
  assert.ok(!nativeRootScreens(BUSINESS_MODULES).some(screen => screen.name.startsWith('admin')));
  for (const session of [null, { roles: ['customer'] as const }, { roles: ['ops'] as const }, { roles: ['admin'] as const }]) {
    for (const surface of ['tab', 'rail'] as const) {
      assert.ok(!navigationFor(surface, { ...prod, session }).some(entry => entry.id.startsWith('admin-workspace')));
    }
  }
});

test('Journal reading routes stay web-only and do not expose navigation before launch', () => {
  const journal = NAV_REGISTRY.filter(entry => entry.path === '/blog' || entry.path.startsWith('/blog/'));
  assert.equal(journal.length, 3);
  for (const entry of journal) {
    assert.deepEqual(entry.apps, ['web']);
    assert.deepEqual(entry.surfaces, ['stack']);
  }
  assert.ok(nativeRootScreens(BUSINESS_MODULES).every(screen => !screen.name.startsWith('blog')));
});
