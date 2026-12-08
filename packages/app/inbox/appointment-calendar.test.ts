import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appointmentCounts, appointmentsOnDay, consultationJoinState, replaceConsultation } from './appointment-calendar.ts';

test('a confirmed move replaces the source exactly once and keeps the calendar in order', () => {
  const source = { id: 'old', startsAt: '2026-12-08T20:00:00Z' };
  const other = { id: 'unrelated', startsAt: '2026-12-09T21:00:00Z' };
  const saved = { id: 'new', startsAt: '2026-12-10T20:00:00Z' };
  assert.deepEqual(replaceConsultation([source, other], saved, source.id), [other, saved]);
  assert.deepEqual(replaceConsultation([source, other, saved], saved, source.id), [other, saved]);
});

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

test('only server-authorized bookings can expose an actionable Join', () => {
  const slot = { status: 'booked' as const, canJoin: false, startsAt: '2026-12-08T20:00:00Z', endsAt: '2026-12-08T20:30:00Z' };
  assert.deepEqual(consultationJoinState(slot, Date.parse('2026-12-08T19:49:59Z')), {
    kind: 'early', opensAt: '2026-12-08T19:50:00.000Z',
  });
  assert.deepEqual(consultationJoinState(slot, Date.parse('2026-12-08T19:50:00Z')), { kind: 'hidden' });
  assert.deepEqual(consultationJoinState({ ...slot, canJoin: true }, Date.parse('2026-12-08T19:50:00Z')), { kind: 'ready' });
  assert.deepEqual(consultationJoinState(slot, Date.parse(slot.endsAt)), { kind: 'hidden' });
  assert.deepEqual(consultationJoinState({ ...slot, status: 'cancelled', canJoin: true }, Date.parse(slot.startsAt)), { kind: 'hidden' });
  assert.deepEqual(consultationJoinState({ ...slot, startsAt: '' }, Date.parse('2026-12-08T19:00:00Z')), { kind: 'hidden' });
});
