'use client';
import { useConfig } from '@payloadcms/ui';
import { useCallback,useEffect,useState } from 'react';
import { AdminSchedule } from '@acme/ui/admin/schedule';
import type { CalendarEntry } from '@acme/ui/admin/schedule';
import { dayKey,localAppointmentStart,pickerDate } from '@acme/ui/calendar-date';
type SlotDoc={id:string|number;startsAt:string;endsAt:string;status:string;revision?:number;staff:string|number|{id:string|number;name?:string}};
function minute(date:Date){return date.getHours()*60+date.getMinutes();}
function clock(minutes:number){return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');}
/** Payload's `{ errors: [{ message }] }`, or a fallback. */
async function problem(res:Response){
  const body=await res.json().catch(()=>undefined) as {errors?:{message?:string}[]}|undefined;
  return body?.errors?.[0]?.message??'The move was not saved ('+res.status+').';
}
export function ConsultationCalendar(){
  const {config}=useConfig();
  const [day,setDay]=useState(()=>dayKey(new Date()));
  const [revision,refresh]=useState(0);
  const [data,setData]=useState<{day:string;revision:number;entries:CalendarEntry[];truncated:boolean}>();
  const [error,setError]=useState<{day:string;revision:number;message:string}>();
  useEffect(()=>{
    const start=pickerDate(day);
    if(!start)return;
    start.setHours(0,0,0,0);const end=new Date(start);end.setDate(end.getDate()+1);
    const query=new URLSearchParams({'where[and][0][startsAt][less_than]':end.toISOString(),'where[and][1][endsAt][greater_than]':start.toISOString(),'where[and][2][status][not_equals]':'cancelled',limit:'200',sort:'startsAt',depth:'1'});
    const controller=new AbortController();
    fetch((config.serverURL??'')+config.routes.api+'/consultation-slots?'+query,{credentials:'include',signal:controller.signal})
      .then(async res=>{if(!res.ok)throw Error('Consultations could not be loaded ('+res.status+').');return await res.json() as {docs:SlotDoc[];hasNextPage:boolean}})
      .then(result=>{
        if(controller.signal.aborted)return;
        const entries=result.docs.flatMap(slot=>{
          const from=new Date(slot.startsAt),to=new Date(slot.endsAt);
          if(!Number.isFinite(from.getTime())||!Number.isFinite(to.getTime())||to<=from)return [];
          const staff=typeof slot.staff==='object'&&slot.staff?slot.staff:undefined;
          const id=String(staff?.id??slot.staff);
          const startMinute=from<=start?0:minute(from),endMinute=to>=end?1440:minute(to);
          if(endMinute<=startMinute)return [];
          // Whole slots that have not started can move; the server decides who may.
          const movable=typeof slot.revision==='number'&&from>start&&to<=end&&from.getTime()>Date.now();
          return [{id:String(slot.id),resourceId:id,resourceLabel:staff?.name??'Advisor '+id,title:slot.status==='open'?'Available consultation':'Booked consultation',status:slot.status,startMinute,endMinute,
            href:config.routes.admin+'/collections/consultation-slots/'+encodeURIComponent(String(slot.id)),
            ...(movable?{revision:slot.revision}:{})}];
        });
        setData({day,revision,entries,truncated:result.hasNextPage||entries.length!==result.docs.length});setError(undefined);
      }).catch(cause=>{if(!controller.signal.aborted)setError({day,revision,message:cause instanceof Error?cause.message:'Consultations could not be loaded.'});});
    return ()=>controller.abort();
  },[day,revision,config.routes.admin,config.routes.api,config.serverURL]);
  const api=(config.serverURL??'')+config.routes.api;
  // A drag or the keyboard form: the new start is this day's wall clock in the
  // browser's zone. The length stays the same; the server checks overlaps and
  // the revision, and a 409 leaves the slot where it was.
  const onMove=useCallback(async(entry:CalendarEntry,startMinute:number)=>{
    const from=localAppointmentStart(day,clock(startMinute));
    if(!from)return 'That time does not exist on this day because the clocks change. Choose another time.';
    const to=new Date(from.getTime()+(entry.endMinute-entry.startMinute)*60_000);
    try{
      const res=await fetch(api+'/consultation-slots/'+encodeURIComponent(entry.id)+'/move',{method:'POST',credentials:'include',headers:{'content-type':'application/json'},
        body:JSON.stringify({startsAt:from.toISOString(),endsAt:to.toISOString(),expectedRevision:entry.revision})});
      return res.ok?undefined:await problem(res);
    }finally{refresh(n=>n+1);}
  },[api,day]);
  const current=data?.day===day&&data.revision===revision?data:undefined;
  // While the same day reloads (after a move), keep its last entries on screen
  // so keyboard focus in the appointment list is not lost.
  const shown=current??(data?.day===day?data:undefined);
  const failure=error?.day===day&&error.revision===revision?error.message:undefined;
  return <AdminSchedule day={day} onDayChange={setDay} title="Consultation calendar" description={'Consultations visible to your account · '+Intl.DateTimeFormat().resolvedOptions().timeZone}
    entries={shown?.entries??[]} truncated={shown?.truncated} error={failure} loading={!current&&!failure} onRefresh={()=>refresh(n=>n+1)} onMove={onMove}/>;
}
