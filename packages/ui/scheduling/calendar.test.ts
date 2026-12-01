import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allowedDay,dayKey,pickerDate,pickerTime,localAppointmentStart } from '../CalendarDatePicker.types.ts';
import { layoutEntries,type CalendarEntry } from './layout.ts';
test('civil dates and invalid times',()=>{assert.equal(dayKey(pickerDate('2028-02-29')!),'2028-02-29');assert.equal(allowedDay('2026-02-29'),false);assert.equal(pickerTime('24:00'),undefined);assert.equal(localAppointmentStart('2026-02-30','09:00'),undefined);});
test('overlap lanes and adjacent appointment cluster reset',()=>{const e=(id:string,startMinute:number,endMinute:number):CalendarEntry=>({id,resourceId:'staff',resourceLabel:'Staff',title:id,status:'booked',startMinute,endMinute});const result=layoutEntries([e('a',540,600),e('b',555,585),e('c',600,630)]);assert.deepEqual(result.map(r=>[r.id,r.lane,r.laneCount]),[['a',0,2],['b',1,2],['c',0,1]]);});
