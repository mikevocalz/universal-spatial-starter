'use client';
import NativeDateTimePicker from '@expo/ui/community/datetime-picker';
import { View, Text } from './tw';
import { allowedDay, calendarBounds, dayKey, pickerDate, pickerTime, timeKey, type CalendarDatePickerProps, type CalendarTimePickerProps } from './CalendarDatePicker.types';

type NativeDisplay = 'default' | 'inline' | 'compact';

/** Shared Expo UI implementation mounted by the native platform entry points. */
export function ExpoCalendarDatePicker({ value, onChange, label = 'Choose date', disabled, testID, accentColor, colorScheme, className, display, ...bounds }: CalendarDatePickerProps & { display: NativeDisplay }) {
  const { min, max } = calendarBounds(bounds);
  const date = pickerDate(value);
  if (!date) return <Text accessibilityLabel={label}>{value}</Text>;
  return (
    <View className={'w-full gap-1 ' + (className ?? '')}>
      <Text className="text-sm font-medium text-text">{label}</Text>
      <NativeDateTimePicker
        value={date}
        mode="date"
        presentation="inline"
        display={display}
        minimumDate={min ? pickerDate(min) : undefined}
        maximumDate={max ? pickerDate(max) : undefined}
        accentColor={accentColor}
        themeVariant={colorScheme}
        disabled={disabled}
        testID={testID}
        style={{ width: '100%' }}
        onValueChange={(_event, next) => {
          const day = dayKey(next);
          if (day !== value && allowedDay(day, min, max)) onChange(day);
        }}
      />
    </View>
  );
}

export function ExpoCalendarTimePicker({ value, onChange, label, disabled, testID, accentColor, colorScheme, display }: CalendarTimePickerProps & { display: NativeDisplay }) {
  const date = pickerTime(value);
  if (!date) return <Text accessibilityLabel={label}>{value}</Text>;
  return (
    <View className="w-full gap-1">
      <Text className="text-sm font-medium text-text">{label}</Text>
      <NativeDateTimePicker
        value={date}
        mode="time"
        presentation="inline"
        display={display}
        accentColor={accentColor}
        themeVariant={colorScheme}
        disabled={disabled}
        testID={testID}
        onValueChange={(_event, next) => {
          const time = timeKey(next);
          if (time !== value && pickerTime(time)) onChange(time);
        }}
      />
    </View>
  );
}
