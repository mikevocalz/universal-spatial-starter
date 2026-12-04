// ATELIER's showroom events: the exhibition hall as a venue, five events with
// a dated session each, their ticket types as Medusa product variants, and
// parking, coat check, merchandise and drinks as ordinary products. Run after
// `pnpm seed` (region, channels):
//
//   pnpm --filter medusa seed:ticketing
//
// TICKETING_SEED_BUSINESS_ID names the business that owns the venue (the
// Payload organization id the Square binding uses); it defaults to "atelier".
// Staff sell for that business once their Medusa user has
// metadata.business_id set to the same value.
//
// Every step looks up what it would create first, so running it again
// changes nothing. Session dates are relative to the first run.
import type { ExecArgs, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createInventoryLevelsWorkflow,
  createProductsWorkflow,
  createSalesChannelsWorkflow,
  createStockLocationsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"

import { TICKETING_MODULE } from "../modules/ticketing"
import type TicketingModuleService from "../modules/ticketing/service"
import { BOX_OFFICE_CHANNEL } from "../ticketing"
import { STORE } from "./seed"

type TicketKind = "general_admission" | "vip" | "comp" | "group"
type EventKind = "collection_launch" | "exhibition" | "private_showcase" | "vip_evening" | "workshop"
type AddOnKind = "parking" | "coat_check" | "merchandise" | "food_and_beverage"

type SeedTicketType = {
  name: string
  kind: TicketKind
  section: "floor" | "runway"
  /** USD, in dollars, as Medusa stores prices. */
  price: number
  admits?: number
  allotment: number
  refund_policy?: "restock" | "no_restock" | "non_refundable"
  upgrade_to?: string[]
}

type SeedEvent = {
  handle: string
  title: string
  kind: EventKind
  description: string
  /** Days after the first seed run, at 18:30 New York time (23:30 UTC in winter). */
  inDays: number
  hours: number
  capacity: number
  types: SeedTicketType[]
  addOns: string[]
}

const SEED_EVENTS: SeedEvent[] = [
  {
    handle: "event-spring-collection-launch",
    title: "Spring collection launch",
    kind: "collection_launch",
    description: "The first look at the spring pieces, on the gallery floor and the runway.",
    inDays: 14,
    hours: 3,
    capacity: 150,
    types: [
      { name: "General admission", kind: "general_admission", section: "floor", price: 45, allotment: 100, upgrade_to: ["VIP"] },
      { name: "VIP", kind: "vip", section: "runway", price: 120, allotment: 30, refund_policy: "no_restock" },
      { name: "Press and guest list", kind: "comp", section: "floor", price: 0, allotment: 20, refund_policy: "non_refundable" },
    ],
    addOns: ["atelier-parking", "atelier-coat-check", "atelier-event-tote", "atelier-champagne"],
  },
  {
    handle: "event-material-studies-exhibition",
    title: "Material studies: a design exhibition",
    kind: "exhibition",
    description: "Samples, drawings and prototypes from the material library.",
    inDays: 21,
    hours: 6,
    capacity: 120,
    types: [
      { name: "General admission", kind: "general_admission", section: "floor", price: 20, allotment: 110 },
      { name: "Group of six", kind: "group", section: "floor", price: 100, admits: 6, allotment: 60 },
    ],
    addOns: ["atelier-coat-check", "atelier-event-tote"],
  },
  {
    handle: "event-private-designer-showcase",
    title: "Private designer showcase",
    kind: "private_showcase",
    description: "An evening with the design team, seated by the runway.",
    inDays: 28,
    hours: 2,
    capacity: 30,
    types: [
      { name: "Reserved seat", kind: "vip", section: "runway", price: 95, allotment: 26 },
      { name: "Designer guest", kind: "comp", section: "runway", price: 0, allotment: 4, refund_policy: "non_refundable" },
    ],
    addOns: ["atelier-parking", "atelier-champagne"],
  },
  {
    handle: "event-vip-evening",
    title: "VIP evening",
    kind: "vip_evening",
    description: "Late opening for collectors, with champagne on the gallery floor.",
    inDays: 35,
    hours: 3,
    capacity: 60,
    types: [{ name: "VIP", kind: "vip", section: "floor", price: 150, allotment: 60, refund_policy: "no_restock" }],
    addOns: ["atelier-parking", "atelier-coat-check", "atelier-champagne"],
  },
  {
    handle: "event-upholstery-workshop",
    title: "Upholstery workshop",
    kind: "workshop",
    description: "A hands-on morning re-covering a stool seat with the workshop team.",
    inDays: 42,
    hours: 3,
    capacity: 16,
    types: [{ name: "Workshop place", kind: "general_admission", section: "floor", price: 85, allotment: 16 }],
    addOns: ["atelier-event-tote"],
  },
]

export const TICKETING_SEED = {
  venue: {
    name: "ATELIER Showroom Exhibition Hall",
    address: "ATELIER Showroom, New York, NY",
    time_zone: "America/New_York",
  },
  stockLocation: { name: "ATELIER Showroom", address: { address_1: "", city: "New York", province: "NY", country_code: "US" } },
  sections: {
    floor: { name: "Gallery floor", kind: "general_admission" as const, capacity: 120 },
    runway: { name: "Runway seating", kind: "reserved" as const, rows: ["A", "B", "C"], seatsPerRow: 10 },
  },
  addOns: {
    "atelier-parking": { title: "Event parking", kind: "parking" as AddOnKind, price: 25, stock: 40 },
    "atelier-coat-check": { title: "Coat check", kind: "coat_check" as AddOnKind, price: 5, stock: 150 },
    "atelier-event-tote": { title: "ATELIER canvas tote", kind: "merchandise" as AddOnKind, price: 35, stock: 60 },
    "atelier-champagne": { title: "Glass of champagne", kind: "food_and_beverage" as AddOnKind, price: 18, stock: 200 },
  },
  events: SEED_EVENTS,
}

export type TicketingSeedResult = {
  businessId: string
  venueId: string
  stockLocationId: string
  boxOfficeChannelId: string
  sections: { floor: string; runway: string }
  events: { handle: string; eventId: string; productId: string; sessionId: string; ticketTypes: Record<string, { id: string; variantId: string }> }[]
  addOns: Record<string, { variantId: string; productId: string }>
}

const OPTION = "Ticket"

export async function seedTicketing(container: MedusaContainer, businessId = process.env.TICKETING_SEED_BUSINESS_ID?.trim() || "atelier", now = new Date()): Promise<TicketingSeedResult> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const ticketing = container.resolve<TicketingModuleService>(TICKETING_MODULE)
  const products = container.resolve(Modules.PRODUCT)
  const salesChannels = container.resolve(Modules.SALES_CHANNEL)
  const stockLocations = container.resolve(Modules.STOCK_LOCATION)
  const fulfillment = container.resolve(Modules.FULFILLMENT)

  const web = await salesChannels.listSalesChannels({ name: [STORE.channels.web.name, STORE.channels.app.name] })
  if (web.length === 0) throw new Error("Run `pnpm seed` first: ticketing needs the store's sales channels and region.")

  // The box office sells as its own sales channel, from the showroom.
  let [boxOffice] = await salesChannels.listSalesChannels({ name: BOX_OFFICE_CHANNEL })
  if (!boxOffice) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: { salesChannelsData: [{ name: BOX_OFFICE_CHANNEL, description: "Door sales at the showroom" }] },
    })
    boxOffice = result[0]!
  }
  // The store seed (src/scripts/seed.ts) already creates the showroom for
  // pickup and links the web and app channels, so the box office is linked
  // to whichever showroom is found, not only to a new one.
  let [showroom] = await stockLocations.listStockLocations({ name: TICKETING_SEED.stockLocation.name })
  if (!showroom) {
    const { result } = await createStockLocationsWorkflow(container).run({ input: { locations: [TICKETING_SEED.stockLocation] } })
    showroom = result[0]!
  }
  const {
    data: [showroomLinks],
  } = await query.graph({ entity: "stock_location", fields: ["id", "sales_channels.id"], filters: { id: showroom.id } })
  const linked = new Set(((showroomLinks?.sales_channels ?? []) as ({ id?: string } | null)[]).map((c) => c?.id))
  const missing = [boxOffice.id, ...web.map((c) => c.id)].filter((id) => !linked.has(id))
  if (missing.length) {
    await linkSalesChannelsToStockLocationWorkflow(container).run({ input: { id: showroom.id, add: missing } })
  }
  const allChannels = [...web, boxOffice].map((c) => ({ id: c.id }))
  const [profile] = await fulfillment.listShippingProfiles({ type: "default" })

  // Venue and seating map.
  let [venue] = await ticketing.listTicketingVenues({ business_id: businessId, name: TICKETING_SEED.venue.name })
  if (!venue) {
    venue = await ticketing.createTicketingVenues({ ...TICKETING_SEED.venue, business_id: businessId, stock_location_id: showroom.id })
  }
  const sectionId = async (key: "floor" | "runway"): Promise<string> => {
    const spec = TICKETING_SEED.sections[key]
    const [found] = await ticketing.listTicketingSections({ venue_id: venue.id, name: spec.name })
    if (found) return found.id
    const capacity = spec.kind === "reserved" ? TICKETING_SEED.sections.runway.rows.length * TICKETING_SEED.sections.runway.seatsPerRow : TICKETING_SEED.sections.floor.capacity
    const created = await ticketing.createTicketingSections({ business_id: businessId, venue_id: venue.id, name: spec.name, kind: spec.kind, capacity })
    return created.id
  }
  const sections = { floor: await sectionId("floor"), runway: await sectionId("runway") }
  const seats = await ticketing.listTicketingSeats({ section_id: sections.runway })
  if (!seats.length) {
    const { rows, seatsPerRow } = TICKETING_SEED.sections.runway
    await ticketing.createTicketingSeats(
      rows.flatMap((row) => Array.from({ length: seatsPerRow }, (_, i) => ({ business_id: businessId, section_id: sections.runway, row_label: row, seat_number: String(i + 1) }))),
    )
  }

  // Add-ons: ordinary products with stock at the showroom.
  const addOns: TicketingSeedResult["addOns"] = {}
  for (const [handle, spec] of Object.entries(TICKETING_SEED.addOns)) {
    let [product] = await products.listProducts({ handle }, { relations: ["variants"] })
    if (!product) {
      const { result } = await createProductsWorkflow(container).run({
        input: {
          products: [
            {
              title: spec.title,
              handle,
              status: "published",
              ...(profile ? { shipping_profile_id: profile.id } : {}),
              sales_channels: allChannels,
              options: [{ title: "Default", values: ["Default"] }],
              variants: [{ title: spec.title, sku: handle, options: { Default: "Default" }, manage_inventory: true, prices: [{ currency_code: STORE.currency, amount: spec.price }] }],
            },
          ],
        },
      })
      const { data } = await query.graph({ entity: "product_variant", fields: ["id", "inventory_items.inventory_item_id"], filters: { product_id: result[0]!.id } })
      const levels = data.flatMap((v) => (v.inventory_items ?? []).flatMap((i: { inventory_item_id: string } | null) => (i ? [{ inventory_item_id: i.inventory_item_id, location_id: showroom.id, stocked_quantity: spec.stock }] : [])))
      if (levels.length) await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: levels } })
      ;[product] = await products.listProducts({ handle }, { relations: ["variants"] })
    }
    const variantId = product?.variants?.[0]?.id
    if (!product || !variantId) throw new Error(`Add-on ${handle} has no variant`)
    addOns[handle] = { variantId, productId: product.id }
  }

  const events: TicketingSeedResult["events"] = []
  for (const spec of TICKETING_SEED.events) {
    // The event's product: one variant per ticket type, no inventory and no
    // shipping profile, so nothing about a ticket is counted or shipped by
    // Medusa (capacity lives in the ticketing module).
    let [product] = await products.listProducts({ handle: spec.handle }, { relations: ["variants", "variants.options"] })
    if (!product) {
      const { result } = await createProductsWorkflow(container).run({
        input: {
          products: [
            {
              title: spec.title,
              handle: spec.handle,
              description: spec.description,
              status: "published",
              sales_channels: allChannels,
              options: [{ title: OPTION, values: spec.types.map((t) => t.name) }],
              variants: spec.types.map((t) => ({
                title: t.name,
                sku: `${spec.handle}-${t.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
                options: { [OPTION]: t.name },
                manage_inventory: false,
                prices: [{ currency_code: STORE.currency, amount: t.price }],
              })),
            },
          ],
        },
      })
      ;[product] = await products.listProducts({ id: result[0]!.id }, { relations: ["variants", "variants.options"] })
    }
    if (!product) throw new Error(`Event product ${spec.handle} was not created`)

    let [event] = await ticketing.listTicketingEvents({ product_id: product.id })
    if (!event) {
      event = await ticketing.createTicketingEvents({ business_id: businessId, venue_id: venue.id, product_id: product.id, title: spec.title, kind: spec.kind, status: "on_sale" })
      await link.create({ [TICKETING_MODULE]: { ticketing_event_id: event.id }, [Modules.PRODUCT]: { product_id: product.id } })
    }

    let [session] = await ticketing.listTicketingSessions({ event_id: event.id })
    if (!session) {
      const starts = new Date(now)
      starts.setUTCDate(starts.getUTCDate() + spec.inDays)
      starts.setUTCHours(23, 30, 0, 0)
      const ends = new Date(starts.getTime() + spec.hours * 3600_000)
      session = await ticketing.createTicketingSessions({ business_id: businessId, event_id: event.id, starts_at: starts, ends_at: ends, capacity: spec.capacity })
    }

    const variantByName = new Map((product.variants ?? []).map((v) => [v.title, v.id]))
    const existingTypes = await ticketing.listTicketingTicketTypes({ session_id: session.id })
    const typeIds: Record<string, { id: string; variantId: string }> = {}
    for (const t of spec.types) {
      const variantId = variantByName.get(t.name)
      if (!variantId) throw new Error(`Event ${spec.handle} has no variant for ${t.name}`)
      let type = existingTypes.find((e) => e.product_variant_id === variantId)
      if (!type) {
        type = await ticketing.createTicketingTicketTypes({
          business_id: businessId,
          session_id: session.id,
          section_id: sections[t.section],
          product_variant_id: variantId,
          name: t.name,
          kind: t.kind,
          admits: t.admits ?? 1,
          allotment: t.allotment,
          refund_policy: t.refund_policy ?? "restock",
        })
        await link.create({ [TICKETING_MODULE]: { ticketing_ticket_type_id: type.id }, [Modules.PRODUCT]: { product_variant_id: variantId } })
      }
      typeIds[t.name] = { id: type.id, variantId }
    }
    // Upgrade paths name types of the same session, so they are set once all exist.
    for (const t of spec.types) {
      if (!t.upgrade_to?.length) continue
      const targets = t.upgrade_to.map((name) => typeIds[name]?.id).filter((id): id is string => Boolean(id))
      await ticketing.updateTicketingTicketTypes({ id: typeIds[t.name]!.id, upgrade_to: { ids: targets } })
    }

    const offered = await ticketing.listTicketingAddOns({ event_id: event.id })
    const missingAddOns = spec.addOns.filter((handle) => !offered.some((o) => o.product_variant_id === addOns[handle]?.variantId))
    if (missingAddOns.length) {
      await ticketing.createTicketingAddOns(
        missingAddOns.map((handle) => ({
          business_id: businessId,
          event_id: event.id,
          product_variant_id: addOns[handle]!.variantId,
          kind: TICKETING_SEED.addOns[handle as keyof typeof TICKETING_SEED.addOns].kind,
        })),
      )
    }
    events.push({ handle: spec.handle, eventId: event.id, productId: product.id, sessionId: session.id, ticketTypes: typeIds })
  }

  logger.info(`seed-ticketing: ${events.length} events at ${TICKETING_SEED.venue.name} for business ${businessId}`)
  return { businessId, venueId: venue.id, stockLocationId: showroom.id, boxOfficeChannelId: boxOffice.id, sections, events, addOns }
}

export default async function seedTicketingScript({ container }: ExecArgs) {
  await seedTicketing(container)
}
