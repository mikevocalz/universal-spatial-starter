import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { deliverySlots, withDeliverySlotLocks } from "../../white-glove"
import { enqueueNotification, notificationCaptureEnabled, type OutboxConnection } from "../business-notifications/outbox"
import { deliveryWindowInstants, isRescheduleWindow, remainingCapacity, slotId, zoneCovers } from "./schedule"
import type { Booking, Window, Zone } from "./service"

export class DeliveryRescheduleError extends Error {
  constructor(readonly status: 400 | 404 | 409, message: string) {
    super(message)
  }
}

const missing = () => new DeliveryRescheduleError(404, "Confirmed delivery not found.")
const changed = () => new DeliveryRescheduleError(409, "This delivery changed. Refresh the calendar and select a window again.")
const unavailable = () => new DeliveryRescheduleError(409, "That delivery window is no longer available. Choose another window.")

async function confirmedBooking(container: MedusaContainer, id: string) {
  const [booking] = await deliverySlots(container).listDeliveryBookings({ id })
  if (!booking || booking.status !== "confirmed" || !booking.order_id) throw missing()
  return booking
}

type OrderRow = {
  status?: string
  display_id?: number | string | null
  shipping_address?: { postal_code?: string | null } | null
  fulfillments?: ({ shipped_at?: unknown; delivered_at?: unknown; canceled_at?: unknown } | null)[] | null
}

async function scheduledDelivery(container: MedusaContainer, id: string) {
  const service = deliverySlots(container)
  const booking = await confirmedBooking(container, id)
  const [window] = await service.listDeliveryWindows({ id: booking.window_id })
  const [zone] = window ? (await service.listDeliveryZones({ id: window.zone_id })) as unknown as Zone[] : []
  const orderId = booking.order_id
  if (!window || !zone || !orderId) throw missing()

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "status", "shipping_address.postal_code", "fulfillments.shipped_at", "fulfillments.delivered_at", "fulfillments.canceled_at"],
    filters: { id: orderId },
  })
  const order: OrderRow | undefined = data[0]
  if (!order) throw missing()
  if (order.status === "canceled" || order.status === "completed" || order.status === "archived"
    || order.fulfillments?.some((f) => f && !f.canceled_at && (f.shipped_at || f.delivered_at))
    || !zoneCovers(zone, order.shipping_address?.postal_code)) {
    throw new DeliveryRescheduleError(409, "This order is no longer eligible for a delivery calendar change.")
  }
  return { booking, window, zone, orderId, displayId: order.display_id }
}

function deliveryWindowLabel(window: Window) {
  return {
    id: window.id,
    label: window.label,
    start_hour: window.start_hour,
    end_hour: window.end_hour,
  }
}

function forCalendar(booking: Booking, window: Window, zone: Zone) {
  return {
    id: booking.id,
    order_id: booking.order_id,
    schedule_revision: booking.schedule_revision,
    date: booking.slot_date,
    window: deliveryWindowLabel(window),
    time_zone: zone.time_zone,
  }
}

export async function listDeliveryRescheduleOptions(container: MedusaContainer, bookingId: string, date: string, now = new Date()) {
  const { booking, window: current, zone } = await scheduledDelivery(container, bookingId)
  const service = deliverySlots(container)
  const windows = (await service.listWindows(zone.id)).filter((window) => isRescheduleWindow(zone, date, window, now))
  const bookings = await service.bookingsFor(windows.map((window) => window.id), [date])
  const options = windows.flatMap((window) => {
    if (window.id === booking.window_id && date === booking.slot_date) return []
    const taken = bookings.filter((b) => b.window_id === window.id && b.slot_date === date)
    return remainingCapacity(window.capacity, taken, now) ? [deliveryWindowLabel(window)] : []
  })
  return { booking: forCalendar(booking, current, zone), options }
}

export async function rescheduleDelivery(
  container: MedusaContainer,
  bookingId: string,
  input: { date: string; window_id: string; expected_revision: number },
  clock: () => Date = () => new Date(),
) {
  const source = await confirmedBooking(container, bookingId)
  if (source.schedule_revision !== input.expected_revision) throw changed()
  const from = slotId(source.window_id, source.slot_date)
  const to = slotId(input.window_id, input.date)

  // A checkout hold uses the same destination lock. A single UPDATE moves the
  // booking (and capacity); it can never release the original window first.
  return await withDeliverySlotLocks(container, [from, to], async () => {
    const { booking, window: current, zone, orderId, displayId } = await scheduledDelivery(container, bookingId)
    if (booking.schedule_revision !== input.expected_revision || slotId(booking.window_id, booking.slot_date) !== from) throw changed()
    if (from === to) return forCalendar(booking, current, zone)
    const service = deliverySlots(container)
    const [destination] = await service.listDeliveryWindows({ id: input.window_id, zone_id: zone.id })
    const now = clock()
    if (!destination || !isRescheduleWindow(zone, input.date, destination, now)) throw unavailable()

    const taken = await service.bookingsFor([destination.id], [input.date])
    if (!remainingCapacity(destination.capacity, taken, now)) throw unavailable()
    const window = deliveryWindowInstants(zone.time_zone, input.date, destination)
    if (!window) throw unavailable()
    const revision = booking.schedule_revision + 1
    const db = container.resolve<{ transaction<T>(run: (trx: OutboxConnection) => Promise<T>): Promise<T> }>(
      ContainerRegistrationKeys.PG_CONNECTION,
    )
    return db.transaction(async (trx) => {
      // Source and revision are checked again by PostgreSQL. The confirmation
      // and outbox request are one commit, even on a worker/process failure.
      const { rows } = await trx.raw(
        `update "delivery_booking"
          set "window_id" = ?, "slot_date" = ?, "schedule_revision" = ?, "updated_at" = now()
          where "id" = ? and "schedule_revision" = ? and "window_id" = ? and "slot_date" = ?
            and "order_id" = ? and "status" = 'confirmed' and "deleted_at" is null
          returning "id"`,
        [destination.id, input.date, revision, booking.id, input.expected_revision, booking.window_id, booking.slot_date, orderId],
      )
      if (rows.length !== 1) throw changed()
      if (notificationCaptureEnabled(process.env)) {
        await enqueueNotification(trx, {
          event: "delivery_rescheduled",
          subjectId: orderId,
          occurrenceId: `${booking.id}:${revision}`,
          context: { ...window, timeZone: zone.time_zone, ...(displayId == null ? {} : { displayId }) },
        })
      }
      return forCalendar({ ...booking, window_id: destination.id, slot_date: input.date, schedule_revision: revision }, destination, zone)
    })
  }, source.cart_id)
}
