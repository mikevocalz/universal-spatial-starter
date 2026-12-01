'use client';
import { ExpoCalendarDatePicker } from './CalendarDatePicker.expo';
import type { CalendarDatePickerProps } from './CalendarDatePicker.types';
export type { CalendarDatePickerProps } from './CalendarDatePicker.types';
export function CalendarDatePicker(props: CalendarDatePickerProps) {
  return <ExpoCalendarDatePicker {...props} display="default" />;
}
