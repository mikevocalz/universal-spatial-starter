import assert from 'node:assert/strict';
import test from 'node:test';
import { nativeProgressState, spinnerControlSize } from './native-progress.ts';

test('no value or the indeterminate flag gives a spinner', () => {
  assert.deepEqual(nativeProgressState({}), { kind: 'indeterminate' });
  assert.deepEqual(nativeProgressState({ value: 40, indeterminate: true }), { kind: 'indeterminate' });
  assert.deepEqual(nativeProgressState({ value: Number.NaN }), { kind: 'indeterminate' });
});

test('a value becomes a clamped 0..1 fraction with its percent', () => {
  assert.deepEqual(nativeProgressState({ value: 25 }), { kind: 'value', fraction: 0.25, percent: '25%' });
  assert.deepEqual(nativeProgressState({ value: 3, max: 4 }), { kind: 'value', fraction: 0.75, percent: '75%' });
  assert.deepEqual(nativeProgressState({ value: 140 }), { kind: 'value', fraction: 1, percent: '100%' });
});

test('a meter always has a value, empty when none is given', () => {
  assert.deepEqual(nativeProgressState({ meter: true }), { kind: 'value', fraction: 0, percent: '0%' });
  assert.deepEqual(nativeProgressState({ meter: true, value: 5, max: 10 }), { kind: 'value', fraction: 0.5, percent: '50%' });
});

test('kit sizes map to the nearest spinner control size', () => {
  assert.equal(spinnerControlSize(16), 'small');
  assert.equal(spinnerControlSize(24), 'small');
  assert.equal(spinnerControlSize(36), 'regular');
  assert.equal(spinnerControlSize(48), 'large');
  assert.equal(spinnerControlSize(144), 'large');
  assert.equal(spinnerControlSize(Number.NaN), 'small');
});
