import type { InferTypeOf } from "@medusajs/framework/types"
import { MedusaService } from "@medusajs/framework/utils"

import { DeliveryDispatch } from "./models/delivery-dispatch"
import { DeliveryDriver } from "./models/delivery-driver"
import { DeliveryEvent } from "./models/delivery-event"
import { OPEN_STATES } from "./states"

export type Dispatch = InferTypeOf<typeof DeliveryDispatch>
export type TimelineEvent = InferTypeOf<typeof DeliveryEvent>
export type Driver = InferTypeOf<typeof DeliveryDriver>

// CRUD (listDeliveryDispatches, createDeliveryEvents, ...) from MedusaService
// (https://docs.medusajs.com/learn/fundamentals/modules/service-factory).
// Anything that reads then writes a dispatch runs under the Locking Module in
// src/delivery/dispatch.ts, not here.
class DeliveryDispatchModuleService extends MedusaService({ DeliveryDispatch, DeliveryEvent, DeliveryDriver }) {
  async dispatch(id: string): Promise<Dispatch | undefined> {
    const [row] = await this.listDeliveryDispatches({ id })
    return row
  }

  async timeline(dispatchId: string): Promise<TimelineEvent[]> {
    return this.listDeliveryEvents({ dispatch_id: dispatchId }, { order: { occurred_at: "ASC" } })
  }

  async event(eventId: string): Promise<TimelineEvent | undefined> {
    const [row] = await this.listDeliveryEvents({ event_id: eventId })
    return row
  }

  async driver(id: string): Promise<Driver | undefined> {
    const [row] = await this.listDeliveryDrivers({ id })
    return row
  }

  /** Deliveries a driver is carrying now (assigned or collected). */
  async openJobs(driverId: string): Promise<number> {
    const [, count] = await this.listAndCountDeliveryDispatches({ driver_id: driverId, state: [...OPEN_STATES] }, { take: 1 })
    return count
  }
}

export default DeliveryDispatchModuleService
