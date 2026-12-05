import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"

import { readRestaurantContext, restaurant, restaurantEnabled } from "../../restaurant"
import { kitchenPrepTimes, leadMinutes } from "../../modules/restaurant/prep-window"
import { readMenuLine } from "../../modules/restaurant/menu"
import type { Location, MenuItemRow, Ticket } from "../../modules/restaurant/service"

export type CreateKitchenTicketInput = { order_id: string; now?: Date }

type OrderRow = {
  id: string
  display_id?: number | null
  customer_id?: string | null
  status?: string
  metadata?: Record<string, unknown> | null
  items?: ({ id: string; title?: string | null; product_title?: string | null; variant_title?: string | null; product_id?: string | null; quantity: unknown; metadata?: unknown } | null)[] | null
}

type Created = { ticket: Ticket | null; created: boolean; stock_location_id: string | null; item_ids: string[] }

const isUniqueViolation = (error: unknown) => /unique|duplicate/i.test(String((error as { message?: string })?.message ?? ""))

/**
 * One ticket per order, in the queue of the kitchen the order names. An order
 * without a restaurant context (or placed while the feature is off) gets
 * none. A second delivery of order.placed finds the ticket and changes
 * nothing; two at once meet the unique order_id and the loser reads the
 * winner's ticket.
 */
export const createKitchenTicketStep = createStep(
  "create-kitchen-ticket",
  async (input: CreateKitchenTicketInput, { container }) => {
    const none: Created = { ticket: null, created: false, stock_location_id: null, item_ids: [] }
    if (!restaurantEnabled()) return new StepResponse(none, undefined as string | undefined)
    const service = restaurant(container)
    const [existing] = (await service.listKitchenTickets({ order_id: input.order_id })) as unknown as Ticket[]
    if (existing) return new StepResponse({ ...none, ticket: existing }, undefined as string | undefined)

    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: ["id", "display_id", "customer_id", "status", "metadata", "items.id", "items.title", "items.product_title", "items.variant_title", "items.product_id", "items.quantity", "items.metadata"],
      filters: { id: input.order_id },
    })
    const order = data[0] as OrderRow | undefined
    const context = readRestaurantContext(order?.metadata)
    if (!order || !context || order.status === "canceled") return new StepResponse(none, undefined as string | undefined)
    const [location] = (await service.listRestaurantLocations({ id: context.location_id })) as unknown as Location[]
    if (!location) return new StepResponse(none, undefined as string | undefined)

    const items = (order.items ?? []).filter((i): i is NonNullable<typeof i> => Boolean(i))
    const menu = (await service.listMenuItems({ product_id: items.map((i) => i.product_id ?? "").filter(Boolean) })) as unknown as MenuItemRow[]
    const prep = leadMinutes(location.default_prep_minutes, menu)
    const now = input.now ?? new Date()

    let ticket: Ticket
    try {
      ticket = (await service.createKitchenTickets({
        order_id: order.id,
        display_id: order.display_id ?? null,
        customer_id: order.customer_id ?? null,
        location_id: location.id,
        fulfillment_mode: context.fulfillment_mode,
        status: "received",
        version: 0,
        received_at: now,
        ...kitchenPrepTimes(context.scheduled_for, prep, now),
        handoff_detail: context.handoff_detail ?? null,
      })) as unknown as Ticket
    } catch (error) {
      if (!isUniqueViolation(error)) throw error
      const [winner] = (await service.listKitchenTickets({ order_id: input.order_id })) as unknown as Ticket[]
      return new StepResponse({ ...none, ticket: winner ?? null }, undefined as string | undefined)
    }
    await service.createKitchenTicketItems(
      items.map((item) => {
        const line = readMenuLine(item.metadata)
        const title = item.product_title && item.variant_title && item.variant_title !== "Default variant" && item.variant_title !== item.product_title
          ? `${item.product_title} (${item.variant_title})`
          : (item.product_title ?? item.title ?? "Item")
        return {
          ticket_id: ticket.id,
          line_item_id: item.id,
          title,
          quantity: Number(item.quantity),
          // A json column is typed as an object; the list is stored as is.
          modifiers: (line?.modifiers ?? []).map((m) => ({ id: m.id, group: m.group, name: m.name })) as unknown as Record<string, unknown>,
          note: line?.note ?? null,
        }
      }),
    )
    await service.createKitchenTicketEvents({ ticket_id: ticket.id, action: "receive", from_status: null, to_status: "received" })
    return new StepResponse({ ticket, created: true, stock_location_id: location.stock_location_id, item_ids: items.map((i) => i.id) } satisfies Created, ticket.id)
  },
  async (ticketId: string | undefined, { container }) => {
    if (!ticketId) return
    const service = restaurant(container)
    const items = await service.ticketItems([ticketId])
    if (items.length) await service.deleteKitchenTicketItems(items.map((i) => i.id))
    const events = (await service.listKitchenTicketEvents({ ticket_id: ticketId })) as unknown as { id: string }[]
    if (events.length) await service.deleteKitchenTicketEvents(events.map((e) => e.id))
    await service.deleteKitchenTickets([ticketId])
  },
)

type Moved = { id: string; location_id: string }[]

/**
 * Medusa reserves an order's stock at a stock location of its sales channel
 * that has it. The kitchen the shopper chose is the one that cooks and hands
 * over, so its reservations move there (the checkout already refused a bag
 * that location could not make, src/workflows/hooks/restaurant-guard.ts).
 */
export const moveReservationsToKitchenStep = createStep(
  "move-reservations-to-kitchen",
  async (input: Created, { container }) => {
    if (!input.created || !input.stock_location_id || !input.item_ids.length) return new StepResponse(undefined, [] as Moved)
    const inventory = container.resolve(Modules.INVENTORY)
    const reservations = (await inventory.listReservationItems({ line_item_id: input.item_ids })) as { id: string; location_id: string }[]
    const away = reservations.filter((r) => r.location_id !== input.stock_location_id)
    if (away.length) await inventory.updateReservationItems(away.map((r) => ({ id: r.id, location_id: input.stock_location_id! })))
    return new StepResponse(undefined, away.map((r) => ({ id: r.id, location_id: r.location_id })))
  },
  async (moved: Moved | undefined, { container }) => {
    if (!moved?.length) return
    await container.resolve(Modules.INVENTORY).updateReservationItems(moved)
  },
)

export const createKitchenTicketWorkflow = createWorkflow("create-kitchen-ticket", (input: CreateKitchenTicketInput) => {
  const created = createKitchenTicketStep(input)
  moveReservationsToKitchenStep(created)
  return new WorkflowResponse(created)
})
