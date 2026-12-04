import { MedusaService } from "@medusajs/framework/utils"

import { PickupOrder } from "./models/pickup-order"
import type { PickupMode, PickupStatus } from "./rules"

export type Pickup = {
  id: string
  order_id: string
  location_id: string
  mode: PickupMode
  status: PickupStatus
  vehicle: string | null
  needs_transfer: boolean
  fulfillment_id: string | null
  ready_at: Date | string | null
  arrived_at: Date | string | null
  collected_at: Date | string | null
  created_at: Date | string
}

// CRUD methods (listPickupOrders, createPickupOrders, ...) come from
// MedusaService. Status changes go through src/workflows/pickup.ts, which
// takes the lock and creates the fulfilment.
class PickupModuleService extends MedusaService({ PickupOrder }) {}

export default PickupModuleService
