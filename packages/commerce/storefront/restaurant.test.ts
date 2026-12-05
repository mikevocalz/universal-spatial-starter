import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addToRestaurantCart, menuChoice, menuLineDetails, minorToAmount, readRestaurantContext, restaurantContext, toggleModifier, type MenuItem, type RestaurantContext } from './restaurant.ts';

const location = { id: 'uptown', name: 'Uptown', accepting_orders: true, fulfillment_modes: ['dine_in', 'pickup', 'curbside'] as RestaurantContext['fulfillment_mode'][] };
const item: MenuItem = {
  product_id: 'product_soup', prep_minutes: 10, sold_out_variant_ids: ['soldout'],
  modifier_groups: [{ id: 'size', name: 'Bread', min_select: 1, max_select: 1, modifiers: [
    { id: 'rye', name: 'Rye', price_minor: 50, available: true },
    { id: 'wheat', name: 'Wheat', price_minor: 0, available: true },
    { id: 'white', name: 'White', price_minor: 0, available: false },
  ] }],
};
const selection = { variant_id: 'variant_soup', quantity: 2, modifiers: ['rye'] };

test('handoff is required for tables and cars and never carried into pickup', () => {
  assert.equal(restaurantContext(location, 'dine_in', '  '), null);
  assert.equal(restaurantContext(location, 'curbside', ''), null);
  assert.equal(restaurantContext(location, 'delivery', ''), null);
  assert.equal(restaurantContext({ ...location, accepting_orders: false }, 'pickup', ''), null);
  assert.deepEqual(restaurantContext(location, 'dine_in', ' Table\n7 '), { location_id: 'uptown', fulfillment_mode: 'dine_in', handoff_detail: 'Table 7' });
  assert.deepEqual(restaurantContext(location, 'pickup', 'Table 7'), { location_id: 'uptown', fulfillment_mode: 'pickup' });
  assert.equal(readRestaurantContext({ restaurant: { location_id: 'l', fulfillment_mode: '__proto__' } }), null);
  const scheduled = '2026-12-05T18:00:00.000Z';
  assert.equal(restaurantContext(location, 'dine_in', '7', scheduled), null);
  assert.equal(restaurantContext(location, 'pickup', '', '2026-02-30T18:00:00.000Z'), null);
  const booked = restaurantContext(location, 'pickup', '', scheduled);
  assert.equal(booked?.scheduled_for, scheduled);
  assert.deepEqual(readRestaurantContext({ restaurant: booked }), booked);
});

test('only in-stock, priced variants with the exact allowed choices can be added', () => {
  const variants = ['variant_soup', 'soldout'];
  assert.equal(menuChoice(item, variants, 'soldout', 1, ['rye']), null);
  assert.equal(menuChoice(item, variants, 'variant_soup', 9, ['rye']), null);
  assert.equal(menuChoice(item, variants, 'variant_soup', 1, []), null);
  assert.equal(menuChoice(item, variants, 'variant_soup', 1, ['white']), null);
  assert.equal(menuChoice(item, variants, 'variant_soup', 1, ['rye', 'rye']), null);
  assert.equal(menuChoice(item, variants, 'variant_soup', 1, ['wheat', 'rye']), null);
  assert.deepEqual(menuChoice(item, variants, 'variant_soup', 2, ['rye']), selection);
  assert.deepEqual(toggleModifier(item, ['rye'], 'wheat'), ['wheat']);
  assert.deepEqual(toggleModifier(item, ['rye'], 'white'), ['rye']);
});

test('reads the active Medusa bag before setting context, then writes only IDs and quantity', async () => {
  const context = { location_id: 'uptown', fulfillment_mode: 'pickup' } as const;
  const calls: unknown[] = [];
  let cart: { id: string; items: { metadata?: unknown }[]; metadata?: unknown } = { id: 'current', items: [] };
  const api = {
    async retrieve(id: string) { calls.push(['get', id]); return cart; },
    async setRestaurant(id: string, next: RestaurantContext) { calls.push(['handoff', id, next]); cart = { ...cart, metadata: { restaurant: next } }; },
    async addMenuItem(id: string, next: typeof selection) {
      calls.push(['menu-line', id, next]);
      cart = { ...cart, items: [{ metadata: { restaurant: { v: 1, modifiers: [{ name: 'Rye' }] } } }] };
      return cart;
    },
  };
  assert.equal(await addToRestaurantCart(api, 'current', context, selection), cart);
  assert.deepEqual(calls, [['get', 'current'], ['handoff', 'current', context], ['menu-line', 'current', selection]]);
  assert.deepEqual(menuLineDetails(cart.items[0]?.metadata), { names: ['Rye'], note: '' });
  calls.length = 0;
  await assert.rejects(addToRestaurantCart(api, 'current', { ...context, location_id: 'downtown' }, selection), /already has items/);
  assert.deepEqual(calls, [['get', 'current']]);
  calls.length = 0;
  await addToRestaurantCart(api, 'current', context, selection);
  assert.deepEqual(calls, [['get', 'current'], ['menu-line', 'current', selection]]);
  calls.length = 0;
  const booked = { ...context, scheduled_for: '2026-12-05T18:00:00.000Z' };
  await addToRestaurantCart(api, 'current', booked, selection);
  assert.deepEqual(calls, [['get', 'current'], ['handoff', 'current', booked], ['menu-line', 'current', selection]]);
  calls.length = 0;
  await addToRestaurantCart(api, 'current', booked, selection);
  assert.deepEqual(calls, [['get', 'current'], ['menu-line', 'current', selection]]);
  calls.length = 0;
  cart = { ...cart, items: [{ metadata: {} }] };
  await assert.rejects(addToRestaurantCart(api, 'current', context, selection), /already has items/);
  assert.deepEqual(calls, [['get', 'current']]);
});

test('modifier prices convert from minor units with the currency exponent', () => {
  assert.equal(minorToAmount(350, 'usd'), 3.5);
  assert.equal(minorToAmount(350, 'JPY'), 350);
  assert.equal(minorToAmount(1250, 'kwd'), 1.25);
  assert.equal(minorToAmount(-125, 'eur'), -1.25);
  assert.equal(minorToAmount(199, 'not-a-currency'), 1.99);
});
