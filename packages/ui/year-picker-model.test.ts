import assert from 'node:assert/strict';
import test from 'node:test';
import { yearPickerChoices } from './year-picker-model.ts';

const bounds = { minYear: 1987, maxYear: 2026 };

test('the decade step lists every decade in the bounds and starts with no selection', () => {
  const step = yearPickerChoices({ ...bounds, value: null, pickedDecade: null, step: 'decade' });
  assert.deepEqual(step.choices.map((c) => c.label), ['1980s', '1990s', '2000s', '2010s', '2020s']);
  assert.equal(step.selection, null);
});

test('a picked decade lists its years, clipped to the bounds, still with no year chosen', () => {
  const first = yearPickerChoices({ ...bounds, value: null, pickedDecade: 1980, step: 'year' });
  assert.deepEqual(first.choices.map((c) => c.value), [1987, 1988, 1989]);
  assert.equal(first.selection, null);
  const last = yearPickerChoices({ ...bounds, value: null, pickedDecade: 2020, step: 'year' });
  assert.deepEqual(last.choices.map((c) => c.value), [2020, 2021, 2022, 2023, 2024, 2025, 2026]);
});

test('a chosen year selects itself and lists its own decade', () => {
  const year = yearPickerChoices({ ...bounds, value: 2004, pickedDecade: 1990, step: 'year' });
  assert.equal(year.decade, 2000);
  assert.equal(year.selection, 2004);
});

test('the decade step never holds a selection, so any decade, the last one included, can be picked again', () => {
  assert.equal(yearPickerChoices({ ...bounds, value: 2004, pickedDecade: null, step: 'decade' }).selection, null);
  assert.equal(yearPickerChoices({ ...bounds, value: null, pickedDecade: 1990, step: 'decade' }).selection, null);
});

test('inverted bounds list nothing', () => {
  assert.deepEqual(yearPickerChoices({ minYear: 2030, maxYear: 2000, value: null, pickedDecade: null, step: 'year' }).choices, []);
});
