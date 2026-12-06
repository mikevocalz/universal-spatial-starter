/** Adapted from Moyo's resource-major schedule lanes: overlap clusters share width. */
export interface CalendarEntry {
  id:string; resourceId:string; resourceLabel:string; title:string; status:string;
  startMinute:number; endMinute:number; href?:string; timeZone?:string;
  /** Actual elapsed minutes and an offset-aware label for transition days. Layout still uses the wall-clock grid. */
  durationMinutes?:number; timeLabel?:string;
  /** Present when the host can move this entry; sent back as the expected revision. */
  revision?:number;
}
export interface LayoutEntry extends CalendarEntry { lane:number; laneCount:number; }
export function layoutEntries(events:readonly CalendarEntry[]):LayoutEntry[]{
  const sorted=[...events].filter(e=>Number.isFinite(e.startMinute)&&Number.isFinite(e.endMinute)&&e.startMinute>=0&&e.endMinute<=1440&&e.endMinute>e.startMinute)
    .sort((a,b)=>a.startMinute-b.startMinute||b.endMinute-a.endMinute||a.id.localeCompare(b.id));
  const result:LayoutEntry[]=[];
  const laneEnds:number[]=[];
  let cluster:LayoutEntry[]=[];
  let clusterEnd=-1;
  function flush(){for(const entry of cluster)result.push({...entry,laneCount:laneEnds.length});cluster=[];laneEnds.length=0;clusterEnd=-1;}
  for(const event of sorted){
    if(event.startMinute>=clusterEnd)flush();
    let lane=laneEnds.findIndex(end=>end<=event.startMinute);
    if(lane<0)lane=laneEnds.length;
    laneEnds[lane]=event.endMinute;clusterEnd=Math.max(clusterEnd,event.endMinute);
    cluster.push({...event,lane,laneCount:1});
  }
  flush();return result;
}
export function wallTime(minutes:number):string{
  const h=Math.floor(minutes/60),m=minutes%60;
  return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');
}

/** Minutes past midnight for an `HH:MM` value, or undefined. */
export function parseWallTime(value:string, step = 1):number|undefined{
  const match=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return undefined;
  const minute = Number(match[1]) * 60 + Number(match[2]);
  return minute % step === 0 ? minute : undefined;
}
/**
 * The start minute for a drop `offset` pixels below the top of a lane that
 * begins at `startHour`, snapped to `step` and kept inside the day so the
 * whole `duration` fits.
 */
export function dropMinute(offset:number,scale:number,startHour:number,step:number,duration:number):number{
  const raw=startHour*60+offset/scale;
  const snapped=Math.round(raw/step)*step;
  return Math.min(Math.max(0,snapped),Math.max(0, Math.floor((1440-duration)/step)*step));
}
