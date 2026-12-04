// Wiring shared by the delivery routes, subscribers and workflows.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import { DELIVERY_DISPATCH_MODULE } from "../modules/delivery-dispatch"
import type DeliveryDispatchModuleService from "../modules/delivery-dispatch/service"
import { uberDirectConfig, type UberDirectConfig } from "../modules/delivery-providers/config"
import { DELIVERY_NOTIFIER, loggingDeliveryNotifier, type DeliveryNotifier } from "../modules/delivery-providers/notifications"
import { createUberDirectClient, uberAccessTokenSource, type UberDirectClient } from "../modules/delivery-providers/uber-direct"

/** Medusa fulfillment provider ids (`<identifier>_<id from medusa-config>`). */
export const UBER_DIRECT_PROVIDER_ID = "uber-direct_uber-direct"
export const OWN_DRIVER_PROVIDER_ID = "own-driver_own-driver"

export function dispatches(container: MedusaContainer): DeliveryDispatchModuleService {
  return container.resolve<DeliveryDispatchModuleService>(DELIVERY_DISPATCH_MODULE)
}

let cached: { key: string; client: UberDirectClient; config: UberDirectConfig } | undefined

/** The Uber Direct client for this process's settings, or undefined when Uber Direct is off. */
export function uberClient(env: NodeJS.ProcessEnv = process.env): { client: UberDirectClient; config: UberDirectConfig } | undefined {
  const config = uberDirectConfig(env)
  if (!config) return undefined
  const key = JSON.stringify([config.clientId, config.customerId, config.apiBaseUrl, config.tokenUrl])
  if (cached?.key !== key) {
    cached = {
      key,
      config,
      client: createUberDirectClient({
        customerId: config.customerId,
        baseUrl: config.apiBaseUrl,
        getAccessToken: uberAccessTokenSource({ clientId: config.clientId, clientSecret: config.clientSecret, tokenUrl: config.tokenUrl }),
      }),
    }
  }
  return { client: cached.client, config: cached.config }
}

export function deliveryNotifier(container: MedusaContainer): DeliveryNotifier {
  const registered = container.resolve<DeliveryNotifier | undefined>(DELIVERY_NOTIFIER, { allowUnregistered: true })
  return registered ?? loggingDeliveryNotifier(container.resolve(ContainerRegistrationKeys.LOGGER))
}

/**
 * Every read-then-write on one dispatch runs under this Locking Module lock
 * (Postgres advisory locks here, src/modules/locking-postgres), across processes.
 */
export function withDispatchLock<T>(container: MedusaContainer, key: string, job: () => Promise<T>): Promise<T> {
  return container.resolve(Modules.LOCKING).execute(`delivery-dispatch:${key}`, job, { timeout: 15 })
}
