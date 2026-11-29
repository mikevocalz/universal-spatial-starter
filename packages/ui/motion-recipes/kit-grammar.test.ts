import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyEase,
  compileMotion,
  compileTransition,
  evaluateMotion,
  solveCubicBezier,
  springDurationMs,
  type MotionDefinition,
  type MotionEase,
  type TransitionDefinition,
} from 'kinetrell/core';
import { kineticMotion, kitMotion, motionTokens } from '@acme/theme';
import {
  arcLapMotion,
  arrowFillTransition,
  arrowMarchDelay,
  arrowMarchMotion,
  barIntroMotion,
  beaconPingMotion,
  beaconPulseMotion,
  beamLapMotion,
  beamRotorMotion,
  blockPulseMotion,
  cityBuildDelay,
  cityBuildMotion,
  cityFillTransition,
  counterSpinMotion,
  cursorScaleTransition,
  disclosureRotateTransition,
  donutIntroMotion,
  dotFlickerMotion,
  dotPulseMotion,
  fadeInMotion,
  focusInMotion,
  frameArmTransition,
  frameFlickerMotion,
  framePulseMotion,
  glitchMotion,
  glowMotion,
  inspectorTransition,
  kitEase,
  lineIntroMotion,
  marqueeDelay,
  marqueeMotion,
  paneWidthTransition,
  pressState,
  pressTransition,
  rainFillTransition,
  rainWindowsDelay,
  rainWindowsMotion,
  reducedEnterMotion,
  reducedStepMotion,
  scaleInMotion,
  selectionDotTransition,
  skeletonSweepDelay,
  skeletonSweepMotion,
  skeletonWindowDelay,
  skeletonWindowMotion,
  slideUpMotion,
  sloshMotion,
  spinMotion,
  stickyHeaderMotion,
  stickyHeaderSettle,
  stopEnterDelay,
  stopEnterMotion,
  switchThumbTransition,
  tankFillTransition,
} from './kit-grammar.ts';

const kit = kitMotion;
const end = (m: MotionDefinition) => {
  const c = compileMotion(m);
  return evaluateMotion(c, c.durationMs);
};
const start = (m: MotionDefinition) => evaluateMotion(compileMotion(m), 0);
const isSpring = (ease: MotionEase | undefined) => typeof ease === 'object' && ease.type === 'spring';

const staticMotions: MotionDefinition[] = [
  fadeInMotion, scaleInMotion, slideUpMotion, reducedEnterMotion, reducedStepMotion,
  dotPulseMotion, dotFlickerMotion, beaconPulseMotion, beaconPingMotion, stopEnterMotion,
  framePulseMotion, frameFlickerMotion, skeletonWindowMotion, skeletonSweepMotion, arcLapMotion,
  blockPulseMotion, cityBuildMotion, sloshMotion, glowMotion, focusInMotion, stickyHeaderMotion,
  barIntroMotion, donutIntroMotion, lineIntroMotion,
];
const transitions: TransitionDefinition[] = [
  pressTransition, paneWidthTransition, disclosureRotateTransition, inspectorTransition, switchThumbTransition,
  arrowFillTransition, cityFillTransition, rainFillTransition, tankFillTransition, selectionDotTransition,
  cursorScaleTransition,
];

test('every kit duration is a token, a motionTokens reduced step, a scale for scrubbing, or a spring rest time', () => {
  const tokens = new Set<number>([
    ...Object.values(kit.duration),
    motionTokens['motion-enter'].reduced.durationMs,
    motionTokens['motion-step'].reduced.durationMs,
    kineticMotion.duration.standard,
  ]);
  const ok = (ms: number, ease: MotionEase | undefined) =>
    tokens.has(ms) || (isSpring(ease) && ms === springDurationMs(ease as Extract<MotionEase, { type: 'spring' }>));
  for (const motion of staticMotions) {
    for (const track of compileMotion(motion).tracks) {
      // A keyframe loop's segments are shares of one token period.
      const period = compileMotion(motion).durationMs;
      assert.ok(ok(track.durationMs, track.ease) || tokens.has(period), `${motion.id}: ${track.durationMs}ms`);
    }
  }
  for (const t of transitions) assert.ok(ok(t.durationMs, t.ease), `${t.id}: ${t.durationMs}ms`);
});

