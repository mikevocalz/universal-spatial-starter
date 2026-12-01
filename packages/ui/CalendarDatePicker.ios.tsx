'use client';
import { ExpoCalendarDatePicker } from './CalendarDatePicker.expo';
import { useSwiftUIColors } from './use-swiftui-colors.ios';
import type { CalendarDatePickerProps } from './CalendarDatePicker.types';
export type { CalendarDatePickerProps } from './CalendarDatePicker.types';
export function CalendarDatePicker(props: CalendarDatePickerProps) {
  const { colors } = useSwiftUIColors();
  return <ExpoCalendarDatePicker {...props} accentColor={props.accentColor ?? colors.tint} display="inline" />;
}
