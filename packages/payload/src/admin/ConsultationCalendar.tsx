'use client';
import { useAuth,useConfig } from '@payloadcms/ui';
import { useCallback,useEffect,useState } from 'react';
import { AdminSchedule } from '@acme/ui/admin/schedule';
import type { CalendarEntry } from '@acme/ui/admin/schedule';
import { dayKey,pickerDate } from '@acme/ui/calendar-date';
import { calendarMoveRange } from '../inbox/zoned-time.ts';
import { readRole,readUserId,userHasRole } from '../access/roles.ts';
import { ADVISOR_ROLES,MAX_SLOT_MINUTES,MIN_SLOT_MINUTES } from '../inbox/limits.ts';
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
  const {user}=useAuth();
  const viewerId=readUserId(user);
  const canMoveAll=viewerId!==undefined&&readRole(user)==='admin';
  const canMoveOwn=viewerId!==undefined&&userHasRole(user,ADVISOR_ROLES);
  const timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [day,setDay]=useState(()=>dayKey(new Date()));
  const [revision,refresh]=useState(0);
  const [data,setData]=useState<{day:string;revision:number;entries:CalendarEntry[];truncated:boolean}>();
  const [error,setError]=useState<{day:string;revision:number;message:string}>();
  useEffect(()=>{
    const start=pickerDate(day);
    if(!start)return;
    start.setHours(0,0,0,0);const end=new Date(start);end.setDate(end.getDate()+1);
    const showOffset=start.getTimezoneOffset()!==end.getTimezoneOffset();
    const formatter=showOffset?new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'shortOffset'}):undefined;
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
          const startMinute=from<=start?0:minute(from),wallEnd=to>=end?1440:minute(to);
          const durationMinutes=(to.getTime()-from.getTime())/60_000;
          // A booking can end earlier on the wall clock when it spans a fold.
          // Its label shows the real offsets; the block still needs a visible lane.
          const endMinute=wallEnd>startMinute?wallEnd:Math.min(1440,startMinute+Math.ceil(durationMinutes));
          if(endMinute<=startMinute)return [];
          const timeLabel=formatter?`${formatter.format(from<start?start:from)}–${formatter.format(to>end?end:to)}`:undefined;
          // Whole slots that have not started can move; the server decides who may.
          const canMove=canMoveAll||(canMoveOwn&&id===String(viewerId));
          const movable=canMove&&typeof slot.revision==='number'&&Number.isInteger(durationMinutes)&&from>=start&&from.getTime()>Date.now();
          return [{id:String(slot.id),resourceId:id,resourceLabel:staff?.name??'Advisor '+id,title:slot.status==='open'?'Available consultation':'Booked consultation',status:slot.status,startMinute,endMinute,timeLabel,durationMinutes,
            href:config.routes.admin+'/collections/consultation-slots/'+encodeURIComponent(String(slot.id)),
            ...(movable?{revision:slot.revision}:{})}];
        });
        setData({day,revision,entries,truncated:result.hasNextPage||entries.length!==result.docs.length});setError(undefined);
      }).catch(cause=>{if(!controller.signal.aborted)setError({day,revision,message:cause instanceof Error?cause.message:'Consultations could not be loaded.'});});
    return ()=>controller.abort();
  },[day,revision,config.routes.admin,config.routes.api,config.serverURL,timeZone,viewerId,canMoveAll,canMoveOwn]);
  const api=(config.serverURL??'')+config.routes.api;
  // Both controls use the same revision-checked scheduling endpoint.
  const submitMove=useCallback(async(entry:CalendarEntry,destination:string,startMinute:number,duration:number,allowOvernight:boolean)=>{
    if (!Number.isInteger(duration)||duration<MIN_SLOT_MINUTES||duration>MAX_SLOT_MINUTES) return 'A consultation lasts '+MIN_SLOT_MINUTES+' to '+MAX_SLOT_MINUTES+' minutes.';
    const range=calendarMoveRange(destination,clock(startMinute),timeZone,duration,allowOvernight);
    if(range.kind==='gap')return 'That time does not exist on this day because the clocks change. Choose another time.';
    if(range.kind==='fold')return 'That time happens twice on this day because the clocks change. Choose another time.';
    if(range.kind==='overrun')return 'Choose a start time that ends on this calendar day.';
    if(range.kind!=='single')return 'Choose a valid consultation time.';
    if(range.start.getTime()<=Date.now())return 'Choose a time in the future.';
    try{
      const res=await fetch(api+'/consultation-slots/'+encodeURIComponent(entry.id)+'/move',{method:'POST',credentials:'include',headers:{'content-type':'application/json'},
        body:JSON.stringify({startsAt:range.start.toISOString(),endsAt:range.end.toISOString(),expectedRevision:entry.revision})});
      if (!res.ok) return await problem(res);
      if (allowOvernight) setDay(destination);
      return undefined;
    }finally{refresh(n=>n+1);}
  },[api,timeZone]);
  const onMove=useCallback((entry:CalendarEntry,startMinute:number)=>
    submitMove(entry,day,startMinute,entry.durationMinutes??0,false),[submitMove,day]);
  const current=data?.day===day&&data.revision===revision?data:undefined;
  // While the same day reloads (after a move), keep its last entries on screen
  // so keyboard focus in the appointment list is not lost.
  const shown=current??(data?.day===day?data:undefined);
  const failure=error?.day===day&&error.revision===revision?error.message:undefined;
  return <AdminSchedule day={day} onDayChange={setDay} title="Consultation calendar" description={'Consultations visible to your account · '+timeZone}
    entries={shown?.entries??[]} truncated={shown?.truncated} error={failure} loading={!current&&!failure} onRefresh={()=>refresh(n=>n+1)}
    onMove={canMoveAll||canMoveOwn?onMove:undefined}
    reschedule={canMoveAll||canMoveOwn?{minDuration:MIN_SLOT_MINUTES,maxDuration:MAX_SLOT_MINUTES,
      submit:(entry,destination,startMinute,duration)=>submitMove(entry,destination,startMinute,duration,true)}:undefined}/>;
}
