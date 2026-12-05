import assert from 'node:assert/strict';
import test from 'node:test';

import { actionLabel, lanes, minutesLate, newRequestId, settle, ticketName, ticketSummary, type KitchenTicket } from './kitchen-model.ts';

const ticket = (over: Partial<KitchenTicket>): KitchenTicket => ({
  id: 'ktkt_01ABCDEF123456',
  display_id: 42,
  fulfillment_mode: 'pickup',
  handoff_detail: null,
  status: 'received',
  version: 0,
  allowed_actions: ['accept', 'reject'],
  can_reject_items: false,
  timestamps: { received_at: '2026-12-04T12:00:00Z', promised_at: '2026-12-04T12:15:00Z', ready_at: null },
  items: [],
  ...over,
});

test('lanes put new, cooking and ready tickets apart, oldest first', () => {
  const a = ticket({ id: 'a', status: 'preparing', timestamps: { received_at: '2026-12-04T12:05:00Z', promised_at: null, ready_at: null } });
  const b = ticket({ id: 'b', status: 'accepted', timestamps: { received_at: '2026-12-04T12:01:00Z', promised_at: null, ready_at: null } });
  const c = ticket({ id: 'c', status: 'ready' });
  const d = ticket({ id: 'd' });
  const done = ticket({ id: 'e', status: 'handed_off' });
  const out = lanes([a, b, c, d, done]);
  assert.deepEqual(out.new.map((t) => t.id), ['d']);
  assert.deepEqual(out.cooking.map((t) => t.id), ['b', 'a']);
  assert.deepEqual(out.ready.map((t) => t.id), ['c']);
});

test('accepted future pickups wait in Scheduled by prep time, then move to Cooking', () => {
  const now = new Date('2026-12-04T12:00:00Z');
  const a = ticket({ id: 'later', status: 'accepted', timestamps: { received_at: '2026-12-04T11:45:00Z', promised_at: '2026-12-04T13:15:00Z', prep_not_before: '2026-12-04T13:00:00Z', ready_at: null } });
  const b = ticket({ id: 'first', status: 'accepted', timestamps: { received_at: '2026-12-04T11:55:00Z', promised_at: '2026-12-04T12:45:00Z', prep_not_before: '2026-12-04T12:30:00Z', ready_at: null } });
  const c = ticket({ id: 'review', timestamps: a.timestamps });
  assert.deepEqual(lanes([a, b, c], now).scheduled.map((t) => t.id), ['first', 'later']);
  assert.deepEqual(lanes([a, b, c], now).new.map((t) => t.id), ['review']);
  assert.deepEqual(lanes([a, b, c], new Date('2026-12-04T12:30:00Z')).cooking.map((t) => t.id), ['first']);
});

test('hand-over buttons name who gets the food', () => {
  assert.equal(actionLabel('handoff', 'delivery'), 'Hand to courier');
  assert.equal(actionLabel('handoff', 'dine_in'), 'Mark served');
  assert.equal(actionLabel('handoff', 'curbside'), 'Brought to car');
  assert.equal(actionLabel('handoff', 'takeout'), 'Hand to customer');
  assert.equal(actionLabel('start', 'pickup'), 'Start cooking');
});

test('lateness counts whole minutes past the promise, never for ready food', () => {
  const now = new Date('2026-12-04T12:20:30Z');
  assert.equal(minutesLate(ticket({}), now), 5);
  assert.equal(minutesLate(ticket({ status: 'ready' }), now), 0);
  assert.equal(minutesLate(ticket({}), new Date('2026-12-04T12:10:00Z')), 0);
  assert.equal(ticketSummary(ticket({ fulfillment_mode: 'dine_in', handoff_detail: '12' }), now), 'Order #42, Dine-in, table 12, 20 minutes ago, 5 minutes late');
  assert.equal(ticketName(ticket({ display_id: null })), '123456');
});

test('a queued tap stays until the server answers, then leaves', () => {
  const tap = { ticket_id: 'a', action: 'accept' as const, expected_version: 0, request_id: newRequestId(() => 'one') };
  assert.equal(tap.request_id, 'kds-one');
  assert.deepEqual(settle([tap], 'kds-one', false), [tap]);
  assert.deepEqual(settle([tap], 'kds-one', true), []);
});
