import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarMoveRange } from './zoned-time.ts';

const ny = 'America/New_York';

test('preserves the elapsed consultation length across daylight-saving time changes', () => {
  assert.deepEqual(calendarMoveRange('2026-03-08', '01:45', ny, 30), {
    kind: 'single', start: new Date('2026-03-08T06:45:00Z'), end: new Date('2026-03-08T07:15:00Z'),
  });
  assert.deepEqual(calendarMoveRange('2026-03-08', '04:00', ny, 30), {
    kind: 'single', start: new Date('2026-03-08T08:00:00Z'), end: new Date('2026-03-08T08:30:00Z'),
  });
});

test('refuses to silently match a nonexistent or repeated local start time', () => {
  assert.equal(calendarMoveRange('2026-03-08', '02:30', ny, 30).kind, 'gap');
  assert.equal(calendarMoveRange('2026-11-01', '01:30', ny, 30).kind, 'fold');
});

test('allows an end at local midnight but not a move into the next calendar day', () => {
  assert.equal(calendarMoveRange('2026-11-01', '23:30', ny, 30).kind, 'single');
  assert.equal(calendarMoveRange('2026-11-01', '23:30', ny, 45).kind, 'overrun');
  assert.equal(calendarMoveRange('2026-11-01', '23:30', ny, 0).kind, 'invalid');
});

test('an explicit reschedule accepts a different date, elapsed duration, and overnight end', () => {
  assert.deepEqual(calendarMoveRange('2026-11-02', '23:30', ny, 45, true), {
    kind: 'single', start: new Date('2026-11-03T04:30:00Z'), end: new Date('2026-11-03T05:15:00Z'),
  });
  assert.equal(calendarMoveRange('2026-03-08', '02:30', ny, 45, true).kind, 'gap');
  assert.equal(calendarMoveRange('2026-11-01', '01:30', ny, 45, true).kind, 'fold');
  assert.equal(calendarMoveRange('2026-02-30', '10:00', ny, 45, true).kind, 'invalid');
  assert.equal(calendarMoveRange('2026-11-02', '10:00', ny, 30.5, true).kind, 'invalid');
});
