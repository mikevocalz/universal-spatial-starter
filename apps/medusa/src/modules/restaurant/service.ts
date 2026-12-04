import type { InferTypeOf } from "@medusajs/framework/types"
import { MedusaService } from "@medusajs/framework/utils"

import { type FulfillmentMode, type GroupRule, isFulfillmentMode, type ModifierRule } from "./menu"
import { KitchenTicket } from "./models/kitchen-ticket"
import { KitchenTicketEvent } from "./models/kitchen-ticket-event"
import { KitchenTicketItem } from "./models/kitchen-ticket-item"
import { MenuItem } from "./models/menu-item"
import { Modifier } from "./models/modifier"
import { ModifierGroup } from "./models/modifier-group"
import { RestaurantLocation } from "./models/restaurant-location"

export type Location = Omit<InferTypeOf<typeof RestaurantLocation>, "fulfillment_modes"> & { fulfillment_modes: FulfillmentMode[] }
export type MenuItemRow = InferTypeOf<typeof MenuItem>
export type Ticket = InferTypeOf<typeof KitchenTicket>
export type TicketModifier = { id: string; group: string; name: string }
export type TicketItem = Omit<InferTypeOf<typeof KitchenTicketItem>, "modifiers"> & { modifiers: TicketModifier[] }
export type TicketEvent = InferTypeOf<typeof KitchenTicketEvent>

// json columns come back as plain objects; these readers check the shape the
// writers stored instead of trusting it.
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null

export function readModes(value: unknown): FulfillmentMode[] {
  return Array.isArray(value) ? value.filter(isFulfillmentMode) : []
}

export function readPrices(value: unknown): Record<string, number> {
  if (!isRecord(value)) return {}
  return Object.fromEntries(Object.entries(value).filter((e): e is [string, number] => typeof e[1] === "number"))
}

export function readTicketModifiers(value: unknown): TicketModifier[] {
  if (!Array.isArray(value)) return []
  return value.filter(isRecord).map((m) => ({ id: String(m.id ?? ""), group: String(m.group ?? ""), name: String(m.name ?? "") }))
}

export const toLocation = (row: InferTypeOf<typeof RestaurantLocation>): Location => ({ ...row, fulfillment_modes: readModes(row.fulfillment_modes) })
export const toTicketItem = (row: InferTypeOf<typeof KitchenTicketItem>): TicketItem => ({ ...row, modifiers: readTicketModifiers(row.modifiers) })
export const toModifierRule = (row: InferTypeOf<typeof Modifier>): ModifierRule => ({ ...row, prices: readPrices(row.prices) })

export type MenuRules = { items: MenuItemRow[]; groups: GroupRule[]; modifiers: ModifierRule[] }

// CRUD methods (listKitchenTickets, createModifiers, ...) come from
// MedusaService (https://docs.medusajs.com/learn/fundamentals/modules/service-factory).
// Changes that need a lock or touch Medusa orders live in workflows
// (src/workflows/restaurant), not here.
class RestaurantModuleService extends MedusaService({
  RestaurantLocation,
  MenuItem,
  ModifierGroup,
  Modifier,
  KitchenTicket,
  KitchenTicketItem,
  KitchenTicketEvent,
}) {
  /** Menu configuration for these products: which are menu items, their groups and choices. */
  async menuRules(productIds: string[]): Promise<MenuRules> {
    const ids = [...new Set(productIds.filter(Boolean))]
    if (!ids.length) return { items: [], groups: [], modifiers: [] }
    const items: MenuItemRow[] = await this.listMenuItems({ product_id: ids })
    const groups: GroupRule[] = await this.listModifierGroups({ product_id: ids })
    const modifiers = groups.length ? (await this.listModifiers({ group_id: groups.map((g) => g.id) })).map(toModifierRule) : []
    return { items, groups, modifiers }
  }

  async ticketItems(ticketIds: string[]): Promise<TicketItem[]> {
    if (!ticketIds.length) return []
    return (await this.listKitchenTicketItems({ ticket_id: ticketIds }, { order: { created_at: "ASC" } })).map(toTicketItem)
  }
}

export default RestaurantModuleService
