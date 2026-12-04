'use client';
import { ExpoCalendarDatePicker, ExpoCalendarTimePicker } from './CalendarDatePicker.expo';
import type { CalendarDatePickerProps, CalendarTimePickerProps } from './CalendarDatePicker.types';
export type { CalendarDatePickerProps, CalendarTimePickerProps } from './CalendarDatePicker.types';

export function CalendarDatePicker(props: CalendarDatePickerProps) {
  return <ExpoCalendarDatePicker {...props} display="default" />;
}

export function CalendarTimePicker(props: CalendarTimePickerProps) {
  return <ExpoCalendarTimePicker {...props} display="default" />;
}
