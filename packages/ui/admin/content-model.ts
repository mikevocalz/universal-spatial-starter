import { allowedDay } from '../CalendarDatePicker.types.ts';

export type DateRange = Readonly<{ start: string; end: string }>;
export function validDateRange(range: DateRange, minimum?: string, maximum?: string): boolean {
  return allowedDay(range.start, minimum, maximum) && allowedDay(range.end, minimum, maximum) && range.start <= range.end;
}

export function validTimezone(zone: string): boolean {
  if (!zone || /^[+-]/.test(zone)) return false;
  try { new Intl.DateTimeFormat('en', { timeZone: zone }); return true; }
  catch { return false; }
}

export function jsonError(value: string): string | null {
  try { JSON.parse(value); return null; }
  catch (error) { return error instanceof Error ? error.message : 'Invalid JSON'; }
}

export type DiffLine = { kind: 'same' | 'add' | 'remove'; text: string };
/** Bounded line diff; never allocate an unbounded edit matrix. */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split('\n'), b = after.split('\n');
  if (a.length * b.length > 250_000) throw new RangeError('Document too large for inline comparison');
  const width = b.length + 1;
  const dp = new Uint32Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) {
    dp[i * width + j] = a[i] === b[j] ? 1 + dp[(i + 1) * width + j + 1]! : Math.max(dp[(i + 1) * width + j]!, dp[i * width + j + 1]!);
  }
  const result: DiffLine[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { result.push({ kind: 'same', text: a[i++]! }); j++; }
    else if (j >= b.length || (i < a.length && dp[(i + 1) * width + j]! >= dp[i * width + j + 1]!)) result.push({ kind: 'remove', text: a[i++]! });
    else result.push({ kind: 'add', text: b[j++]! });
  }
  return result;
}