test('entrances start at their token offsets and end at rest', () => {
  assert.deepEqual(start(fadeInMotion).view, { y: kit.distance.rise });
  assert.deepEqual(end(fadeInMotion).view, { y: 0 });
  assert.deepEqual(start(scaleInMotion).view, { scale: kit.scale.pop });
  assert.deepEqual(end(scaleInMotion).view, { scale: 1 });
  assert.deepEqual(start(slideUpMotion).view, { y: kit.distance.dock });
  assert.deepEqual(end(slideUpMotion).view, { y: 0 });
  assert.deepEqual(end(stopEnterMotion).view, { opacity: 1, y: 0 });
  assert.deepEqual(end(focusInMotion).view, { opacity: 1, scale: 1 });
});

test('the Legend Motion presets keep their timing: 280 ms ease-out tween and the pop and dock springs', () => {
  const fade = compileMotion(fadeInMotion).tracks[0]!;
  assert.equal(fade.durationMs, 280);
  for (const t of [0.2, 0.5, 0.8]) {
    // Legend 'easeOut' is React Native's Easing.out(Easing.ease) = 1 - bezier(0.42, 0, 1, 1)(1 - t).
    assert.ok(Math.abs(applyEase(fade.ease, t) - (1 - solveCubicBezier(1 - t, 0.42, 0, 1, 1))) < 1e-6);
  }
  const pop = compileMotion(scaleInMotion).tracks[0]!.ease;
  assert.deepEqual(pop, { ...kitSpringOf(pop), type: 'spring', stiffness: 260, damping: 18, mass: 1 });
  const dock = compileMotion(slideUpMotion).tracks[0]!.ease;
  assert.deepEqual(dock, { ...kitSpringOf(dock), type: 'spring', stiffness: 300, damping: 20, mass: 1 });
});

function kitSpringOf(ease: MotionEase) {
  assert.ok(typeof ease === 'object' && ease.type === 'spring');
  return ease;
}

test('reduced siblings only fade, timed by motionTokens', () => {
  assert.deepEqual(start(reducedEnterMotion), { view: { opacity: 0 } });
  assert.deepEqual(end(reducedEnterMotion), { view: { opacity: 1 } });
  assert.equal(compileMotion(reducedEnterMotion).durationMs, motionTokens['motion-enter'].reduced.durationMs);
  assert.equal(compileMotion(reducedStepMotion).durationMs, motionTokens['motion-step'].reduced.durationMs);
});

test('loops repeat forever and close on the frame they open with', () => {
  for (const loop of [dotPulseMotion, dotFlickerMotion, beaconPulseMotion, framePulseMotion, frameFlickerMotion, skeletonWindowMotion, blockPulseMotion, cityBuildMotion, sloshMotion]) {
    const compiled = compileMotion(loop);
    assert.equal(compiled.repeat, 'infinite', loop.id);
    assert.deepEqual(start(loop), end(loop), `${loop.id} is seamless`);
  }
  assert.equal(compileMotion(glowMotion).yoyo, true, 'the glow alternates, as animation-direction: alternate did');
  assert.equal(end(arcLapMotion).arc!.rotate, 360);
  assert.equal(end(counterSpinMotion(5000)).rotor!.rotate, -360);
  assert.deepEqual([start(spinMotion(1400, true)).rotor!.rotate, end(spinMotion(1400, true)).rotor!.rotate], [360, 0]);
  assert.deepEqual(end(beaconPingMotion).light, { scale: kit.scale.ping, opacity: 0 });
});

test('CSS timing applies per keyframe segment, as it did in the Reanimated keyframes', () => {
  const pulse = compileMotion(dotPulseMotion);
  // Halfway through the first segment the CSS ease-in-out curve has its own value.
  const quarter = evaluateMotion(pulse, pulse.durationMs / 4).light!.opacity as number;
  const expected = 0.35 + 0.65 * applyEase(kitEase.easeInOut, 0.5);
  assert.ok(Math.abs(quarter - expected) < 1e-9);
});

