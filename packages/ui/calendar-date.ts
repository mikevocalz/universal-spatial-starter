// Adapted from Moyo Learn's schedule/month.ts: six stable rows, real padding dates,
// calendar-day arithmetic rather than elapsed 24-hour intervals.
export const WEEKDAY_INITIALS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;
const pad = (value: number) => String(value).padStart(2, '0');
export function localCalendarDate(date: Date): string {
  return String(date.getFullYear()).padStart(4, '0') + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}
export function calendarDateToLocalDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError('Expected YYYY-MM-DD');
  const [year, month, day] = value.split('-').map(Number);
  const result = new Date(2000, 0, 1, 12);
  result.setFullYear(year!, month! - 1, day!);
  if (localCalendarDate(result) !== value) throw new RangeError('Invalid calendar day: ' + value);
  return result;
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
  return (!minimum || value >= minimum) && (!maximum || value <= maximum);
}
export function calendarMonthTitle(value: string): string {
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(calendarDateToLocalDate(value));
}
