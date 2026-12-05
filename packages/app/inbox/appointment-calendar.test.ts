import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appointmentCounts, appointmentsOnDay } from './appointment-calendar.ts';

const booked = { status: 'booked' as const, startsAt: new Date(2026,11,4,23,30).toISOString(), endsAt: new Date(2026,11,5,0,30).toISOString() };
test('one appointment projects onto each intersected civil day', () => {
  assert.deepEqual(appointmentCounts([booked]), {'2026-12-04':1, '2026-12-05':1});
  assert.deepEqual(appointmentsOnDay([booked], '2026-12-05'), [booked]);
  assert.deepEqual(appointmentsOnDay([booked], '2026-12-06'), []);
});
test('open/cancelled slots are not appointments, midnight end excludes next day', () => {
  const endAtMidnight = {...booked, endsAt: new Date(2026,11,5,0,0).toISOString()};
  assert.deepEqual(appointmentCounts([endAtMidnight, {...booked,status:'cancelled'}, {...booked,status:'open'}]), {'2026-12-04':1});
  assert.deepEqual(appointmentsOnDay([endAtMidnight], '2026-12-05'), []);
  assert.deepEqual(appointmentsOnDay([booked], '2026-02-30'), []);
});
