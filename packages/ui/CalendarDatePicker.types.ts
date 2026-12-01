/** Civil-day contract owned by the starter's @acme/ui workspace. Booking instants are adapter-owned. */
export interface CalendarDatePickerProps {
  value: string; onChange: (day: string) => void; label?: string;
  minimumDate?: string; maximumDate?: string;
  /** Backward-compatible bounds for PR #94 consumers. */
  min?: string; max?: string;
  today?: string; className?: string;
  disabled?:boolean; testID?:string; accentColor?:string; colorScheme?:'light'|'dark';
}
export interface CalendarTimePickerProps {
  value:string; onChange:(time:string)=>void; label:string; disabled?:boolean; testID?:string;
  accentColor?:string; colorScheme?:'light'|'dark';
}
/** Canonical bound names win if both spellings are supplied. */
export function calendarBounds(props: Pick<CalendarDatePickerProps, 'min' | 'max' | 'minimumDate' | 'maximumDate'>) {
  return { min: props.minimumDate ?? props.min, max: props.maximumDate ?? props.max };
}
export function dayKey(date:Date):string{
  return [String(date.getFullYear()).padStart(4,'0'),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
export function pickerDate(day:string):Date|undefined{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return undefined;
  const [y,m,d]=day.split('-').map(Number);const date=new Date(0);
  date.setFullYear(y!,m!-1,d!);date.setHours(12,0,0,0);
  return dayKey(date)===day?date:undefined;
}
export function allowedDay(day:string,min?:string,max?:string):boolean{
  return !!pickerDate(day)&&(!min||day>=min)&&(!max||day<=max);
}
export function timeKey(date:Date):string{
  return [date.getHours(),date.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
}
export function pickerTime(time:string):Date|undefined{
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return undefined;
  const [h,m]=time.split(':').map(Number);return new Date(2000,0,1,h!,m!,0,0);
}
export function localAppointmentStart(day:string,time:string):Date|undefined{
  const date=pickerDate(day),clock=pickerTime(time);
  if(!date||!clock)return undefined;
  date.setHours(clock.getHours(),clock.getMinutes(),0,0);
  return dayKey(date)===day&&timeKey(date)===time?date:undefined;
}
