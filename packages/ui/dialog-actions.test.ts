import assert from 'node:assert/strict';
import test from 'node:test';
import { Fragment, createElement, type ReactNode } from 'react';
import { appleDialogSurface, dialogActions } from './dialog-actions.ts';

function CustomAction(): ReactNode { return null; }

const dialogActionSpecs = (node: ReactNode) => dialogActions(node).specs;

// Stand-in for the kit Button: the mapping only reads its props.
function Button(_props: { title: string; variant?: string; destructive?: boolean; disabled?: boolean; loading?: boolean; onPress?: () => void }): ReactNode {
  return null;
}

test('buttons inside fragments map to alert actions in order', () => {
  const onConfirm = () => {};
  const specs = dialogActionSpecs(
    createElement(Fragment, null,
      createElement(Button, { title: 'Keep' }),
      createElement(Fragment, null, createElement(Button, { title: 'Save', onPress: onConfirm }))),
  );
  assert.deepEqual(specs.map((s) => s.label), ['Keep', 'Save']);
  assert.equal(specs[1]?.onPress, onConfirm);
  assert.equal(specs[0]?.onPress, undefined);
});

test('destructive is destructive and the first ghost beside it is cancel', () => {
  const specs = dialogActionSpecs([
    createElement(Button, { key: 'a', title: 'Cancel', variant: 'ghost' }),
    createElement(Button, { key: 'b', title: 'Later', variant: 'ghost' }),
    createElement(Button, { key: 'c', title: 'Delete', destructive: true }),
  ]);
  assert.deepEqual(specs.map((s) => s.role), ['cancel', 'default', 'destructive']);
});

test('a ghost button without a destructive action keeps the default role', () => {
  const specs = dialogActionSpecs([createElement(Button, { key: 'a', title: 'Dismiss', variant: 'ghost' })]);
  assert.equal(specs[0]?.role, 'default');
});

test('disabled and loading buttons are disabled', () => {
  const specs = dialogActionSpecs([
    createElement(Button, { key: 'a', title: 'Wait', loading: true }),
    createElement(Button, { key: 'b', title: 'Off', disabled: true }),
  ]);
  assert.deepEqual(specs.map((s) => [s.label, s.disabled]), [['Wait', true], ['Off', true]]);
});

test('an element that is not a kit Button makes the actions incomplete; text and null are ignored', () => {
  const mapped = dialogActions([createElement(Button, { key: 'a', title: 'OK' }), 'plain text', null]);
  assert.equal(mapped.complete, true);
  const custom = dialogActions([createElement(Button, { key: 'a', title: 'OK' }), createElement(CustomAction, { key: 'b' })]);
  assert.equal(custom.complete, false);
  assert.deepEqual(custom.specs.map((s) => s.label), ['OK']);
  assert.equal(appleDialogSurface({ hasBody: false, actions: custom, compact: true }), 'sheet');
});

test('a body needs a sheet; a destructive choice on a compact window is a confirmation dialog', () => {
  const destructive = dialogActions([createElement(Button, { key: 'a', title: 'Delete', destructive: true })]);
  const plain = dialogActions([createElement(Button, { key: 'a', title: 'OK' })]);
  assert.equal(appleDialogSurface({ hasBody: true, actions: destructive, compact: true }), 'sheet');
  assert.equal(appleDialogSurface({ hasBody: false, actions: destructive, compact: true }), 'confirmation');
  assert.equal(appleDialogSurface({ hasBody: false, actions: destructive, compact: false }), 'alert');
  assert.equal(appleDialogSurface({ hasBody: false, actions: plain, compact: true }), 'alert');
});
