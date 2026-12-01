'use client';
import { useConfig } from '@payloadcms/ui';
import { useEffect,useState } from 'react';
import { AdminSchedule } from '../../../ui/scheduling/AdminSchedule';
import type { CalendarEntry } from '../../../ui/scheduling/layout';
import { dayKey,pickerDate } from '../../../ui/CalendarDatePicker.types';
type SlotDoc={id:string|number;startsAt:string;endsAt:string;status:string;staff:string|number|{id:string|number;name?:string}};
function minute(date:Date){return date.getHours()*60+date.getMinutes();}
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
          return [{id:String(slot.id),resourceId:id,resourceLabel:staff?.name??'Advisor '+id,title:slot.status==='open'?'Available consultation':'Booked consultation',status:slot.status,startMinute,endMinute,
            href:config.routes.admin+'/collections/consultation-slots/'+encodeURIComponent(String(slot.id))}];
        });
        setData({day,revision,entries,truncated:result.hasNextPage||entries.length!==result.docs.length});setError(undefined);
      }).catch(cause=>{if(!controller.signal.aborted)setError({day,revision,message:cause instanceof Error?cause.message:'Consultations could not be loaded.'});});
    return ()=>controller.abort();
  },[day,revision,config.routes.admin,config.routes.api,config.serverURL]);
  const current=data?.day===day&&data.revision===revision?data:undefined;
  const failure=error?.day===day&&error.revision===revision?error.message:undefined;
  return <AdminSchedule day={day} onDayChange={setDay} title="Consultation calendar" description={'Consultations visible to your account · '+Intl.DateTimeFormat().resolvedOptions().timeZone}
    entries={current?.entries??[]} truncated={current?.truncated} error={failure} loading={!current&&!failure} onRefresh={()=>refresh(n=>n+1)}/>;
}
