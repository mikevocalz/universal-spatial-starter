import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { deliverySlots } from "../../../white-glove"
import { takesCapacity } from "../../../modules/delivery-slot/schedule"
import type { Booking, Window, Zone } from "../../../modules/delivery-slot/service"

const LIMIT = 200
function validDay(day: unknown): day is string {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const instant = new Date(day+"T12:00:00Z")
  return Number.isFinite(instant.getTime()) && instant.toISOString().slice(0,10) === day
}
/** Staff-only via Medusa admin authentication. No customer contact or cart details are returned. */
export async function GET(req: MedusaRequest,res: MedusaResponse) {
  const day = req.query.date
  if (!validDay(day)) { res.status(400).json({message:"Choose a valid calendar date (YYYY-MM-DD)."}); return }
  const service = deliverySlots(req.scope)
  const [bookings,count] = await service.listAndCountDeliveryBookings({slot_date:day,status:["held","confirmed"]},{take:LIMIT,order:{created_at:"ASC"}}) as unknown as [Booking[],number]
  const active = bookings.filter(b=>takesCapacity(b,new Date()))
  const ids = [...new Set(active.map(b=>b.window_id))]
  const windows = ids.length ? await service.listDeliveryWindows({id:ids},{take:ids.length}) as unknown as Window[] : []
  const zoneIds = [...new Set(windows.map(w=>w.zone_id))]
  const zones = zoneIds.length ? await service.listDeliveryZones({id:zoneIds},{take:zoneIds.length}) as unknown as Zone[] : []
  const entries = active.flatMap(booking=>{
    const window=windows.find(w=>w.id===booking.window_id)
    const zone=zones.find(z=>z.id===window?.zone_id)
    if(!window||!zone)return []
    const startMinute=Math.round(window.start_hour*60),endMinute=Math.round(window.end_hour*60)
    if(startMinute<0||endMinute>1440||endMinute<=startMinute)return []
    return [{id:booking.id,resourceId:zone.id,resourceLabel:zone.name,timeZone:zone.time_zone,startMinute,endMinute,
      title:booking.order_id?"Order "+booking.order_id:window.label+" hold",status:booking.status,
      href:booking.order_id?"/app/orders/"+encodeURIComponent(booking.order_id):undefined}]
  })
  res.json({entries,truncated:count>bookings.length||entries.length!==active.length})
}
