import { MedusaError } from "@medusajs/framework/utils"
import { fulfillmentNotificationEvent } from "../modules/business-notifications/producers"
import { kitchenOutboxNotifier } from "../workflows/restaurant/kitchen-notifications"


import {
  allowedActions,
  canRejectItems,
  customerStatusText,
  nextStatus,
  notificationFor,
  STATUS_TIMESTAMP,
  TICKET_ACTIONS,
  TICKET_STATUSES,
  type TicketStatus,
} from "../modules/restaurant/kitchen-state"
import { FULFILLMENT_MODES } from "../modules/restaurant/menu"
import { kitchenNotifier, pendingNotifier, setKitchenNotifier } from "../modules/restaurant/notifications"
import { customerTicketView, staffTicketView } from "../modules/restaurant/views"
import type { Ticket, TicketItem } from "../modules/restaurant/service"

describe("kitchen ticket state machine", () => {
  it("walks the happy path received → accepted → preparing → ready → handed_off", () => {
    let status: TicketStatus = "received"
    for (const [action, to] of [["accept", "accepted"], ["start", "preparing"], ["ready", "ready"], ["handoff", "handed_off"]] as const) {
      status = nextStatus(status, action)
      expect(status).toBe(to)
    }
  })

  it("allows exactly the documented transitions", () => {
    const table = Object.fromEntries(TICKET_STATUSES.map((s) => [s, allowedActions(s)]))
    expect(table).toEqual({
      received: ["accept", "reject"],
      accepted: ["start", "cancel"],
      preparing: ["ready", "cancel"],
      ready: ["handoff", "cancel"],
      handed_off: [],
      rejected: [],
      cancelled: [],
    })
  })

  it("refuses every other transition with NOT_ALLOWED", () => {
    for (const status of TICKET_STATUSES) {
      for (const action of TICKET_ACTIONS) {
        if (allowedActions(status).includes(action)) continue
        try {
          nextStatus(status, action)
          throw new Error(`${status} → ${action} was allowed`)
        } catch (error) {
          expect((error as MedusaError).type).toBe(MedusaError.Types.NOT_ALLOWED)
        }
      }
    }
    expect(() => nextStatus("received", "ready")).toThrow("A received order cannot be marked ready.")
    expect(() => nextStatus("handed_off", "cancel")).toThrow("A handed-off order cannot be cancelled.")
  })

  it("rejects single items only before the food is ready", () => {
    expect(TICKET_STATUSES.filter(canRejectItems)).toEqual(["received", "accepted", "preparing"])
  })

  it("stamps each status", () => {
    expect(STATUS_TIMESTAMP.ready).toBe("ready_at")
    expect(new Set(Object.values(STATUS_TIMESTAMP)).size).toBe(TICKET_STATUSES.length)
  })
})

