import assert from 'node:assert/strict';
import test from 'node:test';
import { materialColorOverrides, semantic } from '@acme/theme';
import {
  composeColorOverrides, indicatorProgress, rippleColor, schemeOf, sliderSteps, snapToStep, withOpacity, yearOptions,
} from './material-theme.ts';

test('the colour scheme narrows to light unless the system says dark', () => {
  assert.equal(schemeOf('dark'), 'dark');
  assert.equal(schemeOf('light'), 'light');
  assert.equal(schemeOf(null), 'light');
  assert.equal(schemeOf(undefined), 'light');
  assert.equal(schemeOf('unspecified'), 'light');
});

test('dynamic colour keeps the wallpaper palette; without it the ATELIER roles apply', () => {
  assert.equal(composeColorOverrides('light', true), undefined);
  assert.equal(composeColorOverrides('dark', true), undefined);
  assert.deepEqual(composeColorOverrides('light', false), materialColorOverrides('light'));
  assert.deepEqual(composeColorOverrides('dark', false), materialColorOverrides('dark'));
  assert.equal(composeColorOverrides('dark', false)?.outline, `${semantic['border-strong'].dark.toUpperCase()}FF`);
});

test('the kit increment becomes the stop count Compose expects', () => {
  assert.equal(sliderSteps(0, 1), undefined);
  assert.equal(sliderSteps(0, 1, 0), undefined);
  // 0, 25, 50, 75, 100: three stops between the ends.
  assert.equal(sliderSteps(0, 100, 25), 3);
  assert.equal(sliderSteps(0, 10, 1), 9);
  // An increment as wide as the range leaves only the ends.
  assert.equal(sliderSteps(0, 1, 1), 0);
  assert.equal(sliderSteps(0, 1, 5), 0);
});

test('raw slider values snap to the increment from the minimum', () => {
  assert.equal(snapToStep(0.37, 0), 0.37);
  assert.equal(snapToStep(37, 0, 25), 25);
  assert.equal(snapToStep(38, 0, 25), 50);
  assert.equal(snapToStep(14, 10, 5), 15);
});

test('progress reaches the indicator as 0..1, or null while the end is unknown', () => {
  assert.equal(indicatorProgress(undefined), null);
  assert.equal(indicatorProgress(40, 100, true), null);
  assert.equal(indicatorProgress(Number.NaN), null);
  assert.equal(indicatorProgress(40), 0.4);
  assert.equal(indicatorProgress(3, 4), 0.75);
  assert.equal(indicatorProgress(140), 1);
  assert.equal(indicatorProgress(-5), 0);
});

test('the ripple is the page text colour at the 10% pressed state layer', () => {
  assert.equal(withOpacity('#1b1e1a', 0.1), '#1B1E1A1A');
  assert.equal(withOpacity('#FFFFFF', 1), '#FFFFFFFF');
  assert.equal(withOpacity('#000000', 2), '#000000FF');
  assert.equal(rippleColor('light'), withOpacity(semantic.text.light, 0.1));
  assert.equal(rippleColor('dark'), withOpacity(semantic.text.dark, 0.1));
});

test('years run newest first between the bounds, inclusive', () => {
  assert.deepEqual(yearOptions(2020, 2023).map((o) => o.value), ['2023', '2022', '2021', '2020']);
  assert.deepEqual(yearOptions(1999, 1999), [{ value: '1999', label: '1999' }]);
  assert.deepEqual(yearOptions(2024, 2020), []);
});
