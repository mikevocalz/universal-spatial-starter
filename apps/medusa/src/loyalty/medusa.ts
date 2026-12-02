import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { orderGrantStore, type OrderGrantQuery } from "./order-grants"

export function loyaltyOrderGrants(container: MedusaContainer) {
  const db = container.resolve<{ raw: OrderGrantQuery }>(ContainerRegistrationKeys.PG_CONNECTION)
  return orderGrantStore((sql, bindings) => db.raw(sql, bindings))
}
