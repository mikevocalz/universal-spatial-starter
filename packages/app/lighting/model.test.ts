import assert from 'node:assert/strict';
import test from 'node:test';
import { kelvinToRgb, lightRig, planShadow } from './model.ts';

test('Studio+ temperature presets distinguish daylight from warm lamps', () => {
  const daylight = kelvinToRgb(6500);
  assert.ok(daylight.every((channel) => Math.abs(channel - 1) < 0.03));
  const [red, , blue] = kelvinToRgb(2700);
  assert.ok(red > blue);
});

test('Studio+ light rig peaks at midday and casts a back-wall shadow', () => {
  for (const [hour, expected] of [[6, 0], [13, 1], [20, 0]]) {
    const rig = lightRig({ preset: 'neutral', hour });
    assert.ok(Math.abs(rig.sun.elevation - expected) < 1e-8);
    assert.ok(Math.abs(Math.hypot(...rig.sun.direction) - 1) < 1e-8);
  }
  const shadow = planShadow(lightRig({ preset: 'neutral', hour: 13 }));
  assert.ok(Math.abs(shadow.dx) < 1e-8);
  assert.ok(shadow.dy < 0);
});
