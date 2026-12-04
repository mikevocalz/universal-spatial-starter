import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calendarBounds } from './CalendarDatePicker.types.ts';
import { calendarDateToLocalDate, calendarMonthMatrix, isCalendarDayAllowed, localCalendarDate, stepCalendarMonth } from './calendar-date.ts';

describe('calendar day model', () => {
  it('round-trips a civil day including DST transition days', () => {
    for (const day of ['2026-03-08', '2026-11-01', '2028-02-29']) {
      assert.equal(localCalendarDate(calendarDateToLocalDate(day)), day);
    }
  });
  it('rejects impossible days', () => {
    assert.throws(() => calendarDateToLocalDate('2026-02-29'), RangeError);
    assert.throws(() => calendarDateToLocalDate('2026-13-01'), RangeError);
  });
  it('keeps a stable six-week calendar with adjacent-month dates', () => {
    const weeks = calendarMonthMatrix('2026-02-14');
    assert.equal(weeks.length, 6);
    assert.ok(weeks.every(week => week.length === 7));
    assert.equal(weeks[0]![0]!.date, '2026-02-01');
    assert.equal(weeks.flat().filter(day => day.inMonth).length, 28);
    assert.equal(weeks[5]![6]!.date, '2026-03-14');
  });
  it('steps months without overflowing the selected day or year', () => {
    assert.equal(stepCalendarMonth('2026-01-31', 1), '2026-02-01');
    assert.equal(stepCalendarMonth('2026-01-31', -1), '2025-12-01');
  });
  it('honors inclusive booking date bounds', () => {
    assert.equal(isCalendarDayAllowed('2026-12-01', '2026-12-01', '2026-12-31'), true);
    assert.equal(isCalendarDayAllowed('2026-11-30', '2026-12-01', '2026-12-31'), false);
    assert.equal(isCalendarDayAllowed('2027-01-01', '2026-12-01', '2026-12-31'), false);
  });
});

it('normalizes both earlier calendar prop contracts', () => {
  assert.deepEqual(calendarBounds({min:'2026-01-01', maximumDate:'2026-03-01'}), {min:'2026-01-01',max:'2026-03-01'});
  assert.equal(calendarBounds({min:'2026-01-01',minimumDate:'2026-02-01'}).min,'2026-02-01');
  assert.equal(isCalendarDayAllowed('2026-02-30'),false);
});
