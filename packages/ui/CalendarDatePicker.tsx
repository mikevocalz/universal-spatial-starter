'use client';
import { allowedDay, pickerTime, type CalendarDatePickerProps, type CalendarTimePickerProps } from './CalendarDatePicker.types';
export type { CalendarDatePickerProps, CalendarTimePickerProps } from './CalendarDatePicker.types';
const fieldStyle={display:'grid',gap:4,fontSize:13,fontWeight:500} as const;
const inputStyle={minHeight:44,padding:'0 12px',border:'1px solid var(--color-border, var(--theme-elevation-200, #888))',borderRadius:6,background:'transparent',color:'inherit',font:'inherit',width:'100%',boxSizing:'border-box'} as const;
export function CalendarDatePicker({value,onChange,label,min,max,disabled,testID}:CalendarDatePickerProps){
  return <label style={fieldStyle}>{label}<input type="date" value={value} min={min} max={max} disabled={disabled} data-testid={testID} style={inputStyle}
    onChange={e=>{const day=e.currentTarget.value;if(day!==value&&allowedDay(day,min,max))onChange(day);}}/></label>;
}
export function CalendarTimePicker({value,onChange,label,disabled,testID}:CalendarTimePickerProps){
  return <label style={fieldStyle}>{label}<input type="time" value={value} disabled={disabled} data-testid={testID} style={inputStyle}
    onChange={e=>{const next=e.currentTarget.value;if(next!==value&&pickerTime(next))onChange(next);}}/></label>;
}
