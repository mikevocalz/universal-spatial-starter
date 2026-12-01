'use client';
import { Platform } from 'react-native';
import NativeDateTimePicker from '@expo/ui/community/datetime-picker';
import { View, Text } from './tw';
import { allowedDay, calendarBounds, dayKey, pickerDate, pickerTime, timeKey, type CalendarDatePickerProps, type CalendarTimePickerProps } from './CalendarDatePicker.types';
export type { CalendarDatePickerProps, CalendarTimePickerProps } from './CalendarDatePicker.types';
export function CalendarDatePicker({value,onChange,label='Choose date',disabled,testID,accentColor,colorScheme,className,...bounds}:CalendarDatePickerProps){
  const {min,max}=calendarBounds(bounds);
  const date=pickerDate(value);
  if(!date||disabled)return <Text accessibilityLabel={label} accessibilityState={{disabled:true}}>{value}</Text>;
  return <View className={"w-full gap-1 "+(className??"")}><Text className="text-sm font-medium text-text">{label}</Text>
    <NativeDateTimePicker value={date} mode="date" presentation="inline" display={Platform.OS==='ios'?'inline':'default'}
      minimumDate={min?pickerDate(min):undefined} maximumDate={max?pickerDate(max):undefined}
      accentColor={accentColor} themeVariant={colorScheme} testID={testID}
      onValueChange={(_event,next)=>{const day=dayKey(next);if(day!==value&&allowedDay(day,min,max))onChange(day);}}/>
  </View>;
}
export function CalendarTimePicker({value,onChange,label,disabled,testID,accentColor,colorScheme}:CalendarTimePickerProps){
  const date=pickerTime(value);
  if(!date||disabled)return <Text accessibilityLabel={label} accessibilityState={{disabled:true}}>{value}</Text>;
  return <View className="w-full gap-1"><Text className="text-sm font-medium text-text">{label}</Text>
    <NativeDateTimePicker value={date} mode="time" presentation="inline" display={Platform.OS==='ios'?'compact':'default'}
      accentColor={accentColor} themeVariant={colorScheme} testID={testID}
      onValueChange={(_event,next)=>{const time=timeKey(next);if(time!==value&&pickerTime(time))onChange(time);}}/>
  </View>;
}
