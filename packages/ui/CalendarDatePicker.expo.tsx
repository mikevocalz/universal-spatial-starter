'use client';
import DateTimePicker from '@expo/ui/community/datetime-picker';
import { View, Text } from './tw';
import { calendarDateToLocalDate, isCalendarDayAllowed, localCalendarDate } from './calendar-date';
import type { CalendarDatePickerProps } from './CalendarDatePicker.types';

/** Mounted only by the iOS/Android platform entry points. Android uses Material
 * 3's inline calendar; iOS uses the SwiftUI graphical date picker.
 */
export function ExpoCalendarDatePicker({ value, onChange, label = 'Choose date', minimumDate, maximumDate, className, accentColor, display }: CalendarDatePickerProps & { display: 'inline' | 'default' }) {
  return (
    <View className={'gap-2 ' + (className ?? '')}>
      <Text className="text-sm font-medium text-text">{label}</Text>
      <DateTimePicker
        value={calendarDateToLocalDate(value)}
        mode="date"
        display={display}
        presentation="inline"
        minimumDate={minimumDate ? calendarDateToLocalDate(minimumDate) : undefined}
        maximumDate={maximumDate ? calendarDateToLocalDate(maximumDate) : undefined}
        accentColor={accentColor}
        style={{ width: '100%' }}
        onValueChange={(_, date) => {
          const next = localCalendarDate(date);
          if (next !== value && isCalendarDayAllowed(next, minimumDate, maximumDate)) onChange(next);
        }}
      />
    </View>
  );
}
