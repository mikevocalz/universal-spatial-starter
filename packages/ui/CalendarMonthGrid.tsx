'use client';
import { Platform } from 'react-native';
import { View, Text, Pressable } from './tw';
import { IconButton } from './IconButton';
import { ChevronLeft, ChevronRight } from './icons';
import { useInstanceStore, useStore } from './use-instance-store';
import { calendarDateToLocalDate, calendarMonthMatrix, calendarMonthTitle, isCalendarDayAllowed, localCalendarDate, startOfCalendarMonth, stepCalendarMonth, WEEKDAY_INITIALS } from './calendar-date';
import { calendarBounds, type CalendarDatePickerProps } from './CalendarDatePicker.types';
import { FOCUS_RING } from './control-look';

/**
 * A day cell: a 44px target on the control radius with a 1px edge on every
 * state, so selecting or reaching today never shifts the grid. Selected is
 * the accent (selection) fill; today is a `border-strong` ring.
 */
function dayCell(selected: boolean, today: boolean, enabled: boolean): { face: string; label: string } {
  const base = `min-h-11 items-center justify-center rounded-control border transition-colors duration-fast motion-reduce:transition-none ${FOCUS_RING}`;
  if (selected) return { face: `${base} border-accent bg-accent hover:bg-accent-pressed`, label: 'font-semibold text-on-accent' };
  const edge = today ? 'border-border-strong' : 'border-transparent';
  return { face: `${base} ${edge} ${enabled ? 'hover:bg-surface-sunken' : 'cursor-not-allowed opacity-40'}`, label: '' };
}

export interface CalendarMonthLocalization {
  month: (date: Date) => string;
  day: (date: Date) => string;
  previousMonth: string;
  nextMonth: string;
  weekdays: readonly [string, string, string, string, string, string, string];
  appointments: (count: number) => string;
}

/** The shared/web fallback is based on Moyo Learn's existing MiniCalendar.
 * Native iOS and Android resolve their platform forks instead.
 */
export function CalendarMonthGrid({ value, onChange, label = 'Choose date', today = localCalendarDate(new Date()), className, disabled, eventCounts, allowReselect, localization: browserLabels, ...bounds }: CalendarDatePickerProps & { eventCounts?: Readonly<Record<string, number>>; allowReselect?: boolean; localization?: CalendarMonthLocalization }) {
  // Native has always used the platform-language date surface. The web
  // app's explicit storefront language does not ship a second formatter there.
  const localization = Platform.OS === 'web' ? browserLabels : undefined;
  const { min: minimumDate, max: maximumDate } = calendarBounds(bounds);
  const store = useInstanceStore(() => ({ month: startOfCalendarMonth(value), forValue: value }));
  const navigation = useStore(store);
  const month = navigation.forValue === value ? navigation.month : startOfCalendarMonth(value);
  const go = (delta: number) => store.setState({ month: stepCalendarMonth(month, delta), forValue: value });
  const previous = stepCalendarMonth(month, -1);
  const next = stepCalendarMonth(month, 1);
  const previousEnabled = !minimumDate || previous.slice(0, 7) >= minimumDate.slice(0, 7);
  const nextEnabled = !maximumDate || next.slice(0, 7) <= maximumDate.slice(0, 7);

  const title = localization?.month(calendarDateToLocalDate(month)) ?? calendarMonthTitle(month);
  return (
    <View role="group" aria-label={label} className={'gap-2 rounded-surface border border-border bg-surface-raised p-3 ' + (className ?? '')}>
      <Text className="text-sm font-medium text-text">{label}</Text>
      <View className="flex-row items-center justify-between">
        <IconButton variant="ghost" size="sm" aria-label={localization?.previousMonth ?? 'Previous month'} icon={<ChevronLeft className="text-text-muted" />} disabled={disabled || !previousEnabled} onPress={() => go(-1)} />
        <Text aria-live="polite" className="font-display text-sm text-text">{title}</Text>
        <IconButton variant="ghost" size="sm" aria-label={localization?.nextMonth ?? 'Next month'} icon={<ChevronRight className="text-text-muted" />} disabled={disabled || !nextEnabled} onPress={() => go(1)} />
      </View>
      <View role="table" aria-label={title}>
        <View role="row" className="flex-row">
          {(localization?.weekdays ?? WEEKDAY_INITIALS).map((day, index) => <View key={index} role="columnheader" className="flex-1 items-center py-1"><Text className="text-xs text-text-muted">{day}</Text></View>)}
        </View>
        {calendarMonthMatrix(month).map((week) => (
          <View key={week[0]!.date} role="row" className="flex-row">
            {week.map(({ date, inMonth }) => {
              const selected = date === value;
              const enabled = !disabled && isCalendarDayAllowed(date, minimumDate, maximumDate);
              const cell = dayCell(selected, date === today, enabled);
              const count = eventCounts?.[date] ?? 0;
              const dateValue = calendarDateToLocalDate(date);
              const dateLabel = localization?.day(dateValue) ?? dateValue.toDateString();
              const countLabel = localization?.appointments(count) ?? (count === 1 ? '1 appointment' : `${count} appointments`);
              return (
                <View key={date} role="cell" className="flex-1">
                  <Pressable role="button" accessibilityLabel={dateLabel + (count ? `, ${countLabel}` : '')} aria-pressed={selected} accessibilityState={{ selected: Platform.OS === 'web' ? undefined : selected, disabled: !enabled }} aria-current={date === today ? 'date' : undefined} disabled={!enabled} onPress={() => { if (enabled && (allowReselect || date !== value)) onChange(date); }} className={cell.face}>
                    <Text className={'text-sm ' + (cell.label || (inMonth ? 'text-text' : 'text-text-muted'))}>{Number(date.slice(-2))}</Text>
                    {count > 0 ? <Text className={'text-xs ' + (selected ? 'text-on-accent' : 'text-text-muted')}>{count}</Text> : null}
                  </Pressable>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}
