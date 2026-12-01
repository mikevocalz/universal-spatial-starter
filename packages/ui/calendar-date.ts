// Adapted from Moyo Learn's schedule/month.ts: six stable rows, real padding dates,
// calendar-day arithmetic rather than elapsed 24-hour intervals.
import { allowedDay, dayKey, pickerDate } from './CalendarDatePicker.types.ts';
export const WEEKDAY_INITIALS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;
export const localCalendarDate = dayKey;
export function calendarDateToLocalDate(value: string): Date {
  const date = pickerDate(value);
  if (!date) throw new RangeError('Invalid calendar day: ' + value);
  return date;
}
export function startOfCalendarMonth(value: string): string {
  const date = calendarDateToLocalDate(value);
  date.setDate(1);
  return localCalendarDate(date);
}
export function stepCalendarMonth(value: string, delta: number): string {
  const date = calendarDateToLocalDate(startOfCalendarMonth(value));
  date.setMonth(date.getMonth() + delta);
  return localCalendarDate(date);
}
export function calendarMonthMatrix(value: string): { date: string; inMonth: boolean }[][] {
  const first = calendarDateToLocalDate(startOfCalendarMonth(value));
  const firstMonth = first.getMonth();
  first.setDate(1 - first.getDay());
  return Array.from({ length: 6 }, () => Array.from({ length: 7 }, () => {
    const cell = { date: localCalendarDate(first), inMonth: first.getMonth() === firstMonth };
    first.setDate(first.getDate() + 1);
    return cell;
  }));
}
export function isCalendarDayAllowed(value: string, minimum?: string, maximum?: string): boolean {
  return allowedDay(value, minimum, maximum);
}
export function calendarMonthTitle(value: string): string {
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(calendarDateToLocalDate(value));
}
