import { MedusaService } from "@medusajs/framework/utils"

import type { FulfillmentMode, GroupRule, ModifierRule } from "./menu"
import type { TicketStatus } from "./kitchen-state"
import { GrocerySubstitutionConsent } from "./models/grocery-substitution-consent"
import { KitchenStockHold } from "./models/kitchen-stock-hold"
import { KitchenTicket } from "./models/kitchen-ticket"
import { KitchenTicketEvent } from "./models/kitchen-ticket-event"
import { KitchenTicketItem } from "./models/kitchen-ticket-item"
import { MenuItem } from "./models/menu-item"
import { Modifier } from "./models/modifier"
import { ModifierGroup } from "./models/modifier-group"
import { RestaurantLocation } from "./models/restaurant-location"

export type Location = {
  id: string
  stock_location_id: string
  name: string
  fulfillment_modes: FulfillmentMode[]
  accepting_orders: boolean
  default_prep_minutes: number
}
export type MenuItemRow = { id: string; product_id: string; prep_minutes: number | null }
export type Ticket = {
  id: string
  order_id: string
  display_id: number | null
  customer_id: string | null
  location_id: string
  fulfillment_mode: FulfillmentMode
  status: TicketStatus
  version: number
  received_at: Date
  promised_at: Date | null
  prep_not_before: Date | null
  accepted_at: Date | null
  preparing_at: Date | null
  ready_at: Date | null
  handed_off_at: Date | null
  rejected_at: Date | null
  cancelled_at: Date | null
  reason: string | null
  handoff_detail: string | null
}
export type TicketItem = {
  id: string
  ticket_id: string
  line_item_id: string
  title: string
  quantity: number
  modifiers: { id: string; group: string; name: string }[]
  note: string | null
  status: "active" | "rejected"
  rejected_reason: string | null
}
export type TicketEvent = {
  id: string
  ticket_id: string
  action: string
  from_status: string | null
  to_status: string
  actor_id: string | null
  request_id: string | null
  notification_event: string | null
  notified_at: Date | null
  created_at: Date
}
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
  KitchenStockHold,
  GrocerySubstitutionConsent,
}) {
  /** Menu configuration for these products: which are menu items, their groups and choices. */
  async menuRules(productIds: string[]): Promise<MenuRules> {
    const ids = [...new Set(productIds.filter(Boolean))]
    if (!ids.length) return { items: [], groups: [], modifiers: [] }
    const items = (await this.listMenuItems({ product_id: ids })) as unknown as MenuItemRow[]
    const groups = (await this.listModifierGroups({ product_id: ids })) as unknown as GroupRule[]
    const modifiers = groups.length
      ? ((await this.listModifiers({ group_id: groups.map((g) => g.id) })) as unknown as ModifierRule[])
      : []
    return { items, groups, modifiers }
  }

  async ticketItems(ticketIds: string[]): Promise<TicketItem[]> {
    if (!ticketIds.length) return []
    return (await this.listKitchenTicketItems({ ticket_id: ticketIds }, { order: { created_at: "ASC" } })) as unknown as TicketItem[]
  }
}

export default RestaurantModuleService
