/** Adapted from Moyo's resource-major schedule lanes: overlap clusters share width. */
export interface CalendarEntry {
  id:string; resourceId:string; resourceLabel:string; title:string; status:string;
  startMinute:number; endMinute:number; href?:string; timeZone?:string;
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
