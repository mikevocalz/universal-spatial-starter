import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useEffect,useState } from "react"
import { AdminSchedule } from "@acme/ui/admin/schedule"
import type { CalendarEntry } from "@acme/ui/admin/schedule"
import { dayKey } from "@acme/ui/calendar-date"
import { errorText,sdk } from "../../lib/sdk"
import { Paragraph } from "@acme/ui/html/elements"
import { DeliveryReschedule } from "./DeliveryReschedule"

const CalendarPage=()=>{
  const [day,setDay]=useState(()=>dayKey(new Date()))
  const [revision,refresh]=useState(0)
  const [notice,setNotice]=useState("")
  const [data,setData]=useState<{day:string;revision:number;entries:CalendarEntry[];truncated:boolean}>()
  const [error,setError]=useState<{day:string;revision:number;message:string}>()
  useEffect(()=>{
    let active=true
    sdk.client.fetch<{entries:CalendarEntry[];truncated:boolean}>("/admin/delivery-calendar?date="+encodeURIComponent(day))
      .then(value=>{if(active){setData({day,revision,...value});setError(undefined)}})
      .catch(cause=>{if(active)setError({day,revision,message:errorText(cause)})})
    return ()=>{active=false}
  },[day,revision])
  const current=data?.day===day&&data.revision===revision?data:undefined
  const failure=error?.day===day&&error.revision===revision?error.message:undefined
  return <>
    <Paragraph role="status">{notice}</Paragraph>
    <AdminSchedule day={day} onDayChange={(value)=>{setDay(value);setNotice("")}} title="Delivery calendar" description="Confirmed orders and active delivery holds, grouped by delivery zone. Times use each zone's local clock."
    entries={current?.entries??[]} truncated={current?.truncated} error={failure} loading={!current&&!failure} onRefresh={()=>refresh(n=>n+1)} listInstructions="Select a confirmed order below to change its delivery window."/>
    <DeliveryReschedule key={day} day={day} entries={data?.day===day?data.entries:[]}
      onSaved={(nextDay,message)=>{setNotice(message);setDay(nextDay);refresh(n=>n+1)}}/>
  </>
}
export const config=defineRouteConfig({label:"Delivery calendar"})
export default CalendarPage
