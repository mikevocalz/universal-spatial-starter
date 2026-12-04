import assert from 'node:assert/strict';
import { test } from 'node:test';
import { railNativeProps } from './native-nav-records.ts';
import { toNativeNavRecords } from './native-nav.ts';
import { navigationBadges, nativeNavModel, selectedEntryId, shellModel } from './shell-model.ts';
import type { NavEntry } from './registry.ts';

const entries = [
  { id: 'welcome', path: '/welcome', label: 'Welcome', contentGlobal: 'welcome', icon: 'Home', surfaces: ['tab', 'rail'] },
  { id: 'classes', path: '/classes', label: 'Classes', contentGlobal: 'classes', icon: 'LayoutGrid', surfaces: ['tab', 'rail'] },
  { id: 'reservations', path: '/reservations', label: 'Reservations', contentGlobal: 'reservations', icon: 'ShoppingBag', surfaces: ['tab', 'rail'], badge: 'bagCount' },
  { id: 'contact', path: '/contact', label: 'Contact the studio', contentGlobal: 'contact', icon: 'User', surfaces: ['drawer'], group: 'customer' },
] as const;
const studio: readonly NavEntry[] = entries.map((entry) => ({ ...entry, status: 'live', apps: ['mobile', 'web'] }));

test('a buyer registry carries different destination ids through both native mappers and the web-model contract', () => {
  const context = { flags: { labs: false }, session: null, modules: [] };
  const web = shellModel({ ...context, app: 'web' }, studio);
  const mobile = shellModel({ ...context, app: 'mobile' }, studio);
  const native = nativeNavModel(mobile);
  assert.deepEqual(web.tabs.map(({ id }) => id), ['welcome', 'classes', 'reservations']);
  assert.deepEqual(web.rail, mobile.rail);
  assert.deepEqual(web.drawer.flatMap(({ entries }) => entries.map(({ path }) => path)), ['/contact']);
  assert.equal(selectedEntryId('/classes/intro', web.rail), 'classes');
  const badges = navigationBadges(web.tabs, { bagCount: 2 });
  assert.equal(badges.reservations, 2);
  assert.equal(badges.bag, undefined);
  const android = toNativeNavRecords(native.items, badges, (count) => `${count} reservations`);
  assert.equal(android.find(({ id }) => id === 'reservations')?.badgeDescription, '2 reservations');
  const calls: string[] = [];
  const ios = railNativeProps({
    ...native, selectedId: 'classes', badges, menuOpen: false, rail: true, menuInRail: true,
    expanded: false, hardwareWidth: 0, onSelect: (id) => calls.push(id), onMenuPress() {}, onDrawerClose() {},
  }, '#000');
  assert.equal(ios.items[0]?.systemImage, 'house');
  assert.equal(ios.badges.reservations, 2);
  ios.onItemSelect({ nativeEvent: { id: 'reservations' } });
  ios.onItemSelect({ nativeEvent: { id: 'not-in-this-registry' } });
  assert.deepEqual(calls, ['reservations']);
});
