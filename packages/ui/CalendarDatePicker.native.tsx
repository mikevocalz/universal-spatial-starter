'use client';
import { Platform } from 'react-native';
import { ExpoCalendarDatePicker, ExpoCalendarTimePicker } from './CalendarDatePicker.expo';
import type { CalendarDatePickerProps, CalendarTimePickerProps } from './CalendarDatePicker.types';
export type { CalendarDatePickerProps, CalendarTimePickerProps } from './CalendarDatePicker.types';

/** Fallback for additional native platforms; iOS and Android resolve their platform entry points first. */
export function CalendarDatePicker(props: CalendarDatePickerProps) {
  return <ExpoCalendarDatePicker {...props} display={Platform.OS === 'ios' ? 'inline' : 'default'} />;
}

export function CalendarTimePicker(props: CalendarTimePickerProps) {
  return <ExpoCalendarTimePicker {...props} display={Platform.OS === 'ios' ? 'compact' : 'default'} />;
}
