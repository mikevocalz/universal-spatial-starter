import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { motionRecipes, motionRecipesStore } from './store.ts';

const card = { x: 10, y: 400, width: 160, height: 200 };
const button = { x: 200, y: 700, width: 120, height: 48 };
const bag = { x: 350, y: 12, width: 32, height: 32 };

beforeEach(() => motionRecipes.reset());

test('shared element: a recorded source is handed over once', () => {
  motionRecipes.recordSharedSource('sofa-ines', card);
  assert.deepEqual(motionRecipes.takeSharedSource('sofa-ines'), card);
  assert.equal(motionRecipes.takeSharedSource('sofa-ines'), null, 'deep links and revisits do not fly');
});

test('shared element: an unmeasured card records nothing', () => {
  motionRecipes.recordSharedSource('sofa-ines', { x: 0, y: 0, width: 0, height: 0 });
  assert.equal(motionRecipes.takeSharedSource('sofa-ines'), null);
});

test('add to bag: a flight goes to the anchor and lands once', () => {
  motionRecipes.setBagAnchor(bag);
  const id = motionRecipes.launch(button);
  assert.ok(id !== null);
  assert.deepEqual(motionRecipesStore.getState().flights, [{ id, from: button, to: bag }]);
  motionRecipes.land(id!);
  motionRecipes.land(id!);
  assert.equal(motionRecipesStore.getState().flights.length, 0);
  assert.equal(motionRecipesStore.getState().landings, 1, 'a repeated land does not double-bump');
});

test('add to bag: with no bag on screen the count still bumps', () => {
  assert.equal(motionRecipes.launch(button), null);
  assert.equal(motionRecipesStore.getState().landings, 1);
  assert.equal(motionRecipesStore.getState().flights.length, 0);
});

test('add to bag: two quick presses make two flights', () => {
  motionRecipes.setBagAnchor(bag);
  const a = motionRecipes.launch(button);
  const b = motionRecipes.launch(button);
  assert.notEqual(a, b);
  assert.equal(motionRecipesStore.getState().flights.length, 2);
});

test('shared element: capture measures the registered card at press time', async () => {
  let rect = card;
  const unregister = motionRecipes.registerSharedSource('sofa-ines', async () => rect);
  rect = { ...card, y: 120 };
  await motionRecipes.captureSharedElement('sofa-ines');
  assert.deepEqual(motionRecipes.takeSharedSource('sofa-ines'), { ...card, y: 120 }, 'scrolled position, not mount position');
  unregister();
  await motionRecipes.captureSharedElement('sofa-ines');
  assert.equal(motionRecipes.takeSharedSource('sofa-ines'), null, 'an unmounted card records nothing');
});

test('register: a stale unregister does not remove the newer view', async () => {
  const first = motionRecipes.registerSharedSource('sofa-ines', async () => card);
  motionRecipes.registerSharedSource('sofa-ines', async () => ({ ...card, x: 99 }));
  first();
  await motionRecipes.captureSharedElement('sofa-ines');
  assert.equal(motionRecipes.takeSharedSource('sofa-ines')?.x, 99);
});

test('add to bag: launchToBag flies from the registered origin', async () => {
  motionRecipes.setBagAnchor(bag);
  motionRecipes.registerBagOrigin('pdp-add', async () => button);
  const id = await motionRecipes.launchToBag('pdp-add');
  assert.deepEqual(motionRecipesStore.getState().flights, [{ id, from: button, to: bag }]);
});

test('add to bag: an unknown origin still bumps the count', async () => {
  motionRecipes.setBagAnchor(bag);
  assert.equal(await motionRecipes.launchToBag('nowhere'), null);
  assert.equal(motionRecipesStore.getState().landings, 1);
});
