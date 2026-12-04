import { MedusaService } from "@medusajs/framework/utils"

import type { DispatchState } from "../delivery-providers/tracking"
import { DeliveryDispatch } from "./models/delivery-dispatch"
import { DeliveryDriver } from "./models/delivery-driver"
import { DeliveryEvent } from "./models/delivery-event"
import { DeliveryQuote } from "./models/delivery-quote"

export type Dispatch = {
  id: string
  order_id: string
  shipping_method_id: string
  provider: "uber-direct" | "own-driver"
  state: DispatchState
  location_id: string | null
  quote_id: string | null
  fee_minor: number | null
  currency_code: string
  provider_delivery_id: string | null
  provider_status: string | null
  courier_assigned: boolean
  tracking_url: string | null
  fulfillment_id: string | null
  driver_id: string | null
  idempotency_key: string
  attempts: number
  first_attempt_at: Date | string | null
  last_error: string | null
  last_event_at: Date | string | null
  cancel_fee_minor: number | null
  cancel_acknowledged_by: string | null
  proof: Record<string, unknown> | null
  created_at?: Date | string
  updated_at?: Date | string
}

export type TimelineEvent = {
  id: string
  provider: string
  provider_event_id: string
  provider_delivery_id: string | null
  dispatch_id: string | null
  status: string
  occurred_at: Date | string
  applied: boolean
  note: string | null
}

export type Driver = { id: string; name: string; active: boolean; location_id: string | null }

// CRUD (listDeliveryDispatches, createDeliveryEvents, ...) from MedusaService
// (https://docs.medusajs.com/learn/fundamentals/modules/service-factory).
// Anything that reads then writes a dispatch runs under the Locking Module in
// src/delivery/dispatch.ts, not here.
class DeliveryDispatchModuleService extends MedusaService({ DeliveryDispatch, DeliveryEvent, DeliveryQuote, DeliveryDriver }) {
  async dispatch(id: string): Promise<Dispatch | undefined> {
    const [row] = (await this.listDeliveryDispatches({ id })) as unknown as Dispatch[]
    return row
  }

  async dispatchForDelivery(provider: string, providerDeliveryId: string): Promise<Dispatch | undefined> {
    const [row] = (await this.listDeliveryDispatches({ provider: provider as Dispatch["provider"], provider_delivery_id: providerDeliveryId })) as unknown as Dispatch[]
    return row
  }

  async timeline(dispatchId: string): Promise<TimelineEvent[]> {
    return (await this.listDeliveryEvents({ dispatch_id: dispatchId }, { order: { occurred_at: "ASC" } })) as unknown as TimelineEvent[]
  }
}

export default DeliveryDispatchModuleService
