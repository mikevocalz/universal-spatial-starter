'use client';
import { CalendarDatePicker } from '../CalendarDatePicker';
import { layoutEntries, wallTime, type CalendarEntry } from './layout';
export type { CalendarEntry } from './layout';
export interface AdminScheduleProps {
  day:string; onDayChange:(day:string)=>void; title:string; entries:readonly CalendarEntry[];
  loading?:boolean; error?:string; truncated?:boolean; onRefresh:()=>void; description:string;
}
/** Resource-major calendar adapted from Moyo ScheduleGrid. Browser-only and independent of Expo/native/Skia. */
export function AdminSchedule({day,onDayChange,title,entries,loading,error,truncated,onRefresh,description}:AdminScheduleProps){
  const columns=Array.from(new Map(entries.map(e=>[e.resourceId,{id:e.resourceId,label:e.resourceLabel,timeZone:e.timeZone}])).values());
  const startHour=Math.min(8,...entries.map(e=>Math.floor(e.startMinute/60)));
  const endHour=Math.max(20,...entries.map(e=>Math.ceil(e.endMinute/60)));
  const scale=1.05,height=(endHour-startHour)*60*scale;
  const line='1px solid var(--color-border, var(--theme-elevation-200, #aaa))';
  return <section aria-label={title} aria-busy={loading} style={{display:'grid',gap:12,padding:16,border:line,borderRadius:8,marginBottom:16,minWidth:0}}>
    <header style={{display:'flex',gap:12,alignItems:'end',justifyContent:'space-between',flexWrap:'wrap'}}>
      <div><h2 style={{margin:0,fontSize:18}}>{title}</h2><p style={{margin:'4px 0',opacity:.8}}>{description}</p></div>
      <div style={{display:'flex',alignItems:'end',gap:8,flexWrap:'wrap'}}>
        <CalendarDatePicker label="Calendar date" value={day} onChange={onDayChange}/>
        <button type="button" onClick={onRefresh} disabled={loading} style={{minHeight:44,padding:'0 12px',border:line,borderRadius:6,color:'inherit',background:'transparent'}}>Refresh</button>
      </div>
    </header>
    <p style={{margin:0,fontSize:13}}>Read-only preview. Drag-to-reschedule will be enabled after the booking service supports atomic moves and conflict checks.</p>
    {error?<p role="alert">{error}</p>:null}
    {truncated?<p role="alert">More bookings exist than shown. This calendar is incomplete.</p>:null}
    {loading?<p role="status">Loading appointments…</p>:null}
    {!loading&&!error&&!entries.length?<p role="status">No appointments for this date.</p>:null}
    {!error&&!loading&&columns.length>0?<div style={{overflowX:'auto'}}>
      <div style={{display:'grid',gridTemplateColumns:'64px repeat('+columns.length+', minmax(170px, 1fr))',minWidth:64+columns.length*170}}>
        <div style={{padding:8}}>Time</div>{columns.map(col=><div key={col.id} style={{padding:8,borderLeft:line,fontWeight:600}}>{col.label}{col.timeZone?<div style={{fontSize:11,fontWeight:400}}>{col.timeZone}</div>:null}</div>)}
        <div style={{position:'relative',height,borderTop:line}}>{Array.from({length:endHour-startHour},(_,i)=><span key={i} style={{position:'absolute',top:i*60*scale,fontSize:11}}>{wallTime((startHour+i)*60)}</span>)}</div>
        {columns.map(col=><div key={col.id} style={{position:'relative',height,borderLeft:line,borderTop:line,backgroundImage:'repeating-linear-gradient(to bottom, transparent 0, transparent '+(60*scale-1)+'px, var(--theme-elevation-150, #8883) '+(60*scale-1)+'px, var(--theme-elevation-150, #8883) '+60*scale+'px)'}}>
          {layoutEntries(entries.filter(e=>e.resourceId===col.id)).map(e=><div key={e.id}
            style={{position:'absolute',top:(e.startMinute-startHour*60)*scale,height:Math.max(16,(e.endMinute-e.startMinute)*scale),left:(e.lane/e.laneCount*100)+'%',width:(100/e.laneCount)+'%',padding:4,boxSizing:'border-box',overflow:'hidden',border:line,borderLeft:'3px solid var(--color-text-success, #648d80)',background:'var(--theme-elevation-100, var(--color-background, #8882))',borderRadius:4,fontSize:11}}
            aria-label={e.title+', '+wallTime(e.startMinute)+'–'+wallTime(e.endMinute)+', '+e.status}
            title={e.title+' · '+wallTime(e.startMinute)+'–'+wallTime(e.endMinute)+' · '+e.status}>
            {e.href?<a href={e.href} style={{fontWeight:600,color:'inherit'}}>{e.title}</a>:<strong>{e.title}</strong>}<div>{wallTime(e.startMinute)}–{wallTime(e.endMinute)} · {e.status}</div>
          </div>)}
        </div>)}
      </div>
      <details style={{marginTop:8}}><summary>Appointment list (accessible alternative)</summary><ul>{entries.map(e=><li key={e.id}>{e.href?<a href={e.href}>{e.title}</a>:e.title} · {e.resourceLabel} · {wallTime(e.startMinute)}–{wallTime(e.endMinute)} · {e.status}</li>)}</ul></details>
    </div>:null}
  </section>;
}
