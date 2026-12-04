// Showroom and curbside pickup: the rules that need no database, so the unit
// suite can hold them (src/__tests__/pickup-rules.unit.spec.ts).
import { MedusaError } from "@medusajs/framework/utils"

/** Shipping option type codes the seed gives the showroom's options (src/scripts/seed.ts, STORE.pickup and STORE.curbside). */
export const PICKUP_CODE = "pickup"
export const CURBSIDE_CODE = "curbside"

export type PickupMode = "pickup" | "curbside"
export type PickupStatus = "preparing" | "ready" | "arrived" | "collected" | "canceled"
export type PickupAction = "ready" | "arrived" | "collected" | "canceled"

export function pickupModeFor(code: string | null | undefined): PickupMode | null {
  if (code === PICKUP_CODE) return "pickup"
  if (code === CURBSIDE_CODE) return "curbside"
  return null
}

// Which status each action may start from. Repeating an action on a record
// that is already in its target status is a no-op, so a double tap or a
// retried request never fails and never moves the record twice.
const FROM: Record<PickupAction, readonly PickupStatus[]> = {
  ready: ["preparing"],
  // A customer may say they are outside before staff have marked the order ready.
  arrived: ["preparing", "ready"],
  collected: ["ready", "arrived"],
  canceled: ["preparing", "ready", "arrived"],
}

/** The status after `action`, or null when the record is already there. Throws when the move is not allowed. */
export function nextPickupStatus(current: PickupStatus, action: PickupAction, mode: PickupMode): PickupStatus | null {
  if (current === action) return null
  if (action === "arrived" && mode !== "curbside") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only a curbside order can be marked as arrived.")
  }
  if (!FROM[action].includes(current)) {
    const message =
      current === "collected"
        ? "This order has already been collected."
        : current === "canceled"
          ? "This pickup was cancelled."
          : action === "collected"
            ? "Mark the order ready before it is handed over."
            : `A pickup that is ${current} cannot be marked ${action}.`
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, message)
  }
  return action
}

const VEHICLE_MAX = 80

/**
 * The car a curbside customer describes when choosing the option, sent as the
 * shipping method's `data.vehicle` (POST /store/carts/:id/shipping-methods).
 * Returns the trimmed text, or throws when it is missing or unusable.
 */
export function curbsideVehicle(data: unknown): string {
  const raw = (data as { vehicle?: unknown } | null | undefined)?.vehicle
  const vehicle = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : ""
  if (vehicle.length < 3) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Describe your car for curbside pickup, for example: grey Volvo estate, plate ABC 1234.")
  }
  if (vehicle.length > VEHICLE_MAX) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `Keep the car description under ${VEHICLE_MAX} characters.`)
  }
  return vehicle
}

export type StockNeed = { inventory_item_id: string; quantity: number }

/**
 * Inventory each order line needs, summed per inventory item. A bundle (an
 * inventory kit: one variant, several inventory items with a required
 * quantity each) needs every component.
 */
export function stockNeeds(
  lines: { quantity: number; variant?: { manage_inventory?: boolean | null; inventory_items?: ({ inventory_item_id: string; required_quantity?: number | null } | null)[] | null } | null }[],
): StockNeed[] {
  const needs = new Map<string, number>()
  for (const line of lines) {
    if (!line.variant?.manage_inventory) continue
    for (const link of line.variant.inventory_items ?? []) {
      if (!link) continue
      const quantity = Number(line.quantity) * Number(link.required_quantity ?? 1)
      needs.set(link.inventory_item_id, (needs.get(link.inventory_item_id) ?? 0) + quantity)
    }
  }
  return [...needs].map(([inventory_item_id, quantity]) => ({ inventory_item_id, quantity }))
}

type NeedLine = Parameters<typeof stockNeeds>[0][number] & { variant?: { allow_backorder?: boolean | null } | null }

/**
 * What each line of a bag takes from stock, for the pieces that more than one
 * line draws on: a set sold as an inventory kit beside one of its own pieces,
 * or two sets that share a piece. Lines that may be backordered are left out,
 * as Medusa leaves them out of its own check.
 */
export function sharedLineDemands(lines: NeedLine[]): StockNeed[][] {
  const demands = lines.filter((line) => !line.variant?.allow_backorder).map((line) => stockNeeds([line]))
  const linesPerItem = new Map<string, number>()
  for (const demand of demands) for (const need of demand) linesPerItem.set(need.inventory_item_id, (linesPerItem.get(need.inventory_item_id) ?? 0) + 1)
  return demands
    .map((demand) => demand.filter((need) => (linesPerItem.get(need.inventory_item_id) ?? 0) > 1))
    .filter((demand) => demand.length > 0)
}

/**
 * The shared pieces that Medusa could reserve past what a location holds.
 * Medusa checks each line on its own and reserves it at the first location
 * where that line alone fits (@medusajs/core-flows
 * dist/cart/utils/prepare-confirm-inventory-input.js, location_ids[0]), so in
 * the worst case every line that fits somewhere lands there together. A
 * location is safe for a piece only when all those lines fit at once.
 * `available` gives what a location can spare, or undefined where it keeps
 * no stock of the piece.
 */
export function overReservedPieces(
  demands: StockNeed[][],
  locations: string[],
  available: (locationId: string, inventoryItemId: string) => number | undefined,
): string[] {
  const conflicts = new Set<string>()
  const items = new Set(demands.flatMap((demand) => demand.map((need) => need.inventory_item_id)))
  for (const item of items) {
    const asks = demands.flatMap((demand) => demand.filter((need) => need.inventory_item_id === item).map((need) => need.quantity))
    for (const location of locations) {
      const spare = available(location, item)
      if (spare === undefined) continue
      const landing = asks.filter((quantity) => quantity <= spare).reduce((sum, quantity) => sum + quantity, 0)
      if (landing > spare) conflicts.add(item)
    }
  }
  return [...conflicts]
}
