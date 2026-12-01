import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useEffect,useState } from "react"
import { AdminSchedule } from "../../../../../../packages/ui/scheduling/AdminSchedule"
import type { CalendarEntry } from "../../../../../../packages/ui/scheduling/layout"
import { dayKey } from "../../../../../../packages/ui/CalendarDatePicker.types"
import { errorText,sdk } from "../../lib/sdk"

const CalendarPage=()=>{
  const [day,setDay]=useState(()=>dayKey(new Date()))
  const [revision,refresh]=useState(0)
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
  return <AdminSchedule day={day} onDayChange={setDay} title="Delivery calendar" description="Confirmed orders and active delivery holds, grouped by delivery zone. Times use each zone's local clock."
    entries={current?.entries??[]} truncated={current?.truncated} error={failure} loading={!current&&!failure} onRefresh={()=>refresh(n=>n+1)}/>
}
export const config=defineRouteConfig({label:"Delivery calendar"})
export default CalendarPage
