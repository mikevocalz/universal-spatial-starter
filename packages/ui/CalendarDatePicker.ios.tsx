'use client';
import { ExpoCalendarDatePicker, ExpoCalendarTimePicker } from './CalendarDatePicker.expo';
import { useSwiftUIColors } from './use-swiftui-colors.ios';
import type { CalendarDatePickerProps, CalendarTimePickerProps } from './CalendarDatePicker.types';
export type { CalendarDatePickerProps, CalendarTimePickerProps } from './CalendarDatePicker.types';

export function CalendarDatePicker(props: CalendarDatePickerProps) {
  const { colors } = useSwiftUIColors();
  return <ExpoCalendarDatePicker {...props} accentColor={props.accentColor ?? colors.tint} display="inline" />;
}

export function CalendarTimePicker(props: CalendarTimePickerProps) {
  const { colors } = useSwiftUIColors();
  return <ExpoCalendarTimePicker {...props} accentColor={props.accentColor ?? colors.tint} display="compact" />;
}