describe("customer notifications and status words", () => {
  it("tells the customer when accepted, when ready to collect, and when out for delivery", () => {
    expect(notificationFor("accepted", "dine_in")).toBe("order_accepted")
    expect(notificationFor("ready", "pickup")).toBe("ready_for_pickup")
    expect(notificationFor("ready", "curbside")).toBe("ready_for_pickup")
    expect(notificationFor("ready", "takeout")).toBe("ready_for_pickup")
    expect(notificationFor("ready", "dine_in")).toBeUndefined()
    expect(notificationFor("ready", "delivery")).toBeUndefined()
    expect(notificationFor("handed_off", "delivery")).toBe("out_for_delivery")
    expect(notificationFor("handed_off", "pickup")).toBeUndefined()
    expect(notificationFor("preparing", "pickup")).toBeUndefined()
  })

  it("enqueues kitchen transitions by event occurrence without contacting any provider", async () => {
    const sample = { event: "ready_for_pickup" as const, orderId: "order_1", occurrenceId: "ktev_1", customerId: null, displayId: 1 }
    const raw = jest.fn().mockResolvedValue({ rows: [{ id: "bnot_1", created: true }] })
    expect(await kitchenOutboxNotifier(() => ({ raw }), {}).notify(sample)).toBe(false)
    expect(raw).not.toHaveBeenCalled()
    const adapter = kitchenOutboxNotifier(() => ({ raw }), { BUSINESS_NOTIFICATION_CAPTURE_ENABLED: "true" })
    expect(await adapter.notify(sample)).toBe(true)
    expect(raw).toHaveBeenCalledWith(expect.stringContaining("on conflict"), expect.arrayContaining([
      "ready_for_pickup", "order_1", "ktev_1", '{"displayId":1}',
    ]))
  })

  it("lets the kitchen own ready and dispatched messages without suppressing delivered", () => {
    expect(fulfillmentNotificationEvent("order.fulfillment_created", true, true)).toBeUndefined()
    expect(fulfillmentNotificationEvent("shipment.created", false, true)).toBeUndefined()
    expect(fulfillmentNotificationEvent("delivery.created", false, true)).toBe("delivered")
    expect(fulfillmentNotificationEvent("order.fulfillment_created", true)).toBe("ready_for_pickup")
    expect(fulfillmentNotificationEvent("shipment.created", false)).toBe("out_for_delivery")
  })

  it("has words for every status and mode", () => {
    for (const status of TICKET_STATUSES) for (const mode of FULFILLMENT_MODES) expect(customerStatusText(status, mode)).toMatch(/\w/)
    expect(customerStatusText("handed_off", "delivery")).toBe("Out for delivery")
  })

  it("leaves notifications pending until an adapter is registered", async () => {
    const sample = { event: "order_accepted" as const, orderId: "order_1", occurrenceId: "ktev_1", customerId: null, displayId: 1 }
    expect(kitchenNotifier()).toBe(pendingNotifier)
    expect(await kitchenNotifier().notify(sample)).toBe(false)
    const seen: unknown[] = []
    setKitchenNotifier({ notify: async (n) => (seen.push(n), true) })
    expect(await kitchenNotifier().notify(sample)).toBe(true)
    expect(seen).toEqual([sample])
    setKitchenNotifier(null)
    expect(kitchenNotifier()).toBe(pendingNotifier)
  })
})

describe("ticket views", () => {
  const ticket = {
    id: "ktkt_1", order_id: "order_1", display_id: 7, customer_id: "cus_1", location_id: "rloc_1", fulfillment_mode: "pickup", status: "accepted", version: 1,
    received_at: new Date("2026-12-04T12:00:00Z"), promised_at: new Date("2026-12-04T12:20:00Z"), accepted_at: new Date("2026-12-04T12:01:00Z"),
    preparing_at: null, ready_at: null, handed_off_at: null, rejected_at: null, cancelled_at: null, reason: null, handoff_detail: null,
  } as Ticket
  const items = [
    { id: "ktit_1", ticket_id: "ktkt_1", line_item_id: "ordli_1", title: "Burger", quantity: 2, modifiers: [{ id: "m", group: "Size", name: "Double" }], note: "no onions", status: "active", rejected_reason: null },
    { id: "ktit_2", ticket_id: "ktkt_1", line_item_id: "ordli_2", title: "Shake", quantity: 1, modifiers: [], note: null, status: "rejected", rejected_reason: "machine down" },
  ] as TicketItem[]

  it("gives staff the actions that apply and the version to send back", () => {
    const view = staffTicketView(ticket, items)
    expect(view.allowed_actions).toEqual(["start", "cancel"])
    expect(view.version).toBe(1)
    expect(view.can_reject_items).toBe(false) // only one active line left
    expect(view.items[0]).toEqual({ id: "ktit_1", title: "Burger", quantity: 2, modifiers: [{ group: "Size", name: "Double" }], note: "no onions", status: "active", rejected_reason: null })
    expect(view.timestamps.accepted_at).toBe("2026-12-04T12:01:00.000Z")
  })

  it("gives the customer words, times and rejected lines but no staff reasons", () => {
    const view = customerTicketView(ticket, items)
    expect(view).toEqual({
      status: "accepted",
      status_text: "The kitchen accepted your order",
      fulfillment_mode: "pickup",
      received_at: "2026-12-04T12:00:00.000Z",
      promised_at: "2026-12-04T12:20:00.000Z",
      ready_at: null,
      handed_off_at: null,
      rejected_items: [{ title: "Shake", quantity: 1 }],
    })
  })
})
