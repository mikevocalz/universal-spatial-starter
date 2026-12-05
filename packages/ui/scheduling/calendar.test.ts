import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allowedDay,dayKey,pickerDate,pickerTime,localAppointmentStart } from '../CalendarDatePicker.types.ts';
import { dropMinute,layoutEntries,parseWallTime,type CalendarEntry } from './layout.ts';
test('civil dates and invalid times',()=>{assert.equal(dayKey(pickerDate('2028-02-29')!),'2028-02-29');assert.equal(allowedDay('2026-02-29'),false);assert.equal(pickerTime('24:00'),undefined);assert.equal(localAppointmentStart('2026-02-30','09:00'),undefined);});
test('overlap lanes and adjacent appointment cluster reset',()=>{const e=(id:string,startMinute:number,endMinute:number):CalendarEntry=>({id,resourceId:'staff',resourceLabel:'Staff',title:id,status:'booked',startMinute,endMinute});const result=layoutEntries([e('a',540,600),e('b',555,585),e('c',600,630)]);assert.deepEqual(result.map(r=>[r.id,r.lane,r.laneCount]),[['a',0,2],['b',1,2],['c',0,1]]);});
test('drag drop minutes snap to the step and keep the appointment inside the day',()=>{
  // 63px below an 08:00 lane at 1.05px/minute is 08:60 -> 09:00.
  assert.equal(dropMinute(63,1.05,8,15,30),540);
  assert.equal(dropMinute(70,1.05,8,15,30),540);
  assert.equal(dropMinute(80,1.05,8,15,30),555);
  assert.equal(dropMinute(-500,1.05,8,15,30),0);
  assert.equal(dropMinute(99999,1.05,8,15,45),1395);
});
test('keyboard move times parse only valid 24-hour values',()=>{
  assert.equal(parseWallTime('00:00'),0);assert.equal(parseWallTime('23:45'),1425);
  assert.equal(parseWallTime('24:00'),undefined);assert.equal(parseWallTime('9:00'),undefined);assert.equal(parseWallTime(''),undefined);
});

test('keyboard and pointer moves respect the host interval up to the last available slot', () => {
  assert.equal(parseWallTime('09:07', 15), undefined);
  assert.equal(parseWallTime('09:15', 15), 555);
  assert.equal(parseWallTime('09:05', 5), 545);
  assert.equal(dropMinute(99999, 1.05, 8, 15, 43), 1395);
});