test('glitch layers hold each keyframe and jump (steps(1))', () => {
  const motion = compileMotion(glitchMotion(kit.duration.glitchNormal, 2, 1, false));
  const at = (ms: number) => evaluateMotion(motion, ms).layer!;
  assert.deepEqual(at(0), { x: -2, y: 0, skewX: 0 });
  assert.deepEqual(at(79), { x: -2, y: 0, skewX: 0 });
  assert.deepEqual(at(80), { x: -4, y: 1, skewX: 0 });
  assert.deepEqual(at(119), { x: -4, y: 1, skewX: 0 });
  const chaos = compileMotion(glitchMotion(kit.duration.glitchNormal, 6, -1, true));
  assert.equal(evaluateMotion(chaos, 90).layer!.skewX, -8);
  assert.equal(glitchMotion(1000, 2, 1, false), glitchMotion(1000, 2, 1, false), 'cached per combination');
});

test('rain windows light floor by floor (steps jump-start) and switch off', () => {
  const motion = compileMotion(rainWindowsMotion(1600, 4));
  const ease = motion.tracks[0]!.ease;
  assert.deepEqual(ease, { type: 'steps', count: 4, position: 'start' });
  assert.equal(evaluateMotion(motion, motion.durationMs).lit!.opacity, 0);
});

test('the marquee keeps the CSS percentages it had', () => {
  for (const length of [1, 2, 3, 4]) {
    const offsets = compileMotion(marqueeMotion(3000, length, 8)).tracks.map((t) => t.atMs / 3000);
    const on = Number(((length / 8) * 100).toFixed(1)) / 100;
    assert.deepEqual(offsets.map((o) => Number(o.toFixed(4))), [0, 0.03, on, Number((Math.min(99, on * 100 + 6) / 100).toFixed(4))]);
  }
});

test('staggers and phases', () => {
  assert.equal(stopEnterDelay(3), 3 * kit.duration.stopStagger);
  assert.equal(skeletonSweepDelay(2), 2 * kit.duration.sweepStagger);
  assert.equal(skeletonWindowDelay(1, 2), (2 * 370 + 210) % kit.duration.windowPulse);
  assert.equal(cityBuildDelay(2, 4), (2 * kit.duration.cityBuild * 0.6) / 4);
  assert.equal(rainWindowsDelay(1, 5, 1600), 1600 / 10);
  assert.equal(arrowMarchDelay(3, 10, 900), 270);
  assert.equal(compileMotion(arrowMarchMotion(900)).durationMs, 900 * 1.6);
  assert.equal(marqueeDelay(2, 8, 3000), 750);
});

test('the beam laps turn once from their start', () => {
  const lap = compileMotion(beamLapMotion(4000, 0.5, true));
  assert.equal(evaluateMotion(lap, 0).lap!.angle, 0.5);
  assert.ok(Math.abs((evaluateMotion(lap, 4000).lap!.angle as number) - (0.5 - Math.PI * 2)) < 1e-12);
  assert.deepEqual(start(beamRotorMotion(4000, 'back')).rotor, { rotate: 180 });
  assert.deepEqual(evaluateMotion(compileMotion(beamRotorMotion(4000, 'pulse')), 2000).rotor, { rotate: 180, opacity: 0.35 });
});

test('pane header hides by its own height and fades, scrubbed linearly', () => {
  assert.deepEqual(start(stickyHeaderMotion).header, { yPercent: 0, opacity: 1 });
  assert.deepEqual(end(stickyHeaderMotion).header, { yPercent: -100, opacity: 0 });
  assert.equal(compileMotion(stickyHeaderMotion).tracks[0]!.ease, 'linear');
  assert.deepEqual(stickyHeaderSettle, { durationMs: kit.duration.toggle, ease: 'quad.inOut' });
});

test('state transitions keep their timing', () => {
  assert.equal(compileTransition(switchThumbTransition).durationMs, 180);
  assert.equal(compileTransition(paneWidthTransition).durationMs, 220);
  assert.equal(compileTransition(disclosureRotateTransition).durationMs, 180);
  for (const [t, ms] of [[arrowFillTransition, 200], [cityFillTransition, 360], [rainFillTransition, 280], [tankFillTransition, 420]] as const) {
    assert.equal(compileTransition(t).durationMs, ms);
    assert.deepEqual(compileTransition(t).ease, kitEase.easeOut);
  }
  assert.deepEqual(pressState.pressed, { scale: 0.96, opacity: 0.9 });
  for (const t of [pressTransition, inspectorTransition, selectionDotTransition, cursorScaleTransition]) assert.ok(isSpring(t.ease), t.id);
  assert.equal(frameArmTransition(300), frameArmTransition(300), 'cached per duration');
  assert.equal(compileTransition(frameArmTransition(300)).durationMs, 300);
});
