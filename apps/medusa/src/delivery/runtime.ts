// Wiring shared by the delivery routes, subscribers and workflows.
import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

import { DELIVERY_DISPATCH_MODULE } from "../modules/delivery-dispatch"
import type DeliveryDispatchModuleService from "../modules/delivery-dispatch/service"

/** Medusa fulfillment provider id (`<identifier>_<id from medusa-config>`). */
export const OWN_DRIVER_PROVIDER_ID = "own-driver_own-driver"

export function dispatches(container: MedusaContainer): DeliveryDispatchModuleService {
  return container.resolve<DeliveryDispatchModuleService>(DELIVERY_DISPATCH_MODULE)
}

/**
 * Every read-then-write on one dispatch runs under this Locking Module lock
 * (Postgres advisory locks here, src/modules/locking-postgres), across processes.
 */
export function withDispatchLock<T>(container: MedusaContainer, key: string, job: () => Promise<T>): Promise<T> {
  return container.resolve(Modules.LOCKING).execute(`delivery-dispatch:${key}`, job, { timeout: 15 })
}

/**
 * A driver's capacity check and the assignment it allows run under this
 * lock, taken inside the dispatch lock (always in that order), so two
 * deliveries assigned at once cannot both pass the check.
 */
export function withDriverLock<T>(container: MedusaContainer, driverId: string, job: () => Promise<T>): Promise<T> {
  return container.resolve(Modules.LOCKING).execute(`delivery-driver:${driverId}`, job, { timeout: 15 })
}
