'use client';
import { Input, Label, Text } from './html/host.web';
import { allowedDay, pickerTime, type CalendarDatePickerProps, type CalendarTimePickerProps } from './CalendarDatePicker.types';
export type { CalendarDatePickerProps, CalendarTimePickerProps } from './CalendarDatePicker.types';

export function CalendarDatePicker({ value, onChange, label, min, max, disabled, testID }: CalendarDatePickerProps) {
  return (
    <Label className="acme-admin acme-calendar-field">
      <Text className="acme-title">{label}</Text>
      <Input className="acme-control" type="date" value={value} min={min} max={max} disabled={disabled} data-testid={testID}
        onChange={(event) => {
          const day = event.currentTarget.value;
          if (day !== value && allowedDay(day, min, max)) onChange(day);
        }}
      />
    </Label>
  );
}

export function CalendarTimePicker({ value, onChange, label, disabled, testID }: CalendarTimePickerProps) {
  return (
    <Label className="acme-admin acme-calendar-field">
      <Text className="acme-title">{label}</Text>
      <Input className="acme-control" type="time" value={value} disabled={disabled} data-testid={testID}
        onChange={(event) => {
          const next = event.currentTarget.value;
          if (next !== value && pickerTime(next)) onChange(next);
        }}
      />
    </Label>
  );
}
