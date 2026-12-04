import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { planSeries } from './consultations.ts';
import { addCalendarDays, isTimeZone, wallClock, zonedInstants } from './zoned-time.ts';

describe('zoned wall times', () => {
  it('maps an ordinary local time to one instant', () => {
    assert.deepEqual(zonedInstants('2027-07-06', '13:30', 'America/New_York'), { kind: 'single', instant: new Date('2027-07-06T17:30:00Z') });
    assert.deepEqual(zonedInstants('2027-01-05', '13:30', 'Europe/London'), { kind: 'single', instant: new Date('2027-01-05T13:30:00Z') });
    assert.deepEqual(zonedInstants('2027-01-05', '09:00', 'Asia/Kolkata'), { kind: 'single', instant: new Date('2027-01-05T03:30:00Z') });
  });

  it('reports a spring-forward gap instead of guessing', () => {
    assert.deepEqual(zonedInstants('2027-03-14', '02:30', 'America/New_York'), { kind: 'gap' });
    assert.deepEqual(zonedInstants('2027-03-28', '01:15', 'Europe/London'), { kind: 'gap' });
    // The minutes either side of the gap exist.
    assert.equal(zonedInstants('2027-03-14', '01:59', 'America/New_York').kind, 'single');
    assert.equal(zonedInstants('2027-03-14', '03:00', 'America/New_York').kind, 'single');
  });

  it('returns both readings of a fall-back fold, an hour apart', () => {
    assert.deepEqual(zonedInstants('2027-11-07', '01:30', 'America/New_York'), {
      kind: 'fold', earlier: new Date('2027-11-07T05:30:00Z'), later: new Date('2027-11-07T06:30:00Z'),
    });
    // Southern hemisphere: Sydney falls back in April.
    const sydney = zonedInstants('2027-04-04', '02:30', 'Australia/Sydney');
    assert.equal(sydney.kind, 'fold');
  });

  it('rejects impossible dates, malformed times and unknown zones', () => {
    assert.deepEqual(zonedInstants('2027-02-29', '10:00', 'UTC'), { kind: 'invalid' });
    assert.deepEqual(zonedInstants('2027-02-28', '24:00', 'UTC'), { kind: 'invalid' });
    assert.deepEqual(zonedInstants('2027-02-28', '10:00', 'Mars/Olympus'), { kind: 'invalid' });
    assert.equal(isTimeZone('America/New_York'), true);
    assert.equal(isTimeZone('Not/AZone'), false);
  });

  it('round-trips through the wall clock and adds calendar days across month ends', () => {
    assert.deepEqual(wallClock(new Date('2027-11-07T06:30:00Z'), 'America/New_York'), { day: '2027-11-07', time: '01:30' });
    assert.equal(addCalendarDays('2027-02-27', 2), '2027-03-01');
    assert.equal(addCalendarDays('2028-02-28', 1), '2028-02-29');
  });
});

describe('weekly consultation series', () => {
  it('skips the DST gap, takes the earlier fold reading and keeps the wall time across the change', () => {
    const spring = planSeries({ firstDay: '2027-03-07', time: '02:30', timeZone: 'America/New_York', weeks: 3, weekdays: [0], minutes: 30 });
    assert.deepEqual(spring.skipped, [{ day: '2027-03-14', reason: 'gap' }]);
    assert.deepEqual(spring.starts.map(({ day, start }) => [day, start.toISOString()]), [
      ['2027-03-07', '2027-03-07T07:30:00.000Z'],
      ['2027-03-21', '2027-03-21T06:30:00.000Z'],
    ]);
    const fall = planSeries({ firstDay: '2027-10-31', time: '01:30', timeZone: 'America/New_York', weeks: 2, weekdays: [0], minutes: 60 });
    assert.deepEqual(fall.starts.map(({ start, end, fold }) => [start.toISOString(), end.toISOString(), fold]), [
      ['2027-10-31T05:30:00.000Z', '2027-10-31T06:30:00.000Z', false],
      ['2027-11-07T05:30:00.000Z', '2027-11-07T06:30:00.000Z', true],
    ]);
  });

  it('offers several weekdays in calendar order', () => {
    const plan = planSeries({ firstDay: '2027-06-07', time: '09:00', timeZone: 'Europe/Paris', weeks: 1, weekdays: [1, 3, 5], minutes: 45 });
    assert.deepEqual(plan.starts.map(({ day }) => day), ['2027-06-07', '2027-06-09', '2027-06-11']);
    assert.equal(plan.starts[0]!.start.toISOString(), '2027-06-07T07:00:00.000Z');
  });
});
