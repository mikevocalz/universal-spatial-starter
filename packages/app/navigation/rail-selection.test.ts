import assert from 'node:assert/strict';
import test from 'node:test';
import { railSelection } from './rail-selection.ts';

const tabs = {
  key: 'tabs-original',
  index: 0,
  routes: [
    { name: 'home' },
    { name: 'spaces', state: { key: 'studio-stack', index: 1, routes: [{ name: 'index' }, { name: 'project' }] } },
  ],
};
const root = { key: 'root', index: 1, routes: [{ name: '(tabs)', state: tabs }, { name: 'account' }] };

test('rail closes an overlay and targets the original tabs without reopening a tab root', () => {
  assert.deepEqual(railSelection(root, 'spaces'), [
    { type: 'POP', target: 'root', payload: { count: 1 } },
    { type: 'JUMP_TO', target: 'tabs-original', payload: { name: 'spaces' } },
  ]);
  assert.deepEqual(railSelection(root, 'home'), [{ type: 'POP', target: 'root', payload: { count: 1 } }]);
});

test('selecting the current tab again leaves its nested history alone', () => {
  assert.deepEqual(railSelection({ ...root, index: 0 }, 'home'), []);
});

test('direct spatial tab selection traverses the storefront drawer without remounting its tab stack', () => {
  const drawer = { key: 'drawer', index: 0, routes: [{ name: '(shop)', state: root }] };
  const outer = { key: 'outer', index: 0, routes: [{ name: '(storefront)', state: drawer }] };
  assert.deepEqual(railSelection(outer, 'spaces'), [
    { type: 'POP', target: 'root', payload: { count: 1 } },
    { type: 'JUMP_TO', target: 'tabs-original', payload: { name: 'spaces' } },
  ]);
});
